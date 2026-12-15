/**
 * @file NIDB.js
 * @module @nlib/js-backend/database/NIDB
 * @description Façade statique d'accès au magasin IndexedDB global par défaut.
 * @see NIndexedDB
 */

import { NIndexedDB } from './NIndexedDB.js';
import { NArray } from '../utils/NArray.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NConfig } from '../config/NConfig.js';

/**
 * @class NIDB
 * @classdesc Façade statique d'accès au magasin IndexedDB global par défaut.
 *
 * @example <caption>Exemple 1 : Enregistrer et lire une donnée</caption>
 * await NIDB.put('user_1', { name: 'Alice' });
 * const user = await NIDB.get('user_1');
 * console.log(user.name); // 'Alice'
 *
 * @example <caption>Exemple 2 : Lister et compter les entrées</caption>
 * const items = await NIDB.getAll();
 * const total = await NIDB.count();
 * console.log(items.length, total);
 *
 * @example <caption>Exemple 3 : Supprimer une entrée ou vider le magasin</caption>
 * await NIDB.delete('user_1');
 * await NIDB.clear();
 */
export class NIDB {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Instance globale partagée de `NIndexedDB`.
     * @type {NIndexedDB|null}
     * @private
     */
    static #instance = null;

    /**
     * Nom de la base de données IndexedDB par défaut.
     * @type {string}
     * @private
     */
    static #dbName = 'nlib_db';

    /**
     * Version du schéma IndexedDB par défaut.
     * @type {number}
     * @private
     */
    static #version = 1;

    /**
     * Nom du magasin par défaut.
     * @type {string}
     * @private
     */
    static #storeName = 'ntable';

    /**
     * Nom du champ clé du magasin.
     * @type {string}
     * @private
     */
    static #keyField = 'ntable_KEY';

    /**
     * Nom du champ donnée du magasin.
     * @type {string}
     * @private
     */
    static #dataField = 'ntable_DATA';

    // =========================================================================
    // Accesseurs statiques
    // =========================================================================

    /**
     * Indique la disponibilité d'IndexedDB dans l'environnement courant.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support d'IndexedDB</caption>
     * console.log(NIDB.isAvailable);
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NIDB.isAvailable); // 'boolean'
     */
    static get isAvailable() {
        return NIndexedDB.isAvailable;
    }

    /**
     * Retourne l'instance globale partagée de `NIndexedDB`.
     *
     * @readonly
     * @static
     * @type {NIndexedDB}
     *
     * @example <caption>Exemple 1 : Accéder à l'instance partagée</caption>
     * console.log(NIDB.instance.name); // 'nlib_db'
     *
     * @example <caption>Exemple 2 : Vérifier l'unicité de l'instance</caption>
     * console.log(NIDB.instance === NIDB.instance); // true
     */
    static get instance() {
        if (!NIDB.#instance) {
            const name = NStr.slugify(NConfig.getString('name', NIDB.#dbName), '_');
            NIDB.#instance = NIndexedDB.create({
                name: name,
                version: NIDB.#version,
                stores: [
                    {
                        name: NIDB.#storeName,
                        keyPath: NIDB.#keyField,
                        indexes: [
                            {
                                name: NIDB.#dataField,
                                keyPath: NIDB.#dataField,
                                unique: false
                            }
                        ]
                    }
                ]
            });
        }
        return NIDB.#instance;
    }

