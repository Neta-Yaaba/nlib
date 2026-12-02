/**
 * @file NNetwork.js
 * @module @nlib/js-backend/requests/NNetwork
 * @description Gestionnaire réseau HTTP/HTTPS prenant en charge les moteurs `fetch`, `XMLHttpRequest` et natif OS, le chiffrement bout-en-bout et les transferts de fichiers par tranches.
 * @see NCrypto
 * @see NIDB
 * @see NEnv
 * @see NSys
 */

import { NLog } from '../log/NLog.js';
import { NUtil } from '../utils/NUtil.js';
import { NCrypto } from '../utils/NCrypto.js';
import { NIDB } from '../database/NIDB.js';
import { NJson } from '../utils/NJson.js';
import { NEnv } from '../environment/NEnv.js';
import { NSys } from '../system/NSys.js';

/**
 * @class NNetwork
 * @classdesc Gestionnaire statique des requêtes HTTP, du chiffrement bout-en-bout et des transferts de fichiers.
 *
 * @example <caption>Exemple 1 : Requête HTTP simple via fetch ou XHR</caption>
 * NNetwork.driver = 'fetch';
 * const res = await NNetwork.get('https://api.example.com/data', { responseType: 'json', timeout: 10000 });
 * console.log(res.status, res.data);
 *
 * @example <caption>Exemple 2 : Requête avec chiffrement asymétrique de bout-en-bout</caption>
 * NNetwork.baseUrl = 'https://api.example.com';
 * const res = await NNetwork.post('/secure/save', { secret: 'Confidential' }, { encrypt: true });
 * console.log('Réponse déchiffrée automatiquement :', res.data);
 *
 * @example <caption>Exemple 3 : Requête native OS pour contourner les restrictions CORS dans une application</caption>
 * const resNative = await NNetwork.post('https://external-api.com/auth', { apiKey: 'secret' }, { driver: 'native' });
 * console.log(resNative.ok, resNative.data);
 */
export class NNetwork {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Taille maximale standard d'un chunk (1 Mo = 1 048 576 octets).
     * Tout fichier de taille supérieure à ce seuil est automatiquement segmenté.
     * @static
     * @type {number}
     */
    static DEFAULT_CHUNK_SIZE = 1024 * 1024; // 1 Mo

    /**
     * Pilote réseau par défaut ('auto', 'fetch', 'xhr', 'native').
     * @type {'auto'|'fetch'|'xhr'|'native'}
     * @private
     */
    static #driver = 'auto';

    /**
     * Délai d'attente maximum par défaut en millisecondes (0 = infini).
     * @type {number}
     * @private
     */
    static #defaultTimeout = 0;

    /**
     * En-têtes HTTP envoyés par défaut avec chaque requête.
     * @type {Object<string, string>|null}
     * @private
     */
    static #defaultHeaders = null;

    /**
     * URL de base optionnelle préfixant les requêtes relatives.
     * @type {string|null}
     * @private
     */
    static #baseUrl = null;

    /**
     * Paire de clés cryptographiques RSA du client (`CryptoKey`).
     * @type {{ publicKey: CryptoKey, privateKey: CryptoKey }|null}
     * @private
     */
    static #clientKeyPair = null;

    /**
     * Clé privée RSA du client pour le déchiffrement des réponses serveur.
     * @type {CryptoKey|null}
     * @private
     */
    static #clientPrivateKey = null;

    /**
     * Clé publique RSA du client pour l'authentification et l'échange initial.
     * @type {CryptoKey|null}
     * @private
     */
    static #clientPublicKey = null;

    /**
     * Clé publique RSA du serveur pour le chiffrement des requêtes.
     * @type {CryptoKey|null}
     * @private
     */
    static #serverPublicKey = null;

    /**
     * Taille du module RSA en bits pour la génération des clés client (`2048` ou `4096`).
     * @type {number}
     * @private
     */
    static #modulusLength = 4096;

    /**
     * Algorithme de hachage RSA-OAEP (`'SHA-1'` par défaut pour compatibilité PHP OpenSSL, ou `'SHA-256'`).
     * @type {'SHA-1'|'SHA-256'}
     * @private
     */
    static #cryptoHash = 'SHA-1';

    /**
     * Active ou non le chiffrement de bout-en-bout par défaut sur toutes les requêtes.
     * @type {boolean}
     * @private
     */
    static #defaultEncrypt = false;

    /**
     * URL par défaut pour la négociation d'authentification cryptographique (`requestAuthentication`).
     * @type {string|null}
     * @private
     */
    static #authUrl = null;

    /**
     * Indique si un échange d'authentification cryptographique est actuellement en cours.
     * @type {boolean}
     * @private
     */
    static #isAuthenticating = false;

    /**
     * File d'attente des promesses en attente de la fin de l'authentification.
     * @type {Array<{ resolve: Function, reject: Function }>}
     * @private
     */
    static #authWaiters = [];

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le pilote réseau actif.
     * @static
     * @type {'auto'|'fetch'|'xhr'|'native'}
     *
     * @example <caption>Exemple 1 : Consulter le pilote actif</caption>
     * console.log(NNetwork.driver); // 'auto'
     *
     * @example <caption>Exemple 2 : Vérification conditionnelle</caption>
     * if (NNetwork.driver === 'native') { console.log('Mode natif actif'); }
     */
    static get driver() {
        return NNetwork.#driver;
    }

    /**
     * Définit le pilote réseau actif ('auto', 'fetch', 'xhr' ou 'native').
     * @static
     * @param {'auto'|'fetch'|'xhr'|'native'} value - Nouveau pilote.
     *
     * @example <caption>Exemple 1 : Forcer l'utilisation du pilote natif de l'OS</caption>
     * NNetwork.driver = 'native';
     *
     * @example <caption>Exemple 2 : Repasser en mode automatique</caption>
     * NNetwork.driver = 'auto';
     */
    static set driver(value) {
        if (value === 'auto' || value === 'fetch' || value === 'xhr' || value === 'native') {
            NNetwork.#driver = value;
        }
    }

    /**
     * Retourne l'URL de base configurée.
     * @static
     * @type {string|null}
     *
     * @example <caption>Exemple 1 : Consulter l'URL de base</caption>
     * console.log(NNetwork.baseUrl);
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une URL de base</caption>
     * if (NNetwork.baseUrl) { console.log('Préfixe :', NNetwork.baseUrl); }
     */
    static get baseUrl() {
        return NNetwork.#baseUrl;
    }

    /**
     * Définit l'URL de base.
     * @static
     * @param {string|null} value - URL de base.
     *
     * @example <caption>Exemple 1 : Assigner une URL de base</caption>
     * NNetwork.baseUrl = 'https://api.monapp.com/v1';
     *
     * @example <caption>Exemple 2 : Réinitialiser l'URL de base</caption>
     * NNetwork.baseUrl = null;
     */
    static set baseUrl(value) {
        NNetwork.#baseUrl = typeof value === 'string' && value.trim() ? value.trim().replace(/\/+$/, '') : null;
    }

    /**
     * Constante standard de taille de chunk (1 Mo).
     *
     * @readonly
     * @static
     * @type {number}
     *
     * @example <caption>Exemple 1 : Lire la taille standard de chunk</caption>
     * console.log(NNetwork.CHUNK_SIZE); // 1048576 (1 Mo)
     *
     * @example <caption>Exemple 2 : Calculer le nombre de chunks</caption>
     * const chunks = Math.ceil(fileSize / NNetwork.CHUNK_SIZE);
     */
    static get CHUNK_SIZE() {
        return NNetwork.DEFAULT_CHUNK_SIZE;
    }

    /**
     * Configure les paramètres globaux par défaut de `NNetwork`.
     *
     * @static
     * @method configure
     * @param {Object} [options={}] - Options de configuration globale.
     * @param {'auto'|'fetch'|'xhr'|'native'} [options.driver] - Pilote réseau par défaut.
     * @param {string|null} [options.baseUrl] - URL de base pour les requêtes relatives.
     * @param {number} [options.defaultTimeout] - Délai d'attente par défaut en millisecondes (alias : `timeout`).
     * @param {Object<string, string>|null} [options.defaultHeaders] - En-têtes HTTP par défaut (alias : `headers`).
     * @param {boolean} [options.defaultEncrypt] - Active le chiffrement par défaut (alias : `encrypt`).
     * @param {string|null} [options.authUrl] - URL par défaut pour la négociation cryptographique.
     * @param {number} [options.modulusLength] - Taille du module RSA en bits (`2048` ou `4096`).
     * @param {'SHA-1'|'SHA-256'} [options.cryptoHash] - Algorithme de hachage RSA-OAEP (alias : `hash`).
     *
     * @example <caption>Exemple 1 : Configurer l'URL de base, le timeout et les en-têtes par défaut</caption>
     * NNetwork.configure({
     *     baseUrl: 'https://api.example.com/v1',
     *     timeout: 15000,
     *     headers: { 'X-App-Version': '2.0.0' }
     * });
     *
     * @example <caption>Exemple 2 : Configurer le chiffrement et l'URL d'authentification</caption>
     * NNetwork.configure({
     *     encrypt: true,
     *     authUrl: 'https://api.example.com/auth',
     *     modulusLength: 2048,
     *     cryptoHash: 'SHA-256'
     * });
     */
    static configure(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};

