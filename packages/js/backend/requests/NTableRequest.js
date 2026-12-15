/**
 * @file NTableRequest.js
 * @module @nlib/js-backend/requests/NTableRequest
 * @description Gestionnaire de requêtes CRUD et de synchronisation pour une table SQL.
 * @see NActionRequest
 * @see NNetwork
 * @see NJournal
 * @see NFile
 * @see NCache
 */

import { NCache } from "../cache/NCache.js";
import { NConfig } from "../config/NConfig.js";
import { NEnv } from "../environment/NEnv.js";
import { NFile } from "../filesystem/NFile.js";
import { NJournal } from "../log/NJournal.js";
import { NLog } from "../log/NLog.js";
import { NArray } from "../utils/NArray.js";
import { NJson } from "../utils/NJson.js";
import { NNumber } from "../utils/NNumber.js";
import { NStr } from "../utils/NStr.js";
import { NActionRequest } from "./NActionRequest.js";
import { NNetwork } from "./NNetwork.js";

/**
 * @class NTableRequest
 * @extends NActionRequest
 * @classdesc Gestionnaire des opérations de lecture, écriture et synchronisation d'une table.
 *
 * @example <caption>Exemple 1 : Créer un gestionnaire de table</caption>
 * const usersReq = NTableRequest.create({ table: 'users', primaryKey: 'id', isSync: true });
 *
 * @example <caption>Exemple 2 : Lire une ligne par clé primaire</caption>
 * const user = await usersReq.getRowByPrimaryKey(1);
 * console.log(user);
 *
 * @example <caption>Exemple 3 : Exécuter une action CRUD</caption>
 * const created = await usersReq.execute({ type: 'insertRow', data: { name: 'Ada' } });
 * console.log(created);
 */
export class NTableRequest extends NActionRequest {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Nom de la table cible.
     * @type {string|null}
     * @private
     */
    #table = null;

    /**
     * Nom de la colonne clé primaire.
     * @type {string|null}
     * @private
     */
    #primaryKey = null;

    /**
     * Indicateur d'exécution d'une synchronisation.
     * @type {boolean}
     * @private
     */
    #isSyncing = false;

    /**
     * Indicateur d'activation de la synchronisation automatique.
     * @type {boolean}
     * @private
     */
    #isSync = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance de gestionnaire de table.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Configuration minimale</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Configuration avec synchronisation</caption>
     * const req = NTableRequest.create({ table: 'orders', primaryKey: 'id', isSync: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la configuration de la table et de la synchronisation.
     *
     * @method init
     * @protected
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @param {string} [options.table] - Nom de la table cible.
     * @param {string} [options.primaryKey] - Nom de la colonne clé primaire.
     * @param {boolean} [options.isSync=false] - Activation de la synchronisation.
     * @param {string} [options.action] - Nom d'action associé.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomTableRequest extends NTableRequest {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create() avec options</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id', isSync: true });
     */
    init(options = {}) {
        const opts = NJson.isPlainObject(options) ? { ...options } : {};
        const table = NJson.getString(opts, 'table', null);
        if (!NJson.has(opts, 'action')) {
            NJson.set(opts, 'action', table);
        }
        super.init(opts);
        this.#table = table;
        this.#primaryKey = NJson.getString(opts, 'primaryKey', null);
        this.#isSync = NJson.getBoolean(opts, 'isSync', false);
    }

    // =========================================================================
    // Getters
    // =========================================================================

    /**
     * Retourne le nom de la table cible.
     *
     * @readonly
     * @type {string|null}
     *
     * @example <caption>Exemple 1 : Lire le nom de la table</caption>
     * console.log(tableReq.table);
     *
     * @example <caption>Exemple 2 : Vérifier la table configurée</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id' });
     * console.log(req.table); // 'users'
     */
    get table() {
        return this.#table;
    }

    /**
     * Retourne le nom de la clé primaire.
     *
     * @readonly
     * @type {string|null}
     *
     * @example <caption>Exemple 1 : Lire la clé primaire</caption>
     * console.log(tableReq.primaryKey);
     *
     * @example <caption>Exemple 2 : Vérifier la clé primaire configurée</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id' });
     * console.log(req.primaryKey); // 'id'
     */
    get primaryKey() {
        return this.#primaryKey;
    }

    /**
     * Retourne l'état d'activation de la synchronisation.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Consulter l'état de synchronisation</caption>
     * console.log(tableReq.isSync);
     *
     * @example <caption>Exemple 2 : Vérifier la synchronisation configurée</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id', isSync: true });
     * console.log(req.isSync); // true
     */
    get isSync() {
        return this.#isSync;
    }

    // =========================================================================
    // Exécution & Opérations CRUD
    // =========================================================================

