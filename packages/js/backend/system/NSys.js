/**
 * @file NSys.js
 * @module @nlib/js-backend/system/NSys
 * @description Gestionnaire statique des informations système et du pont natif.
 * @see NEnv
 * @see NWorker
 * @see NEvent
 * @see NNumber
 * @see NStr
 * @see NArray
 * @see NJson
 * @see NDate
 * @see NUrl
 */

import { NEnv } from '../environment/NEnv.js';
import { NJson } from '../utils/NJson.js';
import { NNumber } from '../utils/NNumber.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NDate } from '../utils/NDate.js';
import { NUrl } from '../utils/NUrl.js';
import { NEvent } from '../core/NEvent.js';
import { NWorker } from '../worker/NWorker.js';

/**
 * Structure de réponse canonique retournée par `NSys.invokeNative()`.
 * @typedef {Object} NNativeResponse
 * @property {boolean} status - Indique si l'appel natif a réussi.
 * @property {string} code - Code machine normalisé (`'OK'` en succès ou code d'erreur).
 * @property {any} data - Charge utile retournée par le conteneur natif.
 * @property {string|null} error - Message d'erreur lisible en cas d'échec.
 * @property {string|null} requestId - Identifiant de corrélation pour les appels asynchrones.
 * @property {Object|null} meta - Métadonnées transverses optionnelles.
 */

/**
 * @class NSys
 * @classdesc Gestionnaire statique des ressources système et du pont natif.
 *
 * @example <caption>Exemple 1 : Inspecter le matériel</caption>
 * console.log(NSys.cpuCores);
 * console.log(NSys.memory);
 * console.log(NSys.screen);
 *
 * @example <caption>Exemple 2 : Surveiller le réseau et mesurer une tâche</caption>
 * NSys.watchNetwork(true, {
 *     onOffline: () => console.log('Hors-ligne'),
 *     onOnline: () => console.log('En ligne')
 * });
 * const report = await NSys.measure('Calcul', async () => 42);
 * console.log(report.durationMs);
 *
 * @example <caption>Exemple 3 : Obtenir le quota de stockage et un instantané système</caption>
 * const storage = await NSys.getStorageQuota();
 * const snapshot = await NSys.getSnapshot();
 * console.log(storage, snapshot);
 */
export class NSys {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Horodatage de démarrage du module système.
     * @type {number}
     * @private
     */
    static #startedAt = NDate.timestamp();

    /**
     * Références internes aux écouteurs réseau actifs.
     * @type {{ onOnline: Function, onOffline: Function }|null}
     * @private
     */
    static #networkHandlers = null;

    // =========================================================================
    // Getters matériels — CPU, Architecture, Mémoire, Écran & Réseau
    // =========================================================================

    /**
     * Retourne le nombre de cœurs logiques du processeur.
     *
     * @readonly
     * @static
     * @type {number}
     *
     * @example <caption>Exemple 1 : Lire le nombre de cœurs CPU</caption>
     * console.log(NSys.cpuCores);
     *
     * @example <caption>Exemple 2 : Vérifier le minimum retourné</caption>
     * console.log(NSys.cpuCores >= 1); // true
     */
    static get cpuCores() {
        if (typeof navigator !== 'undefined' && NNumber.isNumber(navigator.hardwareConcurrency)) {
            return NNumber.max([1, NNumber.toInt(navigator.hardwareConcurrency, 1)]);
        }
        return 1;
    }

    /**
     * Retourne l'architecture matérielle du processeur.
     *
     * @readonly
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Obtenir l'architecture</caption>
     * console.log(NSys.arch);
     *
     * @example <caption>Exemple 2 : Vérifier le type retourné</caption>
     * console.log(typeof NSys.arch); // 'string'
     */
    static get arch() {
        if (typeof process !== 'undefined' && NStr.isString(process.arch)) {
            return process.arch;
        }
        const ua = NEnv.userAgent;
        if (!NStr.isEmpty(ua)) {
            if (NStr.contains(ua, 'arm64', false) || NStr.contains(ua, 'aarch64', false)) return 'arm64';
            if (NStr.contains(ua, 'x86_64', false) || NStr.contains(ua, 'win64', false) || NStr.contains(ua, 'wow64', false) || NStr.contains(ua, 'amd64', false)) return 'x64';
            if (NStr.contains(ua, 'i686', false) || NStr.contains(ua, 'i386', false)) return 'ia32';
            if (NStr.contains(ua, 'armv', false) || NStr.contains(ua, 'armeabi', false) || NStr.contains(ua, 'arm;', false) || NStr.contains(ua, 'arm ', false)) return 'arm';
        }
        return 'unknown';
    }

