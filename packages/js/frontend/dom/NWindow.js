/**
 * @file NWindow.js
 * @module @nlib/js-frontend/dom/NWindow
 * @description Composant fenêtre applicative de NLib orchestrant les vues `NFrame`, la navigation et le cycle de vie.
 * @see NObject
 * @see NFrame
 */

import {
    NObject,
    NConfig,
    NSys,
    NStr,
    NArray,
    NJson,
    NServiceWorker,
    NLang,
    NStorage,
    NWorker,
    NEnv,
    NService
} from '../../backend/index.js';
import NJournal from '../../backend/log/NJournal.js';
import { NTag } from './elements/NTag.js';

/**
 * @class NWindow
 * @extends NObject
 * @classdesc Conteneur applicatif gérant les vues `NFrame`, la navigation, l'historique et le cycle de vie.
 *
 * @see NObject
 * @see NFrame
 *
 * @example <caption>Exemple 1 : Initialiser NWindow et enregistrer une frame</caption>
 * const app = NWindow.create({
 *     theme: 'auto',
 *     styleName: 'glass'
 * });
 * app.registerFrame('https://app.example.com/home', HomeFrame);
 * app.navigate('https://app.example.com/home');
 *
 * @example <caption>Exemple 2 : Récupérer l'instance unique et revenir en arrière</caption>
 * const win = NWindow.instance();
 * if (win) {
 *     win.back();
 * }
 *
 * @example <caption>Exemple 3 : Changer la langue et réappliquer les traductions</caption>
 * await NWindow.instance()?.setLanguage('en');
 */
