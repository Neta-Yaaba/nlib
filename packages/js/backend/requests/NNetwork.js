/**
 * @file NNetwork.js
 * @module @nlib/js-backend/requests/NNetwork
 * @description Gestionnaire réseau HTTP/HTTPS pour les requêtes, le chiffrement et les transferts de fichiers.
 * @see NCrypto
 * @see NIDB
 * @see NEnv
 * @see NSys
 */

import { NLog } from '../log/NLog.js';
import { NStr } from '../utils/NStr.js';
import { NCrypto } from '../utils/NCrypto.js';
import { NIDB } from '../database/NIDB.js';
import { NJson } from '../utils/NJson.js';
import { NArray } from '../utils/NArray.js';
import { NEnv } from '../environment/NEnv.js';
import { NSys } from '../system/NSys.js';
import { NConfig } from '../config/NConfig.js';

/**
 * @class NNetwork
 * @classdesc Gestionnaire statique des requêtes HTTP, du chiffrement bout-en-bout et des transferts de fichiers.
 *
 * @example <caption>Exemple 1 : Requête HTTP simple via fetch ou XHR</caption>
 * NNetwork.driver = 'fetch';
 * const res = await NNetwork.get({ url: 'https://api.example.com/data', responseType: 'json', timeout: 10000 });
 * console.log(res.status, res.httpStatus, res.data);
 *
 * @example <caption>Exemple 2 : Requête avec chiffrement asymétrique de bout-en-bout</caption>
 * NNetwork.baseUrl = 'https://api.example.com';
 * const res = await NNetwork.post({ url: '/secure/save', body: { secret: 'Confidential' }, encrypt: true });
 * console.log('Réponse déchiffrée automatiquement :', res.data);
 *
 * @example <caption>Exemple 3 : Requête native OS pour contourner les restrictions CORS dans une application</caption>
 * const resNative = await NNetwork.post({ url: 'https://external-api.com/auth', body: { apiKey: 'secret' }, driver: 'native' });
 * console.log(resNative.status, resNative.data);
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
     * Paire de clés cryptographiques ECDH P-256 du client (`CryptoKey`).
     * @type {{ publicKey: CryptoKey, privateKey: CryptoKey }|null}
     * @private
     */
    static #clientKeyPair = null;

    /**
     * Clé publique ECDH P-256 du serveur pour le chiffrement des requêtes.
     * @type {CryptoKey|null}
     * @private
     */
    static #serverPublicKey = null;

    /**
     * Promesse en cours d'authentification cryptographique.
     * @type {Promise<Object|boolean>|null}
     * @private
     */
    static #authPromise = null;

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
        if (!NNetwork.#baseUrl) {
            NNetwork.baseUrl = NStr.trim(NConfig.getString('baseUrl', ''));
        }
        if (!NNetwork.#baseUrl && typeof location !== 'undefined') {
            const origin = NStr.isString(location.origin) ? NStr.trim(location.origin) : '';
            if (!NStr.isEmpty(origin) && !NStr.equals(origin, 'null') && (NStr.startsWith(origin, 'http://') || NStr.startsWith(origin, 'https://'))) {
                NNetwork.baseUrl = origin;
            }
        }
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
     * @param {Object} [params={}] - Paramètres de configuration globale.
     * @param {'auto'|'fetch'|'xhr'|'native'} [params.driver] - Pilote réseau par défaut.
     * @param {string|null} [params.baseUrl] - URL de base pour les requêtes relatives.
     * @param {number} [params.defaultTimeout] - Délai d'attente par défaut en millisecondes (alias : `timeout`).
     * @param {Object<string, string>|null} [params.defaultHeaders] - En-têtes HTTP par défaut (alias : `headers`).
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Configurer l'URL de base, le timeout et les en-têtes par défaut</caption>
     * NNetwork.configure({
     *     baseUrl: 'https://api.example.com/v1',
     *     timeout: 15000,
     *     headers: { 'X-App-Version': '2.0.0' }
     * });
     *
     * @example <caption>Exemple 2 : Configurer le pilote réseau</caption>
     * NNetwork.configure({
     *     driver: 'fetch'
     * });
     */
    static configure(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};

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
            NNetwork.#defaultHeaders = NNetwork.#isObject(rawHeaders) ? { ...rawHeaders } : null;
        }
    }

    // =========================================================================
    // Méthodes de Requêtes HTTP Générales
    // =========================================================================

    /**
     * Exécute une requête HTTP avec options complètes.
     *
     * @async
     * @static
     * @method request
     * @param {Object} [params={}] - Paramètres de la requête.
     * @param {string} params.url - URL cible.
     * @param {'GET'|'POST'|'PUT'|'PATCH'|'DELETE'|'HEAD'|'OPTIONS'} [params.method='GET'] - Méthode HTTP.
     * @param {Object<string, string>} [params.headers={}] - En-têtes HTTP.
     * @param {any} [params.body] - Corps de la requête.
     * @param {Object} [params.params] - Paramètres d'URL (Query strings).
     * @param {'auto'|'fetch'|'xhr'|'native'} [params.driver] - Moteur spécifique à cette requête.
     * @param {'json'|'text'|'blob'|'arrayBuffer'|'raw'} [params.responseType='json'] - Format de réponse attendu.
     * @param {number} [params.timeout] - Timeout en millisecondes pour cette requête.
     * @param {AbortSignal} [params.signal] - Signal d'annulation standard.
     * @param {boolean} [params.encrypt=false] - Chiffre le corps et déchiffre automatiquement la réponse.
     * @param {boolean} [params.encrypted=false] - Alias de `params.encrypt`.
     * @param {string|CryptoKey} [params.serverPublicKey] - Clé publique PEM du serveur pour cette requête.
     * @param {Function} [params.onUploadProgress] - Callback de progression d'upload `{ loaded, total, percent }`.
     * @param {Function} [params.onDownloadProgress] - Callback de progression de download `{ loaded, total, percent }`.
     * @returns {Promise<any>} Données brutes de la réponse ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Requête POST avec corps JSON</caption>
     * const data = await NNetwork.request({
     *     url: 'https://api.example.com/users',
     *     method: 'POST',
     *     body: { username: 'alice', role: 'admin' },
     *     responseType: 'json'
     * });
     * console.log(data);
     *
     * @example <caption>Exemple 2 : Requête chiffrée de bout-en-bout (encrypt: true)</caption>
     * const data = await NNetwork.request({
     *     url: 'https://api.example.com/api',
     *     method: 'POST',
     *     body: { action: 'SAVE_PROFILE', data: { pin: '1234' } },
     *     encrypt: true
     * });
     * console.log('Réponse déchiffrée :', data);
     *
     * @example <caption>Exemple 3 : Requête avec pilote natif OS pour contourner le CORS</caption>
     * const data = await NNetwork.request({
     *     url: 'https://api.external.com/profile',
     *     driver: 'native',
     *     responseType: 'json'
     * });
     */
    static async request(params = {}) {
        const res = await NNetwork.#requestRaw(params);
        if (!res || !res.status) {
            NLog.error('NNetwork.request : échec de la requête HTTP.', {
                url: NJson.getString(params, 'url', ''),
                method: NJson.getString(params, 'method', 'GET'),
                httpStatus: res?.httpStatus ?? 0,
                code: res?.code ?? 'ERR_NETWORK',
                error: res?.error ?? null
            });
            return null;
        }
        return res.data;
    }

    /**
     * Exécute une requête HTTP interne et retourne l'enveloppe réseau complète.
     *
     * @async
     * @static
     * @private
     * @method #requestRaw
     * @param {Object} [params={}] - Paramètres de la requête.
     * @returns {Promise<{ status: boolean, httpStatus: number, statusText: string, headers: Object<string, string>, data: any, code: string, error: string|null }>}
     */
    static async #requestRaw(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const queryParams = NJson.getObject(opts, 'params', null) || NJson.getObject(opts, 'query', null);
        const fullUrl = NNetwork.#buildUrl(url, queryParams);
        const method = NJson.getString(opts, 'method', 'GET').toUpperCase();
        const driverOption = NJson.getString(opts, 'driver', '');
        const onUploadProgress = NJson.getFunction(opts, 'onUploadProgress', null);
        const onDownloadProgress = NJson.getFunction(opts, 'onDownloadProgress', null);
        const chosenDriver = NNetwork.#resolveDriver(driverOption, { onUploadProgress });
        const timeout = NJson.getNumber(opts, 'timeout', NNetwork.#defaultTimeout);
        const responseType = NJson.getString(opts, 'responseType', 'json');

        const isEncrypted = NJson.has(opts, 'encrypt')
            ? NJson.getBoolean(opts, 'encrypt', false)
            : NJson.getBoolean(opts, 'encrypted', false);
        let requestBody = opts.body;
        const optHeaders = NJson.getObject(opts, 'headers', {});
        const requestHeaders = { ...(NNetwork.#defaultHeaders || {}), ...optHeaders };
        const signal = opts.signal;

        if (signal?.aborted) {
            NLog.warn('NNetwork.request: Requête annulée avant envoi par AbortSignal.', { url: fullUrl });
            return NNetwork.#buildResponse({
                status: false,
                httpStatus: 0,
                statusText: 'Aborted',
                code: 'REQUEST_ABORTED',
                error: 'Requête annulée avant envoi.'
            });
        }

        // 1. Chiffrement préalable du corps via NCrypto si options.encrypt / encrypted est actif
        if (isEncrypted) {
            const ready = await NNetwork.#ensureEncryptionReady(
                opts.serverPublicKey,
                opts
            );
            if (!ready) {
                return NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Authentication Failed',
                    code: 'CRYPTO_AUTH_FAILED',
                    error: 'Échec de l\'authentification cryptographique avec le serveur.'
                });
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
                    const encryptedEnvelope = await NNetwork.#encryptPayload(plainFields, opts);
                    if (encryptedEnvelope === null) {
                        return NNetwork.#buildResponse({
                            status: false,
                            httpStatus: 0,
                            statusText: 'Encryption Failed',
                            code: 'CRYPTO_ENCRYPT_FAILED',
                            error: 'Échec du chiffrement du corps de la requête.'
                        });
                    }
                    const fd = new FormData();
                    fd.append('ENCRYPTED', encryptedEnvelope);
                    for (const [k, blobVal] of binaryEntries) {
                        fd.append(k, blobVal);
                    }
                    requestBody = fd;
                    requestHeaders['X-Encrypted'] = '1';
                } else {
                    const encryptedBody = await NNetwork.#encryptPayload(requestBody, opts);
                    if (encryptedBody === null) {
                        return NNetwork.#buildResponse({
                            status: false,
                            httpStatus: 0,
                            statusText: 'Encryption Failed',
                            code: 'CRYPTO_ENCRYPT_FAILED',
                            error: 'Échec du chiffrement du corps de la requête.'
                        });
                    }
                    requestBody = encryptedBody;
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
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `headers`, `responseType`, `params`, `timeout`, etc.).
     * @returns {Promise<any>} Données brutes de la réponse ou `null`.
     *
     * @example <caption>Exemple 1 : Requête GET basique</caption>
     * const data = await NNetwork.get({ url: 'https://jsonplaceholder.typicode.com/todos/1' });
     * console.log(data?.title);
     *
     * @example <caption>Exemple 2 : Requête GET avec format de réponse texte</caption>
     * const text = await NNetwork.get({ url: '/status.txt', responseType: 'text' });
     * console.log('Statut :', text);
     */
    static async get(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        return NNetwork.request({ ...opts, method: 'GET' });
    }

    /**
     * Effectue une requête HTTP POST.
     *
     * @async
     * @static
     * @method post
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `body`, `headers`, etc.).
     * @returns {Promise<any>} Données brutes de la réponse ou `null`.
     *
     * @example <caption>Exemple 1 : Requête POST avec objet JSON</caption>
     * const data = await NNetwork.post({ url: '/api/auth/login', body: { email: 'user@test.com', pass: 'secret' } });
     *
     * @example <caption>Exemple 2 : Requête POST avec FormData</caption>
     * const fd = new FormData();
     * fd.append('message', 'Bonjour');
     * const data = await NNetwork.post({ url: '/api/messages', body: fd });
     */
    static async post(params = {}) {
        const opts = NNetwork.#isObject(params) ? { ...params } : {};
        if (opts.body !== undefined && opts.body !== null) {
            opts.body = NNetwork.#jsonToFormData(opts.body);
        }
        return NNetwork.request({ ...opts, method: 'POST' });
    }

    /**
     * Convertit un corps JSON (objet ou chaîne JSON) en `FormData`.
     *
     * @static
     * @private
     * @method #jsonToFormData
     * @param {*} body - Corps de requête initial.
     * @returns {*} `FormData` si `body` est un JSON, sinon la valeur d'origine.
     *
     * @example <caption>Exemple 1 : Conversion d'un objet JSON</caption>
     * const fd = NNetwork.#jsonToFormData({ nom: 'Alice', age: 30 });
     *
     * @example <caption>Exemple 2 : Conversion d'une chaîne JSON</caption>
     * const fd = NNetwork.#jsonToFormData('{"nom":"Alice"}');
     */
    static #jsonToFormData(body) {
        if (typeof FormData === 'undefined') return body;
        if (
            body instanceof FormData
            || (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams)
            || (typeof Blob !== 'undefined' && body instanceof Blob)
            || body instanceof ArrayBuffer
            || ArrayBuffer.isView(body)
        ) {
            return body;
        }

        let jsonObj = null;
        if (NStr.isString(body)) {
            if (!NJson.isValid(body)) return body;
            const parsed = NJson.parse(body, null);
            if (!NNetwork.#isObject(parsed)) return body;
            jsonObj = parsed;
        } else if (NNetwork.#isObject(body)) {
            jsonObj = body;
        } else {
            return body;
        }

        const fd = new FormData();
        for (const [key, val] of Object.entries(jsonObj)) {
            if (val === undefined) continue;
            if (typeof Blob !== 'undefined' && val instanceof Blob) {
                fd.append(key, val);
            } else if (NArray.isArray(val)) {
                if (val.some((item) => typeof Blob !== 'undefined' && item instanceof Blob)) {
                    for (const item of val) {
                        if (item === undefined) continue;
                        if (typeof Blob !== 'undefined' && item instanceof Blob) {
                            fd.append(key, item);
                        } else {
                            fd.append(key, item === null ? '' : (typeof item === 'object' ? NJson.stringify(item) : String(item)));
                        }
                    }
                } else {
                    fd.append(key, NJson.stringify(val));
                }
            } else if (val !== null && typeof val === 'object') {
                fd.append(key, NJson.stringify(val));
            } else {
                fd.append(key, val === null ? '' : String(val));
            }
        }
        return fd;
    }

    /**
     * Effectue une requête HTTP PUT.
     *
     * @async
     * @static
     * @method put
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `body`, `headers`, etc.).
     * @returns {Promise<any>} Données brutes de la réponse ou `null`.
     *
     * @example <caption>Exemple 1 : Mettre à jour une ressource complète</caption>
     * const data = await NNetwork.put({ url: '/api/products/42', body: { name: 'Nouveau Produit', price: 99 } });
     *
     * @example <caption>Exemple 2 : Requête PUT avec driver forcé</caption>
     * const data = await NNetwork.put({ url: '/api/config', body: { active: true }, driver: 'fetch' });
     */
    static async put(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        return NNetwork.request({ ...opts, method: 'PUT' });
    }

    /**
     * Effectue une requête HTTP PATCH.
     *
     * @async
     * @static
     * @method patch
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `body`, `headers`, etc.).
     * @returns {Promise<any>} Données brutes de la réponse ou `null`.
     *
     * @example <caption>Exemple 1 : Modifier un seul champ d'un utilisateur</caption>
     * const data = await NNetwork.patch({ url: '/api/users/12', body: { status: 'verified' } });
     *
     * @example <caption>Exemple 2 : Requête PATCH avec timeout</caption>
     * const data = await NNetwork.patch({ url: '/api/items/1', body: { qty: 5 }, timeout: 5000 });
     */
    static async patch(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        return NNetwork.request({ ...opts, method: 'PATCH' });
    }

    /**
     * Effectue une requête HTTP DELETE.
     *
     * @async
     * @static
     * @method delete
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `headers`, etc.).
     * @returns {Promise<any>} Données brutes de la réponse ou `null`.
     *
     * @example <caption>Exemple 1 : Supprimer une entité</caption>
     * const data = await NNetwork.delete({ url: '/api/users/99' });
     * console.log(data ? 'Supprimé' : 'Erreur');
     *
     * @example <caption>Exemple 2 : Requête DELETE avec headers personnalisés</caption>
     * const data = await NNetwork.delete({ url: '/api/cache', headers: { 'X-Purge-All': 'true' } });
     */
    static async delete(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        return NNetwork.request({ ...opts, method: 'DELETE' });
    }

    /**
     * Effectue une requête HTTP HEAD pour obtenir les en-têtes d'une ressource.
     *
     * @async
     * @static
     * @method head
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `headers`, etc.).
     * @returns {Promise<Object<string, string>|null>} En-têtes HTTP ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Vérifier l'existence d'une ressource</caption>
     * const headers = await NNetwork.head({ url: 'https://example.com/asset.png' });
     * console.log('Type :', headers?.['content-type']);
     *
     * @example <caption>Exemple 2 : Lire la date de dernière modification</caption>
     * const headers = await NNetwork.head({ url: '/api/feed' });
     * console.log('Modifié le :', headers?.['last-modified']);
     */
    static async head(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const res = await NNetwork.#requestRaw({ ...opts, method: 'HEAD', responseType: 'raw' });
        if (!res || !res.status) {
            NLog.error('NNetwork.head : échec de la requête HEAD.', {
                url: NJson.getString(opts, 'url', ''),
                httpStatus: res?.httpStatus ?? 0,
                code: res?.code ?? 'ERR_NETWORK',
                error: res?.error ?? null
            });
            return null;
        }
        return res.headers || {};
    }

    // =========================================================================
    // Méthodes d'Authentification & Gestion Cryptographique
    // =========================================================================

    /**
     * Effectue la négociation d'authentification asymétrique avec le serveur distant.
     *
     * @async
     * @static
     * @method requestAuthentication
     * @param {Object} [options={}] - Options optionnelles (`{ force: false }`).
     * @returns {Promise<Object|boolean>} Données de négociation déchiffrées ou `false` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Négocier l'authentification cryptographique avec le serveur</caption>
     * const auth = await NNetwork.requestAuthentication();
     * console.log('Authentifié avec succès :', Boolean(auth));
     *
     * @example <caption>Exemple 2 : Forcer une nouvelle négociation</caption>
     * const auth = await NNetwork.requestAuthentication({ force: true });
     * if (auth) { console.log('Clé serveur reçue :', auth.server_public_key); }
     */
    static async requestAuthentication(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        if (!NJson.getBoolean(opts, 'force', false) && NNetwork.#serverPublicKey) {
            return true;
        }

        if (NNetwork.#authPromise) {
            return await NNetwork.#authPromise;
        }

        NNetwork.#authPromise = (async () => {
            try {
                // 1. Initialiser la paire de clés client ECDH via NCrypto
                await NNetwork.#ensureClientKeyPair();

                const clientPublicKeyPem = NNetwork.#clientKeyPair?.publicKey
                    ? await NCrypto.exportPublicKeyToPem(NNetwork.#clientKeyPair.publicKey)
                    : '';
                const targetUrl = NNetwork.baseUrl ? `${NNetwork.baseUrl}/` : '/';

                // 2. Appel réseau en POST sur baseUrl avec type: 'NNETWORK_AUTHENTIFICATION'
                const result = await NNetwork.#requestRaw({
                    url: targetUrl,
                    method: 'POST',
                    body: NNetwork.#jsonToFormData({
                        type: 'NNETWORK_AUTHENTIFICATION',
                        client_public_key: clientPublicKeyPem
                    }),
                    responseType: 'text',
                    encrypt: false
                });

                if (result && result.data) {
                    const decryptedVal = result.data;
                    let val = decryptedVal;
                    if (typeof val === 'string' && val.trim()) {
                        val = NJson.parse(val, val);
                    }

                    const serverKeyPem = typeof val === 'object' && val !== null
                        ? (val.server_public_key || val.serverPublicKey || val.publicKey)
                        : (typeof val === 'string' && val.includes('BEGIN PUBLIC KEY') ? val : null);

                    if (serverKeyPem && typeof serverKeyPem === 'string') {
                        await NNetwork.#setServerPublicKey(serverKeyPem);
                        return val;
                    }
                }

                NLog.warn('NNetwork.requestAuthentication : échec lors du déchiffrement ou clé serveur absente.');
                return false;
            } catch (err) {
                NLog.error('NNetwork.requestAuthentication : erreur lors de l\'authentification.', { error: err?.message || String(err) });
                return false;
            } finally {
                NNetwork.#authPromise = null;
            }
        })();

        return await NNetwork.#authPromise;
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
        NNetwork.#authPromise = null;
        await NNetwork.#idbDelete('kp_client');
    }

    // =========================================================================
    // Métadonnées de Fichiers (Informations)
    // =========================================================================

    /**
     * Récupère les métadonnées détaillées d'un fichier distant via une requête HEAD.
     *
     * @async
     * @static
     * @method getFileInfo
     * @param {Object} [params={}] - Paramètres de la requête (`url`, `headers`, `timeout`, etc.).
     * @returns {Promise<{ url: string, name: string, size: number, type: string, acceptsRanges: boolean, lastModified: string|null, etag: string|null, headers: Object<string, string> }|null>}
     *
     * @example <caption>Exemple 1 : Obtenir les informations d'une archive distante</caption>
     * const info = await NNetwork.getFileInfo({ url: 'https://example.com/downloads/setup.exe' });
     * console.log(`Nom: ${info?.name}, Taille: ${info?.size} octets`);
     *
     * @example <caption>Exemple 2 : Déterminer si un fichier dépasse le seuil de 1 Mo</caption>
     * const info = await NNetwork.getFileInfo({ url: 'https://example.com/data.csv' });
     * const isLarge = (info?.size ?? 0) > NNetwork.CHUNK_SIZE;
     * console.log('Découpage par chunk requis :', isLarge);
     */
    static async getFileInfo(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const headRes = await NNetwork.#requestRaw({ ...opts, method: 'HEAD', responseType: 'raw' });
        if (!headRes || !headRes.status) {
            NLog.error('NNetwork.getFileInfo : échec de récupération des métadonnées.', {
                url,
                httpStatus: headRes?.httpStatus ?? 0,
                code: headRes?.code ?? 'ERR_NETWORK',
                error: headRes?.error ?? null
            });
            return null;
        }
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
     * @param {Object} [params={}] - Paramètres de configuration (`urls`, `concurrency`, etc.).
     * @returns {Promise<Array<{ url: string, name: string, size: number, type: string, acceptsRanges: boolean, lastModified: string|null, etag: string|null, headers: Object<string, string>, error?: string }>>}
     *
     * @example <caption>Exemple 1 : Consulter les métadonnées de plusieurs fichiers</caption>
     * const infos = await NNetwork.getFilesInfo({ urls: ['https://site.com/doc1.pdf', 'https://site.com/doc2.pdf'] });
     * infos.forEach(i => console.log(i.name, i.size));
     *
     * @example <caption>Exemple 2 : Avec limitation de concurrence à 2 requêtes simultanées</caption>
     * const infos = await NNetwork.getFilesInfo({ urls, concurrency: 2 });
     */
    static async getFilesInfo(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const urls = opts.urls;
        if (!NArray.isArray(urls)) {
            NLog.error('NNetwork.getFilesInfo : le paramètre params.urls doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                urls
            });
            return [];
        }

        const concurrency = Math.max(1, NJson.getNumber(opts, 'concurrency', 4));
        const results = new Array(urls.length);
        let currentIndex = 0;

        const worker = async () => {
            while (currentIndex < urls.length) {
                const index = currentIndex++;
                const fileUrl = urls[index];
                try {
                    results[index] = await NNetwork.getFileInfo({ ...opts, url: fileUrl });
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
     * Télécharge un fichier distant avec gestion automatique des tranches.
     *
     * @async
     * @static
     * @method downloadFile
     * @param {Object} [params={}] - Paramètres de téléchargement (`url`, `chunkSize`, `forceChunks`, `onProgress`, `signal`, `headers`, etc.).
     * @returns {Promise<Blob|null>} Contenu téléchargé ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Téléchargement simple avec suivi d'avancement</caption>
     * const blob = await NNetwork.downloadFile({
     *     url: 'https://example.com/app.zip',
     *     onProgress: ({ percent, loaded, total }) => {
     *         console.log(`Progression : ${percent.toFixed(2)}% (${loaded}/${total} octets)`);
     *     }
     * });
     * console.log('Téléchargé avec succès :', blob?.size);
     *
     * @example <caption>Exemple 2 : Téléchargement forcé par tranches de 512 Ko</caption>
     * const blob = await NNetwork.downloadFile({
     *     url: 'https://example.com/data.bin',
     *     chunkSize: 512 * 1024,
     *     forceChunks: true,
     *     onProgress: ({ chunkIndex, totalChunks }) => console.log(`Tranche ${chunkIndex + 1} sur ${totalChunks}`)
     * });
     */
    static async downloadFile(params = {}) {
        const res = await NNetwork.#downloadFileRaw(params);
        if (!res || !res.status) {
            NLog.error('NNetwork.downloadFile : échec du téléchargement.', {
                url: NJson.getString(params, 'url', ''),
                httpStatus: res?.httpStatus ?? 0,
                code: res?.code ?? 'ERR_DOWNLOAD',
                error: res?.error ?? null
            });
            return null;
        }
        return res.blob ?? null;
    }

    /**
     * Exécute le téléchargement interne d'un fichier avec ses métadonnées.
     *
     * @async
     * @static
     * @private
     * @method #downloadFileRaw
     * @param {Object} [params={}] - Paramètres de téléchargement.
     * @returns {Promise<Object>} Résultat interne complet du téléchargement.
     */
    static async #downloadFileRaw(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const rawChunkSize = NJson.getNumber(opts, 'chunkSize', 0);
        const chunkSize = rawChunkSize > 0 ? rawChunkSize : NNetwork.DEFAULT_CHUNK_SIZE;

        const forceChunks = NJson.getBoolean(opts, 'forceChunks', false);
        const onProgress = NJson.getFunction(opts, 'onProgress', null);
        const signal = opts.signal || null;

        // 1. Récupérer les informations de la ressource distante
        let info = await NNetwork.getFileInfo(opts);
        if (!info) {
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
     * @param {Object} [params={}] - Paramètres de téléchargement (`urls`, `concurrency`, `onFileProgress`, `onTotalProgress`, `signal`, etc.).
     * @returns {Promise<Array<{ url: string, blob: Blob|null, name: string, size: number, type: string, error?: string }>>}
     *
     * @example <caption>Exemple 1 : Télécharger deux fichiers séquentiellement</caption>
     * const files = await NNetwork.downloadFiles({
     *     urls: ['https://site.com/f1.pdf', 'https://site.com/f2.pdf'],
     *     concurrency: 1,
     *     onFileProgress: ({ fileIndex, percent }) => console.log(`Fichier ${fileIndex + 1} : ${percent}%`)
     * });
     *
     * @example <caption>Exemple 2 : Téléchargement avec progression totale</caption>
     * const files = await NNetwork.downloadFiles({
     *     urls,
     *     onTotalProgress: ({ loadedFiles, totalFiles, overallPercent }) => {
     *         console.log(`Global : ${loadedFiles}/${totalFiles} (${overallPercent}%)`);
     *     }
     * });
     */
    static async downloadFiles(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const urls = opts.urls;
        if (!NArray.isArray(urls)) {
            NLog.error('NNetwork.downloadFiles : params.urls doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                urls
            });
            return [];
        }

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
                    const downloadRes = await NNetwork.#downloadFileRaw({
                        ...opts,
                        url: fileUrl,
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
     * Téléverse un fichier vers une URL de destination avec découpage automatique par tranches.
     *
     * @async
     * @static
     * @method uploadFile
     * @param {Object} [params={}] - Paramètres de téléversement (`url`, `file`, `chunkMode`, `fieldName`, `fileName`, `chunkSize`, `forceChunks`, `uploadId`, `extraData`, `headers`, `onProgress`, `signal`).
     * @returns {Promise<any>} Données brutes retournées par le serveur ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Téléversement d'un fichier en mode FormData (par défaut)</caption>
     * const fileInput = document.querySelector('input[type="file"]');
     * const file = fileInput.files[0];
     * const data = await NNetwork.uploadFile({
     *     url: 'https://api.example.com/upload',
     *     file,
     *     onProgress: ({ percent, chunkIndex, totalChunks }) => {
     *         console.log(`Upload : ${percent}% (tranche ${chunkIndex + 1}/${totalChunks})`);
     *     }
     * });
     *
     * @example <caption>Exemple 2 : Téléversement en mode binaire brut avec headers Content-Range</caption>
     * const data = await NNetwork.uploadFile({
     *     url: '/api/upload-stream',
     *     file,
     *     chunkMode: 'binary',
     *     headers: { 'Authorization': 'Bearer my_token' }
     * });
     */
    static async uploadFile(params = {}) {
        const res = await NNetwork.#uploadFileRaw(params);
        if (!res || !res.status) {
            NLog.error('NNetwork.uploadFile : échec du téléversement.', {
                url: NJson.getString(params, 'url', ''),
                httpStatus: res?.httpStatus ?? 0,
                code: res?.code ?? 'UPLOAD_FAILED',
                error: res?.error ?? null
            });
            return null;
        }
        return res.data ?? null;
    }

    /**
     * Exécute le téléversement interne d'un fichier avec ses métadonnées.
     *
     * @async
     * @static
     * @private
     * @method #uploadFileRaw
     * @param {Object} [params={}] - Paramètres de téléversement.
     * @returns {Promise<Object>} Résultat interne complet de l'upload.
     */
    static async #uploadFileRaw(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const { file, fileUrl: entryFileUrl, fileName: entryFileName } = NNetwork.#normalizeUploadFile(opts.file);
        if (!file || typeof file.size !== 'number') {
            NLog.error('NNetwork.uploadFile : le paramètre params.file doit être un Blob, un File ou un objet { url, file } valide.', {
                code: 'INVALID_FILE',
                file: opts.file
            });
            return {
                status: false,
                httpStatus: 0,
                statusText: 'Invalid File',
                headers: {},
                data: null,
                code: 'INVALID_FILE',
                error: 'Le paramètre file doit être un Blob, un File ou un objet { url, file } valide.'
            };
        }

        const fileSize = file.size;
        const rawChunkSize = NJson.getNumber(opts, 'chunkSize', 0);
        const chunkSize = rawChunkSize > 0 ? rawChunkSize : NNetwork.DEFAULT_CHUNK_SIZE;

        const mustChunk = fileSize > chunkSize || NJson.getBoolean(opts, 'forceChunks', false);
        const fileName = NJson.getString(opts, 'fileName', '') || entryFileName || 'uploaded_file.bin';
        const fileUrl = NJson.getString(opts, 'fileUrl', '') || entryFileUrl;
        const uploadId = NJson.getString(opts, 'uploadId', '') || NStr.uid('upl_');
        const chunkMode = NJson.getString(opts, 'chunkMode', 'formData') === 'binary' ? 'binary' : 'formData';
        const onProgress = NJson.getFunction(opts, 'onProgress', null);

        // Cas A : Upload par chunks de 1 Mo max
        if (mustChunk) {
            return NNetwork.#uploadByChunks(url, file, {
                ...opts,
                fileName,
                fileUrl,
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
            fileUrl,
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
     * @param {Object} [params={}] - Paramètres d'upload (`url`, `files`, `concurrency`, `onFileProgress`, `onTotalProgress`, `signal`, etc.).
     * @returns {Promise<Array<any>>} Liste des réponses brutes par fichier (`null` pour les éléments en échec).
     *
     * @example <caption>Exemple 1 : Téléversement de plusieurs images par formulaire</caption>
     * const files = Array.from(input.files);
     * const results = await NNetwork.uploadFiles({
     *     url: '/api/gallery',
     *     files,
     *     onFileProgress: ({ fileIndex, percent, currentFile }) => {
     *         console.log(`[${fileIndex + 1}/${files.length}] ${currentFile.name} : ${percent}%`);
     *     }
     * });
     *
     * @example <caption>Exemple 2 : Téléversement avec barre de progression globale</caption>
     * const results = await NNetwork.uploadFiles({
     *     url: '/api/uploads',
     *     files,
     *     concurrency: 2,
     *     onTotalProgress: ({ uploadedFiles, totalFiles, overallPercent }) => {
     *         console.log(`Avancement général : ${uploadedFiles}/${totalFiles} (${overallPercent}%)`);
     *     }
     * });
     */
    static async uploadFiles(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const files = opts.files;
        if (!NArray.isArray(files)) {
            NLog.error('NNetwork.uploadFiles : le paramètre params.files doit être un tableau.', {
                code: 'INVALID_PARAMETER',
                files
            });
            return [];
        }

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
                    const uploadRes = await NNetwork.#uploadFileRaw({
                        ...opts,
                        url,
                        file: currentFile,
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

                    if (!uploadRes || !uploadRes.status) {
                        NLog.error('NNetwork.uploadFiles : échec d\'envoi d\'un fichier.', {
                            url,
                            index,
                            httpStatus: uploadRes?.httpStatus ?? 0,
                            code: uploadRes?.code ?? 'UPLOAD_FAILED',
                            error: uploadRes?.error ?? null
                        });
                        results[index] = null;
                    } else {
                        results[index] = uploadRes.data ?? null;
                    }
                } catch (err) {
                    NLog.error('NNetwork.uploadFiles : erreur inattendue lors de l\'upload.', {
                        url,
                        index,
                        error: err?.message || String(err)
                    });
                    results[index] = null;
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

    /**
     * Valide les données, téléverse les fichiers en zone temporaire puis envoie la requête finale de sauvegarde avec les noms temporaires.
     *
     * @async
     * @static
     * @method postWithFiles
     * @param {Object} [params={}] - Paramètres de la requête en trois étapes (`url`, `validateUrl`, `uploadUrl`, `body`, `files`, `extraData`, `filesMetaKey`, `includeFilesMeta`, `buildUploadData`, etc.).
     * @returns {Promise<any>} Données brutes retournées (ou `{ data, files }` avec fichiers), ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Valider les données, téléverser puis enregistrer</caption>
     * const res = await NNetwork.postWithFiles({
     *     validateUrl: '/api/dossiers/validate',
     *     uploadUrl: '/api/dossiers/upload',
     *     url: '/api/dossiers/save',
     *     body: { titre: 'Mon dossier', montant: 150000 },
     *     files: Array.from(fileInput.files)
     * });
     *
     * @example <caption>Exemple 2 : Personnaliser les données de liaison vers l'upload</caption>
     * const res = await NNetwork.postWithFiles({
     *     url: '/api/users',
     *     uploadUrl: '/api/users/files',
     *     body: { nom: 'Alice' },
     *     files: [avatarFile],
     *     buildUploadData: (dataRes) => ({ userId: dataRes?.id })
     * });
     */
    static async postWithFiles(params = {}) {
        const opts = NNetwork.#isObject(params) ? params : {};
        const url = NJson.getString(opts, 'url', '');
        const validateUrl = NJson.getString(opts, 'validateUrl', '') || url;
        const uploadUrl = NJson.getString(opts, 'uploadUrl', '') || url;
        const filesList = NArray.isArray(opts.files)
            ? opts.files.filter(Boolean)
            : (opts.files ? [opts.files] : []);

        const requestOpts = NJson.omit(opts, [
            'validateUrl',
            'uploadUrl',
            'files',
            'extraData',
            'filesMetaKey',
            'includeFilesMeta',
            'buildUploadData',
            'onFileProgress',
            'onTotalProgress',
            'chunkSize',
            'forceChunks',
            'chunkMode',
            'fieldName',
            'concurrency'
        ]);

        if (filesList.length === 0) {
            const directBody = NNetwork.#isObject(opts.body) ? NJson.omit(opts.body, []) : {};
            const directResponse = await NNetwork.#requestRaw({
                ...requestOpts,
                url,
                method: 'POST',
                body: NNetwork.#jsonToFormData(directBody)
            });
            if (!directResponse || !directResponse.status) {
                NLog.error('NNetwork.postWithFiles : échec de la requête.', {
                    url,
                    httpStatus: directResponse?.httpStatus ?? 0,
                    code: directResponse?.code ?? 'ERR_NETWORK',
                    error: directResponse?.error ?? null
                });
                return null;
            }
            return directResponse.data ?? null;
        }

        // Étape 1 : Validation des données et métadonnées de fichiers
        const step1Body = NNetwork.#isObject(opts.body) ? NJson.omit(opts.body, []) : {};
        const includeFilesMeta = NJson.getBoolean(opts, 'includeFilesMeta', true);
        const filesMetaKey = NJson.getString(opts, 'filesMetaKey', 'filesMeta') || 'filesMeta';

        if (includeFilesMeta && !NJson.has(step1Body, filesMetaKey)) {
            NJson.set(
                step1Body,
                filesMetaKey,
                filesList.map((entry, index) => {
                    const { file, fileUrl, fileName } = NNetwork.#normalizeUploadFile(entry);
                    return {
                        name: fileName || `file_${index}`,
                        size: typeof file?.size === 'number' ? file.size : 0,
                        type: typeof file?.type === 'string' ? file.type : '',
                        ...(fileUrl ? { url: fileUrl } : {})
                    };
                })
            );
        }
        if (!NJson.has(step1Body, 'isValidation')) {
            NJson.set(step1Body, 'isValidation', true);
        }

        const validationResponse = await NNetwork.#requestRaw({
            ...requestOpts,
            url: validateUrl,
            method: 'POST',
            body: NNetwork.#jsonToFormData(step1Body)
        });
        if (!validationResponse || !validationResponse.status) {
            NLog.error('NNetwork.postWithFiles : échec de la validation des données.', {
                url: validateUrl,
                httpStatus: validationResponse?.httpStatus ?? 0,
                code: validationResponse?.code ?? 'ERR_NETWORK',
                error: validationResponse?.error ?? null
            });
            return null;
        }

        // Étape 2 : Envoi des fichiers vers le stockage temporaire
        const extraData = NJson.omit(NJson.getObject(opts, 'extraData', {}), []);
        if (NNetwork.#isObject(validationResponse.data)) {
            if (NJson.has(validationResponse.data, 'uploadToken') && !NJson.has(extraData, 'uploadToken')) {
                NJson.set(extraData, 'uploadToken', NJson.get(validationResponse.data, 'uploadToken', null));
            }
            if (NJson.has(validationResponse.data, 'id') && !NJson.has(extraData, 'id')) {
                NJson.set(extraData, 'id', NJson.get(validationResponse.data, 'id', null));
            }
        }
        const buildUploadData = NJson.getFunction(opts, 'buildUploadData', null);
        if (buildUploadData) {
            const customData = buildUploadData(validationResponse.data);
            if (NNetwork.#isObject(customData)) {
                Object.assign(extraData, customData);
            }
        }

        const uploadOpts = NJson.omit(opts, ['url', 'validateUrl', 'uploadUrl', 'body', 'filesMetaKey', 'includeFilesMeta', 'buildUploadData']);
        const uploadResults = await NNetwork.uploadFiles({
            ...uploadOpts,
            url: uploadUrl,
            files: filesList,
            extraData
        });

        const hasFailure = uploadResults.length !== filesList.length || uploadResults.some((item) => item === null);
        if (hasFailure) {
            NLog.error('NNetwork.postWithFiles : échec lors de l\'envoi d\'un ou plusieurs fichiers.', {
                url: uploadUrl,
                totalFiles: filesList.length
            });
            return null;
        }

        // Étape 3 : Envoi de la requête complète avec `files: { [urlOuNomOriginal]: tmpName }`
        const uploadedFilesMap = {};
        filesList.forEach((entry, index) => {
            const { fileUrl, fileName } = NNetwork.#normalizeUploadFile(entry);
            const key = fileUrl || fileName || `file_${index}`;
            const uploadRes = uploadResults[index];
            let tmpName = '';
            if (typeof uploadRes === 'string') {
                tmpName = uploadRes;
            } else if (NNetwork.#isObject(uploadRes)) {
                tmpName = NJson.getString(uploadRes, 'tmpName', '')
                    || NJson.getString(uploadRes, 'name', '')
                    || NJson.getString(uploadRes, 'fileName', '')
                    || NJson.getString(uploadRes, ['data', 'tmpName'], '')
                    || NJson.getString(uploadRes, ['data', 'name'], '')
                    || NJson.getString(uploadRes, 'path', '');
            }
            uploadedFilesMap[key] = tmpName || fileName || `file_${index}`;
        });

        const step3Body = NNetwork.#isObject(opts.body) ? NJson.omit(opts.body, []) : {};
        NJson.set(step3Body, 'files', uploadedFilesMap);

        const finalResponse = await NNetwork.#requestRaw({
            ...requestOpts,
            url,
            method: 'POST',
            body: NNetwork.#jsonToFormData(step3Body)
        });
        if (!finalResponse || !finalResponse.status) {
            NLog.error('NNetwork.postWithFiles : échec de la sauvegarde finale.', {
                url,
                httpStatus: finalResponse?.httpStatus ?? 0,
                code: finalResponse?.code ?? 'ERR_NETWORK',
                error: finalResponse?.error ?? null
            });
            return null;
        }

        return {
            data: finalResponse.data ?? null,
            files: uploadResults
        };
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
     * Exécute une requête réseau via le pont applicatif natif de l'OS.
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
            return NNetwork.#buildResponse({
                status: false,
                httpStatus: 0,
                statusText: 'Aborted',
                code: 'REQUEST_ABORTED',
                error: 'Requête annulée avant envoi.'
            });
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

            if (!nativeRes || !nativeRes.status) {
                const errCode = nativeRes?.code || 'NATIVE_REQUEST_FAILED';
                const errMsg = nativeRes?.error || `Échec de la requête native vers "${url}".`;
                NLog.error(`NNetwork (native) : ${errMsg}`, {
                    code: errCode,
                    url,
                    method,
                    nativeRes
                });
                return NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Native Error',
                    code: errCode,
                    error: errMsg
                });
            }

            const payload = NNetwork.#isObject(nativeRes.data) ? nativeRes.data : {};
            const hasHttpWrapper = NJson.has(payload, 'status') || NJson.has(payload, 'ok') || NJson.has(payload, 'headers');
            const httpStatus = typeof payload.httpStatus === 'number'
                ? payload.httpStatus
                : (typeof payload.status === 'number' ? payload.status : (payload.ok === false ? 500 : 200));
            const statusText = NJson.getString(payload, 'statusText', httpStatus >= 200 && httpStatus < 300 ? 'OK' : 'Error');
            const status = NJson.has(payload, 'ok')
                ? NJson.getBoolean(payload, 'ok', false)
                : (typeof payload.status === 'boolean' ? payload.status : (httpStatus >= 200 && httpStatus < 300));
            const resHeaders = NNetwork.#isObject(payload.headers) ? payload.headers : {};

            let data = hasHttpWrapper
                ? (payload.data !== undefined ? payload.data : null)
                : (nativeRes.data !== undefined ? nativeRes.data : null);
            if (responseType !== 'raw' && method !== 'HEAD') {
                if (responseType === 'json' && typeof data === 'string' && data.trim()) {
                    data = NJson.parse(data, data);
                }
            } else {
                data = null;
            }

            return NNetwork.#buildResponse({
                status,
                httpStatus,
                statusText,
                headers: resHeaders,
                data,
                code: status ? 'OK' : `HTTP_${httpStatus || 'ERROR'}`,
                error: status ? null : (NJson.getString(payload, 'error', '') || statusText)
            });
        } catch (err) {
            NLog.error(`NNetwork (native) : échec de la requête vers "${url}".`, {
                code: 'REQUEST_FAILED',
                url,
                method,
                error: err?.message || String(err)
            });
            return NNetwork.#buildResponse({
                status: false,
                httpStatus: 0,
                statusText: 'Request Failed',
                code: 'REQUEST_FAILED',
                error: err?.message || String(err)
            });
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
            const httpStatus = response.status;
            const statusText = response.statusText;
            const status = response.ok;

            if (responseType === 'raw' || method === 'HEAD') {
                return NNetwork.#buildResponse({
                    status,
                    httpStatus,
                    statusText,
                    headers: parsedHeaders,
                    data: null,
                    code: status ? 'OK' : `HTTP_${httpStatus || 'ERROR'}`,
                    error: status ? null : (statusText || `Erreur HTTP ${httpStatus}`)
                });
            }

            // Suivi de progression du téléchargement si demandé et body en stream
            let data = null;
            if (typeof onDownloadProgress === 'function' && response.body && typeof ReadableStream !== 'undefined') {
                data = await NNetwork.#readFetchStreamWithProgress(response, parsedHeaders, responseType, onDownloadProgress);
            } else {
                data = await NNetwork.#parseFetchResponseData(response, responseType);
            }

            return NNetwork.#buildResponse({
                status,
                httpStatus,
                statusText,
                headers: parsedHeaders,
                data,
                code: status ? 'OK' : `HTTP_${httpStatus || 'ERROR'}`,
                error: status ? null : (statusText || `Erreur HTTP ${httpStatus}`)
            });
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
            return NNetwork.#buildResponse({
                status: false,
                httpStatus: isTimeout ? 408 : 0,
                statusText: isAborted ? 'Aborted' : 'Fetch Error',
                code,
                error: err?.message || String(err)
            });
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
        return new Promise((resolve) => {
            const { method, headers, body, responseType, timeout, signal, onUploadProgress, onDownloadProgress } = options;

            if (signal?.aborted) {
                NLog.warn('NNetwork (xhr) : requête annulée avant envoi.', { url, method });
                return resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Aborted',
                    code: 'REQUEST_ABORTED',
                    error: 'Requête annulée avant envoi.'
                }));
            }

            const xhr = new XMLHttpRequest();
            try {
                xhr.open(method, url, true);
            } catch (err) {
                NLog.error(`NNetwork (xhr) : impossible d'ouvrir "${url}".`, { url, method, error: err?.message || String(err) });
                return resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Request Failed',
                    code: 'XHR_REQUEST_FAILED',
                    error: err?.message || String(err)
                }));
            }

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
                onAbort = () => xhr.abort();
                signal.addEventListener('abort', onAbort, { once: true });
            }

            xhr.onload = () => {
                cleanup();
                const headersObj = NNetwork.#parseXhrHeaders(xhr.getAllResponseHeaders());
                const httpStatus = xhr.status;
                const statusText = xhr.statusText;
                const status = httpStatus >= 200 && httpStatus < 300;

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

                resolve(NNetwork.#buildResponse({
                    status,
                    httpStatus,
                    statusText,
                    headers: headersObj,
                    data,
                    code: status ? 'OK' : `HTTP_${httpStatus || 'ERROR'}`,
                    error: status ? null : (statusText || `Erreur HTTP ${httpStatus}`)
                }));
            };

            xhr.onerror = () => {
                cleanup();
                NLog.error(`NNetwork (xhr) : échec réseau sur "${url}".`, { url, method });
                resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Network Error',
                    code: 'XHR_NETWORK_ERROR',
                    error: `NNetwork (xhr) : échec réseau sur "${url}".`
                }));
            };

            xhr.ontimeout = () => {
                cleanup();
                NLog.error(`NNetwork (xhr) : timeout de ${timeout}ms dépassé pour "${url}".`, { url, timeout });
                resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 408,
                    statusText: 'Request Timeout',
                    code: 'XHR_TIMEOUT',
                    error: `NNetwork (xhr) : timeout de ${timeout}ms dépassé pour "${url}".`
                }));
            };

            xhr.onabort = () => {
                cleanup();
                NLog.warn(`NNetwork (xhr) : requête annulée pour "${url}".`, { url });
                resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Aborted',
                    code: 'XHR_ABORTED',
                    error: `NNetwork (xhr) : requête annulée pour "${url}".`
                }));
            };

            try {
                xhr.send(formattedBody);
            } catch (err) {
                cleanup();
                NLog.error(`NNetwork (xhr) : échec d'envoi vers "${url}".`, { url, method, error: err?.message || String(err) });
                resolve(NNetwork.#buildResponse({
                    status: false,
                    httpStatus: 0,
                    statusText: 'Request Failed',
                    code: 'XHR_REQUEST_FAILED',
                    error: err?.message || String(err)
                }));
            }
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
     * @returns {Promise<{ status: boolean, httpStatus: number, blob: Blob|null, arrayBuffer: ArrayBuffer|null, name: string, size: number, type: string, isChunked: boolean, chunksCount: number, code: string, error: string|null }>}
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
                    status: false,
                    httpStatus: 0,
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

            const chunkRes = await NNetwork.#requestRaw({
                ...NNetwork.#extractRequestOptions(options),
                url,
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

            if (!chunkRes.status) {
                NLog.error('NNetwork.#downloadByChunks : échec du téléchargement d\'un chunk.', {
                    url,
                    chunkIndex: i,
                    status: chunkRes.httpStatus,
                    error: chunkRes.error
                });
                return {
                    status: false,
                    httpStatus: chunkRes.httpStatus,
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
            const chunkActualSize = blobPart && typeof blobPart.size === 'number' ? blobPart.size : currentChunkExpected;
            totalLoaded += chunkActualSize;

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
            status: true,
            httpStatus: 200,
            blob: finalBlob,
            arrayBuffer,
            name: info.name,
            size: finalBlob.size,
            type: info.type,
            isChunked: true,
            chunksCount: totalChunks,
            code: 'OK',
            error: null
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
     * @returns {Promise<{ status: boolean, httpStatus: number, blob: Blob|null, arrayBuffer: ArrayBuffer|null, name: string, size: number, type: string, isChunked: boolean, chunksCount: number, code: string, error: string|null }>}
     *
     * @example <caption>Exemple 1 : Téléchargement direct simple</caption>
     * const res = await NNetwork.#downloadMonobloc(url, info, {}, null, null);
     *
     * @example <caption>Exemple 2 : Téléchargement direct avec progression</caption>
     * const res = await NNetwork.#downloadMonobloc(url, info, {}, (p) => console.log(p.loaded), controller.signal);
     */
    static async #downloadMonobloc(url, info, options, onProgress, signal) {
        const res = await NNetwork.#requestRaw({
            ...NNetwork.#extractRequestOptions(options),
            url,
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

        if (!res.status) {
            NLog.error('NNetwork.#downloadMonobloc : échec du téléchargement.', {
                url,
                status: res.httpStatus,
                error: res.error
            });
            return {
                status: false,
                httpStatus: res.httpStatus,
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
            status: true,
            httpStatus: res.httpStatus,
            blob,
            arrayBuffer,
            name: info.name,
            size: blob.size,
            type: info.type,
            isChunked: false,
            chunksCount: 1,
            code: 'OK',
            error: null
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
     * @returns {Promise<{ status: boolean, httpStatus: number, data: any, uploadId: string, isChunked: boolean, totalChunks: number, code: string, error: string|null }>}
     *
     * @example <caption>Exemple 1 : Upload par tranches en mode FormData</caption>
     * const res = await NNetwork.#uploadByChunks('/upload', file, { fileName: 'doc.pdf', uploadId: 'u1', chunkSize: 1048576, chunkMode: 'formData' });
     *
     * @example <caption>Exemple 2 : Upload par tranches en mode binaire</caption>
     * const res = await NNetwork.#uploadByChunks('/upload', file, { fileName: 'doc.pdf', uploadId: 'u2', chunkSize: 1048576, chunkMode: 'binary' });
     */
    static async #uploadByChunks(url, file, options) {
        const { fileName, fileUrl = '', uploadId, chunkSize, chunkMode, onProgress, signal, fieldName = 'file', extraData = {} } = options;
        const totalSize = file.size;
        const totalChunks = Math.ceil(totalSize / chunkSize);

        let totalUploadedBytes = 0;
        let lastServerResponse = null;

        for (let i = 0; i < totalChunks; i++) {
            if (signal?.aborted) {
                NLog.warn('NNetwork.#uploadByChunks : téléversement par chunks interrompu par AbortSignal.', { url });
                return {
                    status: false,
                    httpStatus: 0,
                    data: null,
                    uploadId,
                    fileUrl: fileUrl || null,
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
                if (fileUrl) {
                    formData.append('fileUrl', fileUrl);
                }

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
                if (fileUrl) {
                    chunkHeaders['X-File-Url'] = encodeURIComponent(fileUrl);
                }

                for (const [k, v] of Object.entries(extraData)) {
                    chunkHeaders[`X-Meta-${k}`] = encodeURIComponent(typeof v === 'object' ? NJson.stringify(v) : String(v));
                }

                requestBody = chunkSlice;
            }

            const res = await NNetwork.#requestRaw({
                ...NNetwork.#extractRequestOptions(options),
                url,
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

            if (!res.status) {
                NLog.error('NNetwork.#uploadByChunks : échec du téléversement d\'un chunk.', {
                    url,
                    chunkIndex: i,
                    status: res.httpStatus,
                    error: res.error
                });
                return {
                    status: false,
                    httpStatus: res.httpStatus,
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
            status: lastServerResponse?.status ?? true,
            httpStatus: lastServerResponse?.httpStatus ?? 200,
            data: lastServerResponse?.data ?? null,
            uploadId,
            fileUrl: fileUrl || null,
            isChunked: true,
            totalChunks,
            code: lastServerResponse?.code ?? 'OK',
            error: lastServerResponse?.error ?? null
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
     * @returns {Promise<{ status: boolean, httpStatus: number, data: any, uploadId: string, isChunked: boolean, totalChunks: number, code: string, error: string|null }>}
     *
     * @example <caption>Exemple 1 : Upload monobloc en mode FormData</caption>
     * const res = await NNetwork.#uploadMonobloc('/upload', file, { fileName: 'img.png', uploadId: 'u1', chunkMode: 'formData' });
     *
     * @example <caption>Exemple 2 : Upload monobloc en mode binaire avec métadonnées</caption>
     * const res = await NNetwork.#uploadMonobloc('/upload', file, { fileName: 'img.png', uploadId: 'u2', chunkMode: 'binary', extraData: { folder: 'avatars' } });
     */
    static async #uploadMonobloc(url, file, options) {
        const { fileName, fileUrl = '', uploadId, onProgress, signal, fieldName = 'file', extraData = {}, chunkMode = 'formData' } = options;
        const totalSize = file.size;

        let requestBody = null;
        let headers = { ...(options.headers || {}) };

        if (chunkMode === 'formData') {
            const formData = new FormData();
            formData.append(fieldName, file, fileName);
            formData.append('uploadId', uploadId);
            formData.append('fileName', fileName);
            formData.append('fileSize', String(totalSize));
            if (fileUrl) {
                formData.append('fileUrl', fileUrl);
            }

            for (const [k, v] of Object.entries(extraData)) {
                formData.append(k, typeof v === 'object' ? NJson.stringify(v) : String(v));
            }
            requestBody = formData;
        } else {
            headers['Content-Type'] = file.type || 'application/octet-stream';
            headers['X-Upload-Id'] = uploadId;
            headers['X-File-Name'] = encodeURIComponent(fileName);
            headers['X-File-Size'] = String(totalSize);
            if (fileUrl) {
                headers['X-File-Url'] = encodeURIComponent(fileUrl);
            }

            for (const [k, v] of Object.entries(extraData)) {
                headers[`X-Meta-${k}`] = encodeURIComponent(typeof v === 'object' ? NJson.stringify(v) : String(v));
            }
            requestBody = file;
        }

        const res = await NNetwork.#requestRaw({
            ...NNetwork.#extractRequestOptions(options),
            url,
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
            status: res.status,
            httpStatus: res.httpStatus,
            data: res.data,
            uploadId,
            fileUrl: fileUrl || null,
            isChunked: false,
            totalChunks: 1,
            code: res.code,
            error: res.error
        };
    }

    // =========================================================================
    // Méthodes Utilitaires Privées
    // =========================================================================

    /**
     * Normalise une entrée fichier brute (`File`/`Blob` ou `{ url, file, name }`).
     *
     * @static
     * @private
     * @method #normalizeUploadFile
     * @param {Blob|File|{ url?: string, file?: Blob|File, name?: string }} rawFile - Entrée fichier à normaliser.
     * @returns {{ file: Blob|File|null, fileUrl: string, fileName: string }} Descripteur normalisé.
     *
     * @example <caption>Exemple 1 : Normaliser un objet File natif</caption>
     * const info = NNetwork.#normalizeUploadFile(file);
     *
     * @example <caption>Exemple 2 : Normaliser un descripteur { url, file }</caption>
     * const info = NNetwork.#normalizeUploadFile({ url: 'blob:http://localhost/1', file });
     */
    static #normalizeUploadFile(rawFile) {
        if (!rawFile || typeof rawFile !== 'object') {
            return { file: null, fileUrl: '', fileName: '' };
        }
        if (typeof rawFile.size === 'number' && typeof rawFile.slice === 'function') {
            return {
                file: rawFile,
                fileUrl: '',
                fileName: typeof rawFile.name === 'string' ? rawFile.name : ''
            };
        }
        if (NNetwork.#isObject(rawFile) && rawFile.file && typeof rawFile.file.size === 'number' && typeof rawFile.file.slice === 'function') {
            return {
                file: rawFile.file,
                fileUrl: NJson.getString(rawFile, 'url', ''),
                fileName: NJson.getString(rawFile, 'name', '') || (typeof rawFile.file.name === 'string' ? rawFile.file.name : '')
            };
        }
        return { file: null, fileUrl: '', fileName: '' };
    }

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
        if (NNetwork.baseUrl && !finalUrl.startsWith('http://') && !finalUrl.startsWith('https://') && !finalUrl.startsWith('//')) {
            finalUrl = `${NNetwork.baseUrl}/${finalUrl.replace(/^\/+/, '')}`;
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
     * Vérifie si le corps est un objet binaire ou natif transmis directement.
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
     * S'assure que la clé publique du serveur est prête avant une requête chiffrée.
     *
     * @async
     * @static
     * @private
     * @method #ensureEncryptionReady
     * @param {string|CryptoKey} [serverPublicKeyParam] - Clé publique serveur optionnelle.
     * @param {Object} [options={}] - Options cryptographiques.
     * @returns {Promise<boolean>} `true` si la session cryptographique est prête.
     *
     * @example <caption>Exemple 1 : Préparer le chiffrement avec négociation automatique</caption>
     * const ready = await NNetwork.#ensureEncryptionReady();
     *
     * @example <caption>Exemple 2 : Préparer avec une clé publique PEM explicite</caption>
     * const ready = await NNetwork.#ensureEncryptionReady(serverPem);
     */
    static async #ensureEncryptionReady(serverPublicKeyParam, options = {}) {
        if (serverPublicKeyParam) {
            await NNetwork.#setServerPublicKey(serverPublicKeyParam);
        }

        const hasKey = Boolean(NNetwork.#serverPublicKey);
        if (!hasKey) {
            const authOk = await NNetwork.requestAuthentication(options);
            if (!authOk) {
                NLog.error('NNetwork : échec de l\'authentification et de l\'échange de clés asymétriques avec le serveur.', {
                    code: 'CRYPTO_AUTH_FAILED'
                });
                return false;
            }
        }
        return true;
    }

    /**
     * Charge ou génère la paire de clés client ECDH P-256.
     *
     * @async
     * @static
     * @private
     * @method #ensureClientKeyPair
     * @returns {Promise<{ publicKey: CryptoKey, privateKey: CryptoKey }|null>} Paire de clés ECDH du client.
     *
     * @example <caption>Exemple 1 : Charger ou générer la paire client par défaut</caption>
     * const kp = await NNetwork.#ensureClientKeyPair();
     *
     * @example <caption>Exemple 2 : Vérifier le chargement</caption>
     * if (await NNetwork.#ensureClientKeyPair()) { console.log('Clés prêtes'); }
     */
    static async #ensureClientKeyPair() {
        if (NNetwork.#clientKeyPair?.publicKey && NNetwork.#clientKeyPair?.privateKey) {
            return NNetwork.#clientKeyPair;
        }

        // 1. Tenter de récupérer les clés persistées dans le store partagé IndexedDB
        const savedKp = await NNetwork.#idbGet('kp_client');

        if (savedKp && savedKp.publicKey && typeof savedKp.publicKey === 'object' && savedKp.privateKey && typeof savedKp.privateKey === 'object') {
            NNetwork.#clientKeyPair = {
                publicKey: savedKp.publicKey,
                privateKey: savedKp.privateKey
            };
            return NNetwork.#clientKeyPair;
        }

        // 2. Générer une nouvelle paire de clés ECDH via NCrypto.generateKeyPair
        const newKp = await NCrypto.generateKeyPair();
        if (!newKp || !newKp.publicKey || !newKp.privateKey) {
            return null;
        }

        NNetwork.#clientKeyPair = {
            publicKey: newKp.publicKey,
            privateKey: newKp.privateKey
        };

        await NNetwork.#idbPut('kp_client', NNetwork.#clientKeyPair);

        return NNetwork.#clientKeyPair;
    }

    /**
     * Vérifie si une donnée de réponse correspond à une enveloppe chiffrée par `NCrypto`.
     *
     * @static
     * @private
     * @method #isEncryptedEnvelope
     * @param {any} data - Donnée ou chaîne JSON à inspecter.
     * @returns {boolean} `true` si la donnée correspond à une enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : Vérifier une enveloppe NC2</caption>
     * // Retourne true pour une enveloppe NC2 produite par NCrypto.encrypt().
     *
     * @example <caption>Exemple 2 : Vérifier une chaîne JSON</caption>
     * console.log(NNetwork.#isEncryptedEnvelope('{"type":"hybrid","data":"abc"}')); // true
     */
    static #isEncryptedEnvelope(data) {
        if (!data) return false;
        let obj = data;
        if (typeof data === 'string') {
            const trimmed = data.trim();
            if (
                trimmed.startsWith('AgE') &&
                trimmed.length >= 127 &&
                trimmed.length % 4 !== 1 &&
                /^[A-Za-z0-9_-]+$/.test(trimmed)
            ) {
                return true;
            }
            if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
                obj = NJson.parse(trimmed, null);
            } else {
                return false;
            }
        }
        return Boolean(
            obj &&
            typeof obj === 'object' &&
            typeof obj.data === 'string' &&
            obj.type === 'hybrid'
        );
    }

    /**
     * Lit un enregistrement depuis le stockage persistant local.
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
     * @example <caption>Exemple 2 : Vérifier la présence de la paire de clés</caption>
     * const hasKp = Boolean(await NNetwork.#idbGet('kp_client'));
     */
    static async #idbGet(key) {
        try {
            if (NIDB.isAvailable) {
                const res = await NIDB.get(key);
                return res ?? null;
            }
        } catch (err) {
            NLog.warn(`NNetwork (idb) : échec de lecture pour "${key}".`, { error: err?.message || String(err) });
        }
        return null;
    }

    /**
     * Enregistre une donnée dans le stockage persistant local.
     *
     * @async
     * @static
     * @private
     * @method #idbPut
     * @param {string} key - Clé de l'enregistrement.
     * @param {any} value - Valeur à persister.
     * @returns {Promise<boolean>} `true` si la sauvegarde a réussi.
     *
     * @example <caption>Exemple 1 : Sauvegarder une entrée de clés</caption>
     * await NNetwork.#idbPut('kp_client', keyPair);
     *
     * @example <caption>Exemple 2 : Sauvegarder la paire de clés client</caption>
     * await NNetwork.#idbPut('kp_client', keyPair);
     */
    static async #idbPut(key, value) {
        try {
            if (NIDB.isAvailable) {
                const savedKey = await NIDB.put(key, value);
                return savedKey !== null && savedKey !== undefined;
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
     * @example <caption>Exemple 1 : Supprimer une entrée de clés</caption>
     * await NNetwork.#idbDelete('kp_client');
     *
     * @example <caption>Exemple 2 : Supprimer la paire de clés client</caption>
     * await NNetwork.#idbDelete('kp_client');
     */
    static async #idbDelete(key) {
        try {
            if (NIDB.isAvailable) {
                return Boolean(await NIDB.delete(key));
            }
        } catch (err) {
            NLog.warn(`NNetwork (idb) : échec de suppression pour "${key}".`, { error: err?.message || String(err) });
        }
        return false;
    }

    /**
     * Construit une réponse réseau standardisée.
     *
     * @static
     * @private
     * @method #buildResponse
     * @param {Object} [fields={}] - Champs de la réponse.
     * @returns {{ status: boolean, httpStatus: number, statusText: string, headers: Object<string, string>, data: any, code: string, error: string|null }} Réponse normalisée.
     *
     * @example <caption>Exemple 1 : Réponse de succès</caption>
     * const res = NNetwork.#buildResponse({ status: true, httpStatus: 200, data: { id: 1 } });
     *
     * @example <caption>Exemple 2 : Réponse d'erreur</caption>
     * const err = NNetwork.#buildResponse({ status: false, code: 'REQUEST_ABORTED', error: 'Annulée' });
     */
    static #buildResponse({
        status = false,
        httpStatus = 0,
        statusText = status ? 'OK' : 'Error',
        headers = {},
        data = null,
        code = status ? 'OK' : 'REQUEST_FAILED',
        error = null
    } = {}) {
        return {
            status: Boolean(status),
            httpStatus: typeof httpStatus === 'number' ? httpStatus : 0,
            statusText: typeof statusText === 'string' ? statusText : '',
            headers: NNetwork.#isObject(headers) ? headers : {},
            data: data !== undefined ? data : null,
            code: typeof code === 'string' && code ? code : (status ? 'OK' : 'REQUEST_FAILED'),
            error: error !== undefined && error !== null ? String(error) : null
        };
    }

    /**
     * Extrait uniquement les options HTTP transportables vers `NNetwork.request()`.
     *
     * @static
     * @private
     * @method #extractRequestOptions
     * @param {Object} [options={}] - Options source.
     * @returns {Object} Options HTTP filtrées.
     *
     * @example <caption>Exemple 1 : Filtrer des options d'upload</caption>
     * const reqOpts = NNetwork.#extractRequestOptions({ timeout: 5000, file: blob });
     *
     * @example <caption>Exemple 2 : Entrée vide</caption>
     * const empty = NNetwork.#extractRequestOptions(null); // {}
     */
    static #extractRequestOptions(options = {}) {
        const src = NNetwork.#isObject(options) ? options : {};
        const allowed = {};
        const keys = ['driver', 'timeout', 'headers', 'params', 'query', 'encrypt', 'encrypted', 'serverPublicKey'];
        for (const k of keys) {
            if (src[k] !== undefined) {
                allowed[k] = src[k];
            }
        }
        return allowed;
    }

    /**
     * Vérifie si une valeur est un objet JSON simple.
     *
     * @static
     * @private
     * @method #isObject
     * @param {any} value - Valeur à inspecter.
     * @returns {boolean} `true` si la valeur est un objet JSON.
     *
     * @example <caption>Exemple 1 : Objet valide</caption>
     * console.log(NNetwork.#isObject({ a: 1 })); // true
     *
     * @example <caption>Exemple 2 : Tableau</caption>
     * console.log(NNetwork.#isObject([1, 2])); // false
     */
    static #isObject(value) {
        return NJson.isNJson(value) && !NArray.isArray(value);
    }

    /**
     * Assigne la clé publique du serveur en mémoire.
     *
     * @async
     * @static
     * @private
     * @method #setServerPublicKey
     * @param {string|CryptoKey} publicKey - Clé publique PEM ou `CryptoKey` du serveur.
     * @returns {Promise<boolean>} `true` si la clé a été configurée avec succès.
     *
     * @example <caption>Exemple 1 : Assigner une clé publique PEM</caption>
     * await NNetwork.#setServerPublicKey('-----BEGIN PUBLIC KEY-----\n...');
     *
     * @example <caption>Exemple 2 : Assigner un objet CryptoKey</caption>
     * await NNetwork.#setServerPublicKey(serverCryptoKey);
     */
    static async #setServerPublicKey(publicKey) {
        if (!publicKey) return false;
        if (typeof publicKey === 'string') {
            NNetwork.#serverPublicKey = await NCrypto.importPublicKeyFromPem(publicKey.trim());
            return Boolean(NNetwork.#serverPublicKey);
        }
        if (typeof publicKey === 'object') {
            NNetwork.#serverPublicKey = publicKey;
            return true;
        }
        return false;
    }

    /**
     * Chiffre un payload à destination du serveur.
     *
     * @async
     * @static
     * @private
     * @method #encryptPayload
     * @param {any} data - Données à chiffrer pour le serveur.
     * @param {Object} [options={}] - Options cryptographiques.
     * @returns {Promise<string|null>} Enveloppe chiffrée.
     *
     * @example <caption>Exemple 1 : Chiffrer un objet</caption>
     * const envelope = await NNetwork.#encryptPayload({ action: 'SAVE' });
     *
     * @example <caption>Exemple 2 : Chiffrer une chaîne</caption>
     * const envelope = await NNetwork.#encryptPayload('Message');
     */
    static async #encryptPayload(data, options = {}) {
        const opts = NNetwork.#isObject(options) ? options : {};
        let serverKey = opts.serverPublicKey || null;
        if (typeof serverKey === 'string') {
            serverKey = await NCrypto.importPublicKeyFromPem(serverKey);
        }
        if (!serverKey) {
            serverKey = NNetwork.#serverPublicKey;
        }

        const plainText = typeof data === 'string' ? data : NJson.stringify(data);
        return await NCrypto.encrypt(plainText, serverKey);
    }

    /**
     * Déchiffre une enveloppe reçue du serveur.
     *
     * @async
     * @static
     * @private
     * @method #decryptPayload
     * @param {Object|string} encryptedPayload - Enveloppe chiffrée reçue du serveur.
     * @param {Object} [options={}] - Options cryptographiques.
     * @returns {Promise<string|null>} Texte déchiffré ou `null`.
     *
     * @example <caption>Exemple 1 : Déchiffrer une réponse serveur</caption>
     * const clearText = await NNetwork.#decryptPayload(response.data);
     *
     * @example <caption>Exemple 2 : Déchiffrer avec clé explicite</caption>
     * const clearText = await NNetwork.#decryptPayload(response.data, { clientPrivateKey });
     */
    static async #decryptPayload(encryptedPayload, options = {}) {
        if (!encryptedPayload) return '';

        const opts = NNetwork.#isObject(options) ? options : {};
        const parsedEnvelope = typeof encryptedPayload === 'string'
            ? NJson.parse(encryptedPayload, null)
            : encryptedPayload;
        const payload = (
            NNetwork.#isObject(parsedEnvelope) &&
            parsedEnvelope.type === 'hybrid' &&
            NStr.isString(parsedEnvelope.data)
        )
            ? parsedEnvelope.data
            : encryptedPayload;
        const payloadStr = typeof payload === 'string' ? payload : NJson.stringify(payload);
        if (!payloadStr) {
            return '';
        }

        if (!opts.clientPrivateKey && !NNetwork.#clientKeyPair?.privateKey) {
            await NNetwork.#ensureClientKeyPair();
        }

        const privateKey = opts.clientPrivateKey || NNetwork.#clientKeyPair?.privateKey || null;
        return await NCrypto.decrypt(payloadStr, privateKey);
    }

    /**
     * Déchiffre les données reçues d'une réponse chiffrée.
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
            const decryptedString = await NNetwork.#decryptPayload(data, options);
            if (decryptedString !== null) {
                if (NNetwork.#isEncryptedEnvelope(decryptedString)) {
                    NLog.warn('NNetwork : impossible de déchiffrer la réponse reçue.');
                    return data;
                }
                return NJson.parse(decryptedString, decryptedString);
            }
        } catch (err) {
            NLog.warn('NNetwork : avertissement lors du déchiffrement de la réponse.', { error: err?.message || String(err) });
        }

        return data;
    }

}

export default NNetwork;