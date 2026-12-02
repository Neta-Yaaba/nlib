/**
 * @file NSW.js
 * @module @nlib/js-backend/worker/NSW
 * @description Gestionnaire statique de Service Worker, de mode hors-ligne, d'interception réseau
 * et de point d'entrée unique de pages avec repli par Monkey Patching (`fetch` et `XMLHttpRequest`).
 */

import { NEvent } from '../core/NEvent.js';
import { NCache } from '../cache/NCache.js';
import { NEnv } from '../environment/NEnv.js';
import { NFile } from '../filesystem/NFile.js';
import { NLog } from '../log/NLog.js';
import { NNetwork } from '../requests/NNetwork.js';
import { NJson } from '../utils/NJson.js';

/**
 * Règle de routage et de mise en cache pour l'interception des requêtes.
 * @typedef {Object} NSWRoute
 * @property {string|RegExp|Function} match - Motif d'URL (chaîne, préfixe, extension `'.png'`, RegExp ou fonction `(url, req) => boolean`).
 * @property {'cache-first'|'network-first'|'stale-while-revalidate'|'cache-only'|'network-only'} [strategy='network-first'] - Stratégie de cache.
 * @property {number} [ttl=0] - Durée de validité en cache en secondes (`0` = infini).
 * @property {Array<string>} [methods=['GET']] - Méthodes HTTP interceptées par cette règle.
 * @property {Array<string>} [tags=[]] - Tags associés aux entrées mises en cache.
 */

/**
 * @class NSW
 * @classdesc Gestionnaire statique du mode hors-ligne, d'interception des requêtes (`NCache` / `NFile`),
 * de point d'entrée unique (`entryPoint`) et de Monkey Patching (`fetch` / `XMLHttpRequest`).
 *
 * @example <caption>Exemple 1 : Activer le mode hors-ligne avec point d'entrée unique</caption>
 * await NSW.enable({
 *     entryPoint: '/index.html',
 *     precache: ['/index.html', '/app.js', '/styles.css'],
 *     defaultStrategy: 'network-first'
 * });
 *
 * @example <caption>Exemple 2 : Définir des règles d'interception par route</caption>
 * NSW.addRoute({ match: /\.(png|jpg|svg|woff2)$/i, strategy: 'cache-first', ttl: 86400 });
 * NSW.addRoute({ match: '/api/catalog', strategy: 'stale-while-revalidate', ttl: 300 });
 *
 * @example <caption>Exemple 3 : Résoudre un fichier local ou mis en cache en URL exploitable</caption>
 * const logoUrl = await NSW.resolveFileUrl('/assets/logo.png');
 * console.log(logoUrl);
 */
export class NSW {

    // =========================================================================
    // Propriétés statiques privées
    // =========================================================================

    /** @type {boolean} */
    static #enabled = false;

    /** @type {'native-sw'|'worker-scope'|'monkey-patch'|'inactive'} */
    static #mode = 'inactive';

    /** @type {string|null} */
    static #swUrl = null;

    /** @type {string} */
    static #scope = '/';

    /** @type {string|null} */
    static #entryPoint = null;

    /** @type {'cache-first'|'network-first'|'stale-while-revalidate'|'cache-only'|'network-only'} */
    static #defaultStrategy = 'network-first';

    /** @type {number} */
    static #defaultTtl = 0;

    /** @type {boolean} */
    static #interceptAllGet = true;

    /** @type {Array<string>} */
    static #precacheUrls = [];

    /** @type {Array<NSWRoute>} */
    static #routes = [];

    /** @type {Function|null} */
    static #shouldInterceptFn = null;

    /** @type {ServiceWorkerRegistration|null} */
    static #registration = null;

    /** @type {Function|null} */
    static #originalFetch = null;

    /** @type {{ open: Function, send: Function, setRequestHeader: Function }|null} */
    static #originalXhr = null;

    /** @type {boolean} */
    static #isMonkeyPatched = false;

    /** @type {boolean} */
    static #isWorkerScopeAttached = false;

    /** @type {NEvent|null} */
    static #event = null;

    // =========================================================================
    // Accesseurs statiques
    // =========================================================================

    /**
     * Retourne le bus d'événements `NEvent` de `NSW`.
     * Événements émis : `'enabled'`, `'disabled'`, `'precache'`, `'intercept'`, `'offlineFallback'`.
     *
     * @static
     * @readonly
     * @type {NEvent}
     *
     * @example <caption>Exemple 1 : Écouter les interceptions servies hors-ligne</caption>
     * NSW.event.on('offlineFallback', ({ url }) => console.log('Hors-ligne :', url));
     *
     * @example <caption>Exemple 2 : Écouter l'activation</caption>
     * NSW.event.on('enabled', ({ mode }) => console.log('Mode actif :', mode));
     */
    static get event() {
        if (!NSW.#event) {
            NSW.#event = new NEvent();
        }
        return NSW.#event;
    }

