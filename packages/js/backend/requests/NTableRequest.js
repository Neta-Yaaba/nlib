/**
 * @file NTableRequest.js
 * @module @nlib/js-backend/requests/NTableRequest
 * @description Gestionnaire de requêtes CRUD et de synchronisation sur une table.
 * @see NActionRequest
 * @see NTableSyncEngine
 * @see NTableRequestShared
 */

import { NActionRequest } from './NActionRequest.js';
import { NEnv } from '../environment/NEnv.js';
import NJson from '../utils/NJson.js';
import NNumber from '../utils/NNumber.js';
import NStr from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NLog } from '../log/NLog.js';
import { NNetwork } from './NNetwork.js';
import { NTableSyncEngine } from './NTableSyncEngine.js';
import {
    NTableOperation,
    NDataSource,
    NSyncState,
    NJournalEventType,
    NJournalStatus,
    NTableColumn,
    NTableLocalKey,
    NTableErrorCode,
    NFileLinks
} from './NTableRequestShared.js';

export {
    NTableOperation,
    NDataSource,
    NSyncState,
    NJournalEventType,
    NJournalStatus,
    NTableColumn,
    NTableLocalKey,
    NTableErrorCode
} from './NTableRequestShared.js';

/**
 * @class NTableRequest
 * @extends NActionRequest
 * @classdesc Dépôt d'une table assurant les opérations locales, réseau et la synchronisation.
 *
 * @example <caption>Exemple 1 : lecture unitaire par clé primaire</caption>
 * const users = new NTableRequest({ table: 'users', primaryKey: 'id' });
 * const user = await users.findByPrimaryKey(42);
 *
 * @example <caption>Exemple 2 : écriture locale puis synchronisation</caption>
 * const created = await users.insert({
 *     data: { name: 'Alice' },
 *     dataSource: NDataSource.LOCAL
 * });
 *
 * @example <caption>Exemple 3 : enregistrement dans NRequest</caption>
 * manager.registerAction('users', NTableRequest, { table: 'users', primaryKey: 'id' });
 */
export class NTableRequest extends NActionRequest {

    // =========================================================================
    // Constantes privées
    // =========================================================================

    /**
     * Format d'identifiant SQL accepté pour une table ou une colonne.
     * @type {RegExp}
     * @private
     */
    static #SQL_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

    /**
     * Clés de requête réservées au traitement local.
     * @type {ReadonlyArray<string>}
     * @private
     */
    static #LOCAL_ONLY_KEYS = Object.freeze(Object.values(NTableLocalKey));

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /** @type {string} */
    #table = '';

    /** @type {string} */
    #primaryKey = 'id';

    /** @type {Object} */
    #dependencies = {};

    /** @type {Object|null} */
    #syncOptions = null;

    /** @type {boolean|null} */
    #trackSyncState = null;