    /**
     * Retourne la mémoire RAM approximative de l'appareil en gigaoctets.
     *
     * @readonly
     * @static
     * @type {number|null}
     *
     * @example <caption>Exemple 1 : Lire la RAM de l'appareil</caption>
     * console.log(NSys.deviceMemory);
     *
     * @example <caption>Exemple 2 : Adapter un seuil selon la RAM</caption>
     * const ram = NSys.deviceMemory || 4;
     * console.log(ram >= 4);
     */
    static get deviceMemory() {
        if (typeof navigator !== 'undefined' && NNumber.isNumber(navigator.deviceMemory)) {
            return navigator.deviceMemory;
        }
        return null;
    }

    /**
     * Retourne l'état actuel de la mémoire du processus JavaScript.
     *
     * @readonly
     * @static
     * @type {{
     *   used: number,
     *   total: number,
     *   limit: number,
     *   usagePercent: number,
     *   formattedUsed: string,
     *   formattedTotal: string
     * }}
     *
     * @example <caption>Exemple 1 : Inspecter la mémoire utilisée</caption>
     * console.log(NSys.memory.formattedUsed);
     *
     * @example <caption>Exemple 2 : Vérifier le pourcentage d'utilisation</caption>
     * console.log(NSys.memory.usagePercent >= 0); // true
     */
    static get memory() {
        let used = 0;
        let total = 0;
        let limit = 0;

        if (typeof process !== 'undefined' && typeof process.memoryUsage === 'function') {
            const mem = process.memoryUsage();
            used = mem.heapUsed || 0;
            total = mem.heapTotal || 0;
            limit = mem.rss || total;
        } else if (typeof performance !== 'undefined' && performance.memory) {
            used = performance.memory.usedJSHeapSize || 0;
            total = performance.memory.totalJSHeapSize || 0;
            limit = performance.memory.jsHeapSizeLimit || total;
        }

        const base = limit > 0 ? limit : total;
        const usagePercent = base > 0 ? NNumber.percentage(used, base, 2) : 0;

        return {
            used,
            total,
            limit,
            usagePercent,
            formattedUsed: NNumber.formatBytes(used),
            formattedTotal: NNumber.formatBytes(total)
        };
    }

    /**
     * Retourne les dimensions de l'écran et de la fenêtre d'affichage.
     *
     * @readonly
     * @static
     * @type {{
     *   width: number,
     *   height: number,
     *   viewportWidth: number,
     *   viewportHeight: number,
     *   pixelRatio: number,
     *   colorDepth: number,
     *   orientation: 'landscape'|'portrait'
     * }}
     *
     * @example <caption>Exemple 1 : Obtenir l'orientation de l'écran</caption>
     * console.log(NSys.screen.orientation);
     *
     * @example <caption>Exemple 2 : Vérifier le ratio de pixels</caption>
     * console.log(NSys.screen.pixelRatio >= 1); // true
     */
    static get screen() {
        if (typeof window === 'undefined') {
            return {
                width: 0,
                height: 0,
                viewportWidth: 0,
                viewportHeight: 0,
                pixelRatio: 1,
                colorDepth: 24,
                orientation: 'landscape'
            };
        }

        const scr = window.screen;
        const innerW = NNumber.isNumber(window.innerWidth) ? window.innerWidth : 0;
        const innerH = NNumber.isNumber(window.innerHeight) ? window.innerHeight : 0;
        const width = scr && NNumber.isNumber(scr.width) ? scr.width : innerW;
        const height = scr && NNumber.isNumber(scr.height) ? scr.height : innerH;
        const viewportWidth = NNumber.isNumber(window.innerWidth) ? window.innerWidth : width;
        const viewportHeight = NNumber.isNumber(window.innerHeight) ? window.innerHeight : height;
        const pixelRatio = NNumber.isNumber(window.devicePixelRatio) && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
        const colorDepth = scr && NNumber.isNumber(scr.colorDepth) ? scr.colorDepth : 24;
        const orientation = viewportWidth >= viewportHeight ? 'landscape' : 'portrait';

        return {
            width,
            height,
            viewportWidth,
            viewportHeight,
            pixelRatio,
            colorDepth,
            orientation
        };
    }

