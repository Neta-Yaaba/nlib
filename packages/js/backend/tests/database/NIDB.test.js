import { describe, it, assert } from '../index.js';
import { NIDB, NIndexedDB, NConfig } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `indexedDB` pour tester `NIDB` sous Node.js.
 */
function createMockIndexedDB() {
    const databases = new Map();

    function makeDOMStringList(items) {
        const arr = [...items];
        arr.contains = (name) => arr.includes(name);
        return arr;
    }

    function schedule(fn) {
        queueMicrotask(fn);
    }

    class MockRequest {
        result = undefined;
        error = null;
        onsuccess = null;
        onerror = null;
        onupgradeneeded = null;
        onblocked = null;
    }

    class MockStore {
        constructor(name, options = {}) {
            this.name = name;
            this.keyPath = options.keyPath ?? null;
            this.autoIncrement = Boolean(options.autoIncrement);
            this.indexes = new Map();
            this.records = new Map();
        }

        get indexNames() {
            return makeDOMStringList(this.indexes.keys());
        }

        createIndex(name, keyPath, options = {}) {
            const idx = {
                name,
                keyPath,
                unique: Boolean(options.unique),
                multiEntry: Boolean(options.multiEntry)
            };
            this.indexes.set(name, idx);
            return idx;
        }

        deleteIndex(name) {
            this.indexes.delete(name);
        }

        index(name) {
            return this.indexes.get(name);
        }
    }

    function createStoreHandle(store, tx) {
        const execReq = (fn) => {
            const req = new MockRequest();
            tx.pending++;
            schedule(() => {
                try {
                    req.result = fn();
                    if (req.onsuccess) req.onsuccess({ target: req });
                    tx.doneOne();
                } catch (err) {
                    req.error = err;
                    tx.error = err;
                    if (req.onerror) req.onerror({ target: req });
                    if (tx.onerror) tx.onerror({ target: tx });
                }
            });
            return req;
        };

        return {
            getAllKeys() {
                return execReq(() => Array.from(store.records.keys()));
            },
            getAll() {
                return execReq(() => Array.from(store.records.values()));
            },
            get(key) {
                return execReq(() => store.records.get(key));
            },
            add(value) {
                return execReq(() => {
                    const key = value[store.keyPath];
                    if (store.records.has(key)) {
                        throw new Error('ConstraintError: key already exists');
                    }
                    store.records.set(key, value);
                    return key;
                });
            },
            put(value) {
                return execReq(() => {
                    const key = value[store.keyPath];
                    store.records.set(key, value);
                    return key;
                });
            },
            delete(key) {
                return execReq(() => {
                    store.records.delete(key);
                    return undefined;
                });
            },
            clear() {
                return execReq(() => {
                    store.records.clear();
                    return undefined;
                });
            },
            count() {
                return execReq(() => store.records.size);
            },
            openCursor() {
                const req = new MockRequest();
                const entries = Array.from(store.records.entries());
                let idx = 0;
                tx.pending++;
                const step = () => {
                    schedule(() => {
                        if (idx >= entries.length) {
                            req.result = null;
                            if (req.onsuccess) req.onsuccess({ target: req });
                            tx.doneOne();
                            return;
                        }
                        const [key, value] = entries[idx++];
                        req.result = {
                            key,
                            primaryKey: key,
                            value,
                            continue: () => step()
                        };
                        if (req.onsuccess) req.onsuccess({ target: req });
                    });
                };
                step();
                return req;
            }
        };
    }

    function createDatabaseHandle(dbRecord) {
        return {
            name: dbRecord.name,
            version: dbRecord.version,
            onclose: null,
            onversionchange: null,
            get objectStoreNames() {
                return makeDOMStringList(dbRecord.stores.keys());
            },
            createObjectStore(name, options) {
                const store = new MockStore(name, options);
                dbRecord.stores.set(name, store);
                return store;
            },
            transaction(storeName) {
                const store = dbRecord.stores.get(storeName);
                const tx = {
                    error: null,
                    oncomplete: null,
                    onerror: null,
                    onabort: null,
                    pending: 0,
                    doneOne() {
                        this.pending--;
                        if (this.pending === 0) {
                            schedule(() => {
                                if (this.oncomplete) this.oncomplete({ target: this });
                            });
                        }
                    },
                    abort() {
                        if (this.onabort) this.onabort({ target: this });
                    },
                    objectStore(name) {
                        return createStoreHandle(dbRecord.stores.get(name) || store, tx);
                    }
                };
                return tx;
            },
            close() {}
        };
    }

    return {
        open(name, version = 1) {
            const req = new MockRequest();
            schedule(() => {
                let dbRecord = databases.get(name);
                const oldVersion = dbRecord ? dbRecord.version : 0;
                if (!dbRecord) {
                    dbRecord = { name, version, stores: new Map() };
                    databases.set(name, dbRecord);
                }
                const handle = createDatabaseHandle(dbRecord);
                req.result = handle;
                if (version > oldVersion) {
                    dbRecord.version = version;
                    if (req.onupgradeneeded) {
                        req.onupgradeneeded({
                            target: {
                                result: handle,
                                transaction: {
                                    objectStore: (storeName) => dbRecord.stores.get(storeName)
                                }
                            },
                            oldVersion,
                            newVersion: version
                        });
                    }
                }
                if (req.onsuccess) req.onsuccess({ target: req });
            });
            return req;
        },
        deleteDatabase(name) {
            const req = new MockRequest();
            schedule(() => {
                databases.delete(name);
                req.result = undefined;
                if (req.onsuccess) req.onsuccess({ target: req });
            });
            return req;
        }
    };
}