    /** @type {NTableSyncEngine|null} */
    #syncEngine = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance de `NTableRequest`.
     *
     * @constructor
     * @param {Object} [options={}] - Options de configuration.
     * @param {string} [options.action] - Nom d'action associé.
     * @param {string} [options.table=''] - Nom de la table cible.
     * @param {string} [options.primaryKey='id'] - Nom de la colonne clé primaire.
     * @param {Object} [options.dependencies] - Dépendances injectées.
     * @param {Object} [options.sync] - Configuration de synchronisation.
     * @param {boolean} [options.trackSyncState] - Activation du suivi de synchronisation sur les lignes locales.
     *
     * @example <caption>Exemple 1 : table simple</caption>
     * const tr = new NTableRequest({ table: 'clients', primaryKey: 'code_client' });
     *
     * @example <caption>Exemple 2 : table synchronisée avec fichiers</caption>
     * const tr = new NTableRequest({
     *     table: 'products',
     *     sync: { fileFields: ['photo'], batchSize: 50 }
     * });
     */
    constructor(options = {}) {
        const opts = NTableRequest.#isPlainObject(options) ? options : {};
        const table = NTableRequest.#validateIdentifier(NJson.getString(opts, 'table', ''), 'table', '');
        super({ action: NJson.getString(opts, 'action', '') || table });

        this.#table = table;
        this.#primaryKey = NTableRequest.#validateIdentifier(
            NJson.getString(opts, 'primaryKey', ''),
            'primaryKey',
            'id'
        );
        const dependencies = NJson.get(opts, 'dependencies', null);
        const sync = NJson.get(opts, 'sync', null);
        this.#dependencies = NTableRequest.#isPlainObject(dependencies) ? NJson.omit(dependencies, []) : {};
        this.#syncOptions = NTableRequest.#isPlainObject(sync) ? NJson.omit(sync, []) : null;
        this.#trackSyncState = NJson.has(opts, 'trackSyncState')
            ? NJson.getBoolean(opts, 'trackSyncState', false)
            : null;
    }

    // =========================================================================
    // Accesseurs
    // =========================================================================

    /**
     * Nom de la table gérée par cette instance.
     * @type {string}
     *
     * @example <caption>Exemple 1 : consulter le nom de la table</caption>
     * console.log(tr.table);
     *
     * @example <caption>Exemple 2 : comparer le nom de table</caption>
     * if (tr.table === 'users') { console.log('Table utilisateurs'); }
     */
    get table() {
        return this.#table;
    }

    /**
     * Définit le nom de la table cible.
     * @param {string} value - Nom de la table.
     *
     * @example <caption>Exemple 1 : modifier la table</caption>
     * tr.table = 'clients';
     *
     * @example <caption>Exemple 2 : vérifier la mise à jour</caption>
     * tr.table = 'orders';
     * console.log(tr.table);
     */
    set table(value) {
        const validated = NTableRequest.#validateIdentifier(value, 'table', '');
        if (!NStr.isEmpty(validated)) {
            this.#table = validated;
        }
    }

    /**
     * Clé primaire de la table.
     * @type {string}
     *
     * @example <caption>Exemple 1 : lire la clé primaire</caption>
     * console.log(tr.primaryKey);
     *
     * @example <caption>Exemple 2 : utiliser la clé primaire</caption>
     * const key = tr.primaryKey;
     */
    get primaryKey() {
        return this.#primaryKey;
    }

    /**
     * Définit le nom de la colonne clé primaire.
     * @param {string} value - Nom de la colonne.
     *
     * @example <caption>Exemple 1 : définir une clé personnalisée</caption>
     * tr.primaryKey = 'user_id';
     *
     * @example <caption>Exemple 2 : vérifier la clé mise à jour</caption>
     * tr.primaryKey = 'code';
     * console.log(tr.primaryKey);
     */
    set primaryKey(value) {
        const validated = NTableRequest.#validateIdentifier(value, 'primaryKey', '');
        if (!NStr.isEmpty(validated)) {
            this.#primaryKey = validated;
        }
    }

    /**
     * Instance SQL locale associée.
     * @readonly
     * @type {NSql|null}
     *
     * @example <caption>Exemple 1 : accéder à l'instance SQL</caption>
     * const db = tr.sql;
     *
     * @example <caption>Exemple 2 : vérifier la disponibilité SQL</caption>
     * if (tr.sql) { console.log('SQL disponible'); }
     */
    get sql() {
        return this.#port('sql');
    }

    /**
     * Indique si une synchronisation de cette table est en cours.
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : consulter l'état de synchronisation</caption>
     * console.log(tr.isSyncing);
     *
     * @example <caption>Exemple 2 : attendre la fin d'une passe</caption>
     * if (!tr.isSyncing) { await tr.sync(); }
     */
    get isSyncing() {
        return this.#syncEngine ? this.#syncEngine.isRunning : false;
    }

    // =========================================================================
    // Exécution générale
    // =========================================================================

    /**
     * Exécute une opération sur la table selon le type de requête fourni.
     *
     * @async
     * @param {Object} [request={}] - Paramètres de la requête.
     * @returns {Promise<any>} Résultat de l'opération.
     *
     * @example <caption>Exemple 1 : sélection unique</caption>
     * const user = await tr.execute({ type: 'GET', sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     *
     * @example <caption>Exemple 2 : insertion d'un enregistrement</caption>
     * const created = await tr.execute({ type: 'INSERT', data: { name: 'Alice' } });
     */
    async execute(request = {}) {
        const operation = NTableRequest.#resolveOperation(request, NTableOperation.FIND_ONE);

        switch (operation) {
            case NTableOperation.FIND_ONE:
                return await this.findOne(request);
            case NTableOperation.FIND_MANY:
                return await this.findMany(request);
            case NTableOperation.INSERT:
            case NTableOperation.SYNC_INSERT:
                return await this.insert(request);
            case NTableOperation.UPDATE:
            case NTableOperation.SYNC_UPDATE:
                return await this.update(request);
            case NTableOperation.DELETE:
            case NTableOperation.SYNC_DELETE:
                return await this.delete(request);
            default:
                NLog.error(`NTableRequest.execute : type d'opération inconnu "${operation}".`, {
                    code: NTableErrorCode.UNKNOWN_OPERATION,
                    request
                });
                return null;
        }
    }

    // =========================================================================
    // Lectures
    // =========================================================================

    /**
     * Recherche un enregistrement unique selon la stratégie demandée.
     *
     * @async
     * @param {Object} [request={}] - Paramètres de sélection.
     * @returns {Promise<Object|null>} Enregistrement trouvé.
     *
     * @example <caption>Exemple 1 : local puis réseau</caption>
     * const row = await tr.findOne({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     *
     * @example <caption>Exemple 2 : strictement local</caption>
     * const cached = await tr.findOne({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
     */
    async findOne(request = {}) {
        const query = this.#buildQuery(request, NTableOperation.FIND_ONE);
        const sql = this.sql;
        let localRow = null;
        let journalEntry = null;

        if (sql && query.sql && !NStr.isEmpty(this.#table) && query.dataSource !== NDataSource.REMOTE) {
            localRow = (await sql.selectOne(query.sql, query.params ?? {})) ?? null;

            if (query.dataSource === NDataSource.LOCAL) {
                return localRow;
            }
            if (localRow && NTableRequest.#syncStateOf(localRow) !== NSyncState.SYNCED) {
                return localRow;
            }
        }

        let current = localRow;
        if (this.#hasPrimaryKey(localRow)) {
            journalEntry = await this.#findJournalEntry(localRow);
            const isRefreshing = journalEntry && NJson.getInt(journalEntry, 'status', -1) === NJournalStatus.IN_PROGRESS;
            if (isRefreshing && query.requestKey && this.#isOnline()) {
                current = await this.#awaitPendingRequest(query.requestKey);
            }
        } else if (query.requestKey && this.#isOnline()) {
            current = await this.#awaitPendingRequest(query.requestKey);
        }

        const isStale = journalEntry && NJson.getInt(journalEntry, 'status', -1) === NJournalStatus.PENDING;
        if ((this.#hasPrimaryKey(current) && !isStale) || !this.#isOnline()) {
            return current ?? null;
        }

        const entryId = NJson.get(journalEntry, 'id', null);
        if (entryId !== null) {
            await this.#setJournalStatus(entryId, NJournalStatus.IN_PROGRESS);
        }
        const remoteRow = await this.#fetchRemote(query.remotePayload, query.requestKey);

        if (this.#hasPrimaryKey(remoteRow)) {
            const recordId = NJson.get(remoteRow, this.#primaryKey, null);
            if (await this.#isPendingDelete(recordId)) {
                if (entryId !== null) await this.#setJournalStatus(entryId, NJournalStatus.DONE);
                return null;
            }
            const stored = await this.#persistRemoteRecord(remoteRow);
            if (entryId !== null) await this.#setJournalStatus(entryId, NJournalStatus.DONE);
            return stored;
        }

        if (entryId !== null) {
            await this.#setJournalStatus(entryId, NJournalStatus.PENDING);
        }
        return localRow ?? remoteRow ?? null;
    }

    /**
     * Recherche un enregistrement par sa clé primaire.
     *
     * @async
     * @param {string|number} primaryKeyValue - Valeur de la clé primaire.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<Object|null>} Enregistrement trouvé.
     *
     * @example <caption>Exemple 1 : recherche par identifiant</caption>
     * const product = await tr.findByPrimaryKey('PRD-998');
     *
     * @example <caption>Exemple 2 : recherche locale uniquement</caption>
     * const cached = await tr.findByPrimaryKey(42, { dataSource: NDataSource.LOCAL });
     */
    async findByPrimaryKey(primaryKeyValue, options = {}) {
        if (!this.#hasValidTable()) {
            return null;
        }
        return await this.findOne({
            ...(NTableRequest.#isPlainObject(options) ? options : {}),
            type: NTableOperation.FIND_ONE,
            [this.#primaryKey]: primaryKeyValue,
            [NTableLocalKey.SQL]: `SELECT * FROM ${this.#quotedTable} WHERE ${this.#quotedKey} = :id LIMIT 1`,
            [NTableLocalKey.PARAMS]: { id: primaryKeyValue },
            [NTableLocalKey.REQUEST_KEY]: `${this.#table}_${this.#primaryKey}_${primaryKeyValue}`
        });
    }

    /**
     * Recherche une liste d'enregistrements selon la stratégie demandée.
     *
     * @async
     * @param {Object} [request={}] - Paramètres de sélection multiple.
     * @returns {Promise<NTableListResult>} Résultat paginé de la sélection.
     *
     * @example <caption>Exemple 1 : liste paginée</caption>
     * const page = await tr.findMany({ sql: 'SELECT * FROM users ORDER BY id DESC LIMIT 10 OFFSET 0' });
     * console.log(page.items, page.total);
     *
     * @example <caption>Exemple 2 : strictement local</caption>
     * const page = await tr.findMany({ sql: 'SELECT id, name FROM users', dataSource: NDataSource.LOCAL });
     */
    async findMany(request = {}) {
        const query = this.#buildQuery(request, NTableOperation.FIND_MANY);

        if (query.dataSource !== NDataSource.LOCAL && this.#isOnline()) {
            const remote = await this.#fetchRemote(query.remotePayload, query.requestKey);
            const result = NTableRequest.#toListResult(remote, NDataSource.REMOTE);
            if (result) return result;
        }

        if (query.dataSource === NDataSource.REMOTE) {
            return NTableRequest.#emptyList(NDataSource.REMOTE);
        }
        return await this.#findManyLocal(query);
    }

    // =========================================================================
    // Écritures
    // =========================================================================

    /**
     * Insère un enregistrement dans la table.
     *
     * @async
     * @param {Object} [request={}] - Paramètres d'insertion.
     * @returns {Promise<Object|null>} Enregistrement inséré.
     *
     * @example <caption>Exemple 1 : insertion hors-ligne</caption>
     * const created = await tr.insert({ data: { name: 'Pain de campagne', price: 250 }, dataSource: NDataSource.LOCAL });
     *
     * @example <caption>Exemple 2 : insertion via le réseau</caption>
     * const created = await tr.insert({ data: { name: 'Pain complet', price: 300 } });
     */
    async insert(request = {}) {
        const query = this.#buildQuery(request, NTableOperation.INSERT);
        if (query.dataSource === NDataSource.LOCAL) {
            return await this.#insertLocal(query);
        }
        return await this.#writeRemote(query);
    }

    /**
     * Met à jour des enregistrements de la table.
     *
     * @async
     * @param {Object} [request={}] - Paramètres de mise à jour.
     * @returns {Promise<Object|null>} Enregistrement mis à jour.
     *
     * @example <caption>Exemple 1 : mise à jour hors-ligne</caption>
     * const updated = await tr.update({ data: { price: 300 }, where: 'id = :id', params: { id: 5 }, dataSource: NDataSource.LOCAL });
     *
     * @example <caption>Exemple 2 : mise à jour via le réseau</caption>
     * const updated = await tr.update({ data: { price: 320 }, where: 'id = :id', params: { id: 5 } });
     */
    async update(request = {}) {
        const query = this.#buildQuery(request, NTableOperation.UPDATE);
        if (query.dataSource === NDataSource.LOCAL) {
            return await this.#updateLocal(query);
        }
        return await this.#writeRemote(query);
    }

    /**
     * Supprime des enregistrements de la table.
     *
     * @async
     * @param {Object} [request={}] - Paramètres de suppression.
     * @returns {Promise<NTableDeleteResult|null>} Résultat de la suppression.
     *
     * @example <caption>Exemple 1 : suppression hors-ligne</caption>
     * const deleted = await tr.delete({ where: 'id = :id', params: { id: 10 }, dataSource: NDataSource.LOCAL });
     *
     * @example <caption>Exemple 2 : suppression via le réseau</caption>
     * const deleted = await tr.delete({ where: 'id = :id', params: { id: 10 }, id: 10 });
     */
    async delete(request = {}) {
        const query = this.#buildQuery(request, NTableOperation.DELETE);
        if (query.dataSource === NDataSource.LOCAL) {
            return await this.#deleteLocal(query);
        }
        return await this.#deleteRemote(query);
    }

    // =========================================================================
    // Synchronisation & cycle de vie
    // =========================================================================

    /**
     * Synchronise les données de la table avec le serveur.
     *
     * @async
     * @param {Object} [request={}] - Paramètres transmis à la synchronisation.
     * @returns {Promise<boolean>} Résultat de la synchronisation.
     *
     * @example <caption>Exemple 1 : synchronisation complète</caption>
     * const ok = await tr.sync();
     *
     * @example <caption>Exemple 2 : synchronisation ciblée par identifiants</caption>
     * const ok = await tr.sync({ listId: ['1', '2'] });
     */
    async sync(request = {}) {
        return await this.#getSyncEngine().run(request);
    }

    /**
     * Diffuse une notification de modification au gestionnaire de requêtes.
     *
     * @param {Object} record - Données modifiées à diffuser.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : notifier un enregistrement</caption>
     * tr.notifyChange({ id: 1, name: 'Alice' });
     *
     * @example <caption>Exemple 2 : notifier une suppression</caption>
     * tr.notifyChange({ id: [1, 2], data: [] });
     */
    notifyChange(record) {
        const manager = this.request();
        if (manager && typeof manager.toNewEvent === 'function') {
            manager.toNewEvent(record);
        }
    }

    /**
     * Libère les ressources de l'instance.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : libération explicite</caption>
     * tr.destroy();
     *
     * @example <caption>Exemple 2 : libération en fin de cycle</caption>
     * if (tr) { tr.destroy(); }
     */
    destroy() {
        if (this.#syncEngine) {
            this.#syncEngine.dispose();
            this.#syncEngine = null;
        }
        this.#dependencies = {};
        super.destroy();
    }

    // =========================================================================
    // Alias dépréciés (compatibilité avec l'ancien code)
    // =========================================================================

    /**
     * @deprecated Utiliser {@link NTableRequest#findOne}.
     * @param {Object} [request={}] - Paramètres de sélection.
     * @returns {Promise<Object|null>} Enregistrement trouvé.
     * @example <caption>Exemple 1 : lecture par SQL</caption>
     * const row = await tr.get({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     * @example <caption>Exemple 2 : lecture locale</caption>
     * const row = await tr.get({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
     */
    async get(request = {}) { return await this.findOne(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#findOne}.
     * @param {Object} [request={}] - Paramètres de sélection.
     * @returns {Promise<Object|null>} Enregistrement trouvé.
     * @example <caption>Exemple 1 : lecture unitaire</caption>
     * const row = await tr.getData({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
     * @example <caption>Exemple 2 : lecture locale</caption>
     * const row = await tr.getData({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
     */
    async getData(request = {}) { return await this.findOne(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#findByPrimaryKey}.
     * @param {string|number} primaryKeyValue - Valeur de la clé primaire.
     * @returns {Promise<Object|null>} Enregistrement trouvé.
     * @example <caption>Exemple 1 : recherche par entier</caption>
     * const row = await tr.getDataByPrimaryKey(1);
     * @example <caption>Exemple 2 : recherche par code</caption>
     * const row = await tr.getDataByPrimaryKey('PRD-1');
     */
    async getDataByPrimaryKey(primaryKeyValue) { return await this.findByPrimaryKey(primaryKeyValue); }

    /**
     * @deprecated Utiliser {@link NTableRequest#findMany}.
     * @param {Object} [request={}] - Paramètres de sélection multiple.
     * @returns {Promise<NTableListResult>} Résultat paginé.
     * @example <caption>Exemple 1 : liste complète</caption>
     * const page = await tr.gets({ sql: 'SELECT * FROM users' });
     * @example <caption>Exemple 2 : liste locale</caption>
     * const page = await tr.gets({ sql: 'SELECT * FROM users', dataSource: NDataSource.LOCAL });
     */
    async gets(request = {}) { return await this.findMany(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#findMany}.
     * @param {Object} [request={}] - Paramètres de sélection multiple.
     * @returns {Promise<NTableListResult>} Résultat paginé.
     * @example <caption>Exemple 1 : sélection multiple</caption>
     * const page = await tr.getDatas({ sql: 'SELECT * FROM users' });
     * @example <caption>Exemple 2 : sélection locale</caption>
     * const page = await tr.getDatas({ sql: 'SELECT * FROM users', dataSource: NDataSource.LOCAL });
     */
    async getDatas(request = {}) { return await this.findMany(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#insert}.
     * @param {Object} [request={}] - Paramètres d'insertion.
     * @returns {Promise<Object|null>} Enregistrement inséré.
     * @example <caption>Exemple 1 : insertion réseau</caption>
     * const created = await tr.insertData({ data: { name: 'Alice' } });
     * @example <caption>Exemple 2 : insertion locale</caption>
     * const created = await tr.insertData({ data: { name: 'Alice' }, dataSource: NDataSource.LOCAL });
     */
    async insertData(request = {}) { return await this.insert(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#update}.
     * @param {Object} [request={}] - Paramètres de mise à jour.
     * @returns {Promise<Object|null>} Enregistrement mis à jour.
     * @example <caption>Exemple 1 : mise à jour réseau</caption>
     * const updated = await tr.updateData({ data: { name: 'Bob' } });
     * @example <caption>Exemple 2 : mise à jour locale</caption>
     * const updated = await tr.updateData({ data: { name: 'Bob' }, where: 'id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
     */
    async updateData(request = {}) { return await this.update(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#delete}.
     * @param {Object} [request={}] - Paramètres de suppression.
     * @returns {Promise<NTableDeleteResult|null>} Résultat de suppression.
     * @example <caption>Exemple 1 : suppression réseau</caption>
     * const res = await tr.deleteData({ id: 1 });
     * @example <caption>Exemple 2 : suppression locale</caption>
     * const res = await tr.deleteData({ where: 'id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
     */
    async deleteData(request = {}) { return await this.delete(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#sync}.
     * @param {Object} [request={}] - Paramètres de synchronisation.
     * @returns {Promise<boolean>} Résultat de la synchronisation.
     * @example <caption>Exemple 1 : synchronisation complète</caption>
     * const ok = await tr.syncDatas();
     * @example <caption>Exemple 2 : synchronisation ciblée</caption>
     * const ok = await tr.syncDatas({ listId: ['1'] });
     */
    async syncDatas(request = {}) { return await this.sync(request); }

    /**
     * @deprecated Utiliser {@link NTableRequest#notifyChange}.
     * @param {Object} record - Enregistrement modifié.
     * @returns {void}
     * @example <caption>Exemple 1 : notifier un objet</caption>
     * tr.toNewEvent({ id: 1 });
     * @example <caption>Exemple 2 : notifier une suppression</caption>
     * tr.toNewEvent({ id: [1], data: [] });
     */
    toNewEvent(record) { return this.notifyChange(record); }

    // =========================================================================
    // Construction et normalisation des requêtes
    // =========================================================================

    /**
     * Construit la requête normalisée.
     *
     * @private
     * @param {Object} request - Requête brute.
     * @param {string} fallbackOperation - Opération par défaut.
     * @returns {NTableQuery} Requête normalisée.
     *
     * @example <caption>Exemple 1 : requête de lecture</caption>
     * // const query = this.#buildQuery({ sql: 'SELECT * FROM users' }, NTableOperation.FIND_MANY);
     *
     * @example <caption>Exemple 2 : requête d'insertion</caption>
     * // const query = this.#buildQuery({ data: { name: 'Alice' } }, NTableOperation.INSERT);
     */
    #buildQuery(request, fallbackOperation) {
        const source = NTableRequest.#isPlainObject(request) ? request : {};
        const operation = NTableRequest.#resolveOperation(source, fallbackOperation);

        const params = NJson.get(source, NTableLocalKey.PARAMS, null);
        const countParams = NJson.get(source, NTableLocalKey.COUNT_PARAMS, null);
        const data = NJson.get(source, 'data', null);
        const files = NJson.get(source, NTableLocalKey.FILES, null);
        const fileFields = NJson.get(source, 'fileFields', null)
            ?? NJson.get(this.#syncInfo(), 'fileFields', null)
            ?? null;
        const asList = NJson.getBoolean(source, 'asList', false);

        const remotePayload = NTableRequest.#stripLocalKeys(source);
        if (!NTableRequest.#hasValidType(NJson.get(remotePayload, 'type', null))) {
            NJson.set(remotePayload, 'type', operation);
        }

        return Object.freeze({
            operation,
            dataSource: NTableRequest.#resolveDataSource(source),
            sql: NJson.getString(source, NTableLocalKey.SQL, ''),
            params,
            countSql: NJson.getString(source, NTableLocalKey.COUNT_SQL, ''),
            countParams,
            where: NJson.getString(source, NTableLocalKey.WHERE, ''),
            data: NTableRequest.#isPlainObject(data) ? data : null,
            requestKey: NJson.getString(source, NTableLocalKey.REQUEST_KEY, ''),
            asList,
            fileFields: NArray.isArray(fileFields) ? fileFields : null,
            files: NArray.isArray(files) ? files : null,
            remotePayload
        });
    }

    /**
     * Détermine la source de données demandée par la requête.
     * @private
     * @param {Object} request - Requête brute.
     * @returns {string} Valeur de `NDataSource`.
     *
     * @example <caption>Exemple 1 : source locale</caption>
     * // NTableRequest.#resolveDataSource({ dataSource: 'local' });
     *
     * @example <caption>Exemple 2 : source par défaut</caption>
     * // NTableRequest.#resolveDataSource({});
     */
    static #resolveDataSource(request) {
        const explicit = NStr.trim(NJson.getString(request, NTableLocalKey.DATA_SOURCE, ''));
        if (Object.values(NDataSource).includes(explicit)) {
            return explicit;
        }
        return NDataSource.AUTO;
    }

    /**
     * Extrait le type d'opération normalisé depuis `type`.
     * @private
     * @param {Object} request - Requête brute.
     * @param {string} fallback - Valeur par défaut.
     * @returns {string} Opération.
     *
     * @example <caption>Exemple 1 : type en chaîne</caption>
     * // NTableRequest.#resolveOperation({ type: 'GET' }, NTableOperation.FIND_ONE);
     *
     * @example <caption>Exemple 2 : type en tableau</caption>
     * // NTableRequest.#resolveOperation({ type: ['INSERT', 'users'] }, NTableOperation.FIND_ONE);
     */
    static #resolveOperation(request, fallback) {
        if (!NTableRequest.#isPlainObject(request)) return fallback;
        const raw = NJson.get(request, 'type', null);
        if (NStr.isString(raw)) {
            return NStr.toUpper(NStr.trim(raw)) || fallback;
        }
        if (NArray.isArray(raw)) {
            const knownOperations = Object.values(NTableOperation);
            let firstText = '';
            for (const item of raw) {
                if (!NStr.isString(item)) continue;
                const clean = NStr.toUpper(NStr.trim(item));
                if (NStr.isEmpty(clean)) continue;
                if (!firstText) firstText = clean;
                if (knownOperations.includes(clean)) return clean;
            }
            return firstText || fallback;
        }
        return fallback;
    }

    /**
     * Vérifie que la valeur de `type` est une chaîne ou un tableau valide.
     * @private
     * @param {any} value - Valeur de `type`.
     * @returns {boolean} Résultat du contrôle.
     *
     * @example <caption>Exemple 1 : contrôle d'une chaîne</caption>
     * // NTableRequest.#hasValidType('GET');
     *
     * @example <caption>Exemple 2 : contrôle d'un tableau</caption>
     * // NTableRequest.#hasValidType(['GET', 'users']);
     */
    static #hasValidType(value) {
        if (NStr.isString(value)) {
            return !NStr.isEmpty(NStr.trim(value));
        }
        return NArray.isArray(value) && value.length > 0;
    }

    /**
     * Extrait la charge utile réseau de la requête.
     * @private
     * @param {Object} request - Requête brute.
     * @returns {Object} Charge utile réseau.
     *
     * @example <caption>Exemple 1 : filtrer les clés locales</caption>
     * // NTableRequest.#stripLocalKeys({ type: 'GET', sql: 'SELECT 1' });
     *
     * @example <caption>Exemple 2 : requête simple</caption>
     * // NTableRequest.#stripLocalKeys({ type: 'INSERT', data: { name: 'Alice' } });
     */
    static #stripLocalKeys(request) {
        return NJson.omit(request, NTableRequest.#LOCAL_ONLY_KEYS);
    }

    // =========================================================================
    // Lectures locales
    // =========================================================================

    /**
     * Exécute une sélection multiple dans la base locale.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<NTableListResult>} Résultat paginé local.
     *
     * @example <caption>Exemple 1 : sélection locale complète</caption>
     * // await this.#findManyLocal(query);
     *
     * @example <caption>Exemple 2 : sélection locale avec comptage</caption>
     * // await this.#findManyLocal(pagedQuery);
     */
    async #findManyLocal(query) {
        const sql = this.sql;
        if (!sql || !query.sql || !this.#hasValidTable()) {
            return NTableRequest.#emptyList(NDataSource.LOCAL);
        }

        const params = query.params ?? [];
        const rows = query.asList
            ? await sql.selectAsList(query.sql, params)
            : await sql.select(query.sql, params);
        const items = NArray.isArray(rows) ? rows : [];

        const countSql = query.countSql || `SELECT COUNT(${this.#quotedKey}) AS total FROM ${this.#quotedTable}`;
        const countParams = query.countSql ? (query.countParams ?? params) : [];
        const countRow = await sql.selectOne(countSql, countParams);
        const total = countRow
            ? NNumber.toInt(NJson.get(countRow, 'total', null) ?? NJson.get(countRow, 'countAll', null), items.length)
            : items.length;

        return {
            items,
            total,
            tableTotal: NNumber.toInt(await sql.countRows(this.#table), 0),
            isUpToDate: query.dataSource === NDataSource.LOCAL || !this.#isOnline(),
            origin: NDataSource.LOCAL
        };
    }

    /**
     * Convertit une réponse serveur en résultat de liste normalisé.
     * @private
     * @param {any} raw - Réponse brute.
     * @param {string} origin - Valeur de `NDataSource`.
     * @returns {NTableListResult|null} Résultat de liste.
     *
     * @example <caption>Exemple 1 : réponse paginée</caption>
     * // NTableRequest.#toListResult({ items: [], total: 0 }, NDataSource.REMOTE);
     *
     * @example <caption>Exemple 2 : réponse sous forme de tableau</caption>
     * // NTableRequest.#toListResult([{ id: 1 }], NDataSource.REMOTE);
     */
    static #toListResult(raw, origin) {
        if (!raw) return null;
        const items = NArray.isArray(raw)
            ? raw
            : (NJson.get(raw, 'items', null) ?? NJson.get(raw, 'dataList', null));
        if (!NArray.isArray(items)) return null;
        return {
            items,
            total: NNumber.toInt(NJson.get(raw, 'total', null) ?? NJson.get(raw, 'countAll', null), items.length),
            tableTotal: NNumber.toInt(NJson.get(raw, 'tableTotal', null) ?? NJson.get(raw, 'totalRows', null), items.length),
            isUpToDate: true,
            origin
        };
    }

    /**
     * Construit un résultat de liste vide.
     * @private
     * @param {string} origin - Valeur de `NDataSource`.
     * @returns {NTableListResult} Résultat vide.
     *
     * @example <caption>Exemple 1 : repli local</caption>
     * // NTableRequest.#emptyList(NDataSource.LOCAL);
     *
     * @example <caption>Exemple 2 : repli réseau</caption>
     * // NTableRequest.#emptyList(NDataSource.REMOTE);
     */
    static #emptyList(origin) {
        return { items: [], total: 0, tableTotal: 0, isUpToDate: false, origin };
    }

    // =========================================================================
    // Écritures locales (mode hors-ligne)
    // =========================================================================

    /**
     * Insère un enregistrement en base locale.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<Object|null>} Enregistrement inséré.
     *
     * @example <caption>Exemple 1 : insertion locale simple</caption>
     * // await this.#insertLocal(query);
     *
     * @example <caption>Exemple 2 : insertion locale avec fichiers</caption>
     * // await this.#insertLocal(fileQuery);
     */
    async #insertLocal(query) {
        if (!this.#hasValidTable()) return null;
        if (!query.data) {
            NLog.error('NTableRequest.insert : le champ data est obligatoire.', {
                code: NTableErrorCode.INVALID_DATA,
                request: query
            });
            return null;
        }
        const sql = this.sql;
        if (!sql) return null;

        const record = NJson.omit(query.data, []);
        await this.#reconcileFileFields(record, query.fileFields, query.files);
        if (this.#tracksSyncState()) {
            NJson.set(record, NTableColumn.SYNC_STATE, NSyncState.PENDING_INSERT);
        }

        const insertedId = await sql.insert(this.#table, record);
        if (insertedId === null || insertedId === undefined || insertedId === false) {
            return null;
        }

        const primaryKeyValue = NJson.has(record, this.#primaryKey)
            ? NJson.get(record, this.#primaryKey, null)
            : insertedId;
        const saved = (await this.#findRowByKey(sql, primaryKeyValue))
            ?? NJson.set(NJson.omit(record, []), this.#primaryKey, primaryKeyValue);
        await this.#recordJournal({
            recordId: NJson.has(saved, this.#primaryKey) ? NJson.get(saved, this.#primaryKey, primaryKeyValue) : primaryKeyValue,
            type: NJournalEventType.INSERT
        });
        this.#scheduleSync();
        this.notifyChange(saved);
        return saved;
    }

    /**
     * Met à jour un enregistrement en base locale.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<Object|null>} Enregistrement mis à jour.
     *
     * @example <caption>Exemple 1 : mise à jour locale simple</caption>
     * // await this.#updateLocal(query);
     *
     * @example <caption>Exemple 2 : mise à jour locale avec fichiers</caption>
     * // await this.#updateLocal(fileQuery);
     */
    async #updateLocal(query) {
        if (!this.#hasValidTable()) return null;
        if (!query.data || !query.where) {
            NLog.error('NTableRequest.update : data et where sont obligatoires.', {
                code: NTableErrorCode.INVALID_UPDATE_REQUEST,
                request: query
            });
            return null;
        }
        const sql = this.sql;
        if (!sql) return null;

        const previous = await sql.selectOne(
            `SELECT * FROM ${this.#quotedTable} WHERE ${query.where} LIMIT 1`,
            query.params ?? {}
        );
        if (!this.#hasPrimaryKey(previous)) return null;

        const recordId = NJson.get(previous, this.#primaryKey, null);
        const changes = NJson.omit(query.data, []);
        await this.#reconcileFileFields(changes, query.fileFields, query.files, previous);

        if (this.#tracksSyncState()) {
            NJson.set(
                changes,
                NTableColumn.SYNC_STATE,
                NTableRequest.#syncStateOf(previous) === NSyncState.PENDING_INSERT
                    ? NSyncState.PENDING_INSERT
                    : NSyncState.PENDING_UPDATE
            );
        }

        const affectedRows = await sql.update(this.#table, changes, `${this.#quotedKey} = :id`, { id: recordId });
        if (!(affectedRows > 0)) return null;

        const updated = await this.#findRowByKey(sql, recordId);
        if (!this.#hasPrimaryKey(updated)) return null;

        await this.#recordJournal({ recordId, type: NJournalEventType.UPDATE, before: previous, after: updated });
        await this.#releaseFileLinks(previous, query.fileFields, updated);
        this.#scheduleSync();
        this.notifyChange(updated);
        return updated;
    }

    /**
     * Supprime des enregistrements en base locale.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<NTableDeleteResult|null>} Résultat de suppression.
     *
     * @example <caption>Exemple 1 : suppression locale simple</caption>
     * // await this.#deleteLocal(query);
     *
     * @example <caption>Exemple 2 : suppression locale avec fichiers</caption>
     * // await this.#deleteLocal(fileQuery);
     */
    async #deleteLocal(query) {
        if (!this.#hasValidTable()) return null;
        if (!query.where) {
            NLog.error('NTableRequest.delete : la clause where est obligatoire.', {
                code: NTableErrorCode.INVALID_DELETE_REQUEST,
                request: query
            });
            return null;
        }
        const sql = this.sql;
        if (!sql) return null;

        const rows = await sql.select(
            `SELECT * FROM ${this.#quotedTable} WHERE ${query.where}`,
            query.params ?? {}
        );

        const deletedIds = [];
        const deletedRows = [];
        const serverPendingDeleteIds = [];
        for (const row of NArray.isArray(rows) ? rows : []) {
            const recordId = NJson.get(row, this.#primaryKey, null);
            if (recordId === null || recordId === undefined) continue;

            const syncState = NTableRequest.#syncStateOf(row);
            const affectedRows = await sql.delete(this.#table, `${this.#quotedKey} = :id`, { id: recordId });
            if (!(affectedRows > 0)) continue;

            deletedIds.push(recordId);
            deletedRows.push(row);
            if (syncState !== NSyncState.PENDING_INSERT) {
                serverPendingDeleteIds.push(recordId);
            }
            await this.#recordJournal({ recordId, type: NJournalEventType.DELETE, before: row, after: null });
            await this.#releaseFileLinks(row, query.fileFields);
        }

        if (deletedIds.length === 0) return null;

        if (this.#syncInfo() && serverPendingDeleteIds.length > 0) {
            const syncStore = this.#port('syncStore');
            if (syncStore) await syncStore.addPendingDeletes(this.#table, serverPendingDeleteIds);
        }

        const result = { [this.#primaryKey]: deletedIds, data: deletedRows };
        this.#scheduleSync();
        this.notifyChange(result);
        return result;
    }

    // =========================================================================
    // Écritures réseau
    // =========================================================================

    /**
     * Envoie une insertion ou mise à jour au serveur et persiste la réponse.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<Object|null>} Enregistrement persisté.
     *
     * @example <caption>Exemple 1 : écriture distante</caption>
     * // await this.#writeRemote(query);
     *
     * @example <caption>Exemple 2 : écriture distante avec fichiers</caption>
     * // await this.#writeRemote(fileQuery);
     */
    async #writeRemote(query) {
        if (!this.#isOnline()) return null;

        const response = await this.#fetchRemote(query.remotePayload, '', query.files);
        if (!this.#hasPrimaryKey(response)) {
            return response ?? null;
        }

        const stored = await this.#persistRemoteRecord(response);
        await this.#completeJournalEntry(NJson.get(stored, this.#primaryKey, null), NJournalStatus.DONE);
        this.notifyChange(stored);
        return stored;
    }

    /**
     * Supprime des enregistrements sur le serveur puis en base locale.
     * @private
     * @param {NTableQuery} query - Requête normalisée.
     * @returns {Promise<Object|null>} Réponse serveur.
     *
     * @example <caption>Exemple 1 : suppression distante standard</caption>
     * // await this.#deleteRemote(query);
     *
     * @example <caption>Exemple 2 : confirmation de suppression synchronisée</caption>
     * // await this.#deleteRemote(syncDeleteQuery);
     */
    async #deleteRemote(query) {
        if (!this.#isOnline()) return null;

        const response = await this.#fetchRemote(query.remotePayload);
        if (!this.#hasPrimaryKey(response)) {
            return response ?? null;
        }

        const deletedIds = NTableRequest.#toArray(NJson.get(response, this.#primaryKey, null));
        for (const recordId of deletedIds) {
            await this.#completeJournalEntry(recordId, NJournalStatus.DELETED);
        }

        const sql = this.sql;
        if (sql && query.operation !== NTableOperation.SYNC_DELETE) {
            for (const recordId of deletedIds) {
                await sql.delete(this.#table, `${this.#quotedKey} = :id`, { id: recordId });
            }
        }

        this.notifyChange(response);
        return response;
    }

    // =========================================================================
    // Fichiers liés aux enregistrements (comptage de références)
    // =========================================================================

    /**
     * Prépare et normalise les colonnes de fichiers avant une écriture locale.
     * @private
     * @param {Object} record - Données à écrire.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @param {Array|null} uploads - Fichiers fournis avec la requête.
     * @param {Object|null} [previousRow=null] - Ligne avant modification.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : réconcilier à l'insertion</caption>
     * // await this.#reconcileFileFields(record, ['photo'], uploads);
     *
     * @example <caption>Exemple 2 : réconcilier à la mise à jour</caption>
     * // await this.#reconcileFileFields(changes, ['photo'], uploads, previousRow);
     */
    async #reconcileFileFields(record, fileFields, uploads, previousRow = null) {
        if (!fileFields) return;
        const fileStore = this.#port('fileStore');

        for (const field of fileFields) {
            if (!NJson.has(record, field)) continue;

            const previousLinks = new Set(NFileLinks.split(NJson.get(previousRow, field, null)));
            const resolved = [];

            for (const link of NFileLinks.split(NJson.get(record, field, null))) {
                let storedName = fileStore ? await NTableRequest.#saveUploadedFile(fileStore, link, uploads) : '';
                if (!storedName) {
                    const isNewReference = !previousLinks.has(link);
                    if (fileStore && isNewReference && await fileStore.has(link)) {
                        await fileStore.retain(link);
                    }
                    storedName = link;
                }
                resolved.push(storedName);
            }
            NJson.set(record, field, NFileLinks.join(resolved));
        }
    }

    /**
     * Enregistre dans le stockage local le fichier associé au lien donné.
     * @private
     * @param {Object} fileStore - Stockage de fichiers.
     * @param {string} link - Lien recherché.
     * @param {Array|null} uploads - Fichiers fournis avec la requête.
     * @returns {Promise<string>} Nom stocké.
     *
     * @example <caption>Exemple 1 : sauvegarder un upload correspondant</caption>
     * // await NTableRequest.#saveUploadedFile(fileStore, 'blob://1', uploads);
     *
     * @example <caption>Exemple 2 : appel avec liste vide</caption>
     * // await NTableRequest.#saveUploadedFile(fileStore, 'a.png', []);
     */
    static async #saveUploadedFile(fileStore, link, uploads) {
        if (!NArray.isArray(uploads)) return '';
        const upload = uploads.find((item) => NJson.getString(item, 'url', '') === link);
        const file = NJson.get(upload, 'file', null);
        if (!file) return '';
        const fileName = NJson.getString(file, 'name', '') || NJson.getString(upload, 'name', '');
        const isBrowserFile = (typeof File !== 'undefined' && file instanceof File)
            || (typeof Blob !== 'undefined' && file instanceof Blob);
        const isNodeFile = NJson.isNJson(file) && !NStr.isEmpty(fileName);
        if (!isBrowserFile && !isNodeFile) return '';
        return (await fileStore.save(fileName, file)) || '';
    }

    /**
     * Retire une référence sur les fichiers détachés de la ligne.
     * @private
     * @param {Object} previousRow - Ligne avant modification ou suppression.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @param {Object|null} [currentRow=null] - Ligne après modification.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : libérer à la suppression</caption>
     * // await this.#releaseFileLinks(oldRow, ['photo']);
     *
     * @example <caption>Exemple 2 : libérer après mise à jour</caption>
     * // await this.#releaseFileLinks(oldRow, ['photo'], newRow);
     */
    async #releaseFileLinks(previousRow, fileFields, currentRow = null) {
        const fileStore = this.#port('fileStore');
        if (!fileStore || !fileFields) return;

        for (const field of fileFields) {
            const keptLinks = new Set(NFileLinks.split(NJson.get(currentRow, field, null)));
            for (const link of NFileLinks.split(NJson.get(previousRow, field, null))) {
                if (!keptLinks.has(link)) {
                    await fileStore.release(link);
                }
            }
        }
    }

    // =========================================================================
    // Journal d'événements
    // =========================================================================

    /**
     * Recherche la dernière entrée du journal associée à une ligne locale.
     * @private
     * @param {Object} row - Ligne locale.
     * @returns {Promise<NJournalEntry|null>} Entrée du journal trouvée.
     *
     * @example <caption>Exemple 1 : rechercher l'entrée d'une ligne</caption>
     * // await this.#findJournalEntry({ id: 1, nevent_id: 4 });
     *
     * @example <caption>Exemple 2 : ligne initiale</caption>
     * // await this.#findJournalEntry({ id: 2 });
     */
    async #findJournalEntry(row) {
        const journal = this.#port('journal');
        if (!journal || typeof journal.findLastEntry !== 'function') return null;
        const entry = await journal.findLastEntry({
            afterId: NJson.getInt(row, NTableColumn.JOURNAL_ID, 0),
            table: this.#table,
            recordId: NJson.get(row, this.#primaryKey, null)
        });
        return NJson.has(entry, 'id') && NJson.get(entry, 'id', null) !== null ? entry : null;
    }

    /**
     * Ajoute une entrée dans le journal d'événements.
     * @private
     * @param {Object} entry - Données de l'entrée.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : journaliser une insertion</caption>
     * // await this.#recordJournal({ recordId: 1, type: NJournalEventType.INSERT });
     *
     * @example <caption>Exemple 2 : journaliser une suppression</caption>
     * // await this.#recordJournal({ recordId: 1, type: NJournalEventType.DELETE });
     */
    async #recordJournal(entry) {
        const journal = this.#port('journal');
        if (!journal || typeof journal.record !== 'function') return;
        await journal.record({ table: this.#table, status: NJournalStatus.DONE, ...entry });
    }

    /**
     * Met à jour le statut d'une entrée du journal.
     * @private
     * @param {number} entryId - Identifiant de l'entrée.
     * @param {number} status - Valeur de `NJournalStatus`.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : marquer en cours</caption>
     * // await this.#setJournalStatus(5, NJournalStatus.IN_PROGRESS);
     *
     * @example <caption>Exemple 2 : marquer traité</caption>
     * // await this.#setJournalStatus(5, NJournalStatus.DONE);
     */
    async #setJournalStatus(entryId, status) {
        const journal = this.#port('journal');
        if (journal && typeof journal.setStatus === 'function') {
            await journal.setStatus(entryId, status);
        }
    }

    /**
     * Met à jour le statut de la dernière entrée associée à un enregistrement distant.
     * @private
     * @param {string|number} recordId - Identifiant de la ligne.
     * @param {number} status - Valeur de `NJournalStatus`.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : finaliser une insertion distante</caption>
     * // await this.#completeJournalEntry(1, NJournalStatus.DONE);
     *
     * @example <caption>Exemple 2 : confirmer une suppression distante</caption>
     * // await this.#completeJournalEntry(1, NJournalStatus.DELETED);
     */
    async #completeJournalEntry(recordId, status) {
        const journal = this.#port('journal');
        if (!journal || typeof journal.findLastEntry !== 'function') return;
        const entry = await journal.findLastEntry({
            afterId: journal.previousLastId,
            table: this.#table,
            recordId
        });
        const entryId = NJson.get(entry, 'id', null);
        if (entryId !== null && typeof journal.setStatus === 'function') {
            await journal.setStatus(entryId, status);
        }
    }

    // =========================================================================
    // Persistance locale d'un enregistrement serveur
    // =========================================================================

    /**
     * Enregistre en base locale une ligne reçue du serveur.
     * @private
     * @param {Object} record - Ligne reçue du serveur.
     * @returns {Promise<Object>} Ligne persistée.
     *
     * @example <caption>Exemple 1 : persister un enregistrement reçu</caption>
     * // await this.#persistRemoteRecord({ id: 1, name: 'Alice' });
     *
     * @example <caption>Exemple 2 : mettre à jour une ligne existante</caption>
     * // await this.#persistRemoteRecord({ id: 1, name: 'Alice Mod' });
     */
    async #persistRemoteRecord(record) {
        const journal = this.#port('journal');
        const stored = NJson.omit(record, []);
        if (this.#tracksSyncState()) {
            NJson.set(stored, NTableColumn.JOURNAL_ID, journal ? journal.lastId : 0);
            NJson.set(stored, NTableColumn.SYNC_STATE, NSyncState.SYNCED);
        }

        const sql = this.sql;
        if (!sql || !this.#hasPrimaryKey(stored) || !this.#hasValidTable()) return stored;

        const recordId = NJson.get(stored, this.#primaryKey, null);
        const existing = await this.#findRowByKey(sql, recordId);
        if (this.#hasPrimaryKey(existing)) {
            await sql.update(this.#table, stored, `${this.#quotedKey} = :id`, { id: recordId });
        } else {
            await sql.insert(this.#table, stored);
        }
        return stored;
    }

    /**
     * Recherche une ligne locale par sa clé primaire.
     * @private
     * @param {NSql} sql - Instance SQL.
     * @param {string|number} recordId - Valeur de la clé primaire.
     * @returns {Promise<Object|null>} Ligne trouvée.
     *
     * @example <caption>Exemple 1 : rechercher par identifiant numérique</caption>
     * // await this.#findRowByKey(sql, 42);
     *
     * @example <caption>Exemple 2 : rechercher par code</caption>
     * // await this.#findRowByKey(sql, 'PRD-998');
     */
    async #findRowByKey(sql, recordId) {
        const row = await sql.selectOne(
            `SELECT * FROM ${this.#quotedTable} WHERE ${this.#quotedKey} = :id LIMIT 1`,
            { id: recordId }
        );
        return row ?? null;
    }

    // =========================================================================
    // Réseau & connectivité
    // =========================================================================

    /**
     * Exécute l'appel réseau vers la passerelle ou via `NNetwork.post`.
     *
     * @private
     * @param {Object} payload - Charge utile.
     * @param {string} [requestKey] - Identifiant de dédoublonnage.
     * @param {Array|null} [files] - Fichiers à téléverser.
     * @returns {Promise<any>} Données du serveur.
     *
     * @example <caption>Exemple 1 : appel réseau simple</caption>
     * // await this.#fetchRemote({ type: 'GET' });
     *
     * @example <caption>Exemple 2 : appel avec fichiers</caption>
     * // await this.#fetchRemote({ type: 'INSERT', data: {} }, 'req_1', files);
     */
    async #fetchRemote(payload, requestKey = '', files = null) {
        try {
            const gateway = this.#gateway();
            if (gateway && typeof gateway.fetchRemote === 'function') {
                return await gateway.fetchRemote(payload, requestKey || undefined, files || undefined);
            }
            if (!this.#hasValidTable()) {
                return null;
            }
            let body = payload;
            if (NArray.isArray(files) && files.length > 0 && typeof FormData !== 'undefined') {
                const formData = new FormData();
                formData.append('data', NJson.stringify(payload));
                for (const item of files) {
                    if (item && item.file) {
                        formData.append('file', item.file, item.name || item.file.name || 'file');
                    }
                }
                body = formData;
            }
            const response = await NNetwork.post({ url: `/api/${this.#table}`, body });
            return response && response.status ? response.data : null;
        } catch (error) {
            NLog.error(`NTableRequest : requête réseau échouée (${this.#table}).`, {
                code: NTableErrorCode.REMOTE_REQUEST_FAILED,
                table: this.#table,
                error
            });
            return null;
        }
    }

    /**
     * Attend le résultat d'une requête réseau déjà en cours.
     * @private
     * @param {string} requestKey - Identifiant de la requête.
     * @returns {Promise<any>} Résultat de la requête attendue.
     *
     * @example <caption>Exemple 1 : attendre une lecture unitaire</caption>
     * // await this.#awaitPendingRequest('users_id_1');
     *
     * @example <caption>Exemple 2 : appel générique</caption>
     * // await this.#awaitPendingRequest('sync_key');
     */
    async #awaitPendingRequest(requestKey) {
        const gateway = this.#gateway();
        if (!gateway || typeof gateway.hasPendingRequest !== 'function' || !gateway.hasPendingRequest(requestKey)) {
            return null;
        }
        try {
            return (await gateway.awaitPendingRequest(requestKey)) ?? null;
        } catch {
            return null;
        }
    }

    /**
     * Vérifie que la connectivité réseau est active.
     * @private
     * @returns {boolean} État de la connectivité.
     *
     * @example <caption>Exemple 1 : contrôler la connexion</caption>
     * // const online = this.#isOnline();
     *
     * @example <caption>Exemple 2 : conditionner un appel réseau</caption>
     * // if (this.#isOnline()) { ... }
     */
    #isOnline() {
        if (!NEnv.isOnline) return false;
        const gateway = this.#gateway();
        return gateway && typeof gateway.isOnlineMode === 'function' ? Boolean(gateway.isOnlineMode()) : true;
    }

    /**
     * Retourne la passerelle réseau configurée.
     * @private
     * @returns {NRemoteGateway|null} Passerelle réseau.
     *
     * @example <caption>Exemple 1 : obtenir la passerelle</caption>
     * // const gw = this.#gateway();
     *
     * @example <caption>Exemple 2 : vérifier sa présence</caption>
     * // if (this.#gateway()) { ... }
     */
    #gateway() {
        return NJson.get(this.#dependencies, 'remote', null) ?? this.request() ?? null;
    }

    // =========================================================================
    // Synchronisation (composition)
    // =========================================================================

    /**
     * Crée et configure à la demande le moteur de synchronisation.
     * @private
     * @returns {NTableSyncEngine} Instance du moteur.
     *
     * @example <caption>Exemple 1 : obtenir le moteur</caption>
     * // const engine = this.#getSyncEngine();
     *
     * @example <caption>Exemple 2 : lancer via le moteur</caption>
     * // await this.#getSyncEngine().run();
     */
    #getSyncEngine() {
        if (!this.#syncEngine) {
            const owner = this;
            const options = this.#syncOptions ?? {};
            this.#syncEngine = new NTableSyncEngine({
                batchSize: NJson.get(options, 'batchSize', undefined),
                throttleMs: NJson.get(options, 'throttleMs', undefined),
                prefetchDelayMs: NJson.get(options, 'prefetchDelayMs', undefined),
                context: {
                    get table() { return owner.#table; },
                    get primaryKey() { return owner.#primaryKey; },
                    repository: owner,
                    getPorts: () => ({
                        sql: owner.sql,
                        journal: owner.#port('journal'),
                        syncStore: owner.#port('syncStore'),
                        fileStore: owner.#port('fileStore')
                    }),
                    getSyncInfo: () => owner.#syncInfo(),
                    isOnline: () => owner.#isOnline(),
                    fetchRemote: (payload, requestCode, files) => owner.#fetchRemote(payload, requestCode, files),
                    persistRemoteRecord: (record) => owner.#persistRemoteRecord(record),
                    notifySynced: () => {
                        const gateway = owner.#gateway();
                        if (gateway && typeof gateway.notifyTableSynced === 'function') {
                            gateway.notifyTableSynced(owner.#table);
                        }
                    }
                }
            });
        }
        return this.#syncEngine;
    }

    /**
     * Déclenche une synchronisation en arrière-plan.
     * @private
     * @returns {void}
     *
     * @example <caption>Exemple 1 : planifier après insertion</caption>
     * // this.#scheduleSync();
     *
     * @example <caption>Exemple 2 : planifier après suppression</caption>
     * // this.#scheduleSync();
     */
    #scheduleSync() {
        if (!this.#syncInfo()) return;
        this.sync().catch((error) => {
            NLog.error(`NTableRequest : synchronisation en arrière-plan échouée (${this.#table}).`, {
                code: NTableErrorCode.BACKGROUND_SYNC_FAILED,
                table: this.#table,
                error
            });
        });
    }

    /**
     * Retourne la configuration de synchronisation de la table.
     * @private
     * @returns {{fileFields?: Array<string>}|null} Configuration de synchronisation.
     *
     * @example <caption>Exemple 1 : consulter la configuration</caption>
     * // const info = this.#syncInfo();
     *
     * @example <caption>Exemple 2 : vérifier les champs fichiers</caption>
     * // const fields = this.#syncInfo()?.fileFields;
     */
    #syncInfo() {
        if (this.#syncOptions) return this.#syncOptions;
        const manager = this.request();
        if (manager && typeof manager.getSyncTableInfo === 'function') {
            return manager.getSyncTableInfo(this.#table) ?? null;
        }
        return null;
    }

    /**
     * Indique si les colonnes de suivi de synchronisation sont alimentées.
     * @private
     * @returns {boolean} État du suivi de synchronisation.
     *
     * @example <caption>Exemple 1 : vérifier l'activation</caption>
     * // if (this.#tracksSyncState()) { ... }
     *
     * @example <caption>Exemple 2 : journaliser l'état</caption>
     * // console.log(this.#tracksSyncState());
     */
    #tracksSyncState() {
        return this.#trackSyncState ?? Boolean(this.#port('journal'));
    }

    // =========================================================================
    // Utilitaires privés
    // =========================================================================

    /**
     * Résout une dépendance injectée ou fournie par le gestionnaire.
     *
     * @private
     * @param {'sql'|'journal'|'syncStore'|'fileStore'} name - Nom de la dépendance.
     * @returns {any|null} Dépendance résolue.
     *
     * @example <caption>Exemple 1 : obtenir le journal</caption>
     * // const journal = this.#port('journal');
     *
     * @example <caption>Exemple 2 : obtenir le stockage de fichiers</caption>
     * // const store = this.#port('fileStore');
     */
    #port(name) {
        const injected = NJson.get(this.#dependencies, name, null);
        if (injected !== null) return injected;

        const manager = this.request();
        if (!manager) return null;
        const candidate = manager[name];
        return typeof candidate === 'function' ? (candidate.call(manager) ?? null) : (candidate ?? null);
    }

    /**
     * Vérifie si la suppression de l'enregistrement est en file d'attente.
     * @private
     * @param {string|number} recordId - Identifiant de ligne.
     * @returns {Promise<boolean>} Résultat du contrôle.
     *
     * @example <caption>Exemple 1 : vérifier un entier</caption>
     * // await this.#isPendingDelete(42);
     *
     * @example <caption>Exemple 2 : vérifier une chaîne</caption>
     * // await this.#isPendingDelete('PRD-998');
     */
    async #isPendingDelete(recordId) {
        const syncStore = this.#port('syncStore');
        if (!syncStore) return false;
        if (typeof syncStore.hasPendingDelete === 'function') {
            return Boolean(await syncStore.hasPendingDelete(this.#table, recordId));
        }
        const pending = await syncStore.getPendingDeletes(this.#table);
        return NArray.isArray(pending)
            && pending.some((id) => id === recordId || NStr.equals(String(id), String(recordId)));
    }

    /**
     * Vérifie que l'objet contient la clé primaire de la table.
     * @private
     * @param {any} row - Valeur à tester.
     * @returns {boolean} Résultat du contrôle.
     *
     * @example <caption>Exemple 1 : objet valide</caption>
     * // this.#hasPrimaryKey({ id: 1 });
     *
     * @example <caption>Exemple 2 : objet incomplet</caption>
     * // this.#hasPrimaryKey({ name: 'Alice' });
     */
    #hasPrimaryKey(row) {
        return NTableRequest.#isPlainObject(row) && NJson.has(row, this.#primaryKey);
    }

    /**
     * Retourne le nom de la table échappé pour SQL.
     * @private
     * @returns {string} Nom de table protégé.
     *
     * @example <caption>Exemple 1 : lire la table protégée</caption>
     * // const sqlTable = this.#quotedTable;
     *
     * @example <caption>Exemple 2 : composer une requête</caption>
     * // const q = `SELECT * FROM ${this.#quotedTable}`;
     */
    get #quotedTable() {
        return `\`${this.#table}\``;
    }

    /**
     * Retourne le nom de la clé primaire échappé pour SQL.
     * @private
     * @returns {string} Clé primaire protégée.
     *
     * @example <caption>Exemple 1 : lire la clé protégée</caption>
     * // const sqlKey = this.#quotedKey;
     *
     * @example <caption>Exemple 2 : composer une condition</caption>
     * // const cond = `${this.#quotedKey} = :id`;
     */
    get #quotedKey() {
        return `\`${this.#primaryKey}\``;
    }

    /**
     * Retourne l'état de synchronisation d'une ligne locale.
     * @private
     * @param {Object} row - Ligne locale.
     * @returns {number} Valeur de `NSyncState`.
     *
     * @example <caption>Exemple 1 : lire l'état d'une ligne</caption>
     * // NTableRequest.#syncStateOf({ n_local: 2 });
     *
     * @example <caption>Exemple 2 : ligne synchronisée</caption>
     * // NTableRequest.#syncStateOf({ n_local: 1 });
     */
    static #syncStateOf(row) {
        return NJson.getInt(row, NTableColumn.SYNC_STATE, 0);
    }

    /**
     * Normalise une valeur scalaire ou un tableau en tableau.
     * @private
     * @param {any} value - Valeur source.
     * @returns {Array<any>} Tableau normalisé.
     *
     * @example <caption>Exemple 1 : valeur unique</caption>
     * // NTableRequest.#toArray(42);
     *
     * @example <caption>Exemple 2 : tableau existant</caption>
     * // NTableRequest.#toArray([1, 2]);
     */
    static #toArray(value) {
        if (NArray.isArray(value)) return value;
        return value === null || value === undefined ? [] : [value];
    }

    /**
     * Vérifie que la valeur est un objet JSON simple.
     * @private
     * @param {any} value - Valeur à inspecter.
     * @returns {boolean} Résultat du contrôle.
     *
     * @example <caption>Exemple 1 : objet simple</caption>
     * // NTableRequest.#isPlainObject({ id: 1 });
     *
     * @example 2 : tableau JSON</caption>
     * // NTableRequest.#isPlainObject([1, 2]);
     */
    static #isPlainObject(value) {
        return NJson.isNJson(value) && !NArray.isArray(value);
    }

    /**
     * Vérifie que le nom de table est renseigné.
     * @private
     * @returns {boolean} Indique si la table est définie.
     *
     * @example <caption>Exemple 1 : contrôle avant lecture</caption>
     * // if (!this.#hasValidTable()) return null;
     *
     * @example <caption>Exemple 2 : contrôle avant écriture</caption>
     * // if (this.#hasValidTable()) { ... }
     */
    #hasValidTable() {
        if (!NStr.isEmpty(this.#table)) return true;
        NLog.error('NTableRequest : le nom de la table est obligatoire.', {
            code: NTableErrorCode.INVALID_DATA
        });
        return false;
    }

    /**
     * Valide un identifiant SQL.
     * @private
     * @param {string} value - Valeur à contrôler.
     * @param {string} label - Libellé pour le message d'erreur.
     * @param {string} [fallback=''] - Valeur de repli.
     * @returns {string} Valeur validée ou valeur de repli.
     *
     * @example <caption>Exemple 1 : identifiant valide</caption>
     * // NTableRequest.#validateIdentifier('users', 'table', '');
     *
     * @example <caption>Exemple 2 : identifiant avec repli</caption>
     * // NTableRequest.#validateIdentifier('id', 'primaryKey', 'id');
     */
    static #validateIdentifier(value, label, fallback = '') {
        const clean = NStr.isString(value) ? NStr.trim(value) : '';
        if (NStr.isEmpty(clean)) {
            return fallback;
        }
        if (!NTableRequest.#SQL_IDENTIFIER.test(clean)) {
            NLog.error(`NTableRequest : ${label} invalide "${clean}".`, {
                code: NTableErrorCode.INVALID_DATA,
                label,
                value: clean
            });
            return fallback;
        }
        return clean;
    }
}

export default NTableRequest;