    /**
     * Exécute l'opération CRUD correspondant au type de requête demandé.
     *
     * @async
     * @method execute
     * @param {Object} [req={}] - Paramètres de la requête.
     * @param {string|{ type?: string }} [req.type] - Type d'opération à exécuter.
     * @returns {Promise<any>} Résultat de l'opération exécutée.
     *
     * @example <caption>Exemple 1 : Récupérer une liste de lignes</caption>
     * const list = await tableReq.execute({ type: 'getRows', sql: 'SELECT * FROM users' });
     *
     * @example <caption>Exemple 2 : Insérer une ligne</caption>
     * const row = await tableReq.execute({ type: 'insertRow', data: { name: 'Ada' } });
     */
    async execute(req = {}) {
        let type = NJson.getObject(req, 'type', null);
        if (!type) {
            type = NJson.getString(req, 'type');
        } else {
            type = NJson.getString(type, 'type');
        }


        if (NStr.equals(type, 'getRow')) {
            return await this.getRow(req);
        }
        else if (NStr.equals(type, 'getRows')) {
            return await this.getRows(req);
        }
        else if (NStr.equals(type, "insertRow")) {
            return await this.insertRow(req);
        }
        else if (NStr.equals(type, "updateRow")) {
            return await this.updateRow(req);
        }
        else if (NStr.equals(type, "deleteRow")) {
            return await this.deleteRow(req);
        }
        return super.execute(req);
    }

    /**
     * Récupère un enregistrement unique depuis le stockage local ou le serveur.
     *
     * @async
     * @method get
     * @param {Object} req - Paramètres de la requête de lecture.
     * @returns {Promise<Object|null>} Enregistrement trouvé ou `null`.
     *
     * @example <caption>Exemple 1 : Lire une ligne en base locale</caption>
     * const row = await tableReq.get({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Lire une ligne avec synchronisation serveur</caption>
     * const row = await tableReq.get({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, id: 1 });
     */
    async get(req) {
        let result = null;

        const isLocal = NJson.getBoolean(req, 'isLocal', false);
        const requestCode = NJson.getString(req, 'requestCode', null);
        const sql = NJson.getString(req, 'sql', null);
        const params = NJson.getObject(req, 'params', null);
        NJson.remove(req, 'sql');
        NJson.remove(req, 'params');
        NJson.remove(req, 'requestCode');
        NJson.remove(req, 'isLocal');

        let rowJournal = null;
        let id = null;
        if (sql) {
            result = await this.sqlDb().selectOne(sql, params);
            if (isLocal) {
                return result;
            }
            if (NJson.has(result, this.primaryKey)) {
                id = NJson.get(result, this.primaryKey, '');
                rowJournal = await NJournal.get(this.table, id);
                if (NJson.getBoolean(rowJournal, 'isLocal', false)) {
                    return result;
                }
            }
        }

        if ((!NJson.has(result, this.primaryKey) || !NJson.getBoolean(rowJournal, 'isSynchronized', false)) && (NEnv.isOnline || NEnv.isLocalServer())) {
            if (requestCode) {
                if (this.hasListener('first_' + requestCode)) {
                    return new Promise(resolve => {
                        const cb = (ev) => {
                            resolve(ev.row);
                            this.off(requestCode, cb);
                        };
                        this.on(requestCode, cb);
                    });
                }
                const cb = () => {
                    this.off('first_' + requestCode, cb);
                }
                this.on('first_' + requestCode, cb);
            }
            let res = await NNetwork.post({ body: req });
            if (NJson.has(res, ['data', this.primaryKey])) {
                res = NJson.getObject(res, 'data');
                if (this.isSync) {
                    const actionR = this.request()?.getActionRegistry(this.action);
                    if (NJson.has(actionR, ['options', 'fileFields'])) {
                        await this.downloadRowFiles(res, NJson.getArray(actionR, ['options', 'fileFields'], null));
                    }
                }
                id = NJson.get(res, this.primaryKey, '');
                const oldData = await this.sqlDb().selectOne('SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1', { id: id });
                if (NJson.has(oldData, this.primaryKey)) {
                    await this.sqlDb().update(this.table, res, this.primaryKey + "=:id", { id: id });
                }
                else {
                    await this.sqlDb().insert(this.table, res);
                }
                rowJournal = await NJournal.get(this.table, id);
                if (rowJournal) {
                    NJson.set(rowJournal, 'isSynchronized', true);
                    await NJournal.update(rowJournal);
                } else {
                    await NJournal.record(await NJournal.buildJournal({
                        table: this.table,
                        recordId: id,
                        isSynchronized: true
                    }, this.table, id));
                }
                result = res;
            } else if (!res) {
                NLog.error('NTableRequest.get : échec de récupération distante.', {
                    table: this.table
                });
            }
            if (requestCode) {
                this.emit(requestCode, { row: result });
                this.emit('first_' + requestCode, { row: result });
            }
        }
        return result;
    };

    /**
     * Récupère une ligne unique de la table.
     *
     * @async
     * @method getRow
     * @param {Object} req - Paramètres de la requête de lecture.
     * @returns {Promise<Object|null>} Enregistrement trouvé ou `null`.
     *
     * @example <caption>Exemple 1 : Lire une ligne locale</caption>
     * const row = await tableReq.getRow({ sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Lire une ligne distante</caption>
     * const row = await tableReq.getRow({ id: 1 });
     */
    async getRow(req) {
        return this.get(req);
    };

