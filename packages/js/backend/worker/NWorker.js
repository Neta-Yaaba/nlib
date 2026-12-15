/**
 * @file NWorker.js
 * @module @nlib/js-backend/worker/NWorker
 * @description Classe de gestion et de communication bidirectionnelle pour Web Workers.
 * @see NObject
 * @see NEnv
 * @see NLog
 */

import NJson from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NEnv } from '../environment/NEnv.js';
import { NLog } from '../log/NLog.js';
import { NConfig } from '../config/NConfig.js';
import { NLang } from '../language/NLang.js';
import { NNetwork } from '../requests/NNetwork.js';

/**
 * @class NWorker
 * @classdesc Gestionnaire statique de communication bidirectionnelle (Main <-> Worker) avec repli local lorsque les Web Workers sont indisponibles.
 *
 * @example <caption>Exemple 1 : Initialisation et exécution d'une requête Main -> Worker</caption>
 * await NWorker.init({ url: './calcWorker.js' });
 * const response = await NWorker.requestWorker('addition', { a: 10, b: 20 });
 * console.log(response.result); // 30
 *
 * @example <caption>Exemple 2 : Requête inverse Worker -> Main via NWorker.requestMain()</caption>
 * // Côté Worker (dans calcWorker.js) — relayé vers les handlers enregistrés côté Main :
 * const config = await NWorker.requestMain('getConfig');
 * console.log(config.result);
 *
 * @example <caption>Exemple 3 : Requête avec notification d'avancement (onUpdate)</caption>
 * const response = await NWorker.requestWorker(
 *     'download',
 *     { url: 'https://example.com/data.zip' },
 *     (progress) => console.log('Progression :', progress.result)
 * );
 * console.log('Terminé :', response.result);
 */
export class NWorker {

    // =========================================================================
    // Propriétés statiques privées
    // =========================================================================

    /**
     * Registre des gestionnaires d'actions du Worker (`action -> { handler, instance }`).
     * @type {Map<string, { handler: Function|Object, instance?: Object }>|null}
     * @private
     */
    static #handlers = null;

    /**
     * Compteur interne pour la génération d'identifiants de requête.
     * @type {number}
     * @private
     */
    static #uidCounter = 0;

    /**
     * Instance native `Worker` (côté thread principal) ou `null` si non supporté ou en repli local.
     * @type {Worker|any}
     * @private
     */
    static #worker = null;

    /**
     * Table des requêtes en cours (`id -> { id, action, params, resolve, onUpdate }`).
     * @type {Map<string, { id: string, action: string, params: any, resolve: Function, onUpdate: Function|null }>|null}
     * @private
     */
    static #requests = null;

    /**
     * Indique si le worker a été arrêté manuellement.
     * @type {boolean}
     * @private
     */
    static #terminated = false;

    /**
     * Indique si le Web Worker sous-jacent a validé son démarrage (après réponse au ping).
     * @type {boolean}
     * @private
     */
    static #isRunning = false;

    /**
     * Promesse d'initialisation en cours (ping handshake).
     * @type {Promise<boolean>|null}
     * @private
     */
    static #initPromise = null;

    /**
     * Fonction de résolution de la promesse d'initialisation en cours.
     * @type {Function|null}
     * @private
     */
    static #initResolve = null;

    /**
     * Délai maximal d'attente de la réponse au ping d'initialisation.
     * @type {number}
     * @private
     */
    static #initTimeoutMs = 30000;

