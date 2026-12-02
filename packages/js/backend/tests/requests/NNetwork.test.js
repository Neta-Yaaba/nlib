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
            const kp = await NNetwork.generateClientKeyPair({ modulusLength: 2048 });
            if (kp) {
                await NNetwork.setServerPublicKey(kp.publicKey);
                assert.equal(NNetwork.hasServerPublicKey(), true);
                assert.equal(NNetwork.getServerPublicKey(), kp.publicKey);

                const encrypted = await NNetwork.encryptPayload({ hello: 'world' });
                assert.ok(encrypted && encrypted.data);

                const decrypted = await NNetwork.decryptPayload(encrypted);
                assert.deepEqual(JSON.parse(decrypted), { hello: 'world' });

                await NNetwork.clearCryptoSession();
                assert.equal(NNetwork.hasServerPublicKey(), false);
            }
        }
    });

    it('configure() applique les options globales via NJson', () => {
        NNetwork.configure({
            driver: 'xhr',
            baseUrl: 'https://cfg.nlib.dev///',
            timeout: 5000,
            headers: { 'X-Test': '1' },
            encrypt: false,
            authUrl: 'https://cfg.nlib.dev/auth',
            modulusLength: 2048,
            cryptoHash: 'SHA-256'
        });

        assert.equal(NNetwork.driver, 'xhr');
        assert.equal(NNetwork.baseUrl, 'https://cfg.nlib.dev');

        NNetwork.configure({
            driver: 'auto',
            baseUrl: null,
            timeout: 0,
            headers: null,
            authUrl: '',
            modulusLength: 4096,
            cryptoHash: 'SHA-1'
        });
        assert.equal(NNetwork.driver, 'auto');
        assert.equal(NNetwork.baseUrl, null);
    });

    it('gère les requêtes annulées avant envoi et les paramètres invalides', async () => {
        if (typeof AbortController !== 'undefined') {
            const controller = new AbortController();
            controller.abort();
            const res = await NNetwork.get('https://api.nlib.dev/ping', { signal: controller.signal });
            assert.equal(res.ok, false);
            assert.equal(res.status, 0);
            assert.equal(res.code, 'REQUEST_ABORTED');
        }

        const uploadInvalid = await NNetwork.uploadFile('https://api.nlib.dev/upload', null);
        assert.equal(uploadInvalid.ok, false);
        assert.equal(uploadInvalid.code, 'INVALID_FILE');

        assert.deepEqual(await NNetwork.getFilesInfo('invalid'), []);
        assert.deepEqual(await NNetwork.downloadFiles(null), []);
        assert.deepEqual(await NNetwork.uploadFiles('https://api.nlib.dev/upload', null), []);
    });
});
