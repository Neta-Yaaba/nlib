/**
 * @file NIDB.js
 * @module @nlib/js-backend/database/NIDB
 * @description Gestionnaire statique IndexedDB dédié au magasin unique `ntable(id, data)` avec chiffrement local optionnel.
 * @see NCrypto
 * @see NConfig
 * @see NJson
 */

import { NConfig } from '../config/NConfig.js';
import NJson from '../utils/NJson.js';
import NStr from '../utils/NStr.js';
import { NCrypto } from '../utils/NCrypto.js';
import { NLog } from '../log/NLog.js';

/**
 * Structure standard de retour des opérations `NIDB` (`{ ok, data, error, code }`).
 *
 * @typedef {Object} NIDBResponse
 * @property {boolean} ok - Indique si l'opération a réussi.
 * @property {any} [data=null] - Données retournées par l'opération.
 * @property {string|null} [error=null] - Message d'erreur explicite en cas d'échec.
 * @property {string|null} [code=null] - Code d'erreur machine standardisé.
 */

/**
 * Options de chiffrement pour les opérations `NIDB`.
 *
 * @typedef {Object} NIDBOptions
 * @property {boolean} [encryptKey=false] - Indique si la clé `id` doit être chiffrée.
 * @property {boolean} [encryptData=false] - Indique si la valeur `data` doit être chiffrée.
 */

/**
 * @class NIDB
 * @classdesc Gestionnaire statique IndexedDB s'appuyant uniquement sur le magasin `ntable` (`id`, `data`) avec chiffrement local optionnel.
 *
 * @example <caption>Exemple 1 : Enregistrer et lire un objet dans ntable</caption>
 * await NIDB.put('user_1', { name: 'Alice', role: 'admin' });
 * const res = await NIDB.get('user_1');
 * console.log(res.data); // { name: 'Alice', role: 'admin' }
 *
 * @example <caption>Exemple 2 : Chiffrement ponctuel sur une opération</caption>
 * await NIDB.put('usr_42', { jwt: 'xyz987', role: 'admin' }, { encryptKey: true, encryptData: true });
 * const item = await NIDB.get('usr_42', { encryptKey: true });
 * console.log(item.data.jwt); // 'xyz987'
 */
export class NIDB {

    // =========================================================================
    // Constantes & Propriétés statiques privées
    // =========================================================================

    /**
     * Nom unique du magasin IndexedDB géré par `NIDB`.
     * @type {string}
     * @private
     */
    static #STORE_NAME = 'ntable';

    /**
     * Instance native `IDBDatabase` actuellement ouverte.
     * @type {IDBDatabase|null}
     * @private
     */
    static #db = null;

    /**
     * Promesse de connexion en cours pour dédupliquer les ouvertures concurrentes.
     * @type {Promise<IDBDatabase|null>|null}
     * @private
     */
    static #openingPromise = null;

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Retourne le nom résolu de la base de données depuis `NConfig` (`['idb', 'name']`).
     *
     * @static
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Consulter le nom de la base</caption>
     * console.log(NIDB.name);
     *
     * @example <caption>Exemple 2 : Nom défini via NConfig</caption>
     * NConfig.configure({ idb: { name: 'app_db', version: 1 } });
     * console.log(NIDB.name); // 'app_db'
     */
    static get name() {
        return NIDB.#resolveName();
    }

    /**
     * Retourne la version du schéma de la base depuis `NConfig` (`['idb', 'version']`, `1` par défaut).
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Consulter la version</caption>
     * console.log(NIDB.version); // 1
     *
     * @example <caption>Exemple 2 : Version définie via NConfig</caption>
     * NConfig.configure({ idb: { name: 'app_db', version: 2 } });
     * console.log(NIDB.version); // 2
     */
    static get version() {
        const ver = NConfig.getInt(['idb', 'version'], 1);
        return ver >= 1 ? ver : 1;
    }

    /**
     * Indique si l'API `indexedDB` est disponible dans l'environnement courant.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support IndexedDB</caption>
     * console.log(NIDB.isAvailable);
     *
     * @example <caption>Exemple 2 : Condition avant ouverture</caption>
     * if (NIDB.isAvailable) { await NIDB.open(); }
     */
    static get isAvailable() {
        return typeof indexedDB !== 'undefined';
    }

    /**
     * Indique si une connexion native `IDBDatabase` est actuellement ouverte.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état de connexion</caption>
     * console.log(NIDB.isOpen);
     *
     * @example <caption>Exemple 2 : Fermer si ouvert</caption>
     * if (NIDB.isOpen) { NIDB.close(); }
     */
    static get isOpen() {
        return NIDB.#db !== null;
    }

    // =========================================================================
    // Cycle de Vie de la Base (open, close, deleteDatabase, destroy)
    // =========================================================================

    /**
     * Ouvre la connexion à la base IndexedDB avec le magasin `ntable(id, data)`.
     *
     * @static
     * @async
     * @method open
     * @returns {Promise<NIDBResponse>} Réponse contenant l'instance `IDBDatabase` dans `data`.
     *
     * @example <caption>Exemple 1 : Ouverture manuelle anticipée</caption>
     * const res = await NIDB.open();
     * if (res.ok) console.log('Base prête !');
     *
     * @example <caption>Exemple 2 : Vérifier l'échec si indisponible</caption>
     * const res = await NIDB.open();
     * if (!res.ok) console.warn(res.error);
     */
    static async open() {
        try {
            const dbInstance = await NIDB.#ensureConnection();
            if (!dbInstance) {
                return NIDB.#fail('IndexedDB n\'est pas supporté ou accessible dans cet environnement.', 'IDB_OPEN_ERROR');
            }
            return NIDB.#success(dbInstance);
        } catch (err) {
            return NIDB.#fail(err, 'IDB_OPEN_ERROR');
        }
    }