    /**
     * Génère un identifiant unique préfixé pour les requêtes Main <-> Worker.
     *
     * @private
     * @static
     * @method #uid
     * @param {string} [prefix='req_'] - Préfixe de l'identifiant.
     * @returns {string} Identifiant unique généré.
     *
     * @example <caption>Exemple 1 : Identifiant de requête Main -> Worker</caption>
     * const id = NWorker.#uid('req_');
     *
     * @example <caption>Exemple 2 : Identifiant de requête inverse Worker -> Main</caption>
     * const id = NWorker.#uid('rev_');
     */
    static #uid(prefix = 'req_') {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return `${prefix}${crypto.randomUUID()}`;
        }
        NWorker.#uidCounter += 1;
        return `${prefix}${Date.now().toString(36)}_${NWorker.#uidCounter}`;
    }

    // =========================================================================
    // Initialisation
    // =========================================================================

    /**
     * Initialise le Web Worker à partir des options fournies (`url`, `type`).
     *
     * @static
     * @async
     * @method init
     * @param {Object} [options={}] - Options de configuration du worker.
     * @param {string|URL} [options.url] - URL ou chemin vers le script du Worker.
     * @param {'module'|'classic'} [options.type='module'] - Type de module du Worker.
     * @returns {Promise<boolean>} `true` si le Web Worker natif a répondu au `ping`, sinon `false` (mode repli local ou erreur).
     *
     * @example <caption>Exemple 1 : Initialiser un worker depuis un script module</caption>
     * const ok = await NWorker.init({ url: './processor.js' });
     *
     * @example <caption>Exemple 2 : Initialiser un worker avec type classique</caption>
     * await NWorker.init({ url: './worker.js', type: 'classic' });
     */
    static async init(options = {}) {
        if (NWorker.#terminated) {
            return false;
        }
        if (NWorker.#isRunning) {
            return true;
        }
        if (NWorker.#initPromise) {
            return NWorker.#initPromise;
        }

        if (NEnv.isWorker && typeof self !== 'undefined') {
            NLog.error('NWorker: Les Web Workers ne sont pas supportés au sein d\'un Web Worker.', {
                code: 'WORKER_UNSUPPORTED_IN_WORKER'
            });
            NWorker.#worker = null;
            NWorker.#isRunning = false;
            return false;
        }

        const workerUrl = NJson.get(options, 'url');
        if (typeof Worker !== 'undefined' && workerUrl) {
            NWorker.#initPromise = new Promise((resolve) => {
                let settled = false;
                let initTimer = null;
                const finishInit = (ok) => {
                    if (!settled) {
                        settled = true;
                        if (initTimer) {
                            clearTimeout(initTimer);
                            initTimer = null;
                        }
                        NWorker.#initResolve = null;
                        NWorker.#initPromise = null;
                        resolve(ok);
                    }
                };
                NWorker.#initResolve = finishInit;

                try {
                    NWorker.#worker = new Worker(workerUrl, {
                        type: NJson.getString(options, 'type', 'module')
                    });

                    NWorker.#worker.onmessage = (event) => {
                        const data = event?.data;
                        if (data?.id === 'ping' && data?.action === 'ping') {
                            NWorker.#isRunning = true;
                            finishInit(true);
                        } else if (data?.reverse === true) {
                            NWorker.#handleReverseRequest(data);
                        } else {
                            NWorker.#onMessage(data);
                        }
                    };

                    NWorker.#worker.onerror = (err) => {
                        NLog.error('NWorker: Erreur interceptée sur le worker natif.', {
                            code: 'ERR_WORKER_EXECUTION',
                            cause: err
                        });
                        NWorker.#worker = null;
                        NWorker.#isRunning = false;
                        finishInit(false);
                    };

                    initTimer = setTimeout(() => {
                        NLog.warn('NWorker: Délai d\'attente dépassé pour le ping d\'initialisation.', {
                            code: 'ERR_WORKER_INIT_TIMEOUT',
                            timeout: NWorker.#initTimeoutMs
                        });
                        const worker = NWorker.#worker;
                        if (worker) {
                            worker.onmessage = null;
                            worker.onerror = null;
                            worker.terminate?.();
                        }
                        NWorker.#worker = null;
                        NWorker.#isRunning = false;
                        finishInit(false);
                    }, NWorker.#initTimeoutMs);

                    NWorker.#worker.postMessage({
                        id: 'ping',
                        action: 'ping',
                        params: { confih: NConfig.all(), language: NJson.getObject(options, 'language', null) }
                    });
                } catch (err) {
                    NLog.warn('NWorker: Impossible d\'instancier le Worker natif, bascule en mode repli.', {
                        code: 'WARN_WORKER_FALLBACK',
                        cause: err
                    });
                    NWorker.#worker = null;
                    NWorker.#isRunning = false;
                    finishInit(false);
                }
            });

            return NWorker.#initPromise;
        }

        return false;
    }

    // =========================================================================
    // Méthodes statiques de gestion des handlers d'actions
    // =========================================================================

    /**
     * Enregistre un gestionnaire pour une action du Worker.
     * Accepte une fonction directe `(params) => any`, un objet doté d'une méthode `request(params)`,
     * une classe avec `request(params)` ou une fabrique `{ factory: () => handler }`.
     *
     * @static
     * @method register
     * @param {string} action - Nom de l'action.
     * @param {Function|{ request: Function }|{ factory: Function }} handler - Gestionnaire, classe, objet ou fabrique.
     * @returns {typeof NWorker} Classe `NWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Enregistrer une fonction directe</caption>
     * NWorker.register('addition', ({ a, b }) => a + b);
     *
     * @example <caption>Exemple 2 : Enregistrer une fabrique ou une classe</caption>
     * NWorker.register('calc', { factory: () => new CalcHandler() });
     */
    static register(action, handler) {
        if (typeof action !== 'string' || !action.trim()) {
            return NWorker;
        }
        const isFunc = typeof handler === 'function';
        const isObj = Boolean(handler && typeof handler === 'object' && (typeof handler.request === 'function' || typeof handler.execute === 'function' || typeof handler.factory === 'function'));
        if (!isFunc && !isObj) {
            return NWorker;
        }

        if (!NWorker.#handlers) {
            NWorker.#handlers = new Map();
        }
        NWorker.#handlers.set(action.trim(), { handler });
        return NWorker;
    }

    /**
     * Supprime le gestionnaire enregistré pour une action.
     *
     * @static
     * @method unregister
     * @param {string} action - Nom de l'action.
     * @returns {typeof NWorker} Classe `NWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer une action</caption>
     * NWorker.unregister('addition');
     *
     * @example <caption>Exemple 2 : Chaînage après suppression</caption>
     * NWorker.unregister('temp').has('temp'); // false
     */
    static unregister(action) {
        if (NWorker.#handlers && typeof action === 'string') {
            NWorker.#handlers.delete(action.trim());
            if (NWorker.#handlers.size === 0) {
                NWorker.#handlers = null;
            }
        }
        return NWorker;
    }

    /**
     * Indique si une action est enregistrée dans le registre du Worker.
     *
     * @static
     * @method has
     * @param {string} action - Nom de l'action.
     * @returns {boolean} `true` si l'action est enregistrée.
     *
     * @example <caption>Exemple 1 : Vérifier une action enregistrée</caption>
     * NWorker.register('ping', () => 'pong');
     * console.log(NWorker.has('ping')); // true
     *
     * @example <caption>Exemple 2 : Action absente</caption>
     * console.log(NWorker.has('inconnue')); // false
     */
    static has(action) {
        return Boolean(NWorker.#handlers && typeof action === 'string' && NWorker.#handlers.has(action.trim()));
    }

    /**
     * Récupère (et instancie paresseusement si nécessaire) le gestionnaire associé à une action.
     *
     * @static
     * @method getHandler
     * @param {string} action - Nom de l'action ciblée.
     * @returns {Function|Object|null} Fonction ou instance du gestionnaire, ou `null` si introuvable.
     *
     * @example <caption>Exemple 1 : Récupérer un handler fonctionnel</caption>
     * const fn = NWorker.getHandler('addition');
     * if (typeof fn === 'function') { await fn({ a: 1, b: 2 }); }
     *
     * @example <caption>Exemple 2 : Action non enregistrée</caption>
     * console.log(NWorker.getHandler('inconnu')); // null
     */
    static getHandler(action) {
        if (!NWorker.#handlers || typeof action !== 'string') {
            return null;
        }
        const entry = NWorker.#handlers.get(action.trim());
        if (!entry) {
            return null;
        }
        if (entry.instance) {
            return entry.instance;
        }

        const { handler } = entry;
        if (typeof handler === 'function') {
            if (typeof handler.prototype?.request === 'function' || typeof handler.prototype?.execute === 'function') {
                entry.instance = new handler();
                return entry.instance;
            }
            return handler;
        }
        if (handler && typeof handler.factory === 'function') {
            entry.instance = handler.factory();
            return entry.instance;
        }
        if (handler && (typeof handler.request === 'function' || typeof handler.execute === 'function')) {
            entry.instance = handler;
            return entry.instance;
        }
        return null;
    }

    /**
     * Résout et exécute le gestionnaire d'une action enregistrée.
     *
     * @private
     * @static
     * @async
     * @method #executeHandler
     * @param {string} action - Nom de l'action.
     * @param {Object} rawParams - Paramètres d'entrée.
     * @returns {Promise<{ found: boolean, result: any }>} Résultat de l'exécution.
     */
    static async #executeHandler(action, rawParams) {
        let handler = NWorker.getHandler(action);
        if (handler && typeof handler.then === 'function') {
            handler = await handler;
        }
        if (typeof handler === 'function') {
            return { found: true, result: await handler(rawParams) };
        }
        if (handler && typeof handler.request === 'function') {
            return { found: true, result: await handler.request(rawParams) };
        }
        if (handler && typeof handler.execute === 'function') {
            return { found: true, result: await handler.execute(rawParams) };
        }
        return { found: false, result: null };
    }

    /**
     * Gestionnaire par défaut de l'action `'loadFile'` permettant de charger une ressource
     * via `NNetwork` selon le type de réponse demandé, en journalisant toute erreur dans `NLog`.
     *
     * @private
     * @static
     * @async
     * @method #loadFileHandler
     * @param {Object} [params={}] - Paramètres de chargement.
     * @param {string} params.url - URL de la ressource à charger.
     * @param {'blob'|'json'|'text'|'arrayBuffer'|'bytes'|'raw'|'head'} [params.responseType='blob'] - Format de lecture (`'head'` pour une requête `HEAD`).
     * @param {boolean} [params.headOnly=false] - Si `true`, exécute uniquement une requête `HEAD` via `NNetwork.head()`.
     * @param {Object} [params.options] - Options complémentaires transmises à `NNetwork.request()` ou `NNetwork.head()`.
     * @returns {Promise<{ ok: boolean, status: number, statusText: string, headers?: Object, data: any, error?: string }>} Réponse réseau structurée.
     *
     * @example <caption>Exemple 1 : Charger un fichier JSON</caption>
     * const res = await NWorker.requestWorker('loadFile', { url: '/api/config.json', responseType: 'json' });
     *
     * @example <caption>Exemple 2 : Charger uniquement les en-têtes (HEAD)</caption>
     * const res = await NWorker.requestWorker('loadFile', { url: '/files/doc.pdf', headOnly: true });
     */
    static async #loadFileHandler(params = {}) {
        const opts = NJson.isPlainObject(params) ? params : {};
        const url = NStr.trim(opts.url);
        if (NStr.isEmpty(url)) {
            NLog.error('NWorker [loadFile]: Le paramètre "url" est requis.', {
                code: 'WORKER_LOAD_FILE_INVALID_URL'
            });
            return {
                ok: false,
                status: 0,
                statusText: 'INVALID_URL',
                headers: {},
                data: null,
                error: 'INVALID_URL'
            };
        }

        const rawType = NStr.isString(opts.responseType) && !NStr.isEmpty(NStr.trim(opts.responseType))
            ? NStr.toLower(NStr.trim(opts.responseType))
            : 'blob';

        const isHead = Boolean(opts.headOnly)
            || NStr.equals(NStr.toUpper(NStr.trim(opts.method)), 'HEAD')
            || rawType === 'head';

        const typeMap = {
            blob: 'blob',
            json: 'json',
            text: 'text',
            arraybuffer: 'arrayBuffer',
            bytes: 'arrayBuffer',
            raw: 'raw',
            head: 'raw'
        };
        const mappedType = typeMap[rawType];
        if (!isHead && !mappedType) {
            NLog.error(`NWorker [loadFile]: Type de réponse non supporté "${opts.responseType}".`, {
                code: 'WORKER_LOAD_FILE_INVALID_TYPE',
                url,
                responseType: opts.responseType
            });
            return {
                ok: false,
                status: 0,
                statusText: 'INVALID_RESPONSE_TYPE',
                headers: {},
                data: null,
                error: 'INVALID_RESPONSE_TYPE'
            };
        }

        const baseOpts = NJson.isPlainObject(opts.options) ? opts.options : {};
        const requestOpts = {
            ...baseOpts,
            method: isHead
                ? 'HEAD'
                : (NStr.isString(opts.method) && !NStr.isEmpty(NStr.trim(opts.method))
                    ? NStr.trim(opts.method)
                    : (baseOpts.method || 'GET')),
            responseType: isHead ? 'raw' : mappedType
        };

        for (const key of ['headers', 'body', 'params', 'timeout', 'signal', 'driver', 'onDownloadProgress']) {
            if (opts[key] !== undefined && requestOpts[key] === undefined) {
                requestOpts[key] = opts[key];
            }
        }

        try {
            const response = isHead
                ? await NNetwork.head({ ...requestOpts, url })
                : await NNetwork.request({ ...requestOpts, url });
            if (!response || !response.status) {
                NLog.error(`NWorker [loadFile]: Échec HTTP ${response?.httpStatus ?? 0} ${response?.statusText || ''} pour "${url}".`.trim(), {
                    code: 'WORKER_LOAD_FILE_HTTP_ERROR',
                    url,
                    status: response?.httpStatus ?? 0,
                    statusText: response?.statusText ?? ''
                });
            }
            if (!response) {
                return {
                    ok: false,
                    status: 0,
                    statusText: 'EMPTY_RESPONSE',
                    headers: {},
                    data: null,
                    error: 'EMPTY_RESPONSE'
                };
            }
            let data = response.data;
            if (rawType === 'bytes' && response?.data instanceof ArrayBuffer) {
                data = new Uint8Array(response.data);
            }
            return {
                ok: Boolean(response.status),
                status: response.httpStatus ?? 0,
                statusText: response.statusText ?? '',
                headers: response.headers ?? {},
                data: isHead ? null : (data ?? null),
                ...(response.error ? { error: response.error } : {})
            };
        } catch (err) {
            NLog.error(`NWorker [loadFile]: Erreur lors du chargement de "${url}".`, {
                code: 'WORKER_LOAD_FILE_ERROR',
                url,
                cause: err
            });
            return {
                ok: false,
                status: 0,
                statusText: err?.message ?? 'NETWORK_ERROR',
                headers: {},
                data: null,
                error: err?.message ?? 'NETWORK_ERROR'
            };
        }
    }

    /**
     * Gestionnaire par défaut de l'action `'addLanguage'` enregistrant un dictionnaire dans `NLang` et activant la langue.
     *
     * @private
     * @static
     * @method #addLanguageHandler
     * @param {Object} [params={}] - Paramètres d'enregistrement.
     * @param {string} params.code - Code de langue BCP 47 (accepte aussi `lang` ou `language`).
     * @param {Object} [params.dictionary={}] - Dictionnaire de traductions (accepte aussi `dict` ou `data`).
     * @returns {{ ok: boolean, code: string }} Résultat contenant le statut et la langue active.
     *
     * @example <caption>Exemple 1 : Enregistrer et activer l'espagnol</caption>
     * const res = await NWorker.requestWorker('addLanguage', { code: 'es', dictionary: { save: 'Guardar' } });
     *
     * @example <caption>Exemple 2 : Enregistrer avec la clé lang</caption>
     * const res = await NWorker.requestWorker('addLanguage', { lang: 'en', dictionary: { save: 'Save' } });
     */
    static #addLanguageHandler(params = {}) {
        const opts = NJson.isPlainObject(params) ? params : {};
        const code = opts.code ?? opts.lang ?? opts.language;
        const dictionary = opts.dictionary ?? opts.dict ?? opts.data ?? {};

        NLang.addLanguage(code, dictionary);
        NLang.setLanguage(code);

        return {
            ok: NLang.hasLanguage(code),
            code: NLang.getLanguage()
        };
    }

    static {
        NWorker.register('loadFile', NWorker.#loadFileHandler);
        NWorker.register('headFile', (params = {}) => NWorker.#loadFileHandler({
            ...(NJson.isPlainObject(params) ? params : {}),
            headOnly: true
        }));
        NWorker.register('addLanguage', NWorker.#addLanguageHandler);
        NWorker.register('request', {
            factory: async () => {
                const { NRequest } = await import('../requests/NRequest.js');
                return NRequest.create();
            }
        });
        NWorker.register('invokeNative', async (params = {}) => {
            const { NSys } = await import('../system/NSys.js');
            return NSys.invokeNative(params);
        });
        NWorker.register('window', async (params = {}) => {
            const { NWindow } = await import('../../frontend/dom/NWindow.js');
            const win = NWindow.instance();
            if (!win) {
                return {
                    status: false,
                    code: 'NO_WINDOW',
                    error: 'Aucune instance NWindow active.'
                };
            }
            const opts = NJson.isPlainObject(params) ? params : {};
            const action = NStr.trim(opts.action || opts.method || opts.type);
            return win.onRequest(action, opts, opts.onUpdate ?? null);
        });
    }

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Indique si le code courant s'exécute dans un Web Worker.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester le contexte</caption>
     * console.log(NWorker.isWorkerContext);
     *
     * @example <caption>Exemple 2 : Conditionnement</caption>
     * if (NWorker.isWorkerContext) { await NWorker.requestMain('getConfig'); }
     */
    static get isWorkerContext() {
        return NEnv.isWorker;
    }

    /**
     * Indique si l'API `Worker` est disponible dans l'environnement courant.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support des Web Workers</caption>
     * console.log(NWorker.isSupported);
     *
     * @example <caption>Exemple 2 : Condition avant initialisation</caption>
     * if (NWorker.isSupported) { await NWorker.init({ url: './worker.js' }); }
     */
    static get isSupported() {
        return typeof Worker !== 'undefined';
    }

    /**
     * Indique si le Web Worker est actif et a confirmé sa disponibilité par handshake.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité du Web Worker</caption>
     * console.log(NWorker.isRunning); // true ou false
     *
     * @example <caption>Exemple 2 : Après terminaison</caption>
     * NWorker.terminate();
     * console.log(NWorker.isRunning); // false
     */
    static get isRunning() {
        return NWorker.#isRunning;
    }

    /**
     * Retourne le nombre de requêtes actuellement en attente de réponse dans le Web Worker.
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Aucune requête en cours</caption>
     * console.log(NWorker.pendingCount); // 0
     *
     * @example <caption>Exemple 2 : Vérification avant terminaison</caption>
     * if (NWorker.pendingCount === 0) { NWorker.terminate(); }
     */
    static get pendingCount() {
        return NWorker.#requests ? NWorker.#requests.size : 0;
    }

    // =========================================================================
    // Méthodes publiques — Envoi de Requêtes (Main -> Worker)
    // =========================================================================

    /**
     * Envoie une requête d'action au Web Worker (ou l'exécute en local si le Worker n'est pas disponible).
     * Protégée par un délai d'attente configurable (timeout, 30s par défaut).
     *
     * @static
     * @async
     * @method requestWorker
     *
     * @param {string} action - Nom de l'action à exécuter.
     * @param {Object} [params={}] - Paramètres d'entrée transmis à l'action (peut contenir `params.timeout`).
     * @param {Function|null} [onUpdate=null] - Callback optionnel `(step) => void` appelé lors des progressions intermédiaires.
     * @param {number|null} [timeout=null] - Délai d'attente maximum en millisecondes (30000ms par défaut, 0 pour désactiver).
     * @returns {Promise<{ id?: string, action: string, params: any, result: any, error?: any, success?: boolean, code?: string }>} Résultat de la requête.
     *
     * @example <caption>Exemple 1 : Appel direct d'une action avec délai par défaut (30s)</caption>
     * const res = await NWorker.requestWorker('sum', { list: [1, 2, 3, 4] });
     * console.log(res.result); // 10
     *
     * @example <caption>Exemple 2 : Appel avec timeout personnalisé et suivi de progression</caption>
     * const res = await NWorker.requestWorker(
     *     'download',
     *     { url: 'https://example.com/file' },
     *     (step) => console.log('Progression :', step.result),
     *     15000 // 15 secondes max
     * );
     */
    static async requestWorker(action, params = {}, onUpdate = null, timeout = null) {
        const id = NWorker.#uid('req_');
        const hasUpdateHandler = typeof onUpdate === 'function';
        const timeoutMs = (typeof timeout === 'number' && timeout >= 0)
            ? timeout
            : ((NJson.isPlainObject(params) && typeof params.timeout === 'number' && params.timeout >= 0)
                ? params.timeout
                : 30000);
        const requestStartedAt = Date.now();
        const getRemainingTimeout = () => timeoutMs > 0
            ? Math.max(0, timeoutMs - (Date.now() - requestStartedAt))
            : 0;
        const buildTimeoutResponse = (requestParams, message) => ({
            success: false,
            code: 'ERR_TIMEOUT',
            error: 'WORKER_TIMEOUT',
            id,
            action,
            params: requestParams,
            result: {
                error: 'WORKER_TIMEOUT',
                message
            }
        });

        // Attendre la fin du démarrage / handshake ping si le worker est en cours d'initialisation
        if (NWorker.#initPromise) {
            if (timeoutMs > 0) {
                const remainingTimeout = getRemainingTimeout();
                if (remainingTimeout === 0) {
                    return buildTimeoutResponse(params, `Délai d'attente dépassé (${timeoutMs}ms) pendant l'initialisation du worker.`);
                }

                let initTimer = null;
                let initTimedOut = false;
                try {
                    await Promise.race([
                        NWorker.#initPromise,
                        new Promise((resolve) => {
                            initTimer = setTimeout(() => {
                                initTimedOut = true;
                                resolve(false);
                            }, remainingTimeout);
                        })
                    ]);
                } finally {
                    if (initTimer) {
                        clearTimeout(initTimer);
                    }
                }
                if (initTimedOut) {
                    return buildTimeoutResponse(params, `Délai d'attente dépassé (${timeoutMs}ms) pendant l'initialisation du worker.`);
                }
            } else {
                await NWorker.#initPromise;
            }
        }

        const executionTimeoutMs = getRemainingTimeout();
        if (timeoutMs > 0 && executionTimeoutMs === 0) {
            return buildTimeoutResponse(params, `Délai d'attente dépassé (${timeoutMs}ms) avant l'exécution de l'action "${action}".`);
        }

        // 1. Mode repli local : pas de Web Worker natif disponible
        if (!NWorker.#worker) {
            const rawParams = NJson.isPlainObject(params)
                ? params
                : { value: params };
            const cleanParams = { ...rawParams };

            if (hasUpdateHandler) {
                rawParams.onUpdate = (stepResult) => {
                    onUpdate({
                        id,
                        action,
                        params: cleanParams,
                        result: stepResult
                    });
                };
            }

            let timer = null;
            try {
                const execPromise = NWorker.#executeHandler(action, rawParams);
                const execution = executionTimeoutMs > 0
                    ? await Promise.race([
                        execPromise,
                        new Promise((_, rejectTimeout) => {
                            timer = setTimeout(() => {
                                rejectTimeout(new Error('TIMEOUT'));
                            }, executionTimeoutMs);
                        })
                    ])
                    : await execPromise;

                if (!execution.found) {
                    NLog.warn(`NWorker: Action "${action}" non enregistrée ou invalide.`);
                    return {
                        success: false,
                        code: 'WORKER_ACTION_ERROR',
                        id,
                        action,
                        params: cleanParams,
                        result: {
                            error: 'WORKER_ACTION_ERROR',
                            message: `Action "${action}" non enregistrée ou invalide.`
                        }
                    };
                }

                return {
                    success: true,
                    id,
                    action,
                    params: cleanParams,
                    result: execution.result
                };
            } catch (err) {
                if (err?.message === 'TIMEOUT') {
                    NLog.warn(`NWorker: Délai d'attente dépassé (${timeoutMs}ms) pour l'action locale "${action}".`, {
                        code: 'ERR_TIMEOUT',
                        action,
                        timeout: timeoutMs
                    });
                    return buildTimeoutResponse(
                        cleanParams,
                        `Délai d'attente dépassé (${timeoutMs}ms) pour l'action locale "${action}".`
                    );
                }
                NLog.error(`NWorker: Erreur lors de l'exécution locale de l'action "${action}".`, {
                    code: 'WORKER_REQUEST_ERROR',
                    cause: err
                });
                return {
                    success: false,
                    code: 'WORKER_REQUEST_ERROR',
                    id,
                    action,
                    params: cleanParams,
                    result: {
                        error: 'WORKER_REQUEST_ERROR',
                        message: err?.message ?? String(err)
                    }
                };
            } finally {
                if (timer) {
                    clearTimeout(timer);
                }
            }
        }

        // 2. Vérification de l'état du Web Worker
        if (NWorker.#terminated) {
            return {
                success: false,
                code: 'WORKER_TERMINATED',
                id,
                action,
                params,
                result: {
                    error: 'WORKER_TERMINATED',
                    message: 'Le worker a été arrêté.'
                }
            };
        }

        if (!NWorker.isRunning) {
            return {
                success: false,
                code: 'WORKER_NO_RUNNING',
                id,
                action,
                params,
                result: {
                    error: 'WORKER_NO_RUNNING',
                    message: 'Le worker n\'a pas encore confirmé son démarrage.'
                }
            };
        }

        // 3. Envoi via postMessage vers le Web Worker
        if (!NWorker.#requests) {
            NWorker.#requests = new Map();
        }

        return new Promise((resolve) => {
            let timer = null;

            const safeResolve = (val) => {
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                resolve(val);
            };

            const triggerTimeout = () => {
                NWorker.#removeRequest(id);
                NLog.warn(`NWorker: Délai d'attente dépassé (${timeoutMs}ms) pour l'action "${action}".`, {
                    code: 'ERR_TIMEOUT',
                    id,
                    action,
                    timeout: timeoutMs
                });
                safeResolve(buildTimeoutResponse(
                    params,
                    `Délai d'attente dépassé (${timeoutMs}ms) pour l'action "${action}".`
                ));
            };

            if (executionTimeoutMs > 0) {
                timer = setTimeout(triggerTimeout, executionTimeoutMs);
            }

            const requestEntry = {
                id,
                action,
                params,
                timer,
                resolve: safeResolve,
                onUpdate: hasUpdateHandler ? onUpdate : null,
                refreshTimer: () => {
                    if (timer && timeoutMs > 0) {
                        clearTimeout(timer);
                        const remainingTimeout = getRemainingTimeout();
                        if (remainingTimeout === 0) {
                            triggerTimeout();
                            return;
                        }
                        timer = setTimeout(triggerTimeout, remainingTimeout);
                        requestEntry.timer = timer;
                    }
                }
            };

            NWorker.#requests.set(id, requestEntry);

            try {
                NWorker.#worker.postMessage({
                    id,
                    action,
                    params,
                    hasUpdateHandler
                });
            } catch (err) {
                NWorker.#removeRequest(id);
                NLog.error(`NWorker: Échec de postMessage pour l'action "${action}".`, {
                    code: 'WORKER_POST_ERROR',
                    cause: err
                });
                safeResolve({
                    success: false,
                    code: 'WORKER_POST_ERROR',
                    id,
                    action,
                    params,
                    result: {
                        error: 'WORKER_POST_ERROR',
                        message: err?.message ?? String(err)
                    }
                });
            }
        });
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie et Nettoyage
    // =========================================================================

    /**
     * Arrête le Web Worker, résout immédiatement les requêtes en attente avec un statut d'erreur et libère les ressources.
     *
     * @static
     * @method terminate
     * @returns {typeof NWorker} Classe `NWorker` pour chaînage.
     *
     * @example <caption>Exemple 1 : Arrêt propre du worker</caption>
     * NWorker.terminate();
     *
     * @example <caption>Exemple 2 : Confirmation de l'état arrêté</caption>
     * NWorker.terminate();
     * console.log(NWorker.isRunning); // false
     */
    static terminate() {
        if (NWorker.#terminated) {
            return NWorker;
        }
        NWorker.#terminated = true;
        NWorker.#isRunning = false;
        if (NWorker.#initResolve) {
            NWorker.#initResolve(false);
        }

        if (NWorker.#requests) {
            for (const [id, entry] of NWorker.#requests.entries()) {
                if (entry.timer) {
                    clearTimeout(entry.timer);
                    entry.timer = null;
                }
                entry.resolve({
                    success: false,
                    code: 'WORKER_TERMINATED',
                    id,
                    action: entry.action,
                    params: entry.params,
                    result: {
                        error: 'WORKER_TERMINATED',
                        message: 'Le worker a été arrêté.'
                    }
                });
            }
            NWorker.#requests.clear();
            NWorker.#requests = null;
        }

        if (NWorker.#worker) {
            NWorker.#worker.onmessage = null;
            NWorker.#worker.onerror = null;

            if (NEnv.isBrowser && typeof NWorker.#worker.terminate === 'function') {
                NWorker.#worker.terminate();
            }
            NWorker.#worker = null;
        }

        return NWorker;
    }

    /**
     * Arrête le worker et réinitialise ses ressources et écouteurs d'événements.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Destruction en fin de vie</caption>
     * NWorker.destroy();
     *
     * @example <caption>Exemple 2 : Confirmation de l'état arrêté</caption>
     * NWorker.destroy();
     * console.log(NWorker.isRunning); // false
     */
    static destroy() {
        NWorker.terminate();
        NWorker.#terminated = false;
    }

    // =========================================================================
    // Méthodes privées — Requêtes Inverses (Worker -> Main)
    // =========================================================================

    /**
     * Traite une requête inverse émise par le Worker vers le thread principal.
     * Exécute le handler enregistré dans `#handlers` et renvoie le résultat ou l'erreur au Worker via `postMessage`.
     *
     * @private
     * @static
     * @async
     * @method #handleReverseRequest
     * @param {Object} data - Charge utile reçue du Worker via `postMessage`.
     * @param {string} data.id - Identifiant unique de la requête.
     * @param {string} data.action - Nom de l'action demandée.
     * @param {any} data.params - Paramètres de la requête.
     * @param {boolean} data.hasUpdateHandler - Indique si le Worker attend des mises à jour intermédiaires.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Traiter une requête inverse simple</caption>
     * await NWorker.#handleReverseRequest({ id: 'rev_1', action: 'getConfig', params: {}, hasUpdateHandler: false });
     *
     * @example <caption>Exemple 2 : Traiter une requête inverse avec progression</caption>
     * await NWorker.#handleReverseRequest({ id: 'rev_2', action: 'loadItems', params: {}, hasUpdateHandler: true });
     */
    static async #handleReverseRequest(data) {
        const { id, action, hasUpdateHandler } = data;

        const rawParams = NJson.isPlainObject(data.params)
            ? data.params
            : { value: data.params };
        const cleanParams = { ...rawParams };

        if (hasUpdateHandler) {
            rawParams.onUpdate = (stepResult) => {
                NWorker.#worker?.postMessage({
                    id,
                    action,
                    params: cleanParams,
                    result: stepResult,
                    reverseResponse: true,
                    keep: true
                });
            };
        }

        try {
            const execution = await NWorker.#executeHandler(action, rawParams);
            if (!execution.found) {
                NWorker.#worker?.postMessage({
                    id,
                    action,
                    params: cleanParams,
                    result: {
                        error: 'MAIN_ACTION_NOT_HANDLED',
                        message: `Action "${action}" non enregistrée ou invalide.`
                    },
                    reverseResponse: true,
                    keep: false
                });
                return;
            }
            NWorker.#worker?.postMessage({
                id,
                action,
                params: cleanParams,
                result: execution.result,
                reverseResponse: true,
                keep: false
            });
        } catch (err) {
            NWorker.#worker?.postMessage({
                id,
                action,
                params: cleanParams,
                result: {
                    error: 'MAIN_REQUEST_ERROR',
                    message: err?.message ?? String(err)
                },
                reverseResponse: true,
                keep: false
            });
        }
    }

    /**
     * Supprime une requête identifiée de la table interne et réinitialise la Map si elle devient vide.
     *
     * @private
     * @static
     * @method #removeRequest
     * @param {string} id - Identifiant de la requête à retirer.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Retrait après réponse reçue</caption>
     * // NWorker.#removeRequest(id);
     *
     * @example <caption>Exemple 2 : Réinitialisation mémoire automatique</caption>
     * // if (NWorker.#requests.size === 0) NWorker.#requests = null;
     */
    static #removeRequest(id) {
        if (!NWorker.#requests) {
            return;
        }
        const entry = NWorker.#requests.get(id);
        if (entry?.timer) {
            clearTimeout(entry.timer);
            entry.timer = null;
        }
        NWorker.#requests.delete(id);
        if (NWorker.#requests.size === 0) {
            NWorker.#requests = null;
        }
    }

    /**
     * Réceptionne et traite les messages envoyés par le Web Worker vers le thread principal.
     *
     * @private
     * @static
     * @method #onMessage
     * @param {any} data - Charge utile reçue via postMessage.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Notification de progression (keep === true)</caption>
     * NWorker.#onMessage({ id: 'req_1', params: {}, result: { percent: 50 }, keep: true });
     *
     * @example <caption>Exemple 2 : Réponse finale (keep === false)</caption>
     * NWorker.#onMessage({ id: 'req_1', params: {}, result: 'OK', keep: false });
     */
    static #onMessage(data) {
        if (NWorker.#terminated || !NJson.isPlainObject(data)) {
            return;
        }

        if (!NWorker.#requests || !NWorker.#requests.has(data.id)) {
            return;
        }

        const entry = NWorker.#requests.get(data.id);
        const hasError = Boolean(data.error || (NJson.isPlainObject(data.result) && data.result.error));
        const response = {
            success: !hasError,
            id: data.id,
            action: data.action ?? entry.action,
            params: data.params,
            result: data.result
        };

        if (hasError) {
            response.code = data.error || data.result?.error || 'WORKER_ERROR';
            if (data.error) {
                response.error = data.error;
            }
        }

        if (data.keep === true) {
            entry.refreshTimer?.();
            if (typeof entry.onUpdate === 'function') {
                entry.onUpdate(response);
            }
            return;
        }

        NWorker.#removeRequest(data.id);
        entry.resolve(response);
    }

    // =========================================================================
    // Méthode statique de communication inverse (Worker -> Main)
    // =========================================================================

    /**
     * Envoie une requête vers le thread principal et attend la réponse, depuis un Web Worker ou directement depuis le thread principal.
     *
     * @static
     * @async
     * @method requestMain
     * @param {string} action - Nom de l'action Main ciblée.
     * @param {Object} [params={}] - Paramètres transmis au Main (peut contenir `params.timeout`).
     * @param {Function|null} [onUpdate=null] - Callback de progression optionnel.
     * @param {number|null} [timeout=null] - Délai d'attente maximum en millisecondes (30000ms par défaut, 0 pour désactiver).
     * @returns {Promise<{ id: string, action: string, params: any, result: any, error?: any, success?: boolean, code?: string }>} Réponse de l'action Main.
     *
     * @example <caption>Exemple 1 : Récupérer des réglages depuis le Main avec délai par défaut (30s)</caption>
     * const config = await NWorker.requestMain('getConfig', { key: 'theme' });
     * console.log(config.result);
     *
     * @example <caption>Exemple 2 : Appel avec progression et délai personnalisé</caption>
     * const res = await NWorker.requestMain('heavyMainTask', { count: 100 }, (step) => {
     *     console.log('Progression Main :', step.result);
     * }, 15000);
     */
    static async requestMain(action, params = {}, onUpdate = null, timeout = null) {
        if (typeof self !== 'undefined' && typeof self._NWorkerRequestMain === 'function') {
            return self._NWorkerRequestMain(action, params, onUpdate, timeout);
        }

        const id = NWorker.#uid('rev_');
        const rawParams = NJson.isPlainObject(params) ? params : { value: params };
        const cleanParams = { ...rawParams };

        const timeoutMs = (typeof timeout === 'number' && timeout >= 0)
            ? timeout
            : ((NJson.isPlainObject(params) && typeof params.timeout === 'number' && params.timeout >= 0)
                ? params.timeout
                : 30000);

        return new Promise((resolve) => {
            let settled = false;
            let timer = null;

            const safeResolve = (val) => {
                if (settled) return;
                settled = true;
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                resolve(val);
            };

            const triggerTimeout = () => {
                NLog.warn(`NWorker [MainContext]: Délai d'attente dépassé (${timeoutMs}ms) pour requestMain("${action}").`, {
                    code: 'ERR_TIMEOUT',
                    id,
                    action,
                    timeout: timeoutMs
                });
                safeResolve({
                    success: false,
                    code: 'ERR_TIMEOUT',
                    error: 'MAIN_TIMEOUT',
                    id,
                    action,
                    params: cleanParams,
                    result: {
                        error: 'MAIN_TIMEOUT',
                        message: `Délai d'attente dépassé (${timeoutMs}ms) pour la requête vers le Main "${action}".`
                    }
                });
            };

            if (timeoutMs > 0) {
                timer = setTimeout(triggerTimeout, timeoutMs);
            }

            if (typeof onUpdate === 'function') {
                rawParams.onUpdate = (stepResult) => {
                    if (settled) return;
                    if (timer && timeoutMs > 0) {
                        clearTimeout(timer);
                        timer = setTimeout(triggerTimeout, timeoutMs);
                    }
                    onUpdate({ id, action, params: cleanParams, result: stepResult });
                };
            }

            NWorker.#executeHandler(action, rawParams)
                .then((execution) => {
                    if (!execution.found) {
                        safeResolve({
                            success: false,
                            code: 'MAIN_ACTION_NOT_HANDLED',
                            id,
                            action,
                            params: cleanParams,
                            result: {
                                error: 'MAIN_ACTION_NOT_HANDLED',
                                message: `Action "${action}" non enregistrée ou invalide.`
                            }
                        });
                        return;
                    }
                    safeResolve({ id, action, params: cleanParams, result: execution.result });
                })
                .catch((err) => {
                    safeResolve({
                        success: false,
                        code: 'MAIN_REQUEST_ERROR',
                        id,
                        action,
                        params: cleanParams,
                        result: {
                            error: 'MAIN_REQUEST_ERROR',
                            message: err?.message ?? String(err)
                        }
                    });
                });
        });
    }

    // =========================================================================
    // Bloc d'initialisation statique (Contexte Web Worker)
    // =========================================================================

    static {
        if (typeof window === 'undefined' && typeof self !== 'undefined') {

            const reverseRequests = new Map();

            self._NWorkerRequestMain = (action, params = {}, onUpdate = null, timeout = null) => {
                const id = NWorker.#uid('rev_');
                const hasUpdateHandler = typeof onUpdate === 'function';
                const timeoutMs = (typeof timeout === 'number' && timeout >= 0)
                    ? timeout
                    : ((NJson.isPlainObject(params) && typeof params.timeout === 'number' && params.timeout >= 0)
                        ? params.timeout
                        : 30000);

                return new Promise((resolve) => {
                    let timer = null;

                    const safeResolve = (val) => {
                        if (timer) {
                            clearTimeout(timer);
                            timer = null;
                        }
                        resolve(val);
                    };

                    const triggerTimeout = () => {
                        reverseRequests.delete(id);
                        NLog.warn(`NWorker [WorkerContext]: Délai d'attente dépassé (${timeoutMs}ms) pour requestMain("${action}").`, {
                            code: 'ERR_TIMEOUT',
                            id,
                            action,
                            timeout: timeoutMs
                        });
                        safeResolve({
                            success: false,
                            code: 'ERR_TIMEOUT',
                            error: 'MAIN_TIMEOUT',
                            id,
                            action,
                            params,
                            result: {
                                error: 'MAIN_TIMEOUT',
                                message: `Délai d'attente dépassé (${timeoutMs}ms) pour la requête inverse vers le Main "${action}".`
                            }
                        });
                    };

                    if (timeoutMs > 0) {
                        timer = setTimeout(triggerTimeout, timeoutMs);
                    }

                    const requestEntry = {
                        resolve: safeResolve,
                        onUpdate,
                        timer,
                        refreshTimer: () => {
                            if (timer && timeoutMs > 0) {
                                clearTimeout(timer);
                                timer = setTimeout(triggerTimeout, timeoutMs);
                                requestEntry.timer = timer;
                            }
                        }
                    };

                    reverseRequests.set(id, requestEntry);

                    try {
                        self.postMessage({
                            id, action, params,
                            hasUpdateHandler,
                            reverse: true
                        });
                    } catch (err) {
                        if (timer) {
                            clearTimeout(timer);
                            timer = null;
                        }
                        reverseRequests.delete(id);
                        NLog.error(`NWorker [WorkerContext]: Échec postMessage pour requestMain("${action}").`, {
                            code: 'WORKER_POST_ERROR',
                            cause: err
                        });
                        safeResolve({
                            success: false,
                            code: 'WORKER_POST_ERROR',
                            action,
                            params,
                            result: {
                                error: 'WORKER_POST_ERROR',
                                message: err?.message ?? String(err)
                            }
                        });
                    }
                });
            };

            self.addEventListener('message', async (event) => {
                const data = event.data;
                if (!data || typeof data !== 'object' || !data.id) return;

                const { id, action, hasUpdateHandler } = data;

                // Handshake
                if (id === 'ping' && action === 'ping') {
                    try {
                        if (NJson.has(data, ['params', 'config'])) {
                            NConfig.configure(NJson.getObject(data, ['params', 'config'], {}));
                        }
                        if (NJson.has(data, ['params', 'language'])) {
                            NLang.configure(NJson.getObject(data, ['params', 'language'], {}));
                        }
                    } catch (err) {
                        NLog.error('NWorker [WorkerContext]: Échec lors de l\'initialisation au ping.', {
                            code: 'WORKER_PING_INIT_ERROR',
                            cause: err
                        });
                    }
                    self.postMessage({ id, action, result: 1, keep: false });
                    return;
                }

                // Réponse du Main vers le Worker (suite à une requête inverse)
                if (data.reverseResponse === true) {
                    const entry = reverseRequests.get(id);
                    if (!entry) return;
                    const response = { id, action, params: data.params, result: data.result };
                    if (data.keep === true) {
                        entry.refreshTimer?.();
                        entry.onUpdate?.(response);
                        return;
                    }
                    if (entry.timer) {
                        clearTimeout(entry.timer);
                        entry.timer = null;
                    }
                    reverseRequests.delete(id);
                    entry.resolve(response);
                    return;
                }

                // Requête normale Main → Worker (code original inchangé)
                const rawParams = NJson.isPlainObject(data.params)
                    ? data.params
                    : { value: data.params };
                const cleanParams = { ...rawParams };

                if (hasUpdateHandler) {
                    rawParams.onUpdate = (stepResult) => {
                        self.postMessage({
                            id, action,
                            params: cleanParams,
                            result: stepResult,
                            keep: true
                        });
                    };
                }

                try {
                    const execution = await NWorker.#executeHandler(action, rawParams);
                    if (!execution.found) {
                        NLog.warn(`NWorker [WorkerContext]: Action "${action}" non enregistrée ou invalide.`);
                        self.postMessage({
                            id, action, params: cleanParams,
                            result: {
                                error: 'WORKER_ACTION_ERROR',
                                message: `Action "${action}" non enregistrée ou invalide.`
                            },
                            keep: false
                        });
                        return;
                    }
                    self.postMessage({ id, action, params: cleanParams, result: execution.result, keep: false });
                } catch (err) {
                    NLog.error(`NWorker [WorkerContext]: Erreur lors de l'exécution de l'action "${action}".`, {
                        code: 'WORKER_REQUEST_ERROR',
                        cause: err
                    });
                    self.postMessage({
                        id, action, params: cleanParams,
                        result: {
                            error: 'WORKER_REQUEST_ERROR',
                            message: err?.message ?? String(err)
                        },
                        keep: false
                    });
                }
            });
        }
    }
}

export default NWorker;