        if (NJson.has(opts, 'driver')) {
            NNetwork.driver = NJson.getString(opts, 'driver', NNetwork.#driver);
        }
        if (NJson.has(opts, 'baseUrl')) {
            const rawBaseUrl = opts.baseUrl;
            NNetwork.baseUrl = typeof rawBaseUrl === 'string' ? rawBaseUrl : null;
        }
        if (NJson.has(opts, 'defaultTimeout') || NJson.has(opts, 'timeout')) {
            const timeoutVal = NJson.has(opts, 'defaultTimeout')
                ? NJson.getNumber(opts, 'defaultTimeout', NNetwork.#defaultTimeout)
                : NJson.getNumber(opts, 'timeout', NNetwork.#defaultTimeout);
            NNetwork.#defaultTimeout = Math.max(0, timeoutVal);
        }
        if (NJson.has(opts, 'defaultHeaders') || NJson.has(opts, 'headers')) {
            const rawHeaders = NJson.has(opts, 'defaultHeaders') ? opts.defaultHeaders : opts.headers;
            NNetwork.#defaultHeaders = NJson.isPlainObject(rawHeaders) ? { ...rawHeaders } : null;
        }
        if (NJson.has(opts, 'defaultEncrypt') || NJson.has(opts, 'encrypt')) {
            NNetwork.#defaultEncrypt = NJson.has(opts, 'defaultEncrypt')
                ? NJson.getBoolean(opts, 'defaultEncrypt', NNetwork.#defaultEncrypt)
                : NJson.getBoolean(opts, 'encrypt', NNetwork.#defaultEncrypt);
        }
        if (NJson.has(opts, 'authUrl')) {
            const rawAuthUrl = NJson.getString(opts, 'authUrl', '').trim();
            NNetwork.#authUrl = rawAuthUrl || null;
        }
        if (NJson.has(opts, 'modulusLength')) {
            const modLen = NJson.getNumber(opts, 'modulusLength', NNetwork.#modulusLength);
            if (modLen > 0) {
                NNetwork.#modulusLength = modLen;
            }
        }
        if (NJson.has(opts, 'cryptoHash') || NJson.has(opts, 'hash')) {
            const hashVal = NJson.has(opts, 'cryptoHash')
                ? NJson.getString(opts, 'cryptoHash', NNetwork.#cryptoHash)
                : NJson.getString(opts, 'hash', NNetwork.#cryptoHash);
            if (hashVal === 'SHA-1' || hashVal === 'SHA-256') {
                NNetwork.#cryptoHash = hashVal;
            }
        }
    }

    // =========================================================================
    // Méthodes de Requêtes HTTP Générales
    // =========================================================================

    /**
     * Exécute une requête HTTP avec options complètes.
     * Prend en charge le chiffrement asymétrique et hybride bout-en-bout (`options.encrypt = true`),
     * la sélection du moteur (`fetch`, `xhr`, `native`), les annulations (`signal`), et les progressions.
     *
     * @async
     * @static
     * @method request
     * @param {string} url - URL cible.
     * @param {Object} [options={}] - Options de la requête.
     * @param {'GET'|'POST'|'PUT'|'PATCH'|'DELETE'|'HEAD'|'OPTIONS'} [options.method='GET'] - Méthode HTTP.
     * @param {Object<string, string>} [options.headers={}] - En-têtes HTTP.
     * @param {any} [options.body] - Corps de la requête.
     * @param {Object} [options.params] - Paramètres d'URL (Query strings).
     * @param {'auto'|'fetch'|'xhr'|'native'} [options.driver] - Moteur spécifique à cette requête.
     * @param {'json'|'text'|'blob'|'arrayBuffer'|'raw'} [options.responseType='json'] - Format de réponse attendu.
     * @param {number} [options.timeout] - Timeout en millisecondes pour cette requête.
     * @param {AbortSignal} [options.signal] - Signal d'annulation standard.
     * @param {boolean} [options.encrypt=false] - Chiffre le corps et déchiffre automatiquement la réponse avec RSA/AES.
     * @param {boolean} [options.encrypted=false] - Alias de `options.encrypt`.
     * @param {string} [options.authUrl] - URL d'authentification cryptographique si différente.
     * @param {string|CryptoKey} [options.serverPublicKey] - Clé publique PEM du serveur pour cette requête.
     * @param {Function} [options.onUploadProgress] - Callback de progression d'upload `{ loaded, total, percent }`.
     * @param {Function} [options.onDownloadProgress] - Callback de progression de download `{ loaded, total, percent }`.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Requête POST avec corps JSON</caption>
     * const res = await NNetwork.request('https://api.example.com/users', {
     *     method: 'POST',
     *     body: { username: 'alice', role: 'admin' },
     *     responseType: 'json'
     * });
     * console.log(res.status, res.data);
     *
     * @example <caption>Exemple 2 : Requête chiffrée de bout-en-bout (encrypt: true)</caption>
     * const res = await NNetwork.request('https://api.example.com/api', {
     *     method: 'POST',
     *     body: { action: 'SAVE_PROFILE', data: { pin: '1234' } },
     *     encrypt: true
     * });
     * console.log('Réponse déchiffrée :', res.data);
     *
     * @example <caption>Exemple 3 : Requête avec pilote natif OS pour contourner le CORS</caption>
     * const res = await NNetwork.request('https://api.external.com/profile', {
     *     driver: 'native',
     *     responseType: 'json'
     * });
     */
    static async request(url, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const params = NJson.getObject(opts, 'params', null);
        const fullUrl = NNetwork.#buildUrl(url, params);
        const method = NJson.getString(opts, 'method', 'GET').toUpperCase();
        const driverOption = NJson.getString(opts, 'driver', '');
        const onUploadProgress = NJson.getFunction(opts, 'onUploadProgress', null);
        const onDownloadProgress = NJson.getFunction(opts, 'onDownloadProgress', null);
        const chosenDriver = NNetwork.#resolveDriver(driverOption, { onUploadProgress });
        const timeout = NJson.getNumber(opts, 'timeout', NNetwork.#defaultTimeout);
        const responseType = NJson.getString(opts, 'responseType', 'json');

        const isEncrypted = NJson.has(opts, 'encrypt')
            ? NJson.getBoolean(opts, 'encrypt', NNetwork.#defaultEncrypt)
            : NJson.getBoolean(opts, 'encrypted', NNetwork.#defaultEncrypt);
        let requestBody = opts.body;
        const optHeaders = NJson.getObject(opts, 'headers', {});
        const requestHeaders = { ...(NNetwork.#defaultHeaders || {}), ...optHeaders };
        const signal = opts.signal;

        if (signal?.aborted) {
            NLog.warn('NNetwork.request: Requête annulée avant envoi par AbortSignal.', { url: fullUrl });
            return {
                status: 0,
                statusText: 'Aborted',
                headers: {},
                data: null,
                ok: false,
                error: 'Requête annulée avant envoi.',
                code: 'REQUEST_ABORTED'
            };
        }

        // 1. Chiffrement préalable du corps via NCrypto si options.encrypt / encrypted est actif
        if (isEncrypted) {
            const authUrl = NJson.getString(opts, 'authUrl', '') || NNetwork.#authUrl || fullUrl;
            const ready = await NNetwork.#ensureEncryptionReady(
                authUrl,
                opts.serverPublicKey,
                opts
            );
            if (!ready) {
                return {
                    status: 0,
                    statusText: 'Authentication Failed',
                    headers: {},
                    data: null,
                    ok: false,
                    error: 'Échec de l\'authentification cryptographique avec le serveur.',
                    code: 'CRYPTO_AUTH_FAILED'
                };
            }

            if (requestBody !== undefined && requestBody !== null && method !== 'GET' && method !== 'HEAD') {
                if (typeof FormData !== 'undefined' && requestBody instanceof FormData) {
                    const plainFields = {};
                    const binaryEntries = [];
                    requestBody.forEach((val, key) => {
                        if (typeof Blob !== 'undefined' && val instanceof Blob) {
                            binaryEntries.push([key, val]);
                        } else {
                            plainFields[key] = val;
                        }
                    });
                    const encryptedEnvelope = await NNetwork.encryptPayload(plainFields, opts);
                    const fd = new FormData();
                    fd.append('ENCRYPTED', typeof encryptedEnvelope === 'object' ? NJson.stringify(encryptedEnvelope) : String(encryptedEnvelope));
                    for (const [k, blobVal] of binaryEntries) {
                        fd.append(k, blobVal);
                    }
                    requestBody = fd;
                } else {
                    requestBody = await NNetwork.encryptPayload(requestBody, opts);
                    requestHeaders['X-Encrypted'] = '1';
                }
            }
        }

        let response;
        if (chosenDriver === 'native') {
            response = await NNetwork.#requestWithNative(fullUrl, {
                method,
                headers: requestHeaders,
                body: requestBody,
                responseType,
                timeout,
                signal,
                onUploadProgress,
                onDownloadProgress
            });
        } else if (chosenDriver === 'xhr') {
            response = await NNetwork.#requestWithXhr(fullUrl, {
                method,
                headers: requestHeaders,
                body: requestBody,
                responseType,
                timeout,
                signal,
                onUploadProgress,
                onDownloadProgress
            });
        } else {
            response = await NNetwork.#requestWithFetch(fullUrl, {
                method,
                headers: requestHeaders,
                body: requestBody,
                responseType,
                timeout,
                signal,
                onDownloadProgress
            });
        }

        // 2. Déchiffrement automatique de la réponse via NCrypto si la requête ou la réponse est chiffrée
        if (
            response &&
            response.data !== null &&
            response.data !== undefined &&
            (isEncrypted || response.headers?.['x-encrypted'] === '1' || NNetwork.#isEncryptedEnvelope(response.data))
        ) {
            response.data = await NNetwork.#decryptResponseData(response.data, opts);
        }

        return response;
    }

    /**
     * Effectue une requête HTTP GET.
     *
     * @async
     * @static
     * @method get
     * @param {string} url - URL cible.
     * @param {Object} [options={}] - Options complémentaires (headers, responseType, params, timeout, etc.).
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Requête GET basique</caption>
     * const res = await NNetwork.get('https://jsonplaceholder.typicode.com/todos/1');
     * console.log(res.data.title);
     *
     * @example <caption>Exemple 2 : Requête GET avec format de réponse texte</caption>
     * const res = await NNetwork.get('/status.txt', { responseType: 'text' });
     * console.log('Statut :', res.data);
     */
    static async get(url, options = {}) {
        return NNetwork.request(url, { ...options, method: 'GET' });
    }

    /**
     * Effectue une requête HTTP POST.
     *
     * @async
     * @static
     * @method post
     * @param {string} url - URL cible.
     * @param {any} [body] - Données à envoyer dans le corps.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Requête POST avec objet JSON</caption>
     * const res = await NNetwork.post('/api/auth/login', { email: 'user@test.com', pass: 'secret' });
     *
     * @example <caption>Exemple 2 : Requête POST avec FormData</caption>
     * const fd = new FormData();
     * fd.append('message', 'Bonjour');
     * const res = await NNetwork.post('/api/messages', fd);
     */
    static async post(url, body, options = {}) {
        return NNetwork.request(url, { ...options, method: 'POST', body });
    }

    /**
     * Effectue une requête HTTP PUT.
     *
     * @async
     * @static
     * @method put
     * @param {string} url - URL cible.
     * @param {any} [body] - Données de remplacement.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Mettre à jour une ressource complète</caption>
     * const res = await NNetwork.put('/api/products/42', { name: 'Nouveau Produit', price: 99 });
     *
     * @example <caption>Exemple 2 : Requête PUT avec driver forcé</caption>
     * const res = await NNetwork.put('/api/config', { active: true }, { driver: 'fetch' });
     */
    static async put(url, body, options = {}) {
        return NNetwork.request(url, { ...options, method: 'PUT', body });
    }

    /**
     * Effectue une requête HTTP PATCH.
     *
     * @async
     * @static
     * @method patch
     * @param {string} url - URL cible.
     * @param {any} [body] - Données partielles de mise à jour.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Modifier un seul champ d'un utilisateur</caption>
     * const res = await NNetwork.patch('/api/users/12', { status: 'verified' });
     *
     * @example <caption>Exemple 2 : Requête PATCH avec timeout</caption>
     * const res = await NNetwork.patch('/api/items/1', { qty: 5 }, { timeout: 5000 });
     */
    static async patch(url, body, options = {}) {
        return NNetwork.request(url, { ...options, method: 'PATCH', body });
    }

    /**
     * Effectue une requête HTTP DELETE.
     *
     * @async
     * @static
     * @method delete
     * @param {string} url - URL cible.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Supprimer une entité</caption>
     * const res = await NNetwork.delete('/api/users/99');
     * console.log(res.ok ? 'Supprimé' : 'Erreur');
     *
     * @example <caption>Exemple 2 : Requête DELETE avec headers personnalisés</caption>
     * const res = await NNetwork.delete('/api/cache', { headers: { 'X-Purge-All': 'true' } });
     */
    static async delete(url, options = {}) {
        return NNetwork.request(url, { ...options, method: 'DELETE' });
    }

    /**
     * Effectue une requête HTTP HEAD pour obtenir les en-têtes sans charger le corps.
     *
     * @async
     * @static
     * @method head
     * @param {string} url - URL cible.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, ok: boolean }>}
     *
     * @example <caption>Exemple 1 : Vérifier l'existence d'une ressource</caption>
     * const res = await NNetwork.head('https://example.com/asset.png');
     * console.log('Existe :', res.ok, 'Type :', res.headers['content-type']);
     *
     * @example <caption>Exemple 2 : Lire la date de dernière modification</caption>
     * const res = await NNetwork.head('/api/feed');
     * console.log('Modifié le :', res.headers['last-modified']);
     */
    static async head(url, options = {}) {
        const res = await NNetwork.request(url, { ...options, method: 'HEAD', responseType: 'raw' });
        return {
            status: res.status,
            statusText: res.statusText,
            headers: res.headers,
            ok: res.ok
        };
    }

    // =========================================================================
    // Méthodes d'Authentification & Gestion Cryptographique
    // =========================================================================

    /**
     * Effectue la négociation d'authentification asymétrique avec le serveur distant via `NCrypto` :
     * 1. Vérifie si la clé publique du serveur est déjà présente en mémoire ou dans le stockage persistant.
     * 2. Génère ou récupère la paire de clés RSA du client (`generateKeyPair` / `importPublicKeyFromPem`).
     * 3. Transmet la clé publique PEM du client au serveur (`client_public_key`) via le champ `'AUTHENTIFICATION'`.
     * 4. Déchiffre la réponse du serveur avec la clé privée du client via `NCrypto.decrypt` pour extraire `server_public_key`.
     * 5. Importe (`NCrypto.importPublicKeyFromPem`) et sauvegarde la clé publique du serveur pour les requêtes chiffrées suivantes.
     *
     * @async
     * @static
     * @method requestAuthentication
     * @param {string} [url=null] - URL de négociation d'authentification (par défaut `authUrl` ou `baseUrl + '/'`).
     * @param {Object} [options={}] - Options optionnelles (`{ force: false, hash }`).
     * @returns {Promise<Object|boolean>} Données de négociation déchiffrées ou `false` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Négocier l'authentification cryptographique avec le serveur</caption>
     * const auth = await NNetwork.requestAuthentication();
     * console.log('Authentifié avec succès :', Boolean(auth));
     *
     * @example <caption>Exemple 2 : Négociation vers un endpoint personnalisé</caption>
     * const auth = await NNetwork.requestAuthentication('https://api.example.com/auth');
     * if (auth) { console.log('Clé serveur reçue :', auth.server_public_key); }
     */
    static async requestAuthentication(url = null, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        if (!NJson.getBoolean(opts, 'force', false) && await NNetwork.#ensureServerPublicKey()) {
            return true;
        }

        if (NNetwork.#isAuthenticating) {
            return await new Promise((resolve, reject) => {
                NNetwork.#authWaiters.push({ resolve, reject });
            });
        }

        NNetwork.#isAuthenticating = true;

        try {
            // 1. Initialiser la paire de clés client RSA via NCrypto
            await NNetwork.#ensureClientKeyPair(opts);

            const clientPublicKeyPem = NNetwork.#clientPublicKey
                ? await NCrypto.exportPublicKeyToPem(NNetwork.#clientPublicKey)
                : '';
            const authRequest = { client_public_key: clientPublicKeyPem };
            const targetUrl = url || NNetwork.#authUrl || (NNetwork.#baseUrl ? `${NNetwork.#baseUrl}/` : '/');

            // 2. Préparation du payload sous la clé 'AUTHENTIFICATION'
            let authBody;
            const serializedAuth = NJson.stringify(authRequest);
            if (typeof FormData !== 'undefined') {
                authBody = new FormData();
                authBody.append('AUTHENTIFICATION', serializedAuth);
            } else {
                authBody = { AUTHENTIFICATION: serializedAuth };
            }

            // 3. Appel réseau en POST (sans sur-chiffrement car il s'agit du handshake initial)
            const result = await NNetwork.request(targetUrl, {
                method: 'POST',
                body: authBody,
                responseType: 'text',
                encrypt: false
            });

            if (result && result.data) {
                const decryptedVal = await NNetwork.decryptPayload(result.data, opts);
                let val = decryptedVal;
                if (typeof val === 'string' && val.trim()) {
                    val = NJson.parse(val, val);
                }

                const serverKeyPem = typeof val === 'object' && val !== null
                    ? (val.server_public_key || val.serverPublicKey || val.publicKey)
                    : (typeof val === 'string' && val.includes('BEGIN PUBLIC KEY') ? val : null);

                if (serverKeyPem && typeof serverKeyPem === 'string') {
                    await NNetwork.setServerPublicKey(serverKeyPem);
                    NNetwork.#isAuthenticating = false;
                    const waiters = NNetwork.#authWaiters.splice(0);
                    waiters.forEach(({ resolve }) => resolve(val));
                    return val;
                }
            }

            NNetwork.#isAuthenticating = false;
            const waiters = NNetwork.#authWaiters.splice(0);
            waiters.forEach(({ resolve }) => resolve(false));
            NLog.warn('NNetwork.requestAuthentication : échec lors du déchiffrement ou clé serveur absente.');
            return false;
        } catch (err) {
            NNetwork.#isAuthenticating = false;
            const waiters = NNetwork.#authWaiters.splice(0);
            waiters.forEach(({ resolve }) => resolve(false));
            NLog.error('NNetwork.requestAuthentication : erreur lors de l\'authentification.', { error: err?.message || String(err) });
            return false;
        }
    }

    /**
     * Génère une nouvelle paire de clés RSA client via `NCrypto.generateKeyPair`
     * et persiste les objets `CryptoKey` dans IndexedDB.
     *
     * @async
     * @static
     * @method generateClientKeyPair
     * @param {Object} [options={}] - Options RSA (`{ modulusLength: 4096, hash: 'SHA-1' }`).
     * @returns {Promise<{ publicKey: CryptoKey, privateKey: CryptoKey }|null>}
     *
     * @example <caption>Exemple 1 : Générer une paire de clés RSA 4096 bits client</caption>
     * const kp = await NNetwork.generateClientKeyPair();
     * console.log(kp?.publicKey);
     *
     * @example <caption>Exemple 2 : Générer une paire RSA 2048 bits avec SHA-256</caption>
     * const kp = await NNetwork.generateClientKeyPair({ modulusLength: 2048, hash: 'SHA-256' });
     */
    static async generateClientKeyPair(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const modulusLength = NJson.getNumber(opts, 'modulusLength', NNetwork.#modulusLength);
        const hash = NJson.has(opts, 'hash')
            ? NJson.getString(opts, 'hash', NNetwork.#cryptoHash)
            : NJson.getString(opts, 'cryptoHash', NNetwork.#cryptoHash);

        const newKp = await NCrypto.generateKeyPair({ modulusLength, hash });
        if (!newKp || !newKp.publicKey || !newKp.privateKey) {
            return null;
        }

        NNetwork.#clientPublicKey = newKp.publicKey;
        NNetwork.#clientPrivateKey = newKp.privateKey;
        NNetwork.#clientKeyPair = {
            publicKey: newKp.publicKey,
            privateKey: newKp.privateKey
        };

        await NNetwork.#idbPut('kp_client', {
            publicKey: newKp.publicKey,
            privateKey: newKp.privateKey
        });

        return NNetwork.#clientKeyPair;
    }

    /**
     * Configure manuellement la paire de clés RSA du client.
     * La clé publique peut être fournie en PEM (`importPublicKeyFromPem`) ou en `CryptoKey`.
     * La clé privée doit être un `CryptoKey`.
     *
     * @async
     * @static
     * @method setClientKeyPair
     * @param {string|CryptoKey} publicKey - Clé publique du client (PEM ou CryptoKey).
     * @param {CryptoKey} privateKey - Clé privée `CryptoKey` du client.
     * @returns {Promise<boolean>} `true` si la paire de clés est configurée avec succès.
     *
     * @example <caption>Exemple 1 : Configurer une paire CryptoKey générée</caption>
     * const kp = await NCrypto.generateKeyPair();
     * if (kp) await NNetwork.setClientKeyPair(kp.publicKey, kp.privateKey);
     *
     * @example <caption>Exemple 2 : Configurer avec clé publique PEM et clé privée CryptoKey</caption>
     * await NNetwork.setClientKeyPair(clientPublicPem, kp.privateKey);
     */
    static async setClientKeyPair(publicKey, privateKey) {
        if (!publicKey || !privateKey) return false;

        let pubCrypto = null;
        if (typeof publicKey === 'string') {
            pubCrypto = await NCrypto.importPublicKeyFromPem(publicKey.trim());
        } else if (typeof publicKey === 'object') {
            pubCrypto = publicKey;
        }

        if (typeof privateKey !== 'object') {
            NLog.warn('NNetwork.setClientKeyPair : la clé privée doit être un CryptoKey.');
            return false;
        }

        const privCrypto = privateKey;

        NNetwork.#clientPublicKey = pubCrypto;
        NNetwork.#clientPrivateKey = privCrypto;
        NNetwork.#clientKeyPair = (pubCrypto && privCrypto)
            ? { publicKey: pubCrypto, privateKey: privCrypto }
            : null;

        if (NNetwork.#clientKeyPair) {
            await NNetwork.#idbPut('kp_client', NNetwork.#clientKeyPair);
        }

        return Boolean(NNetwork.#clientKeyPair);
    }

    /**
     * Assigne la clé publique du serveur (au format PEM converti via `NCrypto.importPublicKeyFromPem`, ou directement en `CryptoKey`).
     *
     * @async
     * @static
     * @method setServerPublicKey
     * @param {string|CryptoKey} publicKey - Clé publique PEM ou CryptoKey du serveur.
     * @returns {Promise<boolean>} `true` si la clé a été configurée avec succès, `false` sinon.
     *
     * @example <caption>Exemple 1 : Assigner une clé publique PEM reçue hors-bande</caption>
     * await NNetwork.setServerPublicKey('-----BEGIN PUBLIC KEY-----\n...');
     *
     * @example <caption>Exemple 2 : Définition préalable avant requêtes chiffrées</caption>
     * const ok = await NNetwork.setServerPublicKey(serverCryptoKey);
     * if (ok) { console.log('Clé serveur active'); }
     */
    static async setServerPublicKey(publicKey) {
        if (!publicKey) return false;
        if (typeof publicKey === 'string') {
            NNetwork.#serverPublicKey = await NCrypto.importPublicKeyFromPem(publicKey.trim());
            if (NNetwork.#serverPublicKey) {
                await NNetwork.#idbPut('server_public_key', NNetwork.#serverPublicKey);
            }
            return Boolean(NNetwork.#serverPublicKey);
        }
        if (typeof publicKey === 'object') {
            NNetwork.#serverPublicKey = publicKey;
            await NNetwork.#idbPut('server_public_key', publicKey);
            return true;
        }
        return false;
    }

    /**
     * Chiffre un payload à destination du serveur en utilisant `NCrypto.encrypt`
     * (asymétrique RSA-OAEP <= 190 octets, hybride RSA-OAEP + AES-256-CBC > 190 octets).
     *
     * @async
     * @static
     * @method encryptPayload
     * @param {any} data - Données à chiffrer pour le serveur.
     * @param {Object} [options={}] - Options cryptographiques (`serverPublicKey`).
     * @returns {Promise<{ type: string, data: string, key?: string, iv?: string }|Object>} Enveloppe chiffrée prête à transmettre.
     *
     * @example <caption>Exemple 1 : Chiffrer un objet pour le serveur avec la clé publique active</caption>
     * const envelope = await NNetwork.encryptPayload({ action: 'TRANSFER', amount: 5000 });
     *
     * @example <caption>Exemple 2 : Chiffrer avec une clé publique serveur explicite</caption>
     * const envelope = await NNetwork.encryptPayload('Message', { serverPublicKey });
     */
    static async encryptPayload(data, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        let serverKey = opts.serverPublicKey || null;
        if (typeof serverKey === 'string') {
            serverKey = await NCrypto.importPublicKeyFromPem(serverKey);
        }
        if (!serverKey) {
            serverKey = await NNetwork.#ensureServerPublicKey();
        }

        return await NCrypto.encrypt(data, serverKey);
    }

    /**
     * Déchiffre une enveloppe reçue du serveur en utilisant `NCrypto.decrypt`
     * (`'hybrid'` ou `'asymmetric'`).
     *
     * @async
     * @static
     * @method decryptPayload
     * @param {Object|string} encryptedPayload - Enveloppe chiffrée ou chaîne JSON reçue du serveur.
     * @param {Object} [options={}] - Options cryptographiques (`clientPrivateKey`).
     * @returns {Promise<string>} Chaîne déchiffrée en clair (ou `''` en cas d'échec).
     *
     * @example <caption>Exemple 1 : Déchiffrer une réponse serveur</caption>
     * const clearText = await NNetwork.decryptPayload(response.data);
     *
     * @example <caption>Exemple 2 : Déchiffrer avec une clé privée explicite</caption>
     * const clearText = await NNetwork.decryptPayload(response.data, { clientPrivateKey });
     */
    static async decryptPayload(encryptedPayload, options = {}) {
        if (!encryptedPayload) return '';

        const opts = NJson.isPlainObject(options) ? options : {};
        const parsed = typeof encryptedPayload === 'string'
            ? NJson.parse(encryptedPayload, null)
            : encryptedPayload;
        if (!parsed) {
            return '';
        }

        if (!NNetwork.#clientPrivateKey) {
            await NNetwork.#ensureClientKeyPair(opts);
        }

        const privateKey = opts.clientPrivateKey || NNetwork.#clientPrivateKey;
        return await NCrypto.decrypt(parsed, privateKey);
    }

    /**
     * Indique si la clé publique du serveur est configurée et prête pour le chiffrement.
     *
     * @static
     * @method hasServerPublicKey
     * @returns {boolean} `true` si la clé est présente.
     *
     * @example <caption>Exemple 1 : Vérifier la présence de la clé serveur</caption>
     * if (!NNetwork.hasServerPublicKey()) { await NNetwork.requestAuthentication(); }
     *
     * @example <caption>Exemple 2 : Conditionnement</caption>
     * console.log('Prêt pour chiffrer :', NNetwork.hasServerPublicKey());
     */
    static hasServerPublicKey() {
        return Boolean(NNetwork.#serverPublicKey);
    }

    /**
     * Retourne la clé publique du serveur (`CryptoKey`) ou `null` si non définie.
     *
     * @static
     * @method getServerPublicKey
     * @returns {CryptoKey|null} Clé publique `CryptoKey` du serveur.
     *
     * @example <caption>Exemple 1 : Consulter la clé serveur active</caption>
     * console.log(NNetwork.getServerPublicKey());
     *
     * @example <caption>Exemple 2 : Export PEM à la demande depuis la clé serveur</caption>
     * const key = NNetwork.getServerPublicKey();
     * if (key) { console.log(await NCrypto.exportPublicKeyToPem(key)); }
     */
    static getServerPublicKey() {
        return NNetwork.#serverPublicKey;
    }

    /**
     * Retourne la paire de clés client RSA (`{ publicKey, privateKey }`).
     *
     * @async
     * @static
     * @method getClientKeyPair
     * @returns {Promise<{ publicKey: CryptoKey, privateKey: CryptoKey }|null>}
     *
     * @example <caption>Exemple 1 : Récupérer la paire de clés client</caption>
     * const kp = await NNetwork.getClientKeyPair();
     * console.log(kp?.publicKey);
     *
     * @example <caption>Exemple 2 : Export PEM à la demande de la clé publique client</caption>
     * const kp = await NNetwork.getClientKeyPair();
     * const publicPem = kp ? await NCrypto.exportPublicKeyToPem(kp.publicKey) : '';
     */
    static async getClientKeyPair() {
        await NNetwork.#ensureClientKeyPair();
        return NNetwork.#clientKeyPair;
    }

    /**
     * Réinitialise la session cryptographique en mémoire et dans le stockage local persistant.
     *
     * @static
     * @method clearCryptoSession
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Réinitialiser la session crypto après déconnexion</caption>
     * await NNetwork.clearCryptoSession();
     *
     * @example <caption>Exemple 2 : Forcer une nouvelle négociation de clés</caption>
     * await NNetwork.clearCryptoSession();
     * await NNetwork.requestAuthentication();
     */
    static async clearCryptoSession() {
        NNetwork.#serverPublicKey = null;
        NNetwork.#clientKeyPair = null;
        NNetwork.#clientPrivateKey = null;
        NNetwork.#clientPublicKey = null;
        NNetwork.#isAuthenticating = false;
        NNetwork.#authWaiters = [];
        await NNetwork.#idbDelete('server_public_key');
        await NNetwork.#idbDelete('kp_client');
    }

    // =========================================================================
    // Métadonnées de Fichiers (Informations)
    // =========================================================================

    /**
     * Récupère les métadonnées détaillées d'un fichier distant via une requête HEAD
     * (taille en octets, type MIME, nom déduit, support de Range, date de modification, ETag).
     *
     * @async
     * @static
     * @method getFileInfo
     * @param {string} url - URL du fichier distant.
     * @param {Object} [options={}] - Options de requête optionnelles (headers, timeout, etc.).
     * @returns {Promise<{ url: string, name: string, size: number, type: string, acceptsRanges: boolean, lastModified: string|null, etag: string|null, headers: Object<string, string> }>}
     *
     * @example <caption>Exemple 1 : Obtenir les informations d'une archive distante</caption>
     * const info = await NNetwork.getFileInfo('https://example.com/downloads/setup.exe');
     * console.log(`Nom: ${info.name}, Taille: ${info.size} octets, Support Range: ${info.acceptsRanges}`);
     *
     * @example <caption>Exemple 2 : Déterminer si un fichier dépasse le seuil de 1 Mo</caption>
     * const info = await NNetwork.getFileInfo('https://example.com/data.csv');
     * const isLarge = info.size > NNetwork.CHUNK_SIZE;
     * console.log('Découpage par chunk requis :', isLarge);
     */
    static async getFileInfo(url, options = {}) {
        const headRes = await NNetwork.head(url, options);
        const headers = headRes.headers || {};

        const contentLengthHeader = headers['content-length'];
        const size = contentLengthHeader ? parseInt(contentLengthHeader, 10) : -1;
        const type = headers['content-type'] || 'application/octet-stream';
        const acceptsRanges = (headers['accept-ranges'] || '').toLowerCase().includes('bytes');
        const lastModified = headers['last-modified'] || null;
        const etag = headers['etag'] || null;

        // Déduction du nom du fichier
        let name = NNetwork.#extractFilenameFromHeaders(headers);
        if (!name) {
            name = NNetwork.#extractFilenameFromUrl(url);
        }

        return {
            url: NNetwork.#buildUrl(url),
            name: name || 'file.bin',
            size: Number.isNaN(size) ? -1 : size,
            type,
            acceptsRanges,
            lastModified,
            etag,
            headers
        };
    }

    /**
     * Récupère les métadonnées de plusieurs fichiers distants en parallèle ou en série.
     *
     * @async
     * @static
     * @method getFilesInfo
     * @param {string[]} urls - Liste des URLs des fichiers.
     * @param {Object} [options={}] - Options de configuration.
     * @param {number} [options.concurrency=4] - Nombre maximal de requêtes HEAD simultanées.
     * @returns {Promise<Array<{ url: string, name: string, size: number, type: string, acceptsRanges: boolean, lastModified: string|null, etag: string|null, headers: Object<string, string>, error?: string }>>}
     *
     * @example <caption>Exemple 1 : Consulter les métadonnées de plusieurs fichiers</caption>
     * const list = ['https://site.com/doc1.pdf', 'https://site.com/doc2.pdf'];
     * const infos = await NNetwork.getFilesInfo(list);
     * infos.forEach(i => console.log(i.name, i.size));
     *
     * @example <caption>Exemple 2 : Avec limitation de concurrence à 2 requêtes simultanées</caption>
     * const infos = await NNetwork.getFilesInfo(urls, { concurrency: 2 });
     */
    static async getFilesInfo(urls, options = {}) {
        if (!Array.isArray(urls)) {
            NLog.error('NNetwork.getFilesInfo : le paramètre urls doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                urls
            });
            return [];
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const concurrency = Math.max(1, NJson.getNumber(opts, 'concurrency', 4));
        const results = new Array(urls.length);
        let currentIndex = 0;

        const worker = async () => {
            while (currentIndex < urls.length) {
                const index = currentIndex++;
                const fileUrl = urls[index];
                try {
                    results[index] = await NNetwork.getFileInfo(fileUrl, options);
                } catch (err) {
                    results[index] = {
                        url: fileUrl,
                        name: NNetwork.#extractFilenameFromUrl(fileUrl) || 'unknown',
                        size: -1,
                        type: 'unknown',
                        acceptsRanges: false,
                        lastModified: null,
                        etag: null,
                        headers: {},
                        error: err?.message || String(err)
                    };
                }
            }
        };

        const workers = Array.from({ length: Math.min(concurrency, urls.length) }, () => worker());
        await Promise.all(workers);

        return results;
    }

    // =========================================================================
    // Téléchargement de Fichiers (Download)
    // =========================================================================

    /**
     * Télécharge un fichier distant. Si la taille dépasse 1 Mo (1 048 576 octets) et que le serveur
     * supporte les en-têtes Range, le téléchargement s'effectue automatiquement par tranches
     * de 1 Mo max assemblées au final en Blob. Dans le cas contraire ou si le serveur ne supporte pas Range,
     * il se télécharge en un flux unique avec progression.
     *
     * @async
     * @static
     * @method downloadFile
     * @param {string} url - URL du fichier à télécharger.
     * @param {Object} [options={}] - Options de téléchargement.
     * @param {number} [options.chunkSize=1048576] - Taille max par tranche (1 Mo par défaut).
     * @param {boolean} [options.forceChunks=false] - Forcer la segmentation même si < 1 Mo.
     * @param {Function} [options.onProgress] - Callback de progression unifiée.
     *   Reçoit : `{ loaded, total, percent, chunkIndex, totalChunks, isChunked, currentChunkLoaded, currentChunkSize }`
     * @param {AbortSignal} [options.signal] - Signal d'interruption.
     * @param {Object<string, string>} [options.headers={}] - En-têtes additionnels.
     * @returns {Promise<{ blob: Blob, arrayBuffer: ArrayBuffer, name: string, size: number, type: string, isChunked: boolean, chunksCount: number }>}
     *
     * @example <caption>Exemple 1 : Téléchargement simple avec suivi d'avancement</caption>
     * const res = await NNetwork.downloadFile('https://example.com/app.zip', {
     *     onProgress: ({ percent, loaded, total }) => {
     *         console.log(`Progression : ${percent.toFixed(2)}% (${loaded}/${total} octets)`);
     *     }
     * });
     * console.log('Téléchargé avec succès :', res.name, res.blob.size);
     *
     * @example <caption>Exemple 2 : Téléchargement forcé par tranches de 512 Ko</caption>
     * const res = await NNetwork.downloadFile('https://example.com/data.bin', {
     *     chunkSize: 512 * 1024,
     *     forceChunks: true,
     *     onProgress: ({ chunkIndex, totalChunks }) => console.log(`Tranche ${chunkIndex + 1} sur ${totalChunks}`)
     * });
     */
    static async downloadFile(url, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const rawChunkSize = NJson.getNumber(opts, 'chunkSize', 0);
        const chunkSize = rawChunkSize > 0
            ? Math.min(rawChunkSize, NNetwork.DEFAULT_CHUNK_SIZE)
            : NNetwork.DEFAULT_CHUNK_SIZE;

        const forceChunks = NJson.getBoolean(opts, 'forceChunks', false);
        const onProgress = NJson.getFunction(opts, 'onProgress', null);
        const signal = opts.signal || null;
        const headers = NJson.getObject(opts, 'headers', {});

        // 1. Récupérer les informations de la ressource distante
        let info = null;
        try {
            info = await NNetwork.getFileInfo(url, { headers, signal });
        } catch {
            // Si la requête HEAD échoue (ex: CORS strict), on bascule sur téléchargement direct
            info = {
                url,
                name: NNetwork.#extractFilenameFromUrl(url) || 'downloaded_file.bin',
                size: -1,
                type: 'application/octet-stream',
                acceptsRanges: false
            };
        }

        const totalSize = info.size;
        const mustChunk = (totalSize > chunkSize || forceChunks) && info.acceptsRanges && totalSize > 0;

        // Cas A : Téléchargement par Chunks (Fichier > 1 Mo avec support Range)
        if (mustChunk) {
            return NNetwork.#downloadByChunks(url, info, chunkSize, opts, onProgress, signal);
        }

        // Cas B : Téléchargement Direct Monobloc (< 1 Mo ou serveur sans Range)
        return NNetwork.#downloadMonobloc(url, info, opts, onProgress, signal);
    }

    /**
     * Télécharge une liste de fichiers un par un ou en parallèle, avec progression globale et par fichier.
     *
     * @async
     * @static
     * @method downloadFiles
     * @param {string[]} urls - Liste des URLs à télécharger.
     * @param {Object} [options={}] - Options de téléchargement.
     * @param {number} [options.concurrency=2] - Nombre de téléchargements de fichiers en parallèle.
     * @param {Function} [options.onFileProgress] - Callback par fichier `{ fileIndex, totalFiles, currentUrl, percent, loaded, total }`.
     * @param {Function} [options.onTotalProgress] - Callback global `{ loadedFiles, totalFiles, overallPercent }`.
     * @param {AbortSignal} [options.signal] - Signal d'annulation global.
     * @returns {Promise<Array<{ url: string, blob: Blob, name: string, size: number, type: string, error?: string }>>}
     *
     * @example <caption>Exemple 1 : Télécharger deux fichiers séquentiellement</caption>
     * const files = await NNetwork.downloadFiles(['https://site.com/f1.pdf', 'https://site.com/f2.pdf'], {
     *     concurrency: 1,
     *     onFileProgress: ({ fileIndex, percent }) => console.log(`Fichier ${fileIndex + 1} : ${percent}%`)
     * });
     *
     * @example <caption>Exemple 2 : Téléchargement avec progression totale</caption>
     * const files = await NNetwork.downloadFiles(urls, {
     *     onTotalProgress: ({ loadedFiles, totalFiles, overallPercent }) => {
     *         console.log(`Global : ${loadedFiles}/${totalFiles} (${overallPercent}%)`);
     *     }
     * });
     */
    static async downloadFiles(urls, options = {}) {
        if (!Array.isArray(urls)) {
            NLog.error('NNetwork.downloadFiles : urls doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                urls
            });
            return [];
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const concurrency = Math.max(1, NJson.getNumber(opts, 'concurrency', 2));
        const onFileProgress = NJson.getFunction(opts, 'onFileProgress', null);
        const onTotalProgress = NJson.getFunction(opts, 'onTotalProgress', null);

        const results = new Array(urls.length);
        let completedCount = 0;
        let nextIndex = 0;

        const downloadWorker = async () => {
            while (nextIndex < urls.length) {
                const index = nextIndex++;
                const fileUrl = urls[index];

                try {
                    const downloadRes = await NNetwork.downloadFile(fileUrl, {
                        ...options,
                        onProgress: (p) => {
                            if (onFileProgress) {
                                onFileProgress({
                                    fileIndex: index,
                                    totalFiles: urls.length,
                                    currentUrl: fileUrl,
                                    ...p
                                });
                            }
                        }
                    });

                    results[index] = {
                        url: fileUrl,
                        blob: downloadRes.blob,
                        arrayBuffer: downloadRes.arrayBuffer,
                        name: downloadRes.name,
                        size: downloadRes.size,
                        type: downloadRes.type
                    };
                } catch (err) {
                    results[index] = {
                        url: fileUrl,
                        blob: null,
                        arrayBuffer: null,
                        name: NNetwork.#extractFilenameFromUrl(fileUrl) || 'unknown',
                        size: 0,
                        type: 'unknown',
                        error: err?.message || String(err)
                    };
                } finally {
                    completedCount++;
                    if (onTotalProgress) {
                        onTotalProgress({
                            loadedFiles: completedCount,
                            totalFiles: urls.length,
                            overallPercent: Math.round((completedCount / urls.length) * 100)
                        });
                    }
                }
            }
        };

        const workers = Array.from({ length: Math.min(concurrency, urls.length) }, () => downloadWorker());
        await Promise.all(workers);

        return results;
    }

    // =========================================================================
    // Téléversement de Fichiers (Upload)
    // =========================================================================

    /**
     * Téléverse un fichier (File ou Blob) vers une URL de destination.
     * Si la taille du fichier est supérieure à 1 Mo (1 048 576 octets), il est automatiquement
     * découpé et envoyé par chunks successifs selon le mode choisi (`formData` ou `binary`).
     *
     * Format des chunks :
     * - Mode `'formData'` : Envoie un FormData contenant `file` (le blob découpé), `chunkIndex`,
     *   `totalChunks`, `fileName`, `fileSize`, `uploadId`.
     * - Mode `'binary'` : Envoie le blob découpé dans le corps brut avec les en-têtes HTTP
     *   `Content-Range: bytes start-end/total`, `X-Chunk-Index`, `X-Total-Chunks`, `X-File-Name`, `X-Upload-Id`.
     *
     * @async
     * @static
     * @method uploadFile
     * @param {string} url - URL du serveur recevant l'upload.
     * @param {Blob|File} file - Fichier ou Blob à téléverser.
     * @param {Object} [options={}] - Options de téléversement.
     * @param {'formData'|'binary'} [options.chunkMode='formData'] - Format d'envoi des chunks ('formData' ou 'binary').
     * @param {string} [options.fieldName='file'] - Nom du champ pour FormData.
     * @param {string} [options.fileName] - Nom personnalisé du fichier.
     * @param {number} [options.chunkSize=1048576] - Taille max par tranche (1 Mo max).
     * @param {boolean} [options.forceChunks=false] - Forcer le chunking même si le fichier fait moins de 1 Mo.
     * @param {string} [options.uploadId] - Identifiant de session d'upload (généré automatiquement si omis).
     * @param {Object} [options.extraData={}] - Données additionnelles transmises avec les requêtes.
     * @param {Object<string, string>} [options.headers={}] - En-têtes HTTP supplémentaires.
     * @param {Function} [options.onProgress] - Suivi de progression `{ loaded, total, percent, chunkIndex, totalChunks, isChunked }`.
     * @param {AbortSignal} [options.signal] - Signal d'annulation.
     * @returns {Promise<{ ok: boolean, status: number, data: any, uploadId: string, isChunked: boolean, totalChunks: number }>}
     *
     * @example <caption>Exemple 1 : Téléversement d'un fichier en mode FormData (par défaut)</caption>
     * const fileInput = document.querySelector('input[type="file"]');
     * const file = fileInput.files[0];
     * const res = await NNetwork.uploadFile('https://api.example.com/upload', file, {
     *     onProgress: ({ percent, chunkIndex, totalChunks }) => {
     *         console.log(`Upload : ${percent}% (tranche ${chunkIndex + 1}/${totalChunks})`);
     *     }
     * });
     *
     * @example <caption>Exemple 2 : Téléversement en mode binaire brut avec headers Content-Range</caption>
     * const res = await NNetwork.uploadFile('/api/upload-stream', file, {
     *     chunkMode: 'binary',
     *     headers: { 'Authorization': 'Bearer my_token' }
     * });
     */
    static async uploadFile(url, file, options = {}) {
        if (!file || typeof file.size !== 'number') {
            NLog.error('NNetwork.uploadFile : le paramètre file doit être un Blob ou un File valide.', {
                code: 'INVALID_FILE',
                file
            });
            return {
                ok: false,
                status: 0,
                statusText: 'Invalid File',
                headers: {},
                data: null,
                error: 'Le paramètre file doit être un Blob ou un File valide.',
                code: 'INVALID_FILE'
            };
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const fileSize = file.size;
        const rawChunkSize = NJson.getNumber(opts, 'chunkSize', 0);
        const chunkSize = rawChunkSize > 0
            ? Math.min(rawChunkSize, NNetwork.DEFAULT_CHUNK_SIZE)
            : NNetwork.DEFAULT_CHUNK_SIZE;

        const mustChunk = fileSize > chunkSize || NJson.getBoolean(opts, 'forceChunks', false);
        const fileName = NJson.getString(opts, 'fileName', '') || file.name || 'uploaded_file.bin';
        const uploadId = NJson.getString(opts, 'uploadId', '') || NUtil.uid('upl_');
        const chunkMode = NJson.getString(opts, 'chunkMode', 'formData') === 'binary' ? 'binary' : 'formData';
        const onProgress = NJson.getFunction(opts, 'onProgress', null);

        // Cas A : Upload par chunks de 1 Mo max
        if (mustChunk) {
            return NNetwork.#uploadByChunks(url, file, {
                ...opts,
                fileName,
                uploadId,
                chunkSize,
                chunkMode,
                onProgress
            });
        }

        // Cas B : Upload direct monobloc (< 1 Mo)
        return NNetwork.#uploadMonobloc(url, file, {
            ...opts,
            fileName,
            uploadId,
            chunkMode,
            onProgress
        });
    }

    /**
     * Téléverse une collection de fichiers vers une URL cible.
     *
     * @async
     * @static
     * @method uploadFiles
     * @param {string} url - URL du serveur récepteur.
     * @param {Array<Blob|File>} files - Liste des fichiers à envoyer.
     * @param {Object} [options={}] - Options d'upload.
     * @param {number} [options.concurrency=1] - Nombre de fichiers uploadés simultanément.
     * @param {Function} [options.onFileProgress] - Callback par fichier `{ fileIndex, totalFiles, currentFile, percent, loaded, total }`.
     * @param {Function} [options.onTotalProgress] - Callback global `{ uploadedFiles, totalFiles, overallPercent }`.
     * @param {AbortSignal} [options.signal] - Signal d'interruption global.
     * @returns {Promise<Array<{ ok: boolean, fileName: string, uploadId: string, status: number, data: any, error?: string }>>}
     *
     * @example <caption>Exemple 1 : Téléversement de plusieurs images par formulaire</caption>
     * const files = Array.from(input.files);
     * const results = await NNetwork.uploadFiles('/api/gallery', files, {
     *     onFileProgress: ({ fileIndex, percent, currentFile }) => {
     *         console.log(`[${fileIndex + 1}/${files.length}] ${currentFile.name} : ${percent}%`);
     *     }
     * });
     *
     * @example <caption>Exemple 2 : Téléversement avec barre de progression globale</caption>
     * const results = await NNetwork.uploadFiles('/api/uploads', files, {
     *     concurrency: 2,
     *     onTotalProgress: ({ uploadedFiles, totalFiles, overallPercent }) => {
     *         console.log(`Avancement général : ${uploadedFiles}/${totalFiles} (${overallPercent}%)`);
     *     }
     * });
     */
    static async uploadFiles(url, files, options = {}) {
        if (!Array.isArray(files)) {
            NLog.error('NNetwork.uploadFiles : le paramètre files doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                files
            });
            return [];
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const concurrency = Math.max(1, NJson.getNumber(opts, 'concurrency', 1));
        const onFileProgress = NJson.getFunction(opts, 'onFileProgress', null);
        const onTotalProgress = NJson.getFunction(opts, 'onTotalProgress', null);

        const results = new Array(files.length);
        let completedCount = 0;
        let nextIndex = 0;

        const uploadWorker = async () => {
            while (nextIndex < files.length) {
                const index = nextIndex++;
                const currentFile = files[index];

                try {
                    const uploadRes = await NNetwork.uploadFile(url, currentFile, {
                        ...options,
                        onProgress: (p) => {
                            if (onFileProgress) {
                                onFileProgress({
                                    fileIndex: index,
                                    totalFiles: files.length,
                                    currentFile,
                                    ...p
                                });
                            }
                        }
                    });

                    results[index] = {
                        ok: uploadRes.ok,
                        fileName: currentFile.name || `file_${index}`,
                        uploadId: uploadRes.uploadId,
                        status: uploadRes.status,
                        data: uploadRes.data
                    };
                } catch (err) {
                    results[index] = {
                        ok: false,
                        fileName: currentFile?.name || `file_${index}`,
                        uploadId: null,
                        status: 0,
                        data: null,
                        error: err?.message || String(err)
                    };
                } finally {
                    completedCount++;
                    if (onTotalProgress) {
                        onTotalProgress({
                            uploadedFiles: completedCount,
                            totalFiles: files.length,
                            overallPercent: Math.round((completedCount / files.length) * 100)
                        });
                    }
                }
            }
        };

        const workers = Array.from({ length: Math.min(concurrency, files.length) }, () => uploadWorker());
        await Promise.all(workers);

        return results;
    }

    // =========================================================================
    // Méthodes Privées : Implémentations Native, Fetch & XHR
    // =========================================================================

    /**
     * Résout le moteur de requête effectif en tenant compte du mode `'auto'` et de l'environnement actif.
     *
     * @static
     * @private
     * @method #resolveDriver
     * @param {string} [driverOption] - Moteur demandé explicitement (`'auto'`, `'fetch'`, `'xhr'`, `'native'`).
     * @param {Object} [options={}] - Options de la requête (utilisé notamment pour détecter `onUploadProgress`).
     * @returns {'fetch'|'xhr'|'native'} Moteur résolu.
     *
     * @example <caption>Exemple 1 : Résolution automatique avec suivi d'upload</caption>
     * const driver = NNetwork.#resolveDriver('auto', { onUploadProgress: () => {} });
     *
     * @example <caption>Exemple 2 : Résolution avec pilote explicite</caption>
     * const driver = NNetwork.#resolveDriver('fetch', {});
     */
    static #resolveDriver(driverOption, options) {
        const candidate = driverOption || NNetwork.#driver;
        if (candidate === 'native' || candidate === 'fetch' || candidate === 'xhr') {
            return candidate;
        }

        // Mode 'auto' :
        // 1. Si nous sommes dans une application / conteneur WebView (NEnv.isWebView),
        // privilégier le moteur natif de l'OS pour contourner les blocages CORS (Cross-Origin Resource Sharing).
        if (Boolean(NEnv.isWebView)) {
            return 'native';
        }

        // 2. Si un suivi de progression d'upload est demandé et que XHR est disponible, privilégier XHR
        if (typeof options.onUploadProgress === 'function' && typeof XMLHttpRequest !== 'undefined') {
            return 'xhr';
        }

        // 3. Privilégier Fetch dans les environnements standards modernes
        if (typeof fetch === 'function') {
            return 'fetch';
        }

        // 4. Fallback XMLHttpRequest
        if (typeof XMLHttpRequest !== 'undefined') {
            return 'xhr';
        }

        NLog.error('NNetwork : aucun moteur de requête HTTP (native, fetch ou XMLHttpRequest) disponible.', {
            code: 'NO_HTTP_DRIVER'
        });
        return 'fetch';
    }

    /**
     * Exécute une requête réseau via le pont applicatif natif de l'OS (Android, iOS, Windows, macOS)
     * permettant de contourner les restrictions CORS et d'utiliser la pile réseau du système.
     *
     * @async
     * @static
     * @private
     * @method #requestWithNative
     * @param {string} url - URL complète de la requête.
     * @param {Object} options - Paramètres normalisés de la requête.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Requête GET native</caption>
     * const res = await NNetwork.#requestWithNative('https://api.example.com/info', { method: 'GET', headers: {}, responseType: 'json', timeout: 0 });
     *
     * @example <caption>Exemple 2 : Requête POST native avec corps JSON</caption>
     * const res = await NNetwork.#requestWithNative('https://api.example.com/items', { method: 'POST', headers: {}, body: { name: 'test' }, responseType: 'json', timeout: 5000 });
     */
    static async #requestWithNative(url, options) {
        const { method, headers, body, responseType, timeout, signal } = options;

        if (signal?.aborted) {
            NLog.warn('NNetwork (native) : requête annulée avant envoi.', { url, method });
            return {
                status: 0,
                statusText: 'Aborted',
                headers: {},
                data: null,
                ok: false,
                error: 'Requête annulée avant envoi.',
                code: 'REQUEST_ABORTED'
            };
        }

        // Préparation du corps de la requête
        let formattedBody = body;
        let isJsonBody = false;

        if (body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD') {
            if (NNetwork.#isRawBody(body)) {
                formattedBody = body;
            } else if (typeof body === 'object') {
                isJsonBody = true;
                formattedBody = NJson.stringify(body);
            } else {
                formattedBody = String(body);
            }
        }

        const reqHeaders = { ...headers };
        if (isJsonBody && !reqHeaders['Content-Type'] && !reqHeaders['content-type']) {
            reqHeaders['Content-Type'] = 'application/json';
        }

        try {
            const nativeRes = await NSys.invokeNative({
                type: ['app', 'network', 'request'],
                params: {
                    url,
                    method,
                    headers: reqHeaders,
                    body: formattedBody,
                    responseType,
                    timeout: timeout > 0 ? timeout : undefined
                }
            });

            if (nativeRes && nativeRes.error && nativeRes.status === undefined) {
                NLog.error(nativeRes.message || `NNetwork (native) : échec de la requête native vers "${url}".`, {
                    code: nativeRes.error || 'NATIVE_REQUEST_FAILED',
                    url,
                    method,
                    nativeRes
                });
                return {
                    status: 0,
                    statusText: 'Native Error',
                    headers: {},
                    data: null,
                    ok: false,
                    error: nativeRes.message || 'Échec de la requête native.',
                    code: nativeRes.error || 'NATIVE_REQUEST_FAILED'
                };
            }

            const status = typeof nativeRes?.status === 'number' ? nativeRes.status : (nativeRes?.ok ? 200 : 500);
            const statusText = nativeRes?.statusText || (status >= 200 && status < 300 ? 'OK' : 'Error');
            const ok = nativeRes?.ok ?? (status >= 200 && status < 300);
            const resHeaders = nativeRes?.headers && typeof nativeRes.headers === 'object' ? nativeRes.headers : {};

            let data = nativeRes?.data !== undefined ? nativeRes.data : null;
            if (responseType !== 'raw' && method !== 'HEAD') {
                if (responseType === 'json' && typeof data === 'string' && data.trim()) {
                    data = NJson.parse(data, data);
                }
            } else {
                data = null;
            }

            return { status, statusText, headers: resHeaders, data, ok };
        } catch (err) {
            NLog.error(`NNetwork (native) : échec de la requête vers "${url}".`, {
                code: 'REQUEST_FAILED',
                url,
                method,
                error: err?.message || String(err)
            });
            return {
                status: 0,
                statusText: 'Request Failed',
                headers: {},
                data: null,
                ok: false,
                error: err?.message || String(err),
                code: 'REQUEST_FAILED'
            };
        }
    }

    /**
     * Exécute une requête HTTP avec l'API `fetch`.
     *
     * @async
     * @static
     * @private
     * @method #requestWithFetch
     * @param {string} url - URL complète de la requête.
     * @param {Object} options - Paramètres normalisés de la requête.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Requête GET via fetch</caption>
     * const res = await NNetwork.#requestWithFetch('https://api.example.com/data', { method: 'GET', headers: {}, responseType: 'json', timeout: 0 });
     *
     * @example <caption>Exemple 2 : Requête fetch avec timeout et progression</caption>
     * const res = await NNetwork.#requestWithFetch('https://api.example.com/file', { method: 'GET', headers: {}, responseType: 'blob', timeout: 10000, onDownloadProgress: (p) => console.log(p.percent) });
     */
    static async #requestWithFetch(url, options) {
        const { method, headers, body, responseType, timeout, signal, onDownloadProgress } = options;

        let abortController = null;
        let activeSignal = signal;
        let timer = null;
        let isTimeout = false;
        let onAbort = null;

        // Gestion du timeout
        if (timeout > 0) {
            abortController = new AbortController();
            if (signal) {
                if (signal.aborted) {
                    abortController.abort(signal.reason);
                } else {
                    onAbort = () => abortController.abort(signal.reason);
                    signal.addEventListener('abort', onAbort, { once: true });
                }
            }
            activeSignal = abortController.signal;
            timer = setTimeout(() => {
                isTimeout = true;
                abortController.abort(new Error(`Timeout de ${timeout}ms dépassé.`));
            }, timeout);
        }

        const fetchInit = {
            method,
            headers: { ...headers },
            signal: activeSignal
        };

        // Formatage du corps de la requête
        if (body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD') {
            if (NNetwork.#isRawBody(body)) {
                fetchInit.body = body;
            } else if (typeof body === 'object') {
                if (!fetchInit.headers['Content-Type'] && !fetchInit.headers['content-type']) {
                    fetchInit.headers['Content-Type'] = 'application/json';
                }
                fetchInit.body = NJson.stringify(body);
            } else {
                fetchInit.body = String(body);
            }
        }

        try {
            const response = await fetch(url, fetchInit);
            if (timer) clearTimeout(timer);

            const parsedHeaders = NNetwork.#parseFetchHeaders(response.headers);
            const status = response.status;
            const statusText = response.statusText;
            const ok = response.ok;

            if (responseType === 'raw' || method === 'HEAD') {
                return { status, statusText, headers: parsedHeaders, data: null, ok };
            }

            // Suivi de progression du téléchargement si demandé et body en stream
            let data = null;
            if (typeof onDownloadProgress === 'function' && response.body && typeof ReadableStream !== 'undefined') {
                data = await NNetwork.#readFetchStreamWithProgress(response, parsedHeaders, responseType, onDownloadProgress);
            } else {
                data = await NNetwork.#parseFetchResponseData(response, responseType);
            }

            return { status, statusText, headers: parsedHeaders, data, ok };
        } catch (err) {
            if (timer) clearTimeout(timer);
            const isAborted = Boolean(activeSignal?.aborted);
            const code = isAborted ? (isTimeout ? 'FETCH_TIMEOUT' : 'REQUEST_ABORTED') : 'REQUEST_FAILED';
            NLog.error(`NNetwork (fetch) : échec de la requête vers "${url}".`, {
                code,
                url,
                method,
                error: err?.message || String(err)
            });
            return {
                status: isTimeout ? 408 : 0,
                statusText: isAborted ? 'Aborted' : 'Fetch Error',
                headers: {},
                data: null,
                ok: false,
                error: err?.message || String(err),
                code
            };
        } finally {
            if (signal && onAbort) {
                signal.removeEventListener('abort', onAbort);
            }
        }
    }

    /**
     * Exécute une requête HTTP avec `XMLHttpRequest`.
     *
     * @static
     * @private
     * @method #requestWithXhr
     * @param {string} url - URL complète de la requête.
     * @param {Object} options - Paramètres normalisés de la requête.
     * @returns {Promise<{ status: number, statusText: string, headers: Object<string, string>, data: any, ok: boolean, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Requête POST via XHR avec progression d'upload</caption>
     * const res = await NNetwork.#requestWithXhr('https://api.example.com/upload', { method: 'POST', headers: {}, body: formData, responseType: 'json', timeout: 0, onUploadProgress: (p) => console.log(p.percent) });
     *
     * @example <caption>Exemple 2 : Requête GET texte via XHR</caption>
     * const res = await NNetwork.#requestWithXhr('https://api.example.com/status', { method: 'GET', headers: {}, responseType: 'text', timeout: 5000 });
     */
    static #requestWithXhr(url, options) {
        return new Promise((resolve, reject) => {
            const { method, headers, body, responseType, timeout, signal, onUploadProgress, onDownloadProgress } = options;

            const xhr = new XMLHttpRequest();
            xhr.open(method, url, true);

            if (timeout > 0) {
                xhr.timeout = timeout;
            }

            // Type de réponse pour XHR
            if (responseType === 'blob') {
                xhr.responseType = 'blob';
            } else if (responseType === 'arrayBuffer') {
                xhr.responseType = 'arraybuffer';
            } else if (responseType === 'text') {
                xhr.responseType = 'text';
            } else if (responseType === 'json') {
                xhr.responseType = 'text'; // On parse manuellement pour tolérer les réponses vides
            }

            // En-têtes
            let isJsonBody = false;
            let formattedBody = body;

            if (body !== undefined && body !== null && method !== 'GET' && method !== 'HEAD') {
                if (NNetwork.#isRawBody(body)) {
                    formattedBody = body;
                } else if (typeof body === 'object') {
                    isJsonBody = true;
                    formattedBody = NJson.stringify(body);
                } else {
                    formattedBody = String(body);
                }
            }

            for (const [key, val] of Object.entries(headers || {})) {
                xhr.setRequestHeader(key, String(val));
            }

            if (isJsonBody && !headers['Content-Type'] && !headers['content-type']) {
                xhr.setRequestHeader('Content-Type', 'application/json');
            }

            // Suivi de progression Upload
            if (xhr.upload && typeof onUploadProgress === 'function') {
                xhr.upload.onprogress = (evt) => {
                    const loaded = evt.loaded;
                    const total = evt.lengthComputable ? evt.total : loaded;
                    const percent = total > 0 ? Math.round((loaded / total) * 100) : 0;
                    onUploadProgress({ loaded, total, percent });
                };
            }

            // Suivi de progression Download
            if (typeof onDownloadProgress === 'function') {
                xhr.onprogress = (evt) => {
                    const loaded = evt.loaded;
                    const total = evt.lengthComputable ? evt.total : loaded;
                    const percent = total > 0 ? Math.round((loaded / total) * 100) : 0;
                    onDownloadProgress({ loaded, total, percent });
                };
            }

            // Annulation via AbortSignal
            let onAbort = null;
            const cleanup = () => {
                if (signal && onAbort) {
                    signal.removeEventListener('abort', onAbort);
                    onAbort = null;
                }
            };

            if (signal) {
                if (signal.aborted) {
                    xhr.abort();
                    NLog.warn('NNetwork (xhr) : requête annulée avant envoi.', { url, method });
                    return resolve({
                        status: 0,
                        statusText: 'Aborted',
                        headers: {},
                        data: null,
                        ok: false,
                        error: 'Requête annulée avant envoi.',
                        code: 'REQUEST_ABORTED'
                    });
                }
                onAbort = () => xhr.abort();
                signal.addEventListener('abort', onAbort, { once: true });
            }

            xhr.onload = () => {
                cleanup();
                const headersObj = NNetwork.#parseXhrHeaders(xhr.getAllResponseHeaders());
                const status = xhr.status;
                const statusText = xhr.statusText;
                const ok = status >= 200 && status < 300;

                let data = null;
                if (responseType !== 'raw' && method !== 'HEAD') {
                    if (responseType === 'json') {
                        data = xhr.responseText && xhr.responseText.trim()
                            ? NJson.parse(xhr.responseText, xhr.responseText)
                            : null;
                    } else if (responseType === 'text') {
                        data = xhr.responseText;
                    } else {
                        data = xhr.response;
                    }
                }

                resolve({ status, statusText, headers: headersObj, data, ok });
            };

            xhr.onerror = () => {
                cleanup();
                NLog.error(`NNetwork (xhr) : échec réseau sur "${url}".`, { url, method });
                resolve({
                    status: 0,
                    statusText: 'Network Error',
                    headers: {},
                    data: null,
                    ok: false,
                    error: `NNetwork (xhr) : échec réseau sur "${url}".`,
                    code: 'XHR_NETWORK_ERROR'
                });
            };

            xhr.ontimeout = () => {
                cleanup();
                NLog.error(`NNetwork (xhr) : timeout de ${timeout}ms dépassé pour "${url}".`, { url, timeout });
                resolve({
                    status: 408,
                    statusText: 'Request Timeout',
                    headers: {},
                    data: null,
                    ok: false,
                    error: `NNetwork (xhr) : timeout de ${timeout}ms dépassé pour "${url}".`,
                    code: 'XHR_TIMEOUT'
                });
            };

            xhr.onabort = () => {
                cleanup();
                NLog.warn(`NNetwork (xhr) : requête annulée pour "${url}".`, { url });
                resolve({
                    status: 0,
                    statusText: 'Aborted',
                    headers: {},
                    data: null,
                    ok: false,
                    error: `NNetwork (xhr) : requête annulée pour "${url}".`,
                    code: 'XHR_ABORTED'
                });
            };

            xhr.send(formattedBody);
        });
    }

    // =========================================================================
    // Méthodes Privées : Gestion des Chunks Téléchargement
    // =========================================================================

    /**
     * Télécharge un fichier segmenté en blocs de taille maximale `chunkSize` (1 Mo par défaut) via `Range: bytes=start-end`.
     *
     * @async
     * @static
     * @private
     * @method #downloadByChunks
     * @param {string} url - URL du fichier distant.
     * @param {Object} info - Métadonnées du fichier issues de `getFileInfo`.
     * @param {number} chunkSize - Taille maximale d'un bloc en octets.
     * @param {Object} options - Options de requête.
     * @param {Function|null} onProgress - Callback de progression.
     * @param {AbortSignal|null} signal - Signal d'annulation.
     * @returns {Promise<{ blob: Blob|null, arrayBuffer: ArrayBuffer|null, name: string, size: number, type: string, isChunked: boolean, chunksCount: number, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Téléchargement par tranches de 1 Mo</caption>
     * const res = await NNetwork.#downloadByChunks(url, info, 1048576, {}, null, null);
     *
     * @example <caption>Exemple 2 : Téléchargement par tranches avec suivi de progression</caption>
     * const res = await NNetwork.#downloadByChunks(url, info, 524288, {}, (p) => console.log(p.percent), controller.signal);
     */
    static async #downloadByChunks(url, info, chunkSize, options, onProgress, signal) {
        const totalSize = info.size;
        const totalChunks = Math.ceil(totalSize / chunkSize);
        const chunkBlobs = [];
        let totalLoaded = 0;

        for (let i = 0; i < totalChunks; i++) {
            if (signal?.aborted) {
                NLog.warn('NNetwork.#downloadByChunks : téléchargement par chunks interrompu par AbortSignal.', { url });
                return {
                    blob: null,
                    arrayBuffer: null,
                    name: info.name,
                    size: totalLoaded,
                    type: info.type,
                    isChunked: true,
                    chunksCount: totalChunks,
                    error: 'Téléchargement par chunks interrompu.',
                    code: 'DOWNLOAD_ABORTED'
                };
            }

            const start = i * chunkSize;
            const end = Math.min(start + chunkSize - 1, totalSize - 1);
            const currentChunkExpected = (end - start) + 1;

            const chunkHeaders = {
                ...(options.headers || {}),
                'Range': `bytes=${start}-${end}`
            };

            const chunkRes = await NNetwork.request(url, {
                ...options,
                method: 'GET',
                headers: chunkHeaders,
                responseType: 'blob',
                signal,
                onDownloadProgress: (prog) => {
                    if (onProgress) {
                        const currentLoaded = totalLoaded + prog.loaded;
                        const percent = totalSize > 0 ? Math.min(100, (currentLoaded / totalSize) * 100) : 0;
                        onProgress({
                            loaded: currentLoaded,
                            total: totalSize,
                            percent,
                            chunkIndex: i,
                            totalChunks,
                            isChunked: true,
                            currentChunkLoaded: prog.loaded,
                            currentChunkSize: currentChunkExpected
                        });
                    }
                }
            });

            if (!chunkRes.ok) {
                NLog.error('NNetwork.#downloadByChunks : échec du téléchargement d\'un chunk.', {
                    url,
                    chunkIndex: i,
                    status: chunkRes.status,
                    error: chunkRes.error
                });
                return {
                    blob: null,
                    arrayBuffer: null,
                    name: info.name,
                    size: totalLoaded,
                    type: info.type,
                    isChunked: true,
                    chunksCount: totalChunks,
                    error: chunkRes.error || `Échec sur le chunk ${i + 1}/${totalChunks}`,
                    code: chunkRes.code || 'CHUNK_DOWNLOAD_FAILED'
                };
            }

            const blobPart = chunkRes.data;
            chunkBlobs.push(blobPart);
            totalLoaded += currentChunkExpected;

            if (onProgress) {
                const percent = Math.min(100, (totalLoaded / totalSize) * 100);
                onProgress({
                    loaded: totalLoaded,
                    total: totalSize,
                    percent,
                    chunkIndex: i,
                    totalChunks,
                    isChunked: true,
                    currentChunkLoaded: currentChunkExpected,
                    currentChunkSize: currentChunkExpected
                });
            }
        }

        const finalBlob = new Blob(chunkBlobs, { type: info.type });
        const arrayBuffer = await finalBlob.arrayBuffer();

        return {
            blob: finalBlob,
            arrayBuffer,
            name: info.name,
            size: finalBlob.size,
            type: info.type,
            isChunked: true,
            chunksCount: totalChunks
        };
    }

    /**
     * Télécharge un fichier en un seul flux avec notification de progression.
     *
     * @async
     * @static
     * @private
     * @method #downloadMonobloc
     * @param {string} url - URL du fichier distant.
     * @param {Object} info - Métadonnées du fichier.
     * @param {Object} options - Options de requête.
     * @param {Function|null} onProgress - Callback de progression.
     * @param {AbortSignal|null} signal - Signal d'annulation.
     * @returns {Promise<{ blob: Blob|null, arrayBuffer: ArrayBuffer|null, name: string, size: number, type: string, isChunked: boolean, chunksCount: number, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Téléchargement direct simple</caption>
     * const res = await NNetwork.#downloadMonobloc(url, info, {}, null, null);
     *
     * @example <caption>Exemple 2 : Téléchargement direct avec progression</caption>
     * const res = await NNetwork.#downloadMonobloc(url, info, {}, (p) => console.log(p.loaded), controller.signal);
     */
    static async #downloadMonobloc(url, info, options, onProgress, signal) {
        const res = await NNetwork.request(url, {
            ...options,
            method: 'GET',
            responseType: 'blob',
            signal,
            onDownloadProgress: (prog) => {
                if (onProgress) {
                    onProgress({
                        loaded: prog.loaded,
                        total: prog.total > 0 ? prog.total : info.size,
                        percent: prog.percent,
                        chunkIndex: 0,
                        totalChunks: 1,
                        isChunked: false,
                        currentChunkLoaded: prog.loaded,
                        currentChunkSize: prog.total
                    });
                }
            }
        });

        if (!res.ok) {
            NLog.error('NNetwork.#downloadMonobloc : échec du téléchargement.', {
                url,
                status: res.status,
                error: res.error
            });
            return {
                blob: null,
                arrayBuffer: null,
                name: info.name,
                size: 0,
                type: info.type,
                isChunked: false,
                chunksCount: 1,
                error: res.error || 'Échec du téléchargement.',
                code: res.code || 'DOWNLOAD_FAILED'
            };
        }

        const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: info.type });
        const arrayBuffer = await blob.arrayBuffer();

