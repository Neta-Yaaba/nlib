/**
 * @file NCrypto.js
 * @module @nlib/js-backend/utils/NCrypto
 * @description Classe utilitaire statique pour le hachage, l'encodage Base64 et le chiffrement Web Crypto.
 */

/**
 * @class NCrypto
 * @classdesc Utilitaire statique d'opérations cryptographiques, de hachage et d'encodage Base64.
 *
 * @example <caption>Exemple 1 : Hachage SHA-256 et encodage Base64</caption>
 * const hash = await NCrypto.sha256('nlib-secret');
 * const b64 = NCrypto.encodeBase64('Bonjour NLib');
 * console.log(NCrypto.decodeBase64(b64)); // 'Bonjour NLib'
 *
 * @example <caption>Exemple 2 : Chiffrement hybride RSA-OAEP + AES-256-CBC</caption>
 * const keyPair = await NCrypto.generateKeyPair();
 * if (keyPair) {
 *     const encrypted = await NCrypto.encrypt('{"id":42}', keyPair.publicKey);
 *     const decrypted = await NCrypto.decrypt(encrypted, keyPair.privateKey);
 *     console.log(decrypted); // '{"id":42}'
 * }
 *
 * @example <caption>Exemple 3 : Chiffrement local AES-256-GCM</caption>
 * const localKey = await NCrypto.generateLocalKey();
 * if (localKey) {
 *     NCrypto.setLocalKey(localKey);
 *     const token = await NCrypto.encryptLocal('{"role":"admin"}');
 *     const raw = await NCrypto.decryptLocal(token);
 *     console.log(raw); // '{"role":"admin"}'
 * }
 */
export class NCrypto {

    /**
     * Clé locale AES-256-GCM utilisée par `encryptLocal()` et `decryptLocal()`.
     * @type {CryptoKey|null}
     * @private
     */
    static #localKey = null;

    // =========================================================================
    // Méthodes publiques — Environnement, Aléatoire & Encodage Base64
    // =========================================================================

    /**
     * Vérifie si l'API Web Crypto est disponible dans l'environnement courant.
     *
     * @static
     * @method isWebCryptoAvailable
     * @returns {boolean} `true` si Web Crypto est disponible, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier le support Web Crypto</caption>
     * if (NCrypto.isWebCryptoAvailable()) {
     *     console.log('Web Crypto prêt.');
     * }
     *
     * @example <caption>Exemple 2 : Stocker l'état de disponibilité</caption>
     * const canEncrypt = NCrypto.isWebCryptoAvailable();
     * console.log(canEncrypt);
     */
    static isWebCryptoAvailable() {
        return (
            typeof globalThis !== 'undefined' &&
            !!globalThis.crypto?.subtle &&
            typeof globalThis.crypto.getRandomValues === 'function'
        );
    }

    /**
     * Génère un tableau d'octets aléatoires.
     *
     * @static
     * @method randomBytes
     * @param {number} [length=16] - Nombre d'octets à générer.
     * @returns {Uint8Array} Tableau d'octets aléatoires, ou tableau vide en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Générer un vecteur de 16 octets</caption>
     * const iv = NCrypto.randomBytes(16);
     * console.log(iv.length); // 16
     *
     * @example <caption>Exemple 2 : Générer un sel encodé en Base64</caption>
     * const salt = NCrypto.bytesToBase64(NCrypto.randomBytes(32));
     */
    static randomBytes(length = 16) {
        if (!NCrypto.isWebCryptoAvailable()) {
            return new Uint8Array(0);
        }

        if (!Number.isInteger(length) || length < 1) {
            return new Uint8Array(0);
        }

        try {
            const bytes = new Uint8Array(length);

            for (let offset = 0; offset < length; offset += 65536) {
                globalThis.crypto.getRandomValues(
                    bytes.subarray(offset, Math.min(offset + 65536, length))
                );
            }

            return bytes;
        } catch {
            return new Uint8Array(0);
        }
    }