    /**
     * Indique si l'API native `navigator.serviceWorker` est disponible dans le contexte actuel.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support natif</caption>
     * console.log(NSW.isNativeSupported);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NSW.isNativeSupported); // 'boolean'
     */
    static get isNativeSupported() {
        if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !navigator.serviceWorker) {
            return false;
        }
        if (typeof location !== 'undefined' && location.protocol === 'file:') {
            return false;
        }
        return Boolean(NEnv.isSecureContext);
    }

    /**
     * Indique si le code s'exécute à l'intérieur d'un `ServiceWorkerGlobalScope`.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le contexte Service Worker</caption>
     * console.log(NSW.isServiceWorkerScope);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NSW.isServiceWorkerScope); // 'boolean'
     */
    static get isServiceWorkerScope() {
        return (
            typeof ServiceWorkerGlobalScope !== 'undefined' &&
            typeof self !== 'undefined' &&
            self instanceof ServiceWorkerGlobalScope
        );
    }

    /**
     * Indique si `NSW` est actuellement activé.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état d'activation</caption>
     * console.log(NSW.isEnabled);
     *
     * @example <caption>Exemple 2 : Activer si inactif</caption>
     * if (!NSW.isEnabled) { await NSW.enable(); }
     */
    static get isEnabled() {
        return NSW.#enabled;
    }

    /**
     * Indique si le mode Monkey Patching (`fetch` + `XMLHttpRequest`) est actif.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le Monkey Patching</caption>
     * console.log(NSW.isMonkeyPatched);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NSW.isMonkeyPatched); // 'boolean'
     */
    static get isMonkeyPatched() {
        return NSW.#isMonkeyPatched;
    }

    /**
     * Retourne le mode de fonctionnement actuel : `'native-sw'`, `'worker-scope'`, `'monkey-patch'` ou `'inactive'`.
     *
     * @static
     * @readonly
     * @type {'native-sw'|'worker-scope'|'monkey-patch'|'inactive'}
     *
     * @example <caption>Exemple 1 : Lire le mode actif</caption>
     * console.log(NSW.mode);
     *
     * @example <caption>Exemple 2 : Vérifier la validité du mode</caption>
     * console.log(['native-sw', 'worker-scope', 'monkey-patch', 'inactive'].includes(NSW.mode)); // true
     */
    static get mode() {
        return NSW.#mode;
    }

    /**
     * Retourne le point d'entrée unique configuré pour les navigations de pages.
     *
     * @static
     * @readonly
     * @type {string|null}
     *
     * @example <caption>Exemple 1 : Consulter le point d'entrée</caption>
     * NSW.setEntryPoint('/index.html');
     * console.log(NSW.entryPoint); // '/index.html'
     *
     * @example <caption>Exemple 2 : Désactiver le point d'entrée</caption>
     * NSW.setEntryPoint(null);
     * console.log(NSW.entryPoint); // null
     */
    static get entryPoint() {
        return NSW.#entryPoint;
    }

    // =========================================================================
    // Méthodes publiques — Configuration, Point d'Entrée & Routes
    // =========================================================================

    /**
     * Configure les options de `NSW` (point d'entrée unique, stratégie par défaut, pré-cache, routes, script SW).
     *
     * @static
     * @method configure
     * @param {Object|string} [options={}] - Options de configuration (objet ou JSON).
     * @param {string} [options.swUrl] - URL du script Service Worker natif (ex: `'/sw.js'`).
     * @param {string} [options.scope='/'] - Scope du Service Worker.
     * @param {string|null} [options.entryPoint] - Point d'entrée unique pour les navigations.
     * @param {'cache-first'|'network-first'|'stale-while-revalidate'|'cache-only'|'network-only'} [options.defaultStrategy] - Stratégie par défaut.
     * @param {number} [options.defaultTtl] - TTL par défaut en secondes.
     * @param {boolean} [options.interceptAllGet] - Intercepter toutes les requêtes GET par défaut.
     * @param {Array<string>} [options.precache] - Liste d'URLs/fichiers à pré-cacher.
     * @param {Array<NSWRoute>} [options.routes] - Règles de routage à ajouter.
     * @param {Function} [options.shouldIntercept] - Prédicat personnalisé `(url, req) => boolean`.
     * @returns {typeof NSW} La classe `NSW` pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer point d'entrée et stratégie</caption>
     * NSW.configure({
     *     entryPoint: '/index.html',
     *     defaultStrategy: 'network-first',
     *     defaultTtl: 3600
     * });
     *
     * @example <caption>Exemple 2 : Configurer une liste de pré-cache</caption>
     * NSW.configure({
     *     precache: ['/index.html', '/assets/app.js', '/assets/logo.png']
     * });
     */
    static configure(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, null);
        if (!NJson.isPlainObject(opts)) {
            return NSW;
        }
        if (typeof opts.swUrl === 'string' && opts.swUrl.trim()) {
            NSW.#swUrl = opts.swUrl.trim();
        }
        if (typeof opts.scope === 'string' && opts.scope.trim()) {
            NSW.#scope = opts.scope.trim();
        }
        if (opts.entryPoint !== undefined) {
            NSW.setEntryPoint(opts.entryPoint);
        }
        if (typeof opts.defaultStrategy === 'string' && opts.defaultStrategy.trim()) {
            NSW.#defaultStrategy = opts.defaultStrategy.trim();
        }
        if (typeof opts.defaultTtl === 'number' && opts.defaultTtl >= 0) {
            NSW.#defaultTtl = opts.defaultTtl;
        }
        if (typeof opts.interceptAllGet === 'boolean') {
            NSW.#interceptAllGet = opts.interceptAllGet;
        }
        if (Array.isArray(opts.precache)) {
            for (let i = 0; i < opts.precache.length; i++) {
                const u = opts.precache[i];
                if (typeof u === 'string' && u.trim() && !NSW.#precacheUrls.includes(u.trim())) {
                    NSW.#precacheUrls.push(u.trim());
                }
            }
        }
        if (Array.isArray(opts.routes)) {
            for (let i = 0; i < opts.routes.length; i++) {
                NSW.addRoute(opts.routes[i]);
            }
        }
        if (typeof opts.shouldIntercept === 'function') {
            NSW.#shouldInterceptFn = opts.shouldIntercept;
        }
        return NSW;
    }

    /**
     * Définit le point d'entrée unique pour les navigations de pages.
     *
     * @static
     * @method setEntryPoint
     * @param {string|null} entryPointUrl - URL ou chemin du point d'entrée, ou `null` pour désactiver.
     * @returns {typeof NSW} La classe `NSW` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir '/index.html' comme point d'entrée</caption>
     * NSW.setEntryPoint('/index.html');
     * console.log(NSW.entryPoint); // '/index.html'
     *
     * @example <caption>Exemple 2 : Désactiver le point d'entrée</caption>
     * NSW.setEntryPoint(null);
     * console.log(NSW.entryPoint); // null
     */
    static setEntryPoint(entryPointUrl) {
        if (typeof entryPointUrl === 'string' && entryPointUrl.trim()) {
            NSW.#entryPoint = entryPointUrl.trim();
            if (!NSW.#precacheUrls.includes(NSW.#entryPoint)) {
                NSW.#precacheUrls.unshift(NSW.#entryPoint);
            }
        } else {
            NSW.#entryPoint = null;
        }
        return NSW;
    }

    /**
     * Ajoute une règle d'interception et de stratégie de cache.
     *
     * @static
     * @method addRoute
     * @param {NSWRoute|string} route - Définition de la règle (objet ou JSON).
     * @returns {typeof NSW} La classe `NSW` pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre en cache-first les fichiers statiques</caption>
     * NSW.addRoute({
     *     match: /\.(js|css|png|jpg|jpeg|webp|svg|woff2)$/i,
     *     strategy: 'cache-first',
     *     ttl: 86400
     * });
     *
     * @example <caption>Exemple 2 : Utiliser network-first sur les appels d'API</caption>
     * NSW.addRoute({
     *     match: '/api/',
     *     strategy: 'network-first',
     *     ttl: 600
     * });
     */
    static addRoute(route) {
        const r = NJson.isPlainObject(route) ? route : NJson.parse(route, null);
        if (!NJson.isPlainObject(r) || !r.match) {
            return NSW;
        }
        NSW.#routes.push({
            match: r.match,
            strategy: r.strategy || NSW.#defaultStrategy,
            ttl: typeof r.ttl === 'number' ? r.ttl : NSW.#defaultTtl,
            methods: Array.isArray(r.methods)
                ? r.methods.map((m) => String(m).toUpperCase())
                : ['GET'],
            tags: Array.isArray(r.tags) ? r.tags : []
        });
        return NSW;
    }

    /**
     * Supprime toutes les règles de routage personnalisées.
     *
     * @static
     * @method clearRoutes
     * @returns {typeof NSW} La classe `NSW` pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser les routes</caption>
     * NSW.clearRoutes();
     *
     * @example <caption>Exemple 2 : Chaîner avec une nouvelle route</caption>
     * NSW.clearRoutes().addRoute({ match: '/api/', strategy: 'network-first' });
     */
    static clearRoutes() {
        NSW.#routes = [];
        return NSW;
    }

    // =========================================================================
    // Méthodes publiques — Activation, Pré-cache & Monkey Patching
    // =========================================================================

    /**
     * Active `NSW` (Service Worker natif, portée `ServiceWorkerGlobalScope` ou Monkey Patching)
     * et pré-charge les ressources configurées.
     *
     * @static
     * @async
     * @method enable
     * @param {Object|string} [options={}] - Options de configuration et d'activation (objet ou JSON).
     * @returns {Promise<{ ok: boolean, mode: string, precachedCount: number, error: string|null }>} Résultat d'activation.
     *
     * @example <caption>Exemple 1 : Activer le mode hors-ligne complet</caption>
     * const res = await NSW.enable({
     *     entryPoint: '/index.html',
     *     precache: ['/index.html', '/main.js', '/style.css']
     * });
     * console.log(res.ok, res.mode);
     *
     * @example <caption>Exemple 2 : Activer avec un fichier sw.js dédié</caption>
     * const res2 = await NSW.enable({
     *     swUrl: '/sw.js',
     *     entryPoint: '/index.html'
     * });
     */
    static async enable(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        NSW.configure(opts);

        try {
            if (NSW.isServiceWorkerScope) {
                NSW.installServiceWorkerListeners();
                NSW.#enabled = true;
                NSW.#mode = 'worker-scope';
                const precachedCount = opts.autoPrecache === false
                    ? 0
                    : await NSW.precache(NSW.#precacheUrls);
                NSW.#emit('enabled', { mode: NSW.#mode, precachedCount });
                return { ok: true, mode: NSW.#mode, precachedCount, error: null };
            }

            let nativeRegistered = false;
            if (!opts.forceMonkeyPatch && NSW.#swUrl && NSW.isNativeSupported) {
                try {
                    NSW.#registration = await navigator.serviceWorker.register(NSW.#swUrl, {
                        scope: NSW.#scope,
                        type: 'module'
                    });
                    nativeRegistered = true;
                    NSW.#syncConfigToNativeSw();
                } catch (swErr) {
                    NLog.warn(`NSW.enable : Échec d'enregistrement du Service Worker "${NSW.#swUrl}". Bascule sur Monkey Patching.`, {
                        code: 'WARN_SW_REGISTER_FALLBACK',
                        swUrl: NSW.#swUrl,
                        error: swErr?.message
                    });
                    nativeRegistered = false;
                }
            }

            if (!nativeRegistered || opts.monkeyPatch !== false) {
                NSW.enableMonkeyPatch();
            }

            NSW.#enabled = true;
            NSW.#mode = nativeRegistered ? 'native-sw' : 'monkey-patch';

            const precachedCount = opts.autoPrecache === false
                ? 0
                : await NSW.precache(NSW.#precacheUrls);

            NSW.#emit('enabled', { mode: NSW.#mode, precachedCount });
            return {
                ok: true,
                mode: NSW.#mode,
                precachedCount,
                error: null
            };
        } catch (err) {
            NLog.error('NSW.enable : Erreur lors de l\'activation.', {
                code: 'ERR_SW_ENABLE',
                error: err?.message
            });
            return {
                ok: false,
                mode: NSW.#mode,
                precachedCount: 0,
                error: err?.message || 'Erreur lors de l\'activation de NSW.'
            };
        }
    }

    /**
     * Désactive `NSW`, restaure `fetch` et `XMLHttpRequest`, et désenregistre optionnellement le Service Worker natif.
     *
     * @static
     * @async
     * @method disable
     * @param {Object|string} [options={}] - Options (`{ unregisterNative: false }`).
     * @returns {Promise<boolean>} `true` une fois désactivé.
     *
     * @example <caption>Exemple 1 : Désactiver l'interception</caption>
     * await NSW.disable();
     * console.log(NSW.isEnabled); // false
     *
     * @example <caption>Exemple 2 : Désactiver et désenregistrer le Service Worker natif</caption>
     * await NSW.disable({ unregisterNative: true });
     */
    static async disable(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        NSW.disableMonkeyPatch();

        if ((opts.unregisterNative || opts.unregister) && NSW.#registration && typeof NSW.#registration.unregister === 'function') {
            try {
                await NSW.#registration.unregister();
                NSW.#registration = null;
            } catch {
                // Ignore
            }
        }

        NSW.#enabled = false;
        NSW.#mode = 'inactive';
        NSW.#emit('disabled', {});
        return true;
    }

    /**
     * Installe le Monkey Patching sur `globalThis.fetch` et `globalThis.XMLHttpRequest`.
     *
     * @static
     * @method enableMonkeyPatch
     * @returns {boolean} `true` si le Monkey Patching est actif.
     *
     * @example <caption>Exemple 1 : Activer explicitement le Monkey Patching</caption>
     * NSW.enableMonkeyPatch();
     * console.log(NSW.isMonkeyPatched); // true
     *
     * @example <caption>Exemple 2 : Appel idempotent</caption>
     * NSW.enableMonkeyPatch();
     * NSW.enableMonkeyPatch();
     * console.log(NSW.isMonkeyPatched); // true
     */
    static enableMonkeyPatch() {
        if (NSW.#isMonkeyPatched) {
            return true;
        }

        if (typeof globalThis !== 'undefined' && typeof globalThis.fetch === 'function') {
            NSW.#originalFetch = globalThis.fetch.bind(globalThis);

            globalThis.fetch = async function patchedNLibFetch(input, init = {}) {
                if (!NSW.#enabled) {
                    return await NSW.#originalFetch(input, init);
                }
                return await NSW.#handlePatchedFetch(input, init);
            };
        }

        if (typeof globalThis !== 'undefined' && typeof globalThis.XMLHttpRequest === 'function') {
            const Proto = globalThis.XMLHttpRequest.prototype;
            NSW.#originalXhr = {
                open: Proto.open,
                send: Proto.send,
                setRequestHeader: Proto.setRequestHeader
            };

            Proto.open = function patchedXhrOpen(method, url, async = true, user, password) {
                this.__nlibXhrMeta = {
                    method: String(method || 'GET').toUpperCase(),
                    url: String(url || ''),
                    async: async !== false,
                    headers: {}
                };
                return NSW.#originalXhr.open.call(this, method, url, async, user, password);
            };

            Proto.setRequestHeader = function patchedXhrSetHeader(name, value) {
                if (this.__nlibXhrMeta && name) {
                    this.__nlibXhrMeta.headers[String(name).toLowerCase()] = String(value);
                }
                return NSW.#originalXhr.setRequestHeader.call(this, name, value);
            };

            Proto.send = function patchedXhrSend(body) {
                const meta = this.__nlibXhrMeta;
                if (
                    !NSW.#enabled ||
                    !meta ||
                    !meta.async ||
                    meta.method !== 'GET' ||
                    !NSW.#shouldIntercept(meta.url, { method: meta.method, headers: meta.headers })
                ) {
                    return NSW.#originalXhr.send.call(this, body);
                }

                NSW
                    .handleRequest(meta.url, {
                        method: meta.method,
                        headers: meta.headers
                    })
                    .then(async (response) => {
                        if (!response) {
                            return NSW.#originalXhr.send.call(this, body);
                        }
                        await NSW.#fulfillXhrWithResponse(this, response);
                    })
                    .catch(() => {
                        NSW.#originalXhr.send.call(this, body);
                    });
            };
        }

        NSW.#isMonkeyPatched = true;
        return true;
    }

    /**
     * Désactive le Monkey Patching et restaure `globalThis.fetch` et `XMLHttpRequest.prototype`.
     *
     * @static
     * @method disableMonkeyPatch
     * @returns {boolean} `true` une fois restauré.
     *
     * @example <caption>Exemple 1 : Désactiver le Monkey Patching</caption>
     * NSW.disableMonkeyPatch();
     * console.log(NSW.isMonkeyPatched); // false
     *
     * @example <caption>Exemple 2 : Appel sûr même si inactif</caption>
     * console.log(NSW.disableMonkeyPatch()); // true
     */
    static disableMonkeyPatch() {
        if (!NSW.#isMonkeyPatched) {
            return true;
        }

        if (NSW.#originalFetch && typeof globalThis !== 'undefined') {
            globalThis.fetch = NSW.#originalFetch;
            NSW.#originalFetch = null;
        }

        if (NSW.#originalXhr && typeof globalThis !== 'undefined' && typeof globalThis.XMLHttpRequest === 'function') {
            const Proto = globalThis.XMLHttpRequest.prototype;
            Proto.open = NSW.#originalXhr.open;
            Proto.send = NSW.#originalXhr.send;
            Proto.setRequestHeader = NSW.#originalXhr.setRequestHeader;
            NSW.#originalXhr = null;
        }

        NSW.#isMonkeyPatched = false;
        return true;
    }

    /**
     * Télécharge et met en cache une liste d'URLs pour le mode hors-ligne.
     *
     * @static
     * @async
     * @method precache
     * @param {Array<string>} [urls=NSW.#precacheUrls] - Liste d'URLs à pré-cacher.
     * @param {Object|string} [options={}] - Options (`{ ttl: 0, forceRefresh: false }`).
     * @returns {Promise<number>} Nombre de ressources mises en cache avec succès.
     *
     * @example <caption>Exemple 1 : Pré-cacher les fichiers essentiels</caption>
     * const count = await NSW.precache(['/index.html', '/app.js', '/logo.png']);
     * console.log(`${count} fichiers prêts`);
     *
     * @example <caption>Exemple 2 : Forcer le rafraîchissement</caption>
     * await NSW.precache(['/index.html'], { forceRefresh: true });
     */
    static async precache(urls = NSW.#precacheUrls, options = {}) {
        if (!Array.isArray(urls) || urls.length === 0) {
            return 0;
        }
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});

        let successCount = 0;
        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            if (typeof url !== 'string' || !url.trim()) {
                continue;
            }
            const cleanUrl = url.trim();
            if (!NSW.#precacheUrls.includes(cleanUrl)) {
                NSW.#precacheUrls.push(cleanUrl);
            }

            const data = await NCache.cacheUrl(cleanUrl, {
                ttl: opts.ttl ?? NSW.#defaultTtl,
                forceRefresh: Boolean(opts.forceRefresh),
                tags: ['__precache__']
            });

            if (data !== null) {
                successCount++;
            }
        }

        NSW.#emit('precache', { total: urls.length, cached: successCount });
        return successCount;
    }

    // =========================================================================
    // Méthodes publiques — Interception, Résolution de Fichiers & Scope SW
    // =========================================================================

    /**
     * Traite une requête (URL ou `Request`) selon les routes, le point d'entrée unique,
     * les stratégies de cache (`NCache`) et les fichiers locaux (`NFile`).
     *
     * @static
     * @async
     * @method handleRequest
     * @param {string|Request} requestOrUrl - URL ou instance `Request`.
     * @param {Object|string} [init={}] - Options de la requête (`{ method, headers, mode, strategy, ttl }`).
     * @returns {Promise<Response|Object|null>} Instance `Response` ou objet compatible.
     *
     * @example <caption>Exemple 1 : Résoudre une requête avec repli cache</caption>
     * const response = await NSW.handleRequest('/api/items', { strategy: 'network-first' });
     * console.log(response?.status);
     *
     * @example <caption>Exemple 2 : Résoudre une navigation via le point d'entrée</caption>
     * NSW.setEntryPoint('/index.html');
     * const navRes = await NSW.handleRequest('/dashboard/settings', { mode: 'navigate' });
     */
    static async handleRequest(requestOrUrl, init = {}) {
        const initOpts = NJson.isPlainObject(init) ? init : NJson.parse(init, {});
        const parsed = NSW.#parseRequestInput(requestOrUrl, initOpts);
        if (!parsed.url) {
            return null;
        }

        const route = NSW.#matchRoute(parsed.url, parsed);
        const strategy = initOpts.strategy || route?.strategy || NSW.#defaultStrategy;
        const ttl = initOpts.ttl ?? route?.ttl ?? NSW.#defaultTtl;
        const tags = route?.tags || [];

        NSW.#emit('intercept', {
            url: parsed.url,
            method: parsed.method,
            strategy,
            isNavigation: parsed.isNavigation
        });

        if (parsed.isNavigation && NSW.#entryPoint) {
            return await NSW.#handleNavigationWithEntryPoint(parsed, strategy, ttl);
        }

        switch (strategy) {
            case 'cache-only':
                return await NSW.#strategyCacheOnly(parsed.url);

            case 'network-only':
                return await NSW.#strategyNetworkOnly(parsed);

            case 'cache-first':
                return await NSW.#strategyCacheFirst(parsed, ttl, tags);

            case 'stale-while-revalidate':
                return await NSW.#strategyStaleWhileRevalidate(parsed, ttl, tags);

            case 'network-first':
            default:
                return await NSW.#strategyNetworkFirst(parsed, ttl, tags);
        }
    }

    /**
     * Résout une URL ou un chemin de fichier en Data URL exploitable hors-ligne
     * via `NCache`, `NFile` ou le réseau.
     *
     * @static
     * @async
     * @method resolveFileUrl
     * @param {string} urlOrPath - URL ou chemin de fichier local.
     * @param {Object|string} [options={}] - Options (`{ ttl: 0, forceRefresh: false }`).
     * @returns {Promise<string>} Data URL ou l'URL d'origine en repli.
     *
     * @example <caption>Exemple 1 : Obtenir une URL hors-ligne pour une image</caption>
     * const src = await NSW.resolveFileUrl('/assets/logo.png');
     * console.log(typeof src); // 'string'
     *
     * @example <caption>Exemple 2 : Résoudre un fichier enregistré dans NFile</caption>
     * await NFile.writeText('local/hello.txt', 'Contenu local');
     * const fileUrl = await NSW.resolveFileUrl('local/hello.txt');
     * console.log(fileUrl.startsWith('data:')); // true
     */
    static async resolveFileUrl(urlOrPath, options = {}) {
        if (typeof urlOrPath !== 'string' || !urlOrPath.trim()) {
            return '';
        }
        const target = urlOrPath.trim();
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});

        try {
            if (!opts.forceRefresh) {
                const cachedDataUrl = await NCache.matchUrl(target, { format: 'dataUrl' });
                if (cachedDataUrl) {
                    return cachedDataUrl;
                }
            }

            if (await NFile.exists(target)) {
                const fileDataUrl = await NFile.readDataUrl(target);
                if (fileDataUrl) {
                    return fileDataUrl;
                }
            }

            const fetchedDataUrl = await NCache.cacheUrl(target, {
                ttl: opts.ttl ?? NSW.#defaultTtl,
                forceRefresh: Boolean(opts.forceRefresh),
                format: 'dataUrl'
            });

            return fetchedDataUrl || target;
        } catch {
            return target;
        }
    }

    /**
     * Attache les écouteurs standards (`install`, `activate`, `fetch`, `message`)
     * dans un `ServiceWorkerGlobalScope`.
     *
     * @static
     * @method installServiceWorkerListeners
     * @returns {boolean} `true` si les écouteurs ont été attachés.
     *
     * @example <caption>Exemple 1 : Dans un fichier sw.js dédié</caption>
     * NSW.configure({ entryPoint: '/index.html', precache: ['/index.html', '/app.js'] });
     * NSW.installServiceWorkerListeners();
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NSW.installServiceWorkerListeners()); // 'boolean'
     */
    static installServiceWorkerListeners() {
        if (NSW.#isWorkerScopeAttached || typeof self === 'undefined' || typeof self.addEventListener !== 'function') {
            return false;
        }

        self.addEventListener('install', (event) => {
            if (typeof self.skipWaiting === 'function') {
                self.skipWaiting();
            }
            if (typeof event.waitUntil === 'function') {
                event.waitUntil(NSW.precache(NSW.#precacheUrls));
            }
        });

        self.addEventListener('activate', (event) => {
            if (self.clients && typeof self.clients.claim === 'function' && typeof event.waitUntil === 'function') {
                event.waitUntil(self.clients.claim());
            }
        });

        self.addEventListener('fetch', (event) => {
            const req = event.request;
            if (!req || req.method !== 'GET') {
                return;
            }
            const parsed = NSW.#parseRequestInput(req, {});
            if (!NSW.#shouldIntercept(parsed.url, parsed)) {
                return;
            }
            if (typeof event.respondWith === 'function') {
                event.respondWith(
                    NSW.handleRequest(req).then((res) => {
                        if (res) return res;
                        return fetch(req);
                    })
                );
            }
        });

        self.addEventListener('message', (event) => {
            const data = event?.data;
            if (!data || typeof data !== 'object') {
                return;
            }
            if (data.type === 'NLIB_SW_CONFIG' && data.config) {
                NSW.configure(data.config);
                if (Array.isArray(data.config.precache) && data.config.precache.length > 0) {
                    NSW.precache(data.config.precache);
                }
            }
        });

        NSW.#isWorkerScopeAttached = true;
        return true;
    }

    /**
     * Désactive le Monkey Patching, réinitialise la configuration et libère le bus d'événements.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser NSW</caption>
     * NSW.destroy();
     * console.log(NSW.isEnabled); // false
     *
     * @example <caption>Exemple 2 : Nettoyage en fin de cycle</caption>
     * NSW.destroy();
     * console.log(NSW.mode); // 'inactive'
     */
    static destroy() {
        NSW.disableMonkeyPatch();
        NSW.#enabled = false;
        NSW.#mode = 'inactive';
        NSW.#swUrl = null;
        NSW.#scope = '/';
        NSW.#entryPoint = null;
        NSW.#defaultStrategy = 'network-first';
        NSW.#defaultTtl = 0;
        NSW.#interceptAllGet = true;
        NSW.#precacheUrls = [];
        NSW.#routes = [];
        NSW.#shouldInterceptFn = null;
        NSW.#registration = null;
        NSW.#event?.clear?.();
        NSW.#event = null;
    }

    // =========================================================================
    // Méthodes privées — Stratégies de Cache, Point d'Entrée & Monkey Patching
    // =========================================================================

    /**
     * Gère les navigations de pages avec repli sur le point d'entrée unique (`#entryPoint`).
     *
     * @static
     * @private
     * @async
     * @method #handleNavigationWithEntryPoint
     * @param {Object} parsed - Requête analysée.
     * @param {string} strategy - Stratégie active.
     * @param {number} ttl - TTL en secondes.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Navigation avec cache-first</caption>
     * // await NSW.#handleNavigationWithEntryPoint(parsed, 'cache-first', 0);
     *
     * @example <caption>Exemple 2 : Navigation hors-ligne</caption>
     * // await NSW.#handleNavigationWithEntryPoint(parsed, 'network-first', 60);
     */
    static async #handleNavigationWithEntryPoint(parsed, strategy, ttl) {
        const entryUrl = NSW.#entryPoint;

        if (NEnv.isOffline || strategy === 'cache-first' || strategy === 'cache-only') {
            const cachedEntry = await NSW.#readCachedOrFileResponse(entryUrl);
            if (cachedEntry) {
                NSW.#emit('offlineFallback', { url: parsed.url, entryPoint: entryUrl });
                return cachedEntry;
            }
        }

        try {
            const netRes = await NSW.#performNetworkFetch(parsed.url, parsed);
            if (netRes && netRes.ok) {
                await NCache.putResponse(parsed.url, netRes.clone ? netRes.clone() : netRes.data, { ttl });
                return netRes;
            }
        } catch {
            // Repli sur le cache ci-dessous
        }

        const cachedExact = await NSW.#readCachedOrFileResponse(parsed.url);
        if (cachedExact) {
            return cachedExact;
        }

        const cachedEntryPoint = await NSW.#readCachedOrFileResponse(entryUrl);
        if (cachedEntryPoint) {
            NSW.#emit('offlineFallback', { url: parsed.url, entryPoint: entryUrl });
            return cachedEntryPoint;
        }

        return NSW.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Stratégie `cache-first` : cherche dans le cache ou les fichiers locaux, sinon réseau puis mise en cache.
     *
     * @static
     * @private
     * @async
     * @method #strategyCacheFirst
     * @param {Object} parsed - Requête analysée.
     * @param {number} ttl - TTL en secondes.
     * @param {Array<string>} tags - Tags de cache.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Lecture cache-first</caption>
     * // await NSW.#strategyCacheFirst(parsed, 3600, []);
     *
     * @example <caption>Exemple 2 : Avec tags</caption>
     * // await NSW.#strategyCacheFirst(parsed, 3600, ['assets']);
     */
    static async #strategyCacheFirst(parsed, ttl, tags) {
        const cached = await NSW.#readCachedOrFileResponse(parsed.url);
        if (cached) {
            return cached;
        }
        return await NSW.#fetchAndCache(parsed, ttl, tags);
    }

    /**
     * Stratégie `network-first` : interroge le réseau et met à jour le cache, avec repli sur le cache.
     *
     * @static
     * @private
     * @async
     * @method #strategyNetworkFirst
     * @param {Object} parsed - Requête analysée.
     * @param {number} ttl - TTL en secondes.
     * @param {Array<string>} tags - Tags de cache.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Lecture network-first</caption>
     * // await NSW.#strategyNetworkFirst(parsed, 600, []);
     *
     * @example <caption>Exemple 2 : Avec tags</caption>
     * // await NSW.#strategyNetworkFirst(parsed, 600, ['api']);
     */
    static async #strategyNetworkFirst(parsed, ttl, tags) {
        if (!NEnv.isOffline) {
            try {
                const netRes = await NSW.#performNetworkFetch(parsed.url, parsed);
                if (netRes && netRes.ok) {
                    await NCache.putResponse(
                        parsed.url,
                        typeof netRes.clone === 'function' ? netRes.clone() : netRes,
                        { ttl, tags }
                    );
                    return netRes;
                }
            } catch {
                // Repli sur le cache ci-dessous
            }
        }

        const cached = await NSW.#readCachedOrFileResponse(parsed.url);
        if (cached) {
            NSW.#emit('offlineFallback', { url: parsed.url });
            return cached;
        }

        return NSW.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Stratégie `stale-while-revalidate` : sert immédiatement le cache tout en rafraîchissant en arrière-plan.
     *
     * @static
     * @private
     * @async
     * @method #strategyStaleWhileRevalidate
     * @param {Object} parsed - Requête analysée.
     * @param {number} ttl - TTL en secondes.
     * @param {Array<string>} tags - Tags de cache.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Réponse immédiate depuis le cache</caption>
     * // await NSW.#strategyStaleWhileRevalidate(parsed, 300, []);
     *
     * @example <caption>Exemple 2 : Sans entrée en cache</caption>
     * // await NSW.#strategyStaleWhileRevalidate(parsed, 300, ['catalog']);
     */
    static async #strategyStaleWhileRevalidate(parsed, ttl, tags) {
        const cached = await NSW.#readCachedOrFileResponse(parsed.url);
        const networkPromise = NSW.#fetchAndCache(parsed, ttl, tags);

        if (cached) {
            return cached;
        }
        return await networkPromise;
    }

    /**
     * Stratégie `cache-only` : lit uniquement depuis `NCache` ou `NFile`.
     *
     * @static
     * @private
     * @async
     * @method #strategyCacheOnly
     * @param {string} url - URL recherchée.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Lecture en cache</caption>
     * // await NSW.#strategyCacheOnly('/api/items');
     *
     * @example <caption>Exemple 2 : Ressource absente</caption>
     * // await NSW.#strategyCacheOnly('/inconnu'); // 503 offline
     */
    static async #strategyCacheOnly(url) {
        const cached = await NSW.#readCachedOrFileResponse(url);
        return cached || NSW.#createOfflineErrorResponse(url);
    }

    /**
     * Stratégie `network-only` : interroge uniquement le réseau sans utiliser le cache.
     *
     * @static
     * @private
     * @async
     * @method #strategyNetworkOnly
     * @param {Object} parsed - Requête analysée.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Requête réseau directe</caption>
     * // await NSW.#strategyNetworkOnly(parsed);
     *
     * @example <caption>Exemple 2 : Repli hors-ligne 503 en cas d'échec</caption>
     * // await NSW.#strategyNetworkOnly(parsed);
     */
    static async #strategyNetworkOnly(parsed) {
        try {
            const netRes = await NSW.#performNetworkFetch(parsed.url, parsed);
            return netRes || NSW.#createOfflineErrorResponse(parsed.url);
        } catch {
            return NSW.#createOfflineErrorResponse(parsed.url);
        }
    }

    /**
     * Exécute la requête réseau et enregistre la réponse dans `NCache`.
     *
     * @static
     * @private
     * @async
     * @method #fetchAndCache
     * @param {Object} parsed - Requête analysée.
     * @param {number} ttl - TTL en secondes.
     * @param {Array<string>} tags - Tags de cache.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Mise en cache réseau</caption>
     * // await NSW.#fetchAndCache(parsed, 3600, []);
     *
     * @example <caption>Exemple 2 : Repli sur cache en cas d'erreur</caption>
     * // await NSW.#fetchAndCache(parsed, 3600, ['api']);
     */
    static async #fetchAndCache(parsed, ttl, tags) {
        try {
            const netRes = await NSW.#performNetworkFetch(parsed.url, parsed);
            if (netRes && netRes.ok) {
                await NCache.putResponse(
                    parsed.url,
                    typeof netRes.clone === 'function' ? netRes.clone() : netRes,
                    { ttl, tags }
                );
                return netRes;
            }
        } catch {
            // Repli sur cache éventuel
        }

        const cached = await NSW.#readCachedOrFileResponse(parsed.url);
        return cached || NSW.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Cherche une réponse dans `NCache` ou dans `NFile`.
     *
     * @static
     * @private
     * @async
     * @method #readCachedOrFileResponse
     * @param {string} url - URL ou chemin.
     * @returns {Promise<Response|Object|null>} Réponse trouvée ou `null`.
     *
     * @example <caption>Exemple 1 : Lecture depuis NCache</caption>
     * // await NSW.#readCachedOrFileResponse('/index.html');
     *
     * @example <caption>Exemple 2 : Lecture depuis NFile</caption>
     * // await NSW.#readCachedOrFileResponse('local/config.json');
     */
    static async #readCachedOrFileResponse(url) {
        if (!url) {
            return null;
        }

        const cachedRes = await NCache.matchUrl(url, { format: 'response' });
        if (cachedRes) {
            return cachedRes;
        }

        const cleanPath = url.split('?')[0].split('#')[0];
        if (await NFile.exists(cleanPath)) {
            const fileRead = await NFile.read(cleanPath, { format: 'bytes' });
            if (fileRead.ok && fileRead.data) {
                return NSW.#buildResponse(fileRead.data, 200, {
                    'content-type': fileRead.mimeType || NFile.getMimeType(cleanPath)
                });
            }
        }

        return null;
    }

    /**
     * Exécute un appel réseau réel sans repasser par le Monkey Patch de `fetch`.
     *
     * @static
     * @private
     * @async
     * @method #performNetworkFetch
     * @param {string} url - URL cible.
     * @param {Object} parsed - Détails de la requête.
     * @returns {Promise<Response|Object|null>} Réponse réseau ou `null`.
     *
     * @example <caption>Exemple 1 : Appel réseau direct</caption>
     * // await NSW.#performNetworkFetch('/api/data', parsed);
     *
     * @example <caption>Exemple 2 : Fallback via NNetwork</caption>
     * // await NSW.#performNetworkFetch('/api/data', parsed);
     */
    static async #performNetworkFetch(url, parsed) {
        const fetchFn = NSW.#originalFetch || (typeof globalThis !== 'undefined' ? globalThis.fetch : null);
        if (typeof fetchFn === 'function') {
            return await fetchFn(parsed.rawInput || url, parsed.rawInit);
        }

        const netRes = await NNetwork.get(url, {
            headers: parsed.headers,
            responseType: 'arraybuffer'
        });

        if (!netRes || !netRes.ok) {
            return null;
        }

        return NSW.#buildResponse(netRes.data, netRes.status || 200, netRes.headers || {});
    }

    /**
     * Intercepte un appel à `globalThis.fetch` lorsque le Monkey Patching est actif.
     *
     * @static
     * @private
     * @async
     * @method #handlePatchedFetch
     * @param {string|Request} input - Entrée passée à `fetch`.
     * @param {Object} [init={}] - Options passées à `fetch`.
     * @returns {Promise<Response|Object>} Réponse interceptée ou réseau.
     *
     * @example <caption>Exemple 1 : Requête interceptée</caption>
     * // await NSW.#handlePatchedFetch('/api/items', {});
     *
     * @example <caption>Exemple 2 : Requête passante</caption>
     * // await NSW.#handlePatchedFetch('data:text/plain,ok', {});
     */
    static async #handlePatchedFetch(input, init = {}) {
        const parsed = NSW.#parseRequestInput(input, init);
        if (!NSW.#shouldIntercept(parsed.url, parsed)) {
            return await NSW.#originalFetch(input, init);
        }

        const handled = await NSW.handleRequest(input, init);
        if (handled) {
            return handled;
        }

        return await NSW.#originalFetch(input, init);
    }

    /**
     * Alimente une instance `XMLHttpRequest` interceptée avec une `Response`.
     *
     * @static
     * @private
     * @async
     * @method #fulfillXhrWithResponse
     * @param {XMLHttpRequest} xhr - Instance XHR.
     * @param {Response|Object} response - Réponse résolue.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Réponse texte</caption>
     * // await NSW.#fulfillXhrWithResponse(xhr, response);
     *
     * @example <caption>Exemple 2 : Réponse JSON</caption>
     * // await NSW.#fulfillXhrWithResponse(xhr, jsonResponse);
     */
    static async #fulfillXhrWithResponse(xhr, response) {
        let bytes;
        const status = response.status || 200;
        const headers = {};

        if (typeof Response !== 'undefined' && response instanceof Response) {
            response.headers?.forEach((v, k) => {
                headers[k.toLowerCase()] = v;
            });
            const buf = await response.clone().arrayBuffer();
            bytes = new Uint8Array(buf);
        } else {
            Object.assign(headers, response.headers || {});
            bytes = await NFile.toUint8Array(response.data);
        }

        const mimeType = headers['content-type'] || 'application/octet-stream';
        const respType = xhr.responseType || '';
        let responseValue;

        if (respType === 'arraybuffer') {
            responseValue = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        } else if (respType === 'blob') {
            responseValue = await NFile.toBlob(bytes, mimeType);
        } else if (respType === 'json') {
            const text = await NFile.toText(bytes);
            responseValue = NJson.parse(text, null);
        } else {
            responseValue = await NFile.toText(bytes);
        }

        const rawHeadersStr = Object.entries(headers)
            .map(([k, v]) => `${k}: ${v}`)
            .join('\r\n');

        try {
            Object.defineProperty(xhr, 'readyState', { value: 4, configurable: true });
            Object.defineProperty(xhr, 'status', { value: status, configurable: true });
            Object.defineProperty(xhr, 'statusText', { value: status >= 200 && status < 300 ? 'OK' : 'Offline', configurable: true });
            Object.defineProperty(xhr, 'response', { value: responseValue, configurable: true });
            if (!respType || respType === 'text') {
                Object.defineProperty(xhr, 'responseText', { value: String(responseValue ?? ''), configurable: true });
            }
            xhr.getAllResponseHeaders = () => rawHeadersStr;
            xhr.getResponseHeader = (name) => headers[String(name || '').toLowerCase()] || null;
        } catch {
            // Ignore si certaines propriétés sont verrouillées
        }

        if (typeof xhr.onreadystatechange === 'function') {
            xhr.onreadystatechange(new Event('readystatechange'));
        }
        if (typeof xhr.onload === 'function') {
            xhr.onload(new ProgressEvent('load', { loaded: bytes.byteLength, total: bytes.byteLength, lengthComputable: true }));
        }
        if (typeof xhr.dispatchEvent === 'function') {
            xhr.dispatchEvent(new Event('readystatechange'));
            xhr.dispatchEvent(new Event('load'));
            xhr.dispatchEvent(new Event('loadend'));
        }
    }

    /**
     * Analyse une entrée `fetch` (`string`, `URL` ou `Request`) et ses options `init`.
     *
     * @static
     * @private
     * @method #parseRequestInput
     * @param {any} input - Entrée.
     * @param {Object} [init={}] - Options.
     * @returns {{ url: string, method: string, headers: Object, mode: string, isNavigation: boolean, rawInput: any, rawInit: Object }}
     *
     * @example <caption>Exemple 1 : Chaîne URL</caption>
     * // NSW.#parseRequestInput('/api/items', { method: 'GET' });
     *
     * @example <caption>Exemple 2 : Navigation</caption>
     * // NSW.#parseRequestInput('/dashboard', { mode: 'navigate' });
     */
    static #parseRequestInput(input, init = {}) {
        let url = '';
        let method = 'GET';
        let mode = init?.mode || '';
        const headers = {};

        if (typeof input === 'string') {
            url = input.trim();
        } else if (typeof URL !== 'undefined' && input instanceof URL) {
            url = input.href;
        } else if (input && typeof input === 'object') {
            url = String(input.url || '');
            if (input.method) method = String(input.method).toUpperCase();
            if (input.mode && !mode) mode = input.mode;
            if (input.headers && typeof input.headers.forEach === 'function') {
                input.headers.forEach((v, k) => {
                    headers[k.toLowerCase()] = v;
                });
            }
        }

        if (init?.method) {
            method = String(init.method).toUpperCase();
        }
        if (init?.headers) {
            if (typeof init.headers.forEach === 'function') {
                init.headers.forEach((v, k) => {
                    headers[k.toLowerCase()] = v;
                });
            } else if (typeof init.headers === 'object') {
                for (const [k, v] of Object.entries(init.headers)) {
                    headers[k.toLowerCase()] = String(v);
                }
            }
        }

        const accept = headers['accept'] || '';
        const cleanPath = url.split('?')[0].split('#')[0];
        const ext = NFile.getExtension(cleanPath);
        const isNavigation =
            mode === 'navigate' ||
            accept.includes('text/html') ||
            (method === 'GET' && !ext && !cleanPath.includes('/api/'));

        return {
            url,
            method,
            headers,
            mode,
            isNavigation,
            rawInput: input,
            rawInit: init
        };
    }

    /**
     * Détermine si une requête doit être interceptée par `NSW`.
     *
     * @static
     * @private
     * @method #shouldIntercept
     * @param {string} url - URL de la requête.
     * @param {Object} parsed - Métadonnées de la requête.
     * @returns {boolean} `true` si la requête doit être interceptée.
     *
     * @example <caption>Exemple 1 : URL GET classique</caption>
     * // NSW.#shouldIntercept('/api/data', { method: 'GET' }); // true
     *
     * @example <caption>Exemple 2 : URL data: ignorée</caption>
     * // NSW.#shouldIntercept('data:text/plain,ok', { method: 'GET' }); // false
     */
    static #shouldIntercept(url, parsed) {
        if (!url || url.startsWith('data:') || url.startsWith('blob:')) {
            return false;
        }
        if (typeof NSW.#shouldInterceptFn === 'function') {
            try {
                return Boolean(NSW.#shouldInterceptFn(url, parsed));
            } catch {
                return false;
            }
        }
        if (NSW.#matchRoute(url, parsed)) {
            return true;
        }
        if (parsed.method !== 'GET') {
            return false;
        }
        return NSW.#interceptAllGet;
    }

    /**
     * Trouve la première règle de route correspondant à l'URL et à la méthode.
     *
     * @static
     * @private
     * @method #matchRoute
     * @param {string} url - URL à tester.
     * @param {Object} parsed - Métadonnées de la requête.
     * @returns {NSWRoute|null} Règle correspondante ou `null`.
     *
     * @example <caption>Exemple 1 : Correspondance par préfixe</caption>
     * // NSW.#matchRoute('/api/users', { method: 'GET' });
     *
     * @example <caption>Exemple 2 : Aucune règle correspondante</caption>
     * // NSW.#matchRoute('/autre', { method: 'GET' }); // null
     */
    static #matchRoute(url, parsed) {
        for (let i = 0; i < NSW.#routes.length; i++) {
            const route = NSW.#routes[i];
            if (Array.isArray(route.methods) && !route.methods.includes(parsed.method)) {
                continue;
            }
            const matcher = route.match;
            if (matcher instanceof RegExp && matcher.test(url)) {
                return route;
            }
            if (typeof matcher === 'function') {
                try {
                    if (matcher(url, parsed)) return route;
                } catch {
                    // Ignore
                }
            }
            if (typeof matcher === 'string') {
                if (matcher.startsWith('.') && url.split('?')[0].toLowerCase().endsWith(matcher.toLowerCase())) {
                    return route;
                }
                if (url.includes(matcher)) {
                    return route;
                }
            }
        }
        return null;
    }

    /**
     * Synchronise la configuration actuelle vers le Service Worker natif via `postMessage`.
     *
     * @static
     * @private
     * @method #syncConfigToNativeSw
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Synchronisation après enregistrement</caption>
     * // NSW.#syncConfigToNativeSw();
     *
     * @example <caption>Exemple 2 : Sans enregistrement actif</caption>
     * // NSW.#syncConfigToNativeSw();
     */
    static #syncConfigToNativeSw() {
        const sw = NSW.#registration?.active || NSW.#registration?.waiting || NSW.#registration?.installing;
        if (sw && typeof sw.postMessage === 'function') {
            try {
                sw.postMessage({
                    type: 'NLIB_SW_CONFIG',
                    config: {
                        entryPoint: NSW.#entryPoint,
                        defaultStrategy: NSW.#defaultStrategy,
                        defaultTtl: NSW.#defaultTtl,
                        interceptAllGet: NSW.#interceptAllGet,
                        precache: NSW.#precacheUrls
                    }
                });
            } catch {
                // Ignore
            }
        }
    }

    /**
     * Construit un objet `Response` (ou objet compatible) à partir d'octets, d'un statut et d'en-têtes.
     *
     * @static
     * @private
     * @method #buildResponse
     * @param {Uint8Array} bytes - Octets.
     * @param {number} [status=200] - Code HTTP.
     * @param {Object} [headers={}] - En-têtes.
     * @returns {Response|Object} Réponse construite.
     *
     * @example <caption>Exemple 1 : Réponse 200</caption>
     * // NSW.#buildResponse(bytes, 200, { 'content-type': 'text/plain' });
     *
     * @example <caption>Exemple 2 : Réponse 503</caption>
     * // NSW.#buildResponse(bytes, 503, {});
     */
    static #buildResponse(bytes, status = 200, headers = {}) {
        if (typeof Response !== 'undefined') {
            return new Response(bytes, { status, headers });
        }
        return {
            ok: status >= 200 && status < 300,
            status,
            headers,
            data: bytes
        };
    }

    /**
     * Construit une réponse d'erreur hors-ligne standardisée (503 Service Unavailable).
     *
     * @static
     * @private
     * @method #createOfflineErrorResponse
     * @param {string} url - URL en échec.
     * @returns {Response|Object} Réponse 503.
     *
     * @example <caption>Exemple 1 : Réponse 503 JSON</caption>
     * // NSW.#createOfflineErrorResponse('/api/items');
     *
     * @example <caption>Exemple 2 : URL page</caption>
     * // NSW.#createOfflineErrorResponse('/dashboard');
     */
    static #createOfflineErrorResponse(url) {
        const payload = NJson.stringify({
            ok: false,
            offline: true,
            url,
            error: 'Ressource indisponible hors-ligne et absente du cache.'
        });
        const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(payload) : new Uint8Array(0);
        return NSW.#buildResponse(bytes, 503, {
            'content-type': 'application/json; charset=utf-8'
        });
    }

    /**
     * Émet un événement sur le bus interne si des écouteurs sont enregistrés.
     *
     * @static
     * @private
     * @method #emit
     * @param {string} eventName - Nom de l'événement.
     * @param {Object} payload - Données de l'événement.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Émission d'activation</caption>
     * // NSW.#emit('enabled', { mode: 'monkey-patch' });
     *
     * @example <caption>Exemple 2 : Émission de désactivation</caption>
     * // NSW.#emit('disabled', {});
     */
    static #emit(eventName, payload) {
        if (NSW.#event && !NSW.#event.isEmpty) {
            NSW.#event.emit(eventName, payload);
        }
    }
}

export default NSW;