    /**
     * Récupère une ligne à partir de la valeur de sa clé primaire.
     *
     * @async
     * @method getRowByPrimaryKey
     * @param {string|number} primaryKeyValue - Valeur de la clé primaire.
     * @returns {Promise<Object|null>} Enregistrement correspondant ou `null`.
     *
     * @example <caption>Exemple 1 : Lire par identifiant numérique</caption>
     * const user = await tableReq.getRowByPrimaryKey(42);
     *
     * @example <caption>Exemple 2 : Lire par identifiant textuel</caption>
     * const item = await tableReq.getRowByPrimaryKey('USR_01');
     */
    async getRowByPrimaryKey(primaryKeyValue) {
        const req = {
            type: {
                table: this.table,
                type: 'getRow'
            }
        };
        NJson.set(req, this.primaryKey, primaryKeyValue);
        NJson.set(req, 'sql', 'SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id');
        NJson.set(req, 'params', { id: primaryKeyValue });
        NJson.set(req, 'requestCode', this.table + '_' + this.primaryKey + '_' + primaryKeyValue);
        return await this.get(req);
    };

    /**
     * Récupère une liste d'enregistrements depuis le stockage local ou le serveur.
     *
     * @async
     * @method gets
     * @param {Object} req - Paramètres de la requête de liste.
     * @returns {Promise<Object|null>} Résultat contenant la liste et les compteurs éventuels.
     *
     * @example <caption>Exemple 1 : Lister les lignes locales</caption>
     * const res = await tableReq.gets({ sql: 'SELECT * FROM users', isLocal: true });
     *
     * @example <caption>Exemple 2 : Lister les lignes depuis le serveur</caption>
     * const res = await tableReq.gets({ limit: 20, offset: 0 });
     */
    async gets(req) {
        let result = null;

        const isLocal = NJson.getBoolean(req, 'isLocal', false);
        const sql = NJson.getString(req, 'sql', null);
        const params = NJson.getObject(req, 'params', null);
        let sqlCount = NJson.getString(req, 'sqlCount', null);
        let paramsCount = NJson.getObject(req, 'paramsCount', params);
        NJson.remove(req, 'sql');
        NJson.remove(req, 'params');
        NJson.remove(req, 'sqlCount');
        NJson.remove(req, 'paramsCount');
        NJson.remove(req, 'isLocal');

        if (!isLocal && (NEnv.isOnline || NEnv.isLocalServer())) {
            const res = await NNetwork.post({ body: req });
            if (NJson.has(res, ['data', 'dataList'])) {
                result = {};
                NJson.set(result, 'dataList', NJson.getArray(res, ['data', 'dataList']));
                NJson.set(result, "isUpdated", true);
            } else if (!res) {
                NLog.error('NTableRequest.gets : échec de récupération de la liste distante.', {
                    table: this.table
                });
            }
        }
        else if (sql) {
            let res;
            if (NJson.getBoolean(req, 'asList', true)) {
                res = await this.sqlDb().selectAsList(sql, params);
            }
            else {
                res = await this.sqlDb().select(sql, params);
            }
            const dataList = NArray.isArray(res) ? res : (NJson.has(res, 'data') ? NJson.getObject(res, 'data') : null);
            if (dataList !== null) {
                result = {};
                NJson.set(result, 'dataList', dataList);
                if (isLocal) {
                    NJson.set(result, "isUpdated", true);
                }
                if (!sqlCount) {
                    sqlCount = 'SELECT COUNT(' + this.primaryKey + ') AS countAll FROM ' + this.table;
                    paramsCount = [];
                }
                if (sqlCount) {
                    const resCount = await this.sqlDb().selectOne(sqlCount, paramsCount);
                    NJson.forEach(resCount, (value) => {
                        NJson.set(result, 'countAll', value);
                        return false;
                    });
                }
                const totalRows = await this.sqlDb().countRows(this.table);
                NJson.set(result, "countTotalRows", totalRows);
            }
        }
        return result;
    };

    /**
     * Récupère plusieurs lignes de la table.
     *
     * @async
     * @method getRows
     * @param {Object} req - Paramètres de la requête de liste.
     * @returns {Promise<Object|null>} Résultat contenant la liste des lignes.
     *
     * @example <caption>Exemple 1 : Lire toutes les lignes locales</caption>
     * const res = await tableReq.getRows({ sql: 'SELECT * FROM users', isLocal: true });
     *
     * @example <caption>Exemple 2 : Lire une page de résultats distante</caption>
     * const res = await tableReq.getRows({ limit: 10 });
     */
    async getRows(req) {
        return this.gets(req);
    };

