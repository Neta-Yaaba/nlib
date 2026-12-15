/**
 * @file NIndexedDB.js
 * @module @nlib/js-backend/database/NIndexedDB
 * @description Gestionnaire asynchrone de base de données IndexedDB.
 */

import { NObject } from '../core/NObject.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NArray } from '../utils/NArray.js';
import { NCrypto } from '../utils/NCrypto.js';
import { NLog } from '../log/NLog.js';

/**
 * Options de chiffrement pour les opérations `NIndexedDB`.
 *
 * @typedef {Object} NIndexedDBOptions
 * @property {boolean} [encryptKey=false] - Active le chiffrement local des clés.
 * @property {boolean} [encryptData=false] - Active le chiffrement local des valeurs.
 */

/**
 * @class NIndexedDB
 * @extends NObject
 * @classdesc Gère le stockage asynchrone IndexedDB multi-stores avec chiffrement local optionnel.
 *
 * @example <caption>Exemple 1 : Utilisation avec stores déclarés et CRUD</caption>
 * const db = NIndexedDB.create({
 *     name: 'gestpos_db',
 *     version: 1,
 *     stores: [
 *         { name: 'products', keyPath: 'id', autoIncrement: true, indexes: [{ name: 'by_category', keyPath: 'category' }] },
 *         { name: 'settings', keyPath: 'key' }
 *     ]
 * });
 * const id = await db.add('products', { name: 'Pain', category: 'boulangerie', price: 150 });
 * console.log('Produit créé avec l\'ID :', id);
 *
 * @example <caption>Exemple 2 : Chiffrement intégral au niveau de l'instance</caption>
 * const secureDb = NIndexedDB.create({
 *     name: 'secure_app_db',
 *     version: 1,
 *     encryptKey: true,
 *     encryptData: true,
 *     stores: [{ name: 'tokens', keyPath: 'id' }]
 * });
 * await secureDb.put('tokens', { id: 'usr_42', jwt: 'xyz987', role: 'admin' });
 * const item = await secureDb.get('tokens', 'usr_42');
 * console.log(item?.jwt);
 *
 * @example <caption>Exemple 3 : Chiffrement ponctuel par opération</caption>
 * const db = NIndexedDB.create({ name: 'hybrid_db' });
 * await db.put('ntable', { id: 1, sensitiveDoc: 'secret' }, { encryptData: true, encryptKey: false });
 * await db.put('ntable', { id: 2, note: 'publique' }, { encryptKey: true, encryptData: false });
 */
export class NIndexedDB extends NObject {

    // =========================================================================
    // Constantes privées de classe
    // =========================================================================

    /**
     * Préfixe appliqué aux clés chiffrées localement.
     * @type {string}
     * @private
     */
    static #KEY_PREFIX = 'enck:';

    /**
     * Préfixe appliqué aux données chiffrées localement.
     * @type {string}
     * @private
     */
    static #DATA_PREFIX = 'encd:';

    // =========================================================================
    // Propriétés privées d'instance
    // =========================================================================

    /**
     * Nom logique de la base de données IndexedDB.
     * @type {string}
     * @private
     */
    #name = 'nlib_db';

    /**
     * Version du schéma IndexedDB (entier >= 1).
     * @type {number}
     * @private
     */
    #version = 1;

    /**
     * Déclaration des Object Stores et de leurs index.
     * @type {Array<Object>|null}
     * @private
     */
    #stores = null;

    /**
     * Instance native `IDBDatabase` actuellement ouverte.
     * @type {IDBDatabase|null}
     * @private
     */
    #db = null;

    /**
     * Promesse de connexion en cours pour dédupliquer les ouvertures concurrentes.
     * @type {Promise<IDBDatabase|null>|null}
     * @private
     */
    #openingPromise = null;

    /**
     * Jeton monotone de suivi du cycle de connexion.
     * @type {number}
     * @private
     */
    #connectionToken = 0;

    /**
     * Cache des `keyPath` par nom d'Object Store pour la connexion active.
     * @type {Map<string, string|string[]|null>}
     * @private
     */
    #keyPathCache = new Map();

    /**
     * Cache mémoire des clés chiffrées déjà déchiffrées, indexé par nom de store.
     * @type {Map<string, Map<string, any>>}
     * @private
     */
    #decryptedKeyCache = new Map();

    /**
     * Files de sérialisation par magasin pour les écritures à clés chiffrées.
     * @type {Map<string, Promise<void>>}
     * @private
     */
    #storeLocks = new Map();

    /**
     * Indique si les clés sont chiffrées par défaut sur cette instance.
     * @type {boolean}
     * @private
     */
    #encryptKey = false;

