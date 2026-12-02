/**
 * @file NCache.js
 * @module @nlib/js-backend/cache/NCache
 * @description Gestionnaire statique de cache multiplateforme à sélection automatique de moteur unique (`native`, `caches`, `idb`, `store`, `memory`).
 * @see NEnv
 * @see NIDB
 * @see NStorage
 * @see NFile
 * @see NNetwork
 * @see NSys
 */

import { NLog } from '../log/NLog.js';
import { NEnv } from '../environment/NEnv.js';
import { NJson } from '../utils/NJson.js';
import { NIDB } from '../database/NIDB.js';
import { NStorage } from '../database/NStorage.js';
import { NFile } from '../filesystem/NFile.js';
import { NNetwork } from '../requests/NNetwork.js';
import { NNumber } from '../utils/NNumber.js';
import { NSys } from '../system/NSys.js';

/**
 * Structure interne d'une entrée de cache NCache.
 * @typedef {Object} NCacheRecord
 * @property {string} key - Clé normalisée de l'entrée.
 * @property {string} scopedKey - Clé préfixée par l'espace de nommage (`namespace:key`).
 * @property {string} namespace - Espace de nommage logique.
 * @property {any} value - Valeur mise en cache.
 * @property {'json'|'string'|'number'|'boolean'|'bytes'|'response'} dataType - Type de la donnée stockée.
 * @property {string} mimeType - Type MIME associé.
 * @property {number} status - Code de statut HTTP (200 par défaut).
 * @property {Object<string, string>} headers - En-têtes HTTP éventuels.
 * @property {number} createdAt - Horodatage de création (ms).
 * @property {number} updatedAt - Horodatage de mise à jour (ms).
 * @property {number} expiresAt - Horodatage d'expiration (ms, `0` = sans expiration).
 * @property {Array<string>} tags - Étiquettes d'invalidation associées.
 */

/**
 * @class NCache
 * @classdesc Service statique de cache universel à sélection automatique d'un moteur unique.
 *
 * @example <caption>Exemple 1 : Mettre en cache et lire une donnée (utilise uniquement le driver actif)</caption>
 * console.log(NCache.driver); // ex: 'caches' ou 'idb'
 * await NCache.set('user:42', { id: 42, name: 'Alice' }, { ttl: 300, tags: ['users'] });
 * const user = await NCache.get('user:42');
 * console.log(user.name); // 'Alice'
 *
 * @example <caption>Exemple 2 : Pattern Read-Through avec remember()</caption>
 * const stats = await NCache.remember('dashboard:stats', 60, async () => {
 *     return { ventes: 150, total: 450000 };
 * });
 * console.log(stats.total); // 450000
 *
 * @example <caption>Exemple 3 : Mise en cache d'URLs et de réponses HTTP (cacheUrl, matchUrl, putResponse)</caption>
 * await NCache.putResponse('https://api.example.com/config', { version: '1.0.0' }, { ttl: 600 });
 * const cached = await NCache.matchUrl('https://api.example.com/config', { format: 'json' });
 * console.log(cached.version); // '1.0.0'
 */
export class NCache {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Map de repli utilisée uniquement lorsque le driver actif est `'memory'`.
     * @type {Map<string, NCacheRecord>}
     * @private
     */
    static #memory = new Map();

    /**
     * Nombre maximal d'entrées autorisées lorsque le driver actif est `'memory'` (éviction LRU).
     * @type {number}
     * @private
     */
    static #maxMemoryEntries = 500;

    /**
     * Durée de vie par défaut en secondes (`0` = pas d'expiration).
     * @type {number}
     * @private
     */
    static #defaultTtl = 0;

    /**
     * Espace de nommage par défaut pour isoler les clés.
     * @type {string}
     * @private
     */
    static #defaultNamespace = 'default';

    /**
     * Nom du coffre Cache Storage API navigateur (`globalThis.caches.open(...)`).
     * @type {string}
     * @private
     */
    static #cacheStorageName = 'nlib-cache-v1';

    /**
     * Préfixe d'URL synthétique utilisé pour stocker les clés génériques dans l'API `CacheStorage`.
     * @type {string}
     * @private
     */
    static #cacheApiBaseUrl = 'https://nlib.cache.local/entry/';

    /**
     * Préfixe de clé utilisé dans `NIndexedDB` (`ntable`) ou `NStorage`.
     * @type {string}
     * @private
     */
    static #storagePrefix = '__ncache__:';

    /**
     * Compteur de succès de lecture en cache (cache hits).
     * @type {number}
     * @private
     */
    static #hits = 0;

    /**
     * Compteur d'échecs de lecture en cache (cache misses).
     * @type {number}
     * @private
     */
    static #misses = 0;

    // =========================================================================
    // Accesseurs statiques — Détection du moteur unique & Statistiques
    // =========================================================================

    /**
     * Retourne l'unique moteur de cache actif sélectionné automatiquement selon l'environnement :
     * `'native'`, `'caches'`, `'idb'`, `'store'` ou `'memory'`.
     *
     * @readonly
     * @static
     * @type {'native'|'caches'|'idb'|'store'|'memory'}
     *
     * @example <caption>Exemple 1 : Lire le driver de cache actif</caption>
     * console.log(NCache.driver); // 'native' | 'caches' | 'idb' | 'store' | 'memory'
     *
     * @example <caption>Exemple 2 : Vérifier directement sur NCache</caption>
     * console.log(['native', 'caches', 'idb', 'store', 'memory'].includes(NCache.driver)); // true
     */
    static get driver() {
        if (NCache.isNativeAvailable) {
            return 'native';
        }
        if (NCache.isCacheStorageAvailable) {
            return 'caches';
        }
        if (NCache.isIdbAvailable) {
            return 'idb';
        }
        if (NCache.isStoreAvailable) {
            return 'store';
        }
        return 'memory';
    }

    /**
     * Indique si le pont de cache natif (WebView / conteneur OS) est disponible.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester la disponibilité du mode natif</caption>
     * console.log(NCache.isNativeAvailable);
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NCache.isNativeAvailable); // 'boolean'
     */
    static get isNativeAvailable() {
        return Boolean(NEnv.isWebView);
    }

    /**
     * Indique si l'API standard `CacheStorage` (`globalThis.caches`) est disponible dans l'environnement.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support de CacheStorage</caption>
     * console.log(NCache.isCacheStorageAvailable);
     *
     * @example <caption>Exemple 2 : Retourne toujours un booléen</caption>
     * console.log(typeof NCache.isCacheStorageAvailable); // 'boolean'
     */
    static get isCacheStorageAvailable() {
        return (
            typeof globalThis !== 'undefined' &&
            globalThis.caches !== null &&
            typeof globalThis.caches === 'object' &&
            typeof globalThis.caches.open === 'function' &&
            typeof Response !== 'undefined'
        );
    }

    /**
     * Indique si `IndexedDB` (`NIndexedDB.instance`) est disponible dans l'environnement.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité d'IndexedDB pour le cache</caption>
     * console.log(NCache.isIdbAvailable);
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NCache.isIdbAvailable); // 'boolean'
     */
    static get isIdbAvailable() {
        return Boolean(NIDB.isAvailable);
    }

    /**
     * Indique si `NStorage` (`localStorage` / `sessionStorage`) est disponible dans l'environnement.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité de NStorage</caption>
     * console.log(NCache.isStoreAvailable);
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NCache.isStoreAvailable); // 'boolean'
     */
    static get isStoreAvailable() {
        return Boolean(NStorage.isAvailable);
    }