    /**
     * Ferme proprement la connexion à la base IndexedDB si elle est ouverte.
     *
     * @static
     * @method close
     * @returns {NIDBResponse} Résultat de la fermeture.
     *
     * @example <caption>Exemple 1 : Fermer la connexion active</caption>
     * NIDB.close();
     *
     * @example <caption>Exemple 2 : Vérifier le retour</caption>
     * const res = NIDB.close();
     * console.log(res.ok); // true
     */
    static close() {
        if (NIDB.#db) {
            try {
                NIDB.#db.close();
            } catch (err) {
                return NIDB.#fail(err, 'IDB_CLOSE_ERROR');
            } finally {
                NIDB.#db = null;
                NIDB.#openingPromise = null;
            }
        }
        return NIDB.#success(true);
    }

    /**
     * Supprime définitivement la base de données IndexedDB du navigateur.
     *
     * @static
     * @async
     * @method deleteDatabase
     * @returns {Promise<NIDBResponse>} Résultat de la suppression.
     *
     * @example <caption>Exemple 1 : Supprimer la base locale</caption>
     * const res = await NIDB.deleteDatabase();
     *
     * @example <caption>Exemple 2 : Réinitialiser lors d'un test</caption>
     * NIDB.close();
     * await NIDB.deleteDatabase();
     */
    static async deleteDatabase() {
        NIDB.close();

        if (typeof indexedDB === 'undefined') {
            return NIDB.#fail('IndexedDB n\'est pas supporté dans cet environnement.', 'IDB_UNSUPPORTED');
        }

        const dbName = NIDB.#resolveName();
        return new Promise((resolve) => {
            let req;
            try {
                req = indexedDB.deleteDatabase(dbName);
            } catch (err) {
                return resolve(NIDB.#fail(err, 'IDB_DELETE_DB_ERROR'));
            }

            req.onsuccess = () => resolve(NIDB.#success(true));
            req.onerror = () => resolve(NIDB.#fail(req.error || 'Erreur lors de la suppression de la base.', 'IDB_DELETE_DB_ERROR'));
            req.onblocked = () => resolve(NIDB.#fail('Suppression bloquée : d\'autres connexions ou onglets sont encore actifs.', 'IDB_BLOCKED'));
        });
    }

    /**
     * Ferme la connexion active de `NIDB`.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Fermer NIDB</caption>
     * NIDB.destroy();
     * console.log(NIDB.isOpen); // false
     *
     * @example <caption>Exemple 2 : Nettoyer entre deux tests</caption>
     * NIDB.destroy();
     */
    static destroy() {
        NIDB.close();
    }

    // =========================================================================
    // Opérations CRUD sur `ntable(id, data)`
    // =========================================================================

    /**
     * Ajoute un nouvel enregistrement `{ id, data }` dans `ntable`.
     * Échoue si la clé `id` existe déjà.
     *
     * @static
     * @async
     * @method add
     * @param {IDBValidKey} id - Identifiant unique de l'enregistrement.
     * @param {any} data - Donnée ou objet associé à l'identifiant.
     * @param {NIDBOptions} [options={}] - Options de chiffrement ponctuelles.
     * @returns {Promise<NIDBResponse>} Retourne l'identifiant `id` dans `res.data`.
     *
     * @example <caption>Exemple 1 : Ajouter un objet</caption>
     * const res = await NIDB.add('prod_1', { name: 'Pain', price: 150 });
     * console.log(res.data); // 'prod_1'
     *
     * @example <caption>Exemple 2 : Ajouter avec chiffrement des données</caption>
     * await NIDB.add('secret_1', { token: 'abc' }, { encryptData: true });
     */
    static async add(id, data, options = {}) {
        if (id === undefined || id === null) {
            return NIDB.#fail('La clé id ne peut être nulle ou indéfinie.', 'IDB_INVALID_KEY');
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);

        if (shouldEncryptKey && !NIDB.#isEncryptedKey(id)) {
            const lookup = await NIDB.#findMatchingRawKeys([id]);
            if (lookup.ok && (lookup.map.get(id)?.length || 0) > 0) {
                return NIDB.#fail('Un enregistrement avec cette clé existe déjà.', 'ConstraintError');
            }
        }

        const prepared = await NIDB.#prepareRecordForWrite(id, data, opts);

        return NIDB.#executeStoreRequest('readwrite', (store) => store.add(prepared), async (result) => {
            return NIDB.#isEncryptedKey(result) ? await NIDB.#decryptKey(result) : result;
        });
    }

    /**
     * Insère ou met à jour un enregistrement `{ id, data }` dans `ntable`.
     *
     * @static
     * @async
     * @method put
     * @param {IDBValidKey} id - Identifiant unique de l'enregistrement.
     * @param {any} data - Donnée ou objet associé à l'identifiant.
     * @param {NIDBOptions} [options={}] - Options de chiffrement ponctuelles.
     * @returns {Promise<NIDBResponse>} Retourne l'identifiant `id` dans `res.data`.
     *
     * @example <caption>Exemple 1 : Enregistrer ou mettre à jour un objet</caption>
     * const res = await NIDB.put('cfg_theme', { mode: 'dark', accent: 'blue' });
     * console.log(res.data); // 'cfg_theme'
     *
     * @example <caption>Exemple 2 : Enregistrer avec clé et donnée chiffrées</caption>
     * await NIDB.put('admin_pass', { pass: 'secret123' }, { encryptKey: true, encryptData: true });
     */
    static async put(id, data, options = {}) {
        if (id === undefined || id === null) {
            return NIDB.#fail('La clé id ne peut être nulle ou indéfinie.', 'IDB_INVALID_KEY');
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);
        let existingKeys = [];

        if (shouldEncryptKey && !NIDB.#isEncryptedKey(id)) {
            const lookup = await NIDB.#findMatchingRawKeys([id]);
            if (!lookup.ok) return lookup.res;
            existingKeys = lookup.map.get(id) || [];
        }

        const prepared = await NIDB.#prepareRecordForWrite(id, data, opts);

        return NIDB.#executeStoreRequest('readwrite', (store) => {
            for (const oldKey of existingKeys) {
                store.delete(oldKey);
            }
            return store.put(prepared);
        }, async (result) => {
            return NIDB.#isEncryptedKey(result) ? await NIDB.#decryptKey(result) : result;
        });
    }

