/**
 * @file NCache.js
 * @module @nlib/js-backend/cache/NCache
 * @description Gestionnaire de cache.
 * @see NLog
 * @see NUrl
 */

import { NLog } from '../log/NLog.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NJson } from '../utils/NJson.js';
import { NUrl } from '../utils/NUrl.js';

/**
 * @class NCache
 * @classdesc Gestionnaire de cache.
 *
 * @example <caption>Exemple 1 : Configurer le cache et enregistrer une réponse</caption>
 * NCache.configure({ cacheName: 'app-v1', hostDir: '/myapp' });
 * await NCache.put('/myapp/data.json', new Response('{"ok":true}'));
 *
 * @example <caption>Exemple 2 : Récupérer une réponse mise en cache</caption>
 * const res = await NCache.match('/myapp/data.json');
 * if (res) {
 *     console.log(await res.json());
 * }
 *
 * @example <caption>Exemple 3 : Vérifier et nettoyer le cache</caption>
 * const exists = await NCache.has('/myapp/data.json');
 * await NCache.delete('/myapp/data.json');
 * await NCache.deleteOldCaches();
 */
export class NCache {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Nom du coffre CacheStorage actif.
     * @type {string}
     * @private
     */
    static #cacheName = 'nlib-cache-v1';

    /**
     * Répertoire hôte associé au cache.
     * @type {string}
     * @private
     */
    static #hostDir = '';

    // =========================================================================
    // Configuration & Métadonnées
    // =========================================================================

    /**
     * Configure les paramètres globaux du gestionnaire de cache.
     *
     * @static
     * @method configure
     * @param {Object} [options={}] - Options de configuration.
     * @param {string} [options.cacheName] - Nom du cache CacheStorage.
     * @param {string} [options.hostDir] - Répertoire hôte associé.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Configurer le nom du cache et le répertoire hôte</caption>
     * NCache.configure({ cacheName: 'mon-app-v1', hostDir: '/mon-app' });
     *
     * @example <caption>Exemple 2 : Mettre à jour le nom du cache</caption>
     * NCache.configure({ cacheName: 'mon-app-v2' });
     */
    static configure(options = {}) {
        const opts = NJson.isNJson(options) && !NArray.isArray(options) ? options : {};
        if (NJson.has(opts, 'cacheName')) {
            const name = NStr.trim(NJson.getString(opts, 'cacheName', ''));
            if (!NStr.isEmpty(name)) {
                NCache.#cacheName = name;
            }
        }
        if (NJson.has(opts, 'hostDir')) {
            NCache.#hostDir = NStr.trim(NJson.getString(opts, 'hostDir', ''));
        }
    }

    /**
     * Indique si l'API CacheStorage du navigateur est disponible.
     *
     * @static
     * @method hasCacheApi
     * @returns {boolean} Indique la disponibilité de CacheStorage.
     *
     * @example <caption>Exemple 1 : Vérifier le support de CacheStorage</caption>
     * console.log(NCache.hasCacheApi());
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NCache.hasCacheApi()); // 'boolean'
     */
    static hasCacheApi() {
        return (
            typeof globalThis !== 'undefined' &&
            globalThis.caches !== null &&
            typeof globalThis.caches === 'object' &&
            typeof globalThis.caches.open === 'function'
        );
    }

    /**
     * Retourne le nom du cache configuré.
     *
     * @static
     * @method getCacheName
     * @returns {string} Nom du cache.
     *
     * @example <caption>Exemple 1 : Lire le nom du cache par défaut</caption>
     * console.log(NCache.getCacheName());
     *
     * @example <caption>Exemple 2 : Lire le nom après configuration</caption>
     * NCache.configure({ cacheName: 'site-v2' });
     * console.log(NCache.getCacheName()); // 'site-v2'
     */
    static getCacheName() {
        if(!NCache.#cacheName){
            NCache.#cacheName = NStr.slugify(NConfig.getString('name','nlib-cache'),'_')+'_v'+NConfig.getInt('version',1);
        }
        return NCache.#cacheName;
    }