describe('NIDB (database/NIDB.js)', () => {
    it('utilise le nom NConfig.name normalisé avant dbName', () => {
        const previousDbName = NIDB.dbName;
        const hadConfiguredName = NConfig.has('name');
        const previousConfiguredName = NConfig.get('name');

        try {
            NIDB.close();
            NIDB.dbName = 'nidb_config_fallback';
            NConfig.set('name', 'My Application DB');
            assert.equal(NIDB.instance.name, 'my_application_db');

            NConfig.remove('name');
            NIDB.dbName = 'nidb_config_fallback_2';
            assert.equal(NIDB.instance.name, 'nidb_config_fallback_2');
        } finally {
            NIDB.close();
            if (hadConfiguredName) {
                NConfig.set('name', previousConfiguredName);
            } else {
                NConfig.remove('name');
            }
            NIDB.dbName = 'nidb_config_restore';
            NIDB.dbName = previousDbName;
        }
    });

    it('expose les valeurs par défaut et permet de configurer dbName et version', () => {
        try {
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;

            assert.equal(NIDB.dbName, 'nlib_db');
            assert.equal(NIDB.version, 1);
            assert.equal(NIDB.storeName, 'ntable');

            const initialInstance = NIDB.instance;
            assert.equal(initialInstance instanceof NIndexedDB, true);
            assert.equal(initialInstance.name, 'nlib_db');
            assert.equal(initialInstance.version, 1);
            assert.equal(NIDB.instance === initialInstance, true);

            NIDB.dbName = '  custom_nidb  ';
            assert.equal(NIDB.dbName, 'custom_nidb');
            const renamedInstance = NIDB.instance;
            assert.notEqual(renamedInstance, initialInstance);
            assert.equal(renamedInstance.name, 'custom_nidb');
            assert.equal(renamedInstance.version, 1);

            NIDB.version = 3.8;
            assert.equal(NIDB.version, 3);
            const upgradedInstance = NIDB.instance;
            assert.notEqual(upgradedInstance, renamedInstance);
            assert.equal(upgradedInstance.name, 'custom_nidb');
            assert.equal(upgradedInstance.version, 3);

            // Les valeurs invalides sont ignorées sans exception
            NIDB.dbName = '   ';
            NIDB.dbName = null;
            NIDB.version = 0;
            NIDB.version = -5;
            NIDB.version = '2';
            assert.equal(NIDB.dbName, 'custom_nidb');
            assert.equal(NIDB.version, 3);
            assert.equal(NIDB.instance, upgradedInstance);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
        }
    });

    it('gère le cycle de vie open, close et deleteDatabase', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'nidb_lifecycle_db';
            NIDB.version = 2;

            assert.equal(NIDB.isAvailable, true);
            assert.equal(NIDB.isOpen, false);

            const opened = await NIDB.open();
            assert.equal(opened, true);
            assert.equal(NIDB.isOpen, true);

            NIDB.close();
            assert.equal(NIDB.isOpen, false);

            const deleted = await NIDB.deleteDatabase();
            assert.equal(deleted, true);
            assert.equal(NIDB.isOpen, false);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });

    it('effectue les opérations CRUD et gère les clés invalides', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'nidb_crud_db';
            NIDB.version = 1;
            await NIDB.open();
            await NIDB.clear();

            assert.equal(await NIDB.add(null, { a: 1 }), null);
            assert.equal(await NIDB.put(undefined, { a: 1 }), null);
            assert.equal(await NIDB.get(null), null);
            assert.equal(await NIDB.has(undefined), false);
            assert.equal(await NIDB.delete(null), false);

            const addedKey = await NIDB.add('user_1', { name: 'Alice' });
            assert.equal(addedKey, 'user_1');
            assert.equal(await NIDB.has('user_1'), true);
            assert.deepEqual(await NIDB.get('user_1'), { name: 'Alice' });

            await NIDB.put('user_1', { name: 'Alice Updated' });
            await NIDB.put('user_2', { name: 'Bob' });

            assert.equal(await NIDB.count(), 2);
            assert.deepEqual(await NIDB.getAllKeys(), ['user_1', 'user_2']);
            assert.deepEqual(await NIDB.getAll(), [{ name: 'Alice Updated' }, { name: 'Bob' }]);

            assert.equal(await NIDB.delete('user_1'), true);
            assert.equal(await NIDB.has('user_1'), false);
            assert.equal(await NIDB.get('user_1'), null);

            assert.equal(await NIDB.clear(), true);
            assert.equal(await NIDB.count(), 0);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });

    it('gère putMany, deleteMany et cursor', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'nidb_batch_db';
            NIDB.version = 1;
            await NIDB.open();
            await NIDB.clear();

            assert.equal(await NIDB.putMany([]), 0);
            const inserted = await NIDB.putMany([
                { key: 'k1', data: { v: 1 } },
                { key: 'k2', data: { v: 2 } },
                { ntable_KEY: 'k3', ntable_DATA: { v: 3 } },
                'invalid'
            ]);
            assert.equal(inserted, 3);
            assert.equal(await NIDB.count(), 3);

            const visited = [];
            const visitedCount = await NIDB.cursor(async (data, key) => {
                await Promise.resolve();
                visited.push({ key, data });
                if (visited.length === 2) {
                    return false;
                }
            });
            assert.equal(visitedCount, 2);
            assert.deepEqual(visited, [
                { key: 'k1', data: { v: 1 } },
                { key: 'k2', data: { v: 2 } }
            ]);

            assert.equal(await NIDB.cursor(null), 0);

            const deleted = await NIDB.deleteMany(['k1', 'k3']);
            assert.equal(deleted, 2);
            assert.deepEqual(await NIDB.getAllKeys(), ['k2']);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });
});