    /**
     * Indique si les données sont chiffrées par défaut sur cette instance.
     * @type {boolean}
     * @private
     */
    #encryptData = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NIndexedDB`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec store par défaut (`ntable`)</caption>
     * const idb = NIndexedDB.create({ name: 'my_app' });
     *
     * @example <caption>Exemple 2 : Configuration avec chiffrement intégral</caption>
     * const secureDb = NIndexedDB.create({
     *     name: 'pos_secure',
     *     version: 2,
     *     encryptKey: true,
     *     encryptData: true
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la configuration de l'instance `NIndexedDB`.
     *
     * @method init
     * @protected
     * @param {Object} [options={}] - Options de configuration de la base.
     * @param {string} [options.name='nlib_db'] - Nom logique de la base IndexedDB.
     * @param {number} [options.version=1] - Version du schéma (entier >= 1).
     * @param {Array<Object>} [options.stores] - Déclaration des magasins (`stores`) et de leurs index.
     * @param {boolean} [options.encryptKey=false] - Active le chiffrement par défaut des clés.
     * @param {boolean} [options.encryptData=false] - Active le chiffrement par défaut des données.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class AppIndexedDB extends NIndexedDB {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create() avec options</caption>
     * const db = NIndexedDB.create({ name: 'my_app', version: 2 });
     */
    init(options = {}) {
        super.init(options);

        const rawName = NStr.trim(NJson.getString(options, 'name', ''));
        if (!NStr.isEmpty(rawName)) {
            this.#name = rawName;
        }

        const rawVersion = NJson.getNumber(options, 'version', 1);
        if (NNumber.isPositive(rawVersion) && rawVersion >= 1) {
            this.#version = NNumber.floor(rawVersion, 0);
        }

        const rawStores = NJson.get(options, 'stores', null);
        if (NArray.isArray(rawStores)) {
            this.#stores = rawStores;
        }

        this.#encryptKey = NJson.getBoolean(options, 'encryptKey', false);
        this.#encryptData = NJson.getBoolean(options, 'encryptData', false);
    }

    // =========================================================================
    // Getters statiques et d'instance
    // =========================================================================

    /**
     * Indique si l'API native `indexedDB` est disponible dans l'environnement courant.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité d'IndexedDB</caption>
     * console.log(NIndexedDB.isAvailable);
     *
     * @example <caption>Exemple 2 : Conditionner l'ouverture</caption>
     * if (NIndexedDB.isAvailable) { const db = NIndexedDB.create(); await db.open(); }
     */
    static get isAvailable() {
        return typeof indexedDB !== 'undefined';
    }

    /**
     * Indique si l'API native `indexedDB` est disponible dans l'environnement courant.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier depuis une instance</caption>
     * if (db.isAvailable) { await db.open(); }
     *
     * @example <caption>Exemple 2 : Afficher la disponibilité</caption>
     * console.log('IndexedDB disponible :', db.isAvailable);
     */
    get isAvailable() {
        return NIndexedDB.isAvailable;
    }

    /**
     * Retourne le nom logique de la base de données.
     *
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Consulter le nom de la base</caption>
     * console.log(db.name); // 'gestpos_db'
     *
     * @example <caption>Exemple 2 : Affichage dans les logs</caption>
     * console.log(`Base active : ${db.name}`);
     */
    get name() {
        return this.#name;
    }

    /**
     * Retourne la version du schéma de la base.
     *
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Consulter la version active</caption>
     * console.log(db.version); // 1
     *
     * @example <caption>Exemple 2 : Contrôle d'évolution</caption>
     * if (db.version > 1) { console.log('Base mise à niveau'); }
     */
    get version() {
        return this.#version;
    }

    /**
     * Indique si une connexion native `IDBDatabase` est actuellement ouverte.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si la base est connectée</caption>
     * console.log(db.isOpen);
     *
     * @example <caption>Exemple 2 : Condition avant fermeture</caption>
     * if (db.isOpen) { db.close(); }
     */
    get isOpen() {
        return this.#db !== null;
    }

    /**
     * Retourne la liste des noms des Object Stores disponibles dans la base ouverte.
     *
     * @readonly
     * @type {string[]}
     *
     * @example <caption>Exemple 1 : Lister les stores existants</caption>
     * console.log(db.storeNames); // ['ntable', 'default']
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'un store</caption>
     * if (db.storeNames.includes('cache')) { console.log('Magasin de cache disponible'); }
     */
    get storeNames() {
        if (!this.#db) return [];
        return Array.from(this.#db.objectStoreNames);
    }

    /**
     * Indique si le chiffrement des clés est activé par défaut sur cette instance.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le chiffrement des clés</caption>
     * console.log(db.isKeyEncrypted);
     *
     * @example <caption>Exemple 2 : Conditionnement applicatif</caption>
     * if (db.isKeyEncrypted) { console.log('Protection des clés activée'); }
     */
    get isKeyEncrypted() {
        return this.#encryptKey;
    }

    /**
     * Indique si le chiffrement des données est activé par défaut sur cette instance.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le chiffrement des données</caption>
     * console.log(db.isDataEncrypted);
     *
     * @example <caption>Exemple 2 : Notification de sécurité</caption>
     * if (db.isDataEncrypted) { console.log('Payloads chiffrés au repos'); }
     */
    get isDataEncrypted() {
        return this.#encryptData;
    }

    // =========================================================================
    // Cycle de Vie de la Base (open, close, deleteDatabase, destroy)
    // =========================================================================

    /**
     * Ouvre la connexion à la base IndexedDB.
     *
     * @async
     * @method open
     * @returns {Promise<boolean>} Statut d'ouverture de la base.
     *
     * @example <caption>Exemple 1 : Ouverture manuelle anticipée</caption>
     * const opened = await db.open();
     * if (opened) console.log('Base prête !');
     *
     * @example <caption>Exemple 2 : Vérification du statut d'ouverture</caption>
     * const opened = await db.open();
     * console.log('Ouverte :', opened);
     */
    async open() {
        try {
            const dbInstance = await this.#ensureConnection();
            return Boolean(dbInstance);
        } catch (err) {
            NLog.error(`NIndexedDB.open : Échec de l'ouverture de "${this.#name}".`, err);
            return false;
        }
    }

    /**
     * Ferme la connexion IndexedDB active et réinitialise le cache interne.
     *
     * @method close
     * @returns {boolean} Statut de fermeture de la base.
     *
     * @example <caption>Exemple 1 : Fermer la connexion active</caption>
     * db.close();
     *
     * @example <caption>Exemple 2 : Fermeture avant changement de session</caption>
     * const closed = db.close();
     * console.log(closed); // true
     */
    close() {
        this.#connectionToken++;
        this.#openingPromise = null;
        this.#keyPathCache.clear();
        this.#decryptedKeyCache.clear();
        if (this.#db) {
            try {
                this.#db.close();
            } catch (err) {
                NLog.warn(`NIndexedDB.close : Erreur lors de la fermeture de "${this.#name}".`, err);
                return false;
            } finally {
                this.#db = null;
            }
        }
        return true;
    }

    /**
     * Ferme toute connexion active et supprime la base IndexedDB.
     *
     * @async
     * @method deleteDatabase
     * @returns {Promise<boolean>} Statut de suppression de la base.
     *
     * @example <caption>Exemple 1 : Suppression complète de la base locale</caption>
     * const deleted = await db.deleteDatabase();
     * if (deleted) console.log('Base IndexedDB effacée.');
     *
     * @example <caption>Exemple 2 : Réinitialisation propre lors d'un test</caption>
     * db.close();
     * await db.deleteDatabase();
     */
    async deleteDatabase() {
        this.close();

        if (!NIndexedDB.isAvailable) {
            return false;
        }

        return new Promise((resolve) => {
            let req;
            try {
                req = indexedDB.deleteDatabase(this.#name);
            } catch (err) {
                NLog.error(`NIndexedDB.deleteDatabase : Échec de suppression de "${this.#name}".`, err);
                return resolve(false);
            }

            req.onsuccess = () => {
                resolve(true);
            };

            req.onerror = () => {
                NLog.error(`NIndexedDB.deleteDatabase : Erreur lors de la suppression de "${this.#name}".`, req.error);
                resolve(false);
            };

            req.onblocked = () => {
                NLog.warn(`NIndexedDB.deleteDatabase : Suppression bloquée pour "${this.#name}".`);
                resolve(false);
            };
        });
    }

    /**
     * Ferme la connexion IndexedDB active et nettoie les écouteurs `NObject`.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire une instance NIndexedDB</caption>
     * const db = NIndexedDB.create({ name: 'app_db' });
     * db.destroy();
     * console.log(db.isOpen); // false
     *
     * @example <caption>Exemple 2 : Libérer les ressources en fin de session</caption>
     * db.destroy();
     */
    destroy() {
        this.close();
        super.destroy();
    }

    // =========================================================================
    // Opérations CRUD (Create, Read, Update, Delete)
    // =========================================================================

    /**
     * Ajoute un nouvel élément dans un Object Store.
     *
     * @async
     * @method add
     * @param {string} storeName - Nom du magasin de stockage.
     * @param {any} value - Valeur à insérer.
     * @param {IDBValidKey|NIndexedDBOptions} [keyOrOptions] - Clé explicite ou objet d'options.
     * @param {NIndexedDBOptions} [options={}] - Options de chiffrement ponctuelles.
     * @returns {Promise<IDBValidKey|null>} Clé générée ou assignée, ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter un objet avec clé générée automatiquement</caption>
     * const id = await db.add('customers', { name: 'Jean Dupont', email: 'jean@example.com' });
     * console.log('Clé assignée :', id);
     *
     * @example <caption>Exemple 2 : Ajouter avec chiffrement de la donnée seule</caption>
     * const id = await db.add('ntable', { id: 10, secretToken: 'xyz' }, { encryptData: true });
     * if (id !== null) console.log('Enregistrement sécurisé avec succès');
     */
    async add(storeName, value, keyOrOptions, options = {}) {
        if (NStr.isEmpty(storeName)) {
            return null;
        }

        let explicitKey = keyOrOptions;
        let opts = options;
        if (this.#isOptionsObject(keyOrOptions)) {
            opts = keyOrOptions;
            explicitKey = undefined;
        }

        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', this.#encryptKey);

        const runAdd = async () => {
            const db = await this.#ensureConnection();
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return null;
            }

            const keyPath = this.#getStoreKeyPath(db, storeName);
            const plainKey = this.#extractPlainKey(keyPath, value, explicitKey);
            if (shouldEncryptKey && plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)) {
                const lookupMap = await this.#findMatchingRawKeys(storeName, [plainKey]);
                if (!lookupMap) return null;
                const existing = lookupMap.get(this.#toLogicalKeyId(plainKey)) || [];
                if (!NArray.isEmpty(existing)) {
                    return null;
                }
            }

            const prepared = await this.#prepareRecordForWrite(keyPath, value, explicitKey, opts);
            if (prepared.error) {
                NLog.error(`NIndexedDB.add : ${prepared.error}`, { storeName, database: this.#name });
                return null;
            }

            return this.#executeStoreRequest(storeName, 'readwrite', (store) => {
                return prepared.key !== undefined
                    ? store.add(prepared.value, prepared.key)
                    : store.add(prepared.value);
            }, async (result) => {
                if (this.#isEncryptedKey(result)) {
                    const clear = plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)
                        ? plainKey
                        : await this.#decryptKey(result);
                    this.#cacheDecryptedKey(storeName, result, clear);
                    return clear;
                }
                return result;
            }, null);
        };

        return shouldEncryptKey ? this.#withStoreLock(storeName, runAdd) : runAdd();
    }

    /**
     * Insère ou met à jour un élément dans un Object Store.
     *
     * @async
     * @method put
     * @param {string} storeName - Nom du magasin de stockage.
     * @param {any} value - Valeur à enregistrer.
     * @param {IDBValidKey|NIndexedDBOptions} [keyOrOptions] - Clé explicite ou objet d'options.
     * @param {NIndexedDBOptions} [options={}] - Options de chiffrement ponctuelles.
     * @returns {Promise<IDBValidKey|null>} Clé de l'élément enregistré ou `null`.
     *
     * @example <caption>Exemple 1 : Mettre à jour un produit existant</caption>
     * const key = await db.put('products', { id: 10, name: 'Café Espresso', price: 500 });
     * console.log('Enregistré avec la clé :', key);
     *
     * @example <caption>Exemple 2 : Enregistrer avec clé et donnée chiffrées</caption>
     * await db.put('ntable', { id: 'admin_pass', pass: 'secret123' }, { encryptKey: true, encryptData: true });
     */
    async put(storeName, value, keyOrOptions, options = {}) {
        if (NStr.isEmpty(storeName)) {
            return null;
        }

        let explicitKey = keyOrOptions;
        let opts = options;
        if (this.#isOptionsObject(keyOrOptions)) {
            opts = keyOrOptions;
            explicitKey = undefined;
        }

        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', this.#encryptKey);

        const runPut = async () => {
            const db = await this.#ensureConnection();
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return null;
            }
            const keyPath = this.#getStoreKeyPath(db, storeName);
            const plainKey = this.#extractPlainKey(keyPath, value, explicitKey);
            let existingKeys = [];
            if (shouldEncryptKey && plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)) {
                const lookupMap = await this.#findMatchingRawKeys(storeName, [plainKey]);
                if (!lookupMap) return null;
                existingKeys = lookupMap.get(this.#toLogicalKeyId(plainKey)) || [];
            }

            const prepared = await this.#prepareRecordForWrite(keyPath, value, explicitKey, opts);
            if (prepared.error) {
                NLog.error(`NIndexedDB.put : ${prepared.error}`, { storeName, database: this.#name });
                return null;
            }

            return this.#executeStoreRequest(storeName, 'readwrite', (store) => {
                for (const oldKey of existingKeys) {
                    store.delete(oldKey);
                }
                return prepared.key !== undefined
                    ? store.put(prepared.value, prepared.key)
                    : store.put(prepared.value);
            }, async (result) => {
                this.#evictDecryptedKeys(storeName, existingKeys);
                if (this.#isEncryptedKey(result)) {
                    const clear = plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)
                        ? plainKey
                        : await this.#decryptKey(result);
                    this.#cacheDecryptedKey(storeName, result, clear);
                    return clear;
                }
                return result;
            }, null);
        };

        return shouldEncryptKey ? this.#withStoreLock(storeName, runPut) : runPut();
    }

    /**
     * Récupère un élément par sa clé primaire.
     *
     * @async
     * @method get
     * @param {string} storeName - Nom du magasin.
     * @param {IDBValidKey} key - Clé de l'élément recherché.
     * @param {NIndexedDBOptions} [options={}] - Options ponctuelles de chiffrement.
     * @returns {Promise<any|null>} Élément trouvé ou `null`.
     *
     * @example <caption>Exemple 1 : Récupérer un utilisateur par identifiant</caption>
     * const user = await db.get('users', 42);
     * if (user) console.log('Utilisateur :', user.username);
     *
     * @example <caption>Exemple 2 : Récupérer une entrée protégée</caption>
     * const item = await db.get('ntable', 'admin_pass');
     * console.log(item);
     */
    async get(storeName, key) {
        if (key === undefined || key === null) {
            return null;
        }

        const direct = await this.#executeStoreRequest(storeName, 'readonly', (store) => {
            return store.get(key);
        }, async (result, keyPath) => {
            const restored = await this.#restoreRecordAfterRead(keyPath, result);
            return restored !== undefined ? restored : null;
        }, null);

        if (direct !== null || this.#isEncryptedKey(key)) {
            return direct;
        }

        const lookupMap = await this.#findMatchingRawKeys(storeName, [key]);
        if (!lookupMap) return null;
        const matches = lookupMap.get(this.#toLogicalKeyId(key)) || [];
        if (NArray.isEmpty(matches)) {
            return null;
        }

        return this.#executeStoreRequest(storeName, 'readonly', (store) => {
            return store.get(matches[0]);
        }, async (result, keyPath) => {
            const restored = await this.#restoreRecordAfterRead(keyPath, result);
            return restored !== undefined ? restored : null;
        }, null);
    }

    /**
     * Récupère tous les éléments d'un magasin.
     *
     * @async
     * @method getAll
     * @param {string} storeName - Nom du magasin.
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage.
     * @param {number} [count] - Nombre maximal d'éléments.
     * @returns {Promise<Array<any>>} Tableau des éléments récupérés.
     *
     * @example <caption>Exemple 1 : Obtenir tous les éléments d'un magasin</caption>
     * const products = await db.getAll('products');
     * console.log(`Nombre total de produits : ${products.length}`);
     *
     * @example <caption>Exemple 2 : Limiter le nombre d'éléments lus</caption>
     * const items = await db.getAll('ntable', null, 50);
     * console.log(items);
     */
    async getAll(storeName, query, count) {
        const direct = await this.#executeStoreRequest(storeName, 'readonly', (store) => {
            if (count !== undefined) return store.getAll(query ?? null, count);
            if (query !== undefined) return store.getAll(query);
            return store.getAll();
        }, async (result, keyPath) => {
            if (!NArray.isArray(result)) return [];
            const restored = [];
            for (const item of result) {
                restored.push(await this.#restoreRecordAfterRead(keyPath, item));
            }
            return restored;
        }, []);

        if (!NArray.isEmpty(direct) || query === undefined || query === null || this.#isKeyRange(query) || this.#isEncryptedKey(query)) {
            return direct;
        }

        const lookupMap = await this.#findMatchingRawKeys(storeName, [query]);
        if (!lookupMap) return [];
        const matches = lookupMap.get(this.#toLogicalKeyId(query)) || [];
        if (NArray.isEmpty(matches)) {
            return [];
        }

        return this.#executeStoreRequest(storeName, 'readonly', (store) => {
            if (count !== undefined) return store.getAll(matches[0], count);
            return store.getAll(matches[0]);
        }, async (result, keyPath) => {
            if (!NArray.isArray(result)) return [];
            const restored = [];
            for (const item of result) {
                restored.push(await this.#restoreRecordAfterRead(keyPath, item));
            }
            return restored;
        }, []);
    }

    /**
     * Récupère toutes les clés primaires d'un magasin.
     *
     * @async
     * @method getAllKeys
     * @param {string} storeName - Nom du magasin.
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage.
     * @param {number} [count] - Nombre maximal de clés.
     * @returns {Promise<Array<IDBValidKey>>} Tableau des clés primaires.
     *
     * @example <caption>Exemple 1 : Lister tous les IDs disponibles</caption>
     * const keys = await db.getAllKeys('products');
     * console.log('IDs des produits :', keys);
     *
     * @example <caption>Exemple 2 : Lister les clés d'un store sécurisé</caption>
     * const keys = await db.getAllKeys('ntable');
     * console.log('Clés en clair :', keys);
     */
    async getAllKeys(storeName, query, count) {
        const direct = await this.#executeStoreRequest(storeName, 'readonly', (store) => {
            if (count !== undefined) return store.getAllKeys(query ?? null, count);
            if (query !== undefined) return store.getAllKeys(query);
            return store.getAllKeys();
        }, async (result) => {
            if (!NArray.isArray(result)) return [];
            const clearKeys = [];
            for (const k of result) {
                clearKeys.push(this.#isEncryptedKey(k) ? await this.#decryptKey(k, storeName) : k);
            }
            return clearKeys;
        }, []);

        if (!NArray.isEmpty(direct) || query === undefined || query === null || this.#isKeyRange(query) || this.#isEncryptedKey(query)) {
            return direct;
        }

        const lookupMap = await this.#findMatchingRawKeys(storeName, [query]);
        if (!lookupMap) return [];
        const matches = lookupMap.get(this.#toLogicalKeyId(query)) || [];
        if (NArray.isEmpty(matches)) {
            return [];
        }

        return this.#executeStoreRequest(storeName, 'readonly', (store) => {
            if (count !== undefined) return store.getAllKeys(matches[0], count);
            return store.getAllKeys(matches[0]);
        }, async (result) => {
            if (!NArray.isArray(result)) return [];
            const clearKeys = [];
            for (const k of result) {
                clearKeys.push(this.#isEncryptedKey(k) ? await this.#decryptKey(k, storeName) : k);
            }
            return clearKeys;
        }, []);
    }

    /**
     * Supprime un élément par sa clé primaire.
     *
     * @async
     * @method delete
     * @param {string} storeName - Nom du magasin.
     * @param {IDBValidKey|IDBKeyRange} key - Clé de l'élément à supprimer.
     * @returns {Promise<boolean>} Statut de suppression de l'élément.
     *
     * @example <caption>Exemple 1 : Supprimer un produit standard</caption>
     * const deleted = await db.delete('products', 15);
     * if (deleted) console.log('Produit 15 supprimé');
     *
     * @example <caption>Exemple 2 : Supprimer une clé protégée</caption>
     * await db.delete('ntable', 'admin_pass');
     */
    async delete(storeName, key) {
        if (key === undefined || key === null) {
            return false;
        }

        if (!this.#isKeyRange(key) && !this.#isEncryptedKey(key)) {
            return this.#withStoreLock(storeName, async () => {
                const lookupMap = await this.#findMatchingRawKeys(storeName, [key]);
                const encMatches = lookupMap ? (lookupMap.get(this.#toLogicalKeyId(key)) || []) : [];
                const targets = [key, ...encMatches];

                return this.#executeStoreRequest(storeName, 'readwrite', (store) => {
                    let lastReq = null;
                    for (const t of targets) {
                        lastReq = store.delete(t);
                    }
                    return lastReq;
                }, () => {
                    if (!NArray.isEmpty(encMatches)) {
                        this.#evictDecryptedKeys(storeName, encMatches);
                    }
                    return true;
                }, false);
            });
        }

        return this.#executeStoreRequest(storeName, 'readwrite', (store) => {
            return store.delete(key);
        }, () => {
            if (this.#isEncryptedKey(key)) {
                this.#evictDecryptedKeys(storeName, [key]);
            }
            return true;
        }, false);
    }

    /**
     * Vide intégralement un Object Store de tous ses enregistrements.
     *
     * @async
     * @method clear
     * @param {string} storeName - Nom du magasin à vider.
     * @returns {Promise<boolean>} Statut de purge du magasin.
     *
     * @example <caption>Exemple 1 : Vider le store des logs</caption>
     * const cleared = await db.clear('logs');
     * console.log('Logs effacés :', cleared);
     *
     * @example <caption>Exemple 2 : Réinitialiser le cache local</caption>
     * await db.clear('http_cache');
     */
    async clear(storeName) {
        return this.#executeStoreRequest(storeName, 'readwrite', (store) => {
            return store.clear();
        }, () => {
            this.#decryptedKeyCache.delete(storeName);
            return true;
        }, false);
    }

    /**
     * Compte le nombre d'éléments présents dans un magasin.
     *
     * @async
     * @method count
     * @param {string} storeName - Nom du magasin.
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage.
     * @returns {Promise<number>} Nombre d'éléments correspondants.
     *
     * @example <caption>Exemple 1 : Compter tous les éléments d'une table</caption>
     * const total = await db.count('orders');
     * console.log(`Commandes totales : ${total}`);
     *
     * @example <caption>Exemple 2 : Compter avec filtre de clé</caption>
     * const total = await db.count('scores', IDBKeyRange.lowerBound(100));
     * console.log('Joueurs avec score >= 100 :', total);
     */
    async count(storeName, query) {
        const directCount = await this.#executeStoreRequest(storeName, 'readonly', (store) => {
            return query !== undefined ? store.count(query) : store.count();
        }, (result) => NNumber.toInt(result, 0), 0);

        if (directCount > 0 || query === undefined || query === null || this.#isKeyRange(query) || this.#isEncryptedKey(query)) {
            return directCount;
        }

        const lookupMap = await this.#findMatchingRawKeys(storeName, [query]);
        if (!lookupMap) return 0;
        const matches = lookupMap.get(this.#toLogicalKeyId(query)) || [];
        return matches.length;
    }

    // =========================================================================
    // Recherche par Index
    // =========================================================================

    /**
     * Récupère le premier élément correspondant à une valeur via un index secondaire.
     *
     * @async
     * @method getByIndex
     * @param {string} storeName - Nom du magasin.
     * @param {string} indexName - Nom de l'index configuré.
     * @param {any} key - Valeur recherchée sur l'index.
     * @returns {Promise<any|null>} Élément trouvé.
     *
     * @example <caption>Exemple 1 : Rechercher un client par son adresse email</caption>
     * const client = await db.getByIndex('customers', 'by_email', 'client@test.com');
     * if (client) console.log('Client trouvé :', client.name);
     *
     * @example <caption>Exemple 2 : Rechercher par code-barre</caption>
     * const product = await db.getByIndex('products', 'by_barcode', '1234567890123');
     */
    async getByIndex(storeName, indexName, key) {
        return this.#executeIndexRequest(storeName, indexName, (index) => {
            return index.get(key);
        }, async (result, keyPath) => {
            const restored = await this.#restoreRecordAfterRead(keyPath, result);
            return restored !== undefined ? restored : null;
        }, null);
    }

    /**
     * Récupère tous les éléments correspondant à un critère sur un index secondaire.
     *
     * @async
     * @method getAllByIndex
     * @param {string} storeName - Nom du magasin.
     * @param {string} indexName - Nom de l'index configuré.
     * @param {any} [query] - Valeur ou plage recherchée.
     * @param {number} [count] - Nombre maximal d'enregistrements.
     * @returns {Promise<Array<any>>} Tableau des éléments trouvés.
     *
     * @example <caption>Exemple 1 : Trouver tous les articles d'une catégorie</caption>
     * const drinks = await db.getAllByIndex('products', 'by_category', 'boissons');
     * console.log('Boissons trouvées :', drinks);
     *
     * @example <caption>Exemple 2 : Récupérer les 20 dernières commandes par date</caption>
     * const orders = await db.getAllByIndex('orders', 'by_date', null, 20);
     */
    async getAllByIndex(storeName, indexName, query, count) {
        return this.#executeIndexRequest(storeName, indexName, (index) => {
            if (count !== undefined) return index.getAll(query ?? null, count);
            if (query !== undefined) return index.getAll(query);
            return index.getAll();
        }, async (result, keyPath) => {
            if (!NArray.isArray(result)) return [];
            const restored = [];
            for (const item of result) {
                restored.push(await this.#restoreRecordAfterRead(keyPath, item));
            }
            return restored;
        }, []);
    }

    /**
     * Récupère toutes les clés primaires correspondant à un critère sur un index secondaire.
     *
     * @async
     * @method getAllKeysByIndex
     * @param {string} storeName - Nom du magasin.
     * @param {string} indexName - Nom de l'index.
     * @param {any} [query] - Valeur ou plage.
     * @param {number} [count] - Limite de résultats.
     * @returns {Promise<Array<IDBValidKey>>} Tableau des clés correspondantes.
     *
     * @example <caption>Exemple 1 : Obtenir les IDs de commandes validées</caption>
     * const ids = await db.getAllKeysByIndex('orders', 'by_status', 'completed');
     * console.log('IDs commandes terminées :', ids);
     *
     * @example <caption>Exemple 2 : Avec limite de 10 clés</caption>
     * const ids = await db.getAllKeysByIndex('users', 'by_role', 'admin', 10);
     */
    async getAllKeysByIndex(storeName, indexName, query, count) {
        return this.#executeIndexRequest(storeName, indexName, (index) => {
            if (count !== undefined) return index.getAllKeys(query ?? null, count);
            if (query !== undefined) return index.getAllKeys(query);
            return index.getAllKeys();
        }, async (result) => {
            if (!NArray.isArray(result)) return [];
            const clearKeys = [];
            for (const k of result) {
                clearKeys.push(this.#isEncryptedKey(k) ? await this.#decryptKey(k, storeName) : k);
            }
            return clearKeys;
        }, []);
    }

    /**
     * Compte les enregistrements correspondant à un critère d'index.
     *
     * @async
     * @method countByIndex
     * @param {string} storeName - Nom du magasin.
     * @param {string} indexName - Nom de l'index.
     * @param {any} [query] - Valeur ou plage ciblée.
     * @returns {Promise<number>} Nombre d'éléments correspondants.
     *
     * @example <caption>Exemple 1 : Compter le nombre de produits en rupture de stock</caption>
     * const total = await db.countByIndex('products', 'by_status', 'out_of_stock');
     * console.log('Ruptures de stock :', total);
     *
     * @example <caption>Exemple 2 : Compter les commandes d'une date spécifique</caption>
     * const total = await db.countByIndex('orders', 'by_date', '2026-11-12');
     */
    async countByIndex(storeName, indexName, query) {
        return this.#executeIndexRequest(storeName, indexName, (index) => {
            return query !== undefined ? index.count(query) : index.count();
        }, (result) => NNumber.toInt(result, 0), 0);
    }

    // =========================================================================
    // Opérations par Lots (Batch)
    // =========================================================================

    /**
     * Insère ou met à jour plusieurs éléments dans une seule transaction atomique.
     *
     * @async
     * @method putMany
     * @param {string} storeName - Nom du magasin.
     * @param {Array<any>} items - Liste des éléments à enregistrer.
     * @param {NIndexedDBOptions} [options={}] - Options de chiffrement pour le lot.
     * @returns {Promise<number>} Nombre d'éléments enregistrés.
     *
     * @example <caption>Exemple 1 : Insertion par lot d'articles</caption>
     * const articles = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
     * const count = await db.putMany('products', articles);
     * console.log(`${count} articles enregistrés`);
     *
     * @example <caption>Exemple 2 : Enregistrement par lot avec chiffrement des données</caption>
     * const items = [{ id: 1, sec: 'data1' }, { id: 2, sec: 'data2' }];
     * await db.putMany('ntable', items, { encryptData: true });
     */
    async putMany(storeName, items, options = {}) {
        if (!NArray.isArray(items) || NArray.isEmpty(items) || NStr.isEmpty(storeName)) {
            return 0;
        }

        const shouldEncryptKey = NJson.getBoolean(options, 'encryptKey', this.#encryptKey);

        const runPutMany = async () => {
            try {
                const db = await this.#ensureConnection();
                if (!db || !db.objectStoreNames.contains(storeName)) {
                    return 0;
                }

                const keyPath = this.#getStoreKeyPath(db, storeName);
                const oldKeysToDelete = [];
                let effectiveItems = items;

                if (shouldEncryptKey) {
                    const deduped = [];
                    const lastIndexByKey = new Map();
                    for (let i = 0; i < items.length; i++) {
                        const plainKey = this.#extractPlainKey(keyPath, items[i], undefined);
                        if (plainKey !== undefined && plainKey !== null) {
                            lastIndexByKey.set(this.#toLogicalKeyId(plainKey), i);
                        }
                    }
                    const plainKeys = [];
                    for (let i = 0; i < items.length; i++) {
                        const plainKey = this.#extractPlainKey(keyPath, items[i], undefined);
                        if (plainKey !== undefined && plainKey !== null && lastIndexByKey.get(this.#toLogicalKeyId(plainKey)) !== i) {
                            continue;
                        }
                        deduped.push(items[i]);
                        if (plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)) {
                            plainKeys.push(plainKey);
                        }
                    }
                    effectiveItems = deduped;

                    if (!NArray.isEmpty(plainKeys)) {
                        const lookupMap = await this.#findMatchingRawKeys(storeName, plainKeys);
                        if (!lookupMap) return 0;
                        for (const pk of plainKeys) {
                            const matched = lookupMap.get(this.#toLogicalKeyId(pk)) || [];
                            oldKeysToDelete.push(...matched);
                        }
                    }
                }

                const preparedItems = [];
                for (const item of effectiveItems) {
                    const plainKey = this.#extractPlainKey(keyPath, item, undefined);
                    const prepared = await this.#prepareRecordForWrite(keyPath, item, undefined, options);
                    if (prepared.error) {
                        NLog.error(`NIndexedDB.putMany : ${prepared.error}`, { storeName, database: this.#name });
                        return 0;
                    }
                    preparedItems.push({ prepared, plainKey });
                }

                return new Promise((resolve) => {
                    let tx;
                    try {
                        tx = db.transaction(storeName, 'readwrite');
                    } catch (txErr) {
                        NLog.error('NIndexedDB.putMany : Échec de création de transaction.', txErr);
                        return resolve(0);
                    }

                    let count = 0;
                    let hasAborted = false;
                    let hasFinished = false;
                    const writtenKeyPairs = [];

                    const finish = (result) => {
                        if (!hasFinished) {
                            hasFinished = true;
                            resolve(result);
                        }
                    };

                    tx.oncomplete = () => {
                        this.#evictDecryptedKeys(storeName, oldKeysToDelete);
                        for (const pair of writtenKeyPairs) {
                            this.#cacheDecryptedKey(storeName, pair.rawKey, pair.plainKey);
                        }
                        finish(count);
                    };

                    tx.onerror = () => {
                        NLog.error('NIndexedDB.putMany : Erreur lors de l\'enregistrement par lot.', tx.error);
                        finish(0);
                    };

                    tx.onabort = () => {
                        NLog.warn('NIndexedDB.putMany : Transaction annulée.', tx.error);
                        finish(0);
                    };

                    try {
                        const store = tx.objectStore(storeName);
                        for (const oldKey of oldKeysToDelete) {
                            store.delete(oldKey);
                        }
                        for (const { prepared, plainKey } of preparedItems) {
                            if (hasAborted) break;
                            const req = prepared.key !== undefined
                                ? store.put(prepared.value, prepared.key)
                                : store.put(prepared.value);

                            req.onsuccess = () => {
                                count++;
                                if (this.#isEncryptedKey(req.result) && plainKey !== undefined && plainKey !== null && !this.#isEncryptedKey(plainKey)) {
                                    writtenKeyPairs.push({ rawKey: req.result, plainKey });
                                }
                            };
                            req.onerror = () => {
                                hasAborted = true;
                            };
                        }
                    } catch (putErr) {
                        try {
                            tx.abort();
                        } catch {
                            // Ignore
                        }
                        NLog.error('NIndexedDB.putMany : Échec d\'écriture par lot.', putErr);
                        finish(0);
                    }
                });
            } catch (err) {
                NLog.error('NIndexedDB.putMany : Erreur inattendue.', err);
                return 0;
            }
        };

        return shouldEncryptKey ? this.#withStoreLock(storeName, runPutMany) : runPutMany();
    }

    /**
     * Supprime plusieurs éléments par leurs clés dans une seule transaction.
     *
     * @async
     * @method deleteMany
     * @param {string} storeName - Nom du magasin.
     * @param {Array<IDBValidKey>} keys - Liste des clés à supprimer.
     * @returns {Promise<number>} Nombre d'éléments supprimés.
     *
     * @example <caption>Exemple 1 : Supprimer une sélection de produits</caption>
     * const deleted = await db.deleteMany('products', [1, 2, 5, 8]);
     * console.log('Nombre de suppressions :', deleted);
     *
     * @example <caption>Exemple 2 : Purge de clés de session</caption>
     * await db.deleteMany('sessions', ['sess_1', 'sess_2']);
     */
    async deleteMany(storeName, keys) {
        if (!NArray.isArray(keys) || NArray.isEmpty(keys) || NStr.isEmpty(storeName)) {
            return 0;
        }

        return this.#withStoreLock(storeName, async () => {
            try {
                const db = await this.#ensureConnection();
                if (!db || !db.objectStoreNames.contains(storeName)) {
                    return 0;
                }

                const validKeys = keys.filter((k) => k !== undefined && k !== null);
                if (NArray.isEmpty(validKeys)) {
                    return 0;
                }

                const lookupMap = await this.#findMatchingRawKeys(storeName, validKeys);
                const targetSet = new Set();
                for (const key of validKeys) {
                    targetSet.add(key);
                    if (lookupMap && !this.#isEncryptedKey(key)) {
                        const matched = lookupMap.get(this.#toLogicalKeyId(key)) || [];
                        for (const m of matched) {
                            targetSet.add(m);
                        }
                    }
                }
                const targetKeys = Array.from(targetSet);

                if (NArray.isEmpty(targetKeys)) {
                    return 0;
                }

                return new Promise((resolve) => {
                    let tx;
                    try {
                        tx = db.transaction(storeName, 'readwrite');
                    } catch (txErr) {
                        NLog.error('NIndexedDB.deleteMany : Échec de création de transaction.', txErr);
                        return resolve(0);
                    }

                    let count = 0;
                    let hasFinished = false;

                    const finish = (result) => {
                        if (!hasFinished) {
                            hasFinished = true;
                            resolve(result);
                        }
                    };

                    tx.oncomplete = () => {
                        this.#evictDecryptedKeys(storeName, targetKeys);
                        finish(count);
                    };

                    tx.onerror = () => {
                        NLog.error('NIndexedDB.deleteMany : Erreur lors de la suppression par lot.', tx.error);
                        finish(0);
                    };

                    tx.onabort = () => {
                        NLog.warn('NIndexedDB.deleteMany : Transaction annulée.', tx.error);
                        finish(0);
                    };

                    try {
                        const store = tx.objectStore(storeName);
                        for (const targetKey of targetKeys) {
                            const req = store.delete(targetKey);
                            req.onsuccess = () => {
                                count++;
                            };
                        }
                    } catch (delErr) {
                        try {
                            tx.abort();
                        } catch {
                            // Ignore
                        }
                        NLog.error('NIndexedDB.deleteMany : Échec de suppression par lot.', delErr);
                        finish(0);
                    }
                });
            } catch (err) {
                NLog.error('NIndexedDB.deleteMany : Erreur inattendue.', err);
                return 0;
            }
        });
    }

    // =========================================================================
    // Parcours par Curseur (Cursor)
    // =========================================================================

    /**
     * Parcourt les éléments d'un magasin via un curseur IndexedDB.
     *
     * @async
     * @method cursor
     * @param {string} storeName - Nom du magasin.
     * @param {Function} callback - Fonction appelée pour chaque élément.
     * @param {'next'|'nextunique'|'prev'|'prevunique'} [direction='next'] - Sens de parcours.
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage de filtrage.
     * @returns {Promise<number>} Nombre d'éléments visités.
     *
     * @example <caption>Exemple 1 : Parcourir et afficher tous les éléments déchiffrés</caption>
     * await db.cursor('products', (product) => {
     *     console.log(product.id, product.name);
     * });
     *
     * @example <caption>Exemple 2 : Parcourir en ordre décroissant</caption>
     * const visited = await db.cursor('logs', (log, key) => {
     *     if (log.level === 'critical') {
     *         return false;
     *     }
     * }, 'prev');
     */
    async cursor(storeName, callback, direction = 'next', query = undefined) {
        if (typeof callback !== 'function' || NStr.isEmpty(storeName)) {
            return 0;
        }

        try {
            const db = await this.#ensureConnection();
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return 0;
            }

            const dir = NStr.isString(direction) && !NStr.isEmpty(NStr.trim(direction)) ? NStr.trim(direction) : 'next';
            const keyPath = this.#getStoreKeyPath(db, storeName);

            const entries = await new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(storeName, 'readonly');
                } catch (txErr) {
                    NLog.error('NIndexedDB.cursor : Échec de création de transaction.', txErr);
                    return resolve(null);
                }

                const list = [];
                let hasFinished = false;

                const finish = (result) => {
                    if (!hasFinished) {
                        hasFinished = true;
                        resolve(result);
                    }
                };

                tx.oncomplete = () => {
                    finish(list);
                };

                tx.onerror = () => {
                    NLog.error('NIndexedDB.cursor : Erreur lors du parcours par curseur.', tx.error);
                    finish(null);
                };

                tx.onabort = () => {
                    NLog.warn('NIndexedDB.cursor : Parcours par curseur interrompu.', tx.error);
                    finish(null);
                };

                try {
                    const store = tx.objectStore(storeName);
                    const req = query !== undefined ? store.openCursor(query, dir) : store.openCursor(null, dir);

                    req.onsuccess = (event) => {
                        const cursorInstance = event.target.result;
                        if (!cursorInstance) {
                            return;
                        }
                        list.push({
                            rawKey: cursorInstance.key,
                            rawVal: cursorInstance.value
                        });
                        cursorInstance.continue();
                    };

                    req.onerror = () => {
                        NLog.error('NIndexedDB.cursor : Erreur de requête curseur.', req.error);
                        finish(null);
                    };
                } catch (reqErr) {
                    try {
                        tx.abort();
                    } catch {
                        // Ignore
                    }
                    NLog.error('NIndexedDB.cursor : Échec d\'ouverture du curseur.', reqErr);
                    finish(null);
                }
            });

            if (!NArray.isArray(entries)) {
                return 0;
            }

            let visitedCount = 0;
            for (const entry of entries) {
                visitedCount++;
                const clearKey = this.#isEncryptedKey(entry.rawKey)
                    ? await this.#decryptKey(entry.rawKey, storeName)
                    : entry.rawKey;
                const clearVal = await this.#restoreRecordAfterRead(keyPath, entry.rawVal);
                try {
                    const stepRes = await callback(clearVal, clearKey);
                    if (stepRes === false) {
                        break;
                    }
                } catch (callbackErr) {
                    NLog.error('NIndexedDB.cursor : Erreur dans le callback.', callbackErr);
                    return visitedCount;
                }
            }

            return visitedCount;
        } catch (connErr) {
            NLog.error('NIndexedDB.cursor : Erreur de connexion.', connErr);
            return 0;
        }
    }

    // =========================================================================
    // Méthodes Internes Privées de Chiffrement et Transformation
    // =========================================================================

    /**
     * Vérifie si un argument correspond à un objet d'options `NIndexedDB`.
     *
     * @private
     * @method #isOptionsObject
     * @param {any} val - Valeur à analyser.
     * @returns {boolean} `true` si l'objet est un objet d'options vide ou contenant `encryptKey` / `encryptData`.
     *
     * @example <caption>Exemple 1 : Objet d'options valide</caption>
     * // this.#isOptionsObject({ encryptData: true }) -> true
     *
     * @example <caption>Exemple 2 : Clé scalaire</caption>
     * // this.#isOptionsObject('user_1') -> false
     */
    #isOptionsObject(val) {
        if (!NJson.isNJson(val) || NArray.isArray(val)) {
            return false;
        }
        return NJson.isEmpty(val) || NJson.has(val, 'encryptKey') || NJson.has(val, 'encryptData');
    }

    /**
     * Vérifie si une valeur est une instance native `IDBKeyRange`.
     *
     * @private
     * @method #isKeyRange
     * @param {any} val - Valeur à tester.
     * @returns {boolean} `true` si `val` est un `IDBKeyRange`.
     *
     * @example <caption>Exemple 1 : Plage IDBKeyRange</caption>
     * // this.#isKeyRange(IDBKeyRange.only('a')) -> true
     *
     * @example <caption>Exemple 2 : Clé scalaire</caption>
     * // this.#isKeyRange('a') -> false
     */
    #isKeyRange(val) {
        return typeof IDBKeyRange !== 'undefined' && val instanceof IDBKeyRange;
    }

    /**
     * Produit un identifiant canonique typé pour une clé logique.
     *
     * @private
     * @method #toLogicalKeyId
     * @param {any} key - Clé logique à normaliser.
     * @returns {string} Identifiant canonique typé.
     *
     * @example <caption>Exemple 1 : Distinction nombre / chaîne</caption>
     * // this.#toLogicalKeyId(42) -> 'num:42'
     *
     * @example <caption>Exemple 2 : Clé chaîne</caption>
     * // this.#toLogicalKeyId('42') -> 'str:42'
     */
    #toLogicalKeyId(key) {
        if (typeof key === 'number') return `num:${key}`;
        if (NStr.isString(key)) return `str:${key}`;
        if (key instanceof Date) return `date:${key.getTime()}`;
        if (NArray.isArray(key)) return `arr:[${key.map((k) => this.#toLogicalKeyId(k)).join(',')}]`;
        return `other:${String(key)}`;
    }

    /**
     * Sérialise les écritures concurrentes sur un même Object Store.
     *
     * @private
     * @async
     * @method #withStoreLock
     * @param {string} storeName - Nom du magasin à verrouiller.
     * @param {Function} fn - Opération asynchrone à exécuter.
     * @returns {Promise<any>} Résultat de l'opération.
     *
     * @example <caption>Exemple 1 : Écriture exclusive sur un store</caption>
     * // await this.#withStoreLock('products', async () => this.put(...));
     *
     * @example <caption>Exemple 2 : Suppression exclusive sur un store</caption>
     * // await this.#withStoreLock('sessions', async () => this.delete(...));
     */
    async #withStoreLock(storeName, fn) {
        const previous = this.#storeLocks.get(storeName) || Promise.resolve();
        let release;
        const current = new Promise((resolve) => {
            release = resolve;
        });
        const chained = previous.then(() => current);
        this.#storeLocks.set(storeName, chained);

        await previous;
        try {
            return await fn();
        } finally {
            release();
            if (this.#storeLocks.get(storeName) === chained) {
                this.#storeLocks.delete(storeName);
            }
        }
    }

    /**
     * Met en cache la correspondance entre une clé chiffrée brute et sa clé en clair pour un store.
     *
     * @private
     * @method #cacheDecryptedKey
     * @param {string} storeName - Nom du magasin.
     * @param {string} rawKey - Clé chiffrée brute (`enck:...`).
     * @param {any} plainKey - Clé en clair typée.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Mettre en cache une clé déchiffrée</caption>
     * // this.#cacheDecryptedKey('products', 'enck:...', 'p1');
     *
     * @example <caption>Exemple 2 : Mettre en cache une clé numérique</caption>
     * // this.#cacheDecryptedKey('products', 'enck:...', 42);
     */
    #cacheDecryptedKey(storeName, rawKey, plainKey) {
        if (NStr.isEmpty(storeName) || !this.#isEncryptedKey(rawKey)) {
            return;
        }
        let storeCache = this.#decryptedKeyCache.get(storeName);
        if (!storeCache) {
            storeCache = new Map();
            this.#decryptedKeyCache.set(storeName, storeCache);
        }
        storeCache.set(rawKey, plainKey);
    }

    /**
     * Supprime du cache mémoire un ensemble de clés chiffrées brutes pour un store.
     *
     * @private
     * @method #evictDecryptedKeys
     * @param {string} storeName - Nom du magasin.
     * @param {Array<any>} rawKeys - Liste des clés brutes à retirer du cache.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Éviction après suppression</caption>
     * // this.#evictDecryptedKeys('products', ['enck:...']);
     *
     * @example <caption>Exemple 2 : Liste vide ignorée</caption>
     * // this.#evictDecryptedKeys('products', []);
     */
    #evictDecryptedKeys(storeName, rawKeys) {
        const storeCache = this.#decryptedKeyCache.get(storeName);
        if (!storeCache || !NArray.isArray(rawKeys)) {
            return;
        }
        for (const rk of rawKeys) {
            storeCache.delete(rk);
        }
    }

    /**
     * Vérifie que le résultat de chiffrement local correspond à un texte chiffré valide.
     *
     * @private
     * @method #isValidLocalCiphertext
     * @param {string} plainText - Texte source en clair.
     * @param {any} encryptedData - Résultat retourné par le chiffrement local.
     * @returns {boolean} Statut de validité du texte chiffré.
     *
     * @example <caption>Exemple 1 : Texte chiffré valide</caption>
     * // this.#isValidLocalCiphertext('abc', cipherB64) -> true
     *
     * @example <caption>Exemple 2 : Repli en clair détecté</caption>
     * // this.#isValidLocalCiphertext('abc', 'abc') -> false
     */
    #isValidLocalCiphertext(plainText, encryptedData) {
        return (
            NStr.isString(encryptedData) &&
            !NStr.isEmpty(encryptedData) &&
            encryptedData !== plainText
        );
    }

    /**
     * Retourne le `keyPath` d'un Object Store.
     *
     * @private
     * @method #getStoreKeyPath
     * @param {IDBDatabase} db - Instance de la base ouverte.
     * @param {string} storeName - Nom de l'Object Store.
     * @returns {string|string[]|null} `keyPath` du magasin ou `null`.
     *
     * @example <caption>Exemple 1 : Store avec keyPath interne</caption>
     * // this.#getStoreKeyPath(db, 'ntable') -> 'id'
     *
     * @example <caption>Exemple 2 : Store inexistant</caption>
     * // this.#getStoreKeyPath(db, 'unknown') -> null
     */
    #getStoreKeyPath(db, storeName) {
        if (this.#keyPathCache.has(storeName)) {
            return this.#keyPathCache.get(storeName);
        }
        try {
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return null;
            }
            const tx = db.transaction(storeName, 'readonly');
            const kp = tx.objectStore(storeName).keyPath || null;
            this.#keyPathCache.set(storeName, kp);
            return kp;
        } catch {
            return null;
        }
    }

    /**
     * Vérifie si une valeur correspond à une clé chiffrée.
     *
     * @private
     * @method #isEncryptedKey
     * @param {any} key - Clé à tester.
     * @returns {boolean} Statut de chiffrement de la clé.
     *
     * @example <caption>Exemple 1 : Clé chiffrée</caption>
     * // this.#isEncryptedKey('enck:abc123') -> true
     *
     * @example <caption>Exemple 2 : Clé en clair</caption>
     * // this.#isEncryptedKey('user_1') -> false
     */
    #isEncryptedKey(key) {
        return NStr.isString(key) && NStr.startsWith(key, NIndexedDB.#KEY_PREFIX);
    }

    /**
     * Convertit un `keyPath` IndexedDB en chemin compatible `NJson`.
     *
     * @private
     * @method #toKeyPathSegments
     * @param {string} keyPath - Chemin de clé IndexedDB.
     * @returns {string|string[]} Clé simple ou tableau de segments.
     *
     * @example <caption>Exemple 1 : Clé simple</caption>
     * // this.#toKeyPathSegments('id') -> 'id'
     *
     * @example <caption>Exemple 2 : Clé imbriquée</caption>
     * // this.#toKeyPathSegments('user.id') -> ['user', 'id']
     */
    #toKeyPathSegments(keyPath) {
        if (!NStr.isString(keyPath)) return keyPath;
        return NStr.contains(keyPath, '.') ? NStr.split(keyPath, '.') : keyPath;
    }

    /**
     * Extrait la clé primaire en clair d'un enregistrement ou d'une clé explicite.
     *
     * @private
     * @method #extractPlainKey
     * @param {string|string[]|null} keyPath - `keyPath` du magasin.
     * @param {any} value - Enregistrement cible.
     * @param {IDBValidKey} explicitKey - Clé explicite éventuelle.
     * @returns {any} Clé primaire extraite.
     *
     * @example <caption>Exemple 1 : Store avec keyPath</caption>
     * // this.#extractPlainKey('id', { id: 10, name: 'A' }, undefined) -> 10
     *
     * @example <caption>Exemple 2 : Store avec clé externe</caption>
     * // this.#extractPlainKey(null, { name: 'A' }, 'k1') -> 'k1'
     */
    #extractPlainKey(keyPath, value, explicitKey) {
        if (!keyPath) {
            return explicitKey;
        }
        if (NStr.isString(keyPath)) {
            const path = this.#toKeyPathSegments(keyPath);
            return (NJson.isNJson(value) && NJson.has(value, path))
                ? NJson.get(value, path)
                : explicitKey;
        }
        return explicitKey;
    }

    /**
     * Recherche les clés brutes correspondant aux clés en clair demandées dans un magasin.
     *
     * @private
     * @async
     * @method #findMatchingRawKeys
     * @param {string} storeName - Nom du magasin cible.
     * @param {Array<IDBValidKey>} targetKeys - Liste des clés en clair recherchées.
     * @returns {Promise<Map<string, Array<any>>|null>} Correspondances indexées par identifiant logique, ou `null`.
     *
     * @example <caption>Exemple 1 : Recherche d'une clé chiffrée</caption>
     * // const lookupMap = await this.#findMatchingRawKeys('ntable', ['admin_pass']);
     *
     * @example <caption>Exemple 2 : Recherche par lot</caption>
     * // const lookupMap = await this.#findMatchingRawKeys('ntable', ['k1', 'k2']);
     */
    async #findMatchingRawKeys(storeName, targetKeys) {
        const rawKeys = await this.#executeStoreRequest(storeName, 'readonly', (store) => store.getAllKeys(), null, null);
        if (!NArray.isArray(rawKeys)) {
            return null;
        }

        const resultMap = new Map();
        if (NArray.isEmpty(rawKeys) || !NArray.isArray(targetKeys) || NArray.isEmpty(targetKeys)) {
            return resultMap;
        }

        const byLogicalId = new Map();
        const rawSet = new Set(rawKeys);

        // Synchronise le cache mémoire avec les clés encore présentes dans le store
        const storeCache = this.#decryptedKeyCache.get(storeName);
        if (storeCache) {
            for (const cachedRawKey of storeCache.keys()) {
                if (!rawSet.has(cachedRawKey)) {
                    storeCache.delete(cachedRawKey);
                }
            }
        }

        for (const rawKey of rawKeys) {
            const plain = this.#isEncryptedKey(rawKey)
                ? await this.#decryptKey(rawKey, storeName)
                : rawKey;
            const logicalId = this.#toLogicalKeyId(plain);
            if (!byLogicalId.has(logicalId)) {
                byLogicalId.set(logicalId, []);
            }
            byLogicalId.get(logicalId).push(rawKey);
        }

        for (const target of targetKeys) {
            if (target === undefined || target === null) continue;
            const logicalId = this.#toLogicalKeyId(target);
            if (rawSet.has(target)) {
                resultMap.set(logicalId, [target]);
                continue;
            }
            const matches = byLogicalId.get(logicalId);
            if (matches && !NArray.isEmpty(matches)) {
                resultMap.set(logicalId, matches);
            }
        }

        return resultMap;
    }

    /**
     * Sérialise une clé typée et la chiffre localement.
     *
     * @private
     * @async
     * @method #encryptKeyValue
     * @param {IDBValidKey} plainKey - Clé en clair typée.
     * @returns {Promise<string|null>} Clé chiffrée préfixée ou `null`.
     *
     * @example <caption>Exemple 1 : Chiffrer une clé chaîne</caption>
     * // const enc = await this.#encryptKeyValue('session_1');
     *
     * @example <caption>Exemple 2 : Clé déjà chiffrée conservée</caption>
     * // const enc = await this.#encryptKeyValue('enck:abc'); -> 'enck:abc'
     */
    async #encryptKeyValue(plainKey) {
        if (this.#isEncryptedKey(plainKey)) {
            return plainKey;
        }
        const payload = plainKey instanceof Date
            ? NJson.stringify({ __nlib_date__: plainKey.getTime() }, { fallback: '' })
            : NJson.stringify(plainKey, { fallback: '' });
        const serialized = NStr.isEmpty(payload) ? String(plainKey) : payload;
        const encryptedData = await NCrypto.encryptLocal(serialized);
        if (!this.#isValidLocalCiphertext(serialized, encryptedData)) {
            return null;
        }
        return `${NIndexedDB.#KEY_PREFIX}${encryptedData}`;
    }

    /**
     * Déchiffre une clé chiffrée et restitue sa valeur d'origine.
     *
     * @private
     * @async
     * @method #decryptKey
     * @param {string} encryptedKey - Clé chiffrée.
     * @param {string|null} [storeName=null] - Nom du magasin associé.
     * @returns {Promise<any>} Clé en clair typée.
     *
     * @example <caption>Exemple 1 : Déchiffrer une clé</caption>
     * // const plain = await this.#decryptKey('enck:...');
     *
     * @example <caption>Exemple 2 : Clé en clair retournée directement</caption>
     * // const plain = await this.#decryptKey('user_1'); -> 'user_1'
     */
    async #decryptKey(encryptedKey, storeName = null) {
        if (!this.#isEncryptedKey(encryptedKey)) {
            return encryptedKey;
        }
        if (storeName) {
            const storeCache = this.#decryptedKeyCache.get(storeName);
            if (storeCache && storeCache.has(encryptedKey)) {
                return storeCache.get(encryptedKey);
            }
        }
        const rawBase64 = encryptedKey.slice(NIndexedDB.#KEY_PREFIX.length);
        const plain = await NCrypto.decryptLocal(rawBase64);
        if (NStr.isEmpty(plain) || plain === rawBase64) {
            return encryptedKey;
        }

        let restored = plain;
        const parsed = NJson.parse(plain, undefined);
        if (parsed !== undefined) {
            if (NJson.isNJson(parsed) && !NArray.isArray(parsed) && NJson.has(parsed, '__nlib_date__')) {
                restored = new Date(NJson.getNumber(parsed, '__nlib_date__', 0));
            } else {
                restored = parsed;
            }
        }

        if (storeName) {
            this.#cacheDecryptedKey(storeName, encryptedKey, restored);
        }
        return restored;
    }

    /**
     * Sérialise et chiffre localement une valeur.
     *
     * @private
     * @async
     * @method #encryptDataValue
     * @param {any} value - Valeur à protéger.
     * @returns {Promise<string|null>} Chaîne chiffrée préfixée ou `null`.
     *
     * @example <caption>Exemple 1 : Chiffrer un objet</caption>
     * // const cipher = await this.#encryptDataValue({ token: 'xyz' });
     *
     * @example <caption>Exemple 2 : Chiffrer une chaîne</caption>
     * // const cipher = await this.#encryptDataValue('secret');
     */
    async #encryptDataValue(value) {
        const jsonStr = NJson.stringify(value, { fallback: '' });
        if (NStr.isEmpty(jsonStr)) {
            return null;
        }
        const encryptedData = await NCrypto.encryptLocal(jsonStr);
        if (!this.#isValidLocalCiphertext(jsonStr, encryptedData)) {
            return null;
        }
        return `${NIndexedDB.#DATA_PREFIX}${encryptedData}`;
    }

    /**
     * Déchiffre une chaîne chiffrée et désérialise son contenu JSON.
     *
     * @private
     * @async
     * @method #decryptData
     * @param {string} encryptedString - Donnée chiffrée.
     * @returns {Promise<any>} Donnée déchiffrée ou `null`.
     *
     * @example <caption>Exemple 1 : Déchiffrer une chaîne chiffrée</caption>
     * // const data = await this.#decryptData('encd:...');
     *
     * @example <caption>Exemple 2 : Valeur non préfixée retournée telle quelle</caption>
     * // const data = await this.#decryptData({ a: 1 }); -> { a: 1 }
     */
    async #decryptData(encryptedString) {
        if (!NStr.isString(encryptedString) || !NStr.startsWith(encryptedString, NIndexedDB.#DATA_PREFIX)) {
            return encryptedString;
        }
        try {
            const rawBase64 = encryptedString.slice(NIndexedDB.#DATA_PREFIX.length);
            const jsonStr = await NCrypto.decryptLocal(rawBase64);
            if (NStr.isEmpty(jsonStr) || jsonStr === rawBase64) {
                NLog.warn('NIndexedDB : Échec du déchiffrement de la donnée (clé locale absente ou invalide).', {
                    code: 'WARN_IDB_DECRYPT_FAILED'
                });
                return null;
            }
            return NJson.parse(jsonStr, null);
        } catch (err) {
            NLog.warn('NIndexedDB : Échec du déchiffrement de la donnée.', {
                code: 'WARN_IDB_DECRYPT_FAILED',
                error: err
            });
            return null;
        }
    }

    /**
     * Prépare un enregistrement et sa clé pour l'écriture dans un Object Store.
     *
     * @private
     * @async
     * @method #prepareRecordForWrite
     * @param {string|string[]|null} keyPath - `keyPath` du magasin cible.
     * @param {any} value - Valeur à écrire.
     * @param {IDBValidKey} [explicitKey] - Clé explicite éventuelle.
     * @param {NIndexedDBOptions} [options={}] - Options de chiffrement.
     * @returns {Promise<{ value: any, key: any, error: string|null }>} Enregistrement préparé pour l'écriture.
     *
     * @example <caption>Exemple 1 : Store avec keyPath interne</caption>
     * // await this.#prepareRecordForWrite('id', { id: 'k1', val: 1 }, undefined, { encryptData: true });
     *
     * @example <caption>Exemple 2 : Store avec clé externe</caption>
     * // await this.#prepareRecordForWrite(null, { val: 1 }, 'k1', { encryptKey: true });
     */
    async #prepareRecordForWrite(keyPath, value, explicitKey, options = {}) {
        const shouldEncryptKey = NJson.getBoolean(options, 'encryptKey', this.#encryptKey);
        const shouldEncryptData = NJson.getBoolean(options, 'encryptData', this.#encryptData);
        const keyErrMsg = 'Chiffrement local des clés indisponible : NCrypto.encryptLocal() a échoué.';
        const dataErrMsg = 'Chiffrement local des données indisponible : NCrypto.encryptLocal() a échoué.';

        if (!keyPath) {
            let finalKey = explicitKey;
            if (shouldEncryptKey && explicitKey !== undefined && explicitKey !== null) {
                finalKey = await this.#encryptKeyValue(explicitKey);
                if (finalKey === null) {
                    return { value: null, key: undefined, error: keyErrMsg };
                }
            }

            let finalValue = value;
            if (shouldEncryptData) {
                const encryptedPayload = await this.#encryptDataValue(value);
                if (encryptedPayload === null) {
                    return { value: null, key: undefined, error: dataErrMsg };
                }
                finalValue = {
                    __nlib_encrypted__: true,
                    __payload__: encryptedPayload
                };
            }

            return { value: finalValue, key: finalKey, error: null };
        }

        if (NStr.isString(keyPath)) {
            const path = this.#toKeyPathSegments(keyPath);
            const rawPk = (NJson.isNJson(value) && NJson.has(value, path))
                ? NJson.get(value, path)
                : explicitKey;
            let finalPk = rawPk;

            if (shouldEncryptKey && rawPk !== undefined && rawPk !== null) {
                finalPk = await this.#encryptKeyValue(rawPk);
                if (finalPk === null) {
                    return { value: null, key: undefined, error: keyErrMsg };
                }
            }

            if (shouldEncryptData) {
                const encryptedPayload = await this.#encryptDataValue(value);
                if (encryptedPayload === null) {
                    return { value: null, key: undefined, error: dataErrMsg };
                }
                const record = {
                    __nlib_encrypted__: true,
                    __payload__: encryptedPayload
                };
                if (finalPk !== undefined) {
                    NJson.set(record, path, finalPk);
                }
                return { value: record, key: undefined, error: null };
            }

            if (NJson.isNJson(value) && !NArray.isArray(value)) {
                const currentPk = NJson.get(value, path, undefined);
                if (finalPk !== undefined && currentPk !== finalPk) {
                    const cloned = NJson.clone(value);
                    NJson.set(cloned, path, finalPk);
                    return { value: cloned, key: undefined, error: null };
                }
                return { value, key: undefined, error: null };
            }
        }

        return { value, key: explicitKey, error: null };
    }

    /**
     * Restaure un enregistrement lu depuis IndexedDB.
     *
     * @private
     * @async
     * @method #restoreRecordAfterRead
     * @param {string|string[]|null} keyPath - `keyPath` du magasin source.
     * @param {any} record - Enregistrement brut lu depuis IndexedDB.
     * @returns {Promise<any>} Donnée en clair restaurée.
     *
     * @example <caption>Exemple 1 : Enregistrement chiffré</caption>
     * // await this.#restoreRecordAfterRead('id', { id: 'enck:...', __nlib_encrypted__: true, __payload__: 'encd:...' });
     *
     * @example <caption>Exemple 2 : Enregistrement en clair</caption>
     * // await this.#restoreRecordAfterRead('id', { id: 1, name: 'Test' }); -> { id: 1, name: 'Test' }
     */
    async #restoreRecordAfterRead(keyPath, record) {
        if (record === null || record === undefined) {
            return record;
        }

        if (NJson.getBoolean(record, '__nlib_encrypted__', false) && NStr.isString(NJson.get(record, '__payload__', null))) {
            const decrypted = await this.#decryptData(record.__payload__);
            if (NJson.isNJson(decrypted) && !NArray.isArray(decrypted) && NStr.isString(keyPath)) {
                const path = this.#toKeyPathSegments(keyPath);
                const rawPk = NJson.get(record, path, undefined);
                if (this.#isEncryptedKey(rawPk)) {
                    const clearPk = await this.#decryptKey(rawPk);
                    NJson.set(decrypted, path, clearPk);
                }
            }
            return decrypted;
        }

        if (NJson.isNJson(record) && !NArray.isArray(record) && NStr.isString(keyPath)) {
            const path = this.#toKeyPathSegments(keyPath);
            const rawPk = NJson.get(record, path, undefined);
            if (this.#isEncryptedKey(rawPk)) {
                const clearPk = await this.#decryptKey(rawPk);
                const restored = NJson.clone(record);
                NJson.set(restored, path, clearPk);
                return restored;
            }
        }

        return record;
    }

    // =========================================================================
    // Méthodes Internes Privées IndexedDB
    // =========================================================================

    /**
     * Garantit l'ouverture et la disponibilité d'une connexion IndexedDB active.
     *
     * @private
     * @async
     * @method #ensureConnection
     * @returns {Promise<IDBDatabase|null>} Instance `IDBDatabase` ou `null`.
     *
     * @example <caption>Exemple 1 : Obtenir la connexion active</caption>
     * // const db = await this.#ensureConnection();
     *
     * @example <caption>Exemple 2 : Vérifier la disponibilité avant transaction</caption>
     * // if (await this.#ensureConnection()) { ... }
     */
    async #ensureConnection() {
        if (this.#db) {
            return this.#db;
        }

        if (this.#openingPromise) {
            return this.#openingPromise;
        }

        if (!NIndexedDB.isAvailable) {
            NLog.warn('NIndexedDB : IndexedDB n\'est pas supporté dans cet environnement.', {
                code: 'IDB_NOT_SUPPORTED',
                database: this.#name
            });
            return null;
        }

        const openToken = this.#connectionToken;

        this.#openingPromise = new Promise((resolve) => {
            let request;
            try {
                request = indexedDB.open(this.#name, this.#version);
            } catch (err) {
                this.#openingPromise = null;
                NLog.error(`NIndexedDB : Échec de l'appel à indexedDB.open() pour "${this.#name}"`, err);
                return resolve(null);
            }

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const transaction = event.target.transaction;
                this.#handleUpgrade(db, transaction, event.oldVersion, event.newVersion);
            };

            request.onsuccess = (event) => {
                const openedDb = event.target.result;

                if (openToken !== this.#connectionToken) {
                    try {
                        openedDb.close();
                    } catch {
                        // Ignore
                    }
                    return resolve(null);
                }

                this.#db = openedDb;
                this.#keyPathCache.clear();
                this.#decryptedKeyCache.clear();
                this.#openingPromise = null;

                this.#db.onclose = () => {
                    this.#db = null;
                    this.#keyPathCache.clear();
                    this.#decryptedKeyCache.clear();
                };

                this.#db.onversionchange = () => {
                    if (this.#db) {
                        try {
                            this.#db.close();
                        } catch {
                            // Ignore
                        }
                        this.#db = null;
                        this.#keyPathCache.clear();
                        this.#decryptedKeyCache.clear();
                    }
                };

                resolve(this.#db);
            };

            request.onerror = () => {
                this.#openingPromise = null;
                const error = request.error || new Error('Erreur inconnue lors de l\'ouverture IndexedDB.');
                NLog.error(`NIndexedDB : Erreur d'ouverture de la base "${this.#name}"`, error);
                resolve(null);
            };

            request.onblocked = () => {
                this.#connectionToken++;
                this.#openingPromise = null;
                NLog.warn(`NIndexedDB : Ouverture de la base "${this.#name}" bloquée.`);
                resolve(null);
            };
        });

        return this.#openingPromise;
    }

    /**
     * Applique la création et la mise à jour des Object Stores et de leurs index.
     *
     * @private
     * @method #handleUpgrade
     * @param {IDBDatabase} db - Instance de la base en cours de montée de version.
     * @param {IDBTransaction} transaction - Transaction de montée de version active.
     * @param {number} _oldVersion - Ancienne version de la base.
     * @param {number} _newVersion - Nouvelle version de la base.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Création des stores par défaut</caption>
     * // this.#handleUpgrade(db, tx, 0, 1);
     *
     * @example <caption>Exemple 2 : Migration d'index vers version 2</caption>
     * // this.#handleUpgrade(db, tx, 1, 2);
     */
    #handleUpgrade(db, transaction, _oldVersion, _newVersion) {
        if (!NArray.isArray(this.#stores) || NArray.isEmpty(this.#stores)) {
            if (!db.objectStoreNames.contains('ntable')) {
                const defaultStore = db.createObjectStore('ntable', { keyPath: 'id', autoIncrement: false });
                defaultStore.createIndex('data', 'data', { unique: false });
            }
            if (!db.objectStoreNames.contains('default')) {
                db.createObjectStore('default', { keyPath: 'id', autoIncrement: true });
            }
            return;
        }

        for (const storeConfig of this.#stores) {
            const storeName = NJson.getString(storeConfig, 'name', '');
            if (NStr.isEmpty(storeName)) continue;

            let store = null;

            if (!db.objectStoreNames.contains(storeName)) {
                const storeOptions = {};
                if (NJson.has(storeConfig, 'keyPath')) {
                    storeOptions.keyPath = NJson.get(storeConfig, 'keyPath');
                }
                if (NJson.has(storeConfig, 'autoIncrement')) {
                    storeOptions.autoIncrement = NJson.getBoolean(storeConfig, 'autoIncrement', false);
                }
                store = db.createObjectStore(storeName, storeOptions);
            } else {
                try {
                    store = transaction.objectStore(storeName);
                } catch {
                    store = null;
                }
            }

            const indexes = NJson.getArray(storeConfig, 'indexes', []);
            if (store && !NArray.isEmpty(indexes)) {
                for (const idx of indexes) {
                    const idxName = NJson.getString(idx, 'name', '');
                    const idxKeyPath = NJson.get(idx, 'keyPath', null);
                    if (NStr.isEmpty(idxName) || !idxKeyPath) continue;

                    const indexOptions = {
                        unique: NJson.getBoolean(idx, 'unique', false),
                        multiEntry: NJson.getBoolean(idx, 'multiEntry', false)
                    };

                    if (store.indexNames.contains(idxName)) {
                        const existingIndex = store.index(idxName);
                        const keyPathChanged = !NJson.equals(existingIndex.keyPath, idxKeyPath);
                        const uniqueChanged = Boolean(existingIndex.unique) !== indexOptions.unique;
                        const multiEntryChanged = Boolean(existingIndex.multiEntry) !== indexOptions.multiEntry;

                        if (keyPathChanged || uniqueChanged || multiEntryChanged) {
                            store.deleteIndex(idxName);
                            store.createIndex(idxName, idxKeyPath, indexOptions);
                        }
                    } else {
                        store.createIndex(idxName, idxKeyPath, indexOptions);
                    }
                }
            }
        }
    }

    /**
     * Exécute une opération sur un Object Store dans une transaction isolée.
     *
     * @private
     * @async
     * @method #executeStoreRequest
     * @param {string} storeName - Nom du magasin cible.
     * @param {'readonly'|'readwrite'} mode - Mode de transaction.
     * @param {Function} callback - Callback recevant l'objet `IDBObjectStore`.
     * @param {Function|null} [transformResult=null] - Transformateur de résultat optionnel.
     * @param {any} [fallback=null] - Valeur de repli retournée en cas d'échec.
     * @returns {Promise<any>} Résultat direct de l'opération ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lecture dans un store</caption>
     * // await this.#executeStoreRequest('ntable', 'readonly', (store) => store.get('k1'));
     *
     * @example <caption>Exemple 2 : Écriture dans un store</caption>
     * // await this.#executeStoreRequest('ntable', 'readwrite', (store) => store.clear(), () => true, false);
     */
    async #executeStoreRequest(storeName, mode, callback, transformResult = null, fallback = null) {
        if (NStr.isEmpty(storeName)) {
            return fallback;
        }

        try {
            const db = await this.#ensureConnection();
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return fallback;
            }

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(storeName, mode);
                } catch (txErr) {
                    NLog.error(`NIndexedDB : Échec de création de transaction sur "${storeName}".`, txErr);
                    return resolve(fallback);
                }

                let reqResult = undefined;
                let storeKeyPath = null;
                let hasFinished = false;
                let transformStarted = false;

                const finish = (result) => {
                    if (!hasFinished) {
                        hasFinished = true;
                        resolve(result);
                    }
                };

                const finishWithTransform = async (rawRes, kp) => {
                    if (hasFinished || transformStarted) return;
                    transformStarted = true;
                    try {
                        const finalData = typeof transformResult === 'function'
                            ? await transformResult(rawRes, kp)
                            : (rawRes !== undefined ? rawRes : fallback);
                        finish(finalData);
                    } catch (err) {
                        NLog.error(`NIndexedDB : Erreur lors de la transformation du résultat sur "${storeName}".`, err);
                        finish(fallback);
                    }
                };

                tx.oncomplete = () => {
                    finishWithTransform(reqResult, storeKeyPath);
                };

                tx.onerror = () => {
                    NLog.error(`NIndexedDB : Erreur de transaction sur "${storeName}".`, tx.error);
                    finish(fallback);
                };

                tx.onabort = () => {
                    NLog.warn(`NIndexedDB : Transaction annulée sur "${storeName}".`, tx.error);
                    finish(fallback);
                };

                try {
                    const store = tx.objectStore(storeName);
                    storeKeyPath = store.keyPath || null;
                    this.#keyPathCache.set(storeName, storeKeyPath);
                    const req = callback(store, tx);

                    if (req && typeof req === 'object' && 'onsuccess' in req) {
                        req.onsuccess = () => {
                            reqResult = req.result;
                            if (mode === 'readonly') {
                                finishWithTransform(reqResult, storeKeyPath);
                            }
                        };

                        req.onerror = () => {
                            // Remonte sur tx.onerror
                        };
                    } else {
                        reqResult = req;
                        if (mode === 'readonly') {
                            finishWithTransform(reqResult, storeKeyPath);
                        }
                    }
                } catch (callbackErr) {
                    try {
                        tx.abort();
                    } catch {
                        // Ignore
                    }
                    NLog.error(`NIndexedDB : Erreur d'exécution sur "${storeName}".`, callbackErr);
                    finish(fallback);
                }
            });
        } catch (connErr) {
            NLog.error(`NIndexedDB : Erreur de connexion sur "${storeName}".`, connErr);
            return fallback;
        }
    }

    /**
     * Exécute une opération sur un index d'un Object Store en mode lecture seule.
     *
     * @private
     * @async
     * @method #executeIndexRequest
     * @param {string} storeName - Nom du magasin cible.
     * @param {string} indexName - Nom de l'index cible.
     * @param {Function} callback - Callback recevant l'objet `IDBIndex`.
     * @param {Function|null} [transformResult=null] - Transformateur de résultat optionnel.
     * @param {any} [fallback=null] - Valeur de repli retournée en cas d'échec.
     * @returns {Promise<any>} Résultat direct de la requête ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lecture par index</caption>
     * // await this.#executeIndexRequest('products', 'by_category', (idx) => idx.getAll('boissons'), null, []);
     *
     * @example <caption>Exemple 2 : Comptage par index</caption>
     * // await this.#executeIndexRequest('products', 'by_category', (idx) => idx.count('boissons'), null, 0);
     */
    async #executeIndexRequest(storeName, indexName, callback, transformResult = null, fallback = null) {
        if (NStr.isEmpty(storeName) || NStr.isEmpty(indexName)) {
            return fallback;
        }

        try {
            const db = await this.#ensureConnection();
            if (!db || !db.objectStoreNames.contains(storeName)) {
                return fallback;
            }

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(storeName, 'readonly');
                } catch (txErr) {
                    NLog.error(`NIndexedDB : Échec de création de transaction d'index sur "${storeName}".`, txErr);
                    return resolve(fallback);
                }

                let hasFinished = false;

                const finish = (result) => {
                    if (!hasFinished) {
                        hasFinished = true;
                        resolve(result);
                    }
                };

                tx.onerror = () => {
                    NLog.error(`NIndexedDB : Erreur de transaction d'index "${indexName}".`, tx.error);
                    finish(fallback);
                };

                tx.onabort = () => {
                    NLog.warn(`NIndexedDB : Transaction d'index "${indexName}" annulée.`, tx.error);
                    finish(fallback);
                };

                try {
                    const store = tx.objectStore(storeName);
                    const storeKeyPath = store.keyPath || null;
                    this.#keyPathCache.set(storeName, storeKeyPath);

                    if (!store.indexNames.contains(indexName)) {
                        return finish(fallback);
                    }

                    const index = store.index(indexName);
                    const req = callback(index);

                    req.onsuccess = async () => {
                        try {
                            let res = req.result !== undefined ? req.result : fallback;
                            if (typeof transformResult === 'function') {
                                res = await transformResult(res, storeKeyPath);
                            }
                            finish(res);
                        } catch (err) {
                            NLog.error(`NIndexedDB : Erreur de transformation sur l'index "${indexName}".`, err);
                            finish(fallback);
                        }
                    };

                    req.onerror = () => {
                        NLog.error(`NIndexedDB : Erreur de requête sur l'index "${indexName}".`, req.error);
                        finish(fallback);
                    };
                } catch (err) {
                    NLog.error(`NIndexedDB : Erreur d'accès à l'index "${indexName}".`, err);
                    finish(fallback);
                }
            });
        } catch (connErr) {
            NLog.error(`NIndexedDB : Erreur de connexion sur l'index "${indexName}".`, connErr);
            return fallback;
        }
    }

    /**
     * Crée et initialise une nouvelle instance de `NIndexedDB`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options de configuration de la base.
     * @returns {NIndexedDB} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const db = NIndexedDB.create({ name: 'app_db' });
     *
     * @example <caption>Exemple 2 : Création avec chiffrement</caption>
     * const secureDb = NIndexedDB.create({ name: 'secure_db', encryptData: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NIndexedDB;
