import { describe, it, assert } from '../index.js';
import { NIndexedDB, NObject, NCrypto } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `indexedDB` pour tester `NIndexedDB`
 * (CRUD, index, batch chiffré, curseur asynchrone, migrations et cycle de vie) sous Node.js.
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
            this.autoId = 0;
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

        const resolveKey = (value, explicitKey) => {
            if (store.keyPath) {
                let k = value && typeof value === 'object' ? value[store.keyPath] : undefined;
                if (k === undefined && store.autoIncrement) {
                    k = ++store.autoId;
                    if (value && typeof value === 'object') value[store.keyPath] = k;
                }
                return k;
            }
            return explicitKey ?? (store.autoIncrement ? ++store.autoId : undefined);
        };

        return {
            get keyPath() { return store.keyPath; },
            get indexNames() { return store.indexNames; },
            add(value, key) {
                return execReq(() => {
                    const k = resolveKey(value, key);
                    if (store.records.has(k)) {
                        const err = new Error('ConstraintError');
                        err.name = 'ConstraintError';
                        throw err;
                    }
                    store.records.set(k, value);
                    return k;
                });
            },
            put(value, key) {
                return execReq(() => {
                    const k = resolveKey(value, key);
                    store.records.set(k, value);
                    return k;
                });
            },
            get(key) {
                return execReq(() => store.records.get(key));
            },
            getAll(query, count) {
                return execReq(() => {
                    let vals = Array.from(store.records.values());
                    if (query !== undefined && query !== null) {
                        vals = store.records.has(query) ? [store.records.get(query)] : [];
                    }
                    if (typeof count === 'number') {
                        vals = vals.slice(0, count);
                    }
                    return vals;
                });
            },
            getAllKeys(query, count) {
                return execReq(() => {
                    let keys = Array.from(store.records.keys());
                    if (query !== undefined && query !== null) {
                        keys = store.records.has(query) ? [query] : [];
                    }
                    if (typeof count === 'number') {
                        keys = keys.slice(0, count);
                    }
                    return keys;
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
            count(query) {
                return execReq(() => {
                    if (query !== undefined && query !== null) {
                        return store.records.has(query) ? 1 : 0;
                    }
                    return store.records.size;
                });
            },
            index(indexName) {
                const idx = store.indexes.get(indexName);
                const matchEntries = (query) => {
                    const entries = Array.from(store.records.entries());
                    if (query === undefined || query === null) return entries;
                    return entries.filter(([, val]) => val && val[idx.keyPath] === query);
                };
                return {
                    get(query) {
                        return execReq(() => {
                            const found = matchEntries(query)[0];
                            return found ? found[1] : undefined;
                        });
                    },
                    getAll(query, count) {
                        return execReq(() => {
                            let vals = matchEntries(query).map(([, v]) => v);
                            if (typeof count === 'number') vals = vals.slice(0, count);
                            return vals;
                        });
                    },
                    getAllKeys(query, count) {
                        return execReq(() => {
                            let keys = matchEntries(query).map(([k]) => k);
                            if (typeof count === 'number') keys = keys.slice(0, count);
                            return keys;
                        });
                    },
                    count(query) {
                        return execReq(() => matchEntries(query).length);
                    }
                };
            },
            openCursor(_query, direction = 'next') {
                const req = new MockRequest();
                tx.pending++;
                const entries = Array.from(store.records.entries());
                if (direction === 'prev' || direction === 'prevunique') {
                    entries.reverse();
                }
                let pos = 0;

                const emitNext = () => {
                    schedule(() => {
                        if (pos >= entries.length) {
                            req.result = null;
                            if (req.onsuccess) req.onsuccess({ target: req });
                            tx.doneOne();
                            return;
                        }
                        const [key, value] = entries[pos++];
                        req.result = {
                            key,
                            value,
                            continue() {
                                emitNext();
                            }
                        };
                        if (req.onsuccess) req.onsuccess({ target: req });
                    });
                };

                emitNext();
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
            transaction(storeName, _mode) {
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

describe('NIndexedDB (database/NIndexedDB.js)', () => {
    it('hérite de NObject et gère les options par défaut et personnalisées', async () => {
        const db = new NIndexedDB();
        assert.equal(db instanceof NObject, true);
        assert.equal(NObject.isNObject(db), true);
        assert.equal(db.name, 'nlib_db');
        assert.equal(db.version, 1);
        assert.equal(db.isOpen, false);
        assert.equal(db.isKeyEncrypted, false);
        assert.equal(db.isDataEncrypted, false);
        assert.deepEqual(db.storeNames, []);

        const custom = new NIndexedDB({
            name: '  app_db  ',
            version: 2.9,
            encryptKey: true,
            encryptData: true
        });
        assert.equal(custom.name, 'app_db');
        assert.equal(custom.version, 2);
        assert.equal(custom.isKeyEncrypted, true);
        assert.equal(custom.isDataEncrypted, true);

        if (!NIndexedDB.isAvailable) {
            assert.equal(await custom.open(), false);
            assert.equal(await custom.deleteDatabase(), false);
        }

        db.destroy();
        custom.destroy();
    });

    it('exécute CRUD, index, chiffrement AES-GCM, putMany sans doublons et cursor asynchrone', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            const localKey = await NCrypto.generateLocalKey();
            NCrypto.setLocalKey(localKey);

            const db = new NIndexedDB({
                name: 'test_idb',
                version: 1,
                stores: [
                    {
                        name: 'products',
                        keyPath: 'id',
                        autoIncrement: false,
                        indexes: [{ name: 'by_category', keyPath: 'category', unique: false }]
                    }
                ]
            });

            assert.equal(await db.open(), true);
            assert.equal(db.isOpen, true);
            assert.deepEqual(db.storeNames, ['products']);

            // CRUD standard + index
            assert.equal(await db.add('products', { id: 'p1', name: 'Café', category: 'boissons' }), 'p1');
            assert.equal(await db.add('products', { id: 'p1', name: 'Doublon', category: 'boissons' }), null);

            await db.put('products', { id: 'p2', name: 'Thé', category: 'boissons' });
            await db.put('products', { id: 'p3', name: 'Pain', category: 'boulangerie' });

            assert.equal(await db.count('products'), 3);
            assert.equal(await db.countByIndex('products', 'by_category', 'boissons'), 2);
            assert.equal((await db.getByIndex('products', 'by_category', 'boulangerie')).name, 'Pain');
            assert.equal((await db.getAllByIndex('products', 'by_category', 'boissons', 1)).length, 1);

            // Chiffrement clé + donnée, préservation de type (42 vs '42') et remplacement sans doublon
            assert.equal(await db.add('products', { id: 42, secret: 'num' }, { encryptKey: true, encryptData: true }), 42);
            assert.equal((await db.get('products', 42, { encryptKey: true })).id, 42);

            await db.put('products', { id: 'sec_1', secret: 'v1' }, { encryptKey: true, encryptData: true });
            await db.put('products', { id: 'sec_1', secret: 'v2' }, { encryptKey: true, encryptData: true });
            const secGet = await db.get('products', 'sec_1', { encryptKey: true });
            assert.equal(secGet.secret, 'v2');

            assert.equal(
                await db.putMany(
                    'products',
                    [
                        { id: 'sec_1', secret: 'v3_old' },
                        { id: 'sec_1', secret: 'v3' },
                        { id: 'sec_2', secret: 's2' }
                    ],
                    { encryptKey: true, encryptData: true }
                ),
                2
            );
            const allKeys = await db.getAllKeys('products');
            assert.equal(allKeys.filter((k) => k === 'sec_1').length, 1);
            assert.equal((await db.get('products', 'sec_1', { encryptKey: true })).secret, 'v3');
            assert.equal(await db.count('products', 'sec_1', { encryptKey: true }), 1);

            // Validation storeName vide / inexistant sur add et put
            assert.equal(await db.add('   ', { id: 'x' }), null);
            assert.equal(await db.put('unknown_store', { id: 'x' }), null);

            // deleteMany avec clés chiffrées absentes -> retour 0 sans erreur
            assert.equal(await db.deleteMany('products', ['inexistante'], { encryptKey: true }), 0);

            // Curseur asynchrone avec déchiffrement et arrêt anticipé
            const visited = [];
            const visitedCount = await db.cursor('products', async (val, key) => {
                await Promise.resolve();
                visited.push({ key, val });
                if (visited.length === 2) return false;
            });
            assert.equal(visitedCount, 2);
            assert.equal(visited.length, 2);

            // deleteMany + clear + deleteDatabase
            assert.equal(await db.deleteMany('products', ['sec_1', 'sec_2'], { encryptKey: true }), 2);
            assert.equal(await db.delete('products', 42, { encryptKey: true }), true);

            assert.equal(await db.clear('products'), true);
            assert.equal(await db.count('products'), 0);

            assert.equal(await db.deleteDatabase(), true);
            assert.equal(db.isOpen, false);

            db.destroy();
        } finally {
            globalThis.indexedDB = prevIndexedDB;
        }
    });
});
