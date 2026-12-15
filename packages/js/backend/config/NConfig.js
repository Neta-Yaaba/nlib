/**
 * @file NConfig.js
 * @module @nlib/js-backend/config/NConfig
 * @description Gestionnaire statique de configuration applicative JSON.
 * @see NJson
 */

import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';

/**
 * @class NConfig
 * @classdesc Gestionnaire statique de configuration hiérarchique JSON fonctionnant comme `NJson`.
 *
 * @example <caption>Exemple 1 : Configurer et lire avec accesseurs typés</caption>
 * NConfig.configure({
 *     app: { name: 'NLib', env: 'development', debug: true },
 *     server: { host: '127.0.0.1', port: '8080' }
 * });
 * console.log(NConfig.getString(['app', 'name']));   // 'NLib'
 * console.log(NConfig.getInt(['server', 'port']));   // 8080
 * console.log(NConfig.getBoolean(['app', 'debug'])); // true
 *
 * @example <caption>Exemple 2 : Configurer depuis une chaîne JSON</caption>
 * NConfig.configure('{"db":{"host":"localhost","port":5432}}');
 * console.log(NConfig.getInt(['db', 'port'])); // 5432
 *
 * @example <caption>Exemple 3 : Validation et verrouillage</caption>
 * NConfig.configure({ apiKey: 'sec_123' });
 * NConfig.require(['apiKey']);
 * NConfig.freeze();
 *
 * @example <caption>Exemple 4 : Clés standards utilisées dans NLib</caption>
 * NConfig.configure({
 *     baseUrl: 'https://api.example.com', // {string} URL de base de l'application
 *     name: 'MonApp',                     // {string} Nom de l'application
 *     version: 1,                         // {int} Version de l'application
 *     logDir: 'logs',                     // {string} Répertoire des fichiers de logs
 *     uploadDir: 'uploads',               // {string} Répertoire local des fichiers uploadés
 *     uploadUrl: 'https://cdn.example.com/uploads' // {string} URL pour télécharger un fichier qui a été uploadé
 * });
 */
export class NConfig {

    // =========================================================================
    // Propriétés statiques privées
    // =========================================================================

    /**
     * Arbre principal des données de configuration.
     * @type {Object<string, any>|null}
     * @private
     */
    static #data = null;

    /**
     * Indique si la configuration est verrouillée en lecture seule.
     * @type {boolean}
     * @private
     */
    static #frozen = false;

    // =========================================================================
    // Configuration globale
    // =========================================================================

    /**
     * Configure `NConfig` à partir d'un objet ou d'une chaîne JSON et le fusionne dans la configuration.
     *
     * @static
     * @method configure
     * @param {Object<string, any>|string} [config={}] - Objet ou chaîne JSON de configuration.
     * @returns {typeof NConfig} La classe `NConfig` pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer avec un objet JSON</caption>
     * NConfig.configure({ app: { locale: 'fr', timeout: 3000 } });
     * console.log(NConfig.getString(['app', 'locale'])); // 'fr'
     * console.log(NConfig.getInt(['app', 'timeout']));   // 3000
     *
     * @example <caption>Exemple 2 : Configurer depuis une chaîne JSON</caption>
     * NConfig.configure('{"env":"production","port":8080}');
     * console.log(NConfig.getString('env')); // 'production'
     */
    static configure(config = {}) {
        if (!NConfig.#ensureNotFrozen()) {
            return NConfig;
        }
        return NConfig.merge(config);
    }

    // =========================================================================
    // Getters statiques d'état
    // =========================================================================

    /**
     * Indique si la configuration est verrouillée en lecture seule.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si la configuration est gelée</caption>
     * console.log(NConfig.isFrozen); // false
     *
     * @example <caption>Exemple 2 : Après appel à freeze()</caption>
     * NConfig.freeze();
     * console.log(NConfig.isFrozen); // true
     */
    static get isFrozen() {
        return NConfig.#frozen;
    }

