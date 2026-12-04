/**
 * @file NLang.js
 * @module @nlib/js-backend/language/NLang
 * @description Gestionnaire statique d'internationalisation (i18n) avec dictionnaire par défaut, interpolation et gestion du pluriel.
 * @see NJson
 * @see NLog
 */

import { NLog } from '../log/NLog.js';
import { NJson } from '../utils/NJson.js';

/**
 * @class NLang
 * @classdesc Moteur statique d'internationalisation (i18n) de NLib.
 *
 * @example <caption>Exemple 1 : Initialisation avec dictionnaire par défaut et langues</caption>
 * await NLang.init({
 *     language: 'fr',
 *     defaults: { welcome: 'Welcome {name}', save: 'Save' },
 *     languages: {
 *         fr: { welcome: 'Bonjour {name}', save: 'Enregistrer' },
 *         en: { welcome: 'Hello {name}' }
 *     }
 * });
 * console.log(NLang.get('welcome', { name: 'Madi' })); // 'Bonjour Madi'
 *
 * @example <caption>Exemple 2 : Pluralisation intégrée dans get() et notation pointée</caption>
 * NLang.addLanguage('fr', {
 *     messages: { zero: 'Aucun message', one: '{count} message', other: '{count} messages' },
 *     auth: { login: 'Connexion' }
 * });
 * console.log(NLang.get('messages', { count: 3 })); // '3 messages'
 * console.log(NLang.get('auth.login')); // 'Connexion'
 */
export class NLang {

    // =========================================================================
    // Propriétés privées statiques
    // =========================================================================

    /**
     * Clé interne réservée pour le dictionnaire par défaut.
     * @type {string}
     * @private
     */
    static #DEFAULT_LANG = '0';

    /**
     * Code de la langue active (`'fr'`, `'en'`, etc.).
     * @type {string}
     * @private
     */
    static #currentLanguage = 'fr';

    /**
     * Dictionnaires structurés indexés par code de langue (alloué paresseusement).
     * @type {Map<string, Object>|null}
     * @private
     */
    static #dictionaries = null;

    /**
     * Ensemble des codes de langue autorisés/disponibles (`null` si non restreint).
     * @type {Set<string>|null}
     * @private
     */
    static #availableLanguages = null;

    // =========================================================================
    // Initialisation
    // =========================================================================

    /**
     * Initialise le moteur avec la langue active, le dictionnaire par défaut et les langues fournies.
     *
     * @async
     * @static
     * @method init
     * @param {Object} [options={}] - Options d'initialisation.
     * @param {string} [options.language='fr'] - Code de langue initial (BCP 47).
     * @param {string[]|Set<string>|null} [options.availableLanguages] - Liste des codes de langue disponibles.
     * @param {Object} [options.defaults] - Dictionnaire par défaut utilisé en secours.
     * @param {Object<string, Object>} [options.languages] - Dictionnaires initiaux `{ [code]: dict }`.
     * @returns {Promise<typeof NLang>} La classe `NLang` initialisée.
     *
     * @example <caption>Exemple 1 : Initialisation avec defaults et langues</caption>
     * await NLang.init({
     *     language: 'fr',
     *     defaults: { save: 'Save', cancel: 'Cancel' },
     *     languages: { fr: { save: 'Enregistrer' } }
     * });
     *
     * @example <caption>Exemple 2 : Initialisation multilingue</caption>
     * await NLang.init({
     *     language: 'en',
     *     availableLanguages: ['fr', 'en'],
     *     languages: { fr: { save: 'Enregistrer' }, en: { save: 'Save' } }
     * });
     */
    static async init(options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};

        const availableOpt = opts.availableLanguages !== undefined ? opts.availableLanguages : opts.availables;
        if (availableOpt !== undefined) {
            NLang.setAvailableLanguages(availableOpt);
        }

        if (NJson.isPlainObject(opts.defaults)) {
            NLang.setDefaults(opts.defaults);
        }

        if (NJson.isPlainObject(opts.languages)) {
            for (const [code, dict] of Object.entries(opts.languages)) {
                NLang.addLanguage(code, dict);
            }
        }

