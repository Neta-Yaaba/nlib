import { describe, it, assert } from '../index.js';
import { NCache } from '../../index.js';

describe('NCache (cache/NCache.js)', () => {
    it('gère la configuration et le comportement sûr sans CacheStorage', async () => {
        const origCaches = globalThis.caches;
        globalThis.caches = undefined;

        try {
            NCache.configure({ cacheName: 'test-cache-v1', hostDir: '/test-app' });
            assert.equal(NCache.getCacheName(), 'test-cache-v1');
            assert.equal(NCache.getHostDir(), '/test-app');
            assert.equal(NCache.hasCacheApi(), false);

            assert.equal(await NCache.openCache(), null);
            assert.equal(await NCache.put('https://nlib.dev/a.json', new Response('ok')), false);
            assert.equal(await NCache.match('https://nlib.dev/a.json'), null);
            assert.equal(await NCache.has('https://nlib.dev/a.json'), false);
            assert.equal(await NCache.delete('https://nlib.dev/a.json'), false);
            assert.deepEqual(await NCache.keys(), []);
            assert.equal(await NCache.deleteOldCaches(), 0);
            assert.equal(await NCache.deleteCache(), false);
        } finally {
            globalThis.caches = origCaches;
            NCache.configure({ cacheName: 'nlib-cache-v1', hostDir: '' });
        }
    });

    it('enregistre, lit, liste et supprime les réponses réseau dans CacheStorage', async () => {
        const origCaches = globalThis.caches;
        const stores = new Map();

        globalThis.caches = {
            async open(name) {
                if (!stores.has(name)) {
                    stores.set(name, new Map());
                }
                const bucket = stores.get(name);
                return {
                    async match(req) {
                        const key = typeof req === 'string' ? req : req.url;
                        return bucket.get(key);
                    },
                    async put(req, res) {
                        const key = typeof req === 'string' ? req : req.url;
                        bucket.set(key, res);
                    },
                    async delete(req) {
                        const key = typeof req === 'string' ? req : req.url;
                        return bucket.delete(key);
                    },
                    async keys() {
                        return Array.from(bucket.keys()).map((url) => ({ url }));
                    }
                };
            },
            async keys() {
                return Array.from(stores.keys());
            },
            async delete(name) {
                return stores.delete(name);
            }
        };

        try {
            NCache.configure({ cacheName: 'app-v2', hostDir: '/app' });
            await globalThis.caches.open('app-v1');

            assert.equal(NCache.hasCacheApi(), true);
            assert.notEqual(await NCache.openCache(), null);

            // Validation URL via NUrl et validation Response / GET
            assert.equal(await NCache.put('', new Response('x')), false);
            assert.equal(await NCache.put('ftp://invalid.dev/file', new Response('x')), false);
            assert.equal(await NCache.put('https://nlib.dev/a.json', 'not-a-response'), false);
            assert.equal(await NCache.put(new Request('https://nlib.dev/submit', { method: 'POST' }), new Response('ok')), false);

            // Enregistrement et lecture (URL absolue et relative)
            const res = new Response(JSON.stringify({ ok: true }), {
                headers: { 'content-type': 'application/json' }
            });
            assert.equal(await NCache.put('https://nlib.dev/api/status.json', res), true);
            assert.equal(await NCache.put('/app/style.css', new Response('body{}')), true);

            assert.equal(await NCache.has('https://nlib.dev/api/status.json'), true);
            assert.equal(await NCache.has('/app/style.css'), true);
            assert.equal(await NCache.has(''), false);

            const cached = await NCache.match('https://nlib.dev/api/status.json');
            assert.notEqual(cached, null);
            assert.deepEqual(await cached.json(), { ok: true });

            const urls = await NCache.keys();
            assert.equal(urls.includes('https://nlib.dev/api/status.json'), true);
            assert.equal(urls.includes('/app/style.css'), true);

            assert.equal(await NCache.delete('https://nlib.dev/api/status.json'), true);
            assert.equal(await NCache.delete('https://nlib.dev/api/status.json'), false);
            assert.equal(await NCache.has('https://nlib.dev/api/status.json'), false);

            assert.equal(await NCache.deleteOldCaches(), 1);
            assert.equal(await NCache.deleteCache(), true);
            assert.equal(await NCache.has('/app/style.css'), false);
        } finally {
            globalThis.caches = origCaches;
            NCache.configure({ cacheName: 'nlib-cache-v1', hostDir: '' });
        }
    });
});
