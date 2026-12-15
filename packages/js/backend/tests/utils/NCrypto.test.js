import { describe, it, assert } from '../index.js';
import { NCrypto } from '../../index.js';

describe('NCrypto (utils/NCrypto.js)', () => {
    it('encode/décode Base64 et UTF-8 avec gestion des entrées invalides', () => {
        const bytes = new Uint8Array([78, 76, 105, 98]);
        const b64 = NCrypto.bytesToBase64(bytes);
        assert.equal(b64, 'TkxpYg==');
        assert.equal(NCrypto.bytesToBase64(bytes.buffer), 'TkxpYg==');
        assert.equal(NCrypto.bytesToBase64(new Uint8Array(0)), '');
        assert.equal(NCrypto.bytesToBase64(null), '');

        assert.deepEqual(Array.from(NCrypto.base64ToBytes(b64)), [78, 76, 105, 98]);
        assert.equal(NCrypto.base64ToBytes('###invalide###').length, 0);

        const encoded = NCrypto.encodeBase64('NLib Sécurité');
        assert.equal(NCrypto.decodeBase64(encoded), 'NLib Sécurité');
        assert.equal(NCrypto.encodeBase64(''), '');
        assert.equal(NCrypto.decodeBase64('invalide!'), '');
    });

    it('calcule sha256 (hex, base64, bytes) et génère randomBytes via Web Crypto', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(NCrypto.randomBytes(16).length, 0);
            assert.equal(await NCrypto.sha256('nlib-test'), '');
            assert.equal((await NCrypto.sha256('nlib-test', 'bytes')).length, 0);
            return;
        }

        const rand = NCrypto.randomBytes(16);
        assert.equal(rand instanceof Uint8Array, true);
        assert.equal(rand.length, 16);
        assert.equal(NCrypto.randomBytes(0).length, 0);
        assert.equal(NCrypto.randomBytes(-1).length, 0);

        const hashHex = await NCrypto.sha256('nlib-test', 'hex');
        const hashB64 = await NCrypto.sha256('nlib-test', 'base64');
        const hashBytes = await NCrypto.sha256('nlib-test', 'bytes');

        assert.equal(hashHex.length, 64);
        assert.equal(typeof hashB64, 'string');
        assert.equal(hashBytes instanceof Uint8Array, true);
        assert.equal(hashBytes.length, 32);
        assert.equal(await NCrypto.sha256('nlib-test', 'invalid'), '');
        assert.equal((await NCrypto.sha256(new Uint8Array([1, 2, 3]), 'bytes')).length, 32);
    });

    it('chiffre et déchiffre avec une paire ECDH P-256', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(await NCrypto.generateKeyPair(), null);
            assert.equal(await NCrypto.encrypt('test', null), null);
            assert.equal(await NCrypto.decrypt('invalide', null), null);
            return;
        }

        const keyPair = await NCrypto.generateKeyPair();
        assert.ok(keyPair);
        assert.equal(keyPair.publicKey.algorithm.name, 'ECDH');
        assert.equal(keyPair.publicKey.algorithm.namedCurve, 'P-256');

        const message = 'Message confidentiel 🔒';
        const encrypted = await NCrypto.encrypt(message, keyPair.publicKey);
        assert.equal(typeof encrypted, 'string');
        assert.equal(await NCrypto.decrypt(encrypted, keyPair.privateKey), message);

        const emptyEncrypted = await NCrypto.encrypt('', keyPair.publicKey);
        assert.equal(typeof emptyEncrypted, 'string');
        assert.equal(await NCrypto.decrypt(emptyEncrypted, keyPair.privateKey), '');
        assert.equal(await NCrypto.decrypt('invalide', keyPair.privateKey), null);
        assert.equal(await NCrypto.encrypt('test', null), null);
    });

    it('importe et exporte les clés ECDH au format PEM', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(await NCrypto.importPublicKeyFromPem('invalide'), null);
            assert.equal(await NCrypto.importPrivateKeyFromPem('invalide'), null);
            return;
        }

        const keyPair = await NCrypto.generateKeyPair({ extractable: true });
        assert.ok(keyPair);

        const publicPem = await NCrypto.exportPublicKeyToPem(keyPair.publicKey);
        const privatePem = await NCrypto.exportPrivateKeyToPem(keyPair.privateKey);
        assert.equal(publicPem.includes('BEGIN PUBLIC KEY'), true);
        assert.equal(privatePem.includes('BEGIN PRIVATE KEY'), true);

        const publicKey = await NCrypto.importPublicKeyFromPem(publicPem);
        const privateKey = await NCrypto.importPrivateKeyFromPem(privatePem);
        assert.ok(publicKey);
        assert.ok(privateKey);
        assert.equal(await NCrypto.importPublicKeyFromPem('invalide'), null);
        assert.equal(await NCrypto.importPrivateKeyFromPem('invalide'), null);

        const encrypted = await NCrypto.encrypt('PEM round-trip', publicKey);
        assert.equal(await NCrypto.decrypt(encrypted, privateKey), 'PEM round-trip');
    });

    it('chiffre et déchiffre avec un mot de passe et les limites PBKDF2', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(await NCrypto.encryptWithPassword('test', 'mot-de-passe'), null);
            assert.equal(await NCrypto.decryptWithPassword('invalide', 'mot-de-passe'), null);
            return;
        }

        const password = 'phrase de passe longue';
        const encrypted = await NCrypto.encryptWithPassword('donnée protégée', password, {
            iterations: 100000
        });
        assert.equal(typeof encrypted, 'string');
        assert.equal(await NCrypto.decryptWithPassword(encrypted, password), 'donnée protégée');
        assert.equal(await NCrypto.decryptWithPassword(encrypted, 'autre mot de passe'), null);
        const emptyEncrypted = await NCrypto.encryptWithPassword('', password, { iterations: 100000 });
        assert.equal(await NCrypto.decryptWithPassword(emptyEncrypted, password), '');
        assert.equal(await NCrypto.encryptWithPassword('test', password, { iterations: 99999 }), null);
        assert.equal(await NCrypto.encryptWithPassword('test', password, { iterations: 10000001 }), null);
        assert.equal(await NCrypto.encryptWithPassword('test', '', { iterations: 100000 }), null);
    });

    it('crée automatiquement la clé locale et chiffre les textes en AES-GCM', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(await NCrypto.encryptLocal('test'), null);
            assert.equal(await NCrypto.decryptLocal('invalide'), null);
            assert.equal(NCrypto.getLocalKeyPersistence(), 'unknown');
            return;
        }

        const payload = JSON.stringify({ id: 101, role: 'admin', permissions: ['read', 'write'] });
        const encrypted1 = await NCrypto.encryptLocal(payload);
        const encrypted2 = await NCrypto.encryptLocal(payload);

        assert.equal(typeof encrypted1, 'string');
        assert.equal(encrypted1 !== payload, true);
        assert.equal(encrypted1 !== encrypted2, true);
        assert.equal(await NCrypto.decryptLocal(encrypted1), payload);
        assert.equal(await NCrypto.decryptLocal(encrypted2), payload);

        const [encryptedA, encryptedB] = await Promise.all([
            NCrypto.encryptLocal('Concurrence-1'),
            NCrypto.encryptLocal('Concurrence-2')
        ]);
        assert.equal(await NCrypto.decryptLocal(encryptedA), 'Concurrence-1');
        assert.equal(await NCrypto.decryptLocal(encryptedB), 'Concurrence-2');

        const emptyEncrypted = await NCrypto.encryptLocal('');
        assert.equal(typeof emptyEncrypted, 'string');
        assert.equal(await NCrypto.decryptLocal(emptyEncrypted), '');
        assert.equal(await NCrypto.decryptLocal('invalide'), null);
        assert.equal(
            ['persistent', 'memory'].includes(NCrypto.getLocalKeyPersistence()),
            true
        );
    });
});