    /**
     * Insère un enregistrement et ses fichiers associés en local ou sur le serveur.
     *
     * @async
     * @method insert
     * @param {Object} req - Paramètres de l'insertion.
     * @returns {Promise<Object|null>} Enregistrement inséré ou `null`.
     *
     * @example <caption>Exemple 1 : Insérer une ligne localement</caption>
     * const row = await tableReq.insert({ data: { name: 'Ada' }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Insérer une ligne sur le serveur</caption>
     * const row = await tableReq.insert({ data: { name: 'Ada' } });
     */
    async insert(req) {
        let result = null;
        const isLocal = NJson.getBoolean(req, 'isLocal', false);
        const files = NJson.getArray(req, 'files', null);
        NJson.remove(req, 'files');
        NJson.remove(req, 'isLocal');

        const uploadDir = NConfig.getString('uploadDir', '');
        const uploadUrl = NConfig.getString('uploadUrl', NNetwork.baseUrl + "/file/upload");
        const fileFields = NJson.getArray(req, 'fileFields', null);

        if (isLocal) {
            const data = NJson.getObject(req, 'data', null);
            if (data) {
                if (fileFields) {
                    const uploadDir = NConfig.getString('uploadDir', '');
                    for (let i = 0; i < fileFields.length; i++) {
                        const field = fileFields[i];
                        if (NJson.has(data, field)) {
                            let newVal = null;
                            let val = NJson.get(data, field, null);
                            if (NStr.isString(val)) {
                                val = NStr.split(val, ',');
                            }
                            if (NArray.isArray(val)) {
                                await NArray.forEachAsync(val, async (v, i) => {
                                    let newV = null;
                                    if (files) {
                                        await NArray.forEachAsync(files, async (v1, i1) => {
                                            if (NStr.equals(v, v1.url)) {
                                                if (v1.file instanceof File) {
                                                    newV = await NFile.write(uploadDir + '/' + v1.name, v1.file, { autoRename: true });
                                                    if (newV) {
                                                        newV = newV.name;
                                                    }
                                                    return false;
                                                }
                                            }
                                        });
                                    }
                                    if (!newV) {
                                        const sFile = await NFile.readBlob(uploadDir + '/' + v);
                                        if (sFile) {
                                            newV = await NFile.write(uploadDir + '/' + NFile.getFileName(sFile), sFile, { autoRename: true });
                                            if (newV) {
                                                newV = newV.name;
                                            }
                                        } else {
                                            newV = v;
                                        }
                                    }
                                    if (newV) {
                                        if (!newVal) {
                                            newVal = '';
                                        }
                                        else {
                                            newVal += ',';
                                        }
                                        newVal += newV;
                                    }
                                });
                            }
                            if (!newVal) {
                                newVal = '';
                            }
                            NJson.set(data, field, newVal);
                        }
                    }
                }
                const id = await this.sqlDb().insert(this.table, data);
                if (NStr.isString(id) || NNumber.isNumber(id)) {
                    result = await this.sqlDb().selectOne('SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1', { id: id });
                    if (NJson.has(result, this.primaryKey)) {
                        await NJournal.record(await NJournal.buildJournal({
                            table: this.table,
                            type: 'insert',
                            recordId: id,
                            isSynchronized: true,
                            isLocal: true
                        }, this.table, id));
                        if (this.isSync) {
                            this.sync({ fileFields: fileFields });
                        }
                    }
                }
            }
        }
        else if (NEnv.isOnline || NEnv.isLocalServer()) {
            const netRes = await NNetwork.postWithFiles({ body: req, files });
            let res = NJson.has(netRes, 'files') && NJson.has(netRes, 'data')
                ? NJson.getObject(netRes, 'data')
                : netRes;
            if (NJson.has(res, ['data', this.primaryKey])) {
                res = NJson.getObject(res, 'data');
                const id = NJson.get(res, this.primaryKey, '');
                result = res;
                if (this.isSync) {
                    await this.downloadRowFiles(res, fileFields);
                }
                const oldData = await this.sqlDb().selectOne('SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1', { id: id });
                if (NJson.has(oldData, this.primaryKey)) {
                    await this.sqlDb().update(this.table, result, this.primaryKey + "=:id", { id: id });
                } else {
                    await this.sqlDb().insert(this.table, result);
                }
                if (fileFields && oldData) {
                    for (let i = 0; i < fileFields.length; i++) {
                        const field = fileFields[i];
                        const oldFieldVal = NJson.getString(oldData, field, '');
                        const newFieldVal = NJson.getString(result, field, '');
                        if (!NStr.equals(oldFieldVal, newFieldVal)) {
                            const oldList = NStr.split(oldFieldVal, ',');
                            await NArray.forEachAsync(oldList, async (link) => {
                                if (link && !NStr.contains(',' + newFieldVal + ',', ',' + link + ',')) {
                                    await NFile.delete(uploadDir + '/' + link);
                                    if (uploadUrl) {
                                        await NCache.delete(uploadUrl + '/' + link);
                                    }
                                }
                            });
                        }
                    }
                }
                await NJournal.record(await NJournal.buildJournal({
                    table: this.table,
                    type: 'insert',
                    recordId: id,
                    isSynchronized: true,
                    isLocal: false
                }, this.table, id));
            } else {
                NLog.error('NTableRequest.insert : échec de l\'insertion distante.', {
                    table: this.table,
                    response: res
                });
            }
        }
        return result;
    };

    /**
     * Insère une ligne dans la table.
     *
     * @async
     * @method insertRow
     * @param {Object} req - Paramètres de l'insertion.
     * @returns {Promise<Object|null>} Enregistrement inséré ou `null`.
     *
     * @example <caption>Exemple 1 : Insérer un utilisateur en local</caption>
     * const user = await tableReq.insertRow({ data: { name: 'Grace' }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Insérer un utilisateur en ligne</caption>
     * const user = await tableReq.insertRow({ data: { name: 'Grace' } });
     */
    async insertRow(req) {
        return this.insert(req);
    };