        if (opts.language !== undefined) {
            const norm = NLang.#normalizeLanguageCode(opts.language);
            if (norm && (NLang.#availableLanguages === null || NLang.#availableLanguages.has(norm))) {
                NLang.#currentLanguage = norm;
            } else {
                const fallback = NLang.#availableLanguages?.size
                    ? (NLang.#availableLanguages.has('fr') ? 'fr' : Array.from(NLang.#availableLanguages)[0])
                    : 'fr';
                NLog.warn(`NLang.init: Code de langue invalide ou indisponible "${opts.language}", repli sur "${fallback}".`);
                NLang.#currentLanguage = fallback;
            }
        }

        return NLang;
    }

    // =========================================================================
    // Gestion des langues & dictionnaires
    // =========================================================================

    /**
     * Retourne le code normalisé de la langue actuellement active.
     *
     * @static
     * @method getLanguage
     * @returns {string} Code de la langue active.
     *
     * @example <caption>Exemple 1 : Lire la langue active</caption>
     * console.log(NLang.getLanguage()); // 'fr'
     *
     * @example <caption>Exemple 2 : Vérifier après un changement</caption>
     * NLang.setLanguage('en');
     * console.log(NLang.getLanguage()); // 'en'
     */
    static getLanguage() {
        return NLang.#currentLanguage;
    }

    /**
     * Modifie la langue active si le code est valide et enregistré.
     *
     * @static
     * @method setLanguage
     * @param {string} code - Nouveau code de langue BCP 47 (`'fr'`, `'en'`, etc.).
     * @returns {typeof NLang} La classe `NLang` pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en anglais</caption>
     * NLang.setLanguage('en');
     *
     * @example <caption>Exemple 2 : Passer en français</caption>
     * NLang.setLanguage('fr');
     */
    static setLanguage(code) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) {
            NLog.error(`NLang.setLanguage: Code de langue invalide "${code}".`);
            return NLang;
        }
        if (NLang.#availableLanguages !== null && !NLang.#availableLanguages.has(norm)) {
            NLog.warn(`NLang.setLanguage: La langue "${norm}" n'est pas disponible.`);
            return NLang;
        }
        if (!NLang.#dictionaries?.has(norm)) {
            NLog.warn(`NLang.setLanguage: La langue "${norm}" n'est pas enregistrée.`);
            return NLang;
        }
        NLang.#currentLanguage = norm;
        return NLang;
    }

    /**
     * Définit la liste des codes de langue valides ou disponibles (`null` pour ne pas restreindre).
     *
     * @static
     * @method setAvailableLanguages
     * @param {string[]|Set<string>|null} codes - Codes de langue BCP 47 disponibles ou `null`.
     * @returns {typeof NLang} La classe `NLang` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir les langues disponibles</caption>
     * NLang.setAvailableLanguages(['fr', 'en', 'es']);
     *
     * @example <caption>Exemple 2 : Réinitialiser la restriction</caption>
     * NLang.setAvailableLanguages(null);
     */
    static setAvailableLanguages(codes) {
        if (codes === null || codes === undefined) {
            NLang.#availableLanguages = null;
            return NLang;
        }
        if (!Array.isArray(codes) && !(codes instanceof Set)) {
            return NLang;
        }
        const normalized = new Set();
        for (const code of codes) {
            const norm = NLang.#normalizeLanguageCode(code);
            if (norm) {
                normalized.add(norm);
            }
        }
        NLang.#availableLanguages = normalized;
        return NLang;
    }

    /**
     * Retourne la liste des codes de langue disponibles (ou enregistrés si aucune liste n'est définie).
     *
     * @static
     * @method getAvailableLanguages
     * @returns {string[]} Liste des codes de langue disponibles.
     *
     * @example <caption>Exemple 1 : Lire les langues disponibles configurées</caption>
     * NLang.setAvailableLanguages(['fr', 'en']);
     * console.log(NLang.getAvailableLanguages()); // ['fr', 'en']
     *
     * @example <caption>Exemple 2 : Sans liste explicite, retourne les langues enregistrées</caption>
     * NLang.setAvailableLanguages(null);
     * console.log(NLang.getAvailableLanguages());
     */
    static getAvailableLanguages() {
        if (NLang.#availableLanguages !== null) {
            return Array.from(NLang.#availableLanguages);
        }
        return NLang.getLanguages();
    }

    /**
     * Indique si une liste explicite de langues disponibles est configurée.
     *
     * @static
     * @method hasAvailableLanguages
     * @returns {boolean} `true` si une liste explicite est définie.
     *
     * @example <caption>Exemple 1 : Après setAvailableLanguages</caption>
     * NLang.setAvailableLanguages(['fr', 'en']);
     * console.log(NLang.hasAvailableLanguages()); // true
     *
     * @example <caption>Exemple 2 : Après réinitialisation</caption>
     * NLang.setAvailableLanguages(null);
     * console.log(NLang.hasAvailableLanguages()); // false
     */
    static hasAvailableLanguages() {
        return NLang.#availableLanguages !== null;
    }

    /**
     * Vérifie si un code de langue est valide et disponible.
     *
     * @static
     * @method isLanguageAvailable
     * @param {string} code - Code de langue BCP 47.
     * @returns {boolean} `true` si la langue est disponible.
     *
     * @example <caption>Exemple 1 : Vérifier avec une liste configurée</caption>
     * NLang.setAvailableLanguages(['fr', 'en']);
     * console.log(NLang.isLanguageAvailable('en')); // true
     *
     * @example <caption>Exemple 2 : Vérifier un code absent</caption>
     * console.log(NLang.isLanguageAvailable('de')); // false
     */
    static isLanguageAvailable(code) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) return false;
        if (NLang.#availableLanguages !== null) {
            return NLang.#availableLanguages.has(norm);
        }
        return NLang.hasLanguage(norm);
    }

    /**
     * Résout un code de langue (exact ou langue de base) vers un code disponible.
     *
     * @static
     * @method resolveAvailableLanguage
     * @param {string} code - Code de langue BCP 47 (ex: `'fr-FR'`, `'en-US'`).
     * @param {Object<string, Object>|null} [candidates=null] - Dictionnaires candidats utilisés si aucune liste explicite n'est définie.
     * @returns {string|null} Code disponible normalisé ou `null`.
     *
     * @example <caption>Exemple 1 : Résoudre une variante régionale</caption>
     * NLang.setAvailableLanguages(['fr', 'en']);
     * console.log(NLang.resolveAvailableLanguage('fr-FR')); // 'fr'
     *
     * @example <caption>Exemple 2 : Résoudre depuis un objet de dictionnaires</caption>
     * console.log(NLang.resolveAvailableLanguage('en-US', { fr: {}, en: {} })); // 'en'
     */
    static resolveAvailableLanguage(code, candidates = null) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) return null;

        const base = norm.includes('-') ? norm.split('-')[0] : null;
        if (NLang.#availableLanguages !== null) {
            if (NLang.#availableLanguages.has(norm)) return norm;
            if (base && NLang.#availableLanguages.has(base)) return base;
            return null;
        }

        if (NJson.isPlainObject(candidates)) {
            const candidateSet = new Set();
            for (const key of Object.keys(candidates)) {
                const keyNorm = NLang.#normalizeLanguageCode(key);
                if (keyNorm) candidateSet.add(keyNorm);
            }
            if (candidateSet.has(norm)) return norm;
            if (base && candidateSet.has(base)) return base;
            return null;
        }

        if (NLang.hasLanguage(norm)) return norm;
        if (base && NLang.hasLanguage(base)) return base;
        return null;
    }

    /**
     * Retourne la liste des codes de langues enregistrés.
     *
     * @static
     * @method getLanguages
     * @returns {string[]} Liste des codes de langues.
     *
     * @example <caption>Exemple 1 : Lister les langues enregistrées</caption>
     * console.log(NLang.getLanguages()); // ['fr', 'en']
     *
     * @example <caption>Exemple 2 : Compter les langues disponibles</caption>
     * console.log(NLang.getLanguages().length);
     */
    static getLanguages() {
        if (!NLang.#dictionaries) return [];
        return Array.from(NLang.#dictionaries.keys()).filter((code) => code !== NLang.#DEFAULT_LANG);
    }

    /**
     * Vérifie si une langue est enregistrée dans le dictionnaire.
     *
     * @static
     * @method hasLanguage
     * @param {string} code - Code de langue BCP 47.
     * @returns {boolean} `true` si la langue est enregistrée.
     *
     * @example <caption>Exemple 1 : Vérifier si 'fr' existe</caption>
     * console.log(NLang.hasLanguage('fr')); // true
     *
     * @example <caption>Exemple 2 : Vérifier un code inexistant</caption>
     * console.log(NLang.hasLanguage('zz')); // false
     */
    static hasLanguage(code) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) return false;
        return Boolean(NLang.#dictionaries?.has(norm));
    }

    /**
     * Enregistre ou remplace le dictionnaire d'expressions par défaut utilisé en secours.
     *
     * @static
     * @method setDefaults
     * @param {Object} [dictionary={}] - Dictionnaire d'expressions par défaut.
     * @returns {typeof NLang} La classe `NLang` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir les expressions par défaut</caption>
     * NLang.setDefaults({ save: 'Enregistrer', welcome: 'Bonjour {name}' });
     *
     * @example <caption>Exemple 2 : Remplacer le dictionnaire par défaut</caption>
     * NLang.setDefaults({ auth: { login: 'Connexion' } });
     */
    static setDefaults(dictionary = {}) {
        if (!NJson.isPlainObject(dictionary)) {
            return NLang;
        }
        NLang.#ensureDictionaries().set(NLang.#DEFAULT_LANG, dictionary);
        return NLang;
    }

    /**
     * Retourne le dictionnaire d'expressions par défaut.
     *
     * @static
     * @method getDefaults
     * @returns {Object} Dictionnaire par défaut.
     *
     * @example <caption>Exemple 1 : Consulter les expressions par défaut</caption>
     * console.log(NLang.getDefaults());
     *
     * @example <caption>Exemple 2 : Lire une clé par défaut</caption>
     * console.log(NLang.getDefaults().save);
     */
    static getDefaults() {
        return NLang.#dictionaries?.get(NLang.#DEFAULT_LANG) ?? {};
    }

    /**
     * Ajoute ou remplace le dictionnaire d'une langue en mémoire.
     *
     * @static
     * @method addLanguage
     * @param {string} code - Code de langue BCP 47 (ex: `'fr'`, `'en-US'`).
     * @param {Object} [dictionary={}] - Dictionnaire clé-valeur (peut contenir des objets imbriqués).
     * @returns {typeof NLang} La classe `NLang` pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter le dictionnaire français</caption>
     * NLang.addLanguage('fr', { save: 'Enregistrer', cancel: 'Annuler' });
     *
     * @example <caption>Exemple 2 : Remplacer le dictionnaire d'une langue</caption>
     * NLang.addLanguage('fr', { auth: { login: 'Connexion' } });
     */
    static addLanguage(code, dictionary = {}) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) {
            NLog.error(`NLang.addLanguage: Code de langue invalide "${code}".`);
            return NLang;
        }
        if (NLang.#availableLanguages !== null && !NLang.#availableLanguages.has(norm)) {
            NLog.warn(`NLang.addLanguage: La langue "${norm}" n'est pas dans la liste des langues disponibles.`);
            return NLang;
        }
        if (!NJson.isPlainObject(dictionary)) {
            NLog.error(`NLang.addLanguage: Le dictionnaire pour "${norm}" doit être un objet.`);
            return NLang;
        }

        NLang.#ensureDictionaries().set(norm, dictionary);
        return NLang;
    }

    /**
     * Supprime une langue et ses traductions (hors langue active).
     *
     * @static
     * @method removeLanguage
     * @param {string} code - Code de langue à supprimer.
     * @returns {boolean} `true` si supprimée, `false` sinon.
     *
     * @example <caption>Exemple 1 : Supprimer une langue temporaire</caption>
     * NLang.addLanguage('es', { save: 'Guardar' });
     * NLang.removeLanguage('es'); // true
     *
     * @example <caption>Exemple 2 : Tentative sur une langue inexistante</caption>
     * console.log(NLang.removeLanguage('de')); // false
     */
    static removeLanguage(code) {
        const norm = NLang.#normalizeLanguageCode(code);
        if (!norm) {
            NLog.error(`NLang.removeLanguage: Code de langue invalide "${code}".`);
            return false;
        }
        if (norm === NLang.#currentLanguage) {
            NLog.warn(`NLang.removeLanguage: La langue active "${norm}" ne peut pas être supprimée.`);
            return false;
        }
        if (!NLang.#dictionaries?.has(norm)) {
            return false;
        }

        NLang.#dictionaries.delete(norm);
        return true;
    }

    // =========================================================================
    // Récupération
    // =========================================================================

    /**
     * Récupère une expression traduite à partir de son identifiant (`'save'`, `'user.create'` ou `['user', 'create']`),
     * avec support du pluriel (`zero`, `one`, `other` via `params.count`), repli sur le dictionnaire par défaut,
     * puis sur une expression par défaut ponctuelle.
     *
     * @static
     * @method get
     * @param {string|string[]} key - Identifiant de traduction.
     * @param {Object<string, any>} [params={}] - Paramètres dynamiques à interpoler.
     * @param {Object|string} [optionsOrDefault={}] - Expression par défaut (chaîne) ou options (`{ default, countParam, language, fallback, missingBehavior }`).
     * @returns {string} Chaîne traduite.
     *
     * @example <caption>Exemple 1 : Récupération simple et hiérarchique</caption>
     * const label = NLang.get('user.create');
     *
     * @example <caption>Exemple 2 : Interpolation et pluriel avec expression par défaut</caption>
     * const msg = NLang.get('welcome', { name: 'Madi' }, 'Bonjour {name}');
     * const countMsg = NLang.get('messages', { count: 3 });
     */
    static get(key, params = {}, optionsOrDefault = {}) {
        const isDefaultStr = typeof optionsOrDefault === 'string';
        const opts = !isDefaultStr && NJson.isPlainObject(optionsOrDefault) ? optionsOrDefault : {};
        const defaultExpr = isDefaultStr
            ? optionsOrDefault
            : (typeof opts.default === 'string' ? opts.default : null);
        const missingBehavior = NJson.getString(opts, 'missingBehavior', '') || 'key';
        const countParam = NJson.getString(opts, 'countParam', '').trim() || 'count';

        const isValidKey = Array.isArray(key)
            ? key.length > 0
            : (typeof key === 'string' && key.trim().length > 0);
        if (!isValidKey) {
            return missingBehavior === 'empty' ? '' : String(key ?? '');
        }

        const cleanKey = Array.isArray(key) ? key : key.trim();
        const keyLabel = Array.isArray(cleanKey) ? cleanKey.join('.') : cleanKey;
        const optLang = NJson.getString(opts, 'language', '');
        const targetLang = optLang
            ? (NLang.#normalizeLanguageCode(optLang) || NLang.#currentLanguage)
            : NLang.#currentLanguage;

        const currentVal = NLang.#resolveKey(NLang.#dictionaries?.get(targetLang), cleanKey, params, countParam);
        if (currentVal !== undefined) {
            return NLang.#interpolate(currentVal, params);
        }

        if (opts.fallback !== false) {
            const defaultVal = NLang.#resolveKey(NLang.#dictionaries?.get(NLang.#DEFAULT_LANG), cleanKey, params, countParam);
            if (defaultVal !== undefined) {
                return NLang.#interpolate(defaultVal, params);
            }
        }

        if (defaultExpr !== null) {
            return NLang.#interpolate(defaultExpr, params);
        }
        return missingBehavior === 'empty' ? '' : keyLabel;
    }

    // =========================================================================
    // Cycle de vie
    // =========================================================================

    /**
     * Libère les dictionnaires et réinitialise l'état interne de `NLang`.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser le moteur NLang</caption>
     * NLang.destroy();
     * console.log(NLang.getLanguages().length); // 0
     *
     * @example <caption>Exemple 2 : Nettoyage avant réinitialisation</caption>
     * NLang.destroy();
     * await NLang.init({ language: 'en' });
     */
    static destroy() {
        NLang.#dictionaries?.clear();
        NLang.#dictionaries = null;
        NLang.#availableLanguages = null;
        NLang.#currentLanguage = 'fr';
    }

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Alloue paresseusement la table des dictionnaires par langue.
     *
     * @static
     * @private
     * @method #ensureDictionaries
     * @returns {Map<string, Object>} Table des dictionnaires.
     *
     * @example <caption>Exemple 1 : Obtenir la Map des dictionnaires</caption>
     * const dicts = NLang.#ensureDictionaries();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une langue</caption>
     * console.log(NLang.#ensureDictionaries().has('fr'));
     */
    static #ensureDictionaries() {
        if (!NLang.#dictionaries) NLang.#dictionaries = new Map();
        return NLang.#dictionaries;
    }

    /**
     * Résout une clé (chaîne simple, pointée ou tableau de segments) dans un dictionnaire,
     * avec sélection automatique de la forme plurielle (`zero`, `one`, `other`) si la valeur est un objet.
     *
     * @static
     * @private
     * @method #resolveKey
     * @param {Object|null|undefined} dict - Dictionnaire cible.
     * @param {string|string[]} key - Clé ou chemin recherché.
     * @param {Object} [params={}] - Paramètres contenant éventuellement le compteur.
     * @param {string} [countParam='count'] - Nom du paramètre numérique pour le pluriel.
     * @returns {string|undefined} Valeur textuelle ou `undefined`.
     *
     * @example <caption>Exemple 1 : Clé imbriquée pointée</caption>
     * NLang.#resolveKey({ user: { create: 'Créer' } }, 'user.create'); // 'Créer'
     *
     * @example <caption>Exemple 2 : Sélection plurielle simple</caption>
     * NLang.#resolveKey({ messages: { one: '1 msg', other: '{count} msgs' } }, 'messages', { count: 3 }); // '{count} msgs'
     */
    static #resolveKey(dict, key, params = {}, countParam = 'count') {
        if (!NJson.isPlainObject(dict)) return undefined;
        let val;
        if (Array.isArray(key)) {
            val = NJson.get(dict, key, undefined);
        } else if (typeof key === 'string') {
            if (Object.prototype.hasOwnProperty.call(dict, key)) {
                val = dict[key];
            } else if (key.includes('.')) {
                val = NJson.get(dict, key.split('.'), undefined);
            }
        }
        if (NJson.isPlainObject(val)) {
            const rawCount = params && typeof params === 'object' ? params[countParam] : undefined;
            const num = Number(rawCount);
            if (rawCount !== undefined && rawCount !== null && rawCount !== '' && Number.isFinite(num)) {
                if (num === 0 && val.zero !== undefined) {
                    val = val.zero;
                } else if ((num === 1 || num === 0) && val.one !== undefined) {
                    val = val.one;
                } else if (val.other !== undefined) {
                    val = val.other;
                }
            } else if (val.other !== undefined) {
                val = val.other;
            }
        }
        if (typeof val === 'string') return val;
        if (typeof val === 'number' || typeof val === 'boolean') return String(val);
        return undefined;
    }

    /**
     * Valide et normalise un code de langue selon les conventions BCP 47.
     *
     * @static
     * @private
     * @method #normalizeLanguageCode
     * @param {string} code - Code de langue brut.
     * @returns {string|null} Code normalisé ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Normaliser un code avec underscore</caption>
     * console.log(NLang.#normalizeLanguageCode('fr_fr')); // 'fr-FR'
     *
     * @example <caption>Exemple 2 : Code invalide</caption>
     * console.log(NLang.#normalizeLanguageCode('123')); // null
     */
    static #normalizeLanguageCode(code) {
        if (typeof code !== 'string') return null;
        const cleaned = code.trim().replace(/_/g, '-');
        if (!/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(cleaned)) {
            return null;
        }
        if (typeof Intl !== 'undefined' && typeof Intl.getCanonicalLocales === 'function') {
            try {
                const canonical = Intl.getCanonicalLocales(cleaned);
                if (canonical.length > 0) {
                    return canonical[0];
                }
            } catch {
                return null;
            }
        }
        const parts = cleaned.split('-');
        return parts
            .map((part, idx) => {
                if (idx === 0) return part.toLowerCase();
                if (part.length === 4 && /^[a-zA-Z]+$/.test(part)) {
                    return part[0].toUpperCase() + part.slice(1).toLowerCase();
                }
                if (part.length === 2 && /^[a-zA-Z]+$/.test(part)) {
                    return part.toUpperCase();
                }
                return part.toLowerCase();
            })
            .join('-');
    }

    /**
     * Remplace en une seule passe les paramètres `{param}` dans une chaîne traduite.
     *
     * @static
     * @private
     * @method #interpolate
     * @param {string} template - Modèle de traduction.
     * @param {Object} [params] - Paramètres dynamiques.
     * @returns {string} Chaîne interpolée.
     *
     * @example <caption>Exemple 1 : Interpoler un paramètre</caption>
     * console.log(NLang.#interpolate('Bonjour {name}', { name: 'Madi' }));
     *
     * @example <caption>Exemple 2 : Modèle sans accolades</caption>
     * console.log(NLang.#interpolate('Enregistrer', {}));
     */
    static #interpolate(template, params) {
        if (typeof template !== 'string' || !template.includes('{')) {
            return template;
        }
        const p = (params && typeof params === 'object') ? params : {};
        return template.replace(/\{([a-zA-Z0-9_.-]+)\}/g, (match, paramName) => {
            const hasKey = Object.prototype.hasOwnProperty.call(p, paramName);
            const val = hasKey ? p[paramName] : undefined;
            if (val === undefined || val === null) {
                return match;
            }
            if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
                return String(val);
            }
            return match;
        });
    }
}

export default NLang;