    /**
     * Retourne les statistiques d'utilisation du cache (`driver`, `hits`, `misses`, `hitRate`).
     *
     * @readonly
     * @static
     * @type {{
     *   driver: string,
     *   hits: number,
     *   misses: number,
     *   totalRequests: number,
     *   hitRate: number
     * }}
     *
     * @example <caption>Exemple 1 : Consulter le driver actif et le taux de succès</caption>
     * console.log(NCache.stats.driver, NCache.stats.hitRate);
     *
     * @example <caption>Exemple 2 : Inspecter le nombre total de lectures</caption>
     * console.log(NCache.stats.totalRequests >= 0); // true
     */
    static get stats() {
        const total = NCache.#hits + NCache.#misses;
        return {
            driver: NCache.driver,
            hits: NCache.#hits,
            misses: NCache.#misses,
            totalRequests: total,
            hitRate: total > 0 ? NNumber.percentage(NCache.#hits, total, 2) : 0
        };
    }

    /**
     * Configure les paramètres globaux par défaut de `NCache`.
     *
     * @static
     * @method configure
     * @param {Object} [options={}] - Options de configuration globale.
     * @param {number} [options.defaultTtl] - Durée de vie par défaut en secondes (`0` = sans expiration).
     * @param {string} [options.defaultNamespace] - Espace de nommage par défaut.
     * @param {number} [options.maxMemoryEntries] - Nombre maximal d'entrées en mémoire (mode `'memory'`).
     * @param {string} [options.cacheStorageName] - Nom du coffre `CacheStorage`.
     *
     * @example <caption>Exemple 1 : Configurer le TTL et le namespace par défaut</caption>
     * NCache.configure({ defaultTtl: 300, defaultNamespace: 'app' });
     *
     * @example <caption>Exemple 2 : Ajuster la capacité mémoire LRU</caption>
     * NCache.configure({ maxMemoryEntries: 1000, cacheStorageName: 'mon-app-v2' });
     */
    static configure(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        if (NJson.has(opts, 'defaultTtl')) {
            NCache.#defaultTtl = Math.max(0, NJson.getNumber(opts, 'defaultTtl', NCache.#defaultTtl));
        }
        if (NJson.has(opts, 'defaultNamespace')) {
            const ns = NJson.getString(opts, 'defaultNamespace', '').trim();
            if (ns) NCache.#defaultNamespace = ns;
        }
        if (NJson.has(opts, 'maxMemoryEntries')) {
            const max = NJson.getNumber(opts, 'maxMemoryEntries', NCache.#maxMemoryEntries);
            if (max > 0) NCache.#maxMemoryEntries = Math.trunc(max);
        }
        if (NJson.has(opts, 'cacheStorageName')) {
            const name = NJson.getString(opts, 'cacheStorageName', '').trim();
            if (name) NCache.#cacheStorageName = name;
        }
    }

    // =========================================================================
    // Méthodes publiques — Opérations Clé-Valeur (sur 1 seul driver)
    // =========================================================================

    /**
     * Enregistre une valeur dans le moteur de cache actif (ou celui spécifié via `options.driver`).
     *
     * @async
     * @static
     * @method set
     * @param {string} key - Clé unique de l'élément.
     * @param {any} value - Valeur à mettre en cache (primitive, objet, tableau, `Uint8Array`, `Blob`).
     * @param {Object|number} [options={}] - Options ou durée de vie directe en secondes (`ttl`).
     * @param {number} [options.ttl] - Durée de validité en secondes (`0` = sans expiration).
     * @param {string} [options.namespace] - Espace de nommage logique.
     * @param {Array<string>} [options.tags=[]] - Tags d'invalidation groupée.
     * @param {string} [options.mimeType] - Type MIME optionnel.
     * @param {'auto'|'native'|'caches'|'idb'|'store'|'memory'} [options.driver='auto'] - Moteur unique à utiliser.
     * @returns {Promise<boolean>} `true` si la mise en cache a réussi.
     *
     * @example <caption>Exemple 1 : Mettre en cache un objet pendant 5 minutes (300 s)</caption>
     * const ok = await NCache.set('profil:1', { nom: 'Neta' }, { ttl: 300, tags: ['profils'] });
     * console.log(ok); // true
     *
     * @example <caption>Exemple 2 : Passer directement le TTL en second paramètre</caption>
     * await NCache.set('jeton_temp', 'abc123', 60);
     * console.log(await NCache.get('jeton_temp')); // 'abc123'
     */
    static async set(key, value, options = {}) {
        const cleanKey = NCache.#normalizeKey(key);
        if (!cleanKey || value === undefined) {
            return false;
        }

        const opts = typeof options === 'number'
            ? { ttl: options }
            : (NJson.isPlainObject(options) ? options : {});
        const namespace = NCache.#resolveNamespace(NJson.getString(opts, 'namespace', ''));
        const scopedKey = NCache.#buildScopedKey(namespace, cleanKey);
        const ttlSeconds = NJson.has(opts, 'ttl')
            ? NJson.getNumber(opts, 'ttl', NCache.#defaultTtl)
            : NCache.#defaultTtl;
        const now = Date.now();
        const expiresAt = ttlSeconds > 0 ? now + Math.round(ttlSeconds * 1000) : 0;
        const tags = NJson.getArray(opts, 'tags', []).map((t) => String(t).trim()).filter(Boolean);
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));

        try {
            const dataType = NCache.#detectValueType(value);
            const normalizedValue = dataType === 'bytes'
                ? await NFile.toUint8Array(value)
                : value;

            const record = {
                key: cleanKey,
                scopedKey,
                namespace,
                value: normalizedValue,
                dataType,
                mimeType: NJson.getString(opts, 'mimeType', '') || (dataType === 'json' ? 'application/json' : 'application/octet-stream'),
                status: NJson.getNumber(opts, 'status', 200) || 200,
                headers: NJson.getObject(opts, 'headers', {}),
                createdAt: now,
                updatedAt: now,
                expiresAt,
                tags
            };

            return await NCache.#writeToDriver(activeDriver, record);
        } catch (err) {
            NLog.error(`NCache.set : Erreur lors de l'écriture de "${cleanKey}".`, {
                code: 'ERR_CACHE_SET',
                key: cleanKey,
                driver: activeDriver,
                error: err?.message
            });
            return false;
        }
    }

    /**
     * Récupère une valeur depuis le moteur de cache actif (ou celui spécifié dans `options.driver`).
     * Si l'entrée est expirée, elle est automatiquement supprimée et `fallback` est retourné.
     *
     * @async
     * @static
     * @method get
     * @param {string} key - Clé de l'élément recherché.
     * @param {Object} [options={}] - Options de lecture.
     * @param {any} [options.fallback=null] - Valeur par défaut retournée si absente ou expirée.
     * @param {string} [options.namespace] - Espace de nommage logique.
     * @param {'auto'|'native'|'caches'|'idb'|'store'|'memory'} [options.driver='auto'] - Moteur à interroger.
     * @returns {Promise<any>} Valeur mise en cache ou `fallback` (`null` par défaut).
     *
     * @example <caption>Exemple 1 : Lire une valeur mise en cache</caption>
     * await NCache.set('devise', 'XOF');
     * console.log(await NCache.get('devise')); // 'XOF'
     *
     * @example <caption>Exemple 2 : Valeur par défaut si la clé est absente ou expirée</caption>
     * console.log(await NCache.get('cle_inconnue', { fallback: 'defaut' })); // 'defaut'
     */
    static async get(key, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const cleanKey = NCache.#normalizeKey(key);
        const fallback = opts.fallback !== undefined ? opts.fallback : null;
        if (!cleanKey) {
            NCache.#misses++;
            return fallback;
        }

        const namespace = NCache.#resolveNamespace(NJson.getString(opts, 'namespace', ''));
        const scopedKey = NCache.#buildScopedKey(namespace, cleanKey);
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));

