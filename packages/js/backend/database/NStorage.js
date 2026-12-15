/**
 * @file NStorage.js
 * @module @nlib/js-backend/database/NStorage
 * @description Gestionnaire de stockage clé-valeur pour `localStorage`, `sessionStorage` et repli mémoire.
 * @see NJson
 * @see NStr
 * @see NNumber
 * @see NArray
 */

import NJson from '../utils/NJson.js';
import NStr from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NArray } from '../utils/NArray.js';
import NConfig from '../config/NConfig.js';

/**
 * @class NStorage
 * @classdesc Gestionnaire statique de stockage clé/valeur basé sur `localStorage`, `sessionStorage` ou un stockage mémoire de repli avec support des contextes et du TTL.
 *
 * @example <caption>Exemple 1 : Utilisation standard avec typage automatique et objets</caption>
 * NStorage.set('user', { id: 1, name: 'Alice', role: 'admin' });
 * const user = NStorage.get('user');
 * console.log(user?.name); // 'Alice'
 *
 * @example <caption>Exemple 2 : Cloisonnement par contexte applicatif (app, admin, site) sur un même domaine</caption>
 * const adminStorage = NStorage.withContext('admin');
 * const siteStorage = NStorage.withContext('site');
 * adminStorage.set('theme', 'dark');  // Stocké sous 'admin:theme'
 * siteStorage.set('theme', 'light');  // Stocké sous 'site:theme'
 * console.log(adminStorage.getString('theme')); // 'dark'
 * console.log(siteStorage.getString('theme'));  // 'light'
 *
 * @example <caption>Exemple 3 : Définir le contexte global et le TTL</caption>
 * NStorage.setContext('app');
 * NStorage.set('jwt', 'token_sec_123', 3600);
 * console.log(NStorage.getString('jwt')); // 'token_sec_123'
 */
export class NStorage {

    // =========================================================================
    // Propriétés privées statiques
    // =========================================================================

    /**
     * Moteur de stockage effectif résolu (`'localStorage'`, `'sessionStorage'` ou `'memory'`).
     * @type {'localStorage'|'sessionStorage'|'memory'|null}
     * @private
     */
    static #driver = null;

    /**
     * Adaptateur sous-jacent (`localStorage`, `sessionStorage` ou adaptateur mémoire de repli).
     * @type {Storage|null}
     * @private
     */
    static #adapter = null;

    /**
     * Stockage mémoire interne utilisé lorsque `localStorage` et `sessionStorage` sont indisponibles.
     * @type {Map<string, string>}
     * @private
     */
    static #memory = new Map();

    /**
     * Adaptateur compatible `Storage` adossé au stockage mémoire interne.
     * @type {Storage}
     * @private
     */
    static #memoryAdapter = {
        get length() {
            return NStorage.#memory.size;
        },
        key(index) {
            if (typeof index !== 'number' || index < 0 || index >= NStorage.#memory.size) {
                return null;
            }
            return Array.from(NStorage.#memory.keys())[index] ?? null;
        },
        getItem(key) {
            return NStorage.#memory.has(key) ? NStorage.#memory.get(key) : null;
        },
        setItem(key, value) {
            NStorage.#memory.set(key, String(value));
        },
        removeItem(key) {
            NStorage.#memory.delete(key);
        },
        clear() {
            NStorage.#memory.clear();
        }
    };

    /**
     * Indique si le pilote de stockage a déjà été initialisé.
     * @type {boolean}
     * @private
     */
    static #initialized = false;

    /**
     * Contexte applicatif actif utilisé comme préfixe de clé (`context:`).
     * @type {string}
     * @private
     */
    static #context = '';

    /**
     * Indique si le contexte a été initialisé explicitement ou depuis la configuration.
     * @type {boolean}
     * @private
     */
    static #contextInitialized = false;

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Initialise le pilote de stockage par défaut lors du premier accès.
     *
     * @private
     * @static
     * @method #ensureDriver
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation automatique</caption>
     * NStorage.#ensureDriver();
     *
     * @example <caption>Exemple 2 : Vérification avant lecture</caption>
     * NStorage.#ensureDriver();
     * console.log(NStorage.driver);
     */
    static #ensureDriver() {
        if (!NStorage.#initialized) {
            NStorage.#initDriver();
            NStorage.#initialized = true;
        }
    }

    /**
     * Retourne le nom du pilote de stockage actuellement actif (`'localStorage'`, `'sessionStorage'`, `'memory'` ou `null`).
     *
     * @static
     * @readonly
     * @type {'localStorage'|'sessionStorage'|'memory'|null}
     *
     * @example <caption>Exemple 1 : Consulter le pilote actif</caption>
     * console.log(NStorage.driver); // 'localStorage' ou 'memory'
     *
     * @example <caption>Exemple 2 : Conditionner un traitement selon le pilote actif</caption>
     * if (NStorage.driver === 'sessionStorage') {
     *     console.log('Stockage de session actif');
     * }
     */
    static get driver() {
        NStorage.#ensureDriver();
        return NStorage.#driver;
    }

    /**
     * Indique si un pilote de stockage valide est disponible et accessible.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité du stockage</caption>
     * console.log(NStorage.isAvailable); // true
     *
     * @example <caption>Exemple 2 : Condition avant écriture critique</caption>
     * if (NStorage.isAvailable) { NStorage.set('session', { token: 'abc' }); }
     */
    static get isAvailable() {
        NStorage.#ensureDriver();
        return NStorage.#adapter !== null;
    }

    /**
     * Retourne le contexte applicatif actif.
     *
     * @static
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Consulter le contexte courant</caption>
     * console.log(NStorage.context); // 'admin' ou ''
     *
     * @example <caption>Exemple 2 : Vérifier si le stockage est cloisonné dans un contexte</caption>
     * if (NStorage.context.length > 0) { console.log(`Espace : ${NStorage.context}`); }
     */
    static get context() {
        if (!NStorage.#contextInitialized) {
            NStorage.setContext(NStr.slugify(NConfig.getString('name', ''), '_'));
        }
        return NStorage.#context;
    }

    /**
     * Définit le contexte applicatif actif utilisé comme préfixe des clés stockées.
     *
     * @static
     * @method setContext
     * @param {string} [context=''] - Nom du contexte (ou chaîne vide pour le désactiver).
     * @returns {typeof NStorage} La classe `NStorage` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un contexte applicatif</caption>
     * NStorage.setContext('my_pos');
     * console.log(NStorage.context); // 'my_pos'
     *
     * @example <caption>Exemple 2 : Réinitialiser le contexte</caption>
     * NStorage.setContext('');
     * console.log(NStorage.context); // ''
     */
    static setContext(context = '') {
        NStorage.#context = NStr.isString(context) ? NStr.trim(context) : '';
        NStorage.#contextInitialized = true;
        return NStorage;
    }

    /**
     * Retourne le nombre d'éléments actuellement stockés (tenant compte du contexte actif).
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Consulter le nombre d'éléments dans le contexte courant</caption>
     * console.log(`Éléments stockés : ${NStorage.length}`);
     *
     * @example <caption>Exemple 2 : Vérifier si le stockage est vide</caption>
     * if (NStorage.length === 0) { console.log('Stockage vide'); }
     */
    static get length() {
        NStorage.#ensureDriver();
        return NStorage.keys().length;
    }

    // =========================================================================
    // Dérivation et Gestion de Contexte
    // =========================================================================

    /**
     * Crée et retourne une façade de `NStorage` partageant la même configuration
     * mais isolée dans le contexte applicatif spécifié.
     *
     * @static
     * @method withContext
     * @param {string} context - Nom du contexte applicatif (ex: `'admin'`, `'app'`, `'site'` ou chaîne vide).
     * @returns {Object} Façade de stockage cloisonnée dans le contexte.
     *
     * @example <caption>Exemple 1 : Dériver un stockage dédié à l'espace administration</caption>
     * const adminStore = NStorage.withContext('admin');
     * adminStore.set('session_id', 'adm_123');
     * console.log(adminStore.getString('session_id')); // 'adm_123'
     *
     * @example <caption>Exemple 2 : Dériver plusieurs contextes pour un même domaine</caption>
     * const appStore = NStorage.withContext('app');
     * const siteStore = NStorage.withContext('site');
     * appStore.set('lang', 'fr');
     * siteStore.set('lang', 'en');
     * console.log(appStore.getString('lang')); // 'fr'
     * console.log(siteStore.getString('lang')); // 'en'
     */
    static withContext(context) {
        const ctx = NStr.isString(context) ? NStr.trim(context) : '';
        return {
            get context() { return ctx; },
            get length() { return NStorage.#keys(ctx).length; },
            set: (key, value, ttl = 0) => NStorage.#set(key, value, ttl, ctx),
            get: (key, defaultValue = null) => NStorage.#get(key, defaultValue, ctx),
            getString: (key, defaultValue = '') => NStorage.#getString(key, defaultValue, ctx),
            getNumber: (key, defaultValue = 0) => NStorage.#getNumber(key, defaultValue, ctx),
            getBoolean: (key, defaultValue = false) => NStorage.#getBoolean(key, defaultValue, ctx),
            getJson: (key, defaultValue = {}) => NStorage.#getJson(key, defaultValue, ctx),
            getArray: (key, defaultValue = []) => NStorage.#getArray(key, defaultValue, ctx),
            has: (key) => NStorage.#has(key, ctx),
            remove: (key) => NStorage.#remove(key, ctx),
            clear: () => NStorage.#clear(ctx),
            keys: () => NStorage.#keys(ctx),
            toObject: () => NStorage.#toObject(ctx)
        };
    }

    // =========================================================================
    // Opérations Clé-Valeur Fondamentales
    // =========================================================================

    /**
     * Enregistre une valeur associée à une clé avec une durée de vie optionnelle (`ttl`).
     *
     * @static
     * @method set
     * @param {string} key - Clé de stockage (chaîne non vide).
     * @param {any} value - Valeur à enregistrer.
     * @param {number} [ttl=0] - Durée de validité en secondes (0 = sans expiration).
     * @returns {boolean} `true` si l'enregistrement a réussi, `false` sinon.
     *
     * @example <caption>Exemple 1 : Enregistrer une clé sans expiration</caption>
     * NStorage.set('theme', 'dark');
     *
     * @example <caption>Exemple 2 : Enregistrer une clé avec TTL de 3600 secondes</caption>
     * NStorage.set('session', { token: 'abc' }, 3600);
     */
    static set(key, value, ttl = 0) {
        return NStorage.#set(key, value, ttl);
    }

    /**
     * Récupère la valeur désérialisée associée à une clé.
     * Si la clé est expirée, inexistante ou corrompue, retourne `defaultValue`.
     *
     * @static
     * @method get
     * @param {string} key - Clé recherchée.
     * @param {any} [defaultValue=null] - Valeur par défaut retournée si introuvable ou expirée.
     * @returns {any} Valeur désérialisée ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Récupérer une valeur standard</caption>
     * const user = NStorage.get('user', { role: 'guest' });
     * console.log(user?.role);
     *
     * @example <caption>Exemple 2 : Récupérer avec valeur par défaut nulle</caption>
     * const token = NStorage.get('token', null);
     */
    static get(key, defaultValue = null) {
        return NStorage.#get(key, defaultValue);
    }

    /**
     * Récupère une valeur sous forme de chaîne de caractères (`string`).
     *
     * @static
     * @method getString
     * @param {string} key - Clé recherchée.
     * @param {string} [defaultValue=''] - Valeur par défaut.
     * @returns {string} Valeur convertie en chaîne ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Obtenir un jeton de session</caption>
     * const token = NStorage.getString('token', '');
     * console.log(token);
     *
     * @example <caption>Exemple 2 : Obtenir une langue par défaut</caption>
     * const lang = NStorage.getString('lang', 'fr');
     */
    static getString(key, defaultValue = '') {
        return NStorage.#getString(key, defaultValue);
    }

    /**
     * Récupère une valeur sous forme de nombre (`number`).
     *
     * @static
     * @method getNumber
     * @param {string} key - Clé recherchée.
     * @param {number} [defaultValue=0] - Valeur par défaut.
     * @returns {number} Valeur convertie en nombre ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Obtenir un compteur numérique</caption>
     * const visits = NStorage.getNumber('visits', 0);
     * console.log('Visites :', visits);
     *
     * @example <caption>Exemple 2 : Obtenir un délai avec repli</caption>
     * const timeout = NStorage.getNumber('timeout', 30);
     */
    static getNumber(key, defaultValue = 0) {
        return NStorage.#getNumber(key, defaultValue);
    }

    /**
     * Récupère une valeur sous forme de booléen (`boolean`).
     *
     * @static
     * @method getBoolean
     * @param {string} key - Clé recherchée.
     * @param {boolean} [defaultValue=false] - Valeur par défaut.
     * @returns {boolean} Valeur évaluée en booléen.
     *
     * @example <caption>Exemple 1 : Obtenir un paramètre actif</caption>
     * const isDarkMode = NStorage.getBoolean('darkMode', false);
     * console.log('Mode sombre :', isDarkMode);
     *
     * @example <caption>Exemple 2 : Vérifier une préférence activée par défaut</caption>
     * const notifications = NStorage.getBoolean('notifications', true);
     */
    static getBoolean(key, defaultValue = false) {
        return NStorage.#getBoolean(key, defaultValue);
    }

    /**
     * Récupère une valeur sous forme d'objet JSON (`Object`).
     *
     * @static
     * @method getJson
     * @param {string} key - Clé recherchée.
     * @param {Object} [defaultValue={}] - Objet par défaut si absent ou invalide.
     * @returns {Object} Objet désérialisé ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Obtenir un profil utilisateur</caption>
     * const profile = NStorage.getJson('profile', {});
     * console.log(profile);
     *
     * @example <caption>Exemple 2 : Obtenir une configuration avec valeurs par défaut</caption>
     * const settings = NStorage.getJson('settings', { theme: 'light' });
     */
    static getJson(key, defaultValue = {}) {
        return NStorage.#getJson(key, defaultValue);
    }

    /**
     * Récupère une valeur sous forme de tableau (`Array`).
     *
     * @static
     * @method getArray
     * @param {string} key - Clé recherchée.
     * @param {Array} [defaultValue=[]] - Tableau par défaut si absent ou invalide.
     * @returns {Array} Tableau désérialisé ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Obtenir la liste des identifiants favoris</caption>
     * const favorites = NStorage.getArray('fav_ids', []);
     * console.log('Favoris :', favorites.length);
     *
     * @example <caption>Exemple 2 : Obtenir une liste de rôles avec repli</caption>
     * const roles = NStorage.getArray('roles', ['user']);
     */
    static getArray(key, defaultValue = []) {
        return NStorage.#getArray(key, defaultValue);
    }

    /**
     * Vérifie si une clé existe dans le stockage et n'est pas expirée.
     *
     * @static
     * @method has
     * @param {string} key - Clé à tester.
     * @returns {boolean} `true` si la clé existe et est valide.
     *
     * @example <caption>Exemple 1 : Tester la présence d'une clé</caption>
     * if (NStorage.has('session_id')) { console.log('Session active'); }
     *
     * @example <caption>Exemple 2 : Tester une clé dans un contexte</caption>
     * if (NStorage.withContext('admin').has('token')) { console.log('Admin connecté'); }
     */
    static has(key) {
        return NStorage.#has(key);
    }

    /**
     * Supprime un élément par sa clé.
     *
     * @static
     * @method remove
     * @param {string} key - Clé à supprimer.
     * @returns {boolean} `true` si la suppression s'est déroulée sans erreur, `false` sinon.
     *
     * @example <caption>Exemple 1 : Supprimer une clé standard</caption>
     * const ok = NStorage.remove('authToken');
     * console.log('Supprimé :', ok);
     *
     * @example <caption>Exemple 2 : Supprimer une clé dans un contexte</caption>
     * NStorage.withContext('admin').remove('session');
     */
    static remove(key) {
        return NStorage.#remove(key);
    }

    /**
     * Supprime tous les éléments gérés par `NStorage`.
     * Si un contexte est défini, ne supprime que les éléments de ce contexte.
     *
     * @static
     * @method clear
     * @returns {boolean} `true` si tous les éléments ont été supprimés avec succès.
     *
     * @example <caption>Exemple 1 : Vider tout le stockage d'un contexte 'admin'</caption>
     * const adminStore = NStorage.withContext('admin');
     * adminStore.clear(); // Supprime uniquement les clés débutant par 'admin:'
     *
     * @example <caption>Exemple 2 : Vidage complet généralisé</caption>
     * NStorage.clear();
     */
    static clear() {
        return NStorage.#clear();
    }

    /**
     * Retourne la liste de toutes les clés enregistrées.
     * Si un contexte est configuré, ne retourne que les clés de ce contexte (sans le préfixe ni le contexte).
     *
     * @static
     * @method keys
     * @returns {string[]} Liste des noms de clés.
     *
     * @example <caption>Exemple 1 : Lister les clés de l'espace 'admin'</caption>
     * const adminStore = NStorage.withContext('admin');
     * console.log(adminStore.keys()); // ['theme', 'token']
     *
     * @example <caption>Exemple 2 : Lister toutes les clés en mode généralisé</caption>
     * console.log(NStorage.keys());
     */
    static keys() {
        return NStorage.#keys();
    }

    /**
     * Exporte l'intégralité du stockage sous forme d'un objet clé/valeur en clair.
     *
     * @static
     * @method toObject
     * @returns {Object<string, any>} Copie clé/valeur de toutes les entrées actives du contexte.
     *
     * @example <caption>Exemple 1 : Sérialiser le contexte pour export</caption>
     * const backup = NStorage.withContext('admin').toObject();
     * console.log(JSON.stringify(backup));
     *
     * @example <caption>Exemple 2 : Inspecter le contenu complet</caption>
     * console.log(NStorage.toObject());
     */
    static toObject() {
        return NStorage.#toObject();
    }

    /**
     * Réinitialise les références internes de pilote et le stockage mémoire de `NStorage`.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser NStorage</caption>
     * NStorage.destroy();
     *
     * @example <caption>Exemple 2 : Nettoyer entre deux tests</caption>
     * NStorage.destroy();
     * console.log(NStorage.length); // 0
     */
    static destroy() {
        NStorage.#memory.clear();
        NStorage.#adapter = null;
        NStorage.#driver = null;
        NStorage.#initialized = false;
        NStorage.#context = '';
        NStorage.#contextInitialized = false;
    }

    // =========================================================================
    // Méthodes Internes Privées (Opérations, Lecture Adaptateur, Contextes et Pilotes)
    // =========================================================================

    /**
     * Normalise une clé de stockage en chaîne non vide, ou retourne `''` si invalide.
     *
     * @private
     * @static
     * @method #normalizeKey
     * @param {any} key - Clé brute à normaliser.
     * @returns {string} Clé normalisée ou `''`.
     *
     * @example <caption>Exemple 1 : Clé valide</caption>
     * // NStorage.#normalizeKey('  token ') -> 'token'
     *
     * @example <caption>Exemple 2 : Clé invalide</caption>
     * // NStorage.#normalizeKey(null) -> ''
     */
    static #normalizeKey(key) {
        if (key === null || key === undefined) {
            return '';
        }
        return NStr.trim(String(key));
    }

    /**
     * Construit la clé complète avec le préfixe de contexte.
     *
     * @private
     * @static
     * @method #buildFullKey
     * @param {string} keyStr - Clé normalisée.
     * @param {string} [context] - Contexte cible.
     * @returns {string} Clé complète prête pour l'adaptateur.
     */
    static #buildFullKey(keyStr, context) {
        const ctxPrefix = NStorage.#resolveContextPrefix(context);
        return ctxPrefix ? `${ctxPrefix}${keyStr}` : keyStr;
    }

    /**
     * Implémentation interne de `set` avec support d'un contexte cible.
     *
     * @private
     * @static
     * @method #set
     * @param {string} key - Clé de stockage.
     * @param {any} value - Valeur à enregistrer.
     * @param {number} [ttl=0] - Durée de validité en secondes.
     * @param {string} [context] - Contexte cible.
     * @returns {boolean} `true` si l'enregistrement a réussi.
     */
    static #set(key, value, ttl = 0, context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) {
            return false;
        }

        const keyStr = NStorage.#normalizeKey(key);
        if (NStr.isEmpty(keyStr)) {
            return false;
        }

        const effectiveTtl = NNumber.isPositive(ttl) ? NNumber.floor(ttl, 0) : 0;

        const payload = {
            v: value,
            e: effectiveTtl > 0 ? Date.now() + (effectiveTtl * 1000) : 0
        };

        let serialized = '';
        try {
            serialized = JSON.stringify(payload, NStorage.#jsonReplacer);
        } catch {
            return false;
        }

        const fullKey = NStorage.#buildFullKey(keyStr, context);

        try {
            NStorage.#adapter.setItem(fullKey, serialized);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Implémentation interne de `get` avec support d'un contexte cible.
     *
     * @private
     * @static
     * @method #get
     * @param {string} key - Clé recherchée.
     * @param {any} [defaultValue=null] - Valeur par défaut.
     * @param {string} [context] - Contexte cible.
     * @returns {any} Valeur désérialisée ou `defaultValue`.
     */
    static #get(key, defaultValue = null, context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return defaultValue;

        const keyStr = NStorage.#normalizeKey(key);
        if (NStr.isEmpty(keyStr)) return defaultValue;

        const fullKey = NStorage.#buildFullKey(keyStr, context);
        const raw = NStorage.#readRawFromAdapter(fullKey);

        if (raw === null || raw === undefined) {
            return defaultValue;
        }

        const parsed = NJson.parse(raw, { fallback: raw });
        if (NJson.isNJson(parsed) && !NArray.isArray(parsed) && 'v' in parsed && 'e' in parsed) {
            if (NNumber.isPositive(parsed.e) && Date.now() > parsed.e) {
                NStorage.#remove(keyStr, context);
                return defaultValue;
            }
            return parsed.v !== undefined ? parsed.v : defaultValue;
        }

        return parsed !== undefined ? parsed : defaultValue;
    }

    /**
     * Implémentation interne de `getString`.
     *
     * @private
     * @static
     * @method #getString
     */
    static #getString(key, defaultValue = '', context = undefined) {
        const val = NStorage.#get(key, defaultValue, context);
        return val !== null && val !== undefined ? String(val) : defaultValue;
    }

    /**
     * Implémentation interne de `getNumber`.
     *
     * @private
     * @static
     * @method #getNumber
     */
    static #getNumber(key, defaultValue = 0, context = undefined) {
        const val = NStorage.#get(key, defaultValue, context);
        return NNumber.toFloat(val, defaultValue);
    }

    /**
     * Implémentation interne de `getBoolean`.
     *
     * @private
     * @static
     * @method #getBoolean
     */
    static #getBoolean(key, defaultValue = false, context = undefined) {
        const val = NStorage.#get(key, defaultValue, context);
        return NJson.getBoolean({ v: val }, 'v', defaultValue);
    }

    /**
     * Implémentation interne de `getJson`.
     *
     * @private
     * @static
     * @method #getJson
     */
    static #getJson(key, defaultValue = {}, context = undefined) {
        const val = NStorage.#get(key, defaultValue, context);
        return NJson.isNJson(val) && !NArray.isArray(val) ? val : defaultValue;
    }

    /**
     * Implémentation interne de `getArray`.
     *
     * @private
     * @static
     * @method #getArray
     */
    static #getArray(key, defaultValue = [], context = undefined) {
        const val = NStorage.#get(key, defaultValue, context);
        return NArray.isArray(val) ? val : defaultValue;
    }

    /**
     * Implémentation interne de `has`.
     *
     * @private
     * @static
     * @method #has
     */
    static #has(key, context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return false;

        const keyStr = NStorage.#normalizeKey(key);
        if (NStr.isEmpty(keyStr)) return false;

        const fullKey = NStorage.#buildFullKey(keyStr, context);
        const raw = NStorage.#readRawFromAdapter(fullKey);

        if (raw === null || raw === undefined) {
            return false;
        }

        const parsed = NJson.parse(raw, { fallback: null });
        if (NJson.isNJson(parsed) && !NArray.isArray(parsed) && 'e' in parsed) {
            if (NNumber.isPositive(parsed.e) && Date.now() > parsed.e) {
                NStorage.#remove(keyStr, context);
                return false;
            }
        }
        return true;
    }

    /**
     * Implémentation interne de `remove`.
     *
     * @private
     * @static
     * @method #remove
     */
    static #remove(key, context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return false;

        const keyStr = NStorage.#normalizeKey(key);
        if (NStr.isEmpty(keyStr)) return false;

        const fullKey = NStorage.#buildFullKey(keyStr, context);

        try {
            NStorage.#adapter.removeItem(fullKey);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Implémentation interne de `clear`.
     *
     * @private
     * @static
     * @method #clear
     */
    static #clear(context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return false;
        const ctx = NStr.isString(context) ? NStr.trim(context) : NStorage.context;

        try {
            if (!ctx && typeof NStorage.#adapter.clear === 'function') {
                NStorage.#adapter.clear();
                return true;
            }

            const allKeys = NStorage.#keys(ctx);
            let allSuccess = true;
            for (const k of allKeys) {
                const removed = NStorage.#remove(k, ctx);
                if (!removed) {
                    allSuccess = false;
                }
            }
            return allSuccess;
        } catch {
            return false;
        }
    }

    /**
     * Implémentation interne de `keys`.
     *
     * @private
     * @static
     * @method #keys
     */
    static #keys(context = undefined) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return [];

        const result = new Set();
        const ctxPrefix = NStorage.#resolveContextPrefix(context);

        try {
            const rawKeysList = [];
            const count = NNumber.isNumber(NStorage.#adapter.length) ? NStorage.#adapter.length : 0;
            for (let i = 0; i < count; i++) {
                const fullKey = NStorage.#adapter.key(i);
                if (fullKey) {
                    rawKeysList.push(fullKey);
                }
            }

            for (const fullKey of rawKeysList) {
                if (ctxPrefix) {
                    if (fullKey.startsWith(ctxPrefix)) {
                        const finalKey = fullKey.slice(ctxPrefix.length);
                        if (NStorage.#has(finalKey, context)) {
                            result.add(finalKey);
                        }
                    }
                } else if (NStorage.#has(fullKey, context)) {
                    result.add(fullKey);
                }
            }
        } catch {
            return [];
        }
        return Array.from(result);
    }

    /**
     * Implémentation interne de `toObject`.
     *
     * @private
     * @static
     * @method #toObject
     */
    static #toObject(context = undefined) {
        const obj = {};
        const activeKeys = NStorage.#keys(context);
        for (const k of activeKeys) {
            const val = NStorage.#get(k, null, context);
            if (val !== undefined && val !== null) {
                obj[k] = val;
            }
        }
        return obj;
    }

    /**
     * Lit la valeur brute dans l'adaptateur et retourne `null` en cas d'erreur.
     *
     * @private
     * @static
     * @method #readRawFromAdapter
     * @param {string} fullKey - Clé complète avec préfixe.
     * @returns {string|null} Valeur brute stockée ou `null`.
     *
     * @example <caption>Exemple 1 : Lire une clé brute</caption>
     * const raw = NStorage.#readRawFromAdapter('my_pos:token');
     *
     * @example <caption>Exemple 2 : Clé absente</caption>
     * const raw = NStorage.#readRawFromAdapter('inexistante'); // null
     */
    static #readRawFromAdapter(fullKey) {
        NStorage.#ensureDriver();
        if (!NStorage.#adapter) return null;
        try {
            return NStorage.#adapter.getItem(fullKey);
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes Internes Privées (Gestion des Contextes et Résolution des Pilotes)
    // =========================================================================

    /**
     * Résout le préfixe de contexte applicable (avec séparateur deux-points `:`).
     *
     * @private
     * @static
     * @method #resolveContextPrefix
     * @param {string} [customContext] - Surcharge ponctuelle du contexte.
     * @returns {string} Préfixe de contexte formaté (ex: `'admin:'` ou `''`).
     *
     * @example <caption>Exemple 1 : Contexte personnalisé</caption>
     * NStorage.#resolveContextPrefix('admin'); // 'admin:'
     *
     * @example <caption>Exemple 2 : Contexte déjà suffixé</caption>
     * NStorage.#resolveContextPrefix('site:'); // 'site:'
     */
    static #resolveContextPrefix(customContext) {
        let ctx = NStorage.context;
        if (customContext !== undefined && customContext !== null) {
            ctx = NStr.isString(customContext) ? NStr.trim(customContext) : '';
        }
        if (!ctx) return '';
        return ctx.endsWith(':') ? ctx : `${ctx}:`;
    }

    /**
     * Initialise le pilote parmi `localStorage`, `sessionStorage` et `memory`.
     *
     * @private
     * @static
     * @method #initDriver
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Résolution automatique du pilote</caption>
     * NStorage.#initDriver();
     *
     * @example <caption>Exemple 2 : Vérifier le pilote résolu</caption>
     * NStorage.#initDriver();
     * console.log(NStorage.driver);
     */
    static #initDriver() {
        const scope = NStorage.#getGlobalScope();

        if (NStorage.#isStorageAvailable('localStorage')) {
            NStorage.#driver = 'localStorage';
            NStorage.#adapter = scope.localStorage;
        } else if (NStorage.#isStorageAvailable('sessionStorage')) {
            NStorage.#driver = 'sessionStorage';
            NStorage.#adapter = scope.sessionStorage;
        } else {
            NStorage.#driver = 'memory';
            NStorage.#adapter = NStorage.#memoryAdapter;
        }
    }

    /**
     * Teste si un storage navigateur est accessible en lecture et écriture.
     *
     * @private
     * @static
     * @method #isStorageAvailable
     * @param {'localStorage'|'sessionStorage'} type - Type de stockage à tester.
     * @returns {boolean} `true` si le stockage est fonctionnel.
     *
     * @example <caption>Exemple 1 : Tester localStorage</caption>
     * const ok = NStorage.#isStorageAvailable('localStorage');
     *
     * @example <caption>Exemple 2 : Tester sessionStorage</caption>
     * const ok = NStorage.#isStorageAvailable('sessionStorage');
     */
    static #isStorageAvailable(type) {
        try {
            const scope = NStorage.#getGlobalScope();
            if (!scope || !scope[type]) {
                return false;
            }
            const storage = scope[type];
            const testKey = `__nlib_test_${type}_${Date.now()}__`;
            storage.setItem(testKey, '1');
            const ok = storage.getItem(testKey) === '1';
            storage.removeItem(testKey);
            return ok;
        } catch {
            return false;
        }
    }

    /**
     * Retourne la portée globale de l'environnement courant.
     *
     * @private
     * @static
     * @method #getGlobalScope
     * @returns {any} Contexte global (`globalThis`, `window`, `self` ou objet vide).
     *
     * @example <caption>Exemple 1 : Récupérer le scope global</caption>
     * const scope = NStorage.#getGlobalScope();
     *
     * @example <caption>Exemple 2 : Accéder à localStorage via le scope</caption>
     * const ls = NStorage.#getGlobalScope()?.localStorage;
     */
    static #getGlobalScope() {
        if (typeof globalThis !== 'undefined') return globalThis;
        if (typeof window !== 'undefined') return window;
        if (typeof self !== 'undefined') return self;
        return {};
    }

    /**
     * Replacer JSON pour convertir les valeurs `BigInt` en nombres.
     *
     * @private
     * @static
     * @method #jsonReplacer
     * @param {string} _key - Nom de la propriété.
     * @param {any} value - Valeur à sérialiser.
     * @returns {any} Valeur adaptée pour JSON.
     *
     * @example <caption>Exemple 1 : Conversion d'un BigInt</caption>
     * NStorage.#jsonReplacer('id', 42n); // 42
     *
     * @example <caption>Exemple 2 : Valeur standard inchangée</caption>
     * NStorage.#jsonReplacer('name', 'Alice'); // 'Alice'
     */
    static #jsonReplacer(_key, value) {
        if (typeof value === 'bigint') {
            return Number(value);
        }
        return value;
    }
}


export default NStorage;
