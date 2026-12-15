/**
 * @file NCrypto.js
 * @module @nlib/js-backend/utils/NCrypto
 * @description Fournit des fonctions de hachage, d'encodage et de chiffrement de texte.
 *
 * Format NC2 (puis encodé en Base64URL sans remplissage) :
 * ```
 * octet 0      version = 0x02
 * octet 1      mode    = 0x01 ECDH | 0x02 mot de passe | 0x03 local
 * en-tête      mode 0x01 : clé publique éphémère P-256, point non compressé (65 octets : 0x04 || X || Y)
 *              mode 0x02 : itérations (uint32 big-endian) || sel (16 octets)
 *              mode 0x03 : (vide)
 * iv           12 octets aléatoires
 * données      AES-256-GCM : texte UTF-8 chiffré || tag (16 octets)
 * AAD          tous les octets avant l'iv (version, mode, en-tête)
 * clé AES      mode 0x01 : HKDF-SHA-256(ikm = secret ECDH 32 octets, salt = vide, info = "NC2-ECDH" || clé éphémère 65 octets)
 *              mode 0x02 : PBKDF2-HMAC-SHA-256(mot de passe UTF-8, sel, itérations, 32 octets)
 *              mode 0x03 : clé AES-256-GCM locale non extractible
 * ```
 */

/**
 * @class NCrypto
 * @classdesc Utilitaire statique d'opérations cryptographiques, de hachage et d'encodage Base64.
 *
 * @example <caption>Exemple 1 : Chiffrement à clé publique</caption>
 * const pair = await NCrypto.generateKeyPair();
 * if (pair) {
 *     const token = await NCrypto.encrypt('Bonjour NLib', pair.publicKey);
 *     console.log(await NCrypto.decrypt(token, pair.privateKey)); // 'Bonjour NLib'
 * }
 *
 * @example <caption>Exemple 2 : Chiffrement par mot de passe</caption>
 * const token = await NCrypto.encryptWithPassword('texte secret', 'mot-de-passe-solide');
 * console.log(await NCrypto.decryptWithPassword(token, 'mot-de-passe-solide'));
 *
 * @example <caption>Exemple 3 : Chiffrement local</caption>
 * const token = await NCrypto.encryptLocal('{"role":"admin"}');
 * console.log(await NCrypto.decryptLocal(token)); // '{"role":"admin"}'
 */
export class NCrypto {

    // =========================================================================
    // Propriétés privées internes
    // =========================================================================

    /**
     * Clé AES-GCM utilisée pour le chiffrement local.
     * @type {CryptoKey|null}
     * @private
     */
    static #localKey = null;

    /**
     * Promesse de chargement de la clé locale en cours.
     * @type {Promise<CryptoKey|null>|null}
     * @private
     */
    static #localKeyPromise = null;

    /**
     * État de persistance de la clé locale.
     * @type {'persistent'|'memory'|'unknown'}
     * @private
     */
    static #localKeyPersistence = 'unknown';

    // =========================================================================
    // Constantes privées internes
    // =========================================================================

    /**
     * Identifiant de stockage de la clé locale.
     * @type {string}
     * @private
     */
    static #LOCAL_KEY_STORAGE_ID = 'nlib.crypto.local-key.v2';

    /**
     * Version du format d'enveloppe NC2.
     * @type {number}
     * @private
     */
    static #VERSION = 0x02;

    /**
     * Identifiant du mode ECDH.
     * @type {number}
     * @private
     */
    static #MODE_ECDH = 0x01;

    /**
     * Identifiant du mode mot de passe.
     * @type {number}
     * @private
     */
    static #MODE_PASSWORD = 0x02;

    /**
     * Identifiant du mode de chiffrement local.
     * @type {number}
     * @private
     */
    static #MODE_LOCAL = 0x03;

    /**
     * Valeur de contexte de dérivation ECDH.
     * @type {string}
     * @private
     */
    static #ECDH_INFO = 'NC2-ECDH';

    /**
     * Longueur du point public ECDH P-256.
     * @type {number}
     * @private
     */
    static #POINT_LENGTH = 65;

    /**
     * Longueur du sel PBKDF2.
     * @type {number}
     * @private
     */
    static #SALT_LENGTH = 16;

    /**
     * Longueur du vecteur d'initialisation AES-GCM.
     * @type {number}
     * @private
     */
    static #IV_LENGTH = 12;

    /**
     * Longueur du tag d'authentification AES-GCM.
     * @type {number}
     * @private
     */
    static #TAG_LENGTH = 16;

    /**
     * Nombre d'itérations PBKDF2 par défaut.
     * @type {number}
     * @private
     */
    static #PBKDF2_DEFAULT_ITERATIONS = 600000;

    /**
     * Nombre minimum d'itérations PBKDF2.
     * @type {number}
     * @private
     */
    static #PBKDF2_MIN_ITERATIONS = 100000;

    /**
     * Nombre maximum d'itérations PBKDF2.
     * @type {number}
     * @private
     */
    static #PBKDF2_MAX_ITERATIONS = 10000000;

    // =========================================================================
    // Méthodes privées — Encodage et enveloppe NC2
    // =========================================================================

