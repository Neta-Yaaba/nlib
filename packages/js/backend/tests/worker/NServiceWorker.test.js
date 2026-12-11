import { describe, it, assert } from '../index.js';
import { NServiceWorker } from '../../index.js';

/**
 * Crée un mock léger en mémoire de l'API `CacheStorage` (`globalThis.caches`).
 */
function createMockCaches() {
    const store = new Map();

    const cacheObj = {
        async put(reqOrUrl, response) {
            const key = typeof reqOrUrl === 'string' ? reqOrUrl : reqOrUrl.url;
            store.set(key, response);
        },
        async match(reqOrUrl) {
            const key = typeof reqOrUrl === 'string' ? reqOrUrl : reqOrUrl.url;
            const found = store.get(key);
            return found ? (typeof found.clone === 'function' ? found.clone() : found) : undefined;
        },
        async delete(reqOrUrl) {
            const key = typeof reqOrUrl === 'string' ? reqOrUrl : reqOrUrl.url;
            return store.delete(key);
        },
        async keys() {
            return Array.from(store.keys()).map((url) => ({ url }));
        }
    };

    return {
        store,
        api: {
            async open() {
                return cacheObj;
            },
            async keys() {
                return ['nlib_cache'];
            },
            async delete() {
                store.clear();
                return true;
            }
        }
    };
}

describe('NServiceWorker (worker/NServiceWorker.js)', () => {
    it('configure entryPoint, routes, événements et active/désactive le mode Monkey Patch', async () => {
        NServiceWorker.destroy();

        let enabledEvent = null;
        let disabledCalled = false;
        NServiceWorker.event.on('enabled', (payload) => {
            enabledEvent = payload;
        });
        NServiceWorker.event.on('disabled', () => {
            disabledCalled = true;
        });

        NServiceWorker.configure({
            entryPoint: '/index.html',
            defaultStrategy: 'network-first',
            defaultTtl: 120
        });

        assert.equal(NServiceWorker.entryPoint, '/index.html');
        assert.equal(NServiceWorker.mode, 'inactive');

        NServiceWorker.addRoute({
            match: '/api/mock-hello',
            strategy: 'cache-only'
        });

        const status = await NServiceWorker.enable({ forceMonkeyPatch: true, autoPrecache: false });
        assert.equal(status.ok, true);
        assert.equal(NServiceWorker.isMonkeyPatched, true);
        assert.equal(NServiceWorker.mode, 'monkey-patch');
        assert.equal(enabledEvent?.mode, 'monkey-patch');

        const response = await NServiceWorker.handleRequest('/api/mock-hello');
        assert.ok(response instanceof Response);
        assert.equal(response.status, 503);

        await NServiceWorker.disable();
        assert.equal(disabledCalled, true);
        assert.equal(NServiceWorker.isMonkeyPatched, false);
        assert.equal(NServiceWorker.isEnabled, false);
        assert.equal(typeof NServiceWorker.isNativeSupported, 'boolean');
        assert.equal(typeof NServiceWorker.isServiceWorkerScope, 'boolean');

        // Respect de monkeyPatch: false
        await NServiceWorker.enable({ monkeyPatch: false, autoPrecache: false });
        assert.equal(NServiceWorker.isMonkeyPatched, false);
        await NServiceWorker.disable();

        NServiceWorker.configure('{"defaultStrategy":"cache-first"}').clearRoutes();
        NServiceWorker.destroy();
        assert.equal(NServiceWorker.isEnabled, false);
        assert.equal(NServiceWorker.entryPoint, null);
    });

    it('gère precache, resolveFileUrl, stratégies de cache et expiration TTL', async () => {
        const prevCaches = globalThis.caches;
        const prevFetch = globalThis.fetch;
        const mockCaches = createMockCaches();
        let fetchCount = 0;

        globalThis.caches = mockCaches.api;
        globalThis.fetch = async (url) => {
            fetchCount++;
            return new Response(`body:${url}:${fetchCount}`, {
                status: 200,
                headers: { 'content-type': 'text/plain' }
            });
        };

        try {
            NServiceWorker.destroy();
            NServiceWorker.configure({
                defaultStrategy: 'cache-first',
                defaultTtl: 60
            });
            NServiceWorker.addRoute({ match: '.txt', strategy: 'cache-first', ttl: 60 });

            const cachedCount = await NServiceWorker.precache(['/assets/readme.txt']);
            assert.equal(cachedCount, 1);
            assert.equal(fetchCount, 1);

            // Second precache sans forceRefresh réutilise le cache
            const cachedAgain = await NServiceWorker.precache(['/assets/readme.txt']);
            assert.equal(cachedAgain, 1);
            assert.equal(fetchCount, 1);

            // Lecture cache-first sans nouvel appel fetch
            const res1 = await NServiceWorker.handleRequest('/assets/readme.txt');
            assert.equal(await res1.text(), 'body:/assets/readme.txt:1');
            assert.equal(fetchCount, 1);

            // resolveFileUrl depuis le cache
            const dataUrl = await NServiceWorker.resolveFileUrl('/assets/readme.txt');
            assert.ok(dataUrl.startsWith('data:text/plain;base64,'));
            assert.equal(fetchCount, 1);

            // Simulation d'une entrée expirée via x-nlib-expires-at
            mockCaches.store.set('/assets/expired.txt', new Response('old', {
                status: 200,
                headers: {
                    'content-type': 'text/plain',
                    'x-nlib-expires-at': String(Date.now() - 5000)
                }
            }));

            const resRefreshed = await NServiceWorker.handleRequest('/assets/expired.txt', { strategy: 'cache-first', ttl: 60 });
            assert.equal(await resRefreshed.text(), 'body:/assets/expired.txt:2');
            assert.equal(fetchCount, 2);

            // network-only appelle toujours le réseau
            const resNetOnly = await NServiceWorker.handleRequest('/assets/readme.txt', { strategy: 'network-only' });
            assert.equal(await resNetOnly.text(), 'body:/assets/readme.txt:3');
            assert.equal(fetchCount, 3);
        } finally {
            NServiceWorker.destroy();
            globalThis.caches = prevCaches;
            globalThis.fetch = prevFetch;
        }
    });
});