    /**
     * Convertit un tampon binaire en chaîne Base64.
     *
     * @static
     * @method bytesToBase64
     * @param {Uint8Array|ArrayBuffer} bytes - Données binaires à encoder.
     * @returns {string} Chaîne Base64, ou `''` si l'entrée est invalide.
     *
     * @example <caption>Exemple 1 : Encoder un Uint8Array</caption>
     * console.log(NCrypto.bytesToBase64(new Uint8Array([78, 76, 105, 98]))); // 'TkxpYg=='
     *
     * @example <caption>Exemple 2 : Encoder un ArrayBuffer</caption>
     * const buffer = new Uint8Array([1, 2, 3, 4]).buffer;
     * console.log(NCrypto.bytesToBase64(buffer)); // 'AQIDBA=='
     */
    static bytesToBase64(bytes) {
        const data = bytes instanceof ArrayBuffer
            ? new Uint8Array(bytes)
            : bytes;

        if (!(data instanceof Uint8Array) || data.length === 0) {
            return '';
        }

        let binary = '';
        const chunkSize = 0x8000;

        for (let i = 0; i < data.length; i += chunkSize) {
            binary += String.fromCharCode(
                ...data.subarray(i, i + chunkSize)
            );
        }

        return btoa(binary);
    }

    /**
     * Décode une chaîne Base64 en tableau d'octets.
     *
     * @static
     * @method base64ToBytes
     * @param {string} base64 - Chaîne Base64 à décoder.
     * @returns {Uint8Array} Tableau d'octets décodé, ou tableau vide si invalide.
     *
     * @example <caption>Exemple 1 : Décoder une chaîne Base64</caption>
     * const bytes = NCrypto.base64ToBytes('TkxpYg==');
     * console.log(Array.from(bytes)); // [78, 76, 105, 98]
     *
     * @example <caption>Exemple 2 : Entrée invalide</caption>
     * const empty = NCrypto.base64ToBytes('###invalide###');
     * console.log(empty.length); // 0
     */
    static base64ToBytes(base64) {
        if (typeof base64 !== 'string' || !base64.trim()) {
            return new Uint8Array(0);
        }

        try {
            const binary = atob(base64.replace(/\s+/g, ''));
            const bytes = new Uint8Array(binary.length);

            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }

            return bytes;
        } catch {
            return new Uint8Array(0);
        }
    }

    /**
     * Encode une chaîne UTF-8 en Base64.
     *
     * @static
     * @method encodeBase64
     * @param {string} text - Texte à encoder.
     * @returns {string} Chaîne Base64, ou `''` si l'entrée est invalide.
     *
     * @example <caption>Exemple 1 : Encodage UTF-8</caption>
     * console.log(NCrypto.encodeBase64('NLib 🔒'));
     *
     * @example <caption>Exemple 2 : Chaîne accentuée</caption>
     * console.log(NCrypto.encodeBase64('Sécurité')); // 'U8OpY3VyaXTDqQ=='
     */
    static encodeBase64(text) {
        if (typeof text !== 'string' || !text.length) {
            return '';
        }

        return NCrypto.bytesToBase64(
            new TextEncoder().encode(text)
        );
    }

    /**
     * Décode une chaîne Base64 en texte UTF-8.
     *
     * @static
     * @method decodeBase64
     * @param {string} base64 - Chaîne Base64 à décoder.
     * @returns {string} Texte décodé, ou `''` si le décodage échoue.
     *
     * @example <caption>Exemple 1 : Décodage vers UTF-8</caption>
     * const encoded = NCrypto.encodeBase64('Bonjour');
     * console.log(NCrypto.decodeBase64(encoded)); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Entrée invalide</caption>
     * console.log(NCrypto.decodeBase64('invalide!')); // ''
     */
    static decodeBase64(base64) {
        const bytes = NCrypto.base64ToBytes(base64);

        if (!bytes.length) {
            return '';
        }

        try {
            return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
            return '';
        }
    }

    // =========================================================================
    // Méthodes publiques — Hachage SHA-256
    // =========================================================================

    /**
     * Calcule l'empreinte SHA-256 d'une donnée.
     *
     * @static
     * @async
     * @method sha256
     * @param {string|Uint8Array|any} data - Donnée à hacher.
     * @param {'hex'|'base64'|'bytes'} [outputFormat='hex'] - Format de sortie souhaité.
     * @returns {Promise<string|Uint8Array>} Empreinte au format demandé, ou valeur vide en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Empreinte hexadécimale</caption>
     * const hex = await NCrypto.sha256('nlib');
     * console.log(hex.length); // 64
     *
     * @example <caption>Exemple 2 : Empreinte binaire</caption>
     * const bytes = await NCrypto.sha256('nlib', 'bytes');
     * console.log(bytes.length); // 32
     */
    static async sha256(data, outputFormat = 'hex') {
        const emptyFallback = outputFormat === 'bytes' ? new Uint8Array(0) : '';

        if (!NCrypto.isWebCryptoAvailable()) {
            return emptyFallback;
        }

        try {
            const input = data instanceof Uint8Array
                ? data
                : new TextEncoder().encode(String(data ?? ''));

            const digest = new Uint8Array(
                await globalThis.crypto.subtle.digest('SHA-256', input)
            );

            if (outputFormat === 'bytes') {
                return digest;
            }

            if (outputFormat === 'base64') {
                return NCrypto.bytesToBase64(digest);
            }

            return Array.from(digest)
                .map(byte => byte.toString(16).padStart(2, '0'))
                .join('');
        } catch {
            return emptyFallback;
        }
    }

    // =========================================================================
    // Méthodes publiques — Gestion des clés RSA-OAEP
    // =========================================================================

    /**
     * Génère une paire de clés asymétriques RSA-OAEP 4096 bits (`SHA-1`).
     *
     * @static
     * @async
     * @method generateKeyPair
     * @returns {Promise<CryptoKeyPair|null>} Paire de clés `{ publicKey, privateKey }`, ou `null` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Générer une paire de clés RSA</caption>
     * const pair = await NCrypto.generateKeyPair();
     *
     * @example <caption>Exemple 2 : Générer puis exporter la clé publique</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const pem = pair ? await NCrypto.exportPublicKeyToPem(pair.publicKey) : '';
     */
    static async generateKeyPair() {
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.generateKey(
                {
                    name: 'RSA-OAEP',
                    modulusLength: 4096,
                    publicExponent: new Uint8Array([1, 0, 1]),
                    hash: 'SHA-1'
                },
                true,
                ['encrypt', 'decrypt']
            );
        } catch {
            return null;
        }
    }

    /**
     * Exporte une clé publique `CryptoKey` au format PEM SPKI.
     *
     * @static
     * @async
     * @method exportPublicKeyToPem
     * @param {CryptoKey} publicKey - Clé publique à exporter.
     * @returns {Promise<string>} Clé formatée en PEM, ou `''` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Exporter une clé publique</caption>
     * const pair = await NCrypto.generateKeyPair();
     * if (pair) {
     *     const pem = await NCrypto.exportPublicKeyToPem(pair.publicKey);
     *     console.log(pem);
     * }
     *
     * @example <caption>Exemple 2 : Clé invalide</caption>
     * const pem = await NCrypto.exportPublicKeyToPem(null);
     * console.log(pem); // ''
     */
    static async exportPublicKeyToPem(publicKey) {
        if (!publicKey || !NCrypto.isWebCryptoAvailable()) {
            return '';
        }

        try {
            const buffer = await globalThis.crypto.subtle.exportKey(
                'spki',
                publicKey
            );

            const base64 = NCrypto.bytesToBase64(buffer);
            const formatted = (base64.match(/.{1,64}/g) || []).join('\n');

            return `-----BEGIN PUBLIC KEY-----\n${formatted}\n-----END PUBLIC KEY-----`;
        } catch {
            return '';
        }
    }

    /**
     * Importe une clé publique RSA-OAEP (`SHA-1`) depuis une chaîne PEM SPKI.
     *
     * @static
     * @async
     * @method importPublicKeyFromPem
     * @param {string} pemKey - Clé publique au format PEM.
     * @returns {Promise<CryptoKey|null>} Clé publique importée, ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Importer une clé publique PEM</caption>
     * const pubKey = await NCrypto.importPublicKeyFromPem(pemString);
     *
     * @example <caption>Exemple 2 : Importer puis chiffrer</caption>
     * const serverKey = await NCrypto.importPublicKeyFromPem(serverPem);
     * if (serverKey) {
     *     const encrypted = await NCrypto.encrypt('Ping', serverKey);
     * }
     */
    static async importPublicKeyFromPem(pemKey) {
        if (typeof pemKey !== 'string' || !NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        try {
            // Nettoyer le PEM : retirer header/footer et tous les espaces/retours à la ligne
            const pemHeader = '-----BEGIN PUBLIC KEY-----';
            const pemFooter = '-----END PUBLIC KEY-----';
            let pemContents = pemKey.replace(pemHeader, '').replace(pemFooter, '');
            pemContents = pemContents.replace(/\s+/g, '');

            const binaryKeyBuffer = NCrypto.base64ToBytes(pemContents);
            if (!binaryKeyBuffer.length) {
                return null;
            }

            return await globalThis.crypto.subtle.importKey(
                'spki',
                binaryKeyBuffer,
                {
                    name: 'RSA-OAEP',
                    hash: 'SHA-1'
                },
                true,
                ['encrypt']
            );
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes publiques — Chiffrement hybride (RSA-OAEP + AES-256-CBC)
    // =========================================================================

    /**
     * Chiffre un texte en mode hybride (AES-256-CBC pour le texte, RSA-OAEP pour la clé).
     *
     * @static
     * @async
     * @method encrypt
     * @param {string} data - Texte à chiffrer.
     * @param {CryptoKey} publicKey - Clé publique RSA.
     * @returns {Promise<string>} Chaîne JSON chiffrée (`{ type: 'hybrid', key, iv, data }`), ou `data` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Chiffrer un message</caption>
     * const payload = await NCrypto.encrypt('Message confidentiel', keyPair.publicKey);
     * console.log(typeof payload); // 'string'
     *
     * @example <caption>Exemple 2 : Chiffrer un JSON sérialisé volumineux</caption>
     * const largeText = JSON.stringify({ token: 'x'.repeat(300), items: [1, 2, 3] });
     * const payload = await NCrypto.encrypt(largeText, keyPair.publicKey);
     */
    static async encrypt(data, publicKey) {
        if (typeof data !== 'string' || !data || !NCrypto.isWebCryptoAvailable() || !publicKey) {
            return data;
        }

        try {
            const bytes = new TextEncoder().encode(data);

            const aesKey = await globalThis.crypto.subtle.generateKey(
                { name: 'AES-CBC', length: 256 },
                true,
                ['encrypt']
            );

            const iv = NCrypto.randomBytes(16);
            if (!iv.length) {
                return data;
            }

            const encryptedData = await globalThis.crypto.subtle.encrypt(
                { name: 'AES-CBC', iv },
                aesKey,
                bytes
            );

            const rawKey = await globalThis.crypto.subtle.exportKey(
                'raw',
                aesKey
            );

            const encryptedKey = await globalThis.crypto.subtle.encrypt(
                { name: 'RSA-OAEP' },
                publicKey,
                rawKey
            );

            return JSON.stringify({
                type: 'hybrid',
                key: NCrypto.bytesToBase64(encryptedKey),
                iv: NCrypto.bytesToBase64(iv),
                data: NCrypto.bytesToBase64(encryptedData)
            });
        } catch {
            return data;
        }
    }

    /**
     * Déchiffre une chaîne JSON hybride produite par `encrypt()` à l'aide d'une clé privée RSA.
     *
     * @static
     * @async
     * @method decrypt
     * @param {string} encryptedPayload - Chaîne JSON chiffrée produite par `encrypt()`.
     * @param {CryptoKey} privateKey - Clé privée RSA.
     * @returns {Promise<string>} Texte déchiffré, ou `encryptedPayload` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Déchiffrer une charge hybride</caption>
     * const clearText = await NCrypto.decrypt(payload, keyPair.privateKey);
     * console.log(clearText);
     *
     * @example <caption>Exemple 2 : Repli sur la donnée d'origine si invalide</caption>
     * const res = await NCrypto.decrypt('texte-non-chiffre', keyPair.privateKey);
     * console.log(res); // 'texte-non-chiffre'
     */
    static async decrypt(encryptedPayload, privateKey) {
        if (typeof encryptedPayload !== 'string' || !encryptedPayload || !privateKey || !NCrypto.isWebCryptoAvailable()) {
            return encryptedPayload;
        }

        let payload = null;
        try {
            payload = JSON.parse(encryptedPayload);
        } catch {
            return encryptedPayload;
        }

        if (!payload || typeof payload !== 'object' || payload.type !== 'hybrid' || !payload.key || !payload.iv || !payload.data) {
            return encryptedPayload;
        }

        try {
            const encryptedKey = NCrypto.base64ToBytes(payload.key);
            const rawKey = await globalThis.crypto.subtle.decrypt(
                { name: 'RSA-OAEP' },
                privateKey,
                encryptedKey
            );

            const aesKey = await globalThis.crypto.subtle.importKey(
                'raw',
                rawKey,
                { name: 'AES-CBC', length: 256 },
                false,
                ['decrypt']
            );

            const iv = NCrypto.base64ToBytes(payload.iv);
            const encryptedData = NCrypto.base64ToBytes(payload.data);

            const decrypted = await globalThis.crypto.subtle.decrypt(
                { name: 'AES-CBC', iv },
                aesKey,
                encryptedData
            );

            return new TextDecoder().decode(decrypted);
        } catch {
            return encryptedPayload;
        }
    }

    // =========================================================================
    // Méthodes publiques — Chiffrement local AES-256-GCM
    // =========================================================================

    /**
     * Génère une clé locale AES-256-GCM non exportable pour le chiffrement local.
     *
     * @static
     * @async
     * @method generateLocalKey
     * @returns {Promise<CryptoKey|null>} Clé `CryptoKey` AES-GCM générée, ou `null` si Web Crypto échoue.
     *
     * @example <caption>Exemple 1 : Générer et enregistrer la clé locale</caption>
     * const key = await NCrypto.generateLocalKey();
     * if (key) {
     *     NCrypto.setLocalKey(key);
     * }
     *
     * @example <caption>Exemple 2 : Vérifier la génération de clé</caption>
     * const localKey = await NCrypto.generateLocalKey();
     * console.log(Boolean(localKey));
     */
    static async generateLocalKey() {
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.generateKey(
                {
                    name: 'AES-GCM',
                    length: 256
                },
                false,
                ['encrypt', 'decrypt']
            );
        } catch {
            return null;
        }
    }

    /**
     * Définit la clé locale AES-256-GCM utilisée par `encryptLocal()` et `decryptLocal()`.
     *
     * @static
     * @method setLocalKey
     * @param {CryptoKey|null} key - Clé `CryptoKey` AES-GCM non extractible, ou `null` pour réinitialiser.
     * @returns {boolean} `true` si la clé a été acceptée, sinon `false`.
     *
     * @example <caption>Exemple 1 : Activer une clé locale générée</caption>
     * const key = await NCrypto.generateLocalKey();
     * console.log(NCrypto.setLocalKey(key)); // true
     *
     * @example <caption>Exemple 2 : Réinitialiser la clé locale</caption>
     * console.log(NCrypto.setLocalKey(null)); // true
     */
    static setLocalKey(key) {
        if (key === null) {
            NCrypto.#localKey = null;
            return true;
        }
        if (!NCrypto.#isValidLocalKey(key)) {
            return false;
        }
        NCrypto.#localKey = key;
        return true;
    }

    /**
     * Chiffre localement un texte en AES-256-GCM.
     *
     * @static
     * @async
     * @method encryptLocal
     * @param {string} data - Texte à chiffrer localement.
     * @returns {Promise<string>} Chaîne Base64 chiffrée, ou `data` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Chiffrer un texte JSON</caption>
     * const token = await NCrypto.encryptLocal('{"userId":7,"role":"admin"}');
     *
     * @example <caption>Exemple 2 : Chiffrer une chaîne</caption>
     * const cipher = await NCrypto.encryptLocal('Préférences confidentielles');
     */
    static async encryptLocal(data) {
        if (typeof data !== 'string' || !data || !NCrypto.isWebCryptoAvailable()) {
            return data;
        }

        const key = NCrypto.#localKey;
        if (!key) {
            return data;
        }

        try {
            const bytes = new TextEncoder().encode(data);

            // Génération d'un IV aléatoire de 96 bits.
            const iv = NCrypto.randomBytes(12);
            if (iv.length !== 12) {
                return data;
            }

            const encrypted = await globalThis.crypto.subtle.encrypt(
                {
                    name: 'AES-GCM',
                    iv,
                    tagLength: 128
                },
                key,
                bytes
            );

            const cipherBytes = new Uint8Array(encrypted);
            const result = new Uint8Array(1 + iv.length + cipherBytes.length);

            // Version du format de chiffrement.
            result[0] = 0x04;

            result.set(iv, 1);
            result.set(cipherBytes, 13);

            return NCrypto.bytesToBase64(result);
        } catch {
            return data;
        }
    }

    /**
     * Déchiffre une donnée produite par `encryptLocal()`.
     *
     * @static
     * @async
     * @method decryptLocal
     * @param {string} encryptedData - Chaîne Base64 chiffrée.
     * @returns {Promise<string>} Texte déchiffré, ou `encryptedData` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Déchiffrer un objet JSON</caption>
     * const raw = await NCrypto.decryptLocal(token);
     * const obj = raw ? JSON.parse(raw) : null;
     *
     * @example <caption>Exemple 2 : Déchiffrer une chaîne</caption>
     * const text = await NCrypto.decryptLocal(cipher);
     * console.log(text);
     */
    static async decryptLocal(encryptedData) {
        if (typeof encryptedData !== 'string' || !encryptedData || !NCrypto.isWebCryptoAvailable()) {
            return encryptedData;
        }

        const key = NCrypto.#localKey;
        if (!key) {
            return encryptedData;
        }

        const combined = NCrypto.base64ToBytes(encryptedData);

        if (
            combined.length < 30 ||
            combined[0] !== 0x04
        ) {
            return encryptedData;
        }

        try {
            const iv = combined.slice(1, 13);
            const cipherBytes = combined.slice(13);

            const decrypted = await globalThis.crypto.subtle.decrypt(
                {
                    name: 'AES-GCM',
                    iv,
                    tagLength: 128
                },
                key,
                cipherBytes
            );

            return new TextDecoder().decode(decrypted);
        } catch {
            return encryptedData;
        }
    }

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Vérifie qu'une clé est une `CryptoKey` AES-GCM valide avec usages `encrypt` et `decrypt`
     * et non extractible.
     *
     * @static
     * @private
     * @method #isValidLocalKey
     * @param {any} key - Clé candidate.
     * @returns {boolean} `true` si la clé est une `CryptoKey` AES-GCM valide et non extractible.
     *
     * @example <caption>Exemple 1 : Clé AES-GCM valide</caption>
     * // Interne : NCrypto.#isValidLocalKey(cryptoKey) -> true
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * // Interne : NCrypto.#isValidLocalKey(null) -> false
     */
    static #isValidLocalKey(key) {
        return Boolean(
            key &&
            typeof key === 'object' &&
            key.type === 'secret' &&
            key.algorithm?.name === 'AES-GCM' &&
            key.extractable === false &&
            Array.isArray(key.usages) &&
            key.usages.includes('encrypt') &&
            key.usages.includes('decrypt')
        );
    }
}

export default NCrypto;
