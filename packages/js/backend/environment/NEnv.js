/**
 * @file NEnv.js
 * @module @nlib/js-backend/environment/NEnv
 * @description Inspecteur statique de l'environnement d'exécution.
 */

import { NStr } from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NUrl } from '../utils/NUrl.js';

/**
 * @class NEnv
 * @classdesc Fournit les informations sur l'environnement d'exécution JavaScript.
 *
 * @example <caption>Exemple 1 : Détecter le type d'environnement, l'OS et le navigateur</caption>
 * console.log(NEnv.type);    // 'browser' | 'node' | 'worker' | 'unknown'
 * console.log(NEnv.os);      // 'windows' | 'android' | 'ios' | 'macos' | 'linux' | 'harmonyos'
 * console.log(NEnv.browser); // 'chrome' | 'edge' | 'firefox' | 'safari' | 'opera' | 'unknown'
 *
 * @example <caption>Exemple 2 : Vérifier le type d'appareil, WebView et l'état de la connexion</caption>
 * console.log(NEnv.isMobile);  // true / false
 * console.log(NEnv.isWebView); // true si exécuté dans le conteneur OS natif NLib
 * console.log(NEnv.isOnline);  // true si connecté au réseau
 *
 * @example <caption>Exemple 3 : Consulter le résumé complet de l'environnement</caption>
 * console.log(NEnv.language, NEnv.timezone);
 * console.log(NEnv.info);
 */
export class NEnv {

    // =========================================================================
    // Getters statiques — Type d'Environnement (Runtime)
    // =========================================================================

    /**
     * Retourne le type d'environnement d'exécution JavaScript courant.
     *
     * @readonly
     * @static
     * @type {'browser'|'node'|'worker'|'unknown'}
     *
     * @example <caption>Exemple 1 : Lire le type d'environnement</caption>
     * console.log(NEnv.type); // 'browser' ou 'node'
     *
     * @example <caption>Exemple 2 : Tester l'environnement</caption>
     * console.log(NEnv.type === 'browser');
     */
    static get type() {
        if (typeof window !== 'undefined' && typeof document !== 'undefined') {
            return 'browser';
        }
        if (typeof process !== 'undefined' && process.versions?.node) {
            return 'node';
        }
        if (
            (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope)
            || (typeof self === 'object' && self !== null && typeof self.importScripts === 'function')
        ) {
            return 'worker';
        }
        return 'unknown';
    }

    /**
     * Indique si le code s'exécute dans un navigateur.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'environnement est un navigateur</caption>
     * if (NEnv.isBrowser) { console.log('DOM disponible'); }
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NEnv.isBrowser); // 'boolean'
     */
    static get isBrowser() {
        return NEnv.type === 'browser';
    }

    /**
     * Indique si le code s'exécute sous Node.js.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'environnement est Node.js</caption>
     * if (NEnv.isNode) { console.log('Serveur Node.js'); }
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NEnv.isNode); // 'boolean'
     */
    static get isNode() {
        return NEnv.type === 'node';
    }

    /**
     * Indique si le code s'exécute dans un Worker.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'environnement est un Worker</caption>
     * if (NEnv.isWorker) { console.log('Web Worker actif'); }
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NEnv.isWorker); // 'boolean'
     */
    static get isWorker() {
        return NEnv.type === 'worker';
    }

    // =========================================================================
    // Getters statiques — Système d'Exploitation (OS)
    // =========================================================================

    /**
     * Retourne le système d'exploitation courant.
     *
     * @readonly
     * @static
     * @type {'android'|'harmonyos'|'ios'|'windows'|'macos'|'linux'|'unknown'}
     *
     * @example <caption>Exemple 1 : Obtenir le système d'exploitation</caption>
     * console.log(NEnv.os); // ex: 'windows', 'android', 'ios', etc.
     *
     * @example <caption>Exemple 2 : Adapter un comportement selon l'OS</caption>
     * const isApple = NEnv.os === 'ios' || NEnv.os === 'macos';
     */
    static get os() {
        const ua = NEnv.userAgent;
        if (!NStr.isEmpty(ua)) {
            if (NStr.contains(ua, 'openharmony', false) || NStr.contains(ua, 'harmonyos', false) || NStr.contains(ua, 'arkweb', false)) {
                return 'harmonyos';
            }
            if (NStr.contains(ua, 'android', false)) {
                return 'android';
            }
            if (NStr.contains(ua, 'iphone', false) || NStr.contains(ua, 'ipad', false) || NStr.contains(ua, 'ipod', false)) {
                return 'ios';
            }
            if (NStr.contains(ua, 'windows', false)) {
                return 'windows';
            }
            if (NStr.contains(ua, 'mac os', false) || NStr.contains(ua, 'macintosh', false)) {
                if (typeof navigator !== 'undefined' && NNumber.toInt(navigator.maxTouchPoints, 0) > 1) {
                    return 'ios';
                }
                return 'macos';
            }
            if (NStr.contains(ua, 'linux', false)) {
                return 'linux';
            }
        }

        if (typeof process !== 'undefined' && NStr.isString(process.platform)) {
            const p = NStr.toLower(process.platform);
            if (p === 'win32') return 'windows';
            if (p === 'darwin') return 'macos';
            if (p === 'android') return 'android';
            if (p === 'linux') return 'linux';
        }

        return 'unknown';
    }