        return {
            blob,
            arrayBuffer,
            name: info.name,
            size: blob.size,
            type: info.type,
            isChunked: false,
            chunksCount: 1
        };
    }

    // =========================================================================
    // Méthodes Privées : Gestion des Chunks Téléversement (Upload)
    // =========================================================================

    /**
     * Découpe et téléverse un fichier par blocs de 1 Mo maximum.
     * Supporte les modes `'formData'` et `'binary'`.
     *
     * @async
     * @static
     * @private
     * @method #uploadByChunks
     * @param {string} url - URL du serveur récepteur.
     * @param {Blob|File} file - Fichier ou Blob à téléverser.
     * @param {Object} options - Options d'upload normalisées.
     * @returns {Promise<{ ok: boolean, status: number, data: any, uploadId: string, isChunked: boolean, totalChunks: number, error?: string, code?: string }>}
     *
     * @example <caption>Exemple 1 : Upload par tranches en mode FormData</caption>
     * const res = await NNetwork.#uploadByChunks('/upload', file, { fileName: 'doc.pdf', uploadId: 'u1', chunkSize: 1048576, chunkMode: 'formData' });
     *
     * @example <caption>Exemple 2 : Upload par tranches en mode binaire</caption>
     * const res = await NNetwork.#uploadByChunks('/upload', file, { fileName: 'doc.pdf', uploadId: 'u2', chunkSize: 1048576, chunkMode: 'binary' });
     */
    static async #uploadByChunks(url, file, options) {
        const { fileName, uploadId, chunkSize, chunkMode, onProgress, signal, fieldName = 'file', extraData = {} } = options;
        const totalSize = file.size;
        const totalChunks = Math.ceil(totalSize / chunkSize);

        let totalUploadedBytes = 0;
        let lastServerResponse = null;

        for (let i = 0; i < totalChunks; i++) {
            if (signal?.aborted) {
                NLog.warn('NNetwork.#uploadByChunks : téléversement par chunks interrompu par AbortSignal.', { url });
                return {
                    ok: false,
                    status: 0,
                    data: null,
                    uploadId,
                    isChunked: true,
                    totalChunks,
                    error: 'Téléversement par chunks interrompu.',
                    code: 'UPLOAD_ABORTED'
                };
            }

            const start = i * chunkSize;
            const end = Math.min(start + chunkSize, totalSize);
            const chunkSlice = file.slice(start, end, file.type);
            const currentChunkSize = end - start;

            let requestBody = null;
            let chunkHeaders = { ...(options.headers || {}) };

            if (chunkMode === 'formData') {
                const formData = new FormData();
                formData.append(fieldName, chunkSlice, fileName);
                formData.append('uploadId', uploadId);
                formData.append('chunkIndex', String(i));
                formData.append('totalChunks', String(totalChunks));
                formData.append('fileName', fileName);
                formData.append('fileSize', String(totalSize));
                formData.append('startByte', String(start));
                formData.append('endByte', String(end - 1));

                for (const [k, v] of Object.entries(extraData)) {
                    formData.append(k, typeof v === 'object' ? NJson.stringify(v) : String(v));
                }

                requestBody = formData;
            } else {
                // Mode binary : flux brut avec en-têtes standard Range et métadonnées
                chunkHeaders['Content-Range'] = `bytes ${start}-${end - 1}/${totalSize}`;
                chunkHeaders['Content-Type'] = file.type || 'application/octet-stream';
                chunkHeaders['X-Upload-Id'] = uploadId;
                chunkHeaders['X-Chunk-Index'] = String(i);
                chunkHeaders['X-Total-Chunks'] = String(totalChunks);
                chunkHeaders['X-File-Name'] = encodeURIComponent(fileName);
                chunkHeaders['X-File-Size'] = String(totalSize);

                for (const [k, v] of Object.entries(extraData)) {
                    chunkHeaders[`X-Meta-${k}`] = encodeURIComponent(typeof v === 'object' ? NJson.stringify(v) : String(v));
                }

                requestBody = chunkSlice;
            }

            const res = await NNetwork.request(url, {
                ...options,
                method: 'POST',
                headers: chunkHeaders,
                body: requestBody,
                signal,
                onUploadProgress: (prog) => {
                    if (onProgress) {
                        const currentTotal = totalUploadedBytes + prog.loaded;
                        const percent = totalSize > 0 ? Math.min(100, Math.round((currentTotal / totalSize) * 100)) : 0;
                        onProgress({
                            loaded: currentTotal,
                            total: totalSize,
                            percent,
                            chunkIndex: i,
                            totalChunks,
                            isChunked: true,
                            currentChunkLoaded: prog.loaded,
                            currentChunkSize
                        });
                    }
                }
            });

            if (!res.ok) {
                NLog.error('NNetwork.#uploadByChunks : échec du téléversement d\'un chunk.', {
                    url,
                    chunkIndex: i,
                    status: res.status,
                    error: res.error
                });
                return {
                    ok: false,
                    status: res.status,
                    data: res.data,
                    uploadId,
                    isChunked: true,
                    totalChunks,
                    error: res.error || `Échec sur le chunk ${i + 1}/${totalChunks}`,
                    code: res.code || 'CHUNK_UPLOAD_FAILED'
                };
            }

            lastServerResponse = res;
            totalUploadedBytes += currentChunkSize;

            if (onProgress) {
                const percent = Math.min(100, Math.round((totalUploadedBytes / totalSize) * 100));
                onProgress({
                    loaded: totalUploadedBytes,
                    total: totalSize,
                    percent,
                    chunkIndex: i,
                    totalChunks,
                    isChunked: true,
                    currentChunkLoaded: currentChunkSize,
                    currentChunkSize
                });
            }
        }

        return {
            ok: lastServerResponse?.ok ?? true,
            status: lastServerResponse?.status ?? 200,
            data: lastServerResponse?.data ?? null,
            uploadId,
            isChunked: true,
            totalChunks
        };
    }

    /**
     * Téléversement monobloc direct pour fichiers inférieurs ou égaux à `chunkSize`.
     *
     * @async
     * @static
     * @private
     * @method #uploadMonobloc
     * @param {string} url - URL du serveur récepteur.
     * @param {Blob|File} file - Fichier ou Blob à téléverser.
     * @param {Object} options - Options d'upload normalisées.
     * @returns {Promise<{ ok: boolean, status: number, data: any, uploadId: string, isChunked: boolean, totalChunks: number }>}
     *
     * @example <caption>Exemple 1 : Upload monobloc en mode FormData</caption>
     * const res = await NNetwork.#uploadMonobloc('/upload', file, { fileName: 'img.png', uploadId: 'u1', chunkMode: 'formData' });
     *
     * @example <caption>Exemple 2 : Upload monobloc en mode binaire avec métadonnées</caption>
     * const res = await NNetwork.#uploadMonobloc('/upload', file, { fileName: 'img.png', uploadId: 'u2', chunkMode: 'binary', extraData: { folder: 'avatars' } });
     */
    static async #uploadMonobloc(url, file, options) {
        const { fileName, uploadId, onProgress, signal, fieldName = 'file', extraData = {}, chunkMode = 'formData' } = options;
        const totalSize = file.size;

        let requestBody = null;
        let headers = { ...(options.headers || {}) };

        if (chunkMode === 'formData') {
            const formData = new FormData();
            formData.append(fieldName, file, fileName);
            formData.append('uploadId', uploadId);
            formData.append('fileName', fileName);
            formData.append('fileSize', String(totalSize));

            for (const [k, v] of Object.entries(extraData)) {
                formData.append(k, typeof v === 'object' ? NJson.stringify(v) : String(v));
            }
            requestBody = formData;
        } else {
            headers['Content-Type'] = file.type || 'application/octet-stream';
            headers['X-Upload-Id'] = uploadId;
            headers['X-File-Name'] = encodeURIComponent(fileName);
            headers['X-File-Size'] = String(totalSize);

            for (const [k, v] of Object.entries(extraData)) {
                headers[`X-Meta-${k}`] = encodeURIComponent(typeof v === 'object' ? NJson.stringify(v) : String(v));
            }
            requestBody = file;
        }

        const res = await NNetwork.request(url, {
            ...options,
            method: 'POST',
            headers,
            body: requestBody,
            signal,
            onUploadProgress: (prog) => {
                if (onProgress) {
                    onProgress({
                        loaded: prog.loaded,
                        total: totalSize,
                        percent: prog.percent,
                        chunkIndex: 0,
                        totalChunks: 1,
                        isChunked: false,
                        currentChunkLoaded: prog.loaded,
                        currentChunkSize: totalSize
                    });
                }
            }
        });

        return {
            ok: res.ok,
            status: res.status,
            data: res.data,
            uploadId,
            isChunked: false,
            totalChunks: 1
        };
    }

    // =========================================================================
    // Méthodes Utilitaires Privées
    // =========================================================================

    /**
     * Construit l'URL complète avec concaténation de `baseUrl` et paramètres de requête (`params`).
     *
     * @static
     * @private
     * @method #buildUrl
     * @param {string} endpoint - URL absolue ou chemin relatif.
     * @param {Object|null} [params] - Paramètres de requête à ajouter.
     * @returns {string} URL finale construite.
     *
     * @example <caption>Exemple 1 : Construction avec baseUrl et paramètres</caption>
     * const url = NNetwork.#buildUrl('/users', { page: 1, limit: 20 });
     *
     * @example <caption>Exemple 2 : URL absolue conservée telle quelle</caption>
     * const url = NNetwork.#buildUrl('https://api.example.com/items', { q: 'test' });
     */
    static #buildUrl(endpoint, params) {
        let finalUrl = endpoint || '';
        if (NNetwork.#baseUrl && !finalUrl.startsWith('http://') && !finalUrl.startsWith('https://') && !finalUrl.startsWith('//')) {
            finalUrl = `${NNetwork.#baseUrl}/${finalUrl.replace(/^\/+/, '')}`;
        }

        if (params && typeof params === 'object') {
            const queryParts = [];
            for (const [key, val] of Object.entries(params)) {
                if (val !== undefined && val !== null) {
                    queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(val))}`);
                }
            }
            if (queryParts.length > 0) {
                const separator = finalUrl.includes('?') ? '&' : '?';
                finalUrl += separator + queryParts.join('&');
            }
        }

        return finalUrl;
    }

    /**
     * Vérifie si le corps est un objet binaire ou natif transmis directement sans `NJson.stringify`.
     *
     * @static
     * @private
     * @method #isRawBody
     * @param {any} body - Corps de requête à inspecter.
     * @returns {boolean} `true` si le corps doit être transmis tel quel.
     *
     * @example <caption>Exemple 1 : Vérifier un FormData</caption>
     * console.log(NNetwork.#isRawBody(new FormData())); // true
     *
     * @example <caption>Exemple 2 : Vérifier un objet JSON ordinaire</caption>
     * console.log(NNetwork.#isRawBody({ key: 'value' })); // false
     */
    static #isRawBody(body) {
        if (typeof FormData !== 'undefined' && body instanceof FormData) return true;
        if (typeof Blob !== 'undefined' && body instanceof Blob) return true;
        if (typeof ArrayBuffer !== 'undefined' && (body instanceof ArrayBuffer || ArrayBuffer.isView(body))) return true;
        if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) return true;
        if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) return true;
        return typeof body === 'string';
    }

    /**
     * Convertit les en-têtes d'un objet `Response` Fetch en dictionnaire clé/valeur en minuscules.
     *
     * @static
     * @private
     * @method #parseFetchHeaders
     * @param {Headers} fetchHeaders - Objet `Headers` de la réponse Fetch.
     * @returns {Object<string, string>} Dictionnaire des en-têtes.
     *
     * @example <caption>Exemple 1 : Convertir les en-têtes d'une réponse Fetch</caption>
     * const headers = NNetwork.#parseFetchHeaders(response.headers);
     *
     * @example <caption>Exemple 2 : Lire un en-tête normalisé en minuscules</caption>
     * const ct = NNetwork.#parseFetchHeaders(response.headers)['content-type'];
     */
    static #parseFetchHeaders(fetchHeaders) {
        const result = {};
        if (fetchHeaders && typeof fetchHeaders.forEach === 'function') {
            fetchHeaders.forEach((val, key) => {
                result[key.toLowerCase()] = val;
            });
        }
        return result;
    }

    /**
     * Parse la chaîne d'en-têtes bruts renvoyée par `XMLHttpRequest.getAllResponseHeaders()`.
     *
     * @static
     * @private
     * @method #parseXhrHeaders
     * @param {string} rawHeaders - Chaîne brute des en-têtes HTTP.
     * @returns {Object<string, string>} Dictionnaire des en-têtes en minuscules.
     *
     * @example <caption>Exemple 1 : Parser des en-têtes XHR</caption>
     * const headers = NNetwork.#parseXhrHeaders('Content-Type: application/json\r\nX-Custom: 1');
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * const headers = NNetwork.#parseXhrHeaders(''); // {}
     */
    static #parseXhrHeaders(rawHeaders) {
        const result = {};
        if (!rawHeaders || typeof rawHeaders !== 'string') return result;

        const lines = rawHeaders.trim().split(/[\r\n]+/);
        for (const line of lines) {
            const colonIndex = line.indexOf(':');
            if (colonIndex <= 0) continue;
            const key = line.slice(0, colonIndex).trim().toLowerCase();
            const val = line.slice(colonIndex + 1).trim();
            if (key) {
                result[key] = val;
            }
        }
        return result;
    }

    /**
     * Extrait le corps d'une réponse Fetch selon le type souhaité.
     *
     * @async
     * @static
     * @private
     * @method #parseFetchResponseData
     * @param {Response} response - Réponse Fetch brute.
     * @param {'json'|'text'|'blob'|'arrayBuffer'|'raw'} responseType - Format de sortie attendu.
     * @returns {Promise<any>} Données extraites.
     *
     * @example <caption>Exemple 1 : Extraction JSON</caption>
     * const data = await NNetwork.#parseFetchResponseData(response, 'json');
     *
     * @example <caption>Exemple 2 : Extraction Blob</caption>
     * const blob = await NNetwork.#parseFetchResponseData(response, 'blob');
     */
    static async #parseFetchResponseData(response, responseType) {
        switch (responseType) {
            case 'json': {
                const text = await response.text();
                return text.trim() ? NJson.parse(text, text) : null;
            }
            case 'text':
                return response.text();
            case 'blob':
                return response.blob();
            case 'arrayBuffer':
                return response.arrayBuffer();
            default:
                return response.text();
        }
    }

    /**
     * Lit un `ReadableStream` Fetch tout en émettant la progression de téléchargement.
     *
     * @async
     * @static
     * @private
     * @method #readFetchStreamWithProgress
     * @param {Response} response - Réponse Fetch contenant un `ReadableStream`.
     * @param {Object<string, string>} headers - En-têtes normalisés de la réponse.
     * @param {'json'|'text'|'blob'|'arrayBuffer'} responseType - Format de sortie attendu.
     * @param {Function} onProgress - Callback de progression `{ loaded, total, percent }`.
     * @returns {Promise<any>} Données assemblées dans le format demandé.
     *
     * @example <caption>Exemple 1 : Lecture d'un flux Blob avec progression</caption>
     * const blob = await NNetwork.#readFetchStreamWithProgress(response, headers, 'blob', (p) => console.log(p.percent));
     *
     * @example <caption>Exemple 2 : Lecture d'un flux JSON avec progression</caption>
     * const json = await NNetwork.#readFetchStreamWithProgress(response, headers, 'json', (p) => console.log(p.loaded));
     */
    static async #readFetchStreamWithProgress(response, headers, responseType, onProgress) {
        const contentLength = headers['content-length'];
        const total = contentLength ? parseInt(contentLength, 10) : -1;
        const reader = response.body.getReader();
        const chunks = [];
        let loaded = 0;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            chunks.push(value);
            loaded += value.length;

            const percent = total > 0 ? Math.round((loaded / total) * 100) : 0;
            onProgress({ loaded, total: total > 0 ? total : loaded, percent });
        }

        // Assemblage des Uint8Array reçus
        const combined = new Uint8Array(loaded);
        let offset = 0;
        for (const c of chunks) {
            combined.set(c, offset);
            offset += c.length;
        }

        if (responseType === 'arrayBuffer') {
            return combined.buffer;
        }

        const mime = headers['content-type'] || 'application/octet-stream';
        const blob = new Blob([combined], { type: mime });

        if (responseType === 'blob') {
            return blob;
        }

        const text = new TextDecoder().decode(combined);
        if (responseType === 'json') {
            return text.trim() ? NJson.parse(text, text) : null;
        }

        return text;
    }

    /**
     * Déduit le nom de fichier à partir de l'en-tête `Content-Disposition`.
     *
     * @static
     * @private
     * @method #extractFilenameFromHeaders
     * @param {Object<string, string>} headers - En-têtes HTTP normalisés.
     * @returns {string|null} Nom de fichier extrait ou `null`.
     *
     * @example <caption>Exemple 1 : En-tête standard</caption>
     * const name = NNetwork.#extractFilenameFromHeaders({ 'content-disposition': 'attachment; filename="rapport.pdf"' });
     *
     * @example <caption>Exemple 2 : En-tête encodé UTF-8</caption>
     * const name = NNetwork.#extractFilenameFromHeaders({ 'content-disposition': "attachment; filename*=UTF-8''mon%20fichier.txt" });
     */
    static #extractFilenameFromHeaders(headers) {
        const disposition = headers['content-disposition'];
        if (!disposition) return null;

        // filename*=UTF-8''my%20file.pdf ou filename="file.pdf"
        const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
        if (utf8Match && utf8Match[1]) {
            try {
                return decodeURIComponent(utf8Match[1]);
            } catch {
                return utf8Match[1];
            }
        }

        const standardMatch = disposition.match(/filename="?([^";]+)"?/i);
        if (standardMatch && standardMatch[1]) {
            return standardMatch[1].trim();
        }

        return null;
    }

    /**
     * Déduit le nom de fichier à partir du chemin de l'URL.
     *
     * @static
     * @private
     * @method #extractFilenameFromUrl
     * @param {string} url - URL cible.
     * @returns {string|null} Nom de fichier extrait ou `null`.
     *
     * @example <caption>Exemple 1 : URL avec paramètres de requête</caption>
     * const name = NNetwork.#extractFilenameFromUrl('https://cdn.example.com/files/logo.png?v=2');
     *
     * @example <caption>Exemple 2 : URL invalide ou vide</caption>
     * const name = NNetwork.#extractFilenameFromUrl(''); // null
     */
    static #extractFilenameFromUrl(url) {
        if (!url || typeof url !== 'string') return null;
        try {
            const cleanPath = url.split('?')[0].split('#')[0];
            const segments = cleanPath.split('/');
            const last = segments.pop() || segments.pop();
            return last ? decodeURIComponent(last) : null;
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes Privées : Gestion des Clés & Déchiffrement Cryptographique
    // =========================================================================

    /**
     * S'assure que la clé publique du serveur et la paire client sont prêtes avant une requête chiffrée.
     * Si la clé publique du serveur n'est pas encore connue, déclenche automatiquement `requestAuthentication()`.
     *
     * @async
     * @static
     * @private
     * @method #ensureEncryptionReady
     * @param {string} authUrl - URL d'authentification cryptographique.
     * @param {string|CryptoKey} [serverPublicKeyParam] - Clé publique serveur optionnelle.
     * @param {Object} [options={}] - Options cryptographiques.
     * @returns {Promise<boolean>} `true` si la session cryptographique est prête.
     *
     * @example <caption>Exemple 1 : Préparer le chiffrement avec négociation automatique</caption>
     * const ready = await NNetwork.#ensureEncryptionReady('https://api.example.com/auth');
     *
     * @example <caption>Exemple 2 : Préparer avec une clé publique PEM explicite</caption>
     * const ready = await NNetwork.#ensureEncryptionReady('https://api.example.com/auth', serverPem);
     */
    static async #ensureEncryptionReady(authUrl, serverPublicKeyParam, options = {}) {
        if (serverPublicKeyParam) {
            await NNetwork.setServerPublicKey(serverPublicKeyParam);
        }

        await NNetwork.#ensureClientKeyPair(options);

        const hasKey = await NNetwork.#ensureServerPublicKey();
        if (!hasKey) {
            const authOk = await NNetwork.requestAuthentication(authUrl, options);
            if (!authOk) {
                NLog.error('NNetwork : échec de l\'authentification et de l\'échange de clés asymétriques avec le serveur.', {
                    code: 'CRYPTO_AUTH_FAILED',
                    authUrl
                });
                return false;
            }
        }
        return true;
    }

    /**
     * Charge ou génère la paire de clés client RSA via `NCrypto` (`generateKeyPair`,
     * `exportPublicKeyToPem`, `importPublicKeyFromPem`), avec persistance dans IndexedDB `'ntable'`.
     *
     * @async
     * @static
     * @private
     * @method #ensureClientKeyPair
     * @param {Object} [options={}] - Options de génération RSA.
     * @returns {Promise<{ publicKey: CryptoKey, privateKey: CryptoKey }|null>} Paire de clés RSA du client.
     *
     * @example <caption>Exemple 1 : Charger ou générer la paire client par défaut</caption>
     * const kp = await NNetwork.#ensureClientKeyPair();
     *
     * @example <caption>Exemple 2 : Générer avec des options personnalisées</caption>
     * const kp = await NNetwork.#ensureClientKeyPair({ modulusLength: 2048, hash: 'SHA-256' });
     */
    static async #ensureClientKeyPair(options = {}) {
        if (NNetwork.#clientKeyPair && NNetwork.#clientPrivateKey && NNetwork.#clientPublicKey) {
            return NNetwork.#clientKeyPair;
        }

        // 0. Si les clés CryptoKey ont déjà été assignées séparément en mémoire, assembler la paire
        if (NNetwork.#clientPublicKey && NNetwork.#clientPrivateKey) {
            NNetwork.#clientKeyPair = {
                publicKey: NNetwork.#clientPublicKey,
                privateKey: NNetwork.#clientPrivateKey
            };
            return NNetwork.#clientKeyPair;
        }

        // 1. Tenter de récupérer les clés persistées dans le store partagé IndexedDB
        const savedKp = await NNetwork.#idbGet('kp_client');

        if (savedKp && savedKp.publicKey && typeof savedKp.publicKey === 'object' && savedKp.privateKey && typeof savedKp.privateKey === 'object') {
            NNetwork.#clientPublicKey = savedKp.publicKey;
            NNetwork.#clientPrivateKey = savedKp.privateKey;
            NNetwork.#clientKeyPair = {
                publicKey: savedKp.publicKey,
                privateKey: savedKp.privateKey
            };
            return NNetwork.#clientKeyPair;
        }

        // 2. Générer une nouvelle paire de clés RSA via NCrypto.generateKeyPair
        return await NNetwork.generateClientKeyPair(options);
    }

    /**
     * Charge la clé publique du serveur (`CryptoKey`) depuis la mémoire ou le stockage persistant IndexedDB.
     *
     * @async
     * @static
     * @private
     * @method #ensureServerPublicKey
     * @returns {Promise<CryptoKey|null>} Clé publique du serveur ou `null`.
     *
     * @example <caption>Exemple 1 : Récupérer la clé serveur en mémoire ou depuis IndexedDB</caption>
     * const serverKey = await NNetwork.#ensureServerPublicKey();
     *
     * @example <caption>Exemple 2 : Vérifier si une clé serveur est disponible</caption>
     * if (await NNetwork.#ensureServerPublicKey()) { console.log('Clé chargée'); }
     */
    static async #ensureServerPublicKey() {
        if (NNetwork.#serverPublicKey) {
            return NNetwork.#serverPublicKey;
        }

        const savedServer = await NNetwork.#idbGet('server_public_key');

        if (savedServer && typeof savedServer === 'object') {
            const keyObj = savedServer.value || savedServer.key || savedServer;
            if (keyObj && typeof keyObj === 'object') {
                NNetwork.#serverPublicKey = keyObj;
                return NNetwork.#serverPublicKey;
            }
        }

        return null;
    }

    /**
     * Vérifie si une donnée de réponse correspond à une enveloppe chiffrée par `NCrypto`.
     *
     * @static
     * @private
     * @method #isEncryptedEnvelope
     * @param {any} data - Donnée ou chaîne JSON à inspecter.
     * @returns {boolean} `true` si la structure correspond à une enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : Vérifier un objet enveloppe</caption>
     * console.log(NNetwork.#isEncryptedEnvelope({ type: 'hybrid', data: '...' })); // true
     *
     * @example <caption>Exemple 2 : Vérifier une chaîne JSON</caption>
     * console.log(NNetwork.#isEncryptedEnvelope('{"type":"asymmetric","data":"abc"}')); // true
     */
    static #isEncryptedEnvelope(data) {
        if (!data) return false;
        let obj = data;
        if (typeof data === 'string') {
            const trimmed = data.trim();
            if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
                return false;
            }
            obj = NJson.parse(trimmed, null);
        }
        return Boolean(
            obj &&
            typeof obj === 'object' &&
            typeof obj.data === 'string' &&
            (obj.type === 'hybrid' ||
                obj.type === 'asymmetric')
        );
    }

    /**
     * Lit un enregistrement depuis le magasin partagé IndexedDB `'ntable'` (`{ id, data }`)
     * avec déchiffrement local automatique (`NIndexedDB` -> `NCrypto.decryptLocal`).
     *
     * @async
     * @static
     * @private
     * @method #idbGet
     * @param {string} key - Clé de l'enregistrement.
     * @returns {Promise<any>} Donnée déchiffrée ou `null`.
     *
     * @example <caption>Exemple 1 : Lire la paire de clés client</caption>
     * const kp = await NNetwork.#idbGet('kp_client');
     *
     * @example <caption>Exemple 2 : Lire la clé publique serveur</caption>
     * const serverKey = await NNetwork.#idbGet('server_public_key');
     */
    static async #idbGet(key) {
        try {
            if (NIDB.isAvailable) {
                const res = await NIDB.get(key, { encryptKey: true, encryptData: true });
                if (res && res.ok && res.data !== undefined && res.data !== null) {
                    return res.data;
                }
                // Rétrocompatibilité si l'entrée avait été enregistrée en clair auparavant
                const fallbackRes = await NIDB.get(key, { encryptKey: false, encryptData: false });
                if (fallbackRes && fallbackRes.ok && fallbackRes.data !== undefined && fallbackRes.data !== null) {
                    return fallbackRes.data;
                }
            }
        } catch (err) {
            NLog.warn(`NNetwork (idb) : échec de lecture pour "${key}".`, { error: err?.message || String(err) });
        }
        return null;
    }

    /**
     * Enregistre un enregistrement dans le magasin partagé IndexedDB `'ntable'` (`{ id, data }`)
     * avec chiffrement local automatique (`NIDB` -> `NCrypto.encryptLocal`).
     *
     * @async
     * @static
     * @private
     * @method #idbPut
     * @param {string} key - Clé de l'enregistrement.
     * @param {any} value - Valeur à persister.
     * @returns {Promise<boolean>} `true` si la sauvegarde a réussi.
     *
     * @example <caption>Exemple 1 : Sauvegarder la clé publique serveur</caption>
     * await NNetwork.#idbPut('server_public_key', serverKey);
     *
     * @example <caption>Exemple 2 : Sauvegarder la paire de clés client</caption>
     * await NNetwork.#idbPut('kp_client', keyPair);
     */
    static async #idbPut(key, value) {
        try {
            if (NIDB.isAvailable) {
                const res = await NIDB.put(key, value, { encryptKey: true, encryptData: true });
                return Boolean(res?.ok);
            }
        } catch (err) {
            NLog.warn(`NNetwork (idb) : échec d'enregistrement pour "${key}".`, { error: err?.message || String(err) });
        }
        return false;
    }

    /**
     * Supprime un enregistrement dans IndexedDB.
     *
     * @async
     * @static
     * @private
     * @method #idbDelete
     * @param {string} key - Clé de l'enregistrement à supprimer.
     * @returns {Promise<boolean>} `true` si la suppression a été exécutée.
     *
     * @example <caption>Exemple 1 : Supprimer la clé serveur</caption>
     * await NNetwork.#idbDelete('server_public_key');
     *
     * @example <caption>Exemple 2 : Supprimer la paire de clés client</caption>
     * await NNetwork.#idbDelete('kp_client');
     */
    static async #idbDelete(key) {
        try {
            if (NIDB.isAvailable) {
                await NIDB.delete(key, { encryptKey: true });
                await NIDB.delete(key, { encryptKey: false });
                return true;
            }
        } catch (err) {
            NLog.warn(`NNetwork (idb) : échec de suppression pour "${key}".`, { error: err?.message || String(err) });
        }
        return false;
    }

    /**
     * Déchiffre les données reçues d'une réponse chiffrée via `decryptPayload` (`NCrypto.decrypt`)
     * et parse le résultat JSON si applicable.
     *
     * @async
     * @static
     * @private
     * @method #decryptResponseData
     * @param {Object|string} data - Enveloppe chiffrée reçue du serveur.
     * @param {Object} [options={}] - Options cryptographiques.
     * @returns {Promise<any>} Donnée déchiffrée (objet parsé ou chaîne brute).
     *
     * @example <caption>Exemple 1 : Déchiffrer une réponse serveur</caption>
     * const clearData = await NNetwork.#decryptResponseData(response.data);
     *
     * @example <caption>Exemple 2 : Déchiffrer avec une clé privée explicite</caption>
     * const clearData = await NNetwork.#decryptResponseData(response.data, { clientPrivateKey });
     */
    static async #decryptResponseData(data, options = {}) {
        try {
            const decryptedString = await NNetwork.decryptPayload(data, options);
            if (decryptedString) {
                return NJson.parse(decryptedString, decryptedString);
            }
        } catch (err) {
            NLog.warn('NNetwork : avertissement lors du déchiffrement de la réponse.', { error: err?.message || String(err) });
        }

        return data;
    }

}

export default NNetwork;