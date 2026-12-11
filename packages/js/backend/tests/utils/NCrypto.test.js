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
            return;
        }

        const rand = NCrypto.randomBytes(16);
        assert.equal(rand instanceof Uint8Array, true);
        assert.equal(rand.length, 16);
        assert.equal(NCrypto.randomBytes(0).length, 0);

        const hashHex = await NCrypto.sha256('nlib-test', 'hex');
        const hashB64 = await NCrypto.sha256('nlib-test', 'base64');
        const hashBytes = await NCrypto.sha256('nlib-test', 'bytes');

        assert.equal(hashHex.length, 64);
        assert.equal(typeof hashB64, 'string');
        assert.equal(hashBytes instanceof Uint8Array, true);
        assert.equal(hashBytes.length, 32);
    });

    it('chiffre et déchiffre localement en AES-GCM avec generateLocalKey et setLocalKey', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            assert.equal(await NCrypto.encryptLocal('test'), 'test');
            return;
        }

        NCrypto.setLocalKey(null);
        assert.equal(await NCrypto.encryptLocal('sans-cle'), 'sans-cle');
        assert.equal(await NCrypto.decryptLocal('sans-cle'), 'sans-cle');
        assert.equal(NCrypto.setLocalKey({}), false);

        const localKey = await NCrypto.generateLocalKey();
        assert.ok(localKey);
        assert.equal(NCrypto.setLocalKey(localKey), true);

        const payload = JSON.stringify({ id: 101, role: 'admin', permissions: ['read', 'write'] });
        const encrypted1 = await NCrypto.encryptLocal(payload);
        const encrypted2 = await NCrypto.encryptLocal(payload);

        assert.equal(typeof encrypted1, 'string');
        assert.equal(encrypted1 !== payload, true);
        assert.equal(encrypted1 !== encrypted2, true);
        assert.equal(await NCrypto.decryptLocal(encrypted1), payload);
        assert.equal(await NCrypto.decryptLocal(encrypted2), payload);

        const [c1, c2] = await Promise.all([
            NCrypto.encryptLocal('Concurrence-1'),
            NCrypto.encryptLocal('Concurrence-2')
        ]);
        assert.equal(await NCrypto.decryptLocal(c1), 'Concurrence-1');
        assert.equal(await NCrypto.decryptLocal(c2), 'Concurrence-2');

        assert.equal(await NCrypto.encryptLocal(''), '');
        assert.equal(await NCrypto.decryptLocal('invalide'), 'invalide');
    });

    it('gère le chiffrement hybride RSA-OAEP (SHA-1) + AES-256-CBC en texte', async () => {
        if (!NCrypto.isWebCryptoAvailable()) {
            return;
        }

        assert.equal(await NCrypto.encrypt('sans-cle', null), 'sans-cle');
        assert.equal(await NCrypto.decrypt('invalide', null), 'invalide');

        const keyPair = await NCrypto.generateKeyPair();
        if (keyPair) {
            const pubPem = await NCrypto.exportPublicKeyToPem(keyPair.publicKey);
            assert.equal(pubPem.includes('BEGIN PUBLIC KEY'), true);
            assert.equal(await NCrypto.exportPublicKeyToPem(null), '');

            const importedPub = await NCrypto.importPublicKeyFromPem(pubPem);
            assert.ok(importedPub);
            assert.equal(await NCrypto.importPublicKeyFromPem('invalide'), null);

            const cipherShort = await NCrypto.encrypt('Message Serveur Client', importedPub);
            assert.equal(typeof cipherShort, 'string');
            assert.equal(JSON.parse(cipherShort).type, 'hybrid');
            assert.equal(await NCrypto.decrypt(cipherShort, keyPair.privateKey), 'Message Serveur Client');

            const longMsg = 'X'.repeat(300);
            const cipherHybrid = await NCrypto.encrypt(longMsg, keyPair.publicKey);
            assert.equal(JSON.parse(cipherHybrid).type, 'hybrid');
            assert.equal(await NCrypto.decrypt(cipherHybrid, keyPair.privateKey), longMsg);

            assert.equal(await NCrypto.decrypt('non-json', keyPair.privateKey), 'non-json');
        }
    });
});