    /**
     * Met à jour un enregistrement et ses fichiers associés en local ou sur le serveur.
     *
     * @async
     * @method update
     * @param {Object} req - Paramètres de la mise à jour.
     * @returns {Promise<Object|null>} Enregistrement mis à jour ou `null`.
     *
     * @example <caption>Exemple 1 : Mettre à jour localement</caption>
     * const row = await tableReq.update({ data: { name: 'Ada' }, where: 'id = :id', params: { id: 1 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Mettre à jour sur le serveur</caption>
     * const row = await tableReq.update({ data: { id: 1, name: 'Ada' } });
     */
    async update(req) {
        let result = null;
        const isLocal = NJson.getBoolean(req, 'isLocal', false);
        const files = NJson.getArray(req, 'files', null);
        const where = NJson.getString(req, 'where', null);
        const params = NJson.getObject(req, 'params', null);
        NJson.remove(req, 'isLocal');
        NJson.remove(req, 'files');
        NJson.remove(req, 'where');
        NJson.remove(req, 'params');

        const uploadDir = NConfig.getString('uploadDir', '');
        const uploadUrl = NConfig.getString('uploadUrl', NNetwork.baseUrl + "/file/upload");
        const fileFields = NJson.getArray(req, 'fileFields', null);

        if (isLocal) {
            const data = NJson.getObject(req, 'data', null);
            if (data && where) {
                const oldData = await this.sqlDb().selectOne(
                    'SELECT * FROM ' + this.table + ' WHERE ' + where + ' LIMIT 1',
                    params
                );
                if (NJson.has(oldData, this.primaryKey)) {
                    if (fileFields) {
                        for (let i = 0; i < fileFields.length; i++) {
                            const field = fileFields[i];
                            if (NJson.has(data, field)) {
                                let newVal = '';
                                let listLink = NJson.get(data, field, null);
                                if (NStr.isString(listLink)) {
                                    listLink = NStr.split(listLink, ',');
                                }
                                const oldLinks = NJson.getString(oldData, field, '');

                                if (NArray.isArray(listLink)) {
                                    await NArray.forEachAsync(listLink, async (link) => {
                                        if (!link) {
                                            return;
                                        }
                                        let alink = null;
                                        if (files) {
                                            await NArray.forEachAsync(files, async (fileItem) => {
                                                if (NStr.equals(link, fileItem.url) && fileItem.file instanceof File) {
                                                    const written = await NFile.write(uploadDir + '/' + fileItem.name, fileItem.file, { autoRename: true });
                                                    if (written) {
                                                        alink = written.name;
                                                    }
                                                    return false;
                                                }
                                            });
                                        }
                                        if (!alink) {
                                            if (NStr.contains(',' + oldLinks + ',', ',' + link + ',')) {
                                                alink = link;
                                            } else {
                                                const sFile = await NFile.readBlob(uploadDir + '/' + link);
                                                if (sFile) {
                                                    const written = await NFile.write(uploadDir + '/' + NFile.getFileName(sFile), sFile, { autoRename: true });
                                                    if (written) {
                                                        alink = written.name;
                                                    }
                                                } else {
                                                    alink = link;
                                                }
                                            }
                                        }
                                        if (alink) {
                                            newVal += (newVal ? ',' : '') + alink;
                                        }
                                    });
                                }
                                NJson.set(data, field, newVal);
                            }
                        }
                    }

                    const oldId = NJson.get(oldData, this.primaryKey, '');
                    const res = await this.sqlDb().update(
                        this.table,
                        data,
                        this.primaryKey + ' = :id',
                        { id: oldId }
                    );
                    if (res > 0) {
                        result = await this.sqlDb().selectOne(
                            'SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1',
                            { id: oldId }
                        );
                        if (NJson.has(result, this.primaryKey)) {
                            await NJournal.record(await NJournal.buildJournal({
                                table: this.table,
                                type: 'update',
                                recordId: oldId,
                                isSynchronized: true,
                                isLocal: true
                            }, this.table, oldId));

                            if (fileFields) {
                                for (let i = 0; i < fileFields.length; i++) {
                                    const field = fileFields[i];
                                    const oldFieldVal = NJson.getString(oldData, field, '');
                                    const newFieldVal = NJson.getString(result, field, '');
                                    if (!NStr.equals(oldFieldVal, newFieldVal)) {
                                        const oldList = NStr.split(oldFieldVal, ',');
                                        await NArray.forEachAsync(oldList, async (link) => {
                                            if (link && !NStr.contains(',' + newFieldVal + ',', ',' + link + ',')) {
                                                await NFile.delete(uploadDir + '/' + link);
                                                if (uploadUrl) {
                                                    await NCache.delete(uploadUrl + '/' + link);
                                                }
                                            }
                                        });
                                    }
                                }
                            }
                            if (this.isSync) {
                                this.sync({ fileFields: fileFields });
                            }
                        } else {
                            result = null;
                        }
                    }
                }
            }
        } else if (NEnv.isOnline || NEnv.isLocalServer()) {
            const netRes = await NNetwork.postWithFiles({ body: req, files });
            let res = NJson.has(netRes, 'files') && NJson.has(netRes, 'data')
                ? NJson.getObject(netRes, 'data')
                : netRes;
            if (NJson.has(res, ['data', this.primaryKey])) {
                res = NJson.getObject(res, 'data');
                const id = NJson.get(res, this.primaryKey, '');
                result = res;
                if (this.isSync) {
                    await this.downloadRowFiles(res, fileFields);
                }
                const oldData = await this.sqlDb().selectOne(
                    'SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1',
                    { id }
                );
                if (NJson.has(oldData, this.primaryKey)) {
                    await this.sqlDb().update(this.table, result, this.primaryKey + ' = :id', { id });
                } else {
                    await this.sqlDb().insert(this.table, result);
                }
                if (fileFields && oldData) {
                    for (let i = 0; i < fileFields.length; i++) {
                        const field = fileFields[i];
                        const oldFieldVal = NJson.getString(oldData, field, '');
                        const newFieldVal = NJson.getString(result, field, '');
                        if (!NStr.equals(oldFieldVal, newFieldVal)) {
                            const oldList = NStr.split(oldFieldVal, ',');
                            await NArray.forEachAsync(oldList, async (link) => {
                                if (link && !NStr.contains(',' + newFieldVal + ',', ',' + link + ',')) {
                                    await NFile.delete(uploadDir + '/' + link);
                                    if (uploadUrl) {
                                        await NCache.delete(uploadUrl + '/' + link);
                                    }
                                }
                            });
                        }
                    }
                }
                await NJournal.record(await NJournal.buildJournal({
                    table: this.table,
                    type: 'update',
                    recordId: id,
                    isSynchronized: true,
                    isLocal: false
                }, this.table, id));
            } else {
                NLog.error('NTableRequest.update : échec de la mise à jour distante.', {
                    table: this.table,
                    response: res
                });
            }
        }
        return result;
    }