    /**
     * Indique si la configuration est vide.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Configuration vide</caption>
     * NConfig.clear();
     * console.log(NConfig.isEmpty); // true
     *
     * @example <caption>Exemple 2 : Configuration remplie</caption>
     * NConfig.set('port', 8080);
     * console.log(NConfig.isEmpty); // false
     */
    static get isEmpty() {
        return NConfig.#data === null || NJson.isEmpty(NConfig.#data);
    }

    // =========================================================================
    // Méthodes publiques — Lecture & Accesseurs Typés (Chemin `['a', 'b']` ou Clé)
    // =========================================================================

    /**
     * Vérifie la présence d'une clé ou d'un chemin imbriqué dans la configuration.
     *
     * @static
     * @method has
     * @param {string|number|Array<string|number>} path - Clé littérale ou chemin hiérarchique.
     * @returns {boolean} Statut de présence du chemin.
     *
     * @example <caption>Exemple 1 : Vérifier un chemin imbriqué</caption>
     * NConfig.set(['db', 'host'], 'localhost');
     * console.log(NConfig.has(['db', 'host'])); // true
     *
     * @example <caption>Exemple 2 : Chemin absent</caption>
     * console.log(NConfig.has(['db', 'password'])); // false
     */
    static has(path) {
        if (!NConfig.#data) {
            return false;
        }
        return NJson.has(NConfig.#data, path);
    }

    /**
     * Récupère une valeur de configuration à partir de sa clé ou de son chemin.
     *
     * @static
     * @method get
     * @param {string|number|Array<string|number>} path - Clé littérale ou chemin hiérarchique.
     * @param {any} [fallback=undefined] - Valeur par défaut.
     * @returns {any} Valeur trouvée ou valeur par défaut.
     *
     * @example <caption>Exemple 1 : Lire une valeur imbriquée</caption>
     * NConfig.set(['api', 'url'], 'https://api.nlib.dev');
     * console.log(NConfig.get(['api', 'url'])); // 'https://api.nlib.dev'
     *
     * @example <caption>Exemple 2 : Lire avec une valeur par défaut</caption>
     * console.log(NConfig.get(['api', 'timeout'], 5000)); // 5000
     */
    static get(path, fallback = undefined) {
        if (!NConfig.#data || !NConfig.has(path)) {
            return fallback;
        }
        const value = NJson.get(NConfig.#data, path);
        return value !== null && typeof value === 'object' ? NJson.clone(value) : value;
    }

    /**
     * Récupère une valeur de configuration sous forme de chaîne de caractères (`string`).
     *
     * @static
     * @method getString
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {string} [fallback=''] - Chaîne par défaut.
     * @returns {string} Chaîne trouvée ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire une chaîne</caption>
     * NConfig.set(['app', 'title'], 'NLib App');
     * console.log(NConfig.getString(['app', 'title'])); // 'NLib App'
     *
     * @example <caption>Exemple 2 : Chaîne par défaut</caption>
     * console.log(NConfig.getString(['app', 'locale'], 'fr')); // 'fr'
     */
    static getString(path, fallback = '') {
        if (!NConfig.#data) {
            return fallback;
        }
        return NJson.getString(NConfig.#data, path, fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en nombre fini (`number`).
     *
     * @static
     * @method getNumber
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {number} [fallback=0] - Nombre par défaut.
     * @returns {number} Nombre ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire un nombre</caption>
     * NConfig.set('tax', '18.5');
     * console.log(NConfig.getNumber('tax')); // 18.5
     *
     * @example <caption>Exemple 2 : Fallback</caption>
     * console.log(NConfig.getNumber('missingTax', 20)); // 20
     */
    static getNumber(path, fallback = 0) {
        if (!NConfig.#data) {
            return fallback;
        }
        return NJson.getNumber(NConfig.#data, path, fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en nombre entier (`integer`).
     *
     * @static
     * @method getInt
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {number} [fallback=0] - Entier par défaut.
     * @returns {number} Entier ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire un port</caption>
     * NConfig.set(['server', 'port'], '8080');
     * console.log(NConfig.getInt(['server', 'port'])); // 8080
     *
     * @example <caption>Exemple 2 : Fallback</caption>
     * console.log(NConfig.getInt(['server', 'missingPort'], 3000)); // 3000
     */
    static getInt(path, fallback = 0) {
        if (!NConfig.#data) {
            return fallback;
        }
        return NJson.getInt(NConfig.#data, path, fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en nombre flottant (`float`).
     *
     * @static
     * @method getFloat
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {number} [fallback=0.0] - Flottant par défaut.
     * @returns {number} Flottant ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire un flottant</caption>
     * NConfig.set('ratio', '1,75');
     * console.log(NConfig.getFloat('ratio')); // 1.75
     *
     * @example <caption>Exemple 2 : Fallback</caption>
     * console.log(NConfig.getFloat('missingRatio', 1.0)); // 1.0
     */
    static getFloat(path, fallback = 0.0) {
        if (!NConfig.#data) {
            return fallback;
        }
        return NJson.getFloat(NConfig.#data, path, fallback);
    }

    /**
     * Récupère une valeur de configuration convertie en booléen.
     *
     * @static
     * @method getBoolean
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {boolean} [fallback=false] - Booléen par défaut.
     * @returns {boolean} Booléen ou valeur par défaut.
     *
     * @example <caption>Exemple 1 : Lire un booléen</caption>
     * NConfig.set(['app', 'debug'], 'true');
     * console.log(NConfig.getBoolean(['app', 'debug'])); // true
     *
     * @example <caption>Exemple 2 : Fallback</caption>
     * console.log(NConfig.getBoolean(['app', 'missingFlag'], false)); // false
     */
    static getBoolean(path, fallback = false) {
        if (!NConfig.#data) {
            return fallback;
        }
        return NJson.getBoolean(NConfig.#data, path, fallback);
    }

    /**
     * Récupère une valeur de configuration sous forme de tableau (`Array`).
     *
     * @static
     * @method getArray
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {Array} [fallback=[]] - Tableau par défaut.
     * @returns {Array} Copie du tableau trouvé ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire une liste</caption>
     * NConfig.set(['cors', 'origins'], ['https://a.com']);
     * console.log(NConfig.getArray(['cors', 'origins'])); // ['https://a.com']
     *
     * @example <caption>Exemple 2 : Fallback</caption>
     * console.log(NConfig.getArray(['cors', 'missing'])); // []
     */
    static getArray(path, fallback = []) {
        if (!NConfig.#data || !NConfig.has(path)) {
            return fallback;
        }
        const value = NJson.get(NConfig.#data, path);
        return NArray.isArray(value) ? NJson.clone(value) : fallback;
    }

    /**
     * Récupère une sous-section de configuration sous forme d'objet simple (`{}`).
     *
     * @static
     * @method getObject
     * @param {string|number|Array<string|number>} path - Clé ou chemin.
     * @param {Object} [fallback={}] - Objet par défaut.
     * @returns {Object} Copie du sous-objet ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire toute la section database</caption>
     * NConfig.merge({ db: { host: 'localhost', port: 3306 } });
     * console.log(NConfig.getObject('db')); // { host: 'localhost', port: 3306 }
     *
     * @example <caption>Exemple 2 : Section absente retourne {}</caption>
     * console.log(NConfig.getObject('missingSection')); // {}
     */
    static getObject(path, fallback = {}) {
        if (!NConfig.#data || !NConfig.has(path)) {
            return fallback;
        }
        const value = NJson.get(NConfig.#data, path);
        return NJson.isNJson(value) && !NArray.isArray(value)
            ? NJson.clone(value)
            : fallback;
    }

    // =========================================================================
    // Méthodes publiques — Écriture, Fusion, Suppression & Verrouillage
    // =========================================================================

    /**
     * Définit ou met à jour une valeur de configuration au chemin `path`.
     *
     * @static
     * @method set
     * @param {string|number|Array<string|number>} path - Clé littérale ou chemin hiérarchique.
     * @param {any} value - Valeur à enregistrer.
     * @returns {typeof NConfig} La classe `NConfig` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une clé imbriquée</caption>
     * NConfig.set(['server', 'port'], 8080);
     * console.log(NConfig.getInt(['server', 'port'])); // 8080
     *
     * @example <caption>Exemple 2 : Chaîner plusieurs appels</caption>
     * NConfig.set(['app', 'name'], 'NLib').set(['app', 'version'], '1.0.0');
     */
    static set(path, value) {
        if (!NConfig.#ensureNotFrozen()) {
            return NConfig;
        }
        if (!NConfig.#data) {
            NConfig.#data = {};
        }
        const stored = value !== null && typeof value === 'object'
            ? NJson.clone(value)
            : value;
        NJson.set(NConfig.#data, path, stored);
        return NConfig;
    }

    /**
     * Fusionne profondément un objet de configuration dans `NConfig`.
     *
     * @static
     * @method merge
     * @param {Object<string, any>|string} configObject - Objet ou chaîne JSON de configuration à fusionner.
     * @returns {typeof NConfig} La classe `NConfig` pour chaînage.
     *
     * @example <caption>Exemple 1 : Fusionner une configuration partielle</caption>
     * NConfig.merge({ db: { host: 'localhost', port: 3306 } });
     * NConfig.merge({ db: { port: 5432, name: 'nlib' } });
     * console.log(NConfig.getObject('db')); // { host: 'localhost', port: 5432, name: 'nlib' }
     *
     * @example <caption>Exemple 2 : Fusionner depuis une chaîne JSON</caption>
     * NConfig.merge('{"env":"production"}');
     */
    static merge(configObject) {
        if (!NConfig.#ensureNotFrozen()) {
            return NConfig;
        }
        const obj = NJson.isNJson(configObject) && !NArray.isArray(configObject)
            ? configObject
            : NJson.parse(configObject, null);
        if (!NJson.isNJson(obj) || NArray.isArray(obj)) {
            return NConfig;
        }
        NConfig.#data = NConfig.#data
            ? NJson.merge(NConfig.#data, obj)
            : NJson.clone(obj);
        return NConfig;
    }

    /**
     * Supprime une entrée ou sous-section de la configuration au chemin `path`.
     *
     * @static
     * @method remove
     * @param {string|number|Array<string|number>} path - Clé ou chemin à supprimer.
     * @returns {boolean} Statut de suppression de la clé.
     *
     * @example <caption>Exemple 1 : Supprimer une clé imbriquée</caption>
     * NConfig.merge({ db: { host: 'localhost', password: '123' } });
     * console.log(NConfig.remove(['db', 'password'])); // true
     * console.log(NConfig.has(['db', 'password']));    // false
     *
     * @example <caption>Exemple 2 : Clé inexistante</caption>
     * console.log(NConfig.remove('inconnu')); // false
     */
    static remove(path) {
        if (!NConfig.#ensureNotFrozen()) {
            return false;
        }
        if (!NConfig.#data) {
            return false;
        }
        const removed = NJson.remove(NConfig.#data, path);
        if (NJson.isEmpty(NConfig.#data)) {
            NConfig.#data = null;
        }
        return removed;
    }

    /**
     * Vide complètement la configuration et déverrouille la configuration.
     *
     * @static
     * @method clear
     * @returns {typeof NConfig} La classe `NConfig` pour chaînage.
     *
     * @example <caption>Exemple 1 : Nettoyer complètement la configuration</caption>
     * NConfig.set('a', 1).clear();
     * console.log(NConfig.isEmpty); // true
     *
     * @example <caption>Exemple 2 : Réinitialiser aussi le verrouillage</caption>
     * NConfig.freeze().clear();
     * console.log(NConfig.isFrozen); // false
     */
    static clear() {
        NConfig.#data = null;
        NConfig.#frozen = false;
        return NConfig;
    }

    /**
     * Verrouille la configuration en lecture seule.
     *
     * @static
     * @method freeze
     * @returns {typeof NConfig} La classe `NConfig` pour chaînage.
     *
     * @example <caption>Exemple 1 : Verrouiller la configuration en production</caption>
     * NConfig.set('env', 'production').freeze();
     * console.log(NConfig.isFrozen); // true
     *
     * @example <caption>Exemple 2 : Modification après freeze() est ignorée</caption>
     * NConfig.freeze().set('a', 1);
     * console.log(NConfig.has('a')); // false
     */
    static freeze() {
        NConfig.#frozen = true;
        return NConfig;
    }

    /**
     * Retourne une copie complète des données de configuration ou d'une sous-section.
     *
     * @static
     * @method all
     * @param {string|number|Array<string|number>} [sectionPath=''] - Clé ou chemin optionnel vers une sous-section.
     * @returns {Object<string, any>} Copie des données de configuration.
     *
     * @example <caption>Exemple 1 : Obtenir toute la configuration</caption>
     * NConfig.merge({ a: 1, b: 2 });
     * console.log(NConfig.all()); // { a: 1, b: 2 }
     *
     * @example <caption>Exemple 2 : Obtenir une sous-section</caption>
     * NConfig.merge({ server: { port: 8080 } });
     * console.log(NConfig.all('server')); // { port: 8080 }
     */
    static all(sectionPath = '') {
        if (!NConfig.#data) {
            return {};
        }
        if (typeof sectionPath === 'number') {
            return NConfig.getObject(sectionPath, {});
        }
        if (NArray.isArray(sectionPath) && !NArray.isEmpty(sectionPath)) {
            return NConfig.getObject(sectionPath, {});
        }
        if (!NStr.isEmpty(sectionPath)) {
            return NConfig.getObject(NStr.trim(sectionPath), {});
        }
        return NJson.clone(NConfig.#data);
    }

    // =========================================================================
    // Méthodes publiques — Validation & JSON
    // =========================================================================

    /**
     * Vérifie que toutes les clés ou chemins obligatoires sont présents dans la configuration.
     *
     * @static
     * @method require
     * @param {Array<string|number|Array<string|number>>|string} [requiredPaths=[]] - Chemins obligatoires (tableau, JSON ou clé).
     * @returns {boolean} Statut de validation des chemins obligatoires.
     *
     * @example <caption>Exemple 1 : Vérifier les clés obligatoires présentes</caption>
     * NConfig.merge({ db: { host: 'localhost', name: 'nlib' } });
     * console.log(NConfig.require(['db', ['db', 'host']])); // true
     *
     * @example <caption>Exemple 2 : Clé absente</caption>
     * NConfig.clear();
     * console.log(NConfig.require([['db', 'password']])); // false
     */
    static require(requiredPaths = []) {
        let paths = [];
        if (NArray.isArray(requiredPaths)) {
            paths = requiredPaths;
        } else if (NStr.isString(requiredPaths) && !NStr.isEmpty(NStr.trim(requiredPaths))) {
            const parsed = NJson.parse(requiredPaths, null);
            paths = NArray.isArray(parsed) ? parsed : [NStr.trim(requiredPaths)];
        } else if (!NArray.isArray(requiredPaths) && !NStr.isString(requiredPaths)) {
            return false;
        }
        if (NArray.isEmpty(paths)) {
            return true;
        }
        const missing = paths.filter((p) => !NConfig.has(p));
        return NArray.isEmpty(missing);
    }

    /**
     * Sérialise la configuration en objet JSON.
     *
     * @static
     * @method toJSON
     * @returns {{ frozen: boolean, data: Object<string, any> }} Représentation JSON de la configuration.
     *
     * @example <caption>Exemple 1 : Exporter en JSON</caption>
     * NConfig.clear().set('port', 8080);
     * console.log(NConfig.toJSON().data); // { port: 8080 }
     *
     * @example <caption>Exemple 2 : Vérifier l'état frozen dans le JSON</caption>
     * NConfig.freeze();
     * console.log(NConfig.toJSON().frozen); // true
     */
    static toJSON() {
        return {
            frozen: NConfig.#frozen,
            data: NConfig.all()
        };
    }

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Vérifie si la configuration autorise une opération d'écriture.
     *
     * @static
     * @private
     * @method #ensureNotFrozen
     * @returns {boolean} Statut d'autorisation d'écriture.
     *
     * @example <caption>Exemple 1 : Configuration modifiable</caption>
     * // NConfig.#ensureNotFrozen() -> true
     *
     * @example <caption>Exemple 2 : Configuration verrouillée</caption>
     * // NConfig.#ensureNotFrozen() -> false
     */
    static #ensureNotFrozen() {
        return !NConfig.#frozen;
    }
}

export default NConfig;
