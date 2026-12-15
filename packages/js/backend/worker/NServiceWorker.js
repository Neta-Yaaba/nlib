/**
 * @file NServiceWorker.js
 * @module @nlib/js-backend/worker/NServiceWorker
 * @description Gestionnaire statique de Service Worker et de mode hors-ligne.
 * @see NEvent
 * @see NCache
 * @see NEnv
 * @see NFile
 * @see NLog
 * @see NNetwork
 * @see NJson
 * @see NStr
 * @see NArray
 * @see NNumber
 * @see NDate
 */

import { NEvent } from '../core/NEvent.js';
import { NCache } from '../cache/NCache.js';
import { NEnv } from '../environment/NEnv.js';
import { NFile } from '../filesystem/NFile.js';
import { NLog } from '../log/NLog.js';
import { NNetwork } from '../requests/NNetwork.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NNumber } from '../utils/NNumber.js';
import { NDate } from '../utils/NDate.js';

/**
 * Règle de routage et de mise en cache pour l'interception des requêtes.
 * @typedef {Object} NServiceWorkerRoute
 * @property {string|RegExp|Function} match - Motif d'URL (chaîne, préfixe, extension `'.png'`, RegExp ou fonction `(url, req) => boolean`).
 * @property {'cache-first'|'network-first'|'stale-while-revalidate'|'cache-only'|'network-only'} [strategy='network-first'] - Stratégie de cache.
 * @property {number} [ttl=0] - Durée de validité en cache en secondes (`0` = infini).
 * @property {Array<string>} [methods=['GET']] - Méthodes HTTP interceptées par cette règle.
 * @property {Array<string>} [tags=[]] - Tags associés aux entrées mises en cache.
 */

/**
 * @class NServiceWorker
 * @classdesc Gestionnaire statique de Service Worker et de mode hors-ligne.
 *
 * @example <caption>Exemple 1 : Activer le mode hors-ligne avec point d'entrée unique</caption>
 * await NServiceWorker.enable({
 *     entryPoint: '/index.html',
 *     precache: ['/index.html', '/app.js', '/styles.css'],
 *     defaultStrategy: 'network-first'
 * });
 *
 * @example <caption>Exemple 2 : Définir des règles d'interception par route</caption>
 * NServiceWorker.addRoute({ match: /\.(png|jpg|svg|woff2)$/i, strategy: 'cache-first', ttl: 86400 });
 * NServiceWorker.addRoute({ match: '/api/catalog', strategy: 'stale-while-revalidate', ttl: 300 });
 *
 * @example <caption>Exemple 3 : Résoudre un fichier local ou mis en cache en URL exploitable</caption>
 * const logoUrl = await NServiceWorker.resolveFileUrl('/assets/logo.png');
 * console.log(logoUrl);
 */
export class NServiceWorker {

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

    /** @type {Array<NServiceWorkerRoute>} */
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
     * Retourne le bus d'événements interne.
     *
     * @static
     * @readonly
     * @type {NEvent}
     *
     * @example <caption>Exemple 1 : Écouter les interceptions servies hors-ligne</caption>
     * NServiceWorker.event.on('offlineFallback', ({ url }) => console.log('Hors-ligne :', url));
     *
     * @example <caption>Exemple 2 : Écouter l'activation</caption>
     * NServiceWorker.event.on('enabled', ({ mode }) => console.log('Mode actif :', mode));
     */
    static get event() {
        if (!NServiceWorker.#event) {
            NServiceWorker.#event = NEvent.create();
        }
        return NServiceWorker.#event;
    }

    /**
     * Indique la disponibilité de l'API Service Worker dans l'environnement courant.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support natif</caption>
     * console.log(NServiceWorker.isNativeSupported);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NServiceWorker.isNativeSupported); // 'boolean'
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
     * Indique si l'exécution se déroule dans un contexte `ServiceWorkerGlobalScope`.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le contexte Service Worker</caption>
     * console.log(NServiceWorker.isServiceWorkerScope);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NServiceWorker.isServiceWorkerScope); // 'boolean'
     */
    static get isServiceWorkerScope() {
        return (
            typeof ServiceWorkerGlobalScope !== 'undefined' &&
            typeof self !== 'undefined' &&
            self instanceof ServiceWorkerGlobalScope
        );
    }

    /**
     * Indique si le gestionnaire est activé.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état d'activation</caption>
     * console.log(NServiceWorker.isEnabled);
     *
     * @example <caption>Exemple 2 : Activer si inactif</caption>
     * if (!NServiceWorker.isEnabled) { await NServiceWorker.enable(); }
     */
    static get isEnabled() {
        return NServiceWorker.#enabled;
    }

    /**
     * Indique si l'interception par Monkey Patching est active.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le Monkey Patching</caption>
     * console.log(NServiceWorker.isMonkeyPatched);
     *
     * @example <caption>Exemple 2 : Type retourné</caption>
     * console.log(typeof NServiceWorker.isMonkeyPatched); // 'boolean'
     */
    static get isMonkeyPatched() {
        return NServiceWorker.#isMonkeyPatched;
    }

    /**
     * Retourne le mode de fonctionnement actif.
     *
     * @static
     * @readonly
     * @type {'native-sw'|'worker-scope'|'monkey-patch'|'inactive'}
     *
     * @example <caption>Exemple 1 : Lire le mode actif</caption>
     * console.log(NServiceWorker.mode);
     *
     * @example <caption>Exemple 2 : Vérifier la validité du mode</caption>
     * console.log(['native-sw', 'worker-scope', 'monkey-patch', 'inactive'].includes(NServiceWorker.mode)); // true
     */
    static get mode() {
        return NServiceWorker.#mode;
    }

    /**
     * Retourne le point d'entrée unique configuré.
     *
     * @static
     * @readonly
     * @type {string|null}
     *
     * @example <caption>Exemple 1 : Consulter le point d'entrée</caption>
     * NServiceWorker.setEntryPoint('/index.html');
     * console.log(NServiceWorker.entryPoint); // '/index.html'
     *
     * @example <caption>Exemple 2 : Désactiver le point d'entrée</caption>
     * NServiceWorker.setEntryPoint(null);
     * console.log(NServiceWorker.entryPoint); // null
     */
    static get entryPoint() {
        return NServiceWorker.#entryPoint;
    }

    // =========================================================================
    // Méthodes publiques — Configuration, Point d'Entrée & Routes
    // =========================================================================

