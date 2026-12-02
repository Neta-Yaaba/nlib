/**
 * @file NTableRequest.js
 * @module @nlib/js-backend/requests/NTableRequest
 * @description Gestionnaire de requêtes de données locales (`NSql`) et synchronisées (`NNetwork` / `NDataSynchronizer`).
 * @see NObject
 * @see NSql
 * @see NNetwork
 * @see NDataSynchronizer
 */

import { NObject } from '../core/NObject.js';
import { NEnv } from '../environment/NEnv.js';
import NJson from '../utils/NJson.js';
import { NLog } from '../log/NLog.js';
import { NSql } from '../database/NSql.js';
import { NIDB } from '../database/NIDB.js';
import { NStorage } from '../database/NStorage.js';
import { NNetwork } from './NNetwork.js';
import { NDataSynchronizer } from './NDataSynchronizer.js';

/**
 * @class NTableRequest
 * @extends NObject
 * @classdesc Gestionnaire de requêtes SQL locales et distantes synchronisées pour une table donnée.
 *
 * @example <caption>Exemple 1 : Instanciation et exécution d'une sélection unique</caption>
 * const tr = new NTableRequest({ table: 'users', primaryKey: 'id' });
 * const user = await tr.execute({
 *     type: 'GET',
 *     sql: 'SELECT * FROM users WHERE id = :id',
 *     params: { id: 1 }
 * });
 * console.log('Utilisateur :', user);
 *
 * @example <caption>Exemple 2 : Insertion de données locales avec drapeau de synchronisation</caption>
 * const tr = new NTableRequest({ table: 'products', primaryKey: 'id' });
 * const result = await tr.insertData({
 *     data: { name: 'Pain Artisanal', price: 200 }
 * });
 * console.log('Produit enregistré :', result);
 */
