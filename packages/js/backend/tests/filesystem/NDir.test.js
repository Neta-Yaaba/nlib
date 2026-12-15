import { describe, it, assert } from '../index.js';
import { NDir, NFile, NIDB } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `indexedDB` pour tester `NDir` via `NIDB` sous Node.js.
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
            const idx = { name, keyPath, unique: Boolean(options.unique), multiEntry: Boolean(options.multiEntry) };
            this.indexes.set(name, idx);
            return idx;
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
            getAllKeys: () => execReq(() => Array.from(store.records.keys())),
            getAll: () => execReq(() => Array.from(store.records.values())),
            get: (key) => execReq(() => store.records.get(key)),
            put: (value) => execReq(() => {
                const key = value[store.keyPath];
                store.records.set(key, value);
                return key;
            }),
            delete: (key) => execReq(() => {
                store.records.delete(key);
                return undefined;
            }),
            clear: () => execReq(() => {
                store.records.clear();
                return undefined;
            }),
            count: () => execReq(() => store.records.size)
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

describe('NDir (filesystem/NDir.js)', () => {
    it('normalise et décompose les chemins de répertoires', () => {
        assert.equal(NDir.normalizePath('/a/b/c/'), 'a/b/c');
        assert.equal(NDir.joinPath('projets', '2026', 'rapports'), 'projets/2026/rapports');
        assert.equal(NDir.getName('projets/2026/rapports'), 'rapports');
        assert.equal(NDir.getParent('projets/2026/rapports'), 'projets/2026');
        assert.equal(['native', 'fs', 'idb'].includes(NDir.driver), true);
        assert.equal(typeof NDir.isNativeAvailable, 'boolean');
        assert.equal(typeof NDir.isFsApiAvailable, 'boolean');
    });

    it('gère les opérations CRUD en mode idb et refuse la suppression de la racine ou d\'un dossier absent', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'ndir_test_db';
            NIDB.version = 1;
            await NIDB.open();
            await NIDB.clear();

            assert.equal(await NDir.exists(''), true);
            assert.equal(await NDir.delete(''), false);
            assert.equal(await NDir.delete('dossier_inexistant'), false);

            const created = await NDir.create('test_ndir/sub');
            assert.equal(created !== null, true);
            assert.equal(created.path, 'test_ndir/sub');
            assert.equal(created.isDirectory, true);
            assert.equal(await NDir.exists('test_ndir/sub'), true);

            // Création non récursive avec parent absent
            assert.equal(await NDir.create('absent_parent/child', false), null);

            // Fichier virtuel enregistré dans NIDB pour tester list/find/size/tree
            await NIDB.put('__nfile__:test_ndir/sub/a.txt', {
                id: '__nfile__:test_ndir/sub/a.txt',
                path: 'test_ndir/sub/a.txt',
                size: 5,
                isFile: true,
                isDirectory: false
            });

            const found = await NDir.find('test_ndir', { query: 'a', extension: 'txt' });
            assert.equal(found.length, 1);
            assert.equal(found[0].path, 'test_ndir/sub/a.txt');
            const filteredFiles = await NDir.list('test_ndir', {
                recursive: true,
                type: 'files',
                extension: ['TXT'],
                filter: (entry) => entry.name === 'a.txt'
            });
            assert.equal(filteredFiles.length, 1);
            assert.equal(filteredFiles[0].isFile, true);

            const shallowTree = await NDir.tree('test_ndir', 0);
            assert.deepEqual(shallowTree.children, []);

            assert.equal(await NDir.size('test_ndir'), 5);

            const tree = await NDir.tree('test_ndir');
            assert.equal(tree !== null, true);
            assert.equal(tree.children.length, 1);
            assert.equal(tree.children[0].path, 'test_ndir/sub');
            assert.equal(Array.isArray(tree.children[0].children), true);

            const stats = await NDir.stat('test_ndir', true);
            assert.equal(stats.filesCount, 1);
            assert.equal(stats.directoriesCount, 1);
            assert.equal(stats.size, 5);

            // Suppression non récursive d'un dossier non vide refusée
            assert.equal(await NDir.delete('test_ndir', false), false);

            // Vidage puis suppression
            assert.equal(await NDir.clear('test_ndir'), true);
            assert.equal(await NDir.exists('test_ndir'), true);
            assert.equal((await NDir.list('test_ndir')).length, 0);
            assert.equal(await NDir.delete('test_ndir', false), true);
            assert.equal(await NDir.exists('test_ndir'), false);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });

    it('gère les opérations OPFS lorsque le pilote fs est actif', async () => {
        if (NDir.driver === 'fs') {
            await NDir.create('test_ndir/sub');
            await NFile.writeText('test_ndir/sub/a.txt', '12345');
            assert.equal(await NDir.exists('test_ndir/sub'), true);

            const found = await NDir.find('test_ndir', { query: 'a', extension: 'txt' });
            assert.equal(found.length, 1);
            assert.equal(await NDir.size('test_ndir'), 5);

            const copyRes = await NDir.copy('test_ndir', 'test_ndir_copy');
            assert.equal(copyRes !== null, true);
            assert.equal(copyRes.path, 'test_ndir_copy');
            await NDir.rename('test_ndir_copy', 'test_ndir_ren');
            assert.equal(await NDir.exists('test_ndir_ren/sub'), true);
            assert.equal(await NFile.exists('test_ndir_ren/sub/a.txt'), true);

            assert.equal(await NDir.delete('test_ndir'), true);
            assert.equal(await NDir.delete('test_ndir_ren'), true);
        }
    });
});