    /**
     * Met à jour une ligne de la table.
     *
     * @async
     * @method updateRow
     * @param {Object} req - Paramètres de la mise à jour.
     * @returns {Promise<Object|null>} Enregistrement mis à jour ou `null`.
     *
     * @example <caption>Exemple 1 : Modifier une ligne locale</caption>
     * const row = await tableReq.updateRow({ data: { name: 'Linus' }, where: 'id = :id', params: { id: 2 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Modifier une ligne distante</caption>
     * const row = await tableReq.updateRow({ data: { id: 2, name: 'Linus' } });
     */
    async updateRow(req) {
        return this.update(req);
    }

    /**
     * Supprime des enregistrements et leurs fichiers associés en local ou sur le serveur.
     *
     * @async
     * @method delete
     * @param {Object} req - Paramètres de la suppression.
     * @returns {Promise<Object|null>} Résultat de la suppression ou `null`.
     *
     * @example <caption>Exemple 1 : Supprimer localement</caption>
     * const res = await tableReq.delete({ where: 'id = :id', params: { id: 1 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Supprimer sur le serveur</caption>
     * const res = await tableReq.delete({ data: [1] });
     */
    async delete(req) {
        let result = null;
        const isLocal = NJson.getBoolean(req, 'isLocal', false);
        const where = NJson.getString(req, 'where', null);
        const params = NJson.getObject(req, 'params', null);
        const fileFields = NJson.getArray(req, 'fileFields', null);
        NJson.remove(req, 'isLocal');
        NJson.remove(req, 'where');
        NJson.remove(req, 'params');

        const uploadDir = NConfig.getString('uploadDir', '');
        const uploadUrl = NConfig.getString('uploadUrl', NNetwork.baseUrl + "/file/upload");

        if (isLocal) {
            if (where) {
                const oldDatas = await this.sqlDb().select(
                    'SELECT * FROM ' + this.table + ' WHERE ' + where,
                    params
                );
                if (!NArray.isEmpty(oldDatas)) {
                    const listIds = [];
                    await NArray.forEachAsync(oldDatas, async (oldData) => {
                        const id = NJson.get(oldData, this.primaryKey, null);
                        if (id !== null && id !== undefined) {
                            const res = await this.sqlDb().delete(
                                this.table,
                                this.primaryKey + ' = :id',
                                { id }
                            );
                            if (res > 0) {
                                listIds.push(id);
                                await NJournal.record(await NJournal.buildJournal({
                                    table: this.table,
                                    type: 'delete',
                                    recordId: id,
                                    isSynchronized: true,
                                    isLocal: true
                                }, this.table, id));

                                if (fileFields) {
                                    for (let i = 0; i < fileFields.length; i++) {
                                        const field = fileFields[i];
                                        const listLink = NStr.split(NJson.getString(oldData, field, ''), ',');
                                        await NArray.forEachAsync(listLink, async (link) => {
                                            if (link) {
                                                await NFile.delete(uploadDir + '/' + link);
                                                if (uploadUrl) {
                                                    await NCache.delete(uploadUrl + '/' + link);
                                                }
                                            }
                                        });
                                    }
                                }
                            }
                        }
                    });

                    if (!NArray.isEmpty(listIds)) {
                        result = {};
                        NJson.set(result, this.primaryKey, listIds);
                        NJson.set(result, 'data', oldDatas);
                        if (this.isSync) {
                            this.sync({ fileFields: fileFields });
                        }
                    }
                }
            }
        } else if (NEnv.isOnline || NEnv.isLocalServer()) {
            let res = await NNetwork.post({ body: req });
            if (NJson.has(res, ['data', this.primaryKey])) {
                res = NJson.getObject(res, 'data');
                result = res;
                const rawIds = NJson.get(res, this.primaryKey, null);
                const ids = NArray.isArray(rawIds) ? rawIds : [rawIds];

                let typeObj = NJson.getObject(req, 'type', null);
                const type = typeObj ? NJson.getString(typeObj, 'type') : NJson.getString(req, 'type');

                await NArray.forEachAsync(ids, async (id) => {
                    if (id === null || id === undefined) {
                        return;
                    }
                    if (!NStr.equals(type, 'syncDelete')) {
                        if (fileFields) {
                            const oldData = await this.sqlDb().selectOne(
                                'SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + ' = :id LIMIT 1',
                                { id }
                            );
                            if (oldData) {
                                for (let i = 0; i < fileFields.length; i++) {
                                    const field = fileFields[i];
                                    const listLink = NStr.split(NJson.getString(oldData, field, ''), ',');
                                    await NArray.forEachAsync(listLink, async (link) => {
                                        if (link) {
                                            await NFile.delete(uploadDir + '/' + link);
                                            if (uploadUrl) {
                                                await NCache.delete(uploadUrl + '/' + link);
                                            }
                                        }
                                    });
                                }
                            }
                        }
                        await this.sqlDb().delete(this.table, this.primaryKey + ' = :id', { id });
                    }

                    await NJournal.record(await NJournal.buildJournal({
                        table: this.table,
                        type: 'delete',
                        recordId: id,
                        isSynchronized: true,
                        isLocal: false
                    }, this.table, id));
                });
            } else {
                NLog.error('NTableRequest.delete : échec de la suppression distante.', {
                    table: this.table,
                    response: res
                });
            }
        }
        return result;
    }

