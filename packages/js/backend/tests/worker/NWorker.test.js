import { describe, it, assert } from '../index.js';
import { NWorker } from '../../index.js';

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
});