    /**
     * Indique si le système d'exploitation est Android.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester Android</caption>
     * console.log(NEnv.isAndroid);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isAndroid === (NEnv.os === 'android')); // true
     */
    static get isAndroid() {
        return NEnv.os === 'android';
    }

    /**
     * Indique si le système d'exploitation est HarmonyOS.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester HarmonyOS</caption>
     * console.log(NEnv.isHarmonyOS);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isHarmonyOS === (NEnv.os === 'harmonyos')); // true
     */
    static get isHarmonyOS() {
        return NEnv.os === 'harmonyos';
    }

    /**
     * Indique si le système d'exploitation est iOS.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester iOS</caption>
     * console.log(NEnv.isIOS);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isIOS === (NEnv.os === 'ios')); // true
     */
    static get isIOS() {
        return NEnv.os === 'ios';
    }

    /**
     * Indique si le système d'exploitation est Windows.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester Windows</caption>
     * console.log(NEnv.isWindows);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isWindows === (NEnv.os === 'windows')); // true
     */
    static get isWindows() {
        return NEnv.os === 'windows';
    }

    /**
     * Indique si le système d'exploitation est macOS.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester macOS</caption>
     * console.log(NEnv.isMacOS);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isMacOS === (NEnv.os === 'macos')); // true
     */
    static get isMacOS() {
        return NEnv.os === 'macos';
    }

    /**
     * Indique si le système d'exploitation est Linux.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester Linux</caption>
     * console.log(NEnv.isLinux);
     *
     * @example <caption>Exemple 2 : Comparaison avec os</caption>
     * console.log(NEnv.isLinux === (NEnv.os === 'linux')); // true
     */
    static get isLinux() {
        return NEnv.os === 'linux';
    }

    // =========================================================================
    // Getters statiques — Navigateur, WebView & Type d'Appareil
    // =========================================================================

    /**
     * Retourne le navigateur courant.
     *
     * @readonly
     * @static
     * @type {'edge'|'opera'|'firefox'|'chrome'|'safari'|'unknown'}
     *
     * @example <caption>Exemple 1 : Obtenir le nom du navigateur</caption>
     * console.log(NEnv.browser); // ex: 'chrome', 'edge', 'firefox', 'safari'
     *
     * @example <caption>Exemple 2 : Consulter le navigateur en environnement serveur</caption>
     * if (NEnv.isNode) { console.log(NEnv.browser); } // 'unknown'
     */
    static get browser() {
        const ua = NEnv.userAgent;
        if (NStr.isEmpty(ua)) {
            return 'unknown';
        }

        if (NStr.contains(ua, 'Edg/') || NStr.contains(ua, 'EdgA/') || NStr.contains(ua, 'EdgiOS/')) return 'edge';
        if (NStr.contains(ua, 'OPR/') || NStr.contains(ua, 'Opera/')) return 'opera';
        if (NStr.contains(ua, 'Firefox/') || NStr.contains(ua, 'FxiOS/')) return 'firefox';
        if (NStr.contains(ua, 'Chrome/') || NStr.contains(ua, 'CriOS/')) return 'chrome';
        if (NStr.contains(ua, 'Safari/')) return 'safari';

        return 'unknown';
    }

    /**
     * Indique si l'appareil courant est un mobile.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'appareil est mobile</caption>
     * console.log(NEnv.isMobile); // true ou false
     *
     * @example <caption>Exemple 2 : Adapter l'interface</caption>
     * const layout = NEnv.isMobile ? 'compact' : 'wide';
     */
    static get isMobile() {
        const ua = NEnv.userAgent;
        return (
            !NEnv.isTablet &&
            !NStr.isEmpty(ua) &&
            /Android|iPhone|iPod|Mobile|HarmonyOS|OpenHarmony/i.test(ua)
        );
    }