        try {
            const record = await NCache.#readFromDriver(activeDriver, scopedKey);
            if (!record) {
                NCache.#misses++;
                return fallback;
            }

            NCache.#hits++;
            return record.value;
        } catch (err) {
            NLog.error(`NCache.get : Erreur lors de la lecture de "${cleanKey}".`, {
                code: 'ERR_CACHE_GET',
                key: cleanKey,
                driver: activeDriver,
                error: err?.message
            });
            NCache.#misses++;
            return fallback;
        }
    }

    /**
     * Vérifie si une clé existe dans le moteur de cache actif et n'est pas expirée.
     *
     * @async
     * @static
     * @method has
     * @param {string} key - Clé à vérifier.
     * @param {Object} [options={}] - Options (`{ namespace, driver }`).
     * @returns {Promise<boolean>} `true` si l'entrée existe et est valide.
     *
     * @example <caption>Exemple 1 : Vérifier la présence d'une clé</caption>
     * await NCache.set('session:active', true, 120);
     * console.log(await NCache.has('session:active')); // true
     *
     * @example <caption>Exemple 2 : Clé absente</caption>
     * console.log(await NCache.has('session:inconnue')); // false
     */
    static async has(key, options = {}) {
        const sentinel = Symbol('ncache_miss');
        const val = await NCache.get(key, { ...options, fallback: sentinel });
        return val !== sentinel;
    }

    /**
     * Récupère une valeur du cache si elle existe, ou exécute `factoryFn()` pour la calculer,
     * l'enregistre dans le moteur de cache actif et la retourne (*Read-Through*).
     *
     * @async
     * @static
     * @method remember
     * @param {string} key - Clé de cache.
     * @param {number|Object|Function} ttlOrOptions - TTL en secondes, objet d'options ou `factoryFn`.
     * @param {Function} [factoryFn] - Fonction synchrone ou asynchrone produisant la valeur.
     * @returns {Promise<any>} Valeur issue du cache ou calculée par `factoryFn`.
     *
     * @example <caption>Exemple 1 : Calculer et mettre en cache pour 60 secondes</caption>
     * const tarifs = await NCache.remember('tarifs:2026', 60, async () => {
     *     return [{ zone: 'A', prix: 1000 }];
     * });
     * console.log(tarifs[0].prix); // 1000
     *
     * @example <caption>Exemple 2 : Avec options complètes (tags et namespace)</caption>
     * const data = await NCache.remember('menu', { ttl: 300, tags: ['ui'] }, () => ['Accueil', 'Profil']);
     * console.log(data.length); // 2
     */
    static async remember(key, ttlOrOptions, factoryFn) {
        const fn = typeof ttlOrOptions === 'function' ? ttlOrOptions : factoryFn;
        const opts = typeof ttlOrOptions === 'function'
            ? {}
            : (typeof ttlOrOptions === 'number'
                ? { ttl: ttlOrOptions }
                : (NJson.isPlainObject(ttlOrOptions) ? ttlOrOptions : {}));

        const sentinel = Symbol('ncache_remember_miss');
        const existing = await NCache.get(key, { ...opts, fallback: sentinel });
        if (existing !== sentinel) {
            return existing;
        }

        if (typeof fn !== 'function') {
            return null;
        }

        try {
            const computed = await fn();
            if (computed !== undefined) {
                await NCache.set(key, computed, opts);
            }
            return computed;
        } catch (err) {
            NLog.error(`NCache.remember : Erreur dans la fonction factory pour "${key}".`, {
                code: 'ERR_CACHE_REMEMBER_FACTORY',
                key,
                error: err?.message
            });
            return null;
        }
    }

    /**
     * Alias de `remember(key, ttlOrOptions, factoryFn)`.
     *
     * @async
     * @static
     * @method getOrSet
     * @param {string} key - Clé de cache.
     * @param {number|Object|Function} ttlOrOptions - TTL en secondes ou options.
     * @param {Function} [factoryFn] - Fonction produisant la valeur.
     * @returns {Promise<any>} Valeur mise en cache.
     *
     * @example <caption>Exemple 1 : Obtenir ou calculer une entrée</caption>
     * const res = await NCache.getOrSet('config:lang', 300, () => 'fr');
     * console.log(res); // 'fr'
     *
     * @example <caption>Exemple 2 : Deuxième appel servi depuis le cache</caption>
     * const res2 = await NCache.getOrSet('config:lang', 300, () => 'en');
     * console.log(res2); // 'fr'
     */
    static async getOrSet(key, ttlOrOptions, factoryFn) {
        return await NCache.remember(key, ttlOrOptions, factoryFn);
    }

    /**
     * Supprime une entrée du moteur de cache actif.
     *
     * @async
     * @static
     * @method delete
     * @param {string} key - Clé à supprimer.
     * @param {Object} [options={}] - Options (`{ namespace, driver }`).
     * @returns {Promise<boolean>} `true` si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer une clé du cache</caption>
     * await NCache.set('temp_key', 123);
     * await NCache.delete('temp_key');
     * console.log(await NCache.has('temp_key')); // false
     *
     * @example <caption>Exemple 2 : Supprimer une clé dans un namespace spécifique</caption>
     * await NCache.delete('token', { namespace: 'auth' });
     */
    static async delete(key, options = {}) {
        const cleanKey = NCache.#normalizeKey(key);
        if (!cleanKey) {
            return false;
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const namespace = NCache.#resolveNamespace(NJson.getString(opts, 'namespace', ''));
        const scopedKey = NCache.#buildScopedKey(namespace, cleanKey);
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));

        return await NCache.#deleteFromDriver(activeDriver, scopedKey);
    }

    /**
     * Alias de `delete(key, options)`.
     *
     * @async
     * @static
     * @method remove
     * @param {string} key - Clé à supprimer.
     * @param {Object} [options={}] - Options (`{ namespace, driver }`).
     * @returns {Promise<boolean>} `true` si supprimée.
     *
     * @example <caption>Exemple 1 : Retirer une entrée avec remove()</caption>
     * await NCache.set('k1', 'v1');
     * await NCache.remove('k1');
     *
     * @example <caption>Exemple 2 : Vérifier l'absence après remove()</caption>
     * console.log(await NCache.has('k1')); // false
     */
    static async remove(key, options = {}) {
        return await NCache.delete(key, options);
    }

    /**
     * Invalide et supprime toutes les entrées associées à un tag donné dans le moteur actif.
     *
     * @async
     * @static
     * @method clearByTag
     * @param {string} tag - Nom du tag à invalider (ex: `'users'`, `'catalog'`).
     * @param {Object} [options={}] - Options (`{ driver }`).
     * @returns {Promise<number>} Nombre d'entrées supprimées.
     *
     * @example <caption>Exemple 1 : Invalider toutes les entrées liées au tag 'produits'</caption>
     * await NCache.set('prod:1', { nom: 'Pain' }, { tags: ['produits'] });
     * await NCache.set('prod:2', { nom: 'Lait' }, { tags: ['produits'] });
     * const count = await NCache.clearByTag('produits');
     * console.log(count); // 2
     *
     * @example <caption>Exemple 2 : Tag inconnu retourne 0</caption>
     * console.log(await NCache.clearByTag('aucun')); // 0
     */
    static async clearByTag(tag, options = {}) {
        if (typeof tag !== 'string' || !tag.trim()) {
            return 0;
        }
        const opts = NJson.isPlainObject(options) ? options : {};
        const targetTag = tag.trim();
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));

        if (activeDriver === 'native') {
            const res = await NCache.#invokeNativeCache('clearByTag', { tag: targetTag });
            return Number(res?.count ?? res?.data?.count) || 0;
        }

        const records = await NCache.#getAllDriverRecords(activeDriver);
        let removedCount = 0;

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            if (rec && Array.isArray(rec.tags) && rec.tags.includes(targetTag) && rec.scopedKey) {
                await NCache.#deleteFromDriver(activeDriver, rec.scopedKey);
                removedCount++;
            }
        }

        return removedCount;
    }

    /**
     * Purge toutes les entrées expirées du moteur de cache actif.
     *
     * @async
     * @static
     * @method prune
     * @param {Object} [options={}] - Options (`{ driver }`).
     * @returns {Promise<number>} Nombre d'entrées expirées purgées.
     *
     * @example <caption>Exemple 1 : Nettoyer les entrées expirées</caption>
     * const purgedCount = await NCache.prune();
     * console.log(purgedCount >= 0); // true
     *
     * @example <caption>Exemple 2 : Appeler périodiquement pour libérer l'espace</caption>
     * await NCache.prune();
     */
    static async prune(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));

        if (activeDriver === 'native') {
            const res = await NCache.#invokeNativeCache('prune', {});
            return Number(res?.count ?? res?.data?.count) || 0;
        }

        const records = await NCache.#getAllDriverRecords(activeDriver);
        let purged = 0;

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            if (rec && NCache.#isExpired(rec) && rec.scopedKey) {
                await NCache.#deleteFromDriver(activeDriver, rec.scopedKey);
                purged++;
            }
        }

        return purged;
    }

    /**
     * Retourne la liste des clés actives (non expirées) présentes dans le moteur de cache actif.
     *
     * @async
     * @static
     * @method keys
     * @param {Object} [options={}] - Options (`{ namespace, driver }`).
     * @returns {Promise<Array<string>>} Liste des clés actives.
     *
     * @example <caption>Exemple 1 : Lister les clés actives</caption>
     * await NCache.set('k_a', 1);
     * const keys = await NCache.keys();
     * console.log(keys.includes('k_a')); // true
     *
     * @example <caption>Exemple 2 : Lister les clés d'un namespace spécifique</caption>
     * await NCache.set('item1', true, { namespace: 'panier' });
     * console.log(await NCache.keys({ namespace: 'panier' })); // ['item1']
     */
    static async keys(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));
        const rawNs = NJson.getString(opts, 'namespace', '');
        const namespace = rawNs ? NCache.#resolveNamespace(rawNs) : null;

        if (activeDriver === 'native') {
            const res = await NCache.#invokeNativeCache('keys', { namespace });
            return Array.isArray(res?.data) ? res.data : (Array.isArray(res?.keys) ? res.keys : []);
        }

        const records = await NCache.#getAllDriverRecords(activeDriver);
        const out = [];

        for (let i = 0; i < records.length; i++) {
            const rec = records[i];
            if (!rec) continue;
            if (NCache.#isExpired(rec)) {
                await NCache.#deleteFromDriver(activeDriver, rec.scopedKey);
                continue;
            }
            if (!namespace || rec.namespace === namespace) {
                out.push(rec.key);
            }
        }

        return out;
    }

    /**
     * Vide le moteur de cache actif (intégralement ou uniquement pour un `namespace` donné).
     *
     * @async
     * @static
     * @method clear
     * @param {Object} [options={}] - Options (`{ namespace, driver }`).
     * @returns {Promise<boolean>} `true` une fois le nettoyage terminé.
     *
     * @example <caption>Exemple 1 : Vider uniquement un espace de nommage</caption>
     * await NCache.clear({ namespace: 'panier' });
     *
     * @example <caption>Exemple 2 : Vider tout le moteur de cache actif</caption>
     * await NCache.clear();
     */
    static async clear(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));
        const rawNs = NJson.getString(opts, 'namespace', '');
        const targetNamespace = rawNs ? NCache.#resolveNamespace(rawNs) : null;

        try {
            if (activeDriver === 'native') {
                const res = await NCache.#invokeNativeCache('clear', { namespace: targetNamespace });
                return Boolean(res && res.ok !== false && res.success !== false);
            }

            if (!targetNamespace && activeDriver === 'caches') {
                await globalThis.caches.delete(NCache.#cacheStorageName);
                return true;
            }

            if (!targetNamespace && activeDriver === 'memory') {
                NCache.#memory.clear();
                return true;
            }

            const records = await NCache.#getAllDriverRecords(activeDriver);
            for (let i = 0; i < records.length; i++) {
                const rec = records[i];
                if (rec && (!targetNamespace || rec.namespace === targetNamespace) && rec.scopedKey) {
                    await NCache.#deleteFromDriver(activeDriver, rec.scopedKey);
                }
            }
            return true;
        } catch (err) {
            NLog.error('NCache.clear : Erreur lors du vidage du cache.', {
                code: 'ERR_CACHE_CLEAR',
                driver: activeDriver,
                error: err?.message
            });
            return false;
        }
    }

    // =========================================================================
    // Méthodes publiques — Cache de Requêtes, URLs, Réponses HTTP & Fichiers
    // =========================================================================

    /**
     * Enregistre une réponse HTTP (`Response`) ou une donnée associée à une URL dans l'unique driver actif.
     *
     * @async
     * @static
     * @method putResponse
     * @param {string} url - URL de la ressource ou requête.
     * @param {Response|Uint8Array|ArrayBuffer|Blob|string|Object} responseOrData - Objet `Response` ou contenu à mettre en cache.
     * @param {Object} [options={}] - Options (`{ ttl: 0, mimeType, status: 200, headers: {}, tags: [], driver: 'auto' }`).
     * @returns {Promise<boolean>} `true` si la réponse a été mise en cache.
     *
     * @example <caption>Exemple 1 : Mettre en cache une réponse JSON pour une URL d'API</caption>
     * await NCache.putResponse('https://api.nlib.dev/v1/items', [{ id: 1 }], { ttl: 300 });
     *
     * @example <caption>Exemple 2 : Mettre en cache un contenu SVG pour une URL</caption>
     * await NCache.putResponse('/assets/logo.svg', '<svg></svg>', { mimeType: 'image/svg+xml' });
     */
    static async putResponse(url, responseOrData, options = {}) {
        if (typeof url !== 'string' || !url.trim() || responseOrData === null || responseOrData === undefined) {
            return false;
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const normUrl = url.trim();
        let bytes;
        let status = NJson.getNumber(opts, 'status', 200) || 200;
        const optMimeType = NJson.getString(opts, 'mimeType', '');
        let mimeType = optMimeType || NFile.getMimeType(normUrl, 'application/octet-stream');
        const headersObj = { ...NJson.getObject(opts, 'headers', {}) };

        if (typeof Response !== 'undefined' && responseOrData instanceof Response) {
            const clone = responseOrData.clone();
            status = clone.status || 200;
            if (clone.headers && typeof clone.headers.forEach === 'function') {
                clone.headers.forEach((v, k) => {
                    headersObj[k.toLowerCase()] = v;
                });
            }
            if (headersObj['content-type']) {
                mimeType = headersObj['content-type'];
            }
            const buf = await clone.arrayBuffer();
            bytes = new Uint8Array(buf);
        } else if (
            typeof responseOrData === 'object' &&
            !(responseOrData instanceof Uint8Array) &&
            !(responseOrData instanceof ArrayBuffer) &&
            !(typeof Blob !== 'undefined' && responseOrData instanceof Blob)
        ) {
            mimeType = optMimeType || 'application/json; charset=utf-8';
            headersObj['content-type'] = mimeType;
            bytes = await NFile.toUint8Array(NJson.stringify(responseOrData));
        } else {
            if (typeof responseOrData === 'string' && !optMimeType && !normUrl.includes('.')) {
                mimeType = 'text/plain; charset=utf-8';
            }
            headersObj['content-type'] = headersObj['content-type'] || mimeType;
            bytes = await NFile.toUint8Array(responseOrData);
        }

        return await NCache.set(normUrl, bytes, {
            ...opts,
            namespace: '__url__',
            mimeType,
            status,
            headers: headersObj
        });
    }

    /**
     * Recherche et restitue une réponse ou ressource associée à une URL depuis l'unique driver actif.
     *
     * @async
     * @static
     * @method matchUrl
     * @param {string} url - URL recherchée.
     * @param {Object} [options={}] - Options de lecture.
     * @param {'auto'|'json'|'text'|'bytes'|'blob'|'dataUrl'|'response'} [options.format='auto'] - Format de sortie souhaité.
     * @param {'auto'|'native'|'caches'|'idb'|'store'|'memory'} [options.driver='auto'] - Moteur à interroger.
     * @returns {Promise<any|null>} Données dans le format demandé (ou `null` si absente ou expirée).
     *
     * @example <caption>Exemple 1 : Lire une réponse JSON mise en cache</caption>
     * await NCache.putResponse('https://api.nlib.dev/status', { online: true });
     * const status = await NCache.matchUrl('https://api.nlib.dev/status', { format: 'json' });
     * console.log(status.online); // true
     *
     * @example <caption>Exemple 2 : Obtenir une instance Response HTTP standard</caption>
     * const res = await NCache.matchUrl('https://api.nlib.dev/status', { format: 'response' });
     * console.log(res?.status); // 200
     */
    static async matchUrl(url, options = {}) {
        if (typeof url !== 'string' || !url.trim()) {
            NCache.#misses++;
            return null;
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const normUrl = url.trim();
        const scopedKey = NCache.#buildScopedKey('__url__', normUrl);
        const activeDriver = NCache.#resolveDriver(NJson.getString(opts, 'driver', 'auto'));
        const format = NJson.getString(opts, 'format', 'auto') || 'auto';

        try {
            const record = await NCache.#readFromDriver(activeDriver, scopedKey);
            if (!record) {
                NCache.#misses++;
                return null;
            }

            NCache.#hits++;
            return await NCache.#formatUrlRecordOutput(record, format);
        } catch (err) {
            NLog.error(`NCache.matchUrl : Erreur lors de la lecture de l'URL "${normUrl}".`, {
                code: 'ERR_CACHE_MATCH_URL',
                url: normUrl,
                driver: activeDriver,
                error: err?.message
            });
            NCache.#misses++;
            return null;
        }
    }

    /**
     * Récupère une ressource distante par son URL (ou depuis le cache si déjà présente et valide),
     * l'enregistre dans l'unique driver actif et retourne son contenu.
     *
     * @async
     * @static
     * @method cacheUrl
     * @param {string} url - URL à télécharger et mettre en cache.
     * @param {Object} [options={}] - Options (`{ ttl: 0, forceRefresh: false, format: 'auto', headers: {}, tags: [], driver: 'auto' }`).
     * @returns {Promise<any|null>} Contenu de l'URL ou `null` en cas d'échec réseau et d'absence en cache.
     *
     * @example <caption>Exemple 1 : Mettre en cache une ressource distante avec TTL de 10 minutes</caption>
     * const data = await NCache.cacheUrl('https://api.example.com/v1/catalog', {
     *     ttl: 600,
     *     format: 'json'
     * });
     *
     * @example <caption>Exemple 2 : Forcer le rafraîchissement depuis le réseau</caption>
     * const fresh = await NCache.cacheUrl('https://api.example.com/v1/catalog', {
     *     forceRefresh: true,
     *     format: 'json'
     * });
     */
    static async cacheUrl(url, options = {}) {
        if (typeof url !== 'string' || !url.trim()) {
            return null;
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const normUrl = url.trim();
        const format = NJson.getString(opts, 'format', 'auto') || 'auto';
        const driverOpt = NJson.getString(opts, 'driver', 'auto');

        if (!NJson.getBoolean(opts, 'forceRefresh', false)) {
            const cached = await NCache.matchUrl(normUrl, { format, driver: driverOpt });
            if (cached !== null) {
                return cached;
            }
        }

        try {
            const netRes = await NNetwork.get(normUrl, {
                headers: NJson.getObject(opts, 'headers', undefined),
                responseType: 'arraybuffer',
                timeout: opts.timeout
            });

            if (!netRes || !netRes.ok) {
                return await NCache.matchUrl(normUrl, { format, driver: driverOpt });
            }

            const mimeType = netRes.headers?.['content-type'] || NFile.getMimeType(normUrl);
            await NCache.putResponse(normUrl, netRes.data, {
                ttl: opts.ttl,
                mimeType,
                status: netRes.status || 200,
                headers: netRes.headers || {},
                tags: opts.tags,
                driver: driverOpt
            });

            return await NCache.matchUrl(normUrl, { format, driver: driverOpt });
        } catch (err) {
            NLog.error(`NCache.cacheUrl : Échec du téléchargement et mise en cache de "${normUrl}".`, {
                code: 'ERR_CACHE_URL_FETCH',
                url: normUrl,
                error: err?.message
            });
            return await NCache.matchUrl(normUrl, { format, driver: driverOpt });
        }
    }

    /**
     * Supprime une URL mise en cache dans le moteur actif.
     *
     * @async
     * @static
     * @method deleteUrl
     * @param {string} url - URL à supprimer du cache.
     * @param {Object} [options={}] - Options (`{ driver }`).
     * @returns {Promise<boolean>} `true` si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Invalider une URL mise en cache</caption>
     * await NCache.putResponse('https://api.nlib.dev/ping', 'pong');
     * await NCache.deleteUrl('https://api.nlib.dev/ping');
     * console.log(await NCache.matchUrl('https://api.nlib.dev/ping')); // null
     *
     * @example <caption>Exemple 2 : Supprimer une URL inexistante reste sûr</caption>
     * console.log(await NCache.deleteUrl('https://api.nlib.dev/inconnu')); // true
     */
    static async deleteUrl(url, options = {}) {
        if (typeof url !== 'string' || !url.trim()) {
            return false;
        }
        return await NCache.delete(url.trim(), { ...options, namespace: '__url__' });
    }

    /**
     * Met en cache un fichier ou contenu binaire dans l'unique driver actif.
     *
     * @async
     * @static
     * @method cacheFile
     * @param {string} keyOrPath - Identifiant ou chemin logique du fichier à mettre en cache.
     * @param {Uint8Array|ArrayBuffer|Blob|string} data - Contenu du fichier.
     * @param {Object} [options={}] - Options (`{ ttl: 0, mimeType, tags: [], driver: 'auto' }`).
     * @returns {Promise<boolean>} `true` si le fichier a été mis en cache.
     *
     * @example <caption>Exemple 1 : Mettre en cache un fichier PDF ou binaire</caption>
     * const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
     * await NCache.cacheFile('rapports/2026.pdf', bytes, { ttl: 3600 });
     *
     * @example <caption>Exemple 2 : Mettre en cache un modèle HTML</caption>
     * await NCache.cacheFile('templates/header.html', '<header>NLib</header>');
     */
    static async cacheFile(keyOrPath, data, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const bytes = await NFile.toUint8Array(data);
        const mimeType = NJson.getString(opts, 'mimeType', '') || NFile.getMimeType(keyOrPath);
        return await NCache.set(keyOrPath, bytes, {
            ...opts,
            namespace: NJson.getString(opts, 'namespace', '') || '__file__',
            mimeType
        });
    }

    /**
     * Récupère un fichier mis en cache via `cacheFile()` dans le format souhaité (`'bytes'`, `'text'`, `'base64'`, `'dataUrl'`, `'blob'`).
     *
     * @async
     * @static
     * @method getFile
     * @param {string} keyOrPath - Identifiant ou chemin logique du fichier.
     * @param {Object} [options={}] - Options (`{ format: 'bytes', namespace: '__file__', driver: 'auto' }`).
     * @returns {Promise<any|null>} Contenu du fichier ou `null` si absent/expiré.
     *
     * @example <caption>Exemple 1 : Relire un fichier mis en cache sous forme d'octets</caption>
     * await NCache.cacheFile('bin/test.bin', new Uint8Array([1, 2, 3]));
     * const bytes = await NCache.getFile('bin/test.bin');
     * console.log(bytes.byteLength); // 3
     *
     * @example <caption>Exemple 2 : Relire un fichier mis en cache en texte</caption>
     * await NCache.cacheFile('tpl/hello.txt', 'Bonjour NLib');
     * console.log(await NCache.getFile('tpl/hello.txt', { format: 'text' })); // 'Bonjour NLib'
     */
    static async getFile(keyOrPath, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const format = NJson.getString(opts, 'format', 'bytes') || 'bytes';
        const raw = await NCache.get(keyOrPath, {
            ...opts,
            namespace: NJson.getString(opts, 'namespace', '') || '__file__',
            fallback: null
        });

        if (raw === null || raw === undefined) {
            return null;
        }

        const bytes = await NFile.toUint8Array(raw);
        const mimeType = NJson.getString(opts, 'mimeType', '') || NFile.getMimeType(keyOrPath);

        switch (format) {
            case 'text':
                return await NFile.toText(bytes);
            case 'base64':
                return await NFile.toBase64(bytes);
            case 'dataUrl':
                return await NFile.toDataUrl(bytes, mimeType);
            case 'blob':
                return await NFile.toBlob(bytes, mimeType);
            case 'bytes':
            default:
                return bytes;
        }
    }

    // =========================================================================
    // Méthodes privées — Sélection & Exécution sur UN SEUL Driver
    // =========================================================================

    /**
     * Résout l'unique moteur de cache à utiliser pour l'opération.
     *
     * @static
     * @private
     * @method #resolveDriver
     * @param {'auto'|'native'|'caches'|'idb'|'store'|'memory'} [requestedDriver='auto'] - Moteur demandé.
     * @returns {'native'|'caches'|'idb'|'store'|'memory'} Moteur unique retenu.
     *
     * @example <caption>Exemple 1 : Résolution automatique</caption>
     * const driver = NCache.#resolveDriver('auto');
     *
     * @example <caption>Exemple 2 : Forcer le mode mémoire</caption>
     * const driver = NCache.#resolveDriver('memory'); // 'memory'
     */
    static #resolveDriver(requestedDriver = 'auto') {
        if (requestedDriver === 'native' && NCache.isNativeAvailable) return 'native';
        if (requestedDriver === 'caches' && NCache.isCacheStorageAvailable) return 'caches';
        if (requestedDriver === 'idb' && NCache.isIdbAvailable) return 'idb';
        if (requestedDriver === 'store' && NCache.isStoreAvailable) return 'store';
        if (requestedDriver === 'memory') return 'memory';
        return NCache.driver;
    }

    /**
     * Écrit un enregistrement dans un moteur de cache cible (`driver`).
     *
     * @async
     * @static
     * @private
     * @method #writeToDriver
     * @param {'native'|'caches'|'idb'|'store'|'memory'} driver - Moteur unique cible.
     * @param {NCacheRecord} record - Enregistrement à stocker.
     * @returns {Promise<boolean>} `true` si l'écriture a réussi.
     *
     * @example <caption>Exemple 1 : Écrire en mémoire</caption>
     * await NCache.#writeToDriver('memory', record);
     *
     * @example <caption>Exemple 2 : Écrire dans CacheStorage</caption>
     * await NCache.#writeToDriver('caches', record);
     */
    static async #writeToDriver(driver, record) {
        if (driver === 'native') {
            const serializedRecord = await NCache.#serializeRecordForStorage(record);
            const res = await NCache.#invokeNativeCache('set', {
                scopedKey: record.scopedKey,
                record: serializedRecord
            });
            return Boolean(res && res.ok !== false && res.success !== false);
        }

        if (driver === 'caches') {
            return await NCache.#writeToCacheStorage(record);
        }

        if (driver === 'idb') {
            if (!NIDB.isAvailable) {
                return false;
            }
            const putRes = await NIDB.put(
                `${NCache.#storagePrefix}${record.scopedKey}`,
                record
            );
            return Boolean(putRes?.ok);
        }

        if (driver === 'store') {
            const serializedRecord = await NCache.#serializeRecordForStorage(record);
            return Boolean(
                NStorage.set(`${NCache.#storagePrefix}${record.scopedKey}`, serializedRecord)
            );
        }

        // Driver 'memory'
        NCache.#setMemoryRecord(record.scopedKey, record);
        return true;
    }

    /**
     * Lit un enregistrement depuis un moteur de cache cible (`driver`).
     *
     * @async
     * @static
     * @private
     * @method #readFromDriver
     * @param {'native'|'caches'|'idb'|'store'|'memory'} driver - Moteur unique interrogé.
     * @param {string} scopedKey - Clé qualifiée (`namespace:key`).
     * @returns {Promise<NCacheRecord|null>} Enregistrement trouvé ou `null`.
     *
     * @example <caption>Exemple 1 : Lire depuis la mémoire</caption>
     * const rec = await NCache.#readFromDriver('memory', 'default:user:1');
     *
     * @example <caption>Exemple 2 : Lire depuis IndexedDB</caption>
     * const rec = await NCache.#readFromDriver('idb', 'default:user:1');
     */
    static async #readFromDriver(driver, scopedKey) {
        if (driver === 'native') {
            const res = await NCache.#invokeNativeCache('get', { scopedKey });
            if (!res || res.ok === false || res.success === false || !res.data) {
                return null;
            }
            const record = NCache.#deserializeRecordFromStorage(res.data);
            if (NCache.#isExpired(record)) {
                await NCache.#deleteFromDriver('native', scopedKey);
                return null;
            }
            return record;
        }

        if (driver === 'caches') {
            return await NCache.#readFromCacheStorage(scopedKey);
        }

        if (driver === 'idb') {
            if (!NIDB.isAvailable) {
                return null;
            }
            const idbRes = await NIDB.get(`${NCache.#storagePrefix}${scopedKey}`);
            if (!idbRes?.ok || !idbRes?.data) {
                return null;
            }
            const record = idbRes.data;
            if (NCache.#isExpired(record)) {
                await NCache.#deleteFromDriver('idb', scopedKey);
                return null;
            }
            return record;
        }

        if (driver === 'store') {
            const raw = NStorage.get(`${NCache.#storagePrefix}${scopedKey}`);
            if (!raw || typeof raw !== 'object') {
                return null;
            }
            const record = NCache.#deserializeRecordFromStorage(raw);
            if (NCache.#isExpired(record)) {
                await NCache.#deleteFromDriver('store', scopedKey);
                return null;
            }
            return record;
        }

        // Driver 'memory'
        return NCache.#getMemoryRecord(scopedKey);
    }

    /**
     * Supprime un enregistrement depuis un moteur de cache cible (`driver`).
     *
     * @async
     * @static
     * @private
     * @method #deleteFromDriver
     * @param {'native'|'caches'|'idb'|'store'|'memory'} driver - Moteur unique cible.
     * @param {string} scopedKey - Clé qualifiée (`namespace:key`).
     * @returns {Promise<boolean>} `true` si supprimé.
     *
     * @example <caption>Exemple 1 : Supprimer en mémoire</caption>
     * await NCache.#deleteFromDriver('memory', 'default:k1');
     *
     * @example <caption>Exemple 2 : Supprimer dans CacheStorage</caption>
     * await NCache.#deleteFromDriver('caches', 'default:k1');
     */
    static async #deleteFromDriver(driver, scopedKey) {
        if (driver === 'native') {
            const res = await NCache.#invokeNativeCache('delete', { scopedKey });
            return Boolean(res && res.ok !== false && res.success !== false);
        }

        if (driver === 'caches') {
            try {
                const cache = await globalThis.caches.open(NCache.#cacheStorageName);
                await cache.delete(NCache.#toCacheApiUrl(scopedKey));
                return true;
            } catch {
                return false;
            }
        }

        if (driver === 'idb') {
            if (!NIDB.isAvailable) {
                return false;
            }
            const delRes = await NIDB.delete(`${NCache.#storagePrefix}${scopedKey}`);
            return Boolean(delRes?.ok);
        }

        if (driver === 'store') {
            NStorage.remove(`${NCache.#storagePrefix}${scopedKey}`);
            return true;
        }

        NCache.#memory.delete(scopedKey);
        return true;
    }

    /**
     * Récupère tous les enregistrements stockés dans le moteur spécifié.
     *
     * @async
     * @static
     * @private
     * @method #getAllDriverRecords
     * @param {'native'|'caches'|'idb'|'store'|'memory'} driver - Moteur cible.
     * @returns {Promise<Array<NCacheRecord>>} Liste des enregistrements.
     *
     * @example <caption>Exemple 1 : Lister les enregistrements en mémoire</caption>
     * const list = await NCache.#getAllDriverRecords('memory');
     *
     * @example <caption>Exemple 2 : Lister les enregistrements IndexedDB</caption>
     * const list = await NCache.#getAllDriverRecords('idb');
     */
    static async #getAllDriverRecords(driver) {
        if (driver === 'caches') {
            try {
                const cache = await globalThis.caches.open(NCache.#cacheStorageName);
                const requests = await cache.keys();
                const records = [];
                for (let i = 0; i < requests.length; i++) {
                    const req = requests[i];
                    const res = await cache.match(req);
                    if (res) {
                        const parsed = await NCache.#parseCacheStorageResponse(res);
                        if (parsed) {
                            records.push(parsed);
                        }
                    }
                }
                return records;
            } catch {
                return [];
            }
        }

        if (driver === 'idb') {
            if (!NIDB.isAvailable) {
                return [];
            }
            const allRes = await NIDB.getAll();
            if (!allRes?.ok || !Array.isArray(allRes.data)) {
                return [];
            }
            return allRes.data
                .filter((item) => item && typeof item.id === 'string' && item.id.startsWith(NCache.#storagePrefix) && item.data)
                .map((item) => item.data);
        }

        if (driver === 'store') {
            const keys = NStorage.keys();
            const records = [];
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                if (typeof k === 'string' && k.startsWith(NCache.#storagePrefix)) {
                    const raw = NStorage.get(k);
                    if (raw && typeof raw === 'object') {
                        records.push(NCache.#deserializeRecordFromStorage(raw));
                    }
                }
            }
            return records;
        }

        if (driver === 'memory') {
            return Array.from(NCache.#memory.values());
        }

        return [];
    }

    // =========================================================================
    // Méthodes privées — Adaptateur CacheStorage API (`globalThis.caches`)
    // =========================================================================

    /**
     * Construit une URL synthétique valide pour stocker n'importe quelle clé dans `CacheStorage`.
     *
     * @static
     * @private
     * @method #toCacheApiUrl
     * @param {string} scopedKey - Clé qualifiée.
     * @returns {string} URL synthétique encodée.
     *
     * @example <caption>Exemple 1 : Générer une URL CacheStorage</caption>
     * const url = NCache.#toCacheApiUrl('default:user:1');
     *
     * @example <caption>Exemple 2 : Clé avec caractères spéciaux</caption>
     * const url = NCache.#toCacheApiUrl('__url__:https://api.example.com/a?b=1');
     */
    static #toCacheApiUrl(scopedKey) {
        return `${NCache.#cacheApiBaseUrl}${encodeURIComponent(scopedKey)}`;
    }

    /**
     * Écrit un `NCacheRecord` directement dans `globalThis.caches` sous forme d'instance `Response`.
     *
     * @async
     * @static
     * @private
     * @method #writeToCacheStorage
     * @param {NCacheRecord} record - Enregistrement.
     * @returns {Promise<boolean>} `true` si l'écriture a réussi.
     *
     * @example <caption>Exemple 1 : Écrire un objet dans CacheStorage</caption>
     * await NCache.#writeToCacheStorage(record);
     *
     * @example <caption>Exemple 2 : Vérifier le succès d'écriture</caption>
     * const ok = await NCache.#writeToCacheStorage(record);
     */
    static async #writeToCacheStorage(record) {
        const cache = await globalThis.caches.open(NCache.#cacheStorageName);
        let bodyBytes;

        if (record.dataType === 'bytes' || record.dataType === 'response') {
            bodyBytes = await NFile.toUint8Array(record.value);
        } else {
            bodyBytes = await NFile.toUint8Array(NJson.stringify(record.value));
        }

        const meta = {
            key: record.key,
            scopedKey: record.scopedKey,
            namespace: record.namespace,
            dataType: record.dataType,
            mimeType: record.mimeType,
            status: record.status,
            headers: record.headers,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            expiresAt: record.expiresAt,
            tags: record.tags
        };

        const headers = {
            'content-type': record.mimeType || 'application/octet-stream',
            'x-nlib-cache-meta': encodeURIComponent(NJson.stringify(meta))
        };

        const response = new Response(bodyBytes, {
            status: record.status || 200,
            headers
        });

        await cache.put(NCache.#toCacheApiUrl(record.scopedKey), response);
        return true;
    }

    /**
     * Lit et reconstruit un `NCacheRecord` depuis `globalThis.caches`.
     *
     * @async
     * @static
     * @private
     * @method #readFromCacheStorage
     * @param {string} scopedKey - Clé qualifiée.
     * @returns {Promise<NCacheRecord|null>} Enregistrement ou `null`.
     *
     * @example <caption>Exemple 1 : Lire une entrée depuis CacheStorage</caption>
     * const rec = await NCache.#readFromCacheStorage('default:k1');
     *
     * @example <caption>Exemple 2 : Entrée expirée retourne null</caption>
     * const missing = await NCache.#readFromCacheStorage('default:expired');
     */
    static async #readFromCacheStorage(scopedKey) {
        const cache = await globalThis.caches.open(NCache.#cacheStorageName);
        const cacheUrl = NCache.#toCacheApiUrl(scopedKey);
        const matched = await cache.match(cacheUrl);
        if (!matched) {
            return null;
        }

        const record = await NCache.#parseCacheStorageResponse(matched);
        if (!record || NCache.#isExpired(record)) {
            await cache.delete(cacheUrl);
            return null;
        }

        return record;
    }

    /**
     * Parse une `Response` issue de `CacheStorage` en `NCacheRecord`.
     *
     * @async
     * @static
     * @private
     * @method #parseCacheStorageResponse
     * @param {Response} response - Réponse stockée.
     * @returns {Promise<NCacheRecord|null>} Enregistrement reconstruit ou `null`.
     *
     * @example <caption>Exemple 1 : Parser une réponse CacheStorage</caption>
     * const rec = await NCache.#parseCacheStorageResponse(response);
     *
     * @example <caption>Exemple 2 : Réponse sans en-tête de métadonnées</caption>
     * const invalid = await NCache.#parseCacheStorageResponse(new Response('ok')); // null
     */
    static async #parseCacheStorageResponse(response) {
        try {
            const rawMeta = response.headers?.get('x-nlib-cache-meta');
            if (!rawMeta) {
                return null;
            }
            const meta = NJson.parse(decodeURIComponent(rawMeta), null);
            if (!meta) {
                return null;
            }
            const buf = await response.clone().arrayBuffer();
            const bytes = new Uint8Array(buf);

            let value = bytes;
            if (meta.dataType !== 'bytes' && meta.dataType !== 'response') {
                const text = await NFile.toText(bytes);
                value = NJson.parse(text, null);
            }

            return {
                ...meta,
                value
            };
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes privées — Utilitaires internes (Sérialisation, Mémoire LRU, Formatage)
    // =========================================================================

    /**
     * Invoque le pont natif OS pour une opération de cache.
     *
     * @async
     * @static
     * @private
     * @method #invokeNativeCache
     * @param {string} action - Action (`get`, `set`, `delete`, `clear`, `keys`, `prune`, `clearByTag`).
     * @param {Object} [params={}] - Paramètres.
     * @returns {Promise<any>} Réponse du pont natif.
     *
     * @example <caption>Exemple 1 : Lire une clé via le pont natif</caption>
     * const res = await NCache.#invokeNativeCache('get', { scopedKey: 'default:user:1' });
     *
     * @example <caption>Exemple 2 : Purger les entrées expirées</caption>
     * await NCache.#invokeNativeCache('prune', {});
     */
    static async #invokeNativeCache(action, params = {}) {
        return await NSys.invokeNative({
            type: ['app', 'cache', action],
            params
        });
    }

    /**
     * Sérialise un `NCacheRecord` pour les moteurs purement JSON (`NStorage` / `native`) en convertissant
     * les `Uint8Array` en Base64.
     *
     * @async
     * @static
     * @private
     * @method #serializeRecordForStorage
     * @param {NCacheRecord} record - Enregistrement.
     * @returns {Promise<Object>} Enregistrement prêt pour stockage JSON.
     *
     * @example <caption>Exemple 1 : Sérialiser un enregistrement binaire</caption>
     * const out = await NCache.#serializeRecordForStorage(bytesRecord);
     *
     * @example <caption>Exemple 2 : Sérialiser un enregistrement JSON</caption>
     * const out = await NCache.#serializeRecordForStorage(jsonRecord);
     */
    static async #serializeRecordForStorage(record) {
        if (record.dataType === 'bytes' || record.dataType === 'response') {
            return {
                ...record,
                value: await NFile.toBase64(record.value),
                __isBase64Bytes: true
            };
        }
        return record;
    }

    /**
     * Désérialise un `NCacheRecord` issu de `NStorage` ou `native`.
     *
     * @static
     * @private
     * @method #deserializeRecordFromStorage
     * @param {Object} raw - Enregistrement brut.
     * @returns {NCacheRecord} Enregistrement restauré.
     *
     * @example <caption>Exemple 1 : Désérialiser un enregistrement Base64</caption>
     * const rec = NCache.#deserializeRecordFromStorage(raw);
     *
     * @example <caption>Exemple 2 : Enregistrement standard conservé tel quel</caption>
     * const rec = NCache.#deserializeRecordFromStorage({ key: 'k', value: 42 });
     */
    static #deserializeRecordFromStorage(raw) {
        if (raw && raw.__isBase64Bytes && typeof raw.value === 'string') {
            return {
                ...raw,
                value: NFile.fromBase64(raw.value)
            };
        }
        return raw;
    }

    /**
     * Normalise une clé de cache.
     *
     * @static
     * @private
     * @method #normalizeKey
     * @param {string|number} key - Clé brute.
     * @returns {string} Clé normalisée ou `''`.
     *
     * @example <caption>Exemple 1 : Normaliser une clé avec espaces</caption>
     * console.log(NCache.#normalizeKey('  user:1  ')); // 'user:1'
     *
     * @example <caption>Exemple 2 : Clé invalide</caption>
     * console.log(NCache.#normalizeKey(null)); // ''
     */
    static #normalizeKey(key) {
        if (typeof key !== 'string' && typeof key !== 'number') {
            return '';
        }
        return String(key).trim();
    }

    /**
     * Résout l'espace de nommage effectif.
     *
     * @static
     * @private
     * @method #resolveNamespace
     * @param {string} [namespace] - Espace de nommage fourni.
     * @returns {string} Espace de nommage normalisé.
     *
     * @example <caption>Exemple 1 : Espace de nommage explicite</caption>
     * console.log(NCache.#resolveNamespace('auth')); // 'auth'
     *
     * @example <caption>Exemple 2 : Repli par défaut</caption>
     * console.log(NCache.#resolveNamespace('')); // 'default'
     */
    static #resolveNamespace(namespace) {
        if (typeof namespace === 'string' && namespace.trim()) {
            return namespace.trim();
        }
        return NCache.#defaultNamespace;
    }

    /**
     * Construit une clé qualifiée avec son namespace (`namespace:key`).
     *
     * @static
     * @private
     * @method #buildScopedKey
     * @param {string} namespace - Espace de nommage.
     * @param {string} cleanKey - Clé propre.
     * @returns {string} Clé qualifiée.
     *
     * @example <caption>Exemple 1 : Construire une clé qualifiée</caption>
     * console.log(NCache.#buildScopedKey('users', '42')); // 'users:42'
     *
     * @example <caption>Exemple 2 : Namespace par défaut</caption>
     * console.log(NCache.#buildScopedKey('default', 'token')); // 'default:token'
     */
    static #buildScopedKey(namespace, cleanKey) {
        return `${namespace}:${cleanKey}`;
    }

    /**
     * Vérifie si un enregistrement de cache est expiré.
     *
     * @static
     * @private
     * @method #isExpired
     * @param {NCacheRecord} record - Enregistrement à tester.
     * @returns {boolean} `true` si l'enregistrement est expiré.
     *
     * @example <caption>Exemple 1 : Entrée sans expiration</caption>
     * console.log(NCache.#isExpired({ expiresAt: 0 })); // false
     *
     * @example <caption>Exemple 2 : Entrée expirée</caption>
     * console.log(NCache.#isExpired({ expiresAt: 1000 })); // true
     */
    static #isExpired(record) {
        if (!record || typeof record !== 'object') {
            return true;
        }
        if (typeof record.expiresAt === 'number' && record.expiresAt > 0) {
            return Date.now() > record.expiresAt;
        }
        return false;
    }

    /**
     * Lit un enregistrement depuis la Map mémoire (utilisé uniquement lorsque `driver === 'memory'`).
     *
     * @static
     * @private
     * @method #getMemoryRecord
     * @param {string} scopedKey - Clé qualifiée.
     * @returns {NCacheRecord|null} Enregistrement trouvé ou `null`.
     *
     * @example <caption>Exemple 1 : Lire en mémoire</caption>
     * const rec = NCache.#getMemoryRecord('default:k1');
     *
     * @example <caption>Exemple 2 : Clé absente</caption>
     * console.log(NCache.#getMemoryRecord('default:missing')); // null
     */
    static #getMemoryRecord(scopedKey) {
        if (!NCache.#memory.has(scopedKey)) {
            return null;
        }
        const record = NCache.#memory.get(scopedKey);
        if (NCache.#isExpired(record)) {
            NCache.#memory.delete(scopedKey);
            return null;
        }
        NCache.#memory.delete(scopedKey);
        NCache.#memory.set(scopedKey, record);
        return record;
    }

    /**
     * Écrit un enregistrement dans la Map mémoire avec éviction LRU (utilisé uniquement lorsque `driver === 'memory'`).
     *
     * @static
     * @private
     * @method #setMemoryRecord
     * @param {string} scopedKey - Clé qualifiée.
     * @param {NCacheRecord} record - Enregistrement à stocker.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Stocker en mémoire</caption>
     * NCache.#setMemoryRecord('default:k1', record);
     *
     * @example <caption>Exemple 2 : Mettre à jour une clé existante</caption>
     * NCache.#setMemoryRecord('default:k1', updatedRecord);
     */
    static #setMemoryRecord(scopedKey, record) {
        if (NCache.#memory.has(scopedKey)) {
            NCache.#memory.delete(scopedKey);
        } else if (NCache.#memory.size >= NCache.#maxMemoryEntries) {
            const oldestKey = NCache.#memory.keys().next().value;
            if (oldestKey !== undefined) {
                NCache.#memory.delete(oldestKey);
            }
        }
        NCache.#memory.set(scopedKey, record);
    }

    /**
     * Détecte le type de valeur à mettre en cache.
     *
     * @static
     * @private
     * @method #detectValueType
     * @param {any} value - Valeur brute.
     * @returns {'bytes'|'string'|'number'|'boolean'|'json'} Type détecté.
     *
     * @example <caption>Exemple 1 : Détecter une chaîne</caption>
     * console.log(NCache.#detectValueType('bonjour')); // 'string'
     *
     * @example <caption>Exemple 2 : Détecter un Uint8Array</caption>
     * console.log(NCache.#detectValueType(new Uint8Array([1, 2]))); // 'bytes'
     */
    static #detectValueType(value) {
        if (
            value instanceof Uint8Array ||
            value instanceof ArrayBuffer ||
            ArrayBuffer.isView(value) ||
            (typeof Blob !== 'undefined' && value instanceof Blob)
        ) {
            return 'bytes';
        }
        if (typeof value === 'string') return 'string';
        if (typeof value === 'number') return 'number';
        if (typeof value === 'boolean') return 'boolean';
        return 'json';
    }

    /**
     * Formate un enregistrement d'URL/réponse selon le format demandé par `matchUrl`/`cacheUrl`.
     *
     * @async
     * @static
     * @private
     * @method #formatUrlRecordOutput
     * @param {NCacheRecord} record - Enregistrement de réponse.
     * @param {'auto'|'json'|'text'|'bytes'|'blob'|'dataUrl'|'response'} format - Format souhaité.
     * @returns {Promise<any>} Données formatées.
     *
     * @example <caption>Exemple 1 : Formater en JSON</caption>
     * const data = await NCache.#formatUrlRecordOutput(record, 'json');
     *
     * @example <caption>Exemple 2 : Formater en Response HTTP</caption>
     * const res = await NCache.#formatUrlRecordOutput(record, 'response');
     */
    static async #formatUrlRecordOutput(record, format) {
        const bytes = await NFile.toUint8Array(record.value);
        const mimeType = (record.mimeType || 'application/octet-stream').toLowerCase();

        if (format === 'response') {
            if (typeof Response !== 'undefined') {
                return new Response(bytes, {
                    status: record.status || 200,
                    headers: record.headers || { 'content-type': record.mimeType || 'application/octet-stream' }
                });
            }
            return {
                ok: (record.status || 200) >= 200 && (record.status || 200) < 300,
                status: record.status || 200,
                headers: record.headers || {},
                data: bytes
            };
        }

        if (format === 'bytes') return bytes;
        if (format === 'blob') return await NFile.toBlob(bytes, record.mimeType);
        if (format === 'dataUrl') return await NFile.toDataUrl(bytes, record.mimeType);
        if (format === 'text') return await NFile.toText(bytes);
        if (format === 'json') {
            const text = await NFile.toText(bytes);
            return NJson.parse(text, null);
        }

        if (mimeType.includes('json')) {
            const text = await NFile.toText(bytes);
            return NJson.parse(text, text);
        }
        if (
            mimeType.startsWith('text/') ||
            mimeType.includes('javascript') ||
            mimeType.includes('xml') ||
            mimeType.includes('svg')
        ) {
            return await NFile.toText(bytes);
        }

        return bytes;
    }

}

export default NCache;