    /**
     * Récupère la donnée `data` associée à `id` dans `ntable`.
     *
     * @static
     * @async
     * @method get
     * @param {IDBValidKey} id - Identifiant recherché.
     * @param {NIDBOptions} [options={}] - Options ponctuelles.
     * @returns {Promise<NIDBResponse>} Contient la donnée `data` dans `res.data` (ou `null` si absente).
     *
     * @example <caption>Exemple 1 : Lire un objet par son identifiant</caption>
     * const res = await NIDB.get('user_42');
     * if (res.ok && res.data) console.log(res.data.name);
     *
     * @example <caption>Exemple 2 : Lire une entrée avec clé chiffrée</caption>
     * const res = await NIDB.get('admin_pass', { encryptKey: true });
     * console.log(res.data?.pass);
     */
    static async get(id, options = {}) {
        if (id === undefined || id === null) {
            return NIDB.#fail('La clé de recherche ne peut être nulle ou indéfinie.', 'IDB_INVALID_KEY');
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);
        let lookupKey = id;

        if (shouldEncryptKey && !NIDB.#isEncryptedKey(id)) {
            const lookup = await NIDB.#findMatchingRawKeys([id]);
            if (!lookup.ok) return lookup.res;
            const matches = lookup.map.get(id) || [];
            if (matches.length === 0) {
                return NIDB.#success(null);
            }
            lookupKey = matches[0];
        }

        return NIDB.#executeStoreRequest('readonly', (store) => store.get(lookupKey), async (record) => {
            if (!record) return null;
            const restored = await NIDB.#restoreRecordAfterRead(record);
            return restored ? restored.data : null;
        });
    }

    /**
     * Récupère tous les enregistrements `{ id, data }` de `ntable`.
     *
     * @static
     * @async
     * @method getAll
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage optionnelle.
     * @param {number} [count] - Nombre maximal d'éléments.
     * @returns {Promise<NIDBResponse>} Tableau d'enregistrements `{ id, data }` dans `res.data`.
     *
     * @example <caption>Exemple 1 : Lister tous les enregistrements</caption>
     * const res = await NIDB.getAll();
     * console.log(res.data.length);
     *
     * @example <caption>Exemple 2 : Limiter à 10 enregistrements</caption>
     * const res = await NIDB.getAll(null, 10);
     */
    static async getAll(query, count) {
        return NIDB.#executeStoreRequest('readonly', (store) => {
            return query !== undefined || count !== undefined
                ? store.getAll(query, count)
                : store.getAll();
        }, async (result) => {
            if (!Array.isArray(result)) return result;
            const restored = [];
            for (const item of result) {
                restored.push(await NIDB.#restoreRecordAfterRead(item));
            }
            return restored;
        });
    }

    /**
     * Récupère toutes les clés `id` présentes dans `ntable`.
     *
     * @static
     * @async
     * @method getAllKeys
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage optionnelle.
     * @param {number} [count] - Nombre maximal de clés.
     * @returns {Promise<NIDBResponse>} Tableau des clés dans `res.data`.
     *
     * @example <caption>Exemple 1 : Lister toutes les clés</caption>
     * const res = await NIDB.getAllKeys();
     * console.log(res.data);
     *
     * @example <caption>Exemple 2 : Limiter le nombre de clés</caption>
     * const res = await NIDB.getAllKeys(null, 20);
     */
    static async getAllKeys(query, count) {
        return NIDB.#executeStoreRequest('readonly', (store) => {
            return query !== undefined || count !== undefined
                ? store.getAllKeys(query, count)
                : store.getAllKeys();
        }, async (result) => {
            if (!Array.isArray(result)) return result;
            const clearKeys = [];
            for (const k of result) {
                clearKeys.push(NIDB.#isEncryptedKey(k) ? await NIDB.#decryptKey(k) : k);
            }
            return clearKeys;
        });
    }

    /**
     * Supprime un enregistrement par sa clé `id` dans `ntable`.
     *
     * @static
     * @async
     * @method delete
     * @param {IDBValidKey|IDBKeyRange} id - Clé à supprimer.
     * @param {NIDBOptions} [options={}] - Options de chiffrement de la clé.
     * @returns {Promise<NIDBResponse>} Résultat de la suppression.
     *
     * @example <caption>Exemple 1 : Supprimer une entrée</caption>
     * const res = await NIDB.delete('user_42');
     *
     * @example <caption>Exemple 2 : Supprimer une clé chiffrée</caption>
     * await NIDB.delete('admin_pass', { encryptKey: true });
     */
    static async delete(id, options = {}) {
        if (id === undefined || id === null) {
            return NIDB.#fail('La clé à supprimer ne peut être nulle ou indéfinie.', 'IDB_INVALID_KEY');
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);

        if (shouldEncryptKey && !NIDB.#isEncryptedKey(id)) {
            const lookup = await NIDB.#findMatchingRawKeys([id]);
            if (!lookup.ok) return lookup.res;
            const matches = lookup.map.get(id) || [];
            if (matches.length === 0) {
                return NIDB.#success(undefined);
            }
            return NIDB.#executeStoreRequest('readwrite', (store) => {
                let lastReq = null;
                for (const m of matches) {
                    lastReq = store.delete(m);
                }
                return lastReq;
            });
        }

        return NIDB.#executeStoreRequest('readwrite', (store) => store.delete(id));
    }

    /**
     * Vide intégralement la table `ntable`.
     *
     * @static
     * @async
     * @method clear
     * @returns {Promise<NIDBResponse>} Résultat de l'opération.
     *
     * @example <caption>Exemple 1 : Vider la table ntable</caption>
     * await NIDB.clear();
     *
     * @example <caption>Exemple 2 : Vérifier le statut</caption>
     * const res = await NIDB.clear();
     * console.log(res.ok);
     */
    static async clear() {
        return NIDB.#executeStoreRequest('readwrite', (store) => store.clear());
    }

    /**
     * Compte le nombre d'enregistrements présents dans `ntable`.
     *
     * @static
     * @async
     * @method count
     * @param {IDBKeyRange|IDBValidKey} [query] - Plage ou clé de filtrage optionnelle.
     * @returns {Promise<NIDBResponse>} Nombre d'enregistrements dans `res.data`.
     *
     * @example <caption>Exemple 1 : Compter toutes les entrées</caption>
     * const res = await NIDB.count();
     * console.log(res.data);
     *
     * @example <caption>Exemple 2 : Compter sur une plage de clés</caption>
     * const res = await NIDB.count(IDBKeyRange.lowerBound('a'));
     */
    static async count(query) {
        return NIDB.#executeStoreRequest('readonly', (store) => {
            return query !== undefined ? store.count(query) : store.count();
        });
    }

    // =========================================================================
    // Opérations par Lots & Curseur
    // =========================================================================

    /**
     * Insère ou met à jour plusieurs enregistrements `{ id, data }` en une seule transaction.
     *
     * @static
     * @async
     * @method putMany
     * @param {Array<{ id: IDBValidKey, data: any }>} items - Liste des entrées à enregistrer.
     * @param {NIDBOptions} [options={}] - Options de chiffrement pour le lot.
     * @returns {Promise<NIDBResponse>} Nombre d'éléments enregistrés dans `res.data`.
     *
     * @example <caption>Exemple 1 : Enregistrement par lot</caption>
     * const res = await NIDB.putMany([
     *     { id: 'k1', data: { val: 1 } },
     *     { id: 'k2', data: { val: 2 } }
     * ]);
     *
     * @example <caption>Exemple 2 : Lot chiffré</caption>
     * await NIDB.putMany([{ id: 's1', data: 'secret' }], { encryptData: true });
     */
    static async putMany(items, options = {}) {
        if (!Array.isArray(items)) {
            return NIDB.#fail('Le paramètre items doit être un tableau.', 'IDB_INVALID_ITEMS');
        }
        if (items.length === 0) {
            return NIDB.#success(0);
        }

        const opts = NJson.isPlainObject(options) ? options : {};

        try {
            const db = await NIDB.#ensureConnection();
            if (!db) {
                return NIDB.#fail('IndexedDB n\'est pas supporté ou accessible dans cet environnement.', 'IDB_NOT_SUPPORTED');
            }

            const preparedItems = [];
            for (const item of items) {
                if (!NJson.isPlainObject(item) || item.id === undefined || item.id === null) {
                    return NIDB.#fail('Chaque élément doit contenir une propriété id valide.', 'IDB_INVALID_KEY');
                }
                preparedItems.push(await NIDB.#prepareRecordForWrite(item.id, item.data, opts));
            }

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(NIDB.#STORE_NAME, 'readwrite');
                } catch (txErr) {
                    return resolve(NIDB.#fail(txErr, 'IDB_TRANSACTION_CREATE_ERROR'));
                }

                let count = 0;
                let hasAborted = false;

                tx.oncomplete = () => resolve(NIDB.#success(count));
                tx.onerror = () => resolve(NIDB.#fail(tx.error || 'Erreur lors de l\'enregistrement par lot.', 'IDB_BATCH_ERROR'));
                tx.onabort = () => resolve(NIDB.#fail(tx.error || 'Transaction batch annulée.', 'IDB_BATCH_ABORTED'));

                try {
                    const store = tx.objectStore(NIDB.#STORE_NAME);
                    for (const prepared of preparedItems) {
                        if (hasAborted) break;
                        const req = store.put(prepared);
                        req.onsuccess = () => { count++; };
                        req.onerror = () => { hasAborted = true; };
                    }
                } catch (putErr) {
                    try { tx.abort(); } catch { /* Ignore */ }
                    resolve(NIDB.#fail(putErr, 'IDB_BATCH_ERROR'));
                }
            });
        } catch (err) {
            return NIDB.#fail(err, 'IDB_BATCH_ERROR');
        }
    }

    /**
     * Supprime plusieurs clés dans `ntable` en une seule transaction.
     *
     * @static
     * @async
     * @method deleteMany
     * @param {Array<IDBValidKey>} keys - Liste des clés à supprimer.
     * @param {NIDBOptions} [options={}] - Options de chiffrement de clé.
     * @returns {Promise<NIDBResponse>} Nombre d'éléments supprimés dans `res.data`.
     *
     * @example <caption>Exemple 1 : Supprimer plusieurs clés</caption>
     * const res = await NIDB.deleteMany(['k1', 'k2']);
     *
     * @example <caption>Exemple 2 : Supprimer des clés chiffrées</caption>
     * await NIDB.deleteMany(['s1', 's2'], { encryptKey: true });
     */
    static async deleteMany(keys, options = {}) {
        if (!Array.isArray(keys)) {
            return NIDB.#fail('Le paramètre keys doit être un tableau.', 'IDB_INVALID_KEYS');
        }
        if (keys.length === 0) {
            return NIDB.#success(0);
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);

        try {
            const db = await NIDB.#ensureConnection();
            if (!db) {
                return NIDB.#fail('IndexedDB n\'est pas supporté ou accessible dans cet environnement.', 'IDB_NOT_SUPPORTED');
            }

            let targetKeys = [];
            if (shouldEncryptKey) {
                const lookup = await NIDB.#findMatchingRawKeys(keys);
                if (!lookup.ok) return lookup.res;
                for (const key of keys) {
                    if (NIDB.#isEncryptedKey(key)) {
                        targetKeys.push(key);
                    } else {
                        const matched = lookup.map.get(key) || [];
                        targetKeys.push(...matched);
                    }
                }
            } else {
                targetKeys = [...keys];
            }

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(NIDB.#STORE_NAME, 'readwrite');
                } catch (txErr) {
                    return resolve(NIDB.#fail(txErr, 'IDB_TRANSACTION_CREATE_ERROR'));
                }

                let count = 0;
                tx.oncomplete = () => resolve(NIDB.#success(count));
                tx.onerror = () => resolve(NIDB.#fail(tx.error || 'Erreur lors de la suppression par lot.', 'IDB_DELETE_BATCH_ERROR'));
                tx.onabort = () => resolve(NIDB.#fail(tx.error || 'Transaction deleteMany annulée.', 'IDB_DELETE_BATCH_ABORTED'));

                try {
                    const store = tx.objectStore(NIDB.#STORE_NAME);
                    for (const targetKey of targetKeys) {
                        const req = store.delete(targetKey);
                        req.onsuccess = () => { count++; };
                    }
                } catch (delErr) {
                    try { tx.abort(); } catch { /* Ignore */ }
                    resolve(NIDB.#fail(delErr, 'IDB_DELETE_BATCH_ERROR'));
                }
            });
        } catch (err) {
            return NIDB.#fail(err, 'IDB_DELETE_BATCH_ERROR');
        }
    }

    /**
     * Parcourt les enregistrements de `ntable` via un curseur avec déchiffrement transparent.
     *
     * @static
     * @async
     * @method cursor
     * @param {Function} callback - Fonction appelée pour chaque élément `(data, id, cursor) => boolean|Promise<boolean|void>|void`.
     * @param {Object} [options={}] - Options de parcours (`query`, `direction`, `mode`).
     * @param {IDBKeyRange|IDBValidKey} [options.query] - Plage de filtrage.
     * @param {'next'|'nextunique'|'prev'|'prevunique'} [options.direction='next'] - Sens de parcours.
     * @param {'readonly'|'readwrite'} [options.mode='readonly'] - Mode de transaction.
     * @returns {Promise<NIDBResponse>} Nombre d'éléments visités dans `res.data`.
     *
     * @example <caption>Exemple 1 : Parcourir toutes les entrées</caption>
     * await NIDB.cursor((data, id) => {
     *     console.log(id, data);
     * });
     *
     * @example <caption>Exemple 2 : Arrêter le curseur dès qu'une condition est remplie</caption>
     * await NIDB.cursor((data) => {
     *     if (data?.level === 'critical') return false;
     * }, { direction: 'prev' });
     */
    static async cursor(callback, options = {}) {
        if (typeof callback !== 'function') {
            return NIDB.#fail('NIDB.cursor : le callback doit être une fonction.', 'IDB_INVALID_CALLBACK');
        }

        try {
            const db = await NIDB.#ensureConnection();
            if (!db) {
                return NIDB.#fail('IndexedDB n\'est pas supporté ou accessible dans cet environnement.', 'IDB_NOT_SUPPORTED');
            }

            const opts = NJson.isPlainObject(options) ? options : {};
            const mode = NJson.getString(opts, 'mode', 'readonly') === 'readwrite' ? 'readwrite' : 'readonly';
            const direction = NJson.getString(opts, 'direction', 'next') || 'next';
            const query = opts.query;

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(NIDB.#STORE_NAME, mode);
                } catch (txErr) {
                    return resolve(NIDB.#fail(txErr, 'IDB_TRANSACTION_CREATE_ERROR'));
                }

                let visitedCount = 0;
                let isStopped = false;
                let hasFinished = false;

                const finish = (result) => {
                    if (!hasFinished) {
                        hasFinished = true;
                        resolve(result);
                    }
                };

                tx.oncomplete = () => finish(NIDB.#success(visitedCount));
                tx.onerror = () => finish(NIDB.#fail(tx.error || 'Erreur lors du parcours par curseur.', 'IDB_CURSOR_ERROR'));
                tx.onabort = () => finish(NIDB.#fail(tx.error || 'Parcours par curseur interrompu.', 'IDB_CURSOR_ABORTED'));

                try {
                    const store = tx.objectStore(NIDB.#STORE_NAME);
                    const req = query !== undefined ? store.openCursor(query, direction) : store.openCursor(null, direction);

                    req.onsuccess = (event) => {
                        if (isStopped) {
                            return finish(NIDB.#success(visitedCount));
                        }

                        const cursorInstance = event.target.result;
                        if (!cursorInstance) {
                            return finish(NIDB.#success(visitedCount));
                        }

                        visitedCount++;
                        const rawKey = cursorInstance.key;
                        const rawVal = cursorInstance.value;

                        Promise.all([
                            NIDB.#isEncryptedKey(rawKey) ? NIDB.#decryptKey(rawKey) : Promise.resolve(rawKey),
                            NIDB.#restoreRecordAfterRead(rawVal)
                        ])
                            .then(([clearKey, restoredRecord]) => {
                                let stepResult;
                                try {
                                    stepResult = callback(restoredRecord ? restoredRecord.data : null, clearKey, cursorInstance);
                                } catch (callbackErr) {
                                    try { tx.abort(); } catch { /* Ignore */ }
                                    return finish(NIDB.#fail(callbackErr, 'IDB_CURSOR_CALLBACK_ERROR'));
                                }

                                return Promise.resolve(stepResult).then((asyncRes) => {
                                    if (asyncRes === false) {
                                        isStopped = true;
                                        return finish(NIDB.#success(visitedCount));
                                    }
                                    try {
                                        cursorInstance.continue();
                                    } catch (continueErr) {
                                        finish(NIDB.#fail(continueErr, 'IDB_CURSOR_CONTINUE_ERROR'));
                                    }
                                });
                            })
                            .catch((asyncErr) => {
                                try { tx.abort(); } catch { /* Ignore */ }
                                finish(NIDB.#fail(asyncErr, 'IDB_CURSOR_CALLBACK_ERROR'));
                            });
                    };

                    req.onerror = () => finish(NIDB.#fail(req.error || 'Erreur de requête lors de l\'ouverture du curseur.', 'IDB_CURSOR_REQUEST_ERROR'));
                } catch (reqErr) {
                    try { tx.abort(); } catch { /* Ignore */ }
                    finish(NIDB.#fail(reqErr, 'IDB_CURSOR_ERROR'));
                }
            });
        } catch (connErr) {
            return NIDB.#fail(connErr, 'IDB_CONNECTION_ERROR');
        }
    }

    // =========================================================================
    // Méthodes Internes Privées (Chiffrement & Connexion)
    // =========================================================================

    /**
     * Résout le nom de la base IndexedDB à partir de la configuration explicite ou de `NConfig`.
     *
     * @private
     * @static
     * @method #resolveName
     * @returns {string} Nom de la base IndexedDB.
     *
     * @example <caption>Exemple 1 : Nom configuré explicitement</caption>
     * NIDB.configure({ name: 'pos_db' });
     * // NIDB.#resolveName() -> 'pos_db'
     *
     * @example <caption>Exemple 2 : Repli sur NConfig</caption>
     * // NIDB.#resolveName() -> 'nlib_db'
     */
    static #resolveName() {
        const idbName = NConfig.getString(['idb', 'name'], '').trim();
        if (idbName) {
            return idbName;
        }
        const cfgName = NStr.slugify(`${NConfig.get('name', 'nlib')}_${NConfig.get('context', '')}`);
        return cfgName || 'nlib_db';
    }

    /**
     * Vérifie si une chaîne représente une clé chiffrée (`enck:...`).
     *
     * @private
     * @static
     * @method #isEncryptedKey
     * @param {any} key - Clé à tester.
     * @returns {boolean} `true` si la clé est préfixée par `enck:`.
     *
     * @example <caption>Exemple 1 : Clé chiffrée</caption>
     * // NIDB.#isEncryptedKey('enck:abc') -> true
     *
     * @example <caption>Exemple 2 : Clé en clair</caption>
     * // NIDB.#isEncryptedKey('user_1') -> false
     */
    static #isEncryptedKey(key) {
        return typeof key === 'string' && key.startsWith('enck:');
    }

    /**
     * Recherche les clés brutes stockées correspondant aux clés en clair demandées.
     *
     * @private
     * @static
     * @async
     * @method #findMatchingRawKeys
     * @param {Array<IDBValidKey>} targetKeys - Liste des clés en clair recherchées.
     * @returns {Promise<{ ok: boolean, res?: NIDBResponse, map: Map<any, Array<IDBValidKey>> }>} Correspondances trouvées.
     *
     * @example <caption>Exemple 1 : Rechercher une clé brute</caption>
     * // const lookup = await NIDB.#findMatchingRawKeys(['admin_pass']);
     *
     * @example <caption>Exemple 2 : Rechercher plusieurs clés</caption>
     * // const lookup = await NIDB.#findMatchingRawKeys(['k1', 'k2']);
     */
    static async #findMatchingRawKeys(targetKeys) {
        const res = await NIDB.#executeStoreRequest('readonly', (store) => store.getAllKeys());
        if (!res?.ok) {
            return { ok: false, res, map: new Map() };
        }

        const resultMap = new Map();
        const rawKeys = Array.isArray(res.data) ? res.data : [];
        if (rawKeys.length === 0 || !Array.isArray(targetKeys) || targetKeys.length === 0) {
            return { ok: true, map: resultMap };
        }

        const byPlainString = new Map();
        const rawSet = new Set(rawKeys);

        for (const rawKey of rawKeys) {
            const plain = NIDB.#isEncryptedKey(rawKey)
                ? await NIDB.#decryptKey(rawKey)
                : String(rawKey);
            if (!byPlainString.has(plain)) {
                byPlainString.set(plain, []);
            }
            byPlainString.get(plain).push(rawKey);
        }

        for (const target of targetKeys) {
            if (target === undefined || target === null) continue;
            if (rawSet.has(target)) {
                resultMap.set(target, [target]);
                continue;
            }
            const matches = byPlainString.get(String(target));
            if (matches && matches.length > 0) {
                resultMap.set(target, matches);
            }
        }

        return { ok: true, map: resultMap };
    }

    /**
     * Chiffre une clé via `NCrypto.encryptLocal`.
     *
     * @private
     * @static
     * @async
     * @method #encryptKeyValue
     * @param {string} plainKey - Clé en clair.
     * @returns {Promise<string>} Clé chiffrée préfixée (`enck:...`).
     *
     * @example <caption>Exemple 1 : Chiffrer une clé</caption>
     * // const enc = await NIDB.#encryptKeyValue('user_42');
     *
     * @example <caption>Exemple 2 : Clé déjà chiffrée conservée</caption>
     * // const enc = await NIDB.#encryptKeyValue('enck:xyz');
     */
    static async #encryptKeyValue(plainKey) {
        if (NIDB.#isEncryptedKey(plainKey)) {
            return plainKey;
        }
        const cipherB64 = await NCrypto.encryptLocal(String(plainKey));
        return cipherB64 ? `enck:${cipherB64}` : String(plainKey);
    }

    /**
     * Déchiffre une clé chiffrée via `NCrypto.decryptLocal`.
     *
     * @private
     * @static
     * @async
     * @method #decryptKey
     * @param {string} encryptedKey - Clé chiffrée (`enck:...`).
     * @returns {Promise<string>} Clé en clair.
     *
     * @example <caption>Exemple 1 : Déchiffrer une clé enck</caption>
     * // const plain = await NIDB.#decryptKey('enck:...');
     *
     * @example <caption>Exemple 2 : Clé en clair retournée telle quelle</caption>
     * // const plain = await NIDB.#decryptKey('user_42');
     */
    static async #decryptKey(encryptedKey) {
        if (!NIDB.#isEncryptedKey(encryptedKey)) {
            return encryptedKey;
        }
        const plain = await NCrypto.decryptLocal(encryptedKey.slice(5));
        return plain || encryptedKey;
    }

    /**
     * Sérialise et chiffre une valeur quelconque via `NJson.stringify` et `NCrypto.encryptLocal`.
     *
     * @private
     * @static
     * @async
     * @method #encryptDataValue
     * @param {any} value - Valeur à protéger.
     * @returns {Promise<string>} Chaîne chiffrée Base64 préfixée (`encd:...`).
     *
     * @example <caption>Exemple 1 : Chiffrer un objet</caption>
     * // const payload = await NIDB.#encryptDataValue({ secret: '123' });
     *
     * @example <caption>Exemple 2 : Chiffrer une chaîne</caption>
     * // const payload = await NIDB.#encryptDataValue('confidentiel');
     */
    static async #encryptDataValue(value) {
        const jsonStr = NJson.stringify(value);
        const cipherB64 = await NCrypto.encryptLocal(jsonStr);
        return cipherB64 ? `encd:${cipherB64}` : '';
    }

    /**
     * Déchiffre une chaîne chiffrée `encd:...` via `NCrypto.decryptLocal` et `NJson.parse`.
     *
     * @private
     * @static
     * @async
     * @method #decryptData
     * @param {string} encryptedString - Donnée chiffrée.
     * @returns {Promise<any>} Donnée originale déchiffrée.
     *
     * @example <caption>Exemple 1 : Déchiffrer une donnée encd</caption>
     * // const data = await NIDB.#decryptData('encd:...');
     *
     * @example <caption>Exemple 2 : Donnée non chiffrée retournée telle quelle</caption>
     * // const data = await NIDB.#decryptData('texte');
     */
    static async #decryptData(encryptedString) {
        if (typeof encryptedString !== 'string' || !encryptedString.startsWith('encd:')) {
            return encryptedString;
        }
        try {
            const jsonStr = await NCrypto.decryptLocal(encryptedString.slice(5));
            if (!jsonStr) {
                return null;
            }
            return NJson.parse(jsonStr, { fallback: null });
        } catch (err) {
            NLog.warn('NIDB : Échec du déchiffrement de la donnée.', {
                code: 'WARN_IDB_DECRYPT_FAILED',
                error: err
            });
            return null;
        }
    }

    /**
     * Prépare un enregistrement `{ id, data }` pour l'écriture dans `ntable`.
     *
     * @private
     * @static
     * @async
     * @method #prepareRecordForWrite
     * @param {IDBValidKey} id - Clé primaire en clair.
     * @param {any} data - Donnée associée.
     * @param {NIDBOptions} [options={}] - Options de chiffrement.
     * @returns {Promise<{ id: IDBValidKey, data: any }>} Enregistrement prêt pour `ntable`.
     *
     * @example <caption>Exemple 1 : Préparer un enregistrement en clair</caption>
     * // const rec = await NIDB.#prepareRecordForWrite('k1', { a: 1 });
     *
     * @example <caption>Exemple 2 : Préparer un enregistrement chiffré</caption>
     * // const rec = await NIDB.#prepareRecordForWrite('k1', { a: 1 }, { encryptKey: true, encryptData: true });
     */
    static async #prepareRecordForWrite(id, data, options = {}) {
        const opts = NJson.isPlainObject(options) ? options : {};
        const shouldEncryptKey = NJson.getBoolean(opts, 'encryptKey', false);
        const shouldEncryptData = NJson.getBoolean(opts, 'encryptData', false);

        const finalId = shouldEncryptKey ? await NIDB.#encryptKeyValue(String(id)) : id;
        const finalData = shouldEncryptData
            ? { __nlib_encrypted__: true, __payload__: await NIDB.#encryptDataValue(data) }
            : data;

        return { id: finalId, data: finalData };
    }

    /**
     * Restaure un enregistrement `{ id, data }` lu depuis `ntable` en déchiffrant clé et donnée si nécessaire.
     *
     * @private
     * @static
     * @async
     * @method #restoreRecordAfterRead
     * @param {any} record - Enregistrement brut extrait de `ntable`.
     * @returns {Promise<{ id: IDBValidKey, data: any }|null>} Enregistrement restauré.
     *
     * @example <caption>Exemple 1 : Restaurer un enregistrement chiffré</caption>
     * // const rec = await NIDB.#restoreRecordAfterRead(rawRecord);
     *
     * @example <caption>Exemple 2 : Restaurer une valeur nulle</caption>
     * // const rec = await NIDB.#restoreRecordAfterRead(null); // null
     */
    static async #restoreRecordAfterRead(record) {
        if (!record || typeof record !== 'object') {
            return record ?? null;
        }

        const clearId = NIDB.#isEncryptedKey(record.id)
            ? await NIDB.#decryptKey(record.id)
            : record.id;

        let clearData = record.data;
        if (NJson.isPlainObject(clearData) && clearData.__nlib_encrypted__ === true && typeof clearData.__payload__ === 'string') {
            clearData = await NIDB.#decryptData(clearData.__payload__);
        }

        return { id: clearId, data: clearData };
    }

    /**
     * Garantit qu'une connexion IndexedDB ouverte et valide est disponible.
     *
     * @private
     * @static
     * @async
     * @method #ensureConnection
     * @returns {Promise<IDBDatabase|null>} Instance `IDBDatabase` ouverte ou `null`.
     *
     * @example <caption>Exemple 1 : Obtenir la connexion active</caption>
     * // const db = await NIDB.#ensureConnection();
     *
     * @example <caption>Exemple 2 : Vérifier l'échec d'ouverture</caption>
     * // if (!await NIDB.#ensureConnection()) console.warn('Indisponible');
     */
    static async #ensureConnection() {
        if (NIDB.#db) {
            return NIDB.#db;
        }
        if (NIDB.#openingPromise) {
            return NIDB.#openingPromise;
        }

        const dbName = NIDB.#resolveName();
        if (typeof indexedDB === 'undefined') {
            NLog.warn('NIDB : IndexedDB n\'est pas supporté dans cet environnement.', {
                code: 'IDB_NOT_SUPPORTED',
                database: dbName
            });
            return null;
        }

        NIDB.#openingPromise = new Promise((resolve) => {
            let request;
            try {
                request = indexedDB.open(dbName, NIDB.version);
            } catch (err) {
                NIDB.#openingPromise = null;
                NLog.error(`NIDB : Échec de l'appel à indexedDB.open() pour "${dbName}"`, err);
                return resolve(null);
            }

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(NIDB.#STORE_NAME)) {
                    const store = db.createObjectStore(NIDB.#STORE_NAME, { keyPath: 'id', autoIncrement: false });
                    store.createIndex('data', 'data', { unique: false });
                }
            };

            request.onsuccess = (event) => {
                NIDB.#db = event.target.result;
                NIDB.#openingPromise = null;

                NIDB.#db.onclose = () => {
                    NIDB.#db = null;
                };

                NIDB.#db.onversionchange = () => {
                    if (NIDB.#db) {
                        try { NIDB.#db.close(); } catch { /* Ignore */ }
                        NIDB.#db = null;
                    }
                };

                resolve(NIDB.#db);
            };

            request.onerror = () => {
                NIDB.#openingPromise = null;
                const error = request.error || new Error('Erreur inconnue lors de l\'ouverture IndexedDB.');
                NLog.error(`NIDB : Erreur d'ouverture de la base "${dbName}"`, error);
                resolve(null);
            };

            request.onblocked = () => {
                NIDB.#openingPromise = null;
                NLog.warn(`NIDB : Ouverture de la base "${dbName}" bloquée : fermez les autres onglets ou connexions actives.`);
                resolve(null);
            };
        });

        return NIDB.#openingPromise;
    }

    /**
     * Exécute une opération sur le magasin `ntable` dans une transaction isolée.
     *
     * @private
     * @static
     * @async
     * @method #executeStoreRequest
     * @param {'readonly'|'readwrite'} mode - Mode de transaction.
     * @param {Function} callback - Callback recevant l'objet `IDBObjectStore`.
     * @param {Function|null} [transformResult=null] - Transformateur de résultat optionnel.
     * @returns {Promise<NIDBResponse>} Réponse normalisée de l'opération.
     *
     * @example <caption>Exemple 1 : Lecture sur ntable</caption>
     * // const res = await NIDB.#executeStoreRequest('readonly', (store) => store.count());
     *
     * @example <caption>Exemple 2 : Écriture sur ntable</caption>
     * // const res = await NIDB.#executeStoreRequest('readwrite', (store) => store.clear());
     */
    static async #executeStoreRequest(mode, callback, transformResult = null) {
        try {
            const db = await NIDB.#ensureConnection();
            if (!db) {
                return NIDB.#fail('IndexedDB n\'est pas supporté ou accessible dans cet environnement.', 'IDB_NOT_SUPPORTED');
            }
            if (!db.objectStoreNames.contains(NIDB.#STORE_NAME)) {
                return NIDB.#fail(`L'Object Store "${NIDB.#STORE_NAME}" n'existe pas dans la base "${NIDB.#resolveName()}".`, 'IDB_STORE_NOT_FOUND');
            }

            return new Promise((resolve) => {
                let tx;
                try {
                    tx = db.transaction(NIDB.#STORE_NAME, mode);
                } catch (txErr) {
                    return resolve(NIDB.#fail(txErr, 'IDB_TRANSACTION_CREATE_ERROR'));
                }

                let reqResult = undefined;
                let hasFinished = false;

                const finish = (result) => {
                    if (!hasFinished) {
                        hasFinished = true;
                        resolve(result);
                    }
                };

                const finishWithTransform = async (rawRes) => {
                    if (hasFinished) return;
                    try {
                        const finalData = typeof transformResult === 'function'
                            ? await transformResult(rawRes)
                            : rawRes;
                        finish(NIDB.#success(finalData));
                    } catch (err) {
                        finish(NIDB.#fail(err, 'IDB_TRANSFORM_ERROR'));
                    }
                };

                tx.oncomplete = () => finishWithTransform(reqResult);
                tx.onerror = () => finish(NIDB.#fail(tx.error || 'Erreur lors de l\'exécution de la transaction.', 'IDB_TRANSACTION_ERROR'));
                tx.onabort = () => finish(NIDB.#fail(tx.error || 'Transaction interrompue (aborted).', 'IDB_TRANSACTION_ABORTED'));

                try {
                    const store = tx.objectStore(NIDB.#STORE_NAME);
                    const req = callback(store, tx);

                    if (req && typeof req === 'object' && 'onsuccess' in req) {
                        req.onsuccess = () => {
                            reqResult = req.result;
                            if (mode === 'readonly') {
                                finishWithTransform(reqResult);
                            }
                        };
                        req.onerror = () => {};
                    } else {
                        reqResult = req;
                        if (mode === 'readonly') {
                            finishWithTransform(reqResult);
                        }
                    }
                } catch (callbackErr) {
                    try { tx.abort(); } catch { /* Ignore */ }
                    finish(NIDB.#fail(callbackErr, 'IDB_OPERATION_ERROR'));
                }
            });
        } catch (connErr) {
            return NIDB.#fail(connErr, 'IDB_CONNECTION_ERROR');
        }
    }

    /**
     * Formate une réponse réussie standardisée.
     *
     * @private
     * @static
     * @method #success
     * @param {any} data - Données du résultat.
     * @returns {NIDBResponse} Réponse normalisée en succès.
     *
     * @example <caption>Exemple 1 : Retourner un résultat</caption>
     * // return NIDB.#success({ id: 1 });
     *
     * @example <caption>Exemple 2 : Retourner une absence de donnée</caption>
     * // return NIDB.#success(undefined);
     */
    static #success(data) {
        return {
            ok: true,
            data: data !== undefined ? data : null,
            error: null,
            code: null
        };
    }

    /**
     * Formate une réponse d'erreur standardisée.
     *
     * @private
     * @static
     * @method #fail
     * @param {any} error - Message ou objet d'erreur.
     * @param {string} [code='IDB_ERROR'] - Code machine standardisé.
     * @returns {NIDBResponse} Réponse normalisée en erreur.
     *
     * @example <caption>Exemple 1 : Erreur par message</caption>
     * // return NIDB.#fail('Clé invalide', 'IDB_INVALID_KEY');
     *
     * @example <caption>Exemple 2 : Erreur depuis une exception</caption>
     * // return NIDB.#fail(err, 'IDB_OPERATION_ERROR');
     */
    static #fail(error, code = 'IDB_ERROR') {
        let msg = 'Une erreur IndexedDB est survenue.';
        if (typeof error === 'string') {
            msg = error;
        } else if (error && error.message) {
            msg = error.message;
        } else if (error && error.name) {
            msg = error.name;
        }

        return {
            ok: false,
            data: null,
            error: msg,
            code
        };
    }
}

export default NIDB;