    /**
     * Indique si l'appareil courant est une tablette.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'appareil est une tablette</caption>
     * console.log(NEnv.isTablet);
     *
     * @example <caption>Exemple 2 : Tester mobile ou tablette</caption>
     * const isHandheld = NEnv.isMobile || NEnv.isTablet;
     */
    static get isTablet() {
        const ua = NEnv.userAgent;
        if (NStr.isEmpty(ua)) {
            return false;
        }
        const touchPoints = typeof navigator !== 'undefined' ? NNumber.toInt(navigator.maxTouchPoints, 0) : 0;
        const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1);
        const isAndroidTablet = /Android/i.test(ua) && !/Mobile/i.test(ua);
        const isHarmonyTablet = /HarmonyOS|OpenHarmony/i.test(ua) && /Tablet/i.test(ua) && !/Mobile/i.test(ua);
        return Boolean(isIpad || isAndroidTablet || isHarmonyTablet);
    }

    /**
     * Indique si l'appareil courant est un ordinateur de bureau.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le mode Desktop</caption>
     * console.log(NEnv.isDesktop);
     *
     * @example <caption>Exemple 2 : Exclusif avec mobile et tablette</caption>
     * console.log(NEnv.isDesktop === (!NEnv.isMobile && !NEnv.isTablet)); // true
     */
    static get isDesktop() {
        return !NEnv.isMobile && !NEnv.isTablet;
    }

    /**
     * Indique si l'appareil prend en charge les interactions tactiles.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le support tactile</caption>
     * console.log(NEnv.isTouch);
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NEnv.isTouch); // 'boolean'
     */
    static get isTouch() {
        if (typeof window === 'undefined' && typeof navigator === 'undefined') {
            return false;
        }
        return (
            (typeof window !== 'undefined' && 'ontouchstart' in window) ||
            (typeof navigator !== 'undefined' && NNumber.toInt(navigator.maxTouchPoints, 0) > 0)
        );
    }

    /**
     * Indique si l'application s'exécute dans une WebView native.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter l'exécution dans une WebView</caption>
     * console.log(NEnv.isWebView);
     *
     * @example <caption>Exemple 2 : Activer la passerelle native si WebView</caption>
     * if (NEnv.isWebView) { console.log('Conteneur natif détecté'); }
     */
    static get isWebView() {
        if (typeof window !== 'undefined' && window.NLibNativeBridge) {
            return true;
        }
        const ua = NEnv.userAgent;
        if (NStr.isEmpty(ua)) {
            return false;
        }

        if (/\bwv\b|WebView|ArkWeb/i.test(ua)) {
            return true;
        }
        if (/iPhone|iPod|iPad/i.test(ua) && !/Safari\//i.test(ua)) {
            return true;
        }

        return false;
    }

    // =========================================================================
    // Getters statiques — Connexion Réseau, Sécurité & Préférences Système
    // =========================================================================

    /**
     * Indique si l'appareil dispose d'une connexion réseau active.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si l'appareil est en ligne</caption>
     * console.log(NEnv.isOnline); // true
     *
     * @example <caption>Exemple 2 : Basculer entre SQL local et serveur</caption>
     * const target = NEnv.isOnline ? 'remote' : 'local';
     */
    static get isOnline() {
        return typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean'
            ? true
            : navigator.onLine;
    }

    /**
     * Indique si l'appareil est hors ligne.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le mode hors-ligne</caption>
     * console.log(NEnv.isOffline);
     *
     * @example <caption>Exemple 2 : Opposé de isOnline</caption>
     * console.log(NEnv.isOffline === !NEnv.isOnline); // true
     */
    static get isOffline() {
        return !NEnv.isOnline;
    }

    /**
     * Indique si le contexte d'exécution est sécurisé.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le contexte sécurisé</caption>
     * console.log(NEnv.isSecureContext);
     *
     * @example <caption>Exemple 2 : Retourne un booléen</caption>
     * console.log(typeof NEnv.isSecureContext); // 'boolean'
     */
    static get isSecureContext() {
        if (typeof window !== 'undefined' && typeof window.isSecureContext === 'boolean') {
            return window.isSecureContext;
        }
        return true;
    }

    /**
     * Indique si le système préfère le thème sombre.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le thème sombre du système</caption>
     * console.log(NEnv.isDarkMode);
     *
     * @example <caption>Exemple 2 : Choisir le thème par défaut</caption>
     * const theme = NEnv.isDarkMode ? 'dark' : 'light';
     */
    static get isDarkMode() {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            return Boolean(window.matchMedia('(prefers-color-scheme: dark)')?.matches);
        }
        return false;
    }

    /**
     * Retourne le code de langue principal de l'environnement.
     *
     * @readonly
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire la langue de l'environnement</caption>
     * console.log(NEnv.language); // ex: 'fr-FR'
     *
     * @example <caption>Exemple 2 : Vérifier le type retourné</caption>
     * console.log(typeof NEnv.language); // 'string'
     */
    static get language() {
        if (typeof navigator !== 'undefined' && !NStr.isEmpty(navigator.language)) {
            return navigator.language;
        }
        try {
            if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
                const locale = Intl.DateTimeFormat().resolvedOptions()?.locale;
                if (!NStr.isEmpty(locale)) {
                    return locale;
                }
            }
        } catch {
            return 'fr';
        }
        return 'fr';
    }

    /**
     * Retourne le fuseau horaire IANA du système.
     *
     * @readonly
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Obtenir le fuseau horaire</caption>
     * console.log(NEnv.timezone); // ex: 'Africa/Ouagadougou'
     *
     * @example <caption>Exemple 2 : Vérifier le type retourné</caption>
     * console.log(typeof NEnv.timezone); // 'string'
     */
    static get timezone() {
        try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        } catch {
            return 'UTC';
        }
    }

    /**
     * Retourne la chaîne User-Agent de l'environnement.
     *
     * @readonly
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire le User-Agent</caption>
     * console.log(typeof NEnv.userAgent); // 'string'
     *
     * @example <caption>Exemple 2 : Vérifier un mot-clé</caption>
     * console.log(NEnv.userAgent.includes('Mozilla'));
     */
    static get userAgent() {
        if (typeof navigator !== 'undefined' && NStr.isString(navigator.userAgent)) {
            return navigator.userAgent;
        }
        return '';
    }

    /**
     * Vérifie si l'hôte courant ou l'URL fournie correspond à un serveur local.
     *
     * @static
     * @param {string} [target=''] - URL ou nom d'hôte à vérifier.
     * @returns {boolean} `true` si la cible désigne un serveur local.
     *
     * @example <caption>Exemple 1 : Vérifier l'hôte courant</caption>
     * console.log(NEnv.isLocalServer());
     *
     * @example <caption>Exemple 2 : Vérifier une URL ou un hôte explicite</caption>
     * console.log(NEnv.isLocalServer('http://localhost:3000/api')); // true
     * console.log(NEnv.isLocalServer('https://api.nlib.dev'));     // false
     */
    static isLocalServer(target = '') {
        const clean = NStr.isString(target) ? NStr.trim(target) : '';
        let hostname = '';

        if (!NStr.isEmpty(clean)) {
            hostname = NStr.contains(clean, '://')
                ? NUrl.getDomain(clean)
                : NUrl.getDomain(`http://${clean}`);
        } else if (typeof location !== 'undefined' && NStr.isString(location.hostname)) {
            hostname = location.hostname;
        }

        const host = NStr.toLower(NStr.trim(hostname)).replace(/^\[|\]$/g, '');
        if (NStr.isEmpty(host)) {
            return false;
        }

        if (
            host === 'localhost'
            || NStr.endsWith(host, '.localhost')
            || NStr.endsWith(host, '.local')
            || host === '::1'
            || host === '0.0.0.0'
            || host === '::'
        ) {
            return true;
        }

        return /^(?:127\.\d{1,3}|10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}$/.test(host);
    }

    /**
     * Retourne un récapitulatif complet de l'environnement d'exécution.
     *
     * @readonly
     * @static
     * @type {{
     *   type: string,
     *   os: string,
     *   browser: string,
     *   isMobile: boolean,
     *   isTablet: boolean,
     *   isDesktop: boolean,
     *   isTouch: boolean,
     *   isOnline: boolean,
     *   isWebView: boolean,
     *   isSecureContext: boolean,
     *   isDarkMode: boolean,
     *   language: string,
     *   timezone: string
     * }}
     *
     * @example <caption>Exemple 1 : Inspecter tout l'environnement en un appel</caption>
     * console.log(NEnv.info);
     *
     * @example <caption>Exemple 2 : Sérialiser pour un rapport de diagnostic</caption>
     * console.log(JSON.stringify(NEnv.info));
     */
    static get info() {
        return {
            type: NEnv.type,
            os: NEnv.os,
            browser: NEnv.browser,
            isMobile: NEnv.isMobile,
            isTablet: NEnv.isTablet,
            isDesktop: NEnv.isDesktop,
            isTouch: NEnv.isTouch,
            isOnline: NEnv.isOnline,
            isWebView: NEnv.isWebView,
            isSecureContext: NEnv.isSecureContext,
            isDarkMode: NEnv.isDarkMode,
            language: NEnv.language,
            timezone: NEnv.timezone
        };
    }
}

export default NEnv;