    /**
     * Réinitialise l'instance globale lors d'un changement de configuration.
     *
     * @private
     * @static
     * @method #resetInstance
     * @returns {void}
     */
    static #resetInstance() {
        if (NIDB.#instance) {
            NIDB.#instance.close();
            NIDB.#instance = null;
        }
    }

    /**
     * Retourne le nom de la base de données globale.
     *
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire le nom de la base</caption>
     * console.log(NIDB.dbName); // 'nlib_db'
     *
     * @example <caption>Exemple 2 : Vérifier le type du nom</caption>
     * console.log(typeof NIDB.dbName); // 'string'
     */
    static get dbName() {
        return NIDB.#dbName;
    }

    /**
     * Définit le nom de la base de données globale.
     *
     * @static
     * @param {string} value - Nom de la base de données.
     *
     * @example <caption>Exemple 1 : Configurer le nom de la base</caption>
     * NIDB.dbName = 'mon_app_db';
     *
     * @example <caption>Exemple 2 : Rétablir le nom par défaut</caption>
     * NIDB.dbName = 'nlib_db';
     */
    static set dbName(value) {
        if (typeof value !== 'string') {
            return;
        }
        const trimmed = NStr.trim(value);
        if (!NStr.isEmpty(trimmed) && trimmed !== NIDB.#dbName) {
            NIDB.#dbName = trimmed;
            NIDB.#resetInstance();
        }
    }

    /**
     * Retourne la version du schéma de la base globale.
     *
     * @static
     * @type {number}
     *
     * @example <caption>Exemple 1 : Lire la version de la base</caption>
     * console.log(NIDB.version); // 1
     *
     * @example <caption>Exemple 2 : Vérifier le type de la version</caption>
     * console.log(typeof NIDB.version); // 'number'
     */
    static get version() {
        return NIDB.#version;
    }

    /**
     * Définit la version du schéma de la base globale.
     *
     * @static
     * @param {number} value - Numéro de version du schéma.
     *
     * @example <caption>Exemple 1 : Incrémenter la version de la base</caption>
     * NIDB.version = 2;
     *
     * @example <caption>Exemple 2 : Définir la version initiale</caption>
     * NIDB.version = 1;
     */
    static set version(value) {
        if (!NNumber.isPositive(value) || value < 1) {
            return;
        }
        const nextVersion = NNumber.floor(value, 0);
        if (nextVersion !== NIDB.#version) {
            NIDB.#version = nextVersion;
            NIDB.#resetInstance();
        }
    }

    /**
     * Retourne le nom du magasin global par défaut.
     *
     * @readonly
     * @static
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire le nom du magasin</caption>
     * console.log(NIDB.storeName); // 'ntable'
     *
     * @example <caption>Exemple 2 : Vérifier le type du nom</caption>
     * console.log(typeof NIDB.storeName); // 'string'
     */
    static get storeName() {
        return NIDB.#storeName;
    }

    /**
     * Indique si la connexion IndexedDB globale est actuellement ouverte.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état de la connexion</caption>
     * console.log(NIDB.isOpen);
     *
     * @example <caption>Exemple 2 : Vérifier après ouverture</caption>
     * await NIDB.open();
     * console.log(NIDB.isOpen);
     */
    static get isOpen() {
        return Boolean(NIDB.#instance && NIDB.#instance.isOpen);
    }

    // =========================================================================
    // Cycle de vie
    // =========================================================================

    /**
     * Ouvre la connexion à la base IndexedDB globale.
     *
     * @async
     * @static
     * @method open
     * @returns {Promise<boolean>} Indique si l'ouverture a réussi.
     *
     * @example <caption>Exemple 1 : Ouvrir la base globale</caption>
     * const opened = await NIDB.open();
     * console.log(opened);
     *
     * @example <caption>Exemple 2 : Vérifier l'état après ouverture</caption>
     * await NIDB.open();
     * console.log(NIDB.isOpen);
     */
    static async open() {
        return await NIDB.instance.open();
    }

    /**
     * Ferme la connexion à la base IndexedDB globale.
     *
     * @static
     * @method close
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Fermer la connexion</caption>
     * NIDB.close();
     *
     * @example <caption>Exemple 2 : Vérifier l'état après fermeture</caption>
     * NIDB.close();
     * console.log(NIDB.isOpen); // false
     */
    static close() {
        if (NIDB.#instance) {
            NIDB.#instance.close();
        }
    }

    /**
     * Supprime intégralement la base IndexedDB globale.
     *
     * @async
     * @static
     * @method deleteDatabase
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer la base globale</caption>
     * const deleted = await NIDB.deleteDatabase();
     *
     * @example <caption>Exemple 2 : Réinitialiser la base globale</caption>
     * await NIDB.deleteDatabase();
     */
    static async deleteDatabase() {
        return await NIDB.instance.deleteDatabase();
    }

    // =========================================================================
    // Opérations CRUD sur le magasin global
    // =========================================================================

    /**
     * Ajoute un nouvel enregistrement dans le magasin global.
     *
     * @async
     * @static
     * @method add
     * @param {IDBValidKey} key - Clé de l'enregistrement.
     * @param {any} data - Donnée à enregistrer.
     * @param {Object} [options={}] - Options de chiffrement (`{ encryptKey, encryptData }`).
     * @returns {Promise<IDBValidKey|null>} Clé de l'enregistrement inséré.
     *
     * @example <caption>Exemple 1 : Ajouter une entrée</caption>
     * const key = await NIDB.add('item_1', { label: 'A' });
     *
     * @example <caption>Exemple 2 : Ajouter une entrée avec chiffrement</caption>
     * const key = await NIDB.add('secret_1', { token: 'xyz' }, { encryptKey: true, encryptData: true });
     */
    static async add(key, data, options = {}) {
        if (key === undefined || key === null) {
            return null;
        }
        const opts = NJson.isNJson(options) && !NArray.isArray(options) ? options : {};
        return await NIDB.instance.add(NIDB.#storeName, {
            [NIDB.#keyField]: key,
            [NIDB.#dataField]: data
        }, opts);
    }

    /**
     * Insère ou met à jour un enregistrement dans le magasin global.
     *
     * @async
     * @static
     * @method put
     * @param {IDBValidKey} key - Clé de l'enregistrement.
     * @param {any} data - Donnée à enregistrer.
     * @param {Object} [options={}] - Options de chiffrement (`{ encryptKey, encryptData }`).
     * @returns {Promise<IDBValidKey|null>} Clé de l'enregistrement stocké.
     *
     * @example <caption>Exemple 1 : Stocker un objet</caption>
     * await NIDB.put('user_1', { name: 'Alice' });
     *
     * @example <caption>Exemple 2 : Stocker une donnée chiffrée</caption>
     * await NIDB.put('api_token', 'secret', { encryptKey: true, encryptData: true });
     */
    static async put(key, data, options = {}) {
        if (key === undefined || key === null) {
            return null;
        }
        const opts = NJson.isNJson(options) && !NArray.isArray(options) ? options : {};
        return await NIDB.instance.put(NIDB.#storeName, {
            [NIDB.#keyField]: key,
            [NIDB.#dataField]: data
        }, opts);
    }

    /**
     * Récupère la donnée associée à une clé dans le magasin global.
     *
     * @async
     * @static
     * @method get
     * @param {IDBValidKey} key - Clé de l'enregistrement recherché.
     * @returns {Promise<any|null>} Donnée associée à la clé.
     *
     * @example <caption>Exemple 1 : Lire un enregistrement</caption>
     * const user = await NIDB.get('user_1');
     *
     * @example <caption>Exemple 2 : Lire une clé absente</caption>
     * const missing = await NIDB.get('inconnue'); // null
     */
    static async get(key) {
        if (key === undefined || key === null) {
            return null;
        }
        const record = await NIDB.instance.get(NIDB.#storeName, key);
        if (!record) {
            return null;
        }
        return record[NIDB.#dataField] !== undefined ? record[NIDB.#dataField] : null;
    }

    /**
     * Vérifie la présence d'une clé dans le magasin global.
     *
     * @async
     * @static
     * @method has
     * @param {IDBValidKey} key - Clé à vérifier.
     * @returns {Promise<boolean>} Indique si la clé existe.
     *
     * @example <caption>Exemple 1 : Vérifier une clé existante</caption>
     * await NIDB.put('user_1', { name: 'Alice' });
     * console.log(await NIDB.has('user_1')); // true
     *
     * @example <caption>Exemple 2 : Vérifier une clé absente</caption>
     * console.log(await NIDB.has('inconnue')); // false
     */
    static async has(key) {
        if (key === undefined || key === null) {
            return false;
        }
        const record = await NIDB.instance.get(NIDB.#storeName, key);
        return record !== null;
    }

    /**
     * Récupère toutes les données stockées dans le magasin global.
     *
     * @async
     * @static
     * @method getAll
     * @returns {Promise<Array<any>>} Liste des données enregistrées.
     *
     * @example <caption>Exemple 1 : Lister toutes les données</caption>
     * const all = await NIDB.getAll();
     *
     * @example <caption>Exemple 2 : Compter les éléments récupérés</caption>
     * console.log((await NIDB.getAll()).length);
     */
    static async getAll() {
        const records = await NIDB.instance.getAll(NIDB.#storeName);
        if (!NArray.isArray(records)) {
            return [];
        }
        return records.map((rec) => (rec && rec[NIDB.#dataField] !== undefined ? rec[NIDB.#dataField] : rec));
    }

    /**
     * Récupère toutes les clés stockées dans le magasin global.
     *
     * @async
     * @static
     * @method getAllKeys
     * @returns {Promise<Array<IDBValidKey>>} Liste des clés.
     *
     * @example <caption>Exemple 1 : Lister toutes les clés</caption>
     * const keys = await NIDB.getAllKeys();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une clé</caption>
     * console.log(NArray.contains(await NIDB.getAllKeys(), 'user_1'));
     */
    static async getAllKeys() {
        return await NIDB.instance.getAllKeys(NIDB.#storeName);
    }

    /**
     * Supprime un enregistrement du magasin global par sa clé.
     *
     * @async
     * @static
     * @method delete
     * @param {IDBValidKey} key - Clé de l'enregistrement à supprimer.
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer une entrée</caption>
     * await NIDB.delete('user_1');
     *
     * @example <caption>Exemple 2 : Vérifier la suppression</caption>
     * await NIDB.delete('user_1');
     * console.log(await NIDB.has('user_1')); // false
     */
    static async delete(key) {
        if (key === undefined || key === null) {
            return false;
        }
        return await NIDB.instance.delete(NIDB.#storeName, key);
    }

    /**
     * Vide intégralement le magasin global.
     *
     * @async
     * @static
     * @method clear
     * @returns {Promise<boolean>} Indique si le vidage a réussi.
     *
     * @example <caption>Exemple 1 : Vider le magasin global</caption>
     * await NIDB.clear();
     *
     * @example <caption>Exemple 2 : Vérifier le vidage</caption>
     * await NIDB.clear();
     * console.log(await NIDB.count()); // 0
     */
    static async clear() {
        return await NIDB.instance.clear(NIDB.#storeName);
    }

    /**
     * Compte le nombre d'enregistrements dans le magasin global.
     *
     * @async
     * @static
     * @method count
     * @returns {Promise<number>} Nombre d'enregistrements.
     *
     * @example <caption>Exemple 1 : Compter toutes les entrées</caption>
     * const total = await NIDB.count();
     *
     * @example <caption>Exemple 2 : Vérifier que le magasin est vide</caption>
     * console.log(await NIDB.count() === 0);
     */
    static async count() {
        return await NIDB.instance.count(NIDB.#storeName);
    }

    /**
     * Enregistre plusieurs entrées en lot dans le magasin global.
     *
     * @async
     * @static
     * @method putMany
     * @param {Array<{ key: IDBValidKey, data: any }>} items - Liste d'entrées à enregistrer.
     * @returns {Promise<number>} Nombre d'entrées enregistrées.
     *
     * @example <caption>Exemple 1 : Insérer plusieurs entrées</caption>
     * const count = await NIDB.putMany([{ key: 'a', data: 1 }, { key: 'b', data: 2 }]);
     *
     * @example <caption>Exemple 2 : Vérifier le nombre inséré</caption>
     * console.log(await NIDB.putMany([{ key: 'c', data: { ok: true } }])); // 1
     */
    static async putMany(items) {
        if (!NArray.isArray(items) || NArray.isEmpty(items)) {
            return 0;
        }
        const formatted = [];
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!NJson.isNJson(item) || NArray.isArray(item)) {
                continue;
            }
            if (item[NIDB.#keyField] !== undefined && item[NIDB.#keyField] !== null) {
                formatted.push({
                    [NIDB.#keyField]: item[NIDB.#keyField],
                    [NIDB.#dataField]: item[NIDB.#dataField]
                });
            } else if (item.key !== undefined && item.key !== null) {
                formatted.push({
                    [NIDB.#keyField]: item.key,
                    [NIDB.#dataField]: item.data
                });
            }
        }
        if (NArray.isEmpty(formatted)) {
            return 0;
        }
        return await NIDB.instance.putMany(NIDB.#storeName, formatted);
    }

    /**
     * Supprime plusieurs clés en lot dans le magasin global.
     *
     * @async
     * @static
     * @method deleteMany
     * @param {Array<IDBValidKey>} keys - Liste de clés à supprimer.
     * @returns {Promise<number>} Nombre d'entrées supprimées.
     *
     * @example <caption>Exemple 1 : Supprimer plusieurs clés</caption>
     * const count = await NIDB.deleteMany(['a', 'b']);
     *
     * @example <caption>Exemple 2 : Supprimer une liste vide</caption>
     * console.log(await NIDB.deleteMany([])); // 0
     */
    static async deleteMany(keys) {
        return await NIDB.instance.deleteMany(NIDB.#storeName, keys);
    }

    /**
     * Parcourt les enregistrements du magasin global via un curseur.
     *
     * @async
     * @static
     * @method cursor
     * @param {Function} callback - Fonction appelée avec `(data, key)` pour chaque entrée.
     * @returns {Promise<number>} Nombre d'entrées parcourues.
     *
     * @example <caption>Exemple 1 : Parcourir toutes les entrées</caption>
     * await NIDB.cursor((data, key) => console.log(key, data));
     *
     * @example <caption>Exemple 2 : Compter les entrées parcourues</caption>
     * const visited = await NIDB.cursor(() => {});
     */
    static async cursor(callback) {
        if (typeof callback !== 'function') {
            return 0;
        }
        return await NIDB.instance.cursor(NIDB.#storeName, (record, key) => {
            const data = record && record[NIDB.#dataField] !== undefined ? record[NIDB.#dataField] : record;
            return callback(data, key);
        });
    }

}

export default NIDB;
