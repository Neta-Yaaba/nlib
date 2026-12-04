import { describe, it, assert } from '../index.js';
import { NLang, NWorker } from '../../index.js';

describe('NWorker (worker/NWorker.js)', () => {
    it('enregistre des handlers statiques et exécute des requêtes avec repli local ou Worker', async () => {
        NWorker.register('addition', ({ a, b }) => a + b);
        NWorker.register('factoryCalc', {
            factory: () => ({
                request: async ({ x }) => x * 2
            })
        });

        assert.equal(NWorker.has('addition'), true);
        assert.equal(typeof NWorker.getHandler('addition'), 'function');
        assert.equal(typeof NWorker.getHandler('factoryCalc')?.request, 'function');

        const ready = await NWorker.init();
        assert.equal(ready, false);

        const res = await NWorker.request('addition', { a: 15, b: 27 });
        assert.equal(res.success, true);
        assert.equal(res.result, 42);

        const factoryRes = await NWorker.request('factoryCalc', { x: 21 });
        assert.equal(factoryRes.success, true);
        assert.equal(factoryRes.result, 42);

        assert.equal(typeof NWorker.isRunning, 'boolean');
        assert.equal(typeof NWorker.isWorkerContext, 'boolean');
        assert.equal(typeof NWorker.isSupported, 'boolean');
        assert.equal(NWorker.pendingCount, 0);

        const missingRes = await NWorker.request('unknown_action', {});
        assert.equal(missingRes.success, false);

        NWorker.unregister('addition');
        NWorker.unregister('factoryCalc');
        assert.equal(NWorker.has('addition'), false);

        NWorker.terminate();
        NWorker.destroy();
        assert.equal(NWorker.isRunning, false);
    });

    it('met en attente request() pendant le ping puis exécute via Worker ou repli local en cas d\'échec', async () => {
        const OriginalWorker = globalThis.Worker;
        try {
            // Cas 1 : ping réussi après délai -> la requête en attente part dans le Worker
            let lastMockWorker = null;
            class MockWorkerSuccess {
                constructor() {
                    lastMockWorker = this;
                }
                postMessage(msg) {
                    if (msg.action === 'ping') {
                        setTimeout(() => {
                            this.onmessage?.({ data: { id: 'ping', action: 'ping', result: true } });
                        }, 15);
                    } else {
                        setTimeout(() => {
                            this.onmessage?.({ data: { id: msg.id, action: msg.action, params: msg.params, result: 99 } });
                        }, 5);
                    }
                }
                terminate() {}
            }
            globalThis.Worker = MockWorkerSuccess;
            NWorker.destroy();

            const initPromise = NWorker.init({ url: 'mock-success.js' });
            const pendingReq = NWorker.request('addition', { a: 1, b: 2 });
            const [ready, workerRes] = await Promise.all([initPromise, pendingReq]);

            assert.equal(ready, true);
            assert.equal(lastMockWorker !== null, true);
            assert.equal(workerRes.success, true);
            assert.equal(workerRes.result, 99);

            NWorker.terminate();
            NWorker.destroy();

            // Cas 2 : erreur du Worker avant le ping -> la requête en attente bascule en repli local
            NWorker.register('addition', ({ a, b }) => a + b);
            class MockWorkerFail {
                postMessage(msg) {
                    if (msg.action === 'ping') {
                        setTimeout(() => {
                            this.onerror?.(new Error('Load failed'));
                        }, 15);
                    }
                }
                terminate() {}
            }
            globalThis.Worker = MockWorkerFail;

            const failInitPromise = NWorker.init({ url: 'mock-fail.js' });
            const fallbackReq = NWorker.request('addition', { a: 20, b: 22 });
            const [failReady, localRes] = await Promise.all([failInitPromise, fallbackReq]);

            assert.equal(failReady, false);
            assert.equal(localRes.success, true);
            assert.equal(localRes.result, 42);

            NWorker.unregister('addition');
            NWorker.terminate();
            NWorker.destroy();
        } finally {
            globalThis.Worker = OriginalWorker;
        }
    });

    it('enregistre par défaut l\'action loadFile via NNetwork selon url et responseType sans lever d\'erreur', async () => {
        assert.equal(NWorker.has('loadFile'), true);
        const OriginalFetch = globalThis.fetch;
        try {
            globalThis.fetch = async (url) => {
                if (url === '/missing') {
                    return {
                        ok: false,
                        status: 404,
                        statusText: 'Not Found',
                        headers: new Headers(),
                        text: async () => ''
                    };
                }
                const payload = '{"ok":true}';
                const bytes = new TextEncoder().encode(payload);
                return {
                    ok: true,
                    status: 200,
                    statusText: 'OK',
                    headers: new Headers({ 'content-type': 'application/json' }),
                    json: async () => JSON.parse(payload),
                    text: async () => payload,
                    blob: async () => new Blob([payload], { type: 'application/json' }),
                    arrayBuffer: async () => bytes.buffer
                };
            };

            const jsonRes = await NWorker.request('loadFile', { url: '/data.json', responseType: 'json', driver: 'fetch' });
            assert.equal(jsonRes.success, true);
            assert.equal(jsonRes.result.ok, true);
            assert.deepEqual(jsonRes.result.data, { ok: true });

            const textRes = await NWorker.request('loadFile', { url: '/data.txt', responseType: 'text', driver: 'fetch' });
            assert.equal(textRes.success, true);
            assert.equal(textRes.result.ok, true);
            assert.equal(textRes.result.data, '{"ok":true}');

            const blobRes = await NWorker.request('loadFile', { url: '/data.bin', driver: 'fetch' });
            assert.equal(blobRes.success, true);
            assert.equal(blobRes.result.ok, true);
            assert.equal(blobRes.result.data instanceof Blob, true);

            const abRes = await NWorker.request('loadFile', { url: '/data.bin', responseType: 'arrayBuffer', driver: 'fetch' });
            assert.equal(abRes.success, true);
            assert.equal(abRes.result.data instanceof ArrayBuffer, true);

            const bytesRes = await NWorker.request('loadFile', { url: '/data.bin', responseType: 'bytes', driver: 'fetch' });
            assert.equal(bytesRes.success, true);
            assert.equal(bytesRes.result.data instanceof Uint8Array, true);

            const errRes = await NWorker.request('loadFile', { url: '/missing', responseType: 'text', driver: 'fetch' });
            assert.equal(errRes.success, true);
            assert.equal(errRes.result.ok, false);
            assert.equal(errRes.result.status, 404);

            const invalidTypeRes = await NWorker.request('loadFile', { url: '/data.txt', responseType: 'xml', driver: 'fetch' });
            assert.equal(invalidTypeRes.success, true);
            assert.equal(invalidTypeRes.result.ok, false);
            assert.equal(invalidTypeRes.result.error, 'INVALID_RESPONSE_TYPE');

            assert.equal(NWorker.has('headFile'), true);
            const headRes = await NWorker.request('headFile', { url: '/data.json', driver: 'fetch' });
            assert.equal(headRes.success, true);
            assert.equal(headRes.result.ok, true);
            assert.equal(headRes.result.status, 200);
            assert.equal(headRes.result.data, null);
            assert.equal(headRes.result.headers['content-type'], 'application/json');

            const loadHeadRes = await NWorker.request('loadFile', { url: '/data.json', headOnly: true, driver: 'fetch' });
            assert.equal(loadHeadRes.success, true);
            assert.equal(loadHeadRes.result.ok, true);
            assert.equal(loadHeadRes.result.data, null);
        } finally {
            globalThis.fetch = OriginalFetch;
        }
    });

    it('enregistre par défaut l\'action addLanguage pour ajouter un dictionnaire dans NLang', async () => {
        assert.equal(NWorker.has('addLanguage'), true);
        NLang.destroy();

        const res = await NWorker.request('addLanguage', {
            code: 'es',
            dictionary: { greeting: 'Hola' }
        });
        assert.equal(res.success, true);
        assert.equal(res.result.ok, true);
        assert.equal(NLang.hasLanguage('es'), true);
        assert.equal(NLang.getLanguage(), 'es');
        assert.equal(NLang.get('greeting'), 'Hola');

        NLang.destroy();
    });
});