export class NTableRequest extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Instance de `NRequestManager` parente optionnelle assurant le pont d'état et de synchronisation.
     * @type {NRequestManager|null}
     * @private
     */
    #request = null;

    /**
     * Nom de la table ciblée par cette instance.
     * @type {string}
     * @private
     */
    #table = '';

    /**
     * Clé primaire de la table ('id' par défaut).
     * @type {string}
     * @private
     */
    #primaryKey = 'id';

    /**
     * Instance de base de données associée (NSql ou façade { sql, idb, store }).
     * @type {any}
     * @private
     */
    #db = null;

    /**
     * Indicateur de synchronisation en cours pour éviter les déclenchements multiples.
     * @type {boolean}
     * @private
     */
    #isSyncing = false;

    /**
     * Indique si la synchronisation via `NDataSynchronizer` est activée pour cette table.
     * @type {boolean}
     * @private
     */
    #syncEnabled = false;

    /**
     * Configuration de synchronisation de la collection associée à cette table.
     * @type {Object}
     * @private
     */
    #syncConfig = {};

    /**
     * Instance explicite ou locale de `NDataSynchronizer`.
     * @type {NDataSynchronizer|null}
     * @private
     */
    #synchronizer = null;

    /**
     * Indique si l'instance `#synchronizer` locale a été créée par ce `NTableRequest`.
     * @type {boolean}
     * @private
     */
    #ownsSynchronizer = false;

    /**
     * Instance de `NDataSynchronizer` sur laquelle les écouteurs sont actuellement attachés.
     * @type {NDataSynchronizer|null}
     * @private
     */
    #boundSynchronizer = null;

    /**
     * Référence de l'écouteur `'apply'` attaché au synchroniseur.
     * @type {Function|null}
     * @private
     */
    #onSyncApply = null;

    /**
     * Référence de l'écouteur `'confirmed'` attaché au synchroniseur.
     * @type {Function|null}
     * @private
     */
    #onSyncConfirmed = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de NTableRequest.
     *
     * @constructor
     * @param {Object} [options={}] - Options de configuration de la requête de table.
     * @param {NRequestManager|null} [options.request] - Gestionnaire de requête parent `NRequestManager`.
     * @param {string} [options.table=''] - Nom de la table associée.
     * @param {string} [options.primaryKey='id'] - Nom de la colonne clé primaire.
     * @param {any} [options.db] - Instance explicite de base de données (utilise `{ sql: NSql, idb: NIDB, store: NStorage }` par défaut).
     * @param {boolean|Object} [options.sync=false] - Active et configure la synchronisation via `NDataSynchronizer`.
     * @param {NDataSynchronizer|null} [options.synchronizer] - Instance explicite de `NDataSynchronizer`.
     *
     * @example <caption>Exemple 1 : Instanciation avec nom de table et clé primaire</caption>
     * const tr = new NTableRequest({ table: 'clients', primaryKey: 'code_client' });
     *
     * @example <caption>Exemple 2 : Instanciation avec synchronisation activée via NRequestManager</caption>
     * const tr = new NTableRequest({
     *     request: manager,
     *     table: 'orders',
     *     sync: { endpoint: '/sync/orders', conflictStrategy: 'serverWins' }
     * });
     */
    constructor(options = {}) {
        super(options);
        const opts = NJson.isPlainObject(options) ? options : {};
        this.#request = opts.request || null;
        this.#table = NJson.getString(opts, 'table', '').trim();
        this.#primaryKey = NJson.getString(opts, 'primaryKey', '').trim() || 'id';
        this.#db = opts.db || null;
        if (opts.synchronizer instanceof NDataSynchronizer) {
            this.#synchronizer = opts.synchronizer;
            this.#ownsSynchronizer = false;
        }
        if (opts.sync === true || (NJson.isPlainObject(opts.sync) && opts.sync.enabled !== false)) {
            this.enableSync(NJson.isPlainObject(opts.sync) ? opts.sync : {});
        }
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le nom de la table gérée par cette instance.
     * @type {string}
     *
     * @example <caption>Exemple 1 : Consulter le nom de la table</caption>
     * console.log(tr.table); // 'users'
     *
     * @example <caption>Exemple 2 : Utilisation dans un message de log</caption>
     * console.log(`Gestionnaire actif pour la table ${tr.table}`);
     */
    get table() {
        return this.#table;
    }

    /**
     * Définit le nom de la table.
     * @param {string} value - Nom de la table.
     *
     * @example <caption>Exemple 1 : Assigner une table</caption>
     * tr.table = 'products';
     *
     * @example <caption>Exemple 2 : Changement dynamique</caption>
     * if (!tr.table) tr.table = 'default_table';
     */
    set table(value) {
        if (typeof value === 'string') {
            this.#table = value.trim();
        }
    }

    /**
     * Retourne la clé primaire de la table.
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire la clé primaire</caption>
     * console.log(tr.primaryKey); // 'id'
     *
     * @example <caption>Exemple 2 : Vérification conditionnelle</caption>
     * if (tr.primaryKey === 'uuid') { console.log('Clé de type UUID'); }
     */
    get primaryKey() {
        return this.#primaryKey;
    }

    /**
     * Définit la clé primaire.
     * @param {string} value - Nom de la clé primaire.
     *
     * @example <caption>Exemple 1 : Définir la clé primaire</caption>
     * tr.primaryKey = 'id_user';
     *
     * @example <caption>Exemple 2 : Clé personnalisée</caption>
     * tr.primaryKey = 'code';
     */
    set primaryKey(value) {
        if (typeof value === 'string' && value.trim()) {
            this.#primaryKey = value.trim();
        }
    }

    /**
     * Retourne le gestionnaire `NRequestManager` parent associé.
     * @type {NRequestManager|null}
     *
     * @example <caption>Exemple 1 : Consulter la requête parente</caption>
     * console.log(tr.request);
     *
     * @example <caption>Exemple 2 : Tester si un parent est attaché</caption>
     * if (tr.request) { console.log('Requête liée à un gestionnaire global'); }
     */
    get request() {
        return this.#request;
    }

    /**
     * Associe un gestionnaire `NRequestManager` parent et réattache la synchronisation si elle est active.
     * @param {NRequestManager|null} value - Gestionnaire parent.
     *
     * @example <caption>Exemple 1 : Attacher un NRequestManager parent</caption>
     * tr.request = manager;
     *
     * @example <caption>Exemple 2 : Détacher le gestionnaire parent</caption>
     * tr.request = null;
     */
    set request(value) {
        this.#request = value || null;
        if (this.#ownsSynchronizer && this.#synchronizer && this.#request?.synchronizer) {
            this.#unbindSynchronizer();
            if (!this.#synchronizer.isDestroyed) {
                this.#synchronizer.destroy();
            }
            this.#synchronizer = null;
            this.#ownsSynchronizer = false;
        }
        if (this.#syncEnabled) {
            this.#bindSynchronizer();
        }
    }

    /**
     * Indique si la synchronisation via `NDataSynchronizer` est activée.
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si la synchronisation est active</caption>
     * console.log(tr.syncEnabled);
     *
     * @example <caption>Exemple 2 : Conditionner un traitement de synchronisation</caption>
     * if (tr.syncEnabled) { await tr.syncDatas(); }
     */
    get syncEnabled() {
        return this.#syncEnabled;
    }

    /**
     * Retourne l'instance de `NDataSynchronizer` associée à cette table.
     * Utilise le synchroniseur explicite, celui du `NRequestManager` parent, ou crée une instance locale si la synchronisation est activée.
     * @readonly
     * @type {NDataSynchronizer|null}
     *
     * @example <caption>Exemple 1 : Accéder au synchroniseur de la table</caption>
     * const sync = tr.synchronizer;
     *
     * @example <caption>Exemple 2 : Écouter un conflit sur le synchroniseur</caption>
     * tr.synchronizer?.on('conflict', (ev) => console.warn(ev));
     */
    get synchronizer() {
        if (this.#synchronizer && !this.#ownsSynchronizer) return this.#synchronizer;
        if (this.#request && this.#request.synchronizer) {
            return this.#request.synchronizer;
        }
        if (this.#synchronizer) return this.#synchronizer;
        if (this.#syncEnabled) {
            this.#synchronizer = new NDataSynchronizer();
            this.#ownsSynchronizer = true;
            return this.#synchronizer;
        }
        return null;
    }

    /**
     * Retourne la base de données utilisée par cette instance (`{ sql, idb, store }` ou `NSql`).
     * @readonly
     * @type {any}
     *
     * @example <caption>Exemple 1 : Accéder à la base de données sous-jacente</caption>
     * const database = tr.db;
     *
     * @example <caption>Exemple 2 : Exécuter une requête SQL via tr.db.sql</caption>
     * const count = await tr.db.sql.countRows(tr.table);
     */
    get db() {
        if (this.#db) return this.#db;
        if (this.#request && typeof this.#request.db === 'function') {
            return this.#request.db();
        }
        if (this.#request && this.#request.db) {
            return this.#request.db;
        }
        return { sql: NSql, idb: NIDB, store: NStorage };
    }

    // =========================================================================
    // Exécution Générale & Routage
    // =========================================================================

    /**
     * Extrait le type d'opération textuel depuis le paramètre `type`
     * (chaîne comme `'GET'` ou objet comme `{ table: 'users', type: 'GET' }`).
     *
     * @private
     * @method #resolveActionType
     * @param {any} rawType - Valeur brute du type.
     * @returns {string} Nom normalisé de l'action en majuscules (`'GET'`, `'GETS'`, `'INSERT'`, `'UPDATE'`, `'DELETE'`).
     *
     * @example <caption>Exemple 1 : Type sous forme de chaîne</caption>
     * this.#resolveActionType('insert'); // 'INSERT'
     *
     * @example <caption>Exemple 2 : Type sous forme d'objet</caption>
     * this.#resolveActionType({ table: 'users', type: 'update' }); // 'UPDATE'
     */
    #resolveActionType(rawType) {
        if (!rawType) return 'GET';
        if (NJson.isPlainObject(rawType)) {
            return NJson.getString(rawType, 'type', 'GET').toUpperCase().trim() || 'GET';
        }
        return String(rawType).toUpperCase().trim();
    }

    /**
     * Exécute une action de base de données de manière polymorphe selon le paramètre `type`
     * ('GET', 'GETS', 'INSERT', 'UPDATE', 'DELETE', ou objet `{ table, type }`).
     *
     * @async
     * @method execute
     * @param {Object} req - Paramètres de la requête.
     * @param {string|{ table?: string, type?: string }} [req.type='GET'] - Type d'action (chaîne ou objet `{ table, type }`).
     * @returns {Promise<any>} Résultat de l'opération.
     *
     * @example <caption>Exemple 1 : Exécution avec type sous forme de chaîne</caption>
     * const user = await tr.execute({ type: 'GET', sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     *
     * @example <caption>Exemple 2 : Exécution avec type sous forme d'objet { table, type }</caption>
     * const res = await tr.execute({
     *     type: { table: 'products', type: 'INSERT' },
     *     data: { name: 'Pain de campagne', price: 250 }
     * });
     */
    async execute(req = {}) {
        const actionType = this.#resolveActionType(req.type);

        switch (actionType) {
            case 'GET':
                return this.getData(req);
            case 'GETS':
                return this.getDatas(req);
            case 'INSERT':
                return this.insertData(req);
            case 'UPDATE':
                return this.updateData(req);
            case 'DELETE':
                return this.deleteData(req);
            default:
                NLog.error(`NTableRequest.execute : type d'opération inconnu "${actionType}".`, {
                    code: 'UNKNOWN_OPERATION_TYPE',
                    req
                });
                return null;
        }
    }

    // =========================================================================
    // Sélections Unitaires & Multiples (GET & GETS)
    // =========================================================================

    /**
     * Exécute une requête de sélection pour un élément unique.
     * Tente une lecture locale SQL, ou interroge le réseau si non trouvé / expiré.
     *
     * @async
     * @method get
     * @param {Object} req - Paramètres de la requête.
     * @param {string} [req.sql] - Requête SQL directe.
     * @param {Array|Object} [req.params] - Paramètres de la requête SQL.
     * @param {boolean|number} [req.isLocalOnly] - Forcer l'exécution strictement locale sans appel réseau.
     * @returns {Promise<Object|null>} Objet de la ligne sélectionnée ou null.
     *
     * @example <caption>Exemple 1 : Sélection par ID</caption>
     * const row = await tr.get({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     *
     * @example <caption>Exemple 2 : Sélection strictement locale</caption>
     * const cached = await tr.get({ sql: 'SELECT * FROM settings WHERE key = :k', params: { k: 'theme' }, isLocalOnly: 1 });
     */
    async get(req = {}) {
        let result = null;
        const isLocalOnly = Boolean(req.isLocalOnly);
        const sql = req.sql || req.SQL;
        const params = req.params || req.PARAMS || {};
        const requestCode = req.requestCode || req.REQUESTCODE;

        // 1. Recherche locale SQL
        if (sql) {
            result = await this.db.sql.selectOne(sql, params);
            if (isLocalOnly || (result && result.n_local !== 1)) {
                return result;
            }
        }

        // 2. Si non trouvé ou à rafraîchir et que le mode en ligne est disponible
        if ((!result || !result[this.#primaryKey]) && this.#isOnline()) {
            try {
                const networkRes = await this.#fetchRemote(req, requestCode);
                if (networkRes && networkRes[this.#primaryKey]) {
                    networkRes.n_local = 1;
                    const existing = await this.db.sql.selectOne(
                        `SELECT * FROM \`${this.#table}\` WHERE \`${this.#primaryKey}\` = :id LIMIT 1`,
                        { id: networkRes[this.#primaryKey] }
                    );

                    if (existing && existing[this.#primaryKey]) {
                        await this.db.sql.update(
                            this.#table,
                            networkRes,
                            `\`${this.#primaryKey}\` = :id`,
                            { id: networkRes[this.#primaryKey] }
                        );
                    } else {
                        await this.db.sql.insert(this.#table, networkRes);
                    }
                    result = networkRes;
                }
            } catch (err) {
                NLog.warn(`NTableRequest.get : échec synchronisation réseau pour "${this.#table}".`, {
                    error: err?.message || String(err)
                });
            }
        }

        return result;
    }

    /**
     * Alias de la méthode `get`.
     *
     * @async
     * @method getData
     * @param {Object} req - Paramètres de la requête.
     * @returns {Promise<Object|null>}
     *
     * @example <caption>Exemple 1 : Récupérer des données</caption>
     * const item = await tr.getData({ sql: 'SELECT * FROM products WHERE id = 10' });
     *
     * @example <caption>Exemple 2 : Appel avec paramètres nommés</caption>
     * const item = await tr.getData({ sql: 'SELECT * FROM products WHERE code = :c', params: { c: 'REF-1' } });
     */
    async getData(req = {}) {
        return this.get(req);
    }

    /**
     * Récupère un enregistrement directement par sa valeur de clé primaire.
     *
     * @async
     * @method getDataByPrimaryKey
     * @param {any} primaryKeyValue - Valeur de la clé primaire.
     * @returns {Promise<Object|null>}
     *
     * @example <caption>Exemple 1 : Trouver un utilisateur par ID</caption>
     * const user = await tr.getDataByPrimaryKey(42);
     *
     * @example <caption>Exemple 2 : Trouver par code texte</caption>
     * const product = await tr.getDataByPrimaryKey('PRD-998');
     */
    async getDataByPrimaryKey(primaryKeyValue) {
        return this.get({
            sql: `SELECT * FROM \`${this.#table}\` WHERE \`${this.#primaryKey}\` = :id`,
            params: { id: primaryKeyValue },
            requestCode: `${this.#table}_${this.#primaryKey}_${primaryKeyValue}`
        });
    }

    /**
     * Exécute une sélection multiple de lignes avec gestion locale et synchronisation distante.
     *
     * @async
     * @method gets
     * @param {Object} req - Paramètres de la sélection.
     * @param {string} [req.sql] - Requête SQL de sélection.
     * @param {Array|Object} [req.params] - Paramètres de la requête SQL.
     * @param {string} [req.sqlCount] - Requête optionnelle pour compter les résultats totaux.
     * @param {boolean} [req.asList=false] - Si true, retourne les données sous forme vectorisée (selectAsList).
     * @returns {Promise<{ dataList: Array<Object>, countAll: number, totalRows: number, updated?: number }>}
     *
     * @example <caption>Exemple 1 : Lister des utilisateurs avec pagination</caption>
     * const res = await tr.gets({
     *     sql: 'SELECT * FROM users ORDER BY id DESC LIMIT 10 OFFSET 0'
     * });
     * console.log('Lignes reçues :', res.dataList.length, 'Total en base :', res.totalRows);
     *
     * @example <caption>Exemple 2 : Sélection sous forme de listes vectorisées</caption>
     * const res = await tr.gets({ sql: 'SELECT id, name FROM users', asList: true });
     */
    async gets(req = {}) {
        const result = { dataList: [], countAll: 0, totalRows: 0 };
        const isLocalOnly = Boolean(req.isLocalOnly || req.N_REQUEST_LOCAL);
        const sql = req.sql || req.SQL;
        const params = req.params || req.PARAMS || [];
        const asList = Boolean(req.asList || req.AsList);

        // 1. Tenter un rafraîchissement réseau si autorisé et connecté
        if (!isLocalOnly && this.#isOnline()) {
            try {
                const remote = await this.#fetchRemote(req);
                if (remote && Array.isArray(remote.dataList || remote.DATALIST || remote)) {
                    const list = remote.dataList || remote.DATALIST || remote;
                    result.dataList = list;
                    result.updated = 1;
                }
            } catch (err) {
                NLog.warn(`NTableRequest.gets : repli local après échec distant pour "${this.#table}".`, {
                    error: err?.message || String(err)
                });
            }
        }

        // 2. Si aucune donnée distante ou en mode local, lire la base SQL locale
        if (result.dataList.length === 0 && sql) {
            const rows = asList
                ? await this.db.sql.selectAsList(sql, params)
                : await this.db.sql.select(sql, params);

            result.dataList = rows || [];

            // Calcul du compte
            const sqlCount = req.sqlCount || req.SQLCOUNT || `SELECT COUNT(\`${this.#primaryKey}\`) AS countAll FROM \`${this.#table}\``;
            const countRow = await this.db.sql.selectOne(sqlCount, req.paramsCount || params);
            result.countAll = countRow ? Number(countRow.countAll || countRow.COUNTALL || 0) : result.dataList.length;

            result.totalRows = await this.db.sql.countRows(this.#table);
        }

        return result;
    }

    /**
     * Alias de la méthode `gets`.
     *
     * @async
     * @method getDatas
     * @param {Object} req - Paramètres de la sélection.
     * @returns {Promise<Object>}
     *
     * @example <caption>Exemple 1 : Obtenir une collection d'enregistrements</caption>
     * const rows = await tr.getDatas({ sql: 'SELECT * FROM products WHERE price > 100' });
     *
     * @example <caption>Exemple 2 : Avec paramètre nommé</caption>
     * const rows = await tr.getDatas({ sql: 'SELECT * FROM logs WHERE level = :lvl', params: { lvl: 'warn' } });
     */
    async getDatas(req = {}) {
        return this.gets(req);
    }

    // =========================================================================
    // Mutations (Insert, Update, Delete)
    // =========================================================================

    /**
     * Insère un nouvel enregistrement dans la table.
     * Gère l'écriture locale avec statut de synchronisation (`n_local = 2`) et déclenche
     * la synchronisation distante en tâche de fond si le réseau est disponible.
     *
     * @async
     * @method insert
     * @param {Object} req - Paramètres d'insertion.
     * @param {Object} req.data - Données à insérer.
     * @param {boolean} [req.isLocalOnly=false] - Forcer l'insertion uniquement locale.
     * @returns {Promise<Object|null>} Objet inséré contenant son nouvel ID.
     *
     * @example <caption>Exemple 1 : Insertion standard</caption>
     * const created = await tr.insert({ data: { name: 'Pain de campagne', price: 250 } });
     * console.log('Créé avec ID :', created.id);
     *
     * @example <caption>Exemple 2 : Insertion strictement locale</caption>
     * const localOnly = await tr.insert({ data: { name: 'Brouillon' }, isLocalOnly: true });
     */
    async insert(req = {}) {
        const data = req.data || req.DATA;
        if (!NJson.isPlainObject(data)) {
            NLog.error('NTableRequest.insert : le champ data est obligatoire.', {
                code: 'INVALID_DATA',
                req
            });
            return null;
        }

        const isLocalOnly = Boolean(req.isLocalOnly || req.N_REQUEST_LOCAL);
        const record = { ...data };

        // 1. Insertion locale
        record.n_local = 2; // Marqueur local en attente de synchro distante
        const insertedId = await this.db.sql.insert(this.#table, record);

        let finalRecord = null;
        if (insertedId) {
            finalRecord = await this.db.sql.selectOne(
                `SELECT * FROM \`${this.#table}\` WHERE \`${this.#primaryKey}\` = :id LIMIT 1`,
                { id: insertedId }
            );
        }

        if (this.#syncEnabled && this.synchronizer) {
            await this.synchronizer.trackChange(
                this.#getSyncCollectionId(),
                'create',
                finalRecord || record
            );
        }

        // 2. Synchronisation distante immédiate si en ligne et non restreint
        if (!isLocalOnly && this.#isOnline()) {
            this.syncDatas().catch((err) => {
                NLog.warn(`NTableRequest.insert : échec de synchronisation automatique.`, {
                    error: err?.message || String(err)
                });
            });
        }

        return finalRecord || record;
    }

    /**
     * Alias de la méthode `insert`.
     *
     * @async
     * @method insertData
     * @param {Object} req - Paramètres d'insertion.
     * @returns {Promise<Object|null>}
     *
     * @example <caption>Exemple 1 : Insérer un utilisateur</caption>
     * const user = await tr.insertData({ data: { username: 'alice', email: 'alice@test.com' } });
     *
     * @example <caption>Exemple 2 : Insertion d'un article</caption>
     * const art = await tr.insertData({ data: { title: 'Nouvel article', content: 'Texte...' } });
     */
    async insertData(req = {}) {
        return this.insert(req);
    }

    /**
     * Met à jour des enregistrements dans la table selon une condition.
     * Marque les lignes locales modifiées avec `n_local = 3` pour le suivi de synchronisation.
     *
     * @async
     * @method update
     * @param {Object} req - Paramètres de mise à jour.
     * @param {Object} req.data - Données à modifier.
     * @param {string} req.where - Clause conditionnelle SQL (ex: 'id = :id').
     * @param {Array|Object} [req.params] - Paramètres de la condition.
     * @param {boolean} [req.isLocalOnly=false] - Forcer uniquement local.
     * @returns {Promise<number>} Nombre de lignes modifiées.
     *
     * @example <caption>Exemple 1 : Mettre à jour un produit par son ID</caption>
     * const updated = await tr.update({ data: { price: 300 }, where: 'id = :id', params: { id: 5 } });
     * console.log(`${updated} ligne(s) modifiée(s)`);
     *
     * @example <caption>Exemple 2 : Mise à jour avec paramètres nommés</caption>
     * await tr.update({ data: { active: 1 }, where: 'code = :code', params: { code: 'ABC' } });
     */
    async update(req = {}) {
        const data = req.data || req.DATA;
        const where = req.where || req.WHERE;
        const params = req.params || req.PARAMS || {};
        const isLocalOnly = Boolean(req.isLocalOnly || req.N_REQUEST_LOCAL);

        if (!data || !where) {
            NLog.error('NTableRequest.update : data et where sont obligatoires.', {
                code: 'INVALID_UPDATE_REQUEST',
                req
            });
            return 0;
        }

        const updatePayload = { ...data, n_local: 3 };
        const affectedRows = await this.db.sql.update(this.#table, updatePayload, where, params);

        if (this.#syncEnabled && affectedRows > 0 && this.synchronizer) {
            const updatedRows = await this.db.sql.select(
                `SELECT * FROM \`${this.#table}\` WHERE ${where}`,
                params
            );
            const colId = this.#getSyncCollectionId();
            for (const row of updatedRows || []) {
                await this.synchronizer.trackChange(colId, 'update', row);
            }
        }

        if (!isLocalOnly && affectedRows > 0 && this.#isOnline()) {
            this.syncDatas().catch(() => { });
        }

        return affectedRows;
    }

    /**
     * Alias de la méthode `update`.
     *
     * @async
     * @method updateData
     * @param {Object} req - Paramètres de mise à jour.
     * @returns {Promise<number>}
     *
     * @example <caption>Exemple 1 : Mettre à jour des données</caption>
     * await tr.updateData({ data: { status: 'validated' }, where: 'id = :id', params: { id: 1 } });
     *
     * @example <caption>Exemple 2 : Mise à jour groupée</caption>
     * await tr.updateData({ data: { read: 1 }, where: 'read = :r', params: { r: 0 } });
     */
    async updateData(req = {}) {
        return this.update(req);
    }

    /**
     * Supprime des enregistrements de la table selon une condition.
     * Enregistre les identifiants supprimés pour synchronisation distante des suppressions.
     *
     * @async
     * @method delete
     * @param {Object} req - Paramètres de suppression.
     * @param {string} req.where - Clause conditionnelle SQL de suppression (avec paramètres nommés).
     * @param {Object} [req.params={}] - Paramètres nommés de la clause.
     * @param {boolean} [req.isLocalOnly=false] - Forcer uniquement local.
     * @returns {Promise<number>} Nombre de lignes supprimées.
     *
     * @example <caption>Exemple 1 : Supprimer par ID</caption>
     * const deleted = await tr.delete({ where: 'id = :id', params: { id: 10 } });
     * console.log('Lignes supprimées :', deleted);
     *
     * @example <caption>Exemple 2 : Supprimer selon une condition nommée</caption>
     * await tr.delete({ where: 'expired_at < :now', params: { now: Date.now() } });
     */
    async delete(req = {}) {
        const where = req.where || req.WHERE;
        const params = req.params || req.PARAMS || {};
        const isLocalOnly = Boolean(req.isLocalOnly || req.N_REQUEST_LOCAL);

        if (!where) {
            NLog.error('NTableRequest.delete : la clause where est obligatoire.', {
                code: 'INVALID_DELETE_REQUEST',
                req
            });
            return 0;
        }

        // Enregistrer les IDs à supprimer pour la synchronisation distante
        const selectCols = this.#syncEnabled ? '*' : `\`${this.#primaryKey}\``;
        const toDeleteRows = await this.db.sql.select(
            `SELECT ${selectCols} FROM \`${this.#table}\` WHERE ${where}`,
            params
        );

        const affectedRows = await this.db.sql.delete(this.#table, where, params);

        if (affectedRows > 0 && toDeleteRows.length > 0) {
            if (this.#syncEnabled && this.synchronizer) {
                const colId = this.#getSyncCollectionId();
                const versionField = this.#syncConfig.versionField || 'version';
                for (const row of toDeleteRows) {
                    await this.synchronizer.trackChange(colId, 'delete', row[this.#primaryKey], {
                        baseVersion: row[versionField] ?? null
                    });
                }
            } else {
                const deletedIds = toDeleteRows.map((r) => r[this.#primaryKey]);
                await this.#recordDeletedIds(deletedIds);
            }

            if (!isLocalOnly && this.#isOnline()) {
                this.syncDatas().catch(() => { });
            }
        }

        return affectedRows;
    }

    /**
     * Alias de la méthode `delete`.
     *
     * @async
     * @method deleteData
     * @param {Object} req - Paramètres de suppression.
     * @returns {Promise<number>}
     *
     * @example <caption>Exemple 1 : Supprimer une donnée</caption>
     * await tr.deleteData({ where: 'id = :id', params: { id: 4 } });
     *
     * @example <caption>Exemple 2 : Supprimer selon une condition</caption>
     * await tr.deleteData({ where: 'active = :a', params: { a: 0 } });
     */
    async deleteData(req = {}) {
        return this.delete(req);
    }

    // =========================================================================
    // Synchronisation Bidirectionnelle
    // =========================================================================

    /**
     * Active et configure la synchronisation bidirectionnelle de la table via `NDataSynchronizer`.
     * Enregistre la collection associée et attache les écouteurs `'apply'` et `'confirmed'`.
     *
     * @method enableSync
     * @param {Object} [config={}] - Configuration de synchronisation de la collection.
     * @param {string} [config.collection] - Identifiant de collection (nom de la table par défaut).
     * @param {string} [config.endpoint] - URL ou chemin d'endpoint distant (`/api/<table>` par défaut).
     * @param {string} [config.versionField='version'] - Champ de version utilisé pour la détection de conflits.
     * @param {'serverWins'|'clientWins'|'manual'|'merge'} [config.conflictStrategy='serverWins'] - Stratégie de résolution de conflits.
     * @param {Function} [config.mergeResolver] - Fonction de fusion personnalisée pour la stratégie `'merge'`.
     * @param {number} [config.batchSize=50] - Taille de lot Push.
     * @param {number} [config.pullLimit=100] - Taille de page Pull.
     * @param {number} [config.maxPages=50] - Nombre maximal de pages Pull par cycle.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la synchronisation avec endpoint personnalisé</caption>
     * tr.enableSync({ endpoint: '/sync/clients', conflictStrategy: 'serverWins' });
     *
     * @example <caption>Exemple 2 : Activer la synchronisation avec stratégie de fusion</caption>
     * tr.enableSync({
     *     endpoint: '/sync/produits',
     *     conflictStrategy: 'merge',
     *     mergeResolver: ({ clientRecord, serverRecord }) => ({ ...serverRecord, ...clientRecord })
     * });
     */
    enableSync(config = {}) {
        const cfg = NJson.isPlainObject(config) ? config : {};
        this.#syncConfig = {
            collection: NJson.getString(cfg, 'collection', '').trim() || this.#table,
            endpoint: NJson.getString(cfg, 'endpoint', '').trim() || `/api/${this.#table}`,
            primaryKey: NJson.getString(cfg, 'primaryKey', '').trim() || this.#primaryKey,
            versionField: NJson.getString(cfg, 'versionField', '').trim() || 'version',
            conflictStrategy: NJson.getString(cfg, 'conflictStrategy', 'serverWins') || 'serverWins',
            mergeResolver: typeof cfg.mergeResolver === 'function' ? cfg.mergeResolver : undefined,
            batchSize: cfg.batchSize,
            pullLimit: cfg.pullLimit,
            maxPages: cfg.maxPages,
            enabled: true
        };
        this.#syncEnabled = true;
        this.#bindSynchronizer();
        return this;
    }

    /**
     * Désactive la synchronisation via `NDataSynchronizer` pour cette table,
     * détache les écouteurs et désenregistre la collection du synchroniseur.
     *
     * @method disableSync
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver la synchronisation de la table</caption>
     * tr.disableSync();
     * console.log(tr.syncEnabled); // false
     *
     * @example <caption>Exemple 2 : Désactivation chaînée</caption>
     * tr.disableSync();
     */
    disableSync() {
        this.#unbindSynchronizer();
        this.#syncEnabled = false;
        return this;
    }

    /**
     * Lance la synchronisation bidirectionnelle des données de la table avec le serveur distant.
     * Délègue à `NDataSynchronizer` lorsque la synchronisation est activée.
     *
     * @async
     * @method syncDatas
     * @param {Object} [options={}] - Options de synchronisation.
     * @returns {Promise<boolean>} True si la synchronisation a réussi.
     *
     * @example <caption>Exemple 1 : Déclencher la synchronisation complète</caption>
     * const ok = await tr.syncDatas();
     * console.log('Synchronisé :', ok);
     *
     * @example <caption>Exemple 2 : Synchronisation avec direction ciblée</caption>
     * await tr.syncDatas({ direction: 'push' });
     */
    async syncDatas(options = {}) {
        if (!this.#isOnline() || this.#isSyncing) {
            return false;
        }

        if (this.#syncEnabled && this.synchronizer) {
            this.#isSyncing = true;
            try {
                const report = await this.synchronizer.sync(this.#getSyncCollectionId(), options);
                return Boolean(report?.ok);
            } catch (err) {
                NLog.warn(`NTableRequest.syncDatas : échec de synchronisation sur "${this.#table}".`, {
                    error: err?.message || String(err)
                });
                return false;
            } finally {
                this.#isSyncing = false;
            }
        }

        this.#isSyncing = true;
        try {
            // 1. Envoyer les suppressions locales en attente
            await this.#syncPendingDeletions();

            // 2. Envoyer les créations locales (n_local = 2) et mises à jour locales (n_local = 3)
            const pendingInserts = await this.db.sql.select(
                `SELECT * FROM \`${this.#table}\` WHERE n_local = 2`
            );
            for (const item of pendingInserts) {
                await this.#uploadLocalRecord(item, 'insert');
            }

            const pendingUpdates = await this.db.sql.select(
                `SELECT * FROM \`${this.#table}\` WHERE n_local = 3`
            );
            for (const item of pendingUpdates) {
                await this.#uploadLocalRecord(item, 'update');
            }

            return true;
        } catch (err) {
            NLog.warn(`NTableRequest.syncDatas : échec de synchronisation sur "${this.#table}".`, {
                error: err?.message || String(err)
            });
            return false;
        } finally {
            this.#isSyncing = false;
        }
    }

    // =========================================================================
    // Méthodes Internes Privées
    // =========================================================================

    /**
     * Vérifie si le mode en ligne est actif (navigateur connecté et `NRequestManager` en ligne).
     *
     * @private
     * @method #isOnline
     * @returns {boolean} `true` si la connectivité réseau est active.
     *
     * @example <caption>Exemple 1 : Vérifier avant un appel réseau</caption>
     * if (this.#isOnline()) { await this.#fetchRemote(req); }
     *
     * @example <caption>Exemple 2 : Vérifier avant synchronisation</caption>
     * if (!this.#isOnline()) return false;
     */
    #isOnline() {
        const isBrowserOnline = NEnv.isOnline;
        if (this.#request && typeof this.#request.isOnlineMode === 'function') {
            return isBrowserOnline && this.#request.isOnlineMode();
        }
        return isBrowserOnline;
    }

    /**
     * Envoie une requête réseau distante.
     *
     * @private
     * @async
     * @method #fetchRemote
     * @param {Object} payload - Charge utile de la requête.
     * @param {string} [requestCode] - Identifiant optionnel de requête.
     * @returns {Promise<any>} Données retournées par le serveur.
     *
     * @example <caption>Exemple 1 : Récupérer un enregistrement distant</caption>
     * const row = await this.#fetchRemote({ sql: 'SELECT * FROM users WHERE id = 1' });
     *
     * @example <caption>Exemple 2 : Envoyer une suppression distante</caption>
     * await this.#fetchRemote({ type: 'SYNC_DELETE', table: 'users', ids: [1, 2] });
     */
    async #fetchRemote(payload, requestCode) {
        if (this.#request && typeof this.#request.fetchRemote === 'function') {
            return this.#request.fetchRemote(payload, requestCode);
        }
        // Fallback direct sur NNetwork
        const endpoint = `/api/${this.#table}`;
        const res = await NNetwork.post(endpoint, payload);
        return res?.data ?? res;
    }

    /**
     * Enregistre les identifiants supprimés localement dans `NStorage` pour synchronisation ultérieure.
     *
     * @private
     * @async
     * @method #recordDeletedIds
     * @param {Array<any>} ids - Liste des identifiants supprimés.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Mémoriser des suppressions</caption>
     * await this.#recordDeletedIds([10, 11]);
     *
     * @example <caption>Exemple 2 : Mémoriser un identifiant unique</caption>
     * await this.#recordDeletedIds(['usr_42']);
     */
    async #recordDeletedIds(ids) {
        try {
            const key = `sync_deleted_${this.#table}`;
            const existing = NStorage.getArray(key, []);
            const updated = Array.from(new Set([...existing, ...ids]));
            NStorage.set(key, updated);
        } catch (err) {
            NLog.warn(`NTableRequest.#recordDeletedIds : échec d'enregistrement pour "${this.#table}".`, {
                error: err?.message || String(err)
            });
        }
    }

    /**
     * Envoie les suppressions locales enregistrées au serveur distant.
     *
     * @private
     * @async
     * @method #syncPendingDeletions
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Purger les suppressions en attente</caption>
     * await this.#syncPendingDeletions();
     *
     * @example <caption>Exemple 2 : Synchronisation avant envoi des insertions</caption>
     * await this.#syncPendingDeletions();
     */
    async #syncPendingDeletions() {
        const key = `sync_deleted_${this.#table}`;
        const ids = NStorage.getArray(key, []);
        if (Array.isArray(ids) && ids.length > 0) {
            try {
                await this.#fetchRemote({
                    type: 'SYNC_DELETE',
                    table: this.#table,
                    ids
                });
                NStorage.remove(key);
            } catch (err) {
                NLog.warn(`NTableRequest.#syncPendingDeletions : échec d'envoi pour "${this.#table}".`, {
                    error: err?.message || String(err)
                });
            }
        }
    }

    /**
     * Téléverse un enregistrement local vers le serveur distant.
     *
     * @private
     * @async
     * @method #uploadLocalRecord
     * @param {Object} record - Enregistrement local à envoyer.
     * @param {'insert'|'update'} action - Type d'opération distante.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Envoyer une création locale</caption>
     * await this.#uploadLocalRecord({ id: 1, name: 'Pain' }, 'insert');
     *
     * @example <caption>Exemple 2 : Envoyer une mise à jour locale</caption>
     * await this.#uploadLocalRecord({ id: 1, name: 'Pain complet' }, 'update');
     */
    async #uploadLocalRecord(record, action) {
        const payload = { ...record };
        delete payload.n_local;
        delete payload.nevent_id;

        const res = await this.#fetchRemote({
            type: action === 'insert' ? 'SYNC_INSERT' : 'SYNC_UPDATE',
            table: this.#table,
            data: payload
        });

        if (res && res[this.#primaryKey]) {
            // Mise à jour du marqueur local en "synchronisé" (n_local = 1)
            await this.db.sql.update(
                this.#table,
                { n_local: 1 },
                `\`${this.#primaryKey}\` = :id`,
                { id: res[this.#primaryKey] }
            );
        }
    }

    /**
     * Retourne l'identifiant de collection utilisé auprès de `NDataSynchronizer`.
     *
     * @private
     * @method #getSyncCollectionId
     * @returns {string} Identifiant de collection.
     *
     * @example <caption>Exemple 1 : Récupérer la collection configurée</caption>
     * const col = this.#getSyncCollectionId();
     *
     * @example <caption>Exemple 2 : Repli sur le nom de la table</caption>
     * console.log(this.#getSyncCollectionId()); // 'users'
     */
    #getSyncCollectionId() {
        return this.#syncConfig.collection || this.#table;
    }

    /**
     * Enregistre la collection auprès du `NDataSynchronizer` actif et attache les écouteurs `'apply'` et `'confirmed'`.
     *
     * @private
     * @method #bindSynchronizer
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Lier le synchroniseur lors de enableSync</caption>
     * this.#bindSynchronizer();
     *
     * @example <caption>Exemple 2 : Réattacher après changement de NRequestManager</caption>
     * this.#bindSynchronizer();
     */
    #bindSynchronizer() {
        const sync = this.synchronizer;
        if (!sync) return;

        if (this.#boundSynchronizer && this.#boundSynchronizer !== sync) {
            this.#unbindSynchronizer();
        }

        const collectionId = this.#getSyncCollectionId();
        if (collectionId) {
            sync.register(collectionId, {
                ...this.#syncConfig,
                enabled: true
            });
        }

        if (this.#boundSynchronizer !== sync) {
            this.#onSyncApply = (ev) => this.#handleSyncApply(ev);
            this.#onSyncConfirmed = (ev) => {
                this.#handleSyncConfirmed(ev).catch((err) => {
                    NLog.warn(`NTableRequest : échec de confirmation locale pour "${this.#table}".`, {
                        error: err?.message || String(err)
                    });
                });
            };
            sync.on('apply', this.#onSyncApply);
            sync.on('confirmed', this.#onSyncConfirmed);
            this.#boundSynchronizer = sync;
        }
    }

    /**
     * Détache les écouteurs et désenregistre la collection du synchroniseur lié.
     *
     * @private
     * @method #unbindSynchronizer
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détacher lors de disableSync</caption>
     * this.#unbindSynchronizer();
     *
     * @example <caption>Exemple 2 : Détacher avant destruction</caption>
     * this.#unbindSynchronizer();
     */
    #unbindSynchronizer() {
        if (!this.#boundSynchronizer) return;
        if (this.#onSyncApply) {
            this.#boundSynchronizer.off('apply', this.#onSyncApply);
        }
        if (this.#onSyncConfirmed) {
            this.#boundSynchronizer.off('confirmed', this.#onSyncConfirmed);
        }
        const collectionId = this.#getSyncCollectionId();
        if (collectionId) {
            this.#boundSynchronizer.unregister(collectionId);
        }
        this.#onSyncApply = null;
        this.#onSyncConfirmed = null;
        this.#boundSynchronizer = null;
    }

    /**
     * Applique dans la base SQL locale les changements reçus lors du Pull `NDataSynchronizer`.
     *
     * @private
     * @method #handleSyncApply
     * @param {Object} ev - Événement `'apply'` émis par `NDataSynchronizer`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Appliquer une insertion distante</caption>
     * this.#handleSyncApply({ collection: 'users', action: 'create', recordId: 1, record: { id: 1, name: 'A' } });
     *
     * @example <caption>Exemple 2 : Appliquer une suppression distante</caption>
     * this.#handleSyncApply({ collection: 'users', action: 'delete', recordId: 1 });
     */
    #handleSyncApply(ev) {
        if (!this.#syncEnabled || !ev || ev.collection !== this.#getSyncCollectionId()) {
            return;
        }

        const task = (async () => {
            if (ev.action === 'delete') {
                await this.db.sql.delete(
                    this.#table,
                    `\`${this.#primaryKey}\` = :id`,
                    { id: ev.recordId }
                );
                return;
            }

            if (NJson.isPlainObject(ev.record)) {
                const pkVal = ev.record[this.#primaryKey] ?? ev.recordId;
                const payload = { ...ev.record, n_local: 1 };
                const existing = await this.db.sql.selectOne(
                    `SELECT * FROM \`${this.#table}\` WHERE \`${this.#primaryKey}\` = :id LIMIT 1`,
                    { id: pkVal }
                );
                if (existing && existing[this.#primaryKey] !== undefined) {
                    await this.db.sql.update(
                        this.#table,
                        payload,
                        `\`${this.#primaryKey}\` = :id`,
                        { id: pkVal }
                    );
                } else {
                    await this.db.sql.insert(this.#table, payload);
                }
            }
        })();

        if (typeof ev.waitUntil === 'function') {
            ev.waitUntil(task);
        }
    }

    /**
     * Met à jour le marqueur `n_local = 1` pour les enregistrements confirmés par le serveur.
     *
     * @private
     * @async
     * @method #handleSyncConfirmed
     * @param {Object} ev - Événement `'confirmed'` émis par `NDataSynchronizer`.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Marquer des enregistrements confirmés</caption>
     * await this.#handleSyncConfirmed({ collection: 'users', confirmed: [{ action: 'create', recordId: 1 }] });
     *
     * @example <caption>Exemple 2 : Ignorer une autre collection</caption>
     * await this.#handleSyncConfirmed({ collection: 'other', confirmed: [] });
     */
    async #handleSyncConfirmed(ev) {
        if (!this.#syncEnabled || !ev || ev.collection !== this.#getSyncCollectionId()) {
            return;
        }
        const confirmed = Array.isArray(ev.confirmed) ? ev.confirmed : [];
        for (const item of confirmed) {
            if (item && item.action !== 'delete' && item.recordId !== undefined && item.recordId !== null) {
                await this.db.sql.update(
                    this.#table,
                    { n_local: 1 },
                    `\`${this.#primaryKey}\` = :id`,
                    { id: item.recordId }
                );
            }
        }
    }

    /**
     * Libère les références vers le gestionnaire parent et la base de données.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'instance NTableRequest</caption>
     * const tr = new NTableRequest({ table: 'users' });
     * tr.destroy();
     * console.log(tr.isDestroyed); // true
     *
     * @example <caption>Exemple 2 : Nettoyage après fin d'utilisation</caption>
     * if (!tr.isDestroyed) {
     *     tr.destroy();
     * }
     */
    destroy() {
        this.disableSync();
        if (this.#ownsSynchronizer && this.#synchronizer && !this.#synchronizer.isDestroyed) {
            this.#synchronizer.destroy();
        }
        this.#synchronizer = null;
        this.#request = null;
        this.#db = null;
        this.#isSyncing = false;
        super.destroy();
    }
}

export default NTableRequest;

