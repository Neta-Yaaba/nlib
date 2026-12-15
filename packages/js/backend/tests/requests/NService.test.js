import { describe, it, assert } from '../index.js';
import { NService, NIDB, NNetwork } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `indexedDB` pour tester `NService` via `NIDB`.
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

describe('NService (requests/NService.js)', () => {
    it('configure lastId (int), persiste dans NIDB et sélectionne un seul driver', async () => {
        const prevIndexedDB = globalThis.indexedDB;
        globalThis.indexedDB = createMockIndexedDB();

        try {
            NIDB.dbName = 'nservice_test_db';
            NIDB.version = 1;
            await NIDB.open();
            await NIDB.clear();

            NService.destroy();
            NService.configure({
                id: 'sync_events',
                url: 'https://api.nlib.dev/events',
                lastId: '10',
                persistLastId: true,
                pollingInterval: 2000
            });

            assert.equal(NService.serviceId, 'sync_events');
            assert.equal(NService.url, 'https://api.nlib.dev/events');
            assert.equal(NService.lastId, 10);
            assert.equal(NService.isRunning, false);
            assert.equal(NService.activeDriver, null);
            assert.equal(['websocket', 'sse', 'polling'].includes(NService.driver), true);

            const saved = await NService.saveLastId('25');
            assert.equal(saved, true);
            assert.equal(NService.lastId, 25);

            // Réinitialisation mémoire puis rechargement depuis NIDB
            NService.configure({ lastId: 0 });
            assert.equal(NService.lastId, 0);
            const loaded = await NService.loadLastId();
            assert.equal(loaded, 25);

            await NService.resetLastId('0');
            assert.equal(NService.lastId, 0);

            assert.equal(typeof NService.refreshId, 'function');
            assert.equal(typeof NService.fetchId, 'function');
            assert.equal(NService.pollingInterval, 2000);
            assert.equal(typeof NService.isWebSocketAvailable, 'boolean');
            assert.equal(typeof NService.isSseAvailable, 'boolean');
            assert.equal(typeof NService.isPollingAvailable, 'boolean');

            NService.configure('{"pollingInterval":3000}');
            assert.equal(NService.pollingInterval, 3000);

            const fn = () => {};
            NService.on('id', fn).off('id', fn);

            NService.destroy();
            assert.equal(NService.isRunning, false);
            assert.equal(NService.serviceId, 'default');
        } finally {
            NService.destroy();
            NIDB.close();
            NIDB.dbName = 'nlib_db';
            NIDB.version = 1;
            globalThis.indexedDB = prevIndexedDB;
        }
    });

    it('synchronise via refreshId et send en mode polling', async () => {
        const origGet = NNetwork.get;
        const origPost = NNetwork.post;
        const prevFetch = globalThis.fetch;

        globalThis.fetch = async () => new Response('0');
        NNetwork.get = async () => ({ status: true, httpStatus: 200, data: '{"lastId": 77}' });
        NNetwork.post = async () => ({ status: true, httpStatus: 200, data: '88' });

        try {
            NService.destroy();
            NService.configure({
                id: 'poll_test',
                url: 'https://api.nlib.dev/events',
                driver: 'polling',
                persistLastId: false
            });

            const events = [];
            NService.on('change', (id) => events.push(id));

            const refreshed = await NService.refreshId();
            assert.equal(refreshed, 77);
            assert.equal(NService.lastId, 77);

            const sent = await NService.send('80');
            assert.equal(sent, true);
            assert.equal(NService.lastId, 88);
            assert.deepEqual(events, [77, 88]);
        } finally {
            NService.destroy();
            NNetwork.get = origGet;
            NNetwork.post = origPost;
            globalThis.fetch = prevFetch;
        }
    });

    it('gère les moteurs websocket et sse avec mise à jour de lastId', async () => {
        const prevWebSocket = globalThis.WebSocket;
        const prevEventSource = globalThis.EventSource;
        const wsMessages = [];

        class MockWebSocket {
            constructor(url) {
                this.url = url;
                this.readyState = 1;
                queueMicrotask(() => {
                    if (this.onopen) this.onopen();
                });
            }
            send(val) {
                wsMessages.push(val);
            }
            close() {
                this.readyState = 3;
            }
        }

        class MockEventSource {
            constructor(url) {
                this.url = url;
                this.readyState = 1;
                queueMicrotask(() => {
                    if (this.onopen) this.onopen();
                });
            }
            close() {
                this.readyState = 2;
            }
        }

        globalThis.WebSocket = MockWebSocket;
        globalThis.EventSource = MockEventSource;

        try {
            NService.destroy();
            const wsStart = await NService.start({
                id: 'ws_test',
                url: 'https://api.nlib.dev/ws',
                driver: 'websocket',
                lastId: '10',
                persistLastId: false
            });
            assert.equal(wsStart.ok, true);
            assert.equal(wsStart.driver, 'websocket');
            assert.equal(NService.activeDriver, 'websocket');
            assert.equal(await NService.send(15), true);
            assert.equal(NService.lastId, 15);
            assert.equal(wsMessages.includes('15'), true);
            await NService.stop();

            const sseStart = await NService.start({
                id: 'sse_test',
                url: 'https://api.nlib.dev/sse',
                driver: 'sse',
                lastId: 20,
                persistLastId: false
            });
            assert.equal(sseStart.ok, true);
            assert.equal(sseStart.driver, 'sse');
            assert.equal(NService.activeDriver, 'sse');
            await NService.stop();
        } finally {
            NService.destroy();
            globalThis.WebSocket = prevWebSocket;
            globalThis.EventSource = prevEventSource;
        }
    });
});
