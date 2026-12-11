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
                    const parsed = JSON.parse(init.body);
                    if (parsed.type === 'NNETWORK_AUTHENTIFICATION') {
                        clientPubKey = await NCrypto.importPublicKeyFromPem(parsed.client_public_key);
                        return new Response(JSON.stringify({ server_public_key: serverPem }), {
                            status: 200,
                            headers: { 'content-type': 'application/json' }
                        });
                    }

                    assert.equal(parsed.type, 'hybrid');
                    const decryptedReq = JSON.parse(await NCrypto.decrypt(init.body, serverKp.privateKey));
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
});