    /**
     * Configure les options du gestionnaire.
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
     * @param {Array<NServiceWorkerRoute>} [options.routes] - Règles de routage à ajouter.
     * @param {Function} [options.shouldIntercept] - Prédicat personnalisé `(url, req) => boolean`.
     * @returns {typeof NServiceWorker} La classe `NServiceWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer point d'entrée et stratégie</caption>
     * NServiceWorker.configure({
     *     entryPoint: '/index.html',
     *     defaultStrategy: 'network-first',
     *     defaultTtl: 3600
     * });
     *
     * @example <caption>Exemple 2 : Configurer une liste de pré-cache</caption>
     * NServiceWorker.configure({
     *     precache: ['/index.html', '/assets/app.js', '/assets/logo.png']
     * });
     */
    static configure(options = {}) {
        const opts = NServiceWorker.#toOptions(options);
        if (!opts) {
            return NServiceWorker;
        }
        if (NStr.isString(opts.swUrl) && !NStr.isEmpty(NStr.trim(opts.swUrl))) {
            NServiceWorker.#swUrl = NStr.trim(opts.swUrl);
        }
        if (NStr.isString(opts.scope) && !NStr.isEmpty(NStr.trim(opts.scope))) {
            NServiceWorker.#scope = NStr.trim(opts.scope);
        }
        if (opts.entryPoint !== undefined) {
            NServiceWorker.setEntryPoint(opts.entryPoint);
        }
        if (NStr.isString(opts.defaultStrategy) && !NStr.isEmpty(NStr.trim(opts.defaultStrategy))) {
            NServiceWorker.#defaultStrategy = NStr.trim(opts.defaultStrategy);
        }
        if (NNumber.isNumber(opts.defaultTtl) && opts.defaultTtl >= 0) {
            NServiceWorker.#defaultTtl = opts.defaultTtl;
        }
        if (typeof opts.interceptAllGet === 'boolean') {
            NServiceWorker.#interceptAllGet = opts.interceptAllGet;
        }
        if (NArray.isArray(opts.precache)) {
            for (let i = 0; i < opts.precache.length; i++) {
                const u = opts.precache[i];
                if (NStr.isString(u)) {
                    const cleanUrl = NStr.trim(u);
                    if (!NStr.isEmpty(cleanUrl) && !NArray.contains(NServiceWorker.#precacheUrls, cleanUrl)) {
                        NServiceWorker.#precacheUrls.push(cleanUrl);
                    }
                }
            }
        }
        if (NArray.isArray(opts.routes)) {
            for (let i = 0; i < opts.routes.length; i++) {
                NServiceWorker.addRoute(opts.routes[i]);
            }
        }
        if (typeof opts.shouldIntercept === 'function') {
            NServiceWorker.#shouldInterceptFn = opts.shouldIntercept;
        }
        return NServiceWorker;
    }

    /**
     * Définit le point d'entrée unique pour les navigations de pages.
     *
     * @static
     * @method setEntryPoint
     * @param {string|null} entryPointUrl - URL ou chemin du point d'entrée, ou `null` pour désactiver.
     * @returns {typeof NServiceWorker} La classe `NServiceWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir '/index.html' comme point d'entrée</caption>
     * NServiceWorker.setEntryPoint('/index.html');
     * console.log(NServiceWorker.entryPoint); // '/index.html'
     *
     * @example <caption>Exemple 2 : Désactiver le point d'entrée</caption>
     * NServiceWorker.setEntryPoint(null);
     * console.log(NServiceWorker.entryPoint); // null
     */
    static setEntryPoint(entryPointUrl) {
        if (NStr.isString(entryPointUrl) && !NStr.isEmpty(NStr.trim(entryPointUrl))) {
            NServiceWorker.#entryPoint = NStr.trim(entryPointUrl);
            if (!NArray.contains(NServiceWorker.#precacheUrls, NServiceWorker.#entryPoint)) {
                NServiceWorker.#precacheUrls.unshift(NServiceWorker.#entryPoint);
            }
        } else {
            NServiceWorker.#entryPoint = null;
        }
        return NServiceWorker;
    }

    /**
     * Ajoute une règle d'interception et de stratégie de cache.
     *
     * @static
     * @method addRoute
     * @param {NServiceWorkerRoute|string} route - Définition de la règle (objet ou JSON).
     * @returns {typeof NServiceWorker} La classe `NServiceWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre en cache-first les fichiers statiques</caption>
     * NServiceWorker.addRoute({
     *     match: /\.(js|css|png|jpg|jpeg|webp|svg|woff2)$/i,
     *     strategy: 'cache-first',
     *     ttl: 86400
     * });
     *
     * @example <caption>Exemple 2 : Utiliser network-first sur les appels d'API</caption>
     * NServiceWorker.addRoute({
     *     match: '/api/',
     *     strategy: 'network-first',
     *     ttl: 600
     * });
     */
    static addRoute(route) {
        const r = NServiceWorker.#toOptions(route);
        if (!r || !r.match) {
            return NServiceWorker;
        }
        NServiceWorker.#routes.push({
            match: r.match,
            strategy: r.strategy || NServiceWorker.#defaultStrategy,
            ttl: NNumber.isNumber(r.ttl) ? r.ttl : NServiceWorker.#defaultTtl,
            methods: NArray.isArray(r.methods)
                ? r.methods.map((m) => NStr.toUpper(String(m)))
                : ['GET'],
            tags: NArray.isArray(r.tags) ? r.tags : []
        });
        return NServiceWorker;
    }

    /**
     * Supprime toutes les règles de routage personnalisées.
     *
     * @static
     * @method clearRoutes
     * @returns {typeof NServiceWorker} La classe `NServiceWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser les routes</caption>
     * NServiceWorker.clearRoutes();
     *
     * @example <caption>Exemple 2 : Chaîner avec une nouvelle route</caption>
     * NServiceWorker.clearRoutes().addRoute({ match: '/api/', strategy: 'network-first' });
     */
    static clearRoutes() {
        NServiceWorker.#routes = [];
        return NServiceWorker;
    }

    // =========================================================================
    // Méthodes publiques — Activation, Pré-cache & Monkey Patching
    // =========================================================================