    /**
     * Supprime une ou plusieurs lignes de la table.
     *
     * @async
     * @method deleteRow
     * @param {Object} req - Paramètres de la suppression.
     * @returns {Promise<Object|null>} Résultat de la suppression ou `null`.
     *
     * @example <caption>Exemple 1 : Supprimer une ligne locale</caption>
     * const res = await tableReq.deleteRow({ where: 'id = :id', params: { id: 1 }, isLocal: true });
     *
     * @example <caption>Exemple 2 : Supprimer une ligne distante</caption>
     * const res = await tableReq.deleteRow({ data: [1] });
     */
    async deleteRow(req) {
        return this.delete(req);
    }

    // =========================================================================
    // Synchronisation & Fichiers
    // =========================================================================

    /**
     * Synchronise les mutations locales et distantes de la table.
     *
     * @async
     * @method sync
     * @param {Object} [req] - Paramètres de synchronisation.
     * @param {string[]} [req.fileFields] - Champs contenant des références de fichiers.
     * @returns {Promise<boolean>} `true` si la synchronisation s'est exécutée.
     *
     * @example <caption>Exemple 1 : Lancer une synchronisation simple</caption>
     * const ok = await tableReq.sync();
     *
     * @example <caption>Exemple 2 : Synchroniser avec gestion de champs fichiers</caption>
     * const ok = await tableReq.sync({ fileFields: ['avatar', 'documents'] });
     */
    async sync(req) {
        if (NEnv.isOnline || NEnv.isLocalServer()) {
            if (this.#isSyncing) {
                return false;
            }
            try {
                this.#isSyncing = true;
                const fileFields = NJson.getArray(req, 'fileFields', null);
                const uploadDir = NConfig.getString('uploadDir', '');
                const tableJournal = await NJournal.get(this.table);
                const listDeleteId = [];
                const listScynId = [];
                const journals = await NJournal.getAll(NJson.getInt(tableJournal, 'journalId', 0), this.table);
                await NArray.forEachAsync(journals, async (journal) => {
                    const recordId = NJson.get(journal, 'recordId', '');
                    if (NJson.getBoolean(journal, 'isLocal', false)) {
                        const type = NJson.getString(journal, 'type', '');
                        if (NStr.equals(type, 'delete')) {
                            listDeleteId.push(recordId);
                        }
                        else if (NStr.equals(type, 'insert') || NStr.equals(type, 'update')) {
                            const row = await this.sqlDb().selectOne('SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + '=:id', { id: recordId });
                            if (NJson.has(row, this.primaryKey)) {
                                let files = null;
                                if (fileFields) {
                                    await NArray.forEachAsync(fileFields, async (field) => {
                                        const links = NStr.split(NJson.getString(row, field, ''), ',');
                                        const newFieldVal = [];
                                        await NArray.forEachAsync(links, async (link) => {
                                            const sFile = await NFile.readBlob(uploadDir + '/' + link);
                                            if (sFile) {
                                                if (!files) {
                                                    files = [];
                                                }
                                                const url = NFile.toUrl(sFile);
                                                newFieldVal.push(url);
                                                files.push({
                                                    url: url,
                                                    file: sFile,
                                                });
                                            }
                                        });
                                        NJson.set(row, field, newFieldVal);
                                    });
                                }
                                if (NStr.equals(type, 'insert')) {
                                    const newReq = {
                                        type: { table: this.table, type: 'syncInsert' },
                                        data: row,
                                        fileFields: fileFields,
                                        files: files
                                    };
                                    await this.insert(newReq);
                                } else {
                                    const newReq = {
                                        type: { table: this.table, type: 'syncUpdate' },
                                        data: row,
                                        fileFields: fileFields,
                                        files: files
                                    };
                                    await this.update(newReq);
                                }
                            }
                        }
                    } else {
                        listScynId.push(recordId);
                    }
                });
                if (listDeleteId.length > 0) {
                    const newReq = {
                        type: { table: this.table, type: 'syncDelete' },
                        fileFields: fileFields,
                        data: listDeleteId
                    };
                    await this.delete(newReq);
                }
                if (!NJson.has(tableJournal, 'id') || listScynId.length > 0) {
                    let limitChange = 0;
                    while (true) {
                        const newReq = {
                            type: { table: this.table, type: 'syncDatas' },
                            listId: listScynId,
                            limit: 20,
                            limitChange: limitChange
                        };
                        const res = await NNetwork.post({ body: newReq });
                        if (NJson.has(res, 'data')) {
                            const data = NJson.getArray(res, 'data', null);
                            if (NArray.size(data) == 0) {
                                break;
                            }
                            await NArray.forEachAsync(data, async (row) => {
                                const id = NJson.get(row, this.primaryKey, '');
                                const oldRow = await this.sqlDb().selectOne('SELECT * FROM ' + this.table + ' WHERE ' + this.primaryKey + '=:id', { id: NJson.get(row, this.primaryKey, '') });
                                if (NJson.has(oldRow, this.primaryKey)) {
                                    const re = await this.sqlDb().update(this.table, row, this.primaryKey + '=:id', { id: NJson.get(row, this.primaryKey, '') });
                                    if (re > 0) {
                                        await this.downloadRowFiles(row, fileFields);
                                        await NJournal.record(await NJournal.buildJournal({
                                            table: this.table,
                                            type: 'update',
                                            recordId: id,
                                            isSynchronized: true,
                                            isLocal: false
                                        }, this.table, id));
                                    }
                                } else {
                                    const re = await this.sqlDb().insert(this.table, row);
                                    if (NStr.isString(re) || NNumber.isNumber(re)) {
                                        await this.downloadRowFiles(row, fileFields);
                                        await NJournal.record(await NJournal.buildJournal({
                                            table: this.table,
                                            type: 'insert',
                                            recordId: id,
                                            isSynchronized: true,
                                            isLocal: false
                                        }, this.table, id));
                                    }
                                }
                            });
                        } else {
                            break;
                        }
                        limitChange += 20;
                    }
                    if (tableJournal) {
                        await NJournal.update(await NJournal.buildJournal({
                            table: this.table,
                            journalId: await NJournal.getLatestId()
                        }, this.table));
                    } else {
                        await NJournal.record(await NJournal.buildJournal({
                            table: this.table,
                            journalId: await NJournal.getLatestId()
                        }, this.table));
                    }
                }
            } finally {
                this.#isSyncing = false;
            }
            return true;
        }
        return false;
    }

    /**
     * Télécharge localement les fichiers manquants référencés par une ligne.
     *
     * @async
     * @method downloadRowFiles
     * @param {Object} row - Ligne de données contenant les liens de fichiers.
     * @param {string[]} fileFields - Liste des champs de fichiers à vérifier.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Télécharger l'avatar d'un utilisateur</caption>
     * await tableReq.downloadRowFiles(userRow, ['avatar']);
     *
     * @example <caption>Exemple 2 : Télécharger plusieurs champs de fichiers</caption>
     * await tableReq.downloadRowFiles(orderRow, ['invoice', 'attachments']);
     */
    async downloadRowFiles(row, fileFields) {
        if (row && fileFields) {
            const uploadDir = NConfig.getString('uploadDir', '');
            const uploadUrl = NConfig.getString('uploadUrl', NNetwork.baseUrl + "/file/upload");
            await NArray.forEachAsync(fileFields, async (field) => {
                const fieldVal = NJson.get(row, field, '');
                const split = NStr.split(fieldVal, ',');
                await NArray.forEachAsync(split, async (link) => {
                    if (link) {
                        const isExist = await NFile.exists(uploadDir + '/' + link);
                        if (!isExist) {
                            const file = await NNetwork.downloadFile({ url: uploadUrl + '/' + link });
                            if (file) {
                                await NFile.write(uploadDir + '/' + link, file);
                            }
                        }
                    }
                });
            });
        }
    }

    // =========================================================================
    // Cycle de vie
    // =========================================================================

    /**
     * Libère les ressources et réinitialise les propriétés de l'instance.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'instance</caption>
     * tableReq.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la réinitialisation après destruction</caption>
     * tableReq.destroy();
     * console.log(tableReq.table); // null
     */
    destroy() {
        this.#table = null;
        this.#primaryKey = null;
        this.#isSyncing = false;
        this.#isSync = false;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NTableRequest`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @returns {NTableRequest} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const req = NTableRequest.create({ table: 'users', primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Création avec synchronisation</caption>
     * const req = NTableRequest.create({ table: 'orders', primaryKey: 'id', isSync: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NTableRequest;