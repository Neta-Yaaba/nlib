/**
 * @file NCookie.js
 * @module @nlib/js-backend/database/NCookie
 * @description Gestionnaire statique de cookies HTTP côté client.
 * @see NJson
 * @see NStr
 * @see NNumber
 * @see NArray
 * @see NDate
 */

import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NArray } from '../utils/NArray.js';
import { NDate } from '../utils/NDate.js';

/**
 * @class NCookie
 * @classdesc Gère la lecture, l'écriture, le typage et la suppression des cookies HTTP côté client.
 *
 * @example <caption>Exemple 1 : Écrire et lire un cookie simple ou structuré</caption>
 * NCookie.set('theme', 'dark', { days: 30, sameSite: 'Lax' });
 * console.log(NCookie.getString('theme')); // 'dark'
 *
 * NCookie.set('prefs', { lang: 'fr', sidebar: true }, { maxAge: 3600 });
 * console.log(NCookie.getJson('prefs').lang); // 'fr'
 *
 * @example <caption>Exemple 2 : Vérifier, lister et supprimer des cookies</caption>
 * if (NCookie.has('theme')) {
 *     NCookie.remove('theme');
 * }
 * console.log(NCookie.keys());
 *
 * @example <caption>Exemple 3 : Exporter tous les cookies en objet</caption>
 * NCookie.set('locale', 'fr');
 * console.log(NCookie.toObject());
 */
export class NCookie {

    // =========================================================================
    // Propriétés privées statiques
    // =========================================================================

    /**
     * Stockage mémoire de repli pour les environnements hors navigateur.
     * @type {Map<string, { value: string, expiresAt: number|null }>|null}
     * @private
     */
    static #memoryStore = null;

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Indique si l'API `document.cookie` du navigateur est disponible.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester la disponibilité navigateur</caption>
     * console.log(NCookie.isAvailable);
     *
     * @example <caption>Exemple 2 : Choisir la stratégie selon l'environnement</caption>
     * if (NCookie.isAvailable) { console.log('Cookies navigateur actifs'); }
     */
    static get isAvailable() {
        return typeof document !== 'undefined' && typeof document.cookie === 'string';
    }

    /**
     * Retourne le moteur de stockage actif.
     *
     * @static
     * @readonly
     * @type {'cookie'|'memory'}
     *
     * @example <caption>Exemple 1 : Consulter le driver actif</caption>
     * console.log(NCookie.driver); // 'cookie' | 'memory'
     *
     * @example <caption>Exemple 2 : Vérifier le mode de repli</caption>
     * if (NCookie.driver === 'memory') { console.log('Mode mémoire actif'); }
     */
    static get driver() {
        return NCookie.isAvailable ? 'cookie' : 'memory';
    }

    /**
     * Retourne le nombre de cookies accessibles.
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Compter les cookies</caption>
     * NCookie.set('a', '1');
     * console.log(NCookie.length);
     *
     * @example <caption>Exemple 2 : Vérifier un stockage vide</caption>
     * NCookie.clear();
     * console.log(NCookie.length); // 0
     */
    static get length() {
        return NCookie.keys().length;
    }

    // =========================================================================
    // Écriture & Lecture
    // =========================================================================

    /**
     * Enregistre un cookie avec sa valeur et ses attributs optionnels.
     *
     * @static
     * @method set
     * @param {string} name - Nom du cookie.
     * @param {any} value - Valeur à stocker.
     * @param {Object|string|number} [options={}] - Options du cookie ou durée en secondes.
     * @param {number} [options.maxAge] - Durée de vie en secondes.
     * @param {number} [options.days] - Durée de vie en jours.
     * @param {Date|string|number} [options.expires] - Date d'expiration explicite.
     * @param {string} [options.path='/'] - Chemin du cookie.
     * @param {string} [options.domain] - Domaine cible.
     * @param {boolean} [options.secure=false] - Limite la transmission au protocole HTTPS.
     * @param {'Strict'|'Lax'|'None'} [options.sameSite='Lax'] - Politique SameSite.
     * @returns {boolean} Statut d'enregistrement du cookie.
     *
     * @example <caption>Exemple 1 : Cookie texte avec durée en jours</caption>
     * NCookie.set('locale', 'fr', { days: 7, path: '/' });
     *
     * @example <caption>Exemple 2 : Cookie objet JSON avec maxAge en secondes</caption>
     * NCookie.set('session_meta', { role: 'admin' }, { maxAge: 3600, sameSite: 'Strict' });
     */
    static set(name, value, options = {}) {
        try {
            const cleanName = NCookie.#normalizeName(name);
            if (NStr.isEmpty(cleanName)) {
                return false;
            }

            const serialized = NStr.isString(value)
                ? value
                : NJson.stringify(value, { fallback: String(value ?? '') });

            const opts = NCookie.#parseOptions(options, true);
            const maxAge = NJson.getNumber(opts, 'maxAge', null);
            const days = NJson.getNumber(opts, 'days', null);
            const expiresRaw = NJson.get(opts, 'expires', null);
            const expiresDate = expiresRaw !== null && expiresRaw !== undefined && expiresRaw !== ''
                ? NDate.toDate(expiresRaw)
                : null;

            if (!NCookie.isAvailable) {
                let expiresAt = null;
                if (NNumber.isNumber(maxAge)) {
                    expiresAt = Date.now() + NNumber.floor(maxAge, 0) * 1000;
                } else if (NNumber.isNumber(days)) {
                    expiresAt = Date.now() + NNumber.floor(days * 86400, 0) * 1000;
                } else if (expiresDate) {
                    expiresAt = expiresDate.getTime();
                }

                const store = NCookie.#getMemoryStore();
                if (expiresAt !== null && expiresAt <= Date.now()) {
                    store.delete(cleanName);
                    return true;
                }
                store.set(cleanName, { value: serialized, expiresAt });
                return true;
            }

            const parts = [`${encodeURIComponent(cleanName)}=${encodeURIComponent(serialized)}`];

            if (NNumber.isNumber(maxAge)) {
                parts.push(`Max-Age=${NNumber.floor(maxAge, 0)}`);
            } else if (NNumber.isNumber(days)) {
                parts.push(`Max-Age=${NNumber.floor(days * 86400, 0)}`);
            }

            if (expiresDate) {
                parts.push(`Expires=${expiresDate.toUTCString()}`);
            }

            const path = NCookie.#sanitizeAttributeValue(NJson.getString(opts, 'path', '/')) || '/';
            parts.push(`Path=${path}`);

            const domain = NCookie.#sanitizeAttributeValue(NJson.getString(opts, 'domain', ''));
            if (!NStr.isEmpty(domain)) {
                parts.push(`Domain=${domain}`);
            }

            const sameSiteRaw = NStr.trim(NJson.getString(opts, 'sameSite', 'Lax'));
            const sameSite = NCookie.#normalizeSameSite(sameSiteRaw);
            if (!NStr.isEmpty(sameSite)) {
                parts.push(`SameSite=${sameSite}`);
            }

            const secure = NJson.getBoolean(opts, 'secure', false) || NStr.equals(sameSite, 'None');
            if (secure) {
                parts.push('Secure');
            }

            document.cookie = parts.join('; ');
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Lit et décode la valeur d'un cookie.
     *
     * @static
     * @method get
     * @param {string} name - Nom du cookie.
     * @param {any} [defaultValue=null] - Valeur par défaut.
     * @returns {any} Valeur décodée ou valeur par défaut.
     *
     * @example <caption>Exemple 1 : Lire un cookie existant</caption>
     * NCookie.set('user_id', 42);
     * console.log(NCookie.get('user_id')); // 42
     *
     * @example <caption>Exemple 2 : Valeur par défaut si absent</caption>
     * console.log(NCookie.get('inconnu', 'defaut')); // 'defaut'
     */
    static get(name, defaultValue = null) {
        const raw = NCookie.#readRaw(name);
        if (raw === null) {
            return defaultValue;
        }
        return NCookie.#decodeValue(raw);
    }

    /**
     * Lit un cookie sous forme de chaîne de caractères.
     *
     * @static
     * @method getString
     * @param {string} name - Nom du cookie.
     * @param {string} [defaultValue=''] - Valeur par défaut si absent.
     * @returns {string} Valeur textuelle.
     *
     * @example <caption>Exemple 1 : Lire une chaîne</caption>
     * NCookie.set('locale', 'fr');
     * console.log(NCookie.getString('locale')); // 'fr'
     *
     * @example <caption>Exemple 2 : Repli si absent</caption>
     * console.log(NCookie.getString('absent', 'en')); // 'en'
     */
    static getString(name, defaultValue = '') {
        const raw = NCookie.#readRaw(name);
        return raw !== null ? raw : defaultValue;
    }

    /**
     * Lit un cookie sous forme de nombre.
     *
     * @static
     * @method getNumber
     * @param {string} name - Nom du cookie.
     * @param {number} [defaultValue=0] - Valeur par défaut si absent ou invalide.
     * @returns {number} Valeur numérique.
     *
     * @example <caption>Exemple 1 : Lire un entier</caption>
     * NCookie.set('page', 3);
     * console.log(NCookie.getNumber('page')); // 3
     *
     * @example <caption>Exemple 2 : Repli si non numérique</caption>
     * NCookie.set('page', 'abc');
     * console.log(NCookie.getNumber('page', 1)); // 1
     */
    static getNumber(name, defaultValue = 0) {
        const raw = NCookie.#readRaw(name);
        if (raw === null || NStr.isEmpty(raw)) {
            return defaultValue;
        }
        return NNumber.toFloat(raw, defaultValue);
    }

    /**
     * Lit un cookie sous forme de booléen.
     *
     * @static
     * @method getBoolean
     * @param {string} name - Nom du cookie.
     * @param {boolean} [defaultValue=false] - Valeur par défaut si absent.
     * @returns {boolean} Valeur booléenne.
     *
     * @example <caption>Exemple 1 : Lire un drapeau booléen</caption>
     * NCookie.set('dark_mode', true);
     * console.log(NCookie.getBoolean('dark_mode')); // true
     *
     * @example <caption>Exemple 2 : Repli si absent</caption>
     * console.log(NCookie.getBoolean('consent', false)); // false
     */
    static getBoolean(name, defaultValue = false) {
        const val = NCookie.get(name, null);
        if (val === null) {
            return defaultValue;
        }
        return NJson.getBoolean({ v: val }, 'v', defaultValue);
    }

    /**
     * Lit un cookie sous forme d'objet JSON.
     *
     * @static
     * @method getJson
     * @param {string} name - Nom du cookie.
     * @param {Object} [defaultValue={}] - Objet par défaut si absent ou invalide.
     * @returns {Object} Objet JSON décodé.
     *
     * @example <caption>Exemple 1 : Lire des préférences JSON</caption>
     * NCookie.set('prefs', { theme: 'dark' });
     * console.log(NCookie.getJson('prefs').theme); // 'dark'
     *
     * @example <caption>Exemple 2 : Repli si absent</caption>
     * console.log(NCookie.getJson('missing', { theme: 'light' }).theme); // 'light'
     */
    static getJson(name, defaultValue = {}) {
        const raw = NCookie.#readRaw(name);
        if (raw === null) {
            return defaultValue;
        }
        const parsed = NJson.parse(raw, null);
        return NJson.isNJson(parsed) && !NArray.isArray(parsed) ? parsed : defaultValue;
    }

    /**
     * Lit un cookie sous forme de tableau JSON.
     *
     * @static
     * @method getArray
     * @param {string} name - Nom du cookie.
     * @param {Array} [defaultValue=[]] - Tableau par défaut si absent ou invalide.
     * @returns {Array} Tableau décodé.
     *
     * @example <caption>Exemple 1 : Lire une liste d'identifiants</caption>
     * NCookie.set('recent_ids', [10, 20]);
     * console.log(NCookie.getArray('recent_ids')); // [10, 20]
     *
     * @example <caption>Exemple 2 : Repli si absent</caption>
     * console.log(NCookie.getArray('empty', ['a'])); // ['a']
     */
    static getArray(name, defaultValue = []) {
        const raw = NCookie.#readRaw(name);
        if (raw === null) {
            return defaultValue;
        }
        const parsed = NJson.parse(raw, null);
        return NArray.isArray(parsed) ? parsed : defaultValue;
    }

    // =========================================================================
    // Inspection & Suppression
    // =========================================================================

    /**
     * Vérifie si un cookie existe.
     *
     * @static
     * @method has
     * @param {string} name - Nom du cookie.
     * @returns {boolean} `true` si le cookie est présent.
     *
     * @example <caption>Exemple 1 : Vérifier la présence d'un cookie</caption>
     * NCookie.set('token', 'abc');
     * console.log(NCookie.has('token')); // true
     *
     * @example <caption>Exemple 2 : Tester un cookie inexistant</caption>
     * console.log(NCookie.has('inexistant')); // false
     */
    static has(name) {
        return NCookie.#readRaw(name) !== null;
    }

    /**
     * Supprime un cookie par son nom.
     *
     * @static
     * @method remove
     * @param {string} name - Nom du cookie.
     * @param {Object|string} [options={}] - Attributs (`path`, `domain`) correspondant au cookie à supprimer.
     * @returns {boolean} `true` si la suppression a été effectuée.
     *
     * @example <caption>Exemple 1 : Supprimer un cookie simple</caption>
     * NCookie.remove('token');
     *
     * @example <caption>Exemple 2 : Supprimer un cookie avec chemin spécifique</caption>
     * NCookie.remove('admin_token', { path: '/admin' });
     */
    static remove(name, options = {}) {
        const cleanName = NCookie.#normalizeName(name);
        if (NStr.isEmpty(cleanName)) {
            return false;
        }

        if (!NCookie.isAvailable) {
            return NCookie.#memoryStore ? NCookie.#memoryStore.delete(cleanName) : false;
        }

        try {
            const opts = NCookie.#parseOptions(options);
            const path = NCookie.#sanitizeAttributeValue(NJson.getString(opts, 'path', '/')) || '/';
            const domain = NCookie.#sanitizeAttributeValue(NJson.getString(opts, 'domain', ''));
            const parts = [
                `${encodeURIComponent(cleanName)}=`,
                'Max-Age=0',
                'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
                `Path=${path}`
            ];
            if (!NStr.isEmpty(domain)) {
                parts.push(`Domain=${domain}`);
            }
            document.cookie = parts.join('; ');
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Supprime tous les cookies accessibles.
     *
     * @static
     * @method clear
     * @param {Object|string} [options={}] - Options transmises à `remove()`.
     * @returns {boolean} `true` après nettoyage.
     *
     * @example <caption>Exemple 1 : Vider tous les cookies</caption>
     * NCookie.set('a', '1');
     * NCookie.clear();
     * console.log(NCookie.length); // 0
     *
     * @example <caption>Exemple 2 : Vider avec un chemin précis</caption>
     * NCookie.clear({ path: '/' });
     */
    static clear(options = {}) {
        if (!NCookie.isAvailable) {
            if (NCookie.#memoryStore) {
                NCookie.#memoryStore.clear();
            }
            return true;
        }
        for (const key of NCookie.keys()) {
            NCookie.remove(key, options);
        }
        return true;
    }

    /**
     * Retourne la liste des noms de cookies accessibles.
     *
     * @static
     * @method keys
     * @returns {Array<string>} Liste des noms de cookies.
     *
     * @example <caption>Exemple 1 : Lister les noms de cookies</caption>
     * NCookie.set('a', '1');
     * console.log(NCookie.keys()); // ['a']
     *
     * @example <caption>Exemple 2 : Parcourir les cookies</caption>
     * for (const k of NCookie.keys()) { console.log(k); }
     */
    static keys() {
        return Array.from(NCookie.#readAllRaw().keys());
    }

    /**
     * Retourne tous les cookies accessibles sous forme d'objet clé/valeur décodé.
     *
     * @static
     * @method toObject
     * @returns {Object<string, any>} Dictionnaire des cookies.
     *
     * @example <caption>Exemple 1 : Exporter les cookies en objet</caption>
     * NCookie.set('lang', 'fr');
     * console.log(NCookie.toObject()); // { lang: 'fr' }
     *
     * @example <caption>Exemple 2 : Vérifier un stockage vide</caption>
     * NCookie.clear();
     * console.log(NCookie.toObject()); // {}
     */
    static toObject() {
        const result = {};
        for (const [k, raw] of NCookie.#readAllRaw().entries()) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
                continue;
            }
            result[k] = NCookie.#decodeValue(raw);
        }
        return result;
    }

    /**
     * Réinitialise le stockage mémoire interne de `NCookie`.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser NCookie</caption>
     * NCookie.destroy();
     *
     * @example <caption>Exemple 2 : Nettoyer en fin de test</caption>
     * NCookie.set('tmp', '1');
     * NCookie.destroy();
     */
    static destroy() {
        if (NCookie.#memoryStore) {
            NCookie.#memoryStore.clear();
            NCookie.#memoryStore = null;
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Normalise un nom de cookie en chaîne nettoyée.
     *
     * @static
     * @private
     * @method #normalizeName
     * @param {any} name - Nom brut du cookie.
     * @returns {string} Nom nettoyé ou `''`.
     *
     * @example <caption>Exemple 1 : Nom valide</caption>
     * // NCookie.#normalizeName('  token ') -> 'token'
     *
     * @example <caption>Exemple 2 : Nom nul</caption>
     * // NCookie.#normalizeName(null) -> ''
     */
    static #normalizeName(name) {
        if (name === null || name === undefined) {
            return '';
        }
        return NStr.trim(String(name));
    }

    /**
     * Nettoie une valeur d'attribut de cookie (`Path`, `Domain`).
     *
     * @static
     * @private
     * @method #sanitizeAttributeValue
     * @param {string} value - Valeur brute de l'attribut.
     * @returns {string} Valeur nettoyée.
     *
     * @example <caption>Exemple 1 : Chemin valide</caption>
     * // NCookie.#sanitizeAttributeValue('/app') -> '/app'
     *
     * @example <caption>Exemple 2 : Retrait des séparateurs</caption>
     * // NCookie.#sanitizeAttributeValue('/app; Secure') -> '/app Secure'
     */
    static #sanitizeAttributeValue(value) {
        if (!NStr.isString(value)) {
            return '';
        }
        return NStr.trim(value.replace(/[;\r\n]/g, ''));
    }

    /**
     * Analyse les options de cookie.
     *
     * @static
     * @private
     * @method #parseOptions
     * @param {Object|string|number} [options={}] - Options brutes.
     * @param {boolean} [allowNumber=false] - Active la conversion d'un nombre en `{ maxAge }`.
     * @returns {Object} Objet d'options normalisé.
     *
     * @example <caption>Exemple 1 : Options objet</caption>
     * // NCookie.#parseOptions({ path: '/app' }) -> { path: '/app' }
     *
     * @example <caption>Exemple 2 : Durée numérique</caption>
     * // NCookie.#parseOptions(3600, true) -> { maxAge: 3600 }
     */
    static #parseOptions(options = {}, allowNumber = false) {
        if (allowNumber && NNumber.isNumber(options)) {
            return { maxAge: options };
        }
        if (NJson.isNJson(options) && !NArray.isArray(options)) {
            return options;
        }
        const parsed = NJson.parse(options, {});
        return NJson.isNJson(parsed) && !NArray.isArray(parsed) ? parsed : {};
    }

    /**
     * Initialise paresseusement et retourne le stockage mémoire de repli.
     *
     * @static
     * @private
     * @method #getMemoryStore
     * @returns {Map<string, string>} Instance du store mémoire.
     *
     * @example <caption>Exemple 1 : Accéder au store mémoire</caption>
     * // const store = NCookie.#getMemoryStore();
     *
     * @example <caption>Exemple 2 : Lire une entrée mémoire</caption>
     * // NCookie.#getMemoryStore().get('theme');
     */
    static #getMemoryStore() {
        if (NCookie.#memoryStore === null) {
            NCookie.#memoryStore = new Map();
        }
        return NCookie.#memoryStore;
    }

    /**
     * Lit tous les cookies bruts sous forme de `Map<string, string>`.
     *
     * @static
     * @private
     * @method #readAllRaw
     * @returns {Map<string, string>} Dictionnaire des cookies bruts.
     *
     * @example <caption>Exemple 1 : Lire tous les cookies</caption>
     * // const map = NCookie.#readAllRaw();
     *
     * @example <caption>Exemple 2 : Vérifier le nombre de cookies</caption>
     * // console.log(NCookie.#readAllRaw().size);
     */
    static #readAllRaw() {
        const map = new Map();
        if (!NCookie.isAvailable) {
            if (!NCookie.#memoryStore) {
                return map;
            }
            const now = Date.now();
            for (const [k, entry] of NCookie.#memoryStore.entries()) {
                if (entry.expiresAt !== null && entry.expiresAt <= now) {
                    NCookie.#memoryStore.delete(k);
                    continue;
                }
                map.set(k, entry.value);
            }
            return map;
        }
        const rawCookie = document.cookie;
        if (NStr.isEmpty(rawCookie)) {
            return map;
        }
        for (const segment of rawCookie.split(';')) {
            const idx = segment.indexOf('=');
            if (idx === -1) {
                continue;
            }
            const rawName = NStr.trim(segment.slice(0, idx));
            if (NStr.isEmpty(rawName)) {
                continue;
            }
            const rawValue = NStr.trim(segment.slice(idx + 1));
            let decodedName = rawName;
            let decodedValue = rawValue;
            try {
                decodedName = decodeURIComponent(rawName);
                decodedValue = decodeURIComponent(rawValue);
            } catch {
                // Conserve les valeurs brutes
            }
            if (!map.has(decodedName)) {
                map.set(decodedName, decodedValue);
            }
        }
        return map;
    }

    /**
     * Lit la valeur brute d'un cookie donné.
     *
     * @static
     * @private
     * @method #readRaw
     * @param {string} name - Nom du cookie.
     * @returns {string|null} Valeur brute ou `null`.
     *
     * @example <caption>Exemple 1 : Lire un cookie existant</caption>
     * // NCookie.#readRaw('locale') -> 'fr'
     *
     * @example <caption>Exemple 2 : Cookie absent</caption>
     * // NCookie.#readRaw('inconnu') -> null
     */
    static #readRaw(name) {
        const cleanName = NCookie.#normalizeName(name);
        if (NStr.isEmpty(cleanName)) {
            return null;
        }
        const all = NCookie.#readAllRaw();
        return all.has(cleanName) ? all.get(cleanName) : null;
    }

