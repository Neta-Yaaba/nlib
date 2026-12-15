import { describe, it, assert } from '../index.js';
import { NNetwork, NCrypto } from '../../index.js';

describe('NNetwork (requests/NNetwork.js)', () => {
    it('configure baseUrl, driver et chiffrement asymétrique CryptoKey', async () => {
        NNetwork.baseUrl = 'https://api.nlib.dev/';
        assert.equal(NNetwork.baseUrl, 'https://api.nlib.dev');
        assert.equal(typeof NNetwork.driver, 'string');
        assert.equal(NNetwork.CHUNK_SIZE, 1024 * 1024);

        NNetwork.baseUrl = 'https://v2.nlib.dev/';
        assert.equal(NNetwork.baseUrl, 'https://v2.nlib.dev');
        NNetwork.driver = 'fetch';
        assert.equal(NNetwork.driver, 'fetch');

        if (NCrypto.isWebCryptoAvailable()) {
            const serverKp = await NCrypto.generateKeyPair();
            if (serverKp) {
                const serverPem = await NCrypto.exportPublicKeyToPem(serverKp.publicKey);
                let clientPubKey = null;
                const origFetch = globalThis.fetch;

                globalThis.fetch = async (url, init) => {
                    const parsed = typeof init.body === 'string' && init.body.startsWith('{')
                        ? JSON.parse(init.body)
                        : null;
                    if (parsed && parsed.type === 'NNETWORK_AUTHENTIFICATION') {
                        clientPubKey = await NCrypto.importPublicKeyFromPem(parsed.client_public_key);
                        const authResponse = await NCrypto.encrypt(
                            JSON.stringify({ server_public_key: serverPem }),
                            clientPubKey
                        );
                        return new Response(authResponse, {
                            status: 200,
                            headers: { 'content-type': 'text/plain' }
                        });
                    }

                    if (String(url).endsWith('/response-only')) {
                        const encryptedResponse = await NCrypto.encrypt(
                            JSON.stringify({ detected: true }),
                            clientPubKey
                        );
                        return new Response(encryptedResponse, {
                            status: 200,
                            headers: { 'content-type': 'text/plain' }
                        });
                    }

                    const rawEncrypted = typeof FormData !== 'undefined' && init.body instanceof FormData
                        ? init.body.get('ENCRYPTED')
                        : init.body;
                    const decryptedReq = JSON.parse(await NCrypto.decrypt(rawEncrypted, serverKp.privateKey));
                    assert.deepEqual(decryptedReq, { hello: 'world' });

                    const encryptedRes = await NCrypto.encrypt(JSON.stringify({ received: decryptedReq.hello }), clientPubKey);
                    return new Response(encryptedRes, {
                        status: 200,
                        headers: { 'content-type': 'application/json', 'x-encrypted': '1' }
                    });
                };

                try {
                    const res = await NNetwork.post({ url: '/secure', body: { hello: 'world' }, encrypt: true, driver: 'fetch' });
                    assert.equal(res.status, true);
                    assert.equal(res.httpStatus, 200);
                    assert.equal(res.code, 'OK');
                    assert.equal(res.error, null);
                    assert.equal('ok' in res, false);
                    assert.deepEqual(res.data, { received: 'world' });

                    const responseOnly = await NNetwork.request({
                        url: '/response-only',
                        method: 'GET',
                        driver: 'fetch'
                    });
                    assert.equal(responseOnly.status, true);
                    assert.deepEqual(responseOnly.data, { detected: true });
                } finally {
                    globalThis.fetch = origFetch;
                    await NNetwork.clearCryptoSession();
                }
            }
        }
    });

    it('configure() applique les options globales via NJson', () => {
        NNetwork.configure({
            driver: 'xhr',
            baseUrl: 'https://cfg.nlib.dev///',
            timeout: 5000,
            headers: { 'X-Test': '1' }
        });

        assert.equal(NNetwork.driver, 'xhr');
        assert.equal(NNetwork.baseUrl, 'https://cfg.nlib.dev');

        NNetwork.configure({
            driver: 'auto',
            baseUrl: null,
            timeout: 0,
            headers: null
        });
        assert.equal(NNetwork.driver, 'auto');
        assert.equal(NNetwork.baseUrl, null);
    });

    it('gère les requêtes annulées avant envoi et les paramètres invalides', async () => {
        if (typeof AbortController !== 'undefined') {
            const controller = new AbortController();
            controller.abort();
            const res = await NNetwork.get({ url: 'https://api.nlib.dev/ping', signal: controller.signal });
            assert.equal(res.status, false);
            assert.equal(res.httpStatus, 0);
            assert.equal(res.code, 'REQUEST_ABORTED');
            assert.equal('ok' in res, false);
        }

        const uploadInvalid = await NNetwork.uploadFile({ url: 'https://api.nlib.dev/upload', file: null });
        assert.equal(uploadInvalid.status, false);
        assert.equal(uploadInvalid.httpStatus, 0);
        assert.equal(uploadInvalid.code, 'INVALID_FILE');
        assert.equal('ok' in uploadInvalid, false);

        assert.deepEqual(await NNetwork.getFilesInfo({ urls: 'invalid' }), []);
        assert.deepEqual(await NNetwork.downloadFiles({ urls: null }), []);
        assert.deepEqual(await NNetwork.uploadFiles({ url: 'https://api.nlib.dev/upload', files: null }), []);
    });

    it('mutualise requestAuthentication() via une promesse unique et retourne la réponse standardisée sur erreur HTTP et getFileInfo()', async () => {
        const serverKp = await NCrypto.generateKeyPair();
        const serverPem = serverKp ? await NCrypto.exportPublicKeyToPem(serverKp.publicKey) : '';
        let authCalls = 0;
        const origFetch = globalThis.fetch;

        globalThis.fetch = async (url, init) => {
            if (init?.method === 'HEAD') {
                return new Response(null, {
                    status: 200,
                    headers: {
                        'content-length': '2048',
                        'content-type': 'application/pdf',
                        'accept-ranges': 'bytes',
                        'content-disposition': 'attachment; filename="rapport.pdf"'
                    }
                });
            }

            if (init?.method === 'POST') {
                const body = JSON.parse(init.body);
                if (body.type === 'NNETWORK_AUTHENTIFICATION') {
                    authCalls++;
                    return new Response(JSON.stringify({ server_public_key: serverPem }), {
                        status: 200,
                        headers: { 'content-type': 'application/json' }
                    });
                }
            }

            return new Response(JSON.stringify({ message: 'Missing' }), {
                status: 404,
                statusText: 'Not Found',
                headers: { 'content-type': 'application/json' }
            });
        };

        try {
            NNetwork.configure({ baseUrl: 'https://api.test.local', driver: 'fetch' });

            if (serverPem) {
                const [a1, a2] = await Promise.all([
                    NNetwork.requestAuthentication(),
                    NNetwork.requestAuthentication()
                ]);
                assert.equal(authCalls, 1);
                assert.equal(a1, a2);
            }

            const notFound = await NNetwork.get({ url: '/missing' });
            assert.equal(notFound.status, false);
            assert.equal(notFound.httpStatus, 404);
            assert.equal(notFound.code, 'HTTP_404');
            assert.equal('ok' in notFound, false);

            const info = await NNetwork.getFileInfo({ url: '/files/rapport.pdf' });
            assert.equal(info.status, true);
            assert.equal(info.httpStatus, 200);
            assert.equal(info.name, 'rapport.pdf');
            assert.equal(info.size, 2048);
            assert.equal(info.acceptsRanges, true);
        } finally {
            globalThis.fetch = origFetch;
            NNetwork.configure({ baseUrl: null, driver: 'auto' });
            await NNetwork.clearCryptoSession();
        }
    });

    it('convertit automatiquement un body JSON (objet ou chaîne) en FormData dans post()', async () => {
        const origFetch = globalThis.fetch;
        let capturedPostBody = null;
        globalThis.fetch = async (url, init) => {
            capturedPostBody = init.body;
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { 'content-type': 'application/json' }
            });
        };
        try {
            NNetwork.configure({ baseUrl: 'https://api.test.local', driver: 'fetch' });

            await NNetwork.post({
                url: '/form-obj',
                body: { nom: 'Alice', meta: { role: 'admin' }, fichier: new Blob(['abc'], { type: 'text/plain' }) }
            });
            assert.equal(capturedPostBody instanceof FormData, true);
            assert.equal(capturedPostBody.get('nom'), 'Alice');
            assert.equal(capturedPostBody.get('meta'), '{"role":"admin"}');
            assert.equal(capturedPostBody.get('fichier') instanceof Blob, true);

            await NNetwork.post({
                url: '/form-str',
                body: '{"ville":"Ouagadougou"}'
            });
            assert.equal(capturedPostBody instanceof FormData, true);
            assert.equal(capturedPostBody.get('ville'), 'Ouagadougou');
        } finally {
            globalThis.fetch = origFetch;
            NNetwork.configure({ baseUrl: null, driver: 'auto' });
        }
    });

    it('exécute le flux en deux étapes via postWithFiles() et bloque l upload si la validation échoue', async () => {
        const origFetch = globalThis.fetch;
        const calls = [];
        globalThis.fetch = async (url, init) => {
            calls.push({ url: String(url), body: init.body });
            if (String(url).endsWith('/validate-fail')) {
                return new Response(JSON.stringify({ error: 'Données invalides' }), {
                    status: 400,
                    headers: { 'content-type': 'application/json' }
                });
            }
            if (String(url).endsWith('/validate-ok')) {
                return new Response(JSON.stringify({ uploadToken: 'tok_123' }), {
                    status: 200,
                    headers: { 'content-type': 'application/json' }
                });
            }
            return new Response(JSON.stringify({ saved: true }), {
                status: 200,
                headers: { 'content-type': 'application/json' }
            });
        };

        try {
            NNetwork.configure({ baseUrl: 'https://api.test.local', driver: 'fetch' });
            const file1 = new Blob(['hello'], { type: 'text/plain' });
            file1.name = 'doc.txt';

            // 1. Validation rejetée : aucun upload ne doit partir
            const rejected = await NNetwork.postWithFiles({
                url: '/validate-fail',
                uploadUrl: '/upload-files',
                body: { titre: 'Test' },
                files: [file1]
            });
            assert.equal(rejected.status, false);
            assert.equal(rejected.step, 'data');
            assert.equal(rejected.uploadResults.length, 0);
            assert.equal(calls.length, 1);

            // 2. Validation réussie : envoi des fichiers avec uploadToken
            calls.length = 0;
            const okRes = await NNetwork.postWithFiles({
                url: '/validate-ok',
                uploadUrl: '/upload-files',
                body: { titre: 'Test' },
                files: [file1]
            });
            assert.equal(okRes.status, true);
            assert.equal(okRes.step, 'complete');
            assert.equal(okRes.uploadResults.length, 1);
            assert.equal(calls.length, 2);
            assert.equal(calls[0].body.get('filesMeta') !== null, true);
            assert.equal(calls[1].body.get('uploadToken'), 'tok_123');
        } finally {
            globalThis.fetch = origFetch;
            NNetwork.configure({ baseUrl: null, driver: 'auto' });
        }
    });

    it('uploadFile(), uploadFiles() et postWithFiles() supportent { url, file } en monobloc et par chunks sans confondre url', async () => {
        const origFetch = globalThis.fetch;
        const calls = [];
        globalThis.fetch = async (url, init) => {
            calls.push({ url, headers: init.headers, body: init.body });
            return new Response(JSON.stringify({ status: true, data: { ok: true } }), {
                status: 200,
                headers: { 'content-type': 'application/json' }
            });
        };

        try {
            NNetwork.configure({ baseUrl: 'https://api.test.local', driver: 'fetch' });
            const blob = new Blob(['abcdefghij'], { type: 'text/plain' });
            blob.name = 'note.txt';
            const descriptor = { url: 'blob:https://app.test/tmp-123', file: blob };

            // 1. Monobloc FormData : l'URL de requête reste '/upload', fileUrl est envoyé dans FormData
            const monoRes = await NNetwork.uploadFile({ url: '/upload', file: descriptor });
            assert.equal(monoRes.status, true);
            assert.equal(monoRes.fileUrl, 'blob:https://app.test/tmp-123');
            assert.equal(calls[0].url, 'https://api.test.local/upload');
            assert.equal(calls[0].body.get('fileUrl'), 'blob:https://app.test/tmp-123');
            assert.equal(calls[0].body.get('fileName'), 'note.txt');

            // 2. Chunks en mode binary : chaque chunk reçoit X-File-Url et l'URL de requête reste '/upload-chunks'
            calls.length = 0;
            const chunkRes = await NNetwork.uploadFile({
                url: '/upload-chunks',
                file: descriptor,
                chunkSize: 4,
                chunkMode: 'binary'
            });
            assert.equal(chunkRes.status, true);
            assert.equal(chunkRes.isChunked, true);
            assert.equal(chunkRes.totalChunks, 3);
            assert.equal(calls.length, 3);
            assert.equal(calls[0].url, 'https://api.test.local/upload-chunks');
            assert.equal(calls[0].headers['X-File-Url'], encodeURIComponent('blob:https://app.test/tmp-123'));

            // 3. uploadFiles + postWithFiles avec { url, file }
            calls.length = 0;
            const listRes = await NNetwork.uploadFiles({ url: '/upload-batch', files: [descriptor, blob] });
            assert.equal(listRes.length, 2);
            assert.equal(listRes[0].fileName, 'note.txt');
            assert.equal(listRes[0].fileUrl, 'blob:https://app.test/tmp-123');
            assert.equal(listRes[1].fileName, 'note.txt');
            assert.equal(listRes[1].fileUrl, null);
            assert.equal(calls[0].url, 'https://api.test.local/upload-batch');

            calls.length = 0;
            const postRes = await NNetwork.postWithFiles({
                url: '/save',
                uploadUrl: '/upload-step2',
                body: { titre: 'Doc' },
                files: [descriptor]
            });
            assert.equal(postRes.status, true);
            assert.equal(calls[0].url, 'https://api.test.local/save');
            const meta = JSON.parse(calls[0].body.get('filesMeta'));
            assert.equal(meta[0].name, 'note.txt');
            assert.equal(meta[0].size, 10);
            assert.equal(meta[0].url, 'blob:https://app.test/tmp-123');
            assert.equal(calls[1].url, 'https://api.test.local/upload-step2');
            assert.equal(calls[1].body.get('fileUrl'), 'blob:https://app.test/tmp-123');
        } finally {
            globalThis.fetch = origFetch;
            NNetwork.configure({ baseUrl: null, driver: 'auto' });
        }
    });
});