    /**
     * Retourne le répertoire hôte configuré.
     *
     * @static
     * @method getHostDir
     * @returns {string} Répertoire hôte.
     *
     * @example <caption>Exemple 1 : Lire le répertoire hôte</caption>
     * console.log(NCache.getHostDir());
     *
     * @example <caption>Exemple 2 : Lire le répertoire après configuration</caption>
     * NCache.configure({ hostDir: '/portal' });
     * console.log(NCache.getHostDir()); // '/portal'
     */
    static getHostDir() {
        if(!NCache.#hostDir){
            NCache.#hostDir = NStr.trim(NConfig.getString('baseUrl',''));
        }
        if (!NStr.isEmpty(NCache.#hostDir)) {
            return NCache.#hostDir;
        }
        if (typeof globalThis !== 'undefined' && globalThis.location && NStr.isString(globalThis.location.origin)) {
            return globalThis.location.origin;
        }
        return '';
    }

    // =========================================================================
    // Opérations CacheStorage
    // =========================================================================

    /**
     * Ouvre le coffre CacheStorage actif.
     *
     * @async
     * @static
     * @method openCache
     * @returns {Promise<Cache|null>} Instance Cache ouverte.
     *
     * @example <caption>Exemple 1 : Ouvrir le cache</caption>
     * const nativeCache = await NCache.openCache();
     *
     * @example <caption>Exemple 2 : Vérifier l'ouverture du cache</caption>
     * const nativeCache = await NCache.openCache();
     * console.log(nativeCache !== null);
     */
    static async openCache() {
        if (!NCache.hasCacheApi() || NStr.isEmpty(NCache.getCacheName())) {
            return null;
        }
        try {
            return await globalThis.caches.open(NCache.getCacheName());
        } catch (err) {
            NLog.error('NCache.openCache : Erreur lors de l\'ouverture du cache.', {
                code: 'ERR_CACHE_OPEN',
                cacheName: NCache.getCacheName(),
                error: NJson.getString(err, 'message', String(err))
            });
            return null;
        }
    }

    /**
     * Enregistre une réponse réseau associée à une URL dans le cache.
     *
     * @async
     * @static
     * @method put
     * @param {string|Request} url - URL ou requête associée à la réponse.
     * @param {Response} response - Réponse HTTP à mettre en cache.
     * @returns {Promise<boolean>} Indique si l'enregistrement a réussi.
     *
     * @example <caption>Exemple 1 : Mettre en cache une réponse JSON</caption>
     * const res = new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
     * await NCache.put('/api/status.json', res);
     *
     * @example <caption>Exemple 2 : Mettre en cache une réponse texte</caption>
     * await NCache.put('https://nlib.dev/app.js', new Response('console.log(1);'));
     */
    static async put(url, response) {
        if (!NCache.#isValidResource(url) || !response) {
            return false;
        }
        if (typeof Response !== 'undefined' && !(response instanceof Response)) {
            return false;
        }
        if (typeof Request !== 'undefined' && url instanceof Request && !NStr.equals(url.method, 'GET', { caseSensitive: false })) {
            return false;
        }

        const cache = await NCache.openCache();
        if (!cache) {
            return false;
        }

        try {
            const target = NStr.isString(url) ? NStr.trim(url) : url;
            const entry = typeof response.clone === 'function' ? response.clone() : response;
            await cache.put(target, entry);
            return true;
        } catch (err) {
            NLog.error('NCache.put : Erreur lors de l\'enregistrement en cache.', {
                code: 'ERR_CACHE_PUT',
                cacheName: NCache.getCacheName(),
                error: NJson.getString(err, 'message', String(err))
            });
            return false;
        }
    }

    /**
     * Récupère une réponse réseau mise en cache.
     *
     * @async
     * @static
     * @method match
     * @param {string|Request} url - URL ou requête recherchée.
     * @param {CacheQueryOptions} [options={}] - Options de recherche CacheStorage.
     * @returns {Promise<Response|null>} Réponse mise en cache.
     *
     * @example <caption>Exemple 1 : Lire une réponse depuis le cache</caption>
     * const res = await NCache.match('/api/status.json');
     *
     * @example <caption>Exemple 2 : Ignorer les paramètres de requête lors de la recherche</caption>
     * const res = await NCache.match('/api/status.json?v=1', { ignoreSearch: true });
     */
    static async match(url, options = {}) {
        if (!NCache.#isValidResource(url)) {
            return null;
        }
        const cache = await NCache.openCache();
        if (!cache) {
            return null;
        }

        try {
            const target = NStr.isString(url) ? NStr.trim(url) : url;
            const opts = NJson.isNJson(options) && !NArray.isArray(options) ? options : {};
            const response = await cache.match(target, opts);
            return response || null;
        } catch (err) {
            NLog.error('NCache.match : Erreur lors de la lecture en cache.', {
                code: 'ERR_CACHE_MATCH',
                cacheName: NCache.getCacheName(),
                error: NJson.getString(err, 'message', String(err))
            });
            return null;
        }
    }

    /**
     * Vérifie la présence d'une ressource dans le cache.
     *
     * @async
     * @static
     * @method has
     * @param {string|Request} url - URL ou requête de la ressource.
     * @returns {Promise<boolean>} Indique si la ressource est présente en cache.
     *
     * @example <caption>Exemple 1 : Vérifier une ressource en cache</caption>
     * console.log(await NCache.has('/myapp/style.css'));
     *
     * @example <caption>Exemple 2 : Vérifier une URL absente</caption>
     * console.log(await NCache.has('/inexistant.js')); // false
     */
    static async has(url) {
        const response = await NCache.match(url);
        return response !== null;
    }

    /**
     * Supprime une ressource du cache.
     *
     * @async
     * @static
     * @method delete
     * @param {string|Request} url - URL ou requête à supprimer.
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer une ressource du cache</caption>
     * await NCache.delete('/myapp/style.css');
     *
     * @example <caption>Exemple 2 : Vérifier le retour de suppression</caption>
     * const deleted = await NCache.delete('https://nlib.dev/app.js');
     */
    static async delete(url) {
        if (!NCache.#isValidResource(url)) {
            return false;
        }
        const cache = await NCache.openCache();
        if (!cache) {
            return false;
        }
        try {
            const target = NStr.isString(url) ? NStr.trim(url) : url;
            return Boolean(await cache.delete(target));
        } catch {
            return false;
        }
    }

    /**
     * Retourne la liste des URLs stockées dans le cache actif.
     *
     * @async
     * @static
     * @method keys
     * @returns {Promise<Array<string>>} Liste des URLs présentes en cache.
     *
     * @example <caption>Exemple 1 : Lister les ressources en cache</caption>
     * const urls = await NCache.keys();
     * console.log(urls);
     *
     * @example <caption>Exemple 2 : Compter les entrées du cache</caption>
     * const count = (await NCache.keys()).length;
     */
    static async keys() {
        const cache = await NCache.openCache();
        if (!cache) {
            return [];
        }
        try {
            const requests = await cache.keys();
            if (!NArray.isArray(requests)) {
                return [];
            }
            return requests
                .map((req) => (NStr.isString(req) ? req : (req && NStr.isString(req.url) ? req.url : '')))
                .filter((url) => !NStr.isEmpty(url));
        } catch {
            return [];
        }
    }

    /**
     * Supprime les anciens caches différents du cache courant.
     *
     * @async
     * @static
     * @method deleteOldCaches
     * @returns {Promise<number>} Nombre de caches supprimés.
     *
     * @example <caption>Exemple 1 : Nettoyer les anciennes versions du cache</caption>
     * const removed = await NCache.deleteOldCaches();
     * console.log(removed);
     *
     * @example <caption>Exemple 2 : Exécuter lors d'un changement de version</caption>
     * NCache.configure({ cacheName: 'app-v3' });
     * await NCache.deleteOldCaches();
     */
    static async deleteOldCaches() {
        if (!NCache.hasCacheApi() || NStr.isEmpty(NCache.getCacheName())) {
            return 0;
        }
        try {
            const keys = await globalThis.caches.keys();
            const toDelete = keys.filter((k) => k !== NCache.getCacheName());
            const results = await Promise.all(toDelete.map((k) => globalThis.caches.delete(k)));
            return NArray.count(results, Boolean);
        } catch {
            return 0;
        }
    }

    /**
     * Supprime le cache CacheStorage courant.
     *
     * @async
     * @static
     * @method deleteCache
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer le cache courant</caption>
     * const deleted = await NCache.deleteCache();
     *
     * @example <caption>Exemple 2 : Réinitialiser le cache</caption>
     * await NCache.deleteCache();
     */
    static async deleteCache() {
        if (!NCache.hasCacheApi() || NStr.isEmpty(NCache.getCacheName())) {
            return false;
        }
        try {
            return await globalThis.caches.delete(NCache.getCacheName());
        } catch {
            return false;
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Vérifie la validité d'une URL ou d'une instance Request via NUrl.
     *
     * @static
     * @private
     * @method #isValidResource
     * @param {string|Request} url - Ressource à valider.
     * @returns {boolean} Indique si la ressource possède une URL valide.
     *
     * @example <caption>Exemple 1 : Valider une URL relative</caption>
     * console.log(NCache.#isValidResource('/myapp/app.js')); // true
     *
     * @example <caption>Exemple 2 : Valider une URL absolue</caption>
     * console.log(NCache.#isValidResource('https://nlib.dev/app.js')); // true
     */
    static #isValidResource(url) {
        if (typeof Request !== 'undefined' && url instanceof Request) {
            return NUrl.isValid(url.url, { allowRelative: true });
        }
        return NUrl.isValid(url, { allowRelative: true });
    }

}

export default NCache;