export class NWindow extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Conteneur `NTag` (`div.n-window`) hébergeant les frames de la fenêtre.
     * @type {NTag|null}
     */
    #container = null;

    /**
     * URL initiale résolue à l'ouverture de la fenêtre.
     * @type {string}
     */
    #initialUrl = '';

    /**
     * Registre des classes de frames enregistrées pour le routage (ordre d'insertion) avec leurs URLs et options.
     * @type {Map<Function, { routes: string[], overlay: boolean, includes: boolean }>}
     */
    #frameRegistry = new Map();

    /**
     * Liste des instances `NFrame` actuellement montées.
     * @type {Array<import('./components/frames/NFrame.js').NFrame>}
     */
    #frames = [];

    /**
     * Frame actuellement active au premier plan.
     * @type {import('./components/frames/NFrame.js').NFrame|null}
     */
    #currentFrame = null;

    /**
     * Pile d'historique de navigation interne contenant uniquement les liens des frames.
     * @type {Array<string>}
     */
    #history = [];

    /**
     * Compteur de z-index pour les frames flottantes superposées.
     * @type {number}
     */
    #overlayZIndex = 1000;

    /**
     * Liste des fonctions de détachement des écouteurs DOM/navigateur.
     * @type {Array<Function>}
     */
    #cleanups = [];

    /**
     * Coordonnée Y de départ pour la détection du pull-to-refresh.
     * @type {number|null}
     */
    #pullStartY = null;

    /**
     * Dernier déplacement vertical mesuré lors du geste pull-to-refresh.
     * @type {number}
     */
    #pullDeltaY = 0;

    /**
     * Indicateur visuel affiché lors du geste pull-to-refresh.
     * @type {NTag|null}
     */
    #pullIndicatorTag = null;

    /**
     * Écouteurs globaux attachés sur `document` / `window` pour `scroll` et `resize` (initialisation paresseuse).
     * @type {Map<string, {target: EventTarget, handler: Function}>|null}
     */
    #globalBridges = null;

    /**
     * Promesse résolue lorsque la configuration en arrière-plan (`#configure()`) est terminée.
     * @type {Promise<void>|null}
     */
    #readyPromise = null;

    /**
     * Indique si la notification native de chargement de la première frame a déjà été émise.
     * @type {boolean}
     */
    #nativeReadySent = false;

    #journalId = 0;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance de `NWindow` et initialise le conteneur applicatif.
     *
     * @param {object} [options={}] - Options de configuration de la fenêtre.
     * @param {string} [options.theme='auto'] - Thème appliqué à la fenêtre (`'light'`, `'dark'`, `'auto'`, `'system'`).
     * @param {string} [options.styleName='default'] - Style visuel appliqué à la fenêtre (`'default'`, `'solid'`, `'outline'`, `'flat'`, `'fluent'`, `'glass'`, `'material'`, `'minimal'`, `'neumorphism'`).
     * @param {Object<string, any>} [options.config] - Configuration JSON transmise à `NConfig`.
     * @param {Object<string, any>} [options.serviceWorker] - Options transmises à `NServiceWorker.configure()`.
     * @param {Object<string, any>} [options.worker] - Options transmises à `NWorker.init()`.
     * @param {Object<string, any>} [options.language] - Options de langue transmises au worker.
     * @param {Object<string, any>} [options.service] - Options transmises à `NService.start()`.
     *
     * @example <caption>Exemple 1 : Création standard</caption>
     * const win = NWindow.create({ theme: 'light', styleName: 'default' });
     *
     * @example <caption>Exemple 2 : Configuration complète avec tous les modules</caption>
     * const app = NWindow.create({
     *     theme: 'auto',
     *     styleName: 'glass',
     *     config: {
     *         baseUrl: 'https://api.example.com',
     *         name: 'MonApp',
     *         version: 1,
     *         logDir: 'logs',
     *         uploadDir: 'uploads',
     *         uploadUrl: 'https://cdn.example.com/uploads'
     *     },
     *     serviceWorker: {
     *         entryPoint: '/sw.js',
     *         precache: ['/index.html', '/app.js']
     *     },
     *     worker: {
     *         url: '/worker.js',
     *         type: 'module'
     *     },
     *     language: {
     *         language: 'fr',
     *         availableLanguages: ['fr', 'en'],
     *         defaults: { save: 'Save' },
     *         languages: { fr: { save: 'Enregistrer' } }
     *     },
     *     service: {
     *         url: 'https://api.example.com/events',
     *         driver: 'sse'
     *     }
     * });
     */
    constructor() {
        super();
    }

    /**
     * Crée ou retourne l'instance unique de `NWindow`.
     *
     * @param {object} [options={}] - Options de configuration de la fenêtre.
     * @returns {NWindow} Instance unique initialisée.
     *
     * @example <caption>Exemple 1 : Création standard</caption>
     * const win = NWindow.create({ theme: 'light' });
     *
     * @example <caption>Exemple 2 : Création avec style personnalisé</caption>
     * const win = NWindow.create({ theme: 'auto', styleName: 'glass' });
     */
    static create(options = {}) {
        if (typeof document !== 'undefined' && document.body?._nwindow) {
            return document.body._nwindow;
        }
        const instance = super.create(options);
        const currentUrl = NSys.getBrowserUrl();
        const welcomeLink = instance.getWelcomeUrl();
        if (welcomeLink && currentUrl.includes(welcomeLink)) {
            instance.setInitialUrl(instance.getHomeUrl() || '');
        } else {
            instance.setInitialUrl(currentUrl);
        }

        const initialParams = instance.linkToParams(instance.getInitialUrl());
        if (initialParams) {
            initialParams.isFirst = true;
            const resolved = instance.resolveFrame(initialParams);
            if (resolved?.overlay) {
                instance.setInitialUrl('');
            }
        }
        if (instance.getWelcomeUrl()) {
            instance.navigate(instance.getWelcomeUrl());
        } else {
            instance.openInitialLink(instance.getHomeUrl());
        }
        return instance;
    }

    /**
     * Retourne une promesse résolue lorsque la configuration asynchrone de la fenêtre est terminée.
     *
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Attendre la fin de la configuration avant un appel SQL</caption>
     * await win.ready();
     *
     * @example <caption>Exemple 2 : Chaîner après ready()</caption>
     * win.ready().then(() => console.log('Configuration prête'));
     */
    ready() {
        return this.#readyPromise || Promise.resolve();
    }

    /**
     * Initialise le conteneur applicatif, les modules et le routage de la fenêtre.
     *
     * @protected
     * @param {object} [options={}] - Options de configuration de la fenêtre.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Redéfinir init() dans une sous-classe</caption>
     * class AppWindow extends NWindow {
     *     init(options = {}) {
     *         super.init(options);
     *         console.log('Fenêtre prête');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Appeler super.init()</caption>
     * class CustomWindow extends NWindow {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        super.init(options);

        NConfig.configure(NJson.getObject(options, 'config', null));

        const opts = options && typeof options === 'object' ? options : {};
        if (opts.theme) {
            NWindow.setGlobalTheme(opts.theme);
        } else {
            NWindow.setGlobalTheme('auto');
        }
        if (opts.styleName) {
            NWindow.setGlobalStyle(opts.styleName);
        } else {
            NWindow.setGlobalStyle("default");
        }

        this.#container = NTag.create({
            tagName: 'div',
            classes: ['n-window__container']
        });

        if (typeof document !== 'undefined' && document.body) {
            Object.defineProperty(document.body, '_nwindow', {
                value: this,
                configurable: true,
                writable: false
            });
            document.body.classList.add('n-window');
            document.body.appendChild(this.#container.element);
        }

        this.#bindBrowserEvents();
        this.#bindPullToRefresh();
        const opt = NJson.getObject(options, 'language', null);
        if (opt) {
            const langOpt = { ...opt };
            const available = langOpt.availableLanguages !== undefined ? langOpt.availableLanguages : langOpt.availables;
            if (available !== undefined) {
                NLang.setAvailableLanguages(available);
            }
            if (NStr.equals(NStr.toLower(NStr.trim(langOpt.language)), 'auto')) {
                const resolved = NLang.resolveAvailableLanguage(NEnv.language, langOpt.languages);
                if (resolved) {
                    langOpt.language = resolved;
                } else {
                    delete langOpt.language;
                }
            }
            if (!langOpt.language) {
                langOpt.language = NStorage.getString('language', null);
            }
            NLang.init(langOpt);
        }
        this.#readyPromise = this.#configure(options);
    }

    /**
     * Initialise les services configurés en arrière-plan.
     *
     * @param {object|null} [options=null] - Options passées au constructeur.
     * @returns {Promise<void>}
     * @private
     *
     * @example <caption>Exemple 1 : Configuration lancée automatiquement au démarrage</caption>
     * await this.#configure(options);
     *
     * @example <caption>Exemple 2 : Configuration sans options</caption>
     * await this.#configure();
     */
    async #configure(options = null) {
        try {
            let opt = NJson.getObject(options, 'serviceWorker', null);
            if (opt) {
                NServiceWorker.configure(opt);
            }

            opt = NJson.getObject(options, 'language', null);

            // Lancer NWorker.init() immédiatement pour que NWorker.requestWorker() mette en attente dès le démarrage
            const workerOpt = NJson.getObject(options, 'worker', null);
            const workerPromise = workerOpt ? NWorker.init({ ...workerOpt, language: opt }) : null;
            if (workerPromise) {
                await workerPromise;
            }

            this.#journalId = await NJournal.getLatestId();
            opt = NJson.getObject(options, 'service', null);
            if (NEnv.isBrowser && opt) {
                await NService.start(opt);
                const onServiceChange = () => {
                    this.#syncJournal();
                };
                NService.on('change', onServiceChange);
                this.#cleanups.push(() => NService.off('change', onServiceChange));
            }
        } catch (err) {
            // La configuration en arrière-plan ne doit pas bloquer l'interface
        }

        this.emit('ready', { target: this });
    }

    /**
     * Retourne le conteneur principal hébergeant les frames.
     *
     * @returns {NTag|null} Conteneur `NTag` ou `null`.
     *
     * @example <caption>Exemple 1 : Accéder au conteneur NTag</caption>
     * console.log(win.container?.hasClass('n-window__container')); // true
     *
     * @example <caption>Exemple 2 : Compter les frames montées dans le conteneur</caption>
     * console.log(win.container?.children.length);
     */
    get container() {
        return this.#container;
    }

    /**
     * Retourne l'élément DOM du conteneur principal.
     *
     * @returns {HTMLElement|null} Élément DOM du conteneur ou `null`.
     *
     * @example <caption>Exemple 1 : Accéder au nœud DOM du conteneur</caption>
     * console.log(win.element?.classList.contains('n-window__container')); // true
     *
     * @example <caption>Exemple 2 : Vérifier le montage dans document.body</caption>
     * console.log(win.element?.parentElement === document.body); // true
     */
    get element() {
        return this.#container?.element ?? null;
    }

    /**
     * Retourne le dernier identifiant de journal synchronisé.
     *
     * @returns {number} Identifiant du journal.
     *
     * @example <caption>Exemple 1 : Lire l'identifiant courant du journal</caption>
     * console.log(win.journalId);
     *
     * @example <caption>Exemple 2 : Utiliser l'identifiant pour une requête</caption>
     * const id = NWindow.instance()?.journalId ?? 0;
     */
    get journalId() {
        return this.#journalId;
    }

    // =========================================================================
    // Accesseur statique
    // =========================================================================

    /**
     * Retourne l'instance unique `NWindow` de la page.
     *
     * @returns {NWindow|null} Instance `NWindow` ou `null` si aucune n'est initialisée.
     *
     * @example <caption>Exemple 1 : Accéder à la fenêtre applicative</caption>
     * const win = NWindow.instance();
     *
     * @example <caption>Exemple 2 : Naviguer depuis n'importe quel module</caption>
     * const win = NWindow.instance();
     * win?.navigate('https://app.example.com/settings');
     */
    static instance() {
        if (typeof document === 'undefined') {
            return null;
        }
        return document.body?._nwindow || null;
    }

    // =========================================================================
    // Accesseurs d'instance
    // =========================================================================

    /**
     * Retourne l'URL de base de l'application.
     *
     * @returns {string} URL de base.
     *
     * @example <caption>Exemple 1 : Lire l'URL de base</caption>
     * const base = win.getBaseUrl();
     *
     * @example <caption>Exemple 2 : Construire une URL d'API relative</caption>
     * const endpoint = 'https://app.example.com/api/users';
     */
    getBaseUrl() {
        const fallback = typeof window !== 'undefined' && window.location ? window.location.origin : '';
        return NConfig.get('baseUrl', fallback) || fallback;
    }

    /**
     * Retourne la liste des instances `NFrame` actuellement gérées.
     *
     * @returns {Array<import('./components/frames/NFrame.js').NFrame>} Copie du tableau de frames.
     *
     * @example <caption>Exemple 1 : Compter les frames ouvertes</caption>
     * const count = win.getFrames().length;
     *
     * @example <caption>Exemple 2 : Parcourir les titres des frames</caption>
     * const titles = win.getFrames().map((f) => f.getTitle());
     */
    getFrames() {
        return [...this.#frames];
    }

    /**
     * Parcourt les frames gérées par la fenêtre avec une fonction de rappel.
     *
     * @param {(frame: import('./components/frames/NFrame.js').NFrame, index: number, frames: Array<import('./components/frames/NFrame.js').NFrame>) => (boolean|void)} callback - Fonction exécutée pour chaque frame.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir toutes les frames</caption>
     * win.forEach((frame, index) => console.log(index, frame.getTitle()));
     *
     * @example <caption>Exemple 2 : Interrompre le parcours</caption>
     * win.forEach((frame) => (frame.getUrl().endsWith('/home') ? false : undefined));
     */
    forEach(callback) {
        NArray.forEach(this.getFrames(), callback);
        return this;
    }

    /**
     * Parcourt les frames gérées par la fenêtre avec une fonction de rappel asynchrone.
     *
     * @param {(frame: import('./components/frames/NFrame.js').NFrame, index: number, frames: Array<import('./components/frames/NFrame.js').NFrame>) => Promise<boolean|void>|boolean|void} callback - Fonction asynchrone exécutée pour chaque frame.
     * @returns {Promise<this>} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir les frames de façon asynchrone</caption>
     * await win.forEachAsync(async (frame) => {
     *     await frame.refresh();
     * });
     *
     * @example <caption>Exemple 2 : Interrompre le parcours asynchrone</caption>
     * await win.forEachAsync(async (frame) => (frame.getUrl().endsWith('/home') ? false : undefined));
     */
    async forEachAsync(callback) {
        await NArray.forEachAsync(this.getFrames(), callback);
        return this;
    }

    /**
     * Retourne la frame actuellement active au premier plan.
     *
     * @returns {import('./components/frames/NFrame.js').NFrame|null} Frame active ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le titre de la frame active</caption>
     * const title = win.getCurrentFrame()?.getTitle();
     *
     * @example <caption>Exemple 2 : Vérifier si une frame est active</caption>
     * const hasActive = win.getCurrentFrame() !== null;
     */
    getCurrentFrame() {
        return this.#currentFrame;
    }

    /**
     * Définit l'URL initiale utilisée au démarrage de la fenêtre.
     *
     * @param {string} url - URL initiale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'URL initiale</caption>
     * win.setInitialUrl('https://app.example.com/dashboard');
     *
     * @example <caption>Exemple 2 : Réinitialiser l'URL initiale</caption>
     * win.setInitialUrl('');
     */
    setInitialUrl(url) {
        this.#initialUrl = typeof url === 'string' ? url.trim() : '';
        return this;
    }

    /**
     * Retourne l'URL initiale résolue lors de la création de la fenêtre.
     *
     * @returns {string} URL initiale ou chaîne vide.
     *
     * @example <caption>Exemple 1 : Lire l'URL initiale détectée</caption>
     * const startUrl = win.getInitialUrl();
     *
     * @example <caption>Exemple 2 : Naviguer vers l'URL initiale ou l'accueil</caption>
     * win.navigate(win.getInitialUrl() || win.getHomeUrl());
     */
    getInitialUrl() {
        return this.#initialUrl;
    }

    /**
     * Exécute la navigation initiale de la fenêtre.
     *
     * @param {string|null} [defaultLink=null] - Lien de repli par défaut.
     * @returns {import('./components/frames/NFrame.js').NFrame|null} Frame activée ou `null`.
     *
     * @example <caption>Exemple 1 : Démarrer la navigation avec repli sur getHomeUrl()</caption>
     * win.openInitialLink();
     *
     * @example <caption>Exemple 2 : Démarrer avec un lien de repli personnalisé</caption>
     * win.openInitialLink('https://app.example.com/welcome');
     */
    openInitialLink(defaultLink = null) {
        if (this.#initialUrl) {
            const frame = this.navigate(this.#initialUrl);
            if (frame) {
                return frame;
            }
        }
        const fallback = defaultLink;
        return fallback ? this.navigate(fallback) : null;
    }

    /**
     * Retourne le lien de la page d'accueil principale (redéfinissable en sous-classe, `null` par défaut).
     *
     * @returns {string|null} Lien de la frame d'accueil ou `null`.
     *
     * @example <caption>Exemple 1 : Naviguer vers la page d'accueil si définie</caption>
     * if (win.getHomeUrl()) { win.navigate(win.getHomeUrl()); }
     *
     * @example <caption>Exemple 2 : Redéfinir getHomeUrl dans une sous-classe</caption>
     * class AppWindow extends NWindow {
     *     getHomeUrl() { return 'https://app.example.com/dashboard'; }
     * }
     */
    getHomeUrl() {
        return null;
    }

    /**
     * Retourne le lien de la page de bienvenue / démarrage (redéfinissable en sous-classe, `null` par défaut).
     *
     * @returns {string|null} Lien de la frame de bienvenue ou `null`.
     *
     * @example <caption>Exemple 1 : Vérifier si un écran de bienvenue est configuré</caption>
     * if (win.getWelcomeUrl()) { win.navigate(win.getWelcomeUrl()); }
     *
     * @example <caption>Exemple 2 : Redéfinir getWelcomeUrl dans une sous-classe</caption>
     * class AppWindow extends NWindow {
     *     getWelcomeUrl() { return 'https://app.example.com/onboarding'; }
     * }
     */
    getWelcomeUrl() {
        return null;
    }

    /**
     * Recherche une instance de frame active correspondant au lien donné.
     *
     * @param {string} link - Lien ou route à rechercher.
     * @returns {import('./components/frames/NFrame.js').NFrame|null} Frame correspondante ou `null`.
     *
     * @example <caption>Exemple 1 : Retrouver une frame déjà montée</caption>
     * const profile = win.getFrame('https://app.example.com/profile');
     *
     * @example <caption>Exemple 2 : Vérifier si une route est déjà ouverte</caption>
     * const isOpen = win.getFrame('https://app.example.com/settings') !== null;
     */
    getFrame(link) {
        if (!link) {
            return null;
        }
        return this.#frames.find((frame) => frame.matchesUrl(link) || frame.getUrl() === link) || null;
    }

    // =========================================================================
    // Registre de frames
    // =========================================================================

    /**
     * Enregistre une classe `NFrame` dans le registre de routage avec une ou plusieurs URLs.
     *
     * @param {string|string[]} routes - URL exacte, tableau d'URLs exactes, ou préfixe/partie d'URL avec `options.includes`.
     * @param {Function} FrameClass - Classe héritant de `NFrame`.
     * @param {boolean|{overlay?: boolean, includes?: boolean}} [options={}] - Options (`overlay`, `includes`) ou booléen `overlay`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : URLs exactes</caption>
     * win.registerFrame(['https://app.example.com/home', 'https://app.example.com/accueil'], HomeFrame)
     *    .registerFrame('https://app.example.com/modal', ModalFrame, { overlay: true });
     *
     * @example <caption>Exemple 2 : Correspondance par inclusion (includes)</caption>
     * win.registerFrame('https://app.example.com/produit/', ProductFrame, { includes: true });
     */
    registerFrame(routes, FrameClass, options = {}) {
        if (typeof FrameClass !== 'function') {
            return this;
        }
        const routeList = (Array.isArray(routes) ? routes : [routes])
            .filter((r) => typeof r === 'string' && r.trim())
            .map((r) => r.trim());

        if (routeList.length === 0) {
            return this;
        }

        const opts = typeof options === 'boolean'
            ? { overlay: options }
            : (options && typeof options === 'object' ? options : {});
        const isOverlay = opts.overlay !== undefined ? Boolean(opts.overlay) : Boolean(FrameClass.overlay);

        this.#frameRegistry.set(FrameClass, {
            routes: routeList,
            overlay: isOverlay,
            includes: Boolean(opts.includes)
        });
        return this;
    }

    /**
     * Supprime une classe de frame ou une URL du registre de routage.
     *
     * @param {Function|string} frameClassOrRoute - Classe `NFrame` ou URL/fragment à retirer.
     * @returns {boolean} `true` si au moins une entrée a été supprimée.
     *
     * @example <caption>Exemple 1 : Retirer par classe de frame</caption>
     * win.unregisterFrame(OnboardingFrame);
     *
     * @example <caption>Exemple 2 : Retirer par URL enregistrée</caption>
     * const removed = win.unregisterFrame('https://app.example.com/legacy');
     */
    unregisterFrame(frameClassOrRoute) {
        if (typeof frameClassOrRoute === 'function') {
            return this.#frameRegistry.delete(frameClassOrRoute);
        }

        let removed = false;
        for (const [FrameClass, meta] of this.#frameRegistry) {
            const nextRoutes = meta.routes.filter((r) => r !== frameClassOrRoute);
            if (nextRoutes.length !== meta.routes.length) {
                removed = true;
                if (nextRoutes.length === 0) {
                    this.#frameRegistry.delete(FrameClass);
                } else {
                    meta.routes = nextRoutes;
                }
            }
        }
        return removed;
    }

    /**
     * Retourne la liste des classes de frames enregistrées dans l'ordre d'inscription.
     *
     * @returns {Array<Function>} Tableau des classes `NFrame` enregistrées.
     *
     * @example <caption>Exemple 1 : Lister les frames enregistrées</caption>
     * const classes = win.getFrameClasses();
     *
     * @example <caption>Exemple 2 : Vérifier si une classe est enregistrée</caption>
     * const hasHome = win.getFrameClasses().includes(HomeFrame);
     */
    getFrameClasses() {
        return Array.from(this.#frameRegistry.keys());
    }

    /**
     * Résout la classe `NFrame` et l'option `overlay` correspondant à une URL ou un objet de navigation.
     * Compare les URLs complètes avec exactitude et les fragments par inclusion (`includes`).
     *
     * @param {string|object} urlOrParams - URL complète ou objet de paramètres normalisés.
     * @returns {{ FrameClass: Function, params: object, overlay: boolean }|null} Correspondance trouvée ou `null`.
     *
     * @example <caption>Exemple 1 : Résoudre une URL complète</caption>
     * const match = win.resolveFrame('https://app.example.com/users/42');
     *
     * @example <caption>Exemple 2 : Résoudre depuis un objet de paramètres</caption>
     * const match = win.resolveFrame(win.linkToParams('https://app.example.com/settings'));
     */
    resolveFrame(urlOrParams) {
        const params = (urlOrParams && typeof urlOrParams === 'object' && urlOrParams.link)
            ? urlOrParams
            : this.linkToParams(urlOrParams);
        const link = String(params.link || '');

        for (const [FrameClass, meta] of this.#frameRegistry) {
            for (const pattern of meta.routes) {
                const matched = meta.includes ? link.includes(pattern) : link === pattern;
                if (matched) {
                    return { FrameClass, params: {}, overlay: meta.overlay };
                }
            }
        }
        return null;
    }

    // =========================================================================
    // Routage, navigation et historique
    // =========================================================================

    /**
     * Convertit un lien textuel ou un objet de paramètres en objet de navigation normalisé.
     *
     * @param {string|object} linkOrParams - URL ou objet de paramètres de navigation.
     * @returns {object} Paramètres normalisés `{ link, path, query, ... }`.
     *
     * @example <caption>Exemple 1 : Analyser une chaîne de lien avec query string</caption>
     * const params = win.linkToParams('https://app.example.com/users?page=2&sort=name');
     *
     * @example <caption>Exemple 2 : Normaliser un objet de paramètres</caption>
     * const params = win.linkToParams({ link: 'https://app.example.com/profile', id: 12 });
     */
    linkToParams(linkOrParams) {
        if (linkOrParams && typeof linkOrParams === 'object') {
            const rawLink = linkOrParams.link || linkOrParams.path || '/';
            const parsed = this.#parseLinkString(rawLink);
            return {
                ...parsed.query,
                ...linkOrParams,
                link: parsed.link,
                path: linkOrParams.path || parsed.path,
                query: { ...parsed.query, ...(linkOrParams.query || {}) }
            };
        }

        const parsed = this.#parseLinkString(typeof linkOrParams === 'string' ? linkOrParams : '/');
        return {
            ...parsed.query,
            ...parsed
        };
    }

    /**
     * Navigue vers un lien ou un objet de paramètres de frame, crée ou réutilise la frame et l'amène au premier plan.
     *
     * @param {string|object} linkOrParams - Lien cible ou objet de paramètres (`link`, `frameClass`, `forceNew`, `isBack`, `target`, etc.).
     * @returns {import('./components/frames/NFrame.js').NFrame|null} Frame activée ou `null` si introuvable/refusée/externe.
     *
     * @example <caption>Exemple 1 : Naviguer vers une route enregistrée</caption>
     * win.navigate('https://app.example.com/home');
     *
     * @example <caption>Exemple 2 : Naviguer en remplaçant la barre d'adresse via isBack</caption>
     * win.navigate({ link: 'https://app.example.com/login', isBack: true });
     */
    navigate(linkOrParams) {
        const rawLink = typeof linkOrParams === 'string'
            ? linkOrParams.trim()
            : (typeof linkOrParams?.link === 'string' ? linkOrParams.link.trim() : '');
        const baseUrl = this.getBaseUrl();

        if (this.#isExternalUrl(rawLink, baseUrl)) {
            const target = typeof linkOrParams === 'object' ? linkOrParams?.target : undefined;
            NSys.openUrl(rawLink, target);
            return null;
        }

        const baseParams = this.linkToParams(linkOrParams);
        let FrameClass = baseParams.frameClass || null;
        let params = baseParams;
        let registeredOverlay;

        if (!FrameClass) {
            const resolved = this.resolveFrame(baseParams);
            if (resolved) {
                FrameClass = resolved.FrameClass;
                params = { ...baseParams, ...resolved.params };
                registeredOverlay = resolved.overlay;
            }
        } else {
            registeredOverlay = this.#frameRegistry.get(FrameClass)?.overlay;
        }

        if (!FrameClass) {
            this.emit('navigation:not-found', { params });
            return null;
        }

        const isOverlay = params.overlay !== undefined
            ? Boolean(params.overlay)
            : (registeredOverlay !== undefined ? registeredOverlay : Boolean(FrameClass.overlay));
        params = { ...params, overlay: isOverlay };

        if (typeof FrameClass.canActivate === 'function') {
            const rawGuard = FrameClass.canActivate(params);
            const guard = (rawGuard && typeof rawGuard === 'object')
                ? rawGuard
                : { status: rawGuard ? 'allow' : 'deny' };

            if (guard.status === 'redirect' && guard.url) {
                const redirectCount = Number(params._redirectCount || 0);
                if (redirectCount >= 5) {
                    this.emit('navigation:denied', { params, FrameClass, reason: 'too-many-redirects', guard });
                    return null;
                }
                this.emit('navigation:redirect', { params, FrameClass, url: guard.url, guard });
                const nextTarget = (guard.params && typeof guard.params === 'object')
                    ? { ...guard.params, link: guard.url, _redirectCount: redirectCount + 1 }
                    : { link: guard.url, _redirectCount: redirectCount + 1 };
                return this.navigate(nextTarget);
            }

            if (guard.status !== 'allow') {
                this.emit('navigation:denied', { params, FrameClass, reason: guard.reason, guard });
                return null;
            }
        }

        let frame = !params.forceNew ? this.getFrame(params.link) : null;
        if (!frame) {
            if (typeof FrameClass.create === 'function') {
                frame = FrameClass.create(params);
            } else {
                frame = new FrameClass(params);
            }
        }

        if (!frame) {
            return null;
        }

        if (!frame.getUrl()) {
            frame.setUrl(params.link);
        }

        if (!this.#frames.includes(frame)) {
            this.#frames.push(frame);
            if (this.#container && frame.element && frame.element.parentNode !== this.#container.element) {
                this.#container.append(frame);
            }
        }

        this.bringToFront(frame, params);
        return frame;
    }

    /**
     * Place une frame au premier plan, gère la superposition flottante, l'activation et l'historique.
     *
     * @param {import('./components/frames/NFrame.js').NFrame} frame - Frame à activer.
     * @param {object} [params={}] - Paramètres et options d'activation (`isBack`, etc.) transmis à `onActivate`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer une frame existante</caption>
     * win.bringToFront(existingFrame, { tab: 'details' });
     *
     * @example <caption>Exemple 2 : Activer une frame lors d'un retour arrière</caption>
     * win.bringToFront(previousFrame, { ...previousParams, isBack: true });
     */
    bringToFront(frame, params = {}) {
        if (!frame) {
            return this;
        }

        const previousFrame = this.#currentFrame;
        const isOverlay = frame.isOverlay();

        if (previousFrame && previousFrame !== frame) {
            if (typeof previousFrame.onDeactivate === 'function') {
                previousFrame.onDeactivate(params);
            }
        }

        if (!isOverlay) {
            for (const item of this.#frames) {
                if (item !== frame) {
                    item.hide();
                }
            }
            frame.show();
        } else {
            this.#overlayZIndex += 1;
            frame.setStyle('z-index', String(this.#overlayZIndex));
            frame.show();
        }

        this.#currentFrame = frame;

        const isBack = Boolean(params.isBack);

        if (typeof frame.onActivate === 'function') {
            frame.onActivate(params);
        }

        if (frame.getTitle()) {
            NSys.setBrowserTitle(frame.getTitle());
        }

        const resolvedLink = this.#parseLinkString(String(params.link || frame.getUrl() || '/')).link;

        if (isBack) {
            NSys.setBrowserUrl(resolvedLink, { link: resolvedLink });
            if (this.#history.length > 0) {
                this.#history[this.#history.length - 1] = resolvedLink;
            } else {
                this.#history.push(resolvedLink);
            }
        } else {
            this.#history.push(resolvedLink);
            NSys.pushBrowserUrl(resolvedLink, { link: resolvedLink });
        }

        this.emit('frame:change', {
            frame,
            previousFrame,
            params: { ...params, link: resolvedLink }
        });

        if (!this.#nativeReadySent) {
            this.#nativeReadySent = true;
            this.#notifyNativeFirstFrameReady(frame, resolvedLink);
        }
        return this;
    }

    /**
     * Informe le conteneur natif WebView (`pageLoaded`) dès le premier rendu de la frame initiale.
     *
     * @param {import('./components/frames/NFrame.js').NFrame} frame - Première frame affichée.
     * @param {string} url - URL de la frame initiale.
     * @returns {Promise<void>}
     * @private
     *
     * @example <caption>Exemple 1 : Notification automatique lors du premier bringToFront()</caption>
     * this.#notifyNativeFirstFrameReady(frame, '/home');
     *
     * @example <caption>Exemple 2 : Notification avec frame de bienvenue</caption>
     * this.#notifyNativeFirstFrameReady(welcomeFrame, '/welcome');
     */
    async #notifyNativeFirstFrameReady(frame, url) {
        if (!NEnv.isWebView) {
            return;
        }

        try {
            if (typeof requestAnimationFrame === 'function') {
                await new Promise((resolve) => requestAnimationFrame(() => resolve()));
            }

            await NSys.invokeNative('pageLoaded');
        } catch {
            // Silencieux si le pont natif rejette ou est indisponible
        }
    }

    /**
     * Revient à la frame précédente (ferme d'abord une frame flottante active, puis remonte l'historique),
     * avec repli éventuel sur `current.getBackLink()` ou `defaultLink`.
     *
     * @param {string|null} [defaultLink=null] - Lien de repli si l'historique et `backLink` sont vides.
     * @returns {boolean} `true` si un retour a été effectué.
     *
     * @example <caption>Exemple 1 : Revenir à la vue précédente</caption>
     * win.back();
     *
     * @example <caption>Exemple 2 : Revenir avec un lien de repli vers l'accueil</caption>
     * win.back('https://app.example.com/home');
     */
    back(defaultLink = null) {
        const current = this.#currentFrame;
        if (!current) {
            const b = defaultLink ? this.navigate({ link: defaultLink, isBack: true }) !== null : false;
            if (!b) {
                NSys.browserBack();
            }
            return b;
        }
        if (!current.canGoBack()) {
            return false;
        }
        if (!defaultLink) {
            defaultLink = current.getBackUrl();
        }
        if (!defaultLink && !NStr.equals(current.getUrl(), this.getHomeUrl())) {
            defaultLink = this.getHomeUrl();
        }

        const activateHistoryTop = () => {
            const targetLink = this.#history[this.#history.length - 1];
            if (!targetLink) {
                return false;
            }
            const targetFrame = this.getFrame(targetLink);
            if (targetFrame) {
                this.bringToFront(targetFrame, { ...this.linkToParams(targetLink), isBack: true });
                return true;
            }
            return this.navigate({ link: targetLink, isBack: true }) !== null;
        };

        if (this.#history.length > 1) {
            this.#history.pop();
            if (activateHistoryTop()) {
                return true;
            }
        }

        if (defaultLink && !NStr.equals(defaultLink, current.getUrl())) {
            const b = this.navigate({ link: defaultLink, isBack: true }) !== null;
            if (!b) {
                NSys.browserBack();
            }
            return b;
        }

        NSys.browserBack();
        return true;
    }

    /**
     * Retire une frame de la fenêtre et détruit optionnellement son instance.
     *
     * @param {import('./components/frames/NFrame.js').NFrame} frame - Frame à retirer.
     * @param {boolean} [destroyFrame=true] - Appelle `frame.destroy()` après retrait.
     * @returns {boolean} `true` si la frame était gérée par cette fenêtre.
     *
     * @example <caption>Exemple 1 : Fermer et détruire une frame</caption>
     * win.removeFrame(modalFrame);
     *
     * @example <caption>Exemple 2 : Détacher une frame sans la détruire</caption>
     * win.removeFrame(cachedFrame, false);
     */
    removeFrame(frame, destroyFrame = true) {
        const index = this.#frames.indexOf(frame);
        if (index === -1) {
            return false;
        }

        this.#frames.splice(index, 1);

        if (this.#currentFrame === frame) {
            this.#currentFrame = null;
        }

        if (destroyFrame && typeof frame.destroy === 'function') {
            frame.destroy();
        } else if (frame.element && frame.element.parentNode) {
            frame.element.parentNode.removeChild(frame.element);
        }

        return true;
    }

    /**
     * Retourne une copie de l'historique interne de navigation (liens des frames).
     *
     * @returns {Array<string>} Pile de liens.
     *
     * @example <caption>Exemple 1 : Consulter l'historique</caption>
     * const history = win.getHistory();
     *
     * @example <caption>Exemple 2 : Vérifier la profondeur de navigation</caption>
     * const depth = win.getHistory().length;
     */
    getHistory() {
        return [...this.#history];
    }

    /**
     * Vide l'historique interne de navigation.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser l'historique après déconnexion</caption>
     * win.clearHistory();
     *
     * @example <caption>Exemple 2 : Vider l'historique puis naviguer</caption>
     * win.clearHistory().navigate({ link: 'https://app.example.com/login', isBack: true });
     */
    clearHistory() {
        this.#history = [];
        return this;
    }

    /**
     * Fait défiler la fenêtre (ou le document) aux coordonnées ou options indiquées.
     *
     * @param {number|ScrollToOptions} [scrollX=0] - Coordonnée horizontale cible ou objet d'options `ScrollToOptions`.
     * @param {number} [scrollY=0] - Coordonnée verticale cible (lorsque `scrollX` est numérique).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remonter en haut de la fenêtre</caption>
     * win.scrollTo(0, 0);
     *
     * @example <caption>Exemple 2 : Défiler en douceur avec options</caption>
     * win.scrollTo({ top: 300, behavior: 'smooth' });
     */
    scrollTo(scrollX = 0, scrollY = 0) {
        const scrollOptions = scrollX && typeof scrollX === 'object'
            ? { left: Number(scrollX.left ?? scrollX.x) || 0, top: Number(scrollX.top ?? scrollX.y) || 0, behavior: scrollX.behavior }
            : { left: Number(scrollX) || 0, top: Number(scrollY) || 0 };

        const target = (typeof window !== 'undefined' && typeof window.scrollTo === 'function')
            ? window
            : (typeof document !== 'undefined' && typeof document.documentElement?.scrollTo === 'function' ? document.documentElement : null);

        if (target) {
            if (typeof globalThis.requestAnimationFrame === 'function') {
                globalThis.requestAnimationFrame(() => {
                    target.scrollTo(scrollOptions);
                });
            } else {
                target.scrollTo(scrollOptions);
            }
        }
        return this;
    }

    // =========================================================================
    // Cycle de vie applicatif
    // =========================================================================

    /**
     * Relaye l'événement de reprise d'onglet vers la frame active.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher la reprise manuellement</caption>
     * win.onResume();
     *
     * @example <caption>Exemple 2 : Enchaîner reprise et focus</caption>
     * win.onResume().onFocus();
     */
    onResume() {
        this.#currentFrame?.onResume?.();
        this.emit('resume', { frame: this.#currentFrame });
        return this;
    }

    /**
     * Relaye l'événement de mise en pause d'onglet vers la frame active et émet `'pause'`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher la pause manuellement</caption>
     * win.onPause();
     *
     * @example <caption>Exemple 2 : Enchaîner pause et perte de focus</caption>
     * win.onPause().onBlur();
     */
    onPause() {
        this.#currentFrame?.onPause?.();
        this.emit('pause', { frame: this.#currentFrame });
        return this;
    }

    /**
     * Relaye l'événement de prise de focus fenêtre vers la frame active et émet `'focus'`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler une prise de focus</caption>
     * win.onFocus();
     *
     * @example <caption>Exemple 2 : Chaîner focus</caption>
     * win.onFocus();
     */
    onFocus() {
        this.#currentFrame?.onFocus?.();
        this.emit('focus', { frame: this.#currentFrame });
        return this;
    }

    /**
     * Relaye l'événement de perte de focus fenêtre vers la frame active et émet `'blur'`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler une perte de focus</caption>
     * win.onBlur();
     *
     * @example <caption>Exemple 2 : Chaîner blur</caption>
     * win.onBlur();
     */
    onBlur() {
        this.#currentFrame?.onBlur?.();
        this.emit('blur', { frame: this.#currentFrame });
        return this;
    }

    // =========================================================================
    // Requêtes Worker -> Main
    // =========================================================================

    /**
     * Réapplique la langue courante (`NLang`) aux composants `.n-lang` du DOM de manière non bloquante.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour l'interface après changement de langue</caption>
     * NLang.setLanguage('en');
     * win.applyLanguage();
     *
     * @example <caption>Exemple 2 : Chaîner avec le défilement</caption>
     * win.applyLanguage().scrollTo(0, 0);
     */
    applyLanguage() {
        if (typeof document === 'undefined') {
            return this;
        }
        const nodes = Array.from(document.querySelectorAll('.n-lang'));
        const sleep = () => new Promise((resolve) => setTimeout(resolve, 0));
        const applyAsync = async () => {
            let processed = 0;
            await NArray.forEachAsync(nodes, async (el) => {
                if (el._ntag && typeof el._ntag.applyLanguage === 'function') {
                    el._ntag.applyLanguage();
                }
                processed += 1;
                if (processed % 50 === 0 && processed < nodes.length) {
                    await sleep();
                }
            });
        };
        applyAsync();
        return this;
    }

    /**
     * Charge, applique et enregistre dans `NStorage` la langue demandée à l'ensemble de la fenêtre.
     * Si la langue n'est pas encore enregistrée dans `NLang`, charge le dictionnaire JSON via `NWorker` (`loadFile`) depuis `url` ou `${baseUrl}/lang/${code}.json`, puis le synchronise avec le worker via `addLanguage`.
     *
     * @param {string} lang - Code de langue BCP 47 (`'fr'`, `'en'`, `'fr-FR'`, etc.).
     * @param {string|null} [url=null] - URL du fichier JSON de traduction à charger si la langue n'est pas encore en mémoire.
     * @returns {Promise<boolean>} `true` si la langue a été activée, sinon `false`.
     *
     * @example <caption>Exemple 1 : Changer la langue via l'URL par défaut</caption>
     * await win.setLanguage('en');
     *
     * @example <caption>Exemple 2 : Charger un dictionnaire JSON depuis une URL personnalisée</caption>
     * const ok = await win.setLanguage('es', '/locales/es.json');
     */
    async setLanguage(lang, url = null) {
        if (!NStr.isString(lang) || NStr.isEmpty(NStr.trim(lang))) {
            return false;
        }
        let code = NStr.trim(lang);
        if (NLang.hasAvailableLanguages()) {
            const availableCode = NLang.resolveAvailableLanguage(code);
            if (!availableCode) {
                return false;
            }
            code = availableCode;
        }

        let loadedDictionary = null;
        if (!NLang.hasLanguage(code)) {
            const providedUrl = NStr.isString(url) ? NStr.trim(url) : '';
            const baseUrl = NStr.trim(this.getBaseUrl()).replace(/\/+$/, '');
            const targetUrl = !NStr.isEmpty(providedUrl)
                ? providedUrl
                : `${baseUrl}/lang/${code}.json`;

            const res = await NWorker.requestWorker('loadFile', { url: targetUrl, responseType: 'json' });
            loadedDictionary = NJson.isPlainObject(res) ? res : null;

            if (loadedDictionary && !NJson.isEmpty(loadedDictionary)) {
                NLang.addLanguage(code, loadedDictionary);
            }
        }

        if (!NLang.hasLanguage(code)) {
            return false;
        }

        NLang.setLanguage(code);
        const activeLang = NLang.getLanguage() || code;
        NStorage.set('language', activeLang);
        if (typeof document !== 'undefined' && document.documentElement) {
            document.documentElement.setAttribute('lang', activeLang);
        }
        if (loadedDictionary && !NJson.isEmpty(loadedDictionary)) {
            await NWorker.requestWorker('addLanguage', { code: activeLang, dictionary: loadedDictionary });
        }
        this.applyLanguage();
        this.emit('language:change', { language: activeLang, target: this });
        return true;
    }

    /**
     * Traite une requête envoyée à la fenêtre via `NWorker.requestMain('window', ...)`.
     *
     * @async
     * @method onRequest
     * @param {string} action - Nom de l'action demandée.
     * @param {Object} [params={}] - Paramètres transmis à l'action.
     * @param {Function|null} [onUpdate=null] - Callback de progression optionnel.
     * @returns {Promise<any>} Résultat retourné à l'appelant.
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe de NWindow</caption>
     * class AppWindow extends NWindow {
     *     async onRequest(action, params, onUpdate) {
     *         if (action === 'getTheme') return { theme: 'dark' };
     *         return super.onRequest(action, params, onUpdate);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Appel direct sur l'instance</caption>
     * const res = await win.onRequest('getTheme');
     */
    async onRequest(action, params = {}, onUpdate = null) {
        if (action === 'recordJournal') {
            this.#syncJournal();
            return true;
        }
        return {
            success: false,
            code: 'MAIN_ACTION_NOT_HANDLED',
            error: 'MAIN_ACTION_NOT_HANDLED',
            message: `Action "${action}" non gérée par NWindow.onRequest().`
        };
    }

    /**
     * Synchronise les entrées du journal serveur depuis le dernier identifiant connu.
     *
     * @returns {Promise<{ journal: Array|null, id: number, target: NWindow }|null>} Données du journal reçues ou `null`.
     * @private
     *
     * @example <caption>Exemple 1 : Synchroniser le journal</caption>
     * await this.#syncJournal();
     *
     * @example <caption>Exemple 2 : Synchroniser sur changement de service</caption>
     * NService.on('change', () => this.#syncJournal());
     */
    async #syncJournal() {
        const journal = await NWorker.requestWorker('request', {
            type: 'getJournal',
            id: this.#journalId
        });
        const entries = Array.isArray(journal) ? journal : NJson.getArray(journal, 'data', null);
        if (entries && entries.length > 0) {
            const last = entries[entries.length - 1];
            this.#journalId = NJson.getInt(last, 'id', this.#journalId);
        }
        const payload = {
            journal: entries,
            id: this.#journalId,
            target: this
        };
        this.emit('newJournal', payload);
        return payload;
    }

    /**
     * Exécute séquentiellement une liste de requêtes vers `NWorker.requestWorker()` en permettant une validation avant chaque appel.
     *
     * @async
     * @param {Array<{resultKey: string, params?: *, action?: string, validate?: (results: Object) => *}>} requests - Liste des requêtes à exécuter.
     * @returns {Promise<Object>} Objet regroupant les résultats indexés par `resultKey`.
     *
     * @example <caption>Exemple 1 : Chaîner deux requêtes avec validation</caption>
     * const data = await win.fetchData([
     *     { resultKey: 'user', params: { type: 'getUser', id: 1 } },
     *     {
     *         resultKey: 'orders',
     *         validate: (results) => (results.user ? { type: 'getOrders', userId: results.user.id } : null)
     *     }
     * ]);
     *
     * @example <caption>Exemple 2 : Utiliser une action personnalisée du worker</caption>
     * const res = await win.fetchData([
     *     { resultKey: 'config', action: 'loadFile', params: { url: '/config.json', responseType: 'json' } }
     * ]);
     */
    async fetchData(requests = []) {
        const results = {};
        if (!Array.isArray(requests)) {
            return results;
        }
        await NArray.forEachAsync(requests, async (element) => {
            if (!NJson.isPlainObject(element)) {
                return;
            }
            const resultKey = NStr.trim(NJson.getString(element, 'resultKey', ''));
            if (NStr.isEmpty(resultKey)) {
                return;
            }
            const action = NStr.trim(NJson.getString(element, 'action', 'request')) || 'request';
            const validate = NJson.getFunction(element, 'validate', null);
            let params = NJson.get(element, 'params', null);
            if (validate) {
                params = await validate(results);
                if (!params) {
                    return;
                }
            }
            try {
                const result = await NWorker.requestWorker(action, params);
                if (result !== undefined && result !== null) {
                    NJson.set(results, resultKey, result);
                }
            } catch (error) {
                console.error(`Erreur lors de la requête pour ${resultKey}:`, error);
            }
        });
        return results;
    }

    // =========================================================================
    // Événements globaux (scroll / resize)
    // =========================================================================

    /**
     * Enregistre un écouteur d'événement et attache, pour `'scroll'` et `'resize'`,
     * un pont vers `document` / `window` en complément du pont DOM `NTag`.
     *
     * @param {string} event - Nom de l'événement.
     * @param {Function} callback - Fonction appelée lors du déclenchement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter le défilement global du document</caption>
     * win.on('scroll', (ev) => console.log('Scroll', window.scrollY));
     *
     * @example <caption>Exemple 2 : Écouter le redimensionnement du viewport</caption>
     * win.on('resize', () => console.log(window.innerWidth, window.innerHeight));
     */
    on(event, callback) {
        super.on(event, callback);
        if (typeof callback === 'function' && !this.#globalBridges?.has(event)) {
            if (event === 'scroll' && typeof document !== 'undefined') {
                const handler = (ev) => this.emit('scroll', ev);
                document.addEventListener('scroll', handler, { passive: true });
                if (!this.#globalBridges) {
                    this.#globalBridges = new Map();
                }
                this.#globalBridges.set('scroll', { target: document, handler });
            } else if (event === 'resize' && typeof window !== 'undefined') {
                const handler = (ev) => this.emit('resize', ev);
                window.addEventListener('resize', handler);
                if (!this.#globalBridges) {
                    this.#globalBridges = new Map();
                }
                this.#globalBridges.set('resize', { target: window, handler });
            }
        }
        return this;
    }

    /**
     * Supprime un ou plusieurs écouteurs et détache les ponts globaux `'scroll'` / `'resize'`
     * lorsqu'aucun écouteur n'est plus actif.
     *
     * @param {string} [event] - Nom de l'événement (tous si omis).
     * @param {Function} [callback] - Fonction spécifique à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur de scroll</caption>
     * win.off('scroll', onScroll);
     *
     * @example <caption>Exemple 2 : Retirer tous les écouteurs de resize</caption>
     * win.off('resize');
     */
    off(event, callback) {
        super.off(event, callback);
        if (!this.#globalBridges) {
            return this;
        }
        if (!event) {
            for (const [evName, { target, handler }] of this.#globalBridges.entries()) {
                target.removeEventListener(evName, handler);
            }
            this.#globalBridges = null;
        } else if (this.listenerCount(event) === 0 && this.#globalBridges.has(event)) {
            const { target, handler } = this.#globalBridges.get(event);
            target.removeEventListener(event, handler);
            this.#globalBridges.delete(event);
            if (this.#globalBridges.size === 0) {
                this.#globalBridges = null;
            }
        }
        return this;
    }

    // =========================================================================
    // Destruction
    // =========================================================================

    /**
     * Libère les écouteurs navigateur, détruit toutes les frames et la balise fenêtre.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'instance applicative</caption>
     * win.destroy();
     *
     * @example <caption>Exemple 2 : Nettoyer lors du démontage de l'application</caption>
     * win.destroy();
     */
    destroy() {
        for (const cleanup of this.#cleanups) {
            cleanup();
        }
        this.#cleanups = [];

        if (this.#globalBridges) {
            for (const [evName, { target, handler }] of this.#globalBridges.entries()) {
                target.removeEventListener(evName, handler);
            }
            this.#globalBridges = null;
        }

        this.#pullIndicatorTag?.destroy();
        this.#pullIndicatorTag = null;

        for (const frame of [...this.#frames]) {
            this.removeFrame(frame, true);
        }
        this.#frames = [];
        this.#currentFrame = null;
        this.#history = [];
        this.#frameRegistry.clear();

        if (typeof document !== 'undefined' && document.body?._nwindow === this) {
            document.body.classList.remove('n-window');
            delete document.body._nwindow;
        }

        this.#container?.destroy();
        this.#container = null;

        super.destroy();
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Détermine de manière sûre si une URL est externe par rapport à `baseUrl` en comparant `origin` et le préfixe de chemin.
     *
     * @param {string} rawLink - URL à vérifier.
     * @param {string} baseUrl - URL de base de l'application.
     * @returns {boolean} `true` si l'URL pointe vers une origine ou un sous-chemin externe.
     *
     * @example <caption>Exemple 1 : Détection d'un domaine usurpé</caption>
     * this.#isExternalUrl('https://app.example.com.evil.com/home', 'https://app.example.com'); // true
     *
     * @example <caption>Exemple 2 : URL interne valide</caption>
     * this.#isExternalUrl('https://app.example.com/home', 'https://app.example.com'); // false
     */
    #isExternalUrl(rawLink, baseUrl) {
        if (!rawLink || !baseUrl || !/^[a-z][a-z\d+\-.]*:\/\//i.test(rawLink)) {
            return false;
        }
        try {
            const target = new URL(rawLink);
            const base = new URL(baseUrl);
            if (target.origin !== base.origin) {
                return true;
            }
            const basePath = base.pathname.replace(/\/+$/, '');
            if (basePath) {
                return target.pathname !== basePath && !target.pathname.startsWith(`${basePath}/`);
            }
            return false;
        } catch {
            return true;
        }
    }

    /**
     * Analyse une chaîne de lien en URL complète normalisée, chemin relatif et paramètres query.
     *
     * @param {string} rawLink - Chaîne de lien brute (relative ou URL complète).
     * @returns {{link: string, path: string, query: object}} Résultat normalisé avec `link` en URL complète.
     *
     * @example <caption>Exemple 1 : URL complète avec paramètres query</caption>
     * this.#parseLinkString('https://app.example.com/users/42?tab=posts');
     * // { link: 'https://app.example.com/users/42?tab=posts', path: '/users/42', query: { tab: 'posts' } }
     *
     * @example <caption>Exemple 2 : URL complète incluant baseUrl</caption>
     * this.#parseLinkString('https://app.example.com/settings?section=theme');
     * // { link: 'https://app.example.com/settings?section=theme', path: '/settings', query: { section: 'theme' } }
     */
    #parseLinkString(rawLink) {
        const cleaned = rawLink && rawLink.trim() ? rawLink.trim() : '/';
        const [rawPath, rawQuery = ''] = cleaned.split('?');
        let path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;

        const baseUrl = (this.getBaseUrl() || '').replace(/\/+$/, '');
        if (baseUrl && cleaned.startsWith(baseUrl)) {
            const relative = cleaned.slice(baseUrl.length).split('?')[0];
            path = relative.startsWith('/') ? relative : `/${relative}`;
        }

        const query = {};
        if (rawQuery) {
            const searchParams = new URLSearchParams(rawQuery);
            for (const [k, v] of searchParams.entries()) {
                query[k] = v;
            }
        }

        const relativeLink = rawQuery ? `${path}?${rawQuery}` : path;
        const link = baseUrl ? `${baseUrl}${relativeLink}` : relativeLink;

        return { link, path, query };
    }

    /**
     * Attache les écouteurs `window` et `document` de navigation et cycle de vie.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Liaison automatique à l'instanciation</caption>
     * this.#bindBrowserEvents();
     *
     * @example <caption>Exemple 2 : Nettoyage lors de destroy()</caption>
     * // Les écouteurs enregistrés dans #cleanups sont retirés par win.destroy().
     */
    #bindBrowserEvents() {
        if (typeof window === 'undefined' || typeof document === 'undefined') {
            return;
        }

        const onPopState = () => {
            this.back();
        };
        const onFocus = () => this.onFocus();
        const onBlur = () => this.onBlur();
        const onPageHide = (event) => {
            if (!event?.persisted) {
                this.destroy();
            }
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                this.onResume();
            } else {
                this.onPause();
            }
        };

        window.addEventListener('popstate', onPopState);
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        window.addEventListener('pagehide', onPageHide);
        document.addEventListener('visibilitychange', onVisibilityChange);

        this.#cleanups.push(
            () => window.removeEventListener('popstate', onPopState),
            () => window.removeEventListener('focus', onFocus),
            () => window.removeEventListener('blur', onBlur),
            () => window.removeEventListener('pagehide', onPageHide),
            () => document.removeEventListener('visibilitychange', onVisibilityChange)
        );
    }

    /**
     * Attache la détection tactile de pull-to-refresh sur l'élément de la fenêtre
     * avec indicateur visuel, vérification du scroll document/frame et gestion de `touchcancel`.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Liaison automatique sur this.element</caption>
     * this.#bindPullToRefresh();
     *
     * @example <caption>Exemple 2 : Activation sur une NFrame enfant</caption>
     * frame.setPullToRefresh(true);
     */
    #bindPullToRefresh() {
        const el = this.element;
        if (!el) {
            return;
        }

        const threshold = 72;
        const maxPull = 110;

        const ensureIndicator = () => {
            if (!this.#pullIndicatorTag) {
                this.#pullIndicatorTag = NTag.create({
                    tagName: 'div',
                    className: 'n-window__pull',
                    attrs: { 'aria-hidden': 'true' }
                });
                this.#pullIndicatorTag.setText('↓');
                this.#pullIndicatorTag.hide();
                this.#container?.append(this.#pullIndicatorTag);
            }
            return this.#pullIndicatorTag;
        };

        const resetIndicator = () => {
            this.#pullStartY = null;
            this.#pullDeltaY = 0;
            if (this.#pullIndicatorTag) {
                this.#pullIndicatorTag
                    .removeClass('n-window__pull--ready', 'n-window__pull--refreshing')
                    .setStyle({ transform: '', opacity: '' })
                    .hide();
            }
        };

        const isAtTop = (frame) => {
            const frameScrollTop = frame.element?.scrollTop ?? 0;
            const docScrollTop = typeof window !== 'undefined'
                ? (window.scrollY ?? document.documentElement?.scrollTop ?? 0)
                : 0;
            return frameScrollTop <= 0 && docScrollTop <= 0;
        };

        const onTouchStart = (event) => {
            const frame = this.#currentFrame;
            if (!frame || !frame.isPullToRefresh() || !isAtTop(frame) || !event.touches?.[0]) {
                this.#pullStartY = null;
                this.#pullDeltaY = 0;
                return;
            }
            this.#pullStartY = event.touches[0].clientY;
            this.#pullDeltaY = 0;
        };

        const onTouchMove = (event) => {
            if (this.#pullStartY === null || !event.touches?.[0]) {
                return;
            }
            const frame = this.#currentFrame;
            if (!frame || !frame.isPullToRefresh() || !isAtTop(frame)) {
                resetIndicator();
                return;
            }

            const deltaY = event.touches[0].clientY - this.#pullStartY;
            this.#pullDeltaY = deltaY;

            if (deltaY <= 0) {
                if (this.#pullIndicatorTag) {
                    this.#pullIndicatorTag.hide();
                }
                return;
            }

            const indicator = ensureIndicator();
            const damped = Math.min(maxPull, deltaY * 0.55);
            const progress = Math.min(1, deltaY / threshold);

            indicator
                .removeClass('n-window__pull--refreshing')
                .setStyle({
                    transform: `translate(-50%, ${Math.round(damped - 36)}px)`,
                    opacity: String(progress)
                })
                .show();

            if (deltaY >= threshold) {
                indicator.addClass('n-window__pull--ready');
            } else {
                indicator.removeClass('n-window__pull--ready');
            }
        };

        const onTouchEnd = (event) => {
            if (this.#pullStartY === null) {
                return;
            }
            const endY = event.changedTouches?.[0]?.clientY;
            const deltaY = typeof endY === 'number' ? endY - this.#pullStartY : this.#pullDeltaY;
            this.#pullStartY = null;
            this.#pullDeltaY = 0;

            if (deltaY >= threshold && this.#currentFrame?.isPullToRefresh()) {
                const indicator = ensureIndicator();
                indicator
                    .removeClass('n-window__pull--ready')
                    .addClass('n-window__pull--refreshing')
                    .setStyle({
                        transform: 'translate(-50%, 12px)',
                        opacity: '1'
                    })
                    .show();

                Promise.resolve(this.#currentFrame.onPullToRefresh())
                    .catch(() => { })
                    .finally(() => {
                        resetIndicator();
                    });
            } else {
                resetIndicator();
            }
        };

        const onTouchCancel = () => {
            resetIndicator();
        };

        el.addEventListener('touchstart', onTouchStart, { passive: true });
        el.addEventListener('touchmove', onTouchMove, { passive: true });
        el.addEventListener('touchend', onTouchEnd, { passive: true });
        el.addEventListener('touchcancel', onTouchCancel, { passive: true });

        this.#cleanups.push(
            () => el.removeEventListener('touchstart', onTouchStart),
            () => el.removeEventListener('touchmove', onTouchMove),
            () => el.removeEventListener('touchend', onTouchEnd),
            () => el.removeEventListener('touchcancel', onTouchCancel)
        );
    }

    // =========================================================================
    // Méthodes statiques — Thème et Style globaux (`document.documentElement`)
    // =========================================================================

    static #globalSystemThemeMql = null;
    static #globalSystemThemeHandler = null;

    /**
     * Détecte le mode du système ou du navigateur (`'dark'` ou `'light'`).
     * @returns {'light'|'dark'}
     * @private
     *
     * @example <caption>Exemple 1 : Résoudre le thème système</caption>
     * const mode = NWindow.#resolveSystemTheme();
     *
     * @example <caption>Exemple 2 : Appliquer sur documentElement</caption>
     * document.documentElement.setAttribute('data-n-theme', NWindow.#resolveSystemTheme());
     */
    static #resolveSystemTheme() {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'light';
    }

    /**
     * Attache un écouteur `matchMedia('(prefers-color-scheme: dark)')` et retourne `{ mql, handler }`.
     * @param {(mode: 'light'|'dark') => void} onChange
     * @returns {{ mql: MediaQueryList, handler: Function }|null}
     * @private
     *
     * @example <caption>Exemple 1 : S'abonner au changement de thème OS</caption>
     * const sub = NWindow.#attachMediaThemeListener((mode) => console.log(mode));
     *
     * @example <caption>Exemple 2 : Mettre à jour documentElement sur changement</caption>
     * NWindow.#attachMediaThemeListener((mode) => document.documentElement.setAttribute('data-n-theme', mode));
     */
    static #attachMediaThemeListener(onChange) {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return null;
        }
        const mql = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (ev) => onChange(ev.matches ? 'dark' : 'light');
        if (typeof mql.addEventListener === 'function') {
            mql.addEventListener('change', handler);
        } else if (typeof mql.addListener === 'function') {
            mql.addListener(handler);
        }
        return { mql, handler };
    }

    /**
     * Détache un écouteur `matchMedia` précédemment attaché.
     * @param {MediaQueryList|null} mql
     * @param {Function|null} handler
     * @private
     *
     * @example <caption>Exemple 1 : Détacher un écouteur global</caption>
     * NWindow.#detachMediaThemeListener(NWindow.#globalSystemThemeMql, NWindow.#globalSystemThemeHandler);
     *
     * @example <caption>Exemple 2 : Détacher un écouteur stocké</caption>
     * NWindow.#detachMediaThemeListener(sub.mql, sub.handler);
     */
    static #detachMediaThemeListener(mql, handler) {
        if (!mql || !handler) {
            return;
        }
        if (typeof mql.removeEventListener === 'function') {
            mql.removeEventListener('change', handler);
        } else if (typeof mql.removeListener === 'function') {
            mql.removeListener(handler);
        }
    }

    /**
     * Détache l'écouteur de changement de thème système s'il est actif.
     * @private
     *
     * @example <caption>Exemple 1 : Arrêter l'écoute globale avant un thème fixe</caption>
     * NWindow.#stopGlobalSystemThemeListener();
     *
     * @example <caption>Exemple 2 : Réinitialiser le thème global</caption>
     * NWindow.#stopGlobalSystemThemeListener();
     */
    static #stopGlobalSystemThemeListener() {
        NWindow.#detachMediaThemeListener(NWindow.#globalSystemThemeMql, NWindow.#globalSystemThemeHandler);
        NWindow.#globalSystemThemeMql = null;
        NWindow.#globalSystemThemeHandler = null;
    }

    /**
     * Définit le thème global sur `document.documentElement` via `data-n-theme` (`'light'`, `'dark'`).
     * Passer `'auto'` ou `'system'` détecte automatiquement le mode du système/navigateur et suit ses changements.
     * Passer `null` ou `''` supprime l'attribut global.
     *
     * @param {'light'|'dark'|'auto'|'system'|null} theme - Thème global à appliquer.
     * @returns {typeof NWindow} La classe `NWindow` pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le mode sombre global</caption>
     * NWindow.setGlobalTheme('dark');
     *
     * @example <caption>Exemple 2 : Suivre automatiquement le thème du système</caption>
     * NWindow.setGlobalTheme('system');
     */
    static setGlobalTheme(theme) {
        if (typeof document === 'undefined' || !document.documentElement) {
            return NWindow;
        }
        const root = document.documentElement;
        if (theme === null || theme === undefined || theme === '') {
            NWindow.#stopGlobalSystemThemeListener();
            root.removeAttribute('data-n-theme');
            return NWindow;
        }
        if (typeof theme !== 'string') {
            return NWindow;
        }
        const normalized = theme.trim().toLowerCase();
        if (!normalized) {
            NWindow.#stopGlobalSystemThemeListener();
            root.removeAttribute('data-n-theme');
            return NWindow;
        }
        if (normalized === 'auto' || normalized === 'system') {
            NWindow.#stopGlobalSystemThemeListener();
            root.setAttribute('data-n-theme', NWindow.#resolveSystemTheme());
            const sub = NWindow.#attachMediaThemeListener((mode) => {
                root.setAttribute('data-n-theme', mode);
            });
            if (sub) {
                NWindow.#globalSystemThemeMql = sub.mql;
                NWindow.#globalSystemThemeHandler = sub.handler;
            }
            return NWindow;
        }
        if (normalized === 'light' || normalized === 'dark') {
            NWindow.#stopGlobalSystemThemeListener();
            root.setAttribute('data-n-theme', normalized);
        }
        return NWindow;
    }

    /**
     * Retourne le thème global défini sur `document.documentElement` (`'light'`, `'dark'` ou `null`).
     *
     * @returns {'light'|'dark'|null} Thème global actif ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le thème global</caption>
     * NWindow.setGlobalTheme('dark');
     * console.log(NWindow.getGlobalTheme()); // 'dark'
     *
     * @example <caption>Exemple 2 : Vérifier après réinitialisation</caption>
     * NWindow.setGlobalTheme(null);
     * console.log(NWindow.getGlobalTheme()); // null
     */
    static getGlobalTheme() {
        if (typeof document === 'undefined' || !document.documentElement) {
            return null;
        }
        return document.documentElement.getAttribute('data-n-theme');
    }

    /**
     * Définit le style visuel global sur `document.documentElement` via `data-n-style`.
     * Passer `null` ou `''` supprime l'attribut global.
     *
     * @param {string|null} styleName - Nom du style visuel (`'default'`, `'solid'`, `'glass'`, etc.).
     * @returns {typeof NWindow} La classe `NWindow` pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer le style glass à toute l'application</caption>
     * NWindow.setGlobalStyle('glass');
     *
     * @example <caption>Exemple 2 : Réinitialiser le style global</caption>
     * NWindow.setGlobalStyle(null);
     */
    static setGlobalStyle(styleName) {
        if (typeof document === 'undefined' || !document.documentElement) {
            return NWindow;
        }
        const root = document.documentElement;
        if (styleName === null || styleName === undefined || styleName === '') {
            root.removeAttribute('data-n-style');
            return NWindow;
        }
        if (typeof styleName !== 'string') {
            return NWindow;
        }
        const normalized = styleName.trim().toLowerCase();
        if (!normalized) {
            root.removeAttribute('data-n-style');
        } else {
            root.setAttribute('data-n-style', normalized);
        }
        return NWindow;
    }

    /**
     * Retourne le style visuel global défini sur `document.documentElement` (`null` si aucun).
     *
     * @returns {string|null} Nom du style global actif ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le style global</caption>
     * NWindow.setGlobalStyle('solid');
     * console.log(NWindow.getGlobalStyle()); // 'solid'
     *
     * @example <caption>Exemple 2 : Vérifier après réinitialisation</caption>
     * NWindow.setGlobalStyle(null);
     * console.log(NWindow.getGlobalStyle()); // null
     */
    static getGlobalStyle() {
        if (typeof document === 'undefined' || !document.documentElement) {
            return null;
        }
        return document.documentElement.getAttribute('data-n-style');
    }
}

export default NWindow;