    /**
     * Décode une valeur brute de cookie en type natif.
     *
     * @static
     * @private
     * @method #decodeValue
     * @param {string} raw - Valeur brute.
     * @returns {any} Valeur décodée.
     *
     * @example <caption>Exemple 1 : Décoder un objet JSON</caption>
     * // NCookie.#decodeValue('{"a":1}') -> { a: 1 }
     *
     * @example <caption>Exemple 2 : Chaîne brute inchangée</caption>
     * // NCookie.#decodeValue('fr') -> 'fr'
     */
    static #decodeValue(raw) {
        const trimmed = NStr.trim(raw);
        const isInteger = /^-?\d+$/.test(trimmed);
        if (
            trimmed.startsWith('{') ||
            trimmed.startsWith('[') ||
            trimmed === 'true' ||
            trimmed === 'false' ||
            trimmed === 'null' ||
            isInteger ||
            /^-?\d+\.\d+$/.test(trimmed)
        ) {
            const parsed = NJson.parse(trimmed, undefined);
            if (parsed !== undefined) {
                if (isInteger && !Number.isSafeInteger(parsed)) {
                    return raw;
                }
                return parsed;
            }
        }
        return raw;
    }

    /**
     * Normalise la valeur de l'attribut `SameSite`.
     *
     * @static
     * @private
     * @method #normalizeSameSite
     * @param {string} value - Valeur brute.
     * @returns {'Strict'|'Lax'|'None'|''} Valeur normalisée ou `''`.
     *
     * @example <caption>Exemple 1 : Casse quelconque</caption>
     * // NCookie.#normalizeSameSite('strict') -> 'Strict'
     *
     * @example <caption>Exemple 2 : Valeur inconnue</caption>
     * // NCookie.#normalizeSameSite('other') -> ''
     */
    static #normalizeSameSite(value) {
        const lower = NStr.toLower(NStr.trim(value));
        if (lower === 'strict') {
            return 'Strict';
        }
        if (lower === 'none') {
            return 'None';
        }
        if (lower === 'lax') {
            return 'Lax';
        }
        return '';
    }
}

export default NCookie;