    /**
     * Active le gestionnaire et pré-charge les ressources configurées.
     *
     * @static
     * @async
     * @method enable
     * @param {Object|string} [options={}] - Options de configuration et d'activation (objet ou JSON).
     * @returns {Promise<{ ok: boolean, mode: string, precachedCount: number, error: string|null }>} Résultat d'activation.
     *
     * @example <caption>Exemple 1 : Activer le mode hors-ligne complet</caption>
     * const res = await NServiceWorker.enable({
     *     entryPoint: '/index.html',
     *     precache: ['/index.html', '/main.js', '/style.css']
     * });
     * console.log(res.ok, res.mode);
     *
     * @example <caption>Exemple 2 : Activer avec un fichier sw.js dédié</caption>
     * const res2 = await NServiceWorker.enable({
     *     swUrl: '/sw.js',
     *     entryPoint: '/index.html'
     * });
     */
    static async enable(options = {}) {
        const opts = NServiceWorker.#toOptions(options) || {};
        NServiceWorker.configure(opts);

        try {
            if (NServiceWorker.isServiceWorkerScope) {
                NServiceWorker.installServiceWorkerListeners();
                NServiceWorker.#enabled = true;
                NServiceWorker.#mode = 'worker-scope';
                const precachedCount = opts.autoPrecache === false
                    ? 0
                    : await NServiceWorker.precache(NServiceWorker.#precacheUrls);
                NServiceWorker.#emit('enabled', { mode: NServiceWorker.#mode, precachedCount });
                return { ok: true, mode: NServiceWorker.#mode, precachedCount, error: null };
            }

            let nativeRegistered = false;
            if (!opts.forceMonkeyPatch && NServiceWorker.#swUrl && NServiceWorker.isNativeSupported) {
                try {
                    NServiceWorker.#registration = await navigator.serviceWorker.register(NServiceWorker.#swUrl, {
                        scope: NServiceWorker.#scope,
                        type: 'module'
                    });
                    nativeRegistered = true;
                    NServiceWorker.#syncConfigToNativeSw();
                } catch (swErr) {
                    NLog.warn(`NServiceWorker.enable : Échec d'enregistrement du Service Worker "${NServiceWorker.#swUrl}". Bascule sur Monkey Patching.`, {
                        code: 'WARN_SW_REGISTER_FALLBACK',
                        swUrl: NServiceWorker.#swUrl,
                        error: swErr?.message
                    });
                    nativeRegistered = false;
                }
            }

            if (opts.monkeyPatch !== false && (!nativeRegistered || opts.monkeyPatch === true)) {
                NServiceWorker.enableMonkeyPatch();
            }

            NServiceWorker.#enabled = true;
            NServiceWorker.#mode = nativeRegistered ? 'native-sw' : 'monkey-patch';

            const precachedCount = opts.autoPrecache === false
                ? 0
                : await NServiceWorker.precache(NServiceWorker.#precacheUrls);

            NServiceWorker.#emit('enabled', { mode: NServiceWorker.#mode, precachedCount });
            return {
                ok: true,
                mode: NServiceWorker.#mode,
                precachedCount,
                error: null
            };
        } catch (err) {
            NLog.error('NServiceWorker.enable : Erreur lors de l\'activation.', {
                code: 'ERR_SW_ENABLE',
                error: err?.message
            });
            return {
                ok: false,
                mode: NServiceWorker.#mode,
                precachedCount: 0,
                error: err?.message || 'Erreur lors de l\'activation de NServiceWorker.'
            };
        }
    }

    /**
     * Désactive le gestionnaire et restaure les API interceptées.
     *
     * @static
     * @async
     * @method disable
     * @param {Object|string} [options={}] - Options (`{ unregisterNative: false }`).
     * @returns {Promise<boolean>} `true` une fois désactivé.
     *
     * @example <caption>Exemple 1 : Désactiver l'interception</caption>
     * await NServiceWorker.disable();
     * console.log(NServiceWorker.isEnabled); // false
     *
     * @example <caption>Exemple 2 : Désactiver et désenregistrer le Service Worker natif</caption>
     * await NServiceWorker.disable({ unregisterNative: true });
     */
    static async disable(options = {}) {
        const opts = NServiceWorker.#toOptions(options) || {};
        NServiceWorker.disableMonkeyPatch();

        if ((opts.unregisterNative || opts.unregister) && NServiceWorker.#registration && typeof NServiceWorker.#registration.unregister === 'function') {
            try {
                await NServiceWorker.#registration.unregister();
                NServiceWorker.#registration = null;
            } catch {
                // Ignore
            }
        }

        NServiceWorker.#enabled = false;
        NServiceWorker.#mode = 'inactive';
        NServiceWorker.#emit('disabled', {});
        return true;
    }

    /**
     * Active l'interception des requêtes par Monkey Patching.
     *
     * @static
     * @method enableMonkeyPatch
     * @returns {boolean} `true` si le Monkey Patching est actif.
     *
     * @example <caption>Exemple 1 : Activer explicitement le Monkey Patching</caption>
     * NServiceWorker.enableMonkeyPatch();
     * console.log(NServiceWorker.isMonkeyPatched); // true
     *
     * @example <caption>Exemple 2 : Appel idempotent</caption>
     * NServiceWorker.enableMonkeyPatch();
     * NServiceWorker.enableMonkeyPatch();
     * console.log(NServiceWorker.isMonkeyPatched); // true
     */
    static enableMonkeyPatch() {
        if (NServiceWorker.#isMonkeyPatched) {
            return true;
        }

        if (typeof globalThis !== 'undefined' && typeof globalThis.fetch === 'function') {
            NServiceWorker.#originalFetch = globalThis.fetch.bind(globalThis);

            globalThis.fetch = async function patchedNLibFetch(input, init = {}) {
                if (!NServiceWorker.#enabled) {
                    return await NServiceWorker.#originalFetch(input, init);
                }
                return await NServiceWorker.#handlePatchedFetch(input, init);
            };
        }

        if (typeof globalThis !== 'undefined' && typeof globalThis.XMLHttpRequest === 'function') {
            const Proto = globalThis.XMLHttpRequest.prototype;
            NServiceWorker.#originalXhr = {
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
                return NServiceWorker.#originalXhr.open.call(this, method, url, async, user, password);
            };

            Proto.setRequestHeader = function patchedXhrSetHeader(name, value) {
                if (this.__nlibXhrMeta && name) {
                    this.__nlibXhrMeta.headers[String(name).toLowerCase()] = String(value);
                }
                return NServiceWorker.#originalXhr.setRequestHeader.call(this, name, value);
            };

            Proto.send = function patchedXhrSend(body) {
                const meta = this.__nlibXhrMeta;
                if (
                    !NServiceWorker.#enabled ||
                    !meta ||
                    !meta.async ||
                    meta.method !== 'GET' ||
                    !NServiceWorker.#shouldIntercept(meta.url, { method: meta.method, headers: meta.headers })
                ) {
                    return NServiceWorker.#originalXhr.send.call(this, body);
                }

                NServiceWorker
                    .handleRequest(meta.url, {
                        method: meta.method,
                        headers: meta.headers
                    })
                    .then(async (response) => {
                        if (!response) {
                            return NServiceWorker.#originalXhr.send.call(this, body);
                        }
                        await NServiceWorker.#fulfillXhrWithResponse(this, response);
                    })
                    .catch(() => {
                        NServiceWorker.#originalXhr.send.call(this, body);
                    });
            };
        }

        NServiceWorker.#isMonkeyPatched = true;
        return true;
    }