    /**
     * Convertit un texte en octets UTF-8.
     *
     * @static
     * @method #utf8
     *
     * @param {string} text - Texte à convertir.
     * @returns {Uint8Array} Octets UTF-8.
     *
     * @example <caption>Exemple 1 : Texte simple</caption>
     * // Interne : #utf8('NLib') produit les octets UTF-8 du texte.
     *
     * @example <caption>Exemple 2 : Texte Unicode</caption>
     * // Interne : #utf8('Sécurité') produit les octets UTF-8 du texte.
     */
    static #utf8(text) {
        return new TextEncoder().encode(text);
    }

    /**
     * Assemble plusieurs tableaux d'octets.
     *
     * @static
     * @method #concat
     *
     * @param {...Uint8Array} parts - Tableaux à assembler.
     * @returns {Uint8Array} Tableau assemblé.
     *
     * @example <caption>Exemple 1 : Segments d'en-tête</caption>
     * // Interne : #concat(version, mode, point) assemble l'en-tête NC2.
     *
     * @example <caption>Exemple 2 : Enveloppe complète</caption>
     * // Interne : #concat(head, iv, encrypted) assemble l'enveloppe NC2.
     */
    static #concat(...parts) {
        const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
        let offset = 0;
        for (const part of parts) {
            out.set(part, offset);
            offset += part.length;
        }
        return out;
    }

    /**
     * Encode une valeur numérique sur 32 bits.
     *
     * @static
     * @method #u32
     *
     * @param {number} value - Valeur à encoder.
     * @returns {Uint8Array} Valeur encodée.
     *
     * @example <caption>Exemple 1 : Itérations PBKDF2</caption>
     * // Interne : #u32(600000) encode le nombre d'itérations.
     *
     * @example <caption>Exemple 2 : Valeur d'en-tête</caption>
     * // Interne : #u32(1000000) encode une valeur de configuration.
     */
    static #u32(value) {
        return new Uint8Array([value >>> 24, value >>> 16, value >>> 8, value]);
    }

    /**
     * Encode des octets en Base64URL.
     *
     * @static
     * @method #encodeBase64Url
     *
     * @param {Uint8Array} bytes
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Enveloppe NC2</caption>
     * // Interne : #encodeBase64Url(bytes) encode l'enveloppe.
     *
     * @example <caption>Exemple 2 : Clé publique éphémère</caption>
     * // Interne : #encodeBase64Url(point) encode les octets du point.
     */
    static #encodeBase64Url(bytes) {
        return NCrypto.bytesToBase64(bytes)
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/g, '');
    }

    /**
     * Décode une chaîne Base64URL.
     *
     * @static
     * @method #decodeBase64Url
     *
     * @param {string} text
     * @returns {Uint8Array|null} Octets décodés.
     *
     * @example <caption>Exemple 1 : Enveloppe NC2</caption>
     * // Interne : #decodeBase64Url(token) lit les octets de l'enveloppe.
     *
     * @example <caption>Exemple 2 : Données binaires</caption>
     * // Interne : #decodeBase64Url(encodedBytes) décode des octets.
     */
    static #decodeBase64Url(text) {
        if (
            typeof text !== 'string' ||
            !text ||
            !/^[A-Za-z0-9_-]+$/.test(text) ||
            text.length % 4 === 1
        ) {
            return null;
        }

        const base64 = text
            .replace(/-/g, '+')
            .replace(/_/g, '/')
            .padEnd(text.length + ((4 - (text.length % 4)) % 4), '=');
        const bytes = NCrypto.base64ToBytes(base64);
        return bytes.length === 0 ? null : bytes;
    }

    /**
     * Chiffre un texte et produit son enveloppe NC2.
     *
     * @static
     * @async
     * @method #seal
     *
     * @param {CryptoKey} aesKey - Clé AES-GCM (usage `encrypt`).
     * @param {Uint8Array} head - Version, mode et en-tête spécifique (authentifiés comme AAD).
     * @param {string} data - Texte à chiffrer.
     * @returns {Promise<string|null>} Enveloppe Base64URL.
     *
     * @example <caption>Exemple 1 : Chiffrement ECDH</caption>
     * // Interne : #seal(aesKey, head, text) produit une enveloppe NC2.
     *
     * @example <caption>Exemple 2 : Chiffrement local</caption>
     * // Interne : #seal(localKey, head, text) produit une enveloppe NC2.
     */
    static async #seal(aesKey, head, data) {
        const iv = NCrypto.randomBytes(NCrypto.#IV_LENGTH);
        if (iv.length !== NCrypto.#IV_LENGTH) {
            return null;
        }

        const encrypted = new Uint8Array(await globalThis.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv, additionalData: head, tagLength: 128 },
            aesKey,
            NCrypto.#utf8(data)
        ));
        return NCrypto.#encodeBase64Url(NCrypto.#concat(head, iv, encrypted));
    }

    /**
     * Déchiffre le contenu d'une enveloppe NC2.
     *
     * @static
     * @async
     * @method #open
     *
     * @param {CryptoKey} aesKey - Clé AES-GCM (usage `decrypt`).
     * @param {Uint8Array} bytes - Enveloppe complète décodée.
     * @param {number} headEnd - Position de fin de l'en-tête (début de l'iv).
     * @returns {Promise<string|null>}
     *
     * @example <caption>Exemple 1 : Enveloppe locale</caption>
     * // Interne : #open(localKey, bytes, 2) déchiffre le texte local.
     *
     * @example <caption>Exemple 2 : Enveloppe ECDH</caption>
     * // Interne : #open(aesKey, bytes, headEnd) déchiffre le texte ECDH.
     */
    static async #open(aesKey, bytes, headEnd) {
        const ivEnd = headEnd + NCrypto.#IV_LENGTH;
        if (bytes.length < ivEnd + NCrypto.#TAG_LENGTH) {
            return null;
        }

        const decrypted = await globalThis.crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: bytes.subarray(headEnd, ivEnd),
                additionalData: bytes.subarray(0, headEnd),
                tagLength: 128
            },
            aesKey,
            bytes.subarray(ivEnd)
        );
        return new TextDecoder('utf-8', { fatal: true }).decode(decrypted);
    }

    /**
     * Dérive une clé AES-GCM à partir d'un secret ECDH.
     *
     * @static
     * @async
     * @method #deriveEcdhKey
     *
     * @param {Uint8Array} secret - Secret partagé ECDH (32 octets).
     * @param {Uint8Array} ephemeralPoint - Clé publique éphémère (65 octets).
     * @param {'encrypt'|'decrypt'} usage - Usage de la clé dérivée.
     * @returns {Promise<CryptoKey>} Clé dérivée.
     *
     * @example <caption>Exemple 1 : Clé de chiffrement</caption>
     * // Interne : #deriveEcdhKey(secret, point, 'encrypt') dérive une clé de chiffrement.
     *
     * @example <caption>Exemple 2 : Clé de déchiffrement</caption>
     * // Interne : #deriveEcdhKey(secret, point, 'decrypt') dérive une clé de déchiffrement.
     */
    static async #deriveEcdhKey(secret, ephemeralPoint, usage) {
        try {
            const ikm = await globalThis.crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
            return await globalThis.crypto.subtle.deriveKey(
                {
                    name: 'HKDF',
                    hash: 'SHA-256',
                    salt: new Uint8Array(0),
                    info: NCrypto.#concat(NCrypto.#utf8(NCrypto.#ECDH_INFO), ephemeralPoint)
                },
                ikm,
                { name: 'AES-GCM', length: 256 },
                false,
                [usage]
            );
        } finally {
            secret.fill(0);
        }
    }

    /**
     * Dérive une clé AES-GCM à partir d'un mot de passe.
     *
     * @static
     * @async
     * @method #derivePasswordKey
     *
     * @param {string} password - Mot de passe.
     * @param {Uint8Array} salt - Sel de dérivation.
     * @param {number} iterations - Nombre d'itérations.
     * @param {'encrypt'|'decrypt'} usage - Usage de la clé dérivée.
     * @returns {Promise<CryptoKey>} Clé dérivée.
     * @example <caption>Exemple 1 : Clé de chiffrement</caption>
     * // Interne : #derivePasswordKey(password, salt, 600000, 'encrypt') dérive une clé.
     *
     * @example <caption>Exemple 2 : Clé de déchiffrement</caption>
     * // Interne : #derivePasswordKey(password, salt, 600000, 'decrypt') dérive une clé.
     */
    static async #derivePasswordKey(password, salt, iterations, usage) {
        const passwordKey = await globalThis.crypto.subtle.importKey(
            'raw', NCrypto.#utf8(password), 'PBKDF2', false, ['deriveKey']
        );
        return globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
            passwordKey,
            { name: 'AES-GCM', length: 256 },
            false,
            [usage]
        );
    }

    /**
     * Convertit une clé PEM en octets DER.
     *
     * @static
     * @method #pemToDer
     *
     * @param {string} pem - Clé PEM.
     * @param {string} label - Libellé de la clé.
     * @returns {Uint8Array} Clé encodée en DER.
     * @example <caption>Exemple 1 : Clé publique</caption>
     * // Interne : #pemToDer(publicPem, 'PUBLIC KEY') prépare les octets d'import.
     *
     * @example <caption>Exemple 2 : Clé privée</caption>
     * // Interne : #pemToDer(privatePem, 'PRIVATE KEY') prépare les octets d'import.
     */
    static #pemToDer(pem, label) {
        if (typeof pem !== 'string') {
            return new Uint8Array(0);
        }
        const body = pem
            .replace(`-----BEGIN ${label}-----`, '')
            .replace(`-----END ${label}-----`, '')
            .replace(/\s+/g, '');
        return NCrypto.base64ToBytes(body);
    }

    /**
     * Convertit des octets DER en clé PEM.
     *
     * @static
     * @method #derToPem
     *
     * @param {ArrayBuffer|Uint8Array} buffer - Clé encodée en DER.
     * @param {string} label - Libellé de la clé.
     * @returns {string} Clé encodée en PEM.
     * @example <caption>Exemple 1 : Clé publique</caption>
     * // Interne : #derToPem(publicDer, 'PUBLIC KEY') formate une clé publique.
     *
     * @example <caption>Exemple 2 : Clé privée</caption>
     * // Interne : #derToPem(privateDer, 'PRIVATE KEY') formate une clé privée.
     */
    static #derToPem(buffer, label) {
        const base64 = NCrypto.bytesToBase64(buffer);
        const formatted = (base64.match(/.{1,64}/g) || []).join('\n');
        return `-----BEGIN ${label}-----\n${formatted}\n-----END ${label}-----`;
    }

    // =========================================================================
    // Méthodes privées — Clé locale
    // =========================================================================

    /**
     * Génère une clé locale AES-GCM.
     *
     * @static
     * @async
     * @method #generateLocalKey
     * @returns {Promise<CryptoKey|null>} Clé locale.
     *
     * @example <caption>Exemple 1 : Génération interne</caption>
     * // Interne : #generateLocalKey() génère une clé locale.
     *
     * @example <caption>Exemple 2 : Utilisation à la première demande</caption>
     * // Interne : #loadLocalKey(true) utilise la clé générée.
     */
    static async #generateLocalKey() {
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.generateKey(
                { name: 'AES-GCM', length: 256 },
                false,
                ['encrypt', 'decrypt']
            );
        } catch {
            return null;
        }
    }

    /**
     * Récupère la clé locale.
     *
     * @static
     * @async
     * @method #getLocalKey
     *
     * @param {boolean} createIfMissing - Indique si une clé doit être créée.
     * @returns {Promise<CryptoKey|null>} Clé locale.
     *
     * @example <caption>Exemple 1 : Accès pour le chiffrement</caption>
     * // Interne : #getLocalKey(true) récupère ou crée une clé.
     *
     * @example <caption>Exemple 2 : Accès pour le déchiffrement</caption>
     * // Interne : #getLocalKey(false) récupère une clé existante.
     */
    static async #getLocalKey(createIfMissing) {
        if (NCrypto.#localKey) {
            return NCrypto.#localKey;
        }

        if (NCrypto.#localKeyPromise) {
            const pendingKey = await NCrypto.#localKeyPromise;
            if (pendingKey || !createIfMissing) {
                return pendingKey;
            }
        }

        const pending = NCrypto.#loadLocalKey(createIfMissing);
        NCrypto.#localKeyPromise = pending;
        try {
            return await pending;
        } finally {
            if (NCrypto.#localKeyPromise === pending) {
                NCrypto.#localKeyPromise = null;
            }
        }
    }

    /**
     * Charge la clé locale.
     *
     * @static
     * @async
     * @method #loadLocalKey
     *
     * @param {boolean} createIfMissing - Indique si une clé doit être créée.
     * @returns {Promise<CryptoKey|null>} Clé locale.
     *
     * @example <caption>Exemple 1 : Charger une clé existante</caption>
     * // Interne : #loadLocalKey(false) restaure la clé locale.
     *
     * @example <caption>Exemple 2 : Créer une clé locale</caption>
     * // Interne : #loadLocalKey(true) crée une clé si nécessaire.
     */
    static async #loadLocalKey(createIfMissing) {
        let nidb = null;
        let databaseReady = false;

        try {
            const databaseModule = await import('../database/NIDB.js');
            nidb = databaseModule.NIDB;
            databaseReady = nidb.isAvailable && await nidb.open();
            if (databaseReady) {
                const savedKey = await nidb.get(NCrypto.#LOCAL_KEY_STORAGE_ID);
                if (NCrypto.#isValidLocalKey(savedKey)) {
                    NCrypto.#localKey = savedKey;
                    NCrypto.#localKeyPersistence = 'persistent';
                    return savedKey;
                }
            }
        } catch {
            nidb = null;
            databaseReady = false;
        }

        if (!createIfMissing) {
            return null;
        }

        const generatedKey = await NCrypto.#generateLocalKey();
        if (!generatedKey) {
            return null;
        }

        if (databaseReady) {
            try {
                const insertedKey = await nidb.add(NCrypto.#LOCAL_KEY_STORAGE_ID, generatedKey);
                if (insertedKey !== null && insertedKey !== undefined) {
                    NCrypto.#localKey = generatedKey;
                    NCrypto.#localKeyPersistence = 'persistent';
                    return generatedKey;
                }

                const concurrentKey = await nidb.get(NCrypto.#LOCAL_KEY_STORAGE_ID);
                if (NCrypto.#isValidLocalKey(concurrentKey)) {
                    NCrypto.#localKey = concurrentKey;
                    NCrypto.#localKeyPersistence = 'persistent';
                    return concurrentKey;
                }

                const replacedKey = await nidb.put(NCrypto.#LOCAL_KEY_STORAGE_ID, generatedKey);
                if (replacedKey !== null && replacedKey !== undefined) {
                    NCrypto.#localKey = generatedKey;
                    NCrypto.#localKeyPersistence = 'persistent';
                    return generatedKey;
                }
            } catch {
                databaseReady = false;
            }
        }

        NCrypto.#localKey = generatedKey;
        NCrypto.#localKeyPersistence = 'memory';
        NCrypto.#warnMemoryOnly();
        return generatedKey;
    }

    /**
     * Signale le stockage local de la clé en mémoire.
     *
     * @static
     * @method #warnMemoryOnly
     *
     * @example <caption>Exemple 1 : Persistance indisponible</caption>
     * // Interne : #loadLocalKey(true) signale le stockage mémoire de la clé.
     *
     * @example <caption>Exemple 2 : Repli de stockage</caption>
     * // Interne : #warnMemoryOnly() informe sur la durée de conservation locale.
     */
    static #warnMemoryOnly() {
        if (typeof console !== 'undefined' && typeof console.warn === 'function') {
            console.warn('NCrypto: la clé locale AES-GCM est conservée uniquement en mémoire; NIDB/IndexedDB est indisponible. Les données chiffrées seront illisibles après rechargement.');
        }
    }

    /**
     * Vérifie une clé locale AES-GCM.
     *
     * @static
     * @method #isValidLocalKey
     *
     * @param {any} key - Clé candidate.
     * @returns {boolean} Résultat de la vérification.
     *
     * @example <caption>Exemple 1 : Clé restaurée</caption>
     * // Interne : #isValidLocalKey(savedKey) vérifie une clé restaurée.
     *
     * @example <caption>Exemple 2 : Clé générée</caption>
     * // Interne : #isValidLocalKey(generatedKey) vérifie une clé générée.
     */
    static #isValidLocalKey(key) {
        return Boolean(
            key &&
            typeof key === 'object' &&
            key.type === 'secret' &&
            key.algorithm?.name === 'AES-GCM' &&
            key.algorithm?.length === 256 &&
            key.extractable === false &&
            Array.isArray(key.usages) &&
            key.usages.includes('encrypt') &&
            key.usages.includes('decrypt')
        );
    }

    // =========================================================================
    // Méthodes publiques — Environnement, Aléatoire & Encodage Base64
    // =========================================================================

    /**
     * Indique la disponibilité des fonctions Web Crypto.
     *
     * @static
     * @method isWebCryptoAvailable
     * @returns {boolean} État de disponibilité.
     *
     * @example <caption>Exemple 1 : Vérifier Web Crypto</caption>
     * if (NCrypto.isWebCryptoAvailable()) { console.log('Web Crypto prêt.'); }
     *
     * @example <caption>Exemple 2 : Utiliser l'état</caption>
     * const canEncrypt = NCrypto.isWebCryptoAvailable();
     */
    static isWebCryptoAvailable() {
        return (
            typeof globalThis !== 'undefined' &&
            !!globalThis.crypto?.subtle &&
            typeof globalThis.crypto.getRandomValues === 'function'
        );
    }

    /**
     * Génère des octets aléatoires.
     *
     * @static
     * @method randomBytes
     * @param {number} [length=16] - Longueur du tableau.
     * @returns {Uint8Array} Octets générés.
     *
     * @example <caption>Exemple 1 : Vecteur de 16 octets</caption>
     * const iv = NCrypto.randomBytes(16);
     *
     * @example <caption>Exemple 2 : Sel encodé en Base64</caption>
     * const salt = NCrypto.bytesToBase64(NCrypto.randomBytes(32));
     */
    static randomBytes(length = 16) {
        if (!NCrypto.isWebCryptoAvailable() || !Number.isInteger(length) || length < 1) {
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
     * Encode des octets en Base64.
     *
     * @static
     * @method bytesToBase64
     * @param {Uint8Array|ArrayBuffer} bytes - Octets à encoder.
     * @returns {string} Texte Base64.
     *
     * @example <caption>Exemple 1 : Uint8Array</caption>
     * NCrypto.bytesToBase64(new Uint8Array([78, 76, 105, 98])); // 'TkxpYg=='
     *
     * @example <caption>Exemple 2 : ArrayBuffer</caption>
     * NCrypto.bytesToBase64(new Uint8Array([1, 2, 3, 4]).buffer); // 'AQIDBA=='
     */
    static bytesToBase64(bytes) {
        const data = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;

        if (!(data instanceof Uint8Array) || data.length === 0) {
            return '';
        }

        const parts = [];
        for (let i = 0; i < data.length; i += 0x8000) {
            parts.push(String.fromCharCode.apply(null, data.subarray(i, i + 0x8000)));
        }
        return btoa(parts.join(''));
    }

    /**
     * Décode une chaîne Base64 en octets.
     *
     * @static
     * @method base64ToBytes
     * @param {string} base64 - Texte Base64.
     * @returns {Uint8Array} Octets décodés.
     *
     * @example <caption>Exemple 1 : Décoder</caption>
     * Array.from(NCrypto.base64ToBytes('TkxpYg==')); // [78, 76, 105, 98]
     *
     * @example <caption>Exemple 2 : Décoder des octets</caption>
     * Array.from(NCrypto.base64ToBytes('AQIDBA==')); // [1, 2, 3, 4]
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
     * Encode un texte en Base64.
     *
     * @static
     * @method encodeBase64
     * @param {string} text - Texte à encoder.
     * @returns {string} Texte Base64.
     *
     * @example <caption>Exemple 1 : Accents</caption>
     * NCrypto.encodeBase64('Sécurité'); // 'U8OpY3VyaXTDqQ=='
     *
     * @example <caption>Exemple 2 : Aller-retour</caption>
     * NCrypto.decodeBase64(NCrypto.encodeBase64('NLib 🔒')); // 'NLib 🔒'
     */
    static encodeBase64(text) {
        if (typeof text !== 'string' || !text.length) {
            return '';
        }
        return NCrypto.bytesToBase64(NCrypto.#utf8(text));
    }

    /**
     * Décode un texte Base64.
     *
     * @static
     * @method decodeBase64
     * @param {string} base64 - Texte Base64.
     * @returns {string} Texte décodé.
     *
     * @example <caption>Exemple 1 : Décoder</caption>
     * NCrypto.decodeBase64('Qm9uam91cg=='); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Décoder un texte UTF-8</caption>
     * NCrypto.decodeBase64(NCrypto.encodeBase64('NLib 🔒')); // 'NLib 🔒'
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
     * Calcule une empreinte SHA-256.
     *
     * @static
     * @async
     * @method sha256
     * @param {string|Uint8Array|ArrayBuffer} data - Donnée à hacher.
     * @param {'hex'|'base64'|'bytes'} [outputFormat='hex'] - Format de l'empreinte.
     * @returns {Promise<string|Uint8Array>} Empreinte calculée.
     *
     * @example <caption>Exemple 1 : Hexadécimal</caption>
     * (await NCrypto.sha256('nlib')).length; // 64
     *
     * @example <caption>Exemple 2 : Octets</caption>
     * (await NCrypto.sha256('nlib', 'bytes')).length; // 32
     */
    static async sha256(data, outputFormat = 'hex') {
        const emptyFallback = outputFormat === 'bytes' ? new Uint8Array(0) : '';

        if (
            !['hex', 'base64', 'bytes'].includes(outputFormat) ||
            !NCrypto.isWebCryptoAvailable()
        ) {
            return emptyFallback;
        }

        try {
            let input;
            if (typeof data === 'string') {
                input = NCrypto.#utf8(data);
            } else if (data instanceof Uint8Array) {
                input = data;
            } else if (data instanceof ArrayBuffer) {
                input = new Uint8Array(data);
            } else {
                return emptyFallback;
            }

            const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', input));

            if (outputFormat === 'bytes') {
                return digest;
            }
            if (outputFormat === 'base64') {
                return NCrypto.bytesToBase64(digest);
            }
            return Array.from(digest).map(byte => byte.toString(16).padStart(2, '0')).join('');
        } catch {
            return emptyFallback;
        }
    }

    // =========================================================================
    // Méthodes publiques — Clés ECDH P-256
    // =========================================================================

    /**
     * Génère une paire de clés ECDH.
     *
     * @static
     * @async
     * @method generateKeyPair
     * @param {Object} [options] - Options de génération.
     * @param {boolean} [options.extractable=false] - Indique si la paire est exportable.
     * @returns {Promise<CryptoKeyPair|null>} Paire de clés générée.
     *
     * @example <caption>Exemple 1 : Paire standard</caption>
     * const pair = await NCrypto.generateKeyPair();
     *
     * @example <caption>Exemple 2 : Paire exportable (serveur, sauvegarde)</caption>
     * const pair = await NCrypto.generateKeyPair({ extractable: true });
     */
    static async generateKeyPair(options = {}) {
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.generateKey(
                { name: 'ECDH', namedCurve: 'P-256' },
                options?.extractable === true,
                ['deriveBits']
            );
        } catch {
            return null;
        }
    }

    /**
     * Exporte une clé publique au format PEM.
     *
     * @static
     * @async
     * @method exportPublicKeyToPem
     * @param {CryptoKey} publicKey - Clé publique à exporter.
     * @returns {Promise<string>} Clé publique PEM.
     *
     * @example <caption>Exemple 1 : Exporter une clé publique</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const pem = await NCrypto.exportPublicKeyToPem(pair.publicKey);
     *
     * @example <caption>Exemple 2 : Exporter une paire dédiée</caption>
     * const anotherPair = await NCrypto.generateKeyPair();
     * const anotherPem = await NCrypto.exportPublicKeyToPem(anotherPair.publicKey);
     */
    static async exportPublicKeyToPem(publicKey) {
        if (!publicKey || !NCrypto.isWebCryptoAvailable()) {
            return '';
        }

        try {
            return NCrypto.#derToPem(await globalThis.crypto.subtle.exportKey('spki', publicKey), 'PUBLIC KEY');
        } catch {
            return '';
        }
    }

    /**
     * Importe une clé publique depuis un texte PEM.
     *
     * @static
     * @async
     * @method importPublicKeyFromPem
     * @param {string} pemKey - Texte PEM.
     * @returns {Promise<CryptoKey|null>} Clé publique importée.
     *
     * @example <caption>Exemple 1 : Importer la clé du serveur</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const serverPem = await NCrypto.exportPublicKeyToPem(pair.publicKey);
     * const serverKey = await NCrypto.importPublicKeyFromPem(serverPem);
     *
     * @example <caption>Exemple 2 : Importer puis chiffrer</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const serverPem = await NCrypto.exportPublicKeyToPem(pair.publicKey);
     * const serverKey = await NCrypto.importPublicKeyFromPem(serverPem);
     * const token = await NCrypto.encrypt('Ping', serverKey);
     */
    static async importPublicKeyFromPem(pemKey) {
        if (typeof pemKey !== 'string' || !NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const der = NCrypto.#pemToDer(pemKey, 'PUBLIC KEY');
        if (!der.length) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.importKey(
                'spki', der, { name: 'ECDH', namedCurve: 'P-256' }, true, []
            );
        } catch {
            return null;
        }
    }

    /**
     * Exporte une clé privée au format PEM.
     *
     * @static
     * @async
     * @method exportPrivateKeyToPem
     * @param {CryptoKey} privateKey - Clé privée à exporter.
     * @returns {Promise<string>} Clé privée PEM.
     *
     * @example <caption>Exemple 1 : Exporter</caption>
     * const pair = await NCrypto.generateKeyPair({ extractable: true });
     * const pem = await NCrypto.exportPrivateKeyToPem(pair.privateKey);
     *
     * @example <caption>Exemple 2 : Exporter une autre clé</caption>
     * const anotherPair = await NCrypto.generateKeyPair({ extractable: true });
     * const anotherPem = await NCrypto.exportPrivateKeyToPem(anotherPair.privateKey);
     */
    static async exportPrivateKeyToPem(privateKey) {
        if (!privateKey || !NCrypto.isWebCryptoAvailable()) {
            return '';
        }

        try {
            return NCrypto.#derToPem(await globalThis.crypto.subtle.exportKey('pkcs8', privateKey), 'PRIVATE KEY');
        } catch {
            return '';
        }
    }

    /**
     * Importe une clé privée depuis un texte PEM.
     *
     * @static
     * @async
     * @method importPrivateKeyFromPem
     * @param {string} pemKey - Texte PEM.
     * @returns {Promise<CryptoKey|null>} Clé privée importée.
     *
     * @example <caption>Exemple 1 : Importer</caption>
     * const pair = await NCrypto.generateKeyPair({ extractable: true });
     * const pem = await NCrypto.exportPrivateKeyToPem(pair.privateKey);
     * const privateKey = await NCrypto.importPrivateKeyFromPem(pem);
     *
     * @example <caption>Exemple 2 : Déchiffrer avec cette clé</caption>
     * const pair = await NCrypto.generateKeyPair({ extractable: true });
     * const pem = await NCrypto.exportPrivateKeyToPem(pair.privateKey);
     * const privateKey = await NCrypto.importPrivateKeyFromPem(pem);
     * const token = await NCrypto.encrypt('Ping', pair.publicKey);
     * const text = await NCrypto.decrypt(token, privateKey);
     */
    static async importPrivateKeyFromPem(pemKey) {
        if (typeof pemKey !== 'string' || !NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const der = NCrypto.#pemToDer(pemKey, 'PRIVATE KEY');
        if (!der.length) {
            return null;
        }

        try {
            return await globalThis.crypto.subtle.importKey(
                'pkcs8', der, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']
            );
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes publiques — Chiffrement à clé publique (NC2 mode ECDH)
    // =========================================================================

    /**
     * Chiffre un texte pour le détenteur d'une clé publique ECDH.
     *
     * @static
     * @async
     * @method encrypt
     * @param {string} data - Texte à chiffrer.
     * @param {CryptoKey} publicKey - Clé publique du destinataire.
     * @returns {Promise<string|null>} Enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : Chiffrer un message</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const token = await NCrypto.encrypt('Message confidentiel', pair.publicKey);
     *
     * @example <caption>Exemple 2 : Chiffrer un objet JSON</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const token = await NCrypto.encrypt(JSON.stringify({ id: 7 }), pair.publicKey);
     */
    static async encrypt(data, publicKey) {
        if (
            typeof data !== 'string' ||
            !NCrypto.isWebCryptoAvailable() ||
            !publicKey ||
            publicKey.type !== 'public' ||
            publicKey.algorithm?.name !== 'ECDH' ||
            publicKey.algorithm?.namedCurve !== 'P-256'
        ) {
            return null;
        }

        try {
            const subtle = globalThis.crypto.subtle;
            const ephemeral = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
            const point = new Uint8Array(await subtle.exportKey('raw', ephemeral.publicKey));
            if (point.length !== NCrypto.#POINT_LENGTH) {
                return null;
            }

            const secret = new Uint8Array(await subtle.deriveBits(
                { name: 'ECDH', public: publicKey }, ephemeral.privateKey, 256
            ));
            const aesKey = await NCrypto.#deriveEcdhKey(secret, point, 'encrypt');
            const head = NCrypto.#concat(Uint8Array.of(NCrypto.#VERSION, NCrypto.#MODE_ECDH), point);
            return await NCrypto.#seal(aesKey, head, data);
        } catch {
            return null;
        }
    }

    /**
     * Déchiffre une enveloppe chiffrée avec une clé ECDH.
     *
     * @static
     * @async
     * @method decrypt
     * @param {string} encryptedPayload - Enveloppe chiffrée.
     * @param {CryptoKey} privateKey - Clé privée du destinataire.
     * @returns {Promise<string|null>} Texte déchiffré.
     *
     * @example <caption>Exemple 1 : Déchiffrer</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const token = await NCrypto.encrypt('Message confidentiel', pair.publicKey);
     * const clearText = await NCrypto.decrypt(token, pair.privateKey);
     *
     * @example <caption>Exemple 2 : Déchiffrer un objet JSON</caption>
     * const pair = await NCrypto.generateKeyPair();
     * const jsonToken = await NCrypto.encrypt(JSON.stringify({ id: 7 }), pair.publicKey);
     * const clearJson = await NCrypto.decrypt(jsonToken, pair.privateKey);
     */
    static async decrypt(encryptedPayload, privateKey) {
        if (
            !privateKey ||
            privateKey.type !== 'private' ||
            privateKey.algorithm?.name !== 'ECDH' ||
            privateKey.algorithm?.namedCurve !== 'P-256' ||
            !Array.isArray(privateKey.usages) ||
            !privateKey.usages.includes('deriveBits') ||
            !NCrypto.isWebCryptoAvailable()
        ) {
            return null;
        }

        const bytes = NCrypto.#decodeBase64Url(encryptedPayload);
        if (!bytes || bytes[0] !== NCrypto.#VERSION || bytes[1] !== NCrypto.#MODE_ECDH) {
            return null;
        }

        const headEnd = 2 + NCrypto.#POINT_LENGTH;
        if (bytes.length < headEnd + NCrypto.#IV_LENGTH + NCrypto.#TAG_LENGTH) {
            return null;
        }

        try {
            const point = bytes.slice(2, headEnd);
            const ephemeralPublic = await globalThis.crypto.subtle.importKey(
                'raw', point, { name: 'ECDH', namedCurve: 'P-256' }, false, []
            );
            const secret = new Uint8Array(await globalThis.crypto.subtle.deriveBits(
                { name: 'ECDH', public: ephemeralPublic }, privateKey, 256
            ));
            const aesKey = await NCrypto.#deriveEcdhKey(secret, point, 'decrypt');
            return await NCrypto.#open(aesKey, bytes, headEnd);
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes publiques — Chiffrement par mot de passe (NC2 mode mot de passe)
    // =========================================================================

    /**
     * Chiffre un texte avec un mot de passe.
     *
     * @static
     * @async
     * @method encryptWithPassword
     * @param {string} data - Texte à chiffrer.
     * @param {string} password - Mot de passe.
     * @param {Object} [options]
     * @param {number} [options.iterations=600000] - Nombre d'itérations.
     * @returns {Promise<string|null>} Enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : Chiffrer</caption>
     * const token = await NCrypto.encryptWithPassword('contenu', 'phrase de passe longue');
     *
     * @example <caption>Exemple 2 : Plus d'itérations</caption>
     * const token = await NCrypto.encryptWithPassword('contenu', 'mdp', { iterations: 1000000 });
     */
    static async encryptWithPassword(data, password, options = {}) {
        const iterations = options?.iterations ?? NCrypto.#PBKDF2_DEFAULT_ITERATIONS;
        if (
            typeof data !== 'string' ||
            typeof password !== 'string' || !password ||
            !NCrypto.isWebCryptoAvailable() ||
            !Number.isInteger(iterations) ||
            iterations < NCrypto.#PBKDF2_MIN_ITERATIONS ||
            iterations > NCrypto.#PBKDF2_MAX_ITERATIONS
        ) {
            return null;
        }

        try {
            const salt = NCrypto.randomBytes(NCrypto.#SALT_LENGTH);
            if (salt.length !== NCrypto.#SALT_LENGTH) {
                return null;
            }

            const aesKey = await NCrypto.#derivePasswordKey(password, salt, iterations, 'encrypt');
            const head = NCrypto.#concat(
                Uint8Array.of(NCrypto.#VERSION, NCrypto.#MODE_PASSWORD),
                NCrypto.#u32(iterations),
                salt
            );
            return await NCrypto.#seal(aesKey, head, data);
        } catch {
            return null;
        }
    }

    /**
     * Déchiffre un texte avec un mot de passe.
     *
     * @static
     * @async
     * @method decryptWithPassword
     * @param {string} encryptedPayload - Enveloppe chiffrée.
     * @param {string} password - Mot de passe.
     * @returns {Promise<string|null>} Texte déchiffré.
     *
     * @example <caption>Exemple 1 : Déchiffrer</caption>
     * const token = await NCrypto.encryptWithPassword('contenu', 'phrase de passe longue');
     * const text = await NCrypto.decryptWithPassword(token, 'phrase de passe longue');
     *
     * @example <caption>Exemple 2 : Déchiffrer un texte vide</caption>
     * const emptyToken = await NCrypto.encryptWithPassword('', 'phrase de passe longue');
     * const emptyText = await NCrypto.decryptWithPassword(emptyToken, 'phrase de passe longue');
     */
    static async decryptWithPassword(encryptedPayload, password) {
        if (typeof password !== 'string' || !password || !NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const bytes = NCrypto.#decodeBase64Url(encryptedPayload);
        if (!bytes || bytes[0] !== NCrypto.#VERSION || bytes[1] !== NCrypto.#MODE_PASSWORD) {
            return null;
        }

        const headEnd = 2 + 4 + NCrypto.#SALT_LENGTH;
        if (bytes.length < headEnd + NCrypto.#IV_LENGTH + NCrypto.#TAG_LENGTH) {
            return null;
        }

        const iterations = new DataView(bytes.buffer, bytes.byteOffset + 2, 4).getUint32(0, false);
        if (
            iterations < NCrypto.#PBKDF2_MIN_ITERATIONS ||
            iterations > NCrypto.#PBKDF2_MAX_ITERATIONS
        ) {
            return null;
        }

        try {
            const salt = bytes.slice(6, headEnd);
            const aesKey = await NCrypto.#derivePasswordKey(password, salt, iterations, 'decrypt');
            return await NCrypto.#open(aesKey, bytes, headEnd);
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes publiques — Chiffrement local AES-256-GCM
    // =========================================================================

    /**
     * Indique l'état de persistance de la clé locale.
     *
     * @static
     * @method getLocalKeyPersistence
     * @returns {'persistent'|'memory'|'unknown'} État de la clé.
     *
     * @example <caption>Exemple 1 : Après un chiffrement</caption>
     * await NCrypto.encryptLocal('x');
     * console.log(NCrypto.getLocalKeyPersistence());
     *
     * @example <caption>Exemple 2 : Vérifier après un autre chiffrement</caption>
     * await NCrypto.encryptLocal('préférences');
     * console.log(NCrypto.getLocalKeyPersistence());
     */
    static getLocalKeyPersistence() {
        return NCrypto.#localKeyPersistence;
    }

    /**
     * Chiffre un texte avec la clé locale.
     *
     * @static
     * @async
     * @method encryptLocal
     * @param {string} data - Texte à chiffrer localement.
     * @returns {Promise<string|null>} Enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : JSON</caption>
     * const token = await NCrypto.encryptLocal('{"userId":7,"role":"admin"}');
     *
     * @example <caption>Exemple 2 : Texte vide</caption>
     * const cipher = await NCrypto.encryptLocal('');
     */
    static async encryptLocal(data) {
        if (typeof data !== 'string' || !NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const key = await NCrypto.#getLocalKey(true);
        if (!key) {
            return null;
        }

        try {
            return await NCrypto.#seal(key, Uint8Array.of(NCrypto.#VERSION, NCrypto.#MODE_LOCAL), data);
        } catch {
            return null;
        }
    }

    /**
     * Déchiffre un texte avec la clé locale.
     *
     * @static
     * @async
     * @method decryptLocal
     * @param {string} encryptedData - Enveloppe chiffrée.
     * @returns {Promise<string|null>} Texte déchiffré.
     *
     * @example <caption>Exemple 1 : Objet JSON</caption>
     * const token = await NCrypto.encryptLocal('{"id":7}');
     * const raw = await NCrypto.decryptLocal(token);
     * const obj = raw ? JSON.parse(raw) : null;
     *
     * @example <caption>Exemple 2 : Déchiffrer un texte vide</caption>
     * const emptyToken = await NCrypto.encryptLocal('');
     * const emptyText = await NCrypto.decryptLocal(emptyToken);
     */
    static async decryptLocal(encryptedData) {
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const bytes = NCrypto.#decodeBase64Url(encryptedData);
        if (!bytes || bytes[0] !== NCrypto.#VERSION || bytes[1] !== NCrypto.#MODE_LOCAL) {
            return null;
        }

        const key = await NCrypto.#getLocalKey(false);
        if (!key) {
            return null;
        }

        try {
            return await NCrypto.#open(key, bytes, 2);
        } catch {
            return null;
        }
    }
}

export default NCrypto;