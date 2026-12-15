import { describe, it, assert } from '../index.js';
import { NFile, NDir, NIDB } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `indexedDB` pour tester `NFile` via `NIDB` sous Node.js.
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

describe('NFile (filesystem/NFile.js)', () => {
    it('manipule les chemins, extensions, types MIME et conversions binaires', async () => {
        assert.equal(NFile.normalizePath('a//b/./c/../doc.txt'), 'a/b/doc.txt');
        assert.equal(NFile.joinPath('folder', 'sub', 'image.png'), 'folder/sub/image.png');
        assert.equal(NFile.getFileName('folder/sub/image.png'), 'image.png');
        assert.equal(NFile.getBaseName('folder/sub/image.png'), 'image');
        assert.equal(NFile.getExtension('folder/sub/image.png'), 'png');
        assert.equal(NFile.getMimeType('report.pdf'), 'application/pdf');

        const bytes = await NFile.toUint8Array('Bonjour');
        assert.equal(bytes instanceof Uint8Array, true);
        const text = await NFile.toText(bytes);
        assert.equal(text, 'Bonjour');

        const b64 = await NFile.toBase64('NLib');
        const decoded = await NFile.toText(NFile.fromBase64(b64));
        assert.equal(decoded, 'NLib');

        const parts = NFile.splitPath('docs/2026/rapport.pdf');
        assert.equal(parts.path, 'docs/2026/rapport.pdf');
        assert.equal(parts.directory, 'docs/2026');
        assert.equal(parts.name, 'rapport.pdf');
        assert.equal(parts.baseName, 'rapport');
        assert.equal(parts.extension, 'pdf');
        assert.equal(NFile.getDirName('docs/2026/rapport.pdf'), 'docs/2026');
        assert.equal(NFile.getExtension('rapport.pdf', true), '.pdf');
        assert.equal(['native', 'fs', 'idb'].includes(NFile.driver), true);
        assert.equal(typeof NFile.isNativeAvailable, 'boolean');
        assert.equal(typeof NFile.isFsApiAvailable, 'boolean');

        const dataUrl = await NFile.toDataUrl('Hello', 'text/plain');
        assert.ok(dataUrl.startsWith('data:text/plain;base64,'));

        const invalidStat = await NFile.stat('');
        assert.equal(invalidStat, null);
        assert.equal(await NFile.exists(''), false);
    });

    it('gère les opérations CRUD, append, copy, move, rename, checksum et intégration NDir en mode idb', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'nfile_test_db';
            NIDB.version = 1;
            await NIDB.open();
            await NIDB.clear();

            const writeJsonInfo = await NFile.writeJson('test_nfile/cfg.json', { theme: 'dark' });
            assert.equal(writeJsonInfo !== null, true);
            assert.equal(writeJsonInfo.driver, 'idb');
            assert.equal(await NFile.exists('test_nfile/cfg.json'), true);

            const cfg = await NFile.readJson('test_nfile/cfg.json');
            assert.deepEqual(cfg, { theme: 'dark' });
            assert.equal(await NFile.readText('test_nfile/absent.txt', { fallback: 'vide' }), 'vide');
            assert.deepEqual(
                await NFile.readJson('test_nfile/absent.json', { fallback: { theme: 'light' } }),
                { theme: 'light' }
            );
            const cfgBuffer = await NFile.read('test_nfile/cfg.json', { format: 'arrayBuffer' });
            assert.equal(cfgBuffer instanceof ArrayBuffer, true);
            assert.equal(cfgBuffer.byteLength > 0, true);

            const statInfo = await NFile.stat('test_nfile/cfg.json');
            assert.equal(statInfo !== null, true);
            assert.equal(statInfo.extension, 'json');

            await NFile.append('test_nfile/log.txt', 'ligne1');
            await NFile.append('test_nfile/log.txt', 'ligne2', { separator: '\n' });
            assert.equal(await NFile.readText('test_nfile/log.txt'), 'ligne1\nligne2');

            const hash = await NFile.checksum('test_nfile/log.txt');
            assert.equal(typeof hash, 'string');
            assert.equal(hash.length, 64);

            // Intégration directe avec NDir via NIDB
            assert.equal(await NDir.exists('test_nfile'), true);
            const listed = await NDir.listFiles('test_nfile');
            assert.equal(listed.length, 2);

            const noOverwrite = await NFile.writeText('test_nfile/log.txt', 'autre', { overwrite: false });
            assert.equal(noOverwrite, null);

            const renamed1 = await NFile.writeText('test_nfile/log.txt', 'v2', { autoRename: true });
            assert.equal(renamed1 !== null, true);
            assert.equal(renamed1.path, 'test_nfile/log_1.txt');
            const renamed2 = await NFile.writeText('test_nfile/log.txt', 'v3', { autoRename: true });
            assert.equal(renamed2 !== null, true);
            assert.equal(renamed2.path, 'test_nfile/log_2.txt');
            assert.equal(await NFile.readText('test_nfile/log_1.txt'), 'v2');
            assert.equal(await NFile.readText('test_nfile/log_2.txt'), 'v3');
            await NFile.delete('test_nfile/log_1.txt');
            await NFile.delete('test_nfile/log_2.txt');

            const copyInfo = await NFile.copy('test_nfile/log.txt', 'test_nfile/log_copy.txt');
            assert.equal(copyInfo !== null, true);
            assert.equal(copyInfo.path, 'test_nfile/log_copy.txt');
            const renInfo = await NFile.rename('test_nfile/log_copy.txt', 'log_ren.txt');
            assert.equal(renInfo !== null, true);
            assert.equal(renInfo.path, 'test_nfile/log_ren.txt');
            assert.equal(await NFile.exists('test_nfile/log_copy.txt'), false);
            assert.equal(await NFile.exists('test_nfile/log_ren.txt'), true);

            const delOk = await NFile.delete('test_nfile/log_ren.txt');
            assert.equal(delOk, true);
            assert.equal(await NFile.exists('test_nfile/log_ren.txt'), false);
        } finally {
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });

    it('gère les opérations OPFS lorsque le pilote fs est actif', async () => {
        if (NFile.driver === 'fs') {
            await NFile.writeJson('test_nfile/cfg.json', { theme: 'dark' });
            const cfg = await NFile.readJson('test_nfile/cfg.json');
            assert.deepEqual(cfg, { theme: 'dark' });

            await NFile.append('test_nfile/log.txt', 'ligne1');
            await NFile.append('test_nfile/log.txt', 'ligne2', { separator: '\n' });
            assert.equal(await NFile.readText('test_nfile/log.txt'), 'ligne1\nligne2');

            const copyInfo = await NFile.copy('test_nfile/log.txt', 'test_nfile/log_copy.txt');
            assert.equal(copyInfo !== null, true);
            const renInfo = await NFile.rename('test_nfile/log_copy.txt', 'log_ren.txt');
            assert.equal(renInfo !== null, true);
            await NFile.delete('test_nfile/cfg.json');
            await NFile.delete('test_nfile/log.txt');
            await NFile.delete('test_nfile/log_ren.txt');
        }
    });

    it('convertit un Blob ou un File en URL objet avec toUrl()', () => {
        const blob = new Blob(['Bonjour'], { type: 'text/plain' });
        const blobUrl = NFile.toUrl(blob);
        assert.equal(typeof blobUrl, 'string');
        assert.equal(blobUrl.startsWith('blob:'), true);
        URL.revokeObjectURL(blobUrl);

        if (typeof File !== 'undefined') {
            const file = new File(['contenu'], 'note.txt', { type: 'text/plain' });
            const fileUrl = NFile.toUrl(file);
            assert.equal(typeof fileUrl, 'string');
            assert.equal(fileUrl.startsWith('blob:'), true);
            URL.revokeObjectURL(fileUrl);
        }

        assert.equal(NFile.toUrl(null), null);
        assert.equal(NFile.toUrl('not-a-blob'), null);
    });
});