    /**
     * Désactive l'interception par Monkey Patching et restaure les API d'origine.
     *
     * @static
     * @method disableMonkeyPatch
     * @returns {boolean} `true` une fois restauré.
     *
     * @example <caption>Exemple 1 : Désactiver le Monkey Patching</caption>
     * NServiceWorker.disableMonkeyPatch();
     * console.log(NServiceWorker.isMonkeyPatched); // false
     *
     * @example <caption>Exemple 2 : Appel sûr même si inactif</caption>
     * console.log(NServiceWorker.disableMonkeyPatch()); // true
     */
    static disableMonkeyPatch() {
        if (!NServiceWorker.#isMonkeyPatched) {
            return true;
        }

        if (NServiceWorker.#originalFetch && typeof globalThis !== 'undefined') {
            globalThis.fetch = NServiceWorker.#originalFetch;
            NServiceWorker.#originalFetch = null;
        }

        if (NServiceWorker.#originalXhr && typeof globalThis !== 'undefined' && typeof globalThis.XMLHttpRequest === 'function') {
            const Proto = globalThis.XMLHttpRequest.prototype;
            Proto.open = NServiceWorker.#originalXhr.open;
            Proto.send = NServiceWorker.#originalXhr.send;
            Proto.setRequestHeader = NServiceWorker.#originalXhr.setRequestHeader;
            NServiceWorker.#originalXhr = null;
        }

        NServiceWorker.#isMonkeyPatched = false;
        return true;
    }

    /**
     * Télécharge et met en cache une liste d'URLs pour le mode hors-ligne.
     *
     * @static
     * @async
     * @method precache
     * @param {Array<string>} [urls=NServiceWorker.#precacheUrls] - Liste d'URLs à pré-cacher.
     * @param {Object|string} [options={}] - Options (`{ ttl: 0, forceRefresh: false }`).
     * @returns {Promise<number>} Nombre de ressources mises en cache avec succès.
     *
     * @example <caption>Exemple 1 : Pré-cacher les fichiers essentiels</caption>
     * const count = await NServiceWorker.precache(['/index.html', '/app.js', '/logo.png']);
     * console.log(`${count} fichiers prêts`);
     *
     * @example <caption>Exemple 2 : Forcer le rafraîchissement</caption>
     * await NServiceWorker.precache(['/index.html'], { forceRefresh: true });
     */
    static async precache(urls = NServiceWorker.#precacheUrls, options = {}) {
        if (!NArray.isArray(urls) || NArray.isEmpty(urls)) {
            return 0;
        }
        const opts = NServiceWorker.#toOptions(options) || {};

        let successCount = 0;
        for (let i = 0; i < urls.length; i++) {
            const url = urls[i];
            if (!NStr.isString(url) || NStr.isEmpty(NStr.trim(url))) {
                continue;
            }
            const cleanUrl = NStr.trim(url);
            if (!NArray.contains(NServiceWorker.#precacheUrls, cleanUrl)) {
                NServiceWorker.#precacheUrls.push(cleanUrl);
            }

            if (!opts.forceRefresh && (await NCache.has(cleanUrl))) {
                const existing = await NCache.match(cleanUrl);
                if (existing && !NServiceWorker.#isCacheEntryExpired(existing)) {
                    successCount++;
                    continue;
                }
            }

            try {
                const netRes = await NServiceWorker.#performNetworkFetch(cleanUrl, { method: 'GET', headers: {} });
                if (netRes && netRes.ok) {
                    const cached = await NServiceWorker.#cacheNetworkResponse(
                        cleanUrl,
                        netRes,
                        opts.ttl ?? NServiceWorker.#defaultTtl
                    );
                    if (cached) {
                        successCount++;
                    }
                }
            } catch {
                // Ignore les erreurs de pré-cache individuelles
            }
        }

        NServiceWorker.#emit('precache', { total: urls.length, cached: successCount });
        return successCount;
    }

    // =========================================================================
    // Méthodes publiques — Interception, Résolution de Fichiers & Scope SW
    // =========================================================================