    /**
     * Retourne les informations sur la connexion réseau courante.
     *
     * @readonly
     * @static
     * @type {{
     *   online: boolean,
     *   effectiveType: string,
     *   downlinkMbps: number|null,
     *   rttMs: number|null,
     *   saveData: boolean
     * }}
     *
     * @example <caption>Exemple 1 : Vérifier l'état du réseau</caption>
     * console.log(NSys.network.online, NSys.network.effectiveType);
     *
     * @example <caption>Exemple 2 : Vérifier le mode économie de données</caption>
     * console.log(typeof NSys.network.saveData); // 'boolean'
     */
    static get network() {
        const online = NEnv.isOnline;
        const conn = typeof navigator !== 'undefined'
            ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection || null)
            : null;

        const effectiveType = conn && NStr.isString(conn.effectiveType) && !NStr.isEmpty(conn.effectiveType)
            ? conn.effectiveType
            : (online ? 'unknown' : 'offline');

        return {
            online,
            effectiveType,
            downlinkMbps: conn && NNumber.isNumber(conn.downlink) ? conn.downlink : null,
            rttMs: conn && NNumber.isNumber(conn.rtt) ? conn.rtt : null,
            saveData: Boolean(conn && conn.saveData)
        };
    }

    // =========================================================================
    // Méthodes publiques — Temps d'Activité, Horloge & Mesure
    // =========================================================================

    /**
     * Retourne le temps écoulé depuis le démarrage de l'environnement.
     *
     * @static
     * @method uptime
     * @param {boolean} [inSeconds=false] - Retourne la durée en secondes lorsque `true`.
     * @returns {number} Temps d'activité écoulé.
     *
     * @example <caption>Exemple 1 : Uptime en millisecondes</caption>
     * console.log(NSys.uptime() >= 0); // true
     *
     * @example <caption>Exemple 2 : Uptime en secondes</caption>
     * console.log(NSys.uptime(true) >= 0); // true
     */
    static uptime(inSeconds = false) {
        let elapsedMs = NDate.timestamp() - NSys.#startedAt;
        if (typeof process !== 'undefined' && typeof process.uptime === 'function') {
            elapsedMs = process.uptime() * 1000;
        } else if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
            elapsedMs = performance.now();
        }
        return inSeconds ? NNumber.round(elapsedMs / 1000, 2) : NNumber.floor(elapsedMs, 0);
    }

    /**
     * Retourne un horodatage haute résolution en millisecondes.
     *
     * @static
     * @method hrtime
     * @returns {number} Temps haute résolution en millisecondes.
     *
     * @example <caption>Exemple 1 : Obtenir le temps haute résolution</caption>
     * const t0 = NSys.hrtime();
     * console.log(typeof t0); // 'number'
     *
     * @example <caption>Exemple 2 : Calculer un intervalle</caption>
     * const start = NSys.hrtime();
     * const delta = NSys.hrtime() - start;
     * console.log(delta >= 0); // true
     */
    static hrtime() {
        if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
            return performance.now();
        }
        return NDate.timestamp();
    }

    /**
     * Exécute une fonction et mesure son temps d'exécution.
     *
     * @async
     * @static
     * @method measure
     * @param {string} label - Nom de l'opération mesurée.
     * @param {Function} fn - Fonction à exécuter.
     * @returns {Promise<{ label: string, durationMs: number, result: any, success: boolean, code?: string, error?: string }>} Rapport d'exécution.
     *
     * @example <caption>Exemple 1 : Mesurer une tâche asynchrone</caption>
     * const report = await NSys.measure('Calcul', async () => 42);
     * console.log(report.label, report.result, report.durationMs >= 0);
     *
     * @example <caption>Exemple 2 : Mesurer une tâche synchrone</caption>
     * const report = await NSys.measure('Somme', () => 1 + 2);
     * console.log(report.success, report.result); // true 3
     */
    static async measure(label, fn) {
        const taskLabel = NStr.isString(label) && !NStr.isEmpty(NStr.trim(label)) ? NStr.trim(label) : 'task';
        if (typeof fn !== 'function') {
            return {
                success: false,
                code: 'ERR_MEASURE_EXECUTION',
                error: 'Fonction de mesure invalide',
                label: taskLabel,
                durationMs: 0,
                result: null
            };
        }
        const start = NSys.hrtime();
        try {
            const result = await fn();
            const durationMs = NNumber.round(NSys.hrtime() - start, 3);
            return {
                success: true,
                label: taskLabel,
                durationMs,
                result
            };
        } catch (error) {
            const durationMs = NNumber.round(NSys.hrtime() - start, 3);
            return {
                success: false,
                code: 'ERR_MEASURE_EXECUTION',
                error: NJson.getString(error, 'message', 'Erreur lors de la mesure'),
                label: taskLabel,
                durationMs,
                result: null
            };
        }
    }

    // =========================================================================
    // Méthodes publiques — Batterie, Quota de Stockage & Presse-papiers
    // =========================================================================

    /**
     * Récupère l'état de la batterie de l'appareil.
     *
     * @async
     * @static
     * @method getBattery
     * @returns {Promise<{ level: number, charging: boolean, chargingTime: number, dischargingTime: number }|null>} État de la batterie.
     *
     * @example <caption>Exemple 1 : Lire le niveau de batterie</caption>
     * const bat = await NSys.getBattery();
     * if (bat) { console.log(bat.level); }
     *
     * @example <caption>Exemple 2 : Vérifier le type de résultat</caption>
     * const bat = await NSys.getBattery();
     * console.log(bat === null || typeof bat.level === 'number'); // true
     */
    static async getBattery() {
        if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
            try {
                const battery = await navigator.getBattery();
                const level = NNumber.isNumber(battery.level) ? NNumber.round(battery.level * 100, 0) : 100;
                const chargingTime = NNumber.isNumber(battery.chargingTime) ? battery.chargingTime : 0;
                const dischargingTime = NNumber.isNumber(battery.dischargingTime) ? battery.dischargingTime : 0;
                return {
                    level,
                    charging: Boolean(battery.charging),
                    chargingTime,
                    dischargingTime
                };
            } catch {
                return null;
            }
        }
        return null;
    }

    /**
     * Interroge le quota de stockage local disponible.
     *
     * @async
     * @static
     * @method getStorageQuota
     * @returns {Promise<{
     *   usage: number,
     *   quota: number,
     *   usagePercent: number,
     *   formattedUsage: string,
     *   formattedQuota: string
     * }>} Informations sur l'espace de stockage.
     *
     * @example <caption>Exemple 1 : Consulter l'espace de stockage</caption>
     * const storage = await NSys.getStorageQuota();
     * console.log(storage.formattedUsage, storage.formattedQuota);
     *
     * @example <caption>Exemple 2 : Vérifier le pourcentage d'occupation</caption>
     * const storage = await NSys.getStorageQuota();
     * console.log(storage.usagePercent >= 0); // true
     */
    static async getStorageQuota() {
        if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
            try {
                const estimate = await navigator.storage.estimate();
                const usage = NNumber.isNumber(estimate.usage) ? estimate.usage : 0;
                const quota = NNumber.isNumber(estimate.quota) ? estimate.quota : 0;
                return {
                    usage,
                    quota,
                    usagePercent: quota > 0 ? NNumber.percentage(usage, quota, 2) : 0,
                    formattedUsage: NNumber.formatBytes(usage),
                    formattedQuota: NNumber.formatBytes(quota)
                };
            } catch {
                // Repli par défaut ci-dessous
            }
        }
        return {
            usage: 0,
            quota: 0,
            usagePercent: 0,
            formattedUsage: '0 B',
            formattedQuota: '0 B'
        };
    }

    /**
     * Copie un texte dans le presse-papiers du système.
     *
     * @async
     * @static
     * @method copyToClipboard
     * @param {string} text - Texte à copier.
     * @returns {Promise<boolean>} Indique si la copie a réussi.
     *
     * @example <caption>Exemple 1 : Copier un texte</caption>
     * const ok = await NSys.copyToClipboard('Texte copié');
     *
     * @example <caption>Exemple 2 : Copier une chaîne vide</caption>
     * console.log(await NSys.copyToClipboard('')); // false
     */
    static async copyToClipboard(text) {
        if (!NStr.isString(text) || text.length === 0) {
            return false;
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch {
                return false;
            }
        }
        return false;
    }

    /**
     * Lit le contenu texte du presse-papiers système.
     *
     * @async
     * @static
     * @method readFromClipboard
     * @returns {Promise<string>} Texte lu depuis le presse-papiers.
     *
     * @example <caption>Exemple 1 : Lire le presse-papiers</caption>
     * const content = await NSys.readFromClipboard();
     * console.log(typeof content); // 'string'
     *
     * @example <caption>Exemple 2 : Récupérer le texte copié</caption>
     * const text = await NSys.readFromClipboard();
     * console.log(text);
     */
    static async readFromClipboard() {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
            try {
                return await navigator.clipboard.readText();
            } catch {
                return '';
            }
        }
        return '';
    }

    // =========================================================================
    // Méthodes publiques — Navigation Navigateur & Partage
    // =========================================================================

    /**
     * Retourne l'URL courante du navigateur.
     *
     * @static
     * @method getBrowserUrl
     * @returns {string} URL courante.
     *
     * @example <caption>Exemple 1 : Lire l'URL courante</caption>
     * const url = NSys.getBrowserUrl();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'un paramètre</caption>
     * const hasToken = NStr.contains(NSys.getBrowserUrl(), 'token=');
     */
    static getBrowserUrl() {
        return typeof window !== 'undefined' && window.location && NStr.isString(window.location.href)
            ? window.location.href
            : '';
    }

    /**
     * Met à jour le titre du document courant.
     *
     * @static
     * @method setBrowserTitle
     * @param {string} title - Nouveau titre à appliquer.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Définir le titre applicatif</caption>
     * NSys.setBrowserTitle('Tableau de bord');
     *
     * @example <caption>Exemple 2 : Effacer le titre</caption>
     * NSys.setBrowserTitle('');
     */
    static setBrowserTitle(title) {
        const nextTitle = title !== null && title !== undefined ? String(title) : '';
        if (typeof document !== 'undefined') {
            document.title = nextTitle;
        }
    }

    /**
     * Remplace l'entrée courante de l'historique navigateur.
     *
     * @static
     * @method setBrowserUrl
     * @param {string} url - Nouvelle URL à appliquer.
     * @param {any} [state=null] - État associé à l'entrée d'historique.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Remplacer l'URL courante</caption>
     * NSys.setBrowserUrl('/profile?tab=info');
     *
     * @example <caption>Exemple 2 : Remplacer l'URL avec un état personnalisé</caption>
     * NSys.setBrowserUrl('/items/42', { itemId: 42 });
     */
    static setBrowserUrl(url, state = null) {
        if (!NUrl.isValid(url, { allowRelative: true })) {
            return;
        }
        if (typeof window !== 'undefined' && window.history && typeof window.history.replaceState === 'function') {
            try {
                window.history.replaceState(state, '', NStr.trim(url));
            } catch {
                // Ignorer les erreurs d'origine
            }
        }
    }

    /**
     * Empile une nouvelle entrée dans l'historique navigateur.
     *
     * @static
     * @method pushBrowserUrl
     * @param {string} url - URL à empiler.
     * @param {any} [state=null] - État associé à l'entrée d'historique.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Empiler une nouvelle route</caption>
     * NSys.pushBrowserUrl('/orders/108');
     *
     * @example <caption>Exemple 2 : Empiler une route avec état</caption>
     * NSys.pushBrowserUrl('/search?q=nlib', { query: 'nlib' });
     */
    static pushBrowserUrl(url, state = null) {
        if (!NUrl.isValid(url, { allowRelative: true })) {
            return;
        }
        if (typeof window !== 'undefined' && window.history && typeof window.history.pushState === 'function') {
            try {
                window.history.pushState(state, '', NStr.trim(url));
            } catch {
                // Ignorer les erreurs d'origine
            }
        }
    }

    /**
     * Effectue un retour dans l'historique du navigateur.
     *
     * @static
     * @method browserBack
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Revenir à la page précédente</caption>
     * NSys.browserBack();
     *
     * @example <caption>Exemple 2 : Déclencher un retour navigateur</caption>
     * if (!win.back()) {
     *     NSys.browserBack();
     * }
     */
    static browserBack() {
        if (typeof window !== 'undefined' && window.history && typeof window.history.back === 'function') {
            window.history.back();
        }
    }

    /**
     * Ouvre une URL dans le navigateur système.
     *
     * @static
     * @method openUrl
     * @param {string} url - URL à ouvrir.
     * @param {string} [target='_blank'] - Cible de navigation.
     * @returns {Window|null} Référence de la fenêtre ouverte.
     *
     * @example <caption>Exemple 1 : Ouvrir un lien externe</caption>
     * NSys.openUrl('https://example.com');
     *
     * @example <caption>Exemple 2 : Ouvrir dans le même onglet</caption>
     * NSys.openUrl('/docs', '_self');
     */
    static openUrl(url, target = '_blank') {
        if (!NUrl.isValid(url, { allowRelative: true })) {
            return null;
        }
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
            const safeTarget = NStr.isString(target) && !NStr.isEmpty(NStr.trim(target)) ? NStr.trim(target) : '_blank';
            return window.open(NStr.trim(url), safeTarget);
        }
        return null;
    }

    /**
     * Charge une URL dans la vue courante.
     *
     * @static
     * @method loadUrl
     * @param {string} url - URL de destination.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Rediriger vers une page interne</caption>
     * NSys.loadUrl('/login');
     *
     * @example <caption>Exemple 2 : Rediriger vers une page externe</caption>
     * NSys.loadUrl('https://example.com/auth');
     */
    static loadUrl(url) {
        if (!NUrl.isValid(url, { allowRelative: true })) {
            return;
        }
        if (typeof window !== 'undefined' && window.location && typeof window.location.assign === 'function') {
            window.location.assign(NStr.trim(url));
        }
    }

    /**
     * Partage des données via le système natif ou le navigateur.
     *
     * @async
     * @static
     * @method share
     * @param {Object} [data={}] - Données de partage.
     * @returns {Promise<boolean>} Indique si le partage a réussi.
     *
     * @example <caption>Exemple 1 : Partager une page</caption>
     * await NSys.share({ title: 'NLib', url: 'https://example.com' });
     *
     * @example <caption>Exemple 2 : Partager un texte</caption>
     * await NSys.share({ title: 'Note', text: 'Contenu partagé' });
     */
    static async share(data = {}) {
        const opts = NJson.isNJson(data) && !NArray.isArray(data) ? data : {};
        if (NEnv.isWebView) {
            const res = await NSys.invokeNative({
                type: ['app', 'share'],
                params: opts
            });
            return Boolean(res && res.status);
        }
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
            try {
                await navigator.share(opts);
                return true;
            } catch {
                return false;
            }
        }
        return false;
    }

    // =========================================================================
    // Méthodes publiques — Surveillance Réseau & Communication Hôte Natif
    // =========================================================================

    /**
     * Active ou désactive l'écoute des changements d'état réseau.
     *
     * @static
     * @method watchNetwork
     * @param {boolean} [enable=true] - Active ou désactive la surveillance.
     * @param {Object} [callbacks={}] - Fonctions de rappel associées.
     * @param {Function} [callbacks.onOnline] - Rappel lors du retour en ligne.
     * @param {Function} [callbacks.onOffline] - Rappel lors du passage hors-ligne.
     * @returns {typeof NSys} La classe `NSys`.
     *
     * @example <caption>Exemple 1 : Activer la surveillance réseau</caption>
     * NSys.watchNetwork(true, {
     *     onOffline: (net) => console.log('Hors-ligne', net),
     *     onOnline: (net) => console.log('En ligne', net)
     * });
     *
     * @example <caption>Exemple 2 : Désactiver la surveillance réseau</caption>
     * NSys.watchNetwork(false);
     */
    static watchNetwork(enable = true, callbacks = {}) {
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
            return NSys;
        }

        if (NSys.#networkHandlers) {
            window.removeEventListener('online', NSys.#networkHandlers.onOnline);
            window.removeEventListener('offline', NSys.#networkHandlers.onOffline);
            NSys.#networkHandlers = null;
        }

        if (!enable) {
            return NSys;
        }

        const cbs = NJson.isNJson(callbacks) && !NArray.isArray(callbacks) ? callbacks : {};
        const onOnlineCb = NJson.getFunction(cbs, 'onOnline', null);
        const onOfflineCb = NJson.getFunction(cbs, 'onOffline', null);

        const onOnline = () => {
            if (onOnlineCb) {
                try {
                    onOnlineCb(NSys.network);
                } catch {
                    // Ignorer les erreurs du rappel
                }
            }
        };
        const onOffline = () => {
            if (onOfflineCb) {
                try {
                    onOfflineCb(NSys.network);
                } catch {
                    // Ignorer les erreurs du rappel
                }
            }
        };

        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        NSys.#networkHandlers = { onOnline, onOffline };

        return NSys;
    }

    /**
     * Transmet une requête de paramètres à l'hôte OS natif via le pont natif.
     *
     * @async
     * @static
     * @method invokeNative
     * @param {Object} [params={}] - Objet de paramètres transmis au pont natif.
     * @returns {Promise<NNativeResponse>} Réponse normalisée renvoyée par le conteneur natif.
     *
     * @example <caption>Exemple 1 : Envoyer une requête système au pont natif</caption>
     * const res = await NSys.invokeNative({ type: ['app', 'vibrate'], params: { duration: 150 } });
     * console.log(res.status, res.code, res.data);
     *
     * @example <caption>Exemple 2 : Exécuter une requête native avec délai</caption>
     * const info = await NSys.invokeNative({ type: ['app', 'deviceInfo'], timeout: 5000 });
     * if (info.status) { console.log(info.data); }
     */
    static async invokeNative(params = {}) {
        try {
            if (!NJson.isNJson(params) || NArray.isArray(params)) {
                return NSys.#buildNativeResponse({
                    status: false,
                    code: 'INVALID_PARAMS',
                    error: 'Paramètres invalides fournis à invokeNative.'
                });
            }

            if (NEnv.isWorker) {
                const response = await NWorker.requestMain('invokeNative', params);
                const payload = response && response.result !== undefined ? response.result : response;
                return NSys.#normalizeNativeResponse(payload);
            }

            if (!NEnv.isWebView) {
                return NSys.#buildNativeResponse({
                    status: false,
                    code: 'NO_APP',
                    error: "L'application s'exécute hors WebView hôte."
                });
            }

            if (typeof window === 'undefined' || !window.NLibNativeBridge || typeof window.NLibNativeBridge.invoke !== 'function') {
                return NSys.#buildNativeResponse({
                    status: false,
                    code: 'NO_NATIVE_BRIDGE',
                    error: 'Le pont natif window.NLibNativeBridge.invoke est introuvable.'
                });
            }

            if (!window.NLibNativeBridgeEvent) {
                window.NLibNativeBridgeEvent = NEvent.create();
            }

            const result = await window.NLibNativeBridge.invoke(params);
            if (result === undefined || result === null) {
                return NSys.#buildNativeResponse({
                    status: false,
                    code: 'NO_RESULT',
                    error: 'Aucun résultat retourné par le pont natif.'
                });
            }

            if (result.isAsync && result.requestId) {
                const directTimeout = NJson.getNumber(params, 'timeout', 0);
                const nestedTimeout = NJson.getNumber(params, ['params', 'timeout'], 0);
                const timeoutMs = directTimeout > 0 ? directTimeout : (nestedTimeout > 0 ? nestedTimeout : 30000);

                return new Promise((resolve) => {
                    let settled = false;
                    let timer = null;

                    const cleanup = () => {
                        if (timer) {
                            clearTimeout(timer);
                            timer = null;
                        }
                        window.NLibNativeBridgeEvent.off('invokenative', onResponse);
                        window.NLibNativeBridgeEvent.off('requestapp', onResponse);
                    };

                    const onResponse = (data) => {
                        if (settled || !data || result.requestId !== data.requestId) {
                            return;
                        }
                        settled = true;
                        cleanup();
                        resolve(NSys.#normalizeNativeResponse(data, result.requestId));
                    };

                    timer = setTimeout(() => {
                        if (settled) {
                            return;
                        }
                        settled = true;
                        cleanup();
                        resolve(NSys.#buildNativeResponse({
                            status: false,
                            code: 'ERR_TIMEOUT',
                            error: `Délai d'attente dépassé (${timeoutMs}ms) pour la requête native id: ${result.requestId}.`,
                            requestId: result.requestId
                        }));
                    }, timeoutMs);

                    window.NLibNativeBridgeEvent.on('invokenative', onResponse);
                    window.NLibNativeBridgeEvent.on('requestapp', onResponse);
                });
            }

            return NSys.#normalizeNativeResponse(result);
        } catch (error) {
            const msg = NJson.getString(error, 'message', 'Erreur inattendue lors de la communication avec le pont natif.');
            return NSys.#buildNativeResponse({
                status: false,
                code: 'ERR_NATIVE_INVOKE',
                error: msg,
                meta: { cause: msg }
            });
        }
    }

    /**
     * Construit une réponse native normalisée.
     *
     * @private
     * @static
     * @method #buildNativeResponse
     * @param {Object} [options={}] - Champs de la réponse.
     * @returns {NNativeResponse} Réponse normalisée.
     *
     * @example <caption>Exemple 1 : Réponse de succès</caption>
     * const ok = NSys.#buildNativeResponse({ status: true, data: { ping: true } });
     *
     * @example <caption>Exemple 2 : Réponse d'erreur</caption>
     * const err = NSys.#buildNativeResponse({ status: false, code: 'NO_APP', error: 'Hors WebView.' });
     */
    static #buildNativeResponse(options = {}) {
        const status = Boolean(options.status);
        const rawCode = NStr.isString(options.code) ? NStr.trim(options.code) : '';
        const code = !NStr.isEmpty(rawCode) ? rawCode : (status ? 'OK' : 'ERR_NATIVE_INVOKE');
        const rawError = NStr.isString(options.error) ? NStr.trim(options.error) : '';
        const error = status ? null : (!NStr.isEmpty(rawError) ? rawError : 'Erreur lors de la communication avec le pont natif.');
        const rawReqId = NStr.isString(options.requestId) ? NStr.trim(options.requestId) : '';
        const requestId = !NStr.isEmpty(rawReqId) ? rawReqId : null;
        const meta = NJson.isNJson(options.meta) && !NArray.isArray(options.meta) ? options.meta : null;

        return {
            status,
            code,
            data: options.data !== undefined ? options.data : null,
            error,
            requestId,
            meta
        };
    }

    /**
     * Normalise une réponse brute issue du pont natif vers `NNativeResponse`.
     *
     * @private
     * @static
     * @method #normalizeNativeResponse
     * @param {any} raw - Réponse brute du conteneur natif.
     * @param {string|null} [fallbackRequestId=null] - Identifiant de corrélation par défaut.
     * @returns {NNativeResponse} Réponse normalisée.
     *
     * @example <caption>Exemple 1 : Normaliser une réponse legacy</caption>
     * const res = NSys.#normalizeNativeResponse({ success: true, result: 42 });
     *
     * @example <caption>Exemple 2 : Normaliser une valeur brute</caption>
     * const res = NSys.#normalizeNativeResponse({ version: '1.0' });
     */
    static #normalizeNativeResponse(raw, fallbackRequestId = null) {
        if (raw === undefined || raw === null) {
            return NSys.#buildNativeResponse({
                status: false,
                code: 'NO_RESULT',
                error: 'Aucun résultat retourné par le pont natif.',
                requestId: fallbackRequestId
            });
        }

        if (NJson.isNJson(raw) && !NArray.isArray(raw)) {
            const hasStatus = typeof raw.status === 'boolean';
            const hasOk = typeof raw.ok === 'boolean';
            const hasSuccess = typeof raw.success === 'boolean';
            const hasErrorString = NStr.isString(raw.error) && !NStr.isEmpty(NStr.trim(raw.error));

            if (hasStatus || hasOk || hasSuccess || hasErrorString) {
                const status = hasStatus ? raw.status : (hasOk ? raw.ok : (hasSuccess ? raw.success : false));
                const rawCode = NJson.getString(raw, 'code', '');
                const rawMsg = NJson.getString(raw, 'message', '');
                const rawErr = NJson.getString(raw, 'error', '');
                const code = rawCode || (!status && rawErr && rawMsg ? rawErr : '');
                const error = status ? null : (rawMsg || rawErr || rawCode || null);
                const requestId = NJson.getString(raw, 'requestId', '') || fallbackRequestId;
                const meta = NJson.isNJson(raw.meta) && !NArray.isArray(raw.meta) ? raw.meta : null;

                let data = null;
                if (NJson.has(raw, 'data')) {
                    data = raw.data;
                } else if (NJson.has(raw, 'result')) {
                    data = raw.result;
                } else if (status) {
                    const envelopeKeys = ['status', 'ok', 'success', 'code', 'error', 'message', 'requestId', 'meta'];
                    const extra = {};
                    let hasExtra = false;
                    for (const key of Object.keys(raw)) {
                        if (!NArray.contains(envelopeKeys, key)) {
                            extra[key] = raw[key];
                            hasExtra = true;
                        }
                    }
                    data = hasExtra ? extra : null;
                }

                return NSys.#buildNativeResponse({ status, code, data, error, requestId, meta });
            }
        }

        return NSys.#buildNativeResponse({
            status: true,
            code: 'OK',
            data: raw,
            error: null,
            requestId: fallbackRequestId
        });
    }

    /**
     * Génère un rapport complet de l'état du système.
     *
     * @async
     * @static
     * @method getSnapshot
     * @returns {Promise<Object>} Instantané complet de l'état système.
     *
     * @example <caption>Exemple 1 : Obtenir un diagnostic complet</caption>
     * const snap = await NSys.getSnapshot();
     * console.log(snap.cpuCores, snap.environment.os);
     *
     * @example <caption>Exemple 2 : Sérialiser le diagnostic en JSON</caption>
     * console.log(typeof NJson.stringify(await NSys.getSnapshot())); // 'string'
     */
    static async getSnapshot() {
        const [battery, storage] = await Promise.all([
            NSys.getBattery(),
            NSys.getStorageQuota()
        ]);

        return {
            ...NSys.toJSON(),
            storage,
            battery
        };
    }

    /**
     * Sérialise l'état synchrone du système en objet JSON.
     *
     * @static
     * @method toJSON
     * @returns {Object} Représentation JSON du système.
     *
     * @example <caption>Exemple 1 : Convertir en JSON</caption>
     * console.log(NSys.toJSON().cpuCores >= 1); // true
     *
     * @example <caption>Exemple 2 : Consulter la section mémoire</caption>
     * console.log(typeof NSys.toJSON().memory); // 'object'
     */
    static toJSON() {
        return {
            uptimeSeconds: NSys.uptime(true),
            cpuCores: NSys.cpuCores,
            arch: NSys.arch,
            deviceMemoryGb: NSys.deviceMemory,
            environment: NEnv.info,
            memory: NSys.memory,
            screen: NSys.screen,
            network: NSys.network
        };
    }

}

export default NSys;