    /**
     * Traite une requête selon les règles de routage et de cache configurées.
     *
     * @static
     * @async
     * @method handleRequest
     * @param {string|Request} requestOrUrl - URL ou instance `Request`.
     * @param {Object|string} [init={}] - Options de la requête (`{ method, headers, mode, strategy, ttl }`).
     * @returns {Promise<Response|Object|null>} Instance `Response` ou objet compatible.
     *
     * @example <caption>Exemple 1 : Résoudre une requête avec repli cache</caption>
     * const response = await NServiceWorker.handleRequest('/api/items', { strategy: 'network-first' });
     * console.log(response?.status);
     *
     * @example <caption>Exemple 2 : Résoudre une navigation via le point d'entrée</caption>
     * NServiceWorker.setEntryPoint('/index.html');
     * const navRes = await NServiceWorker.handleRequest('/dashboard/settings', { mode: 'navigate' });
     */
    static async handleRequest(requestOrUrl, init = {}) {
        const initOpts = NServiceWorker.#toOptions(init) || {};
        const parsed = NServiceWorker.#parseRequestInput(requestOrUrl, initOpts);
        if (!parsed.url) {
            return null;
        }

        const route = NServiceWorker.#matchRoute(parsed.url, parsed);
        const strategy = initOpts.strategy || route?.strategy || NServiceWorker.#defaultStrategy;
        const ttl = initOpts.ttl ?? route?.ttl ?? NServiceWorker.#defaultTtl;
        const tags = route?.tags || [];

        NServiceWorker.#emit('intercept', {
            url: parsed.url,
            method: parsed.method,
            strategy,
            isNavigation: parsed.isNavigation
        });

        if (parsed.isNavigation && NServiceWorker.#entryPoint) {
            return await NServiceWorker.#handleNavigationWithEntryPoint(parsed, strategy, ttl);
        }

        switch (strategy) {
            case 'cache-only':
                return await NServiceWorker.#strategyCacheOnly(parsed.url);

            case 'network-only':
                return await NServiceWorker.#strategyNetworkOnly(parsed);

            case 'cache-first':
                return await NServiceWorker.#strategyCacheFirst(parsed, ttl, tags);

            case 'stale-while-revalidate':
                return await NServiceWorker.#strategyStaleWhileRevalidate(parsed, ttl, tags);

            case 'network-first':
            default:
                return await NServiceWorker.#strategyNetworkFirst(parsed, ttl, tags);
        }
    }

    /**
     * Résout une URL ou un chemin de fichier en Data URL exploitable hors-ligne.
     *
     * @static
     * @async
     * @method resolveFileUrl
     * @param {string} urlOrPath - URL ou chemin de fichier local.
     * @param {Object|string} [options={}] - Options (`{ ttl: 0, forceRefresh: false }`).
     * @returns {Promise<string>} Data URL ou l'URL d'origine en repli.
     *
     * @example <caption>Exemple 1 : Obtenir une URL hors-ligne pour une image</caption>
     * const src = await NServiceWorker.resolveFileUrl('/assets/logo.png');
     * console.log(typeof src); // 'string'
     *
     * @example <caption>Exemple 2 : Résoudre un fichier enregistré dans NFile</caption>
     * await NFile.writeText('local/hello.txt', 'Contenu local');
     * const fileUrl = await NServiceWorker.resolveFileUrl('local/hello.txt');
     * console.log(fileUrl.startsWith('data:')); // true
     */
    static async resolveFileUrl(urlOrPath, options = {}) {
        if (!NStr.isString(urlOrPath) || NStr.isEmpty(NStr.trim(urlOrPath))) {
            return '';
        }
        const target = NStr.trim(urlOrPath);
        const opts = NServiceWorker.#toOptions(options) || {};

        try {
            if (!opts.forceRefresh) {
                const cachedRes = await NCache.match(target);
                if (cachedRes) {
                    if (NServiceWorker.#isCacheEntryExpired(cachedRes)) {
                        await NCache.delete(target);
                    } else {
                        const dataUrl = await NServiceWorker.#responseToDataUrl(cachedRes, target);
                        if (dataUrl) {
                            return dataUrl;
                        }
                    }
                }
            }

            if (await NFile.exists(target)) {
                const fileDataUrl = await NFile.readDataUrl(target);
                if (fileDataUrl) {
                    return fileDataUrl;
                }
            }

            const netRes = await NServiceWorker.#performNetworkFetch(target, { method: 'GET', headers: {} });
            if (netRes && netRes.ok) {
                await NServiceWorker.#cacheNetworkResponse(target, netRes, opts.ttl ?? NServiceWorker.#defaultTtl);
                const fetchedDataUrl = await NServiceWorker.#responseToDataUrl(netRes, target);
                if (fetchedDataUrl) {
                    return fetchedDataUrl;
                }
            }

            return target;
        } catch {
            return target;
        }
    }

    /**
     * Attache les écouteurs standards dans un contexte Service Worker.
     *
     * @static
     * @method installServiceWorkerListeners
     * @returns {boolean} `true` si les écouteurs ont été attachés.
     *
     * @example <caption>Exemple 1 : Dans un fichier sw.js dédié</caption>
     * NServiceWorker.configure({ entryPoint: '/index.html', precache: ['/index.html', '/app.js'] });
     * NServiceWorker.installServiceWorkerListeners();
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NServiceWorker.installServiceWorkerListeners()); // 'boolean'
     */
    static installServiceWorkerListeners() {
        if (NServiceWorker.#isWorkerScopeAttached || typeof self === 'undefined' || typeof self.addEventListener !== 'function') {
            return false;
        }

        self.addEventListener('install', (event) => {
            if (typeof self.skipWaiting === 'function') {
                self.skipWaiting();
            }
            if (typeof event.waitUntil === 'function') {
                event.waitUntil(NServiceWorker.precache(NServiceWorker.#precacheUrls));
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
            const parsed = NServiceWorker.#parseRequestInput(req, {});
            if (!NServiceWorker.#shouldIntercept(parsed.url, parsed)) {
                return;
            }
            if (typeof event.respondWith === 'function') {
                event.respondWith(
                    NServiceWorker.handleRequest(req).then((res) => {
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
                NServiceWorker.configure(data.config);
                if (Array.isArray(data.config.precache) && data.config.precache.length > 0) {
                    NServiceWorker.precache(data.config.precache);
                }
            }
        });

        NServiceWorker.#isWorkerScopeAttached = true;
        return true;
    }

    /**
     * Réinitialise la configuration et libère les ressources actives.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser NServiceWorker</caption>
     * NServiceWorker.destroy();
     * console.log(NServiceWorker.isEnabled); // false
     *
     * @example <caption>Exemple 2 : Nettoyage en fin de cycle</caption>
     * NServiceWorker.destroy();
     * console.log(NServiceWorker.mode); // 'inactive'
     */
    static destroy() {
        NServiceWorker.disableMonkeyPatch();
        NServiceWorker.#enabled = false;
        NServiceWorker.#mode = 'inactive';
        NServiceWorker.#swUrl = null;
        NServiceWorker.#scope = '/';
        NServiceWorker.#entryPoint = null;
        NServiceWorker.#defaultStrategy = 'network-first';
        NServiceWorker.#defaultTtl = 0;
        NServiceWorker.#interceptAllGet = true;
        NServiceWorker.#precacheUrls = [];
        NServiceWorker.#routes = [];
        NServiceWorker.#shouldInterceptFn = null;
        NServiceWorker.#registration = null;
        NServiceWorker.#event?.clear?.();
        NServiceWorker.#event = null;
    }

    // =========================================================================
    // Méthodes privées — Stratégies de Cache, Point d'Entrée & Monkey Patching
    // =========================================================================

    /**
     * Gère les navigations avec repli sur le point d'entrée unique.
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
     * // await NServiceWorker.#handleNavigationWithEntryPoint(parsed, 'cache-first', 0);
     *
     * @example <caption>Exemple 2 : Navigation hors-ligne</caption>
     * // await NServiceWorker.#handleNavigationWithEntryPoint(parsed, 'network-first', 60);
     */
    static async #handleNavigationWithEntryPoint(parsed, strategy, ttl) {
        const entryUrl = NServiceWorker.#entryPoint;

        if (NEnv.isOffline || strategy === 'cache-first' || strategy === 'cache-only') {
            const cachedEntry = await NServiceWorker.#readCachedOrFileResponse(entryUrl);
            if (cachedEntry) {
                NServiceWorker.#emit('offlineFallback', { url: parsed.url, entryPoint: entryUrl });
                return cachedEntry;
            }
        }

        try {
            const netRes = await NServiceWorker.#performNetworkFetch(parsed.url, parsed);
            if (netRes && netRes.ok) {
                await NServiceWorker.#cacheNetworkResponse(parsed.url, netRes, ttl);
                return netRes;
            }
        } catch {
            // Repli sur le cache ci-dessous
        }

        const cachedExact = await NServiceWorker.#readCachedOrFileResponse(parsed.url);
        if (cachedExact) {
            return cachedExact;
        }

        const cachedEntryPoint = await NServiceWorker.#readCachedOrFileResponse(entryUrl);
        if (cachedEntryPoint) {
            NServiceWorker.#emit('offlineFallback', { url: parsed.url, entryPoint: entryUrl });
            return cachedEntryPoint;
        }

        return NServiceWorker.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Applique la stratégie `cache-first` sur une requête.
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
     * // await NServiceWorker.#strategyCacheFirst(parsed, 3600, []);
     *
     * @example <caption>Exemple 2 : Avec tags</caption>
     * // await NServiceWorker.#strategyCacheFirst(parsed, 3600, ['assets']);
     */
    static async #strategyCacheFirst(parsed, ttl, tags) {
        const cached = await NServiceWorker.#readCachedOrFileResponse(parsed.url);
        if (cached) {
            return cached;
        }
        return await NServiceWorker.#fetchAndCache(parsed, ttl, tags);
    }

    /**
     * Applique la stratégie `network-first` sur une requête.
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
     * // await NServiceWorker.#strategyNetworkFirst(parsed, 600, []);
     *
     * @example <caption>Exemple 2 : Avec tags</caption>
     * // await NServiceWorker.#strategyNetworkFirst(parsed, 600, ['api']);
     */
    static async #strategyNetworkFirst(parsed, ttl, tags) {
        if (!NEnv.isOffline) {
            try {
                const netRes = await NServiceWorker.#performNetworkFetch(parsed.url, parsed);
                if (netRes && netRes.ok) {
                    await NServiceWorker.#cacheNetworkResponse(parsed.url, netRes, ttl, tags);
                    return netRes;
                }
            } catch {
                // Repli sur le cache ci-dessous
            }
        }

        const cached = await NServiceWorker.#readCachedOrFileResponse(parsed.url);
        if (cached) {
            NServiceWorker.#emit('offlineFallback', { url: parsed.url });
            return cached;
        }

        return NServiceWorker.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Applique la stratégie `stale-while-revalidate` sur une requête.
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
     * // await NServiceWorker.#strategyStaleWhileRevalidate(parsed, 300, []);
     *
     * @example <caption>Exemple 2 : Sans entrée en cache</caption>
     * // await NServiceWorker.#strategyStaleWhileRevalidate(parsed, 300, ['catalog']);
     */
    static async #strategyStaleWhileRevalidate(parsed, ttl, tags) {
        const cached = await NServiceWorker.#readCachedOrFileResponse(parsed.url);
        const networkPromise = NServiceWorker.#fetchAndCache(parsed, ttl, tags);

        if (cached) {
            return cached;
        }
        return await networkPromise;
    }

    /**
     * Applique la stratégie `cache-only` sur une URL.
     *
     * @static
     * @private
     * @async
     * @method #strategyCacheOnly
     * @param {string} url - URL recherchée.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Lecture en cache</caption>
     * // await NServiceWorker.#strategyCacheOnly('/api/items');
     *
     * @example <caption>Exemple 2 : Ressource absente</caption>
     * // await NServiceWorker.#strategyCacheOnly('/inconnu'); // 503 offline
     */
    static async #strategyCacheOnly(url) {
        const cached = await NServiceWorker.#readCachedOrFileResponse(url);
        return cached || NServiceWorker.#createOfflineErrorResponse(url);
    }

    /**
     * Applique la stratégie `network-only` sur une requête.
     *
     * @static
     * @private
     * @async
     * @method #strategyNetworkOnly
     * @param {Object} parsed - Requête analysée.
     * @returns {Promise<Response|Object>} Réponse résolue.
     *
     * @example <caption>Exemple 1 : Requête réseau directe</caption>
     * // await NServiceWorker.#strategyNetworkOnly(parsed);
     *
     * @example <caption>Exemple 2 : Repli hors-ligne 503 en cas d'échec</caption>
     * // await NServiceWorker.#strategyNetworkOnly(parsed);
     */
    static async #strategyNetworkOnly(parsed) {
        try {
            const netRes = await NServiceWorker.#performNetworkFetch(parsed.url, parsed);
            return netRes || NServiceWorker.#createOfflineErrorResponse(parsed.url);
        } catch {
            return NServiceWorker.#createOfflineErrorResponse(parsed.url);
        }
    }

    /**
     * Exécute la requête réseau et met en cache la réponse obtenue.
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
     * // await NServiceWorker.#fetchAndCache(parsed, 3600, []);
     *
     * @example <caption>Exemple 2 : Repli sur cache en cas d'erreur</caption>
     * // await NServiceWorker.#fetchAndCache(parsed, 3600, ['api']);
     */
    static async #fetchAndCache(parsed, ttl, tags) {
        try {
            const netRes = await NServiceWorker.#performNetworkFetch(parsed.url, parsed);
            if (netRes && netRes.ok) {
                await NServiceWorker.#cacheNetworkResponse(parsed.url, netRes, ttl, tags);
                return netRes;
            }
        } catch {
            // Repli sur cache éventuel
        }

        const cached = await NServiceWorker.#readCachedOrFileResponse(parsed.url);
        return cached || NServiceWorker.#createOfflineErrorResponse(parsed.url);
    }

    /**
     * Recherche une réponse dans le cache ou les fichiers locaux.
     *
     * @static
     * @private
     * @async
     * @method #readCachedOrFileResponse
     * @param {string} url - URL ou chemin.
     * @returns {Promise<Response|Object|null>} Réponse trouvée ou `null`.
     *
     * @example <caption>Exemple 1 : Lecture depuis NCache</caption>
     * // await NServiceWorker.#readCachedOrFileResponse('/index.html');
     *
     * @example <caption>Exemple 2 : Lecture depuis NFile</caption>
     * // await NServiceWorker.#readCachedOrFileResponse('local/config.json');
     */
    static async #readCachedOrFileResponse(url) {
        if (!url) {
            return null;
        }

        const cachedRes = await NCache.match(url);
        if (cachedRes) {
            if (NServiceWorker.#isCacheEntryExpired(cachedRes)) {
                await NCache.delete(url);
            } else {
                return cachedRes;
            }
        }

        const cleanPath = url.split('?')[0].split('#')[0];
        if (await NFile.exists(cleanPath)) {
            const fileBytes = await NFile.read(cleanPath, { format: 'bytes' });
            if (fileBytes !== null) {
                return NServiceWorker.#buildResponse(fileBytes, 200, {
                    'content-type': NFile.getMimeType(cleanPath)
                });
            }
        }

        return null;
    }

    /**
     * Exécute une requête réseau directe.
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
     * // await NServiceWorker.#performNetworkFetch('/api/data', parsed);
     *
     * @example <caption>Exemple 2 : Fallback via NNetwork</caption>
     * // await NServiceWorker.#performNetworkFetch('/api/data', parsed);
     */
    static async #performNetworkFetch(url, parsed) {
        const fetchFn = NServiceWorker.#originalFetch || (typeof globalThis !== 'undefined' ? globalThis.fetch : null);
        if (typeof fetchFn === 'function') {
            return await fetchFn(parsed.rawInput || url, parsed.rawInit);
        }

        const netRes = await NNetwork.get({
            url,
            headers: parsed.headers,
            responseType: 'arraybuffer'
        });

        if (!netRes || !netRes.status) {
            return null;
        }

        const bytes = await NFile.toUint8Array(netRes.data);
        return NServiceWorker.#buildResponse(bytes, netRes.httpStatus || 200, netRes.headers || {});
    }

    /**
     * Intercepte un appel réseau lorsque le Monkey Patching est actif.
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
     * // await NServiceWorker.#handlePatchedFetch('/api/items', {});
     *
     * @example <caption>Exemple 2 : Requête passante</caption>
     * // await NServiceWorker.#handlePatchedFetch('data:text/plain,ok', {});
     */
    static async #handlePatchedFetch(input, init = {}) {
        const parsed = NServiceWorker.#parseRequestInput(input, init);
        if (!NServiceWorker.#shouldIntercept(parsed.url, parsed)) {
            return await NServiceWorker.#originalFetch(input, init);
        }

        const handled = await NServiceWorker.handleRequest(input, init);
        if (handled) {
            return handled;
        }

        return await NServiceWorker.#originalFetch(input, init);
    }

    /**
     * Alimente une instance `XMLHttpRequest` avec une réponse résolue.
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
     * // await NServiceWorker.#fulfillXhrWithResponse(xhr, response);
     *
     * @example <caption>Exemple 2 : Réponse JSON</caption>
     * // await NServiceWorker.#fulfillXhrWithResponse(xhr, jsonResponse);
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
     * Analyse une entrée de requête et ses options associées.
     *
     * @static
     * @private
     * @method #parseRequestInput
     * @param {any} input - Entrée.
     * @param {Object} [init={}] - Options.
     * @returns {{ url: string, method: string, headers: Object, mode: string, isNavigation: boolean, rawInput: any, rawInit: Object }}
     *
     * @example <caption>Exemple 1 : Chaîne URL</caption>
     * // NServiceWorker.#parseRequestInput('/api/items', { method: 'GET' });
     *
     * @example <caption>Exemple 2 : Navigation</caption>
     * // NServiceWorker.#parseRequestInput('/dashboard', { mode: 'navigate' });
     */
    static #parseRequestInput(input, init = {}) {
        let url = '';
        let method = 'GET';
        let mode = init?.mode || '';
        const headers = {};

        if (NStr.isString(input)) {
            url = NStr.trim(input);
        } else if (typeof URL !== 'undefined' && input instanceof URL) {
            url = input.href;
        } else if (input && typeof input === 'object') {
            url = String(input.url || '');
            if (input.method) method = NStr.toUpper(String(input.method));
            if (input.mode && !mode) mode = input.mode;
            if (input.headers && typeof input.headers.forEach === 'function') {
                input.headers.forEach((v, k) => {
                    headers[NStr.toLower(k)] = v;
                });
            }
        }

        if (init?.method) {
            method = NStr.toUpper(String(init.method));
        }
        if (init?.headers) {
            if (typeof init.headers.forEach === 'function') {
                init.headers.forEach((v, k) => {
                    headers[NStr.toLower(k)] = v;
                });
            } else if (typeof init.headers === 'object') {
                for (const [k, v] of Object.entries(init.headers)) {
                    headers[NStr.toLower(k)] = String(v);
                }
            }
        }

        const accept = headers['accept'] || '';
        const cleanPath = url.split('?')[0].split('#')[0];
        const ext = NFile.getExtension(cleanPath);
        const isNavigation =
            mode === 'navigate' ||
            NStr.contains(accept, 'text/html') ||
            (method === 'GET' && NStr.isEmpty(ext) && !NStr.contains(cleanPath, '/api/'));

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
     * Détermine si une requête doit être interceptée par `NServiceWorker`.
     *
     * @static
     * @private
     * @method #shouldIntercept
     * @param {string} url - URL de la requête.
     * @param {Object} parsed - Métadonnées de la requête.
     * @returns {boolean} `true` si la requête doit être interceptée.
     *
     * @example <caption>Exemple 1 : URL GET classique</caption>
     * // NServiceWorker.#shouldIntercept('/api/data', { method: 'GET' }); // true
     *
     * @example <caption>Exemple 2 : URL data: ignorée</caption>
     * // NServiceWorker.#shouldIntercept('data:text/plain,ok', { method: 'GET' }); // false
     */
    static #shouldIntercept(url, parsed) {
        if (NStr.isEmpty(url) || NStr.startsWith(url, 'data:') || NStr.startsWith(url, 'blob:')) {
            return false;
        }
        if (typeof NServiceWorker.#shouldInterceptFn === 'function') {
            try {
                return Boolean(NServiceWorker.#shouldInterceptFn(url, parsed));
            } catch {
                return false;
            }
        }
        if (NServiceWorker.#matchRoute(url, parsed)) {
            return true;
        }
        if (parsed.method !== 'GET') {
            return false;
        }
        return NServiceWorker.#interceptAllGet;
    }

    /**
     * Trouve la première règle de route correspondant à l'URL et à la méthode.
     *
     * @static
     * @private
     * @method #matchRoute
     * @param {string} url - URL à tester.
     * @param {Object} parsed - Métadonnées de la requête.
     * @returns {NServiceWorkerRoute|null} Règle correspondante ou `null`.
     *
     * @example <caption>Exemple 1 : Correspondance par préfixe</caption>
     * // NServiceWorker.#matchRoute('/api/users', { method: 'GET' });
     *
     * @example <caption>Exemple 2 : Aucune règle correspondante</caption>
     * // NServiceWorker.#matchRoute('/autre', { method: 'GET' }); // null
     */
    static #matchRoute(url, parsed) {
        for (let i = 0; i < NServiceWorker.#routes.length; i++) {
            const route = NServiceWorker.#routes[i];
            if (NArray.isArray(route.methods) && !NArray.contains(route.methods, parsed.method)) {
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
            if (NStr.isString(matcher)) {
                if (NStr.startsWith(matcher, '.')) {
                    if (NStr.endsWith(url.split('?')[0], matcher, false)) {
                        return route;
                    }
                } else if (NStr.contains(url, matcher)) {
                    return route;
                }
            }
        }
        return null;
    }

    /**
     * Synchronise la configuration actuelle vers le Service Worker natif.
     *
     * @static
     * @private
     * @method #syncConfigToNativeSw
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Synchronisation après enregistrement</caption>
     * // NServiceWorker.#syncConfigToNativeSw();
     *
     * @example <caption>Exemple 2 : Sans enregistrement actif</caption>
     * // NServiceWorker.#syncConfigToNativeSw();
     */
    static #syncConfigToNativeSw() {
        const sw = NServiceWorker.#registration?.active || NServiceWorker.#registration?.waiting || NServiceWorker.#registration?.installing;
        if (sw && typeof sw.postMessage === 'function') {
            try {
                sw.postMessage({
                    type: 'NLIB_SW_CONFIG',
                    config: {
                        entryPoint: NServiceWorker.#entryPoint,
                        defaultStrategy: NServiceWorker.#defaultStrategy,
                        defaultTtl: NServiceWorker.#defaultTtl,
                        interceptAllGet: NServiceWorker.#interceptAllGet,
                        precache: NServiceWorker.#precacheUrls
                    }
                });
            } catch {
                // Ignore
            }
        }
    }

    /**
     * Construit une réponse HTTP à partir d'octets, d'un statut et d'en-têtes.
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
     * // NServiceWorker.#buildResponse(bytes, 200, { 'content-type': 'text/plain' });
     *
     * @example <caption>Exemple 2 : Réponse 503</caption>
     * // NServiceWorker.#buildResponse(bytes, 503, {});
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
     * Construit une réponse d'erreur hors-ligne standardisée.
     *
     * @static
     * @private
     * @method #createOfflineErrorResponse
     * @param {string} url - URL en échec.
     * @returns {Response|Object} Réponse 503.
     *
     * @example <caption>Exemple 1 : Réponse 503 JSON</caption>
     * // NServiceWorker.#createOfflineErrorResponse('/api/items');
     *
     * @example <caption>Exemple 2 : URL page</caption>
     * // NServiceWorker.#createOfflineErrorResponse('/dashboard');
     */
    static #createOfflineErrorResponse(url) {
        const payload = NJson.stringify({
            ok: false,
            offline: true,
            url,
            error: 'Ressource indisponible hors-ligne et absente du cache.'
        });
        const bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(payload) : new Uint8Array(0);
        return NServiceWorker.#buildResponse(bytes, 503, {
            'content-type': 'application/json; charset=utf-8'
        });
    }

    /**
     * Normalise un paramètre d'options en objet clé-valeur.
     *
     * @static
     * @private
     * @method #toOptions
     * @param {any} value - Objet ou chaîne JSON candidate.
     * @returns {Object|null} Objet d'options normalisé ou `null`.
     *
     * @example <caption>Exemple 1 : Normaliser un objet</caption>
     * // NServiceWorker.#toOptions({ defaultTtl: 60 });
     *
     * @example <caption>Exemple 2 : Normaliser une chaîne JSON</caption>
     * // NServiceWorker.#toOptions('{"defaultStrategy":"cache-first"}');
     */
    static #toOptions(value) {
        const parsed = NJson.isNJson(value) && !NArray.isArray(value)
            ? value
            : (NStr.isString(value) ? NJson.parse(value, null) : null);
        return NJson.isNJson(parsed) && !NArray.isArray(parsed) ? parsed : null;
    }

    /**
     * Convertit une `Response` en Data URL.
     *
     * @static
     * @private
     * @async
     * @method #responseToDataUrl
     * @param {Response|Object} response - Réponse HTTP.
     * @param {string} targetUrl - URL ou chemin cible.
     * @returns {Promise<string>} Data URL ou chaîne vide.
     *
     * @example <caption>Exemple 1 : Convertir une réponse</caption>
     * // await NServiceWorker.#responseToDataUrl(res, '/logo.png');
     *
     * @example <caption>Exemple 2 : Convertir une réponse texte</caption>
     * // await NServiceWorker.#responseToDataUrl(res, '/hello.txt');
     */
    static async #responseToDataUrl(response, targetUrl) {
        if (!response) {
            return '';
        }
        if (typeof response.arrayBuffer === 'function') {
            const source = typeof response.clone === 'function' ? response.clone() : response;
            const buf = await source.arrayBuffer();
            const mime = response.headers?.get?.('content-type') || NFile.getMimeType(targetUrl);
            return await NFile.toDataUrl(new Uint8Array(buf), mime);
        }
        if (response.data !== undefined) {
            const mime = response.headers?.['content-type'] || NFile.getMimeType(targetUrl);
            return await NFile.toDataUrl(response.data, mime);
        }
        return '';
    }

    /**
     * Vérifie si une entrée de cache a dépassé son horodatage d'expiration.
     *
     * @static
     * @private
     * @method #isCacheEntryExpired
     * @param {Response|Object} response - Réponse lue depuis `NCache`.
     * @returns {boolean} Indique si l'entrée est expirée.
     *
     * @example <caption>Exemple 1 : Vérifier une entrée fraîche</caption>
     * // NServiceWorker.#isCacheEntryExpired(res); // false
     *
     * @example <caption>Exemple 2 : Vérifier une entrée expirée</caption>
     * // NServiceWorker.#isCacheEntryExpired(expiredRes); // true
     */
    static #isCacheEntryExpired(response) {
        const rawExp = response?.headers?.get?.('x-nlib-expires-at');
        if (!rawExp) {
            return false;
        }
        const expiresAt = NNumber.toFloat(rawExp, 0);
        return NNumber.isPositive(expiresAt) && NDate.timestamp() > expiresAt;
    }

    /**
     * Enregistre une réponse réseau valide dans `NCache`.
     *
     * @static
     * @private
     * @async
     * @method #cacheNetworkResponse
     * @param {string} url - URL de la ressource.
     * @param {Response|Object} netRes - Réponse réseau.
     * @param {number} [ttl=0] - Durée de vie en cache en secondes.
     * @returns {Promise<boolean>} Indique si la mise en cache a réussi.
     *
     * @example <caption>Exemple 1 : Mettre en cache une réponse</caption>
     * // await NServiceWorker.#cacheNetworkResponse('/api/items', res, 300);
     *
     * @example <caption>Exemple 2 : Mettre en cache un flux cloné</caption>
     * // await NServiceWorker.#cacheNetworkResponse('/api/items', res.clone());
     */
    static async #cacheNetworkResponse(url, netRes, ttl = 0) {
        let entry = typeof netRes.clone === 'function' ? netRes.clone() : netRes;
        if (NNumber.isPositive(ttl) && typeof Response !== 'undefined' && entry instanceof Response) {
            const headers = new Headers(entry.headers);
            headers.set('x-nlib-expires-at', String(NDate.timestamp() + ttl * 1000));
            const buf = await entry.arrayBuffer();
            entry = new Response(buf, {
                status: entry.status,
                statusText: entry.statusText,
                headers
            });
        }
        return await NCache.put(url, entry);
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
     * // NServiceWorker.#emit('enabled', { mode: 'monkey-patch' });
     *
     * @example <caption>Exemple 2 : Émission de désactivation</caption>
     * // NServiceWorker.#emit('disabled', {});
     */
    static #emit(eventName, payload) {
        if (NServiceWorker.#event) {
            NServiceWorker.#event.emit(eventName, payload);
        }
    }
}

export default NServiceWorker;
