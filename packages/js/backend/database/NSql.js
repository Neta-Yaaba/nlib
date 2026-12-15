/**
 * @file NSql.js
 * @module @nlib/js-backend/database/NSql
 * @description Gestionnaire de base de données relationnelle SQLite.
 */

import { NObject } from '../core/NObject.js';
import { NLog } from '../log/NLog.js';
import { NSys } from '../system/NSys.js';
import { NIDB } from './NIDB.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NNumber } from '../utils/NNumber.js';
import { NArray } from '../utils/NArray.js';
import { NDate } from '../utils/NDate.js';
import { NCrypto } from '../utils/NCrypto.js';
import { NNetwork } from '../requests/NNetwork.js';
import { NEnv } from '../environment/NEnv.js';

/**
 * @class NSql
 * @extends NObject
 * @fires NSql#save
 * @classdesc Gère les opérations sur une base de données relationnelle SQLite.
 *
 * @example <caption>Exemple 1 : Initialiser une base et insérer un enregistrement</caption>
 * const db = NSql.create({
 *     wasmPath: '/assets/sql-wasm.wasm',
 *     dbStructure: {
 *         users: 'CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT);'
 *     }
 * });
 * await db.open();
 * const insertRes = await db.insert('users', { name: 'Alice', email: 'alice@test.com' });
 * console.log('Nouvel ID inséré :', insertRes);
 *
 * @example <caption>Exemple 2 : Exécuter une requête paramétrée</caption>
 * const user = await db.selectOne('SELECT * FROM users WHERE id = :id', { id: 1 });
 * console.log('Utilisateur trouvé :', user?.name);
 *
 * @example <caption>Exemple 3 : Mettre à jour et supprimer des enregistrements</caption>
 * await db.update('users', { name: 'Alice Martin' }, 'id = ?', [1]);
 * await db.delete('users', 'id = ?', [2]);
 */
export class NSql extends NObject {

    // =========================================================================
    // Propriétés statiques privées (cache WASM partagé)
    // =========================================================================

    /**
     * Instance mise en cache du module `sql.js`.
     * @type {any}
     * @private
     */
    static #sqlJsModule = null;

    /**
     * Promesse de chargement en cours du module `sql.js`.
     * @type {Promise<any>|null}
     * @private
     */
    static #moduleLoadingPromise = null;

    // =========================================================================
    // Propriétés privées d'instance
    // =========================================================================

    /**
     * Instance active de la base SQLite.
     * @type {any}
     * @private
     */
    #db = null;

    /**
     * Nom logique de la base de données.
     * @type {string}
     * @private
     */
    #name = 'sqldb';

    /**
     * État d'initialisation de la base de données.
     * @type {boolean}
     * @private
     */
    #isInitialized = false;

    /**
     * Promesse d'initialisation en cours.
     * @type {Promise<boolean>|null}
     * @private
     */
    #initPromise = null;

    /**
     * Descripteur du timer de sauvegarde automatique.
     * @type {Object|null}
     * @private
     */
    #autoSaveTimer = null;

    /**
     * Active la persistance automatique de la base dans le stockage local.
     * @type {boolean}
     * @private
     */
    #persist = true;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NSql`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Créer une instance NSql</caption>
     * const db = NSql.create();
     * console.log(db.name); // 'sqldb'
     *
     * @example <caption>Exemple 2 : Créer puis ouvrir avec des options</caption>
     * const db = NSql.create({ name: 'pos_db', wasmPath: '/assets/sql-wasm.wasm' });
     * await db.open();
     */
    constructor() {
        super();
    }

    /**
     * Initialise la configuration et prépare l'ouverture de la base SQLite selon les options fournies.
     *
     * @method init
     * @protected
     * @param {Object} [options={}] - Options d'initialisation.
     * @param {string} [options.name='sqldb'] - Nom logique de la base.
     * @param {string|Function} [options.wasmPath] - Chemin du binaire WebAssembly ou fonction de résolution.
     * @param {Uint8Array} [options.dbBinaryData] - Données binaires initiales de la base.
     * @param {string} [options.dbBase64Data] - Données initiales encodées en Base64.
     * @param {string} [options.dbBaseData] - Script SQL d'initialisation.
     * @param {string} [options.dbBaseDataUrl] - URL d'un script SQL d'initialisation.
     * @param {Object<string, string>} [options.dbStructure] - Dictionnaire des tables à créer.
     * @param {string} [options.dbStructureUrl] - URL d'un fichier JSON de structure de tables.
     * @param {boolean} [options.persist=true] - Conserve la base dans le stockage local du navigateur entre deux sessions.
     * @param {boolean} [options.ignorePersisted=false] - Ignore la base persistée lors du chargement.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class AppSql extends NSql {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create() avec options</caption>
     * const db = NSql.create({ name: 'app_db', wasmPath: '/assets/sql-wasm.wasm' });
     */
    init(options = {}) {
        super.init(options);
        const rawName = NStr.trim(NJson.getString(options, 'name', ''));
        this.#name = NStr.isEmpty(rawName) ? 'sqldb' : rawName;
        this.#persist = NJson.getBoolean(options, 'persist', true);
        const ignorePersisted = NJson.getBoolean(options, 'ignorePersisted', false);

        this.#initPromise = (async () => {
            let hasExistingData = false;

            // 1. Détection environnement Application / WebView native
            if (this.isNative) {
                try {
                    const res = await this.#requestNative('init', options);
                    this.#isInitialized = NJson.getBoolean(res, 'status', false);
                    if (!this.#isInitialized) {
                        return false;
                    }
                    hasExistingData = NJson.getBoolean(res, ['data', 'exists'], false)
                        || NJson.getBoolean(res, ['data', 'hasData'], false)
                        || NJson.getBoolean(res, ['data', 'hasDatabase'], false);

                    if (!hasExistingData) {
                        const dbBaseData = NJson.getString(options, 'dbBaseData', '');
                        const dbBaseDataUrl = NJson.getString(options, 'dbBaseDataUrl', '');
                        if (!NStr.isEmpty(dbBaseData)) {
                            const seedRes = await this.#requestNative('query', { query: dbBaseData, params: [] });
                            if (!NJson.getBoolean(seedRes, 'data', false)) {
                                this.close();
                                return false;
                            }
                            hasExistingData = true;
                        } else if (!NStr.isEmpty(dbBaseDataUrl)) {
                            const remoteBaseData = await this.#loadRemoteOption(dbBaseDataUrl, 'text', 'ERR_SQL_BASEDATA_URL');
                            if (!NStr.isString(remoteBaseData) || NStr.isEmpty(remoteBaseData)) {
                                this.close();
                                return false;
                            }
                            const seedRes = await this.#requestNative('query', { query: remoteBaseData, params: [] });
                            if (!NJson.getBoolean(seedRes, 'data', false)) {
                                this.close();
                                return false;
                            }
                            hasExistingData = true;
                        }
                    }
                } catch (err) {
                    NLog.error('NSql.open : Échec de l\'initialisation SQLite native.', {
                        code: 'ERR_SQL_NATIVE_INIT',
                        error: err,
                        stack: err ? err.stack : null,
                        database: this.#name
                    });
                    this.#isInitialized = false;
                    return false;
                }
            } else {
                const hasWasmOption = NJson.has(options, 'wasmPath') && NJson.get(options, 'wasmPath', null) !== null;
                const wasmPath = NJson.get(options, 'wasmPath', null);
                const hasValidWasmPath =
                    typeof wasmPath === 'function' ||
                    (NStr.isString(wasmPath) && !NStr.isEmpty(wasmPath));
                const canReuseCachedModule = !hasWasmOption && Boolean(NSql.#sqlJsModule);
                if (!hasValidWasmPath && !canReuseCachedModule) {
                    return false;
                }

                // 2. Initialisation WebAssembly sql.js
                try {
                    const SQL = await NSql.#ensureSqlJsModule(wasmPath);
                    if (!SQL) {
                        NLog.error('NSql.open : Module sql.js non disponible pour l\'initialisation.', {
                            code: 'ERR_SQL_JS_UNAVAILABLE',
                            database: this.#name
                        });
                        this.#isInitialized = false;
                        return false;
                    }

                    if (this.#db) {
                        this.close();
                    }

                    const storedBinary = ignorePersisted ? null : await this.#loadPersisted();
                    const rawBinary = NJson.get(options, 'dbBinaryData', null);
                    let initialBinaryData = storedBinary || (rawBinary instanceof Uint8Array ? rawBinary : null);
                    const dbBase64Data = NJson.getString(options, 'dbBase64Data', '');
                    if (!initialBinaryData && !NStr.isEmpty(dbBase64Data)) {
                        initialBinaryData = NCrypto.base64ToBytes(dbBase64Data);
                    }

                    if (initialBinaryData && initialBinaryData.length > 0) {
                        this.#db = new SQL.Database(initialBinaryData);
                    } else {
                        this.#db = new SQL.Database();
                    }

                    const dbBaseData = NJson.getString(options, 'dbBaseData', '');
                    const dbBaseDataUrl = NJson.getString(options, 'dbBaseDataUrl', '');
                    const hasBinaryData = Boolean(initialBinaryData && initialBinaryData.length > 0);
                    if (!hasBinaryData && !NStr.isEmpty(dbBaseData)) {
                        this.#db.run(dbBaseData);
                        hasExistingData = true;
                    } else if (!hasBinaryData && !NStr.isEmpty(dbBaseDataUrl)) {
                        const remoteBaseData = await this.#loadRemoteOption(dbBaseDataUrl, 'text', 'ERR_SQL_BASEDATA_URL');
                        if (!NStr.isString(remoteBaseData) || NStr.isEmpty(remoteBaseData)) {
                            this.close();
                            return false;
                        }
                        this.#db.run(remoteBaseData);
                        hasExistingData = true;
                    } else {
                        hasExistingData = hasBinaryData;
                    }

                    this.#isInitialized = true;
                } catch (err) {
                    NLog.error('NSql.open : Échec de l\'initialisation du moteur sql.js.', {
                        code: 'ERR_SQL_INIT_FAILED',
                        error: err,
                        stack: err ? err.stack : null,
                        database: this.#name
                    });
                    this.close();
                    return false;
                }
            }

            // 3. Création des tables (natif ou WebAssembly) si aucune base existante n'a été chargée
            if (!hasExistingData) {
                try {
                    const dbStructure = NJson.getObject(options, 'dbStructure', null);
                    const dbStructureUrl = NJson.getString(options, 'dbStructureUrl', '');
                    let structureOk = true;
                    if (dbStructure && !NJson.isEmpty(dbStructure)) {
                        structureOk = await this.createTables(dbStructure);
                    } else if (!NStr.isEmpty(dbStructureUrl)) {
                        const remoteStructure = await this.#loadRemoteOption(dbStructureUrl, 'json', 'ERR_SQL_STRUCTURE_URL');
                        if (NJson.isNJson(remoteStructure) && !NArray.isArray(remoteStructure) && !NJson.isEmpty(remoteStructure)) {
                            structureOk = await this.createTables(remoteStructure);
                        } else {
                            structureOk = false;
                        }
                    }
                    if (!structureOk) {
                        this.close();
                        return false;
                    }
                } catch (err) {
                    NLog.error('NSql.open : Échec du chargement ou de la création de la structure.', {
                        code: 'ERR_SQL_STRUCTURE_INIT',
                        error: err,
                        stack: err ? err.stack : null,
                        database: this.#name
                    });
                    this.close();
                    return false;
                }
            }

            return true;
        })();
    }

    // =========================================================================
    // Getters d'instance
    // =========================================================================

    /**
     * Retourne le nom logique de la base de données.
     *
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire le nom de la base</caption>
     * const db = NSql.create();
     * console.log(db.name); // 'sqldb'
     *
     * @example <caption>Exemple 2 : Utilisation dans un message de journalisation</caption>
     * console.log(`Base active : ${db.name}`);
     */
    get name() {
        return this.#name;
    }

    /**
     * Indique si la base est initialisée et prête à recevoir des requêtes.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'initialisation</caption>
     * if (!db.isInitialized) { await db.open(); }
     *
     * @example <caption>Exemple 2 : Condition avant fermeture</caption>
     * console.log('Prêt :', db.isInitialized);
     */
    get isInitialized() {
        return this.#isInitialized;
    }

    /**
     * Indique si la base est actuellement ouverte et opérationnelle.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si la base est ouverte</caption>
     * if (db.isOpen) { console.log('Base active'); }
     *
     * @example <caption>Exemple 2 : Condition d'export</caption>
     * if (db.isOpen) { await db.export(); }
     */
    get isOpen() {
        return this.#isInitialized && Boolean(this.#db || this.isNative);
    }

    /**
     * Indique si le moteur SQL s'exécute via le pont applicatif natif.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le mode natif</caption>
     * console.log('SQLite natif :', db.isNative);
     *
     * @example <caption>Exemple 2 : Différencier WebAssembly et natif</caption>
     * if (!db.isNative) { console.log('Moteur WebAssembly sql.js'); }
     */
    get isNative() {
        return NEnv.isWebView;
    }

    /**
     * Retourne l'instance sous-jacente `SQL.Database` en mode WebAssembly `sql.js`.
     *
     * @readonly
     * @type {any}
     *
     * @example <caption>Exemple 1 : Accéder à l'objet SQL.Database</caption>
     * const rawDb = db.rawDatabase;
     *
     * @example <caption>Exemple 2 : Vérification de présence</caption>
     * if (db.rawDatabase) { console.log('Moteur sql.js actif'); }
     */
    get rawDatabase() {
        return this.#db;
    }

    // =========================================================================
    // Initialisation & Cycle de Vie
    // =========================================================================

    /**
     * Finalise l'ouverture asynchrone de la base de données SQLite et retourne son statut.
     *
     * @async
     * @method open
     * @returns {Promise<boolean>} Statut de réussite de l'ouverture.
     *
     * @example <caption>Exemple 1 : Ouverture avec nom et chemin WASM</caption>
     * const db = NSql.create({ name: 'app_db', wasmPath: '/assets/sql-wasm.wasm' });
     * const ok = await db.open();
     * console.log('Base prête :', ok);
     *
     * @example <caption>Exemple 2 : Ouverture avec structure distante</caption>
     * const db = NSql.create({
     *     wasmPath: '/assets/sql-wasm.wasm',
     *     dbStructureUrl: '/db/structure.json'
     * });
     * await db.open();
     */
    async open() {
        if (this.#initPromise) {
            try {
                return await this.#initPromise;
            } finally {
                this.#initPromise = null;
            }
        }
        return this.#isInitialized;
    }

    /**
     * Ferme la connexion à la base de données et libère ses ressources internes.
     *
     * @method close
     * @returns {boolean} Statut de fermeture de la base.
     *
     * @example <caption>Exemple 1 : Fermer la base SQLite</caption>
     * db.close();
     *
     * @example <caption>Exemple 2 : Vérifier la fermeture</caption>
     * const closed = db.close();
     * console.log('Fermé :', closed);
     */
    close() {
        const hadPendingSave = this.cancelAutoSave();
        if (this.#db) {
            if (hadPendingSave && this.#persist && !this.isNative) {
                try {
                    this.#persistToStore(this.#db.export());
                } catch {
                    // Conserver la fermeture même si l'export échoue
                }
            }
            try {
                this.#db.close();
            } catch (err) {
                NLog.warn('NSql.close : Avertissement lors de la fermeture de la base.', {
                    code: 'WARN_SQL_CLOSE',
                    error: err,
                    database: this.#name
                });
            }
            this.#db = null;
        }
        this.#isInitialized = false;
        return true;
    }

    // =========================================================================
    // Persistance (Sauvegarde & Auto-Save)
    // =========================================================================

    /**
     * Planifie une sauvegarde automatique différée de la base de données.
     *
     * @method scheduleAutoSave
     * @param {number} [delayMs=500] - Délai d'attente en millisecondes.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Planifier une sauvegarde avec le délai par défaut</caption>
     * db.scheduleAutoSave();
     *
     * @example <caption>Exemple 2 : Planifier avec un délai de 1 seconde</caption>
     * db.scheduleAutoSave(1000);
     */
    scheduleAutoSave(delayMs) {
        if (this.isNative) {
            return;
        }

        const wait = NNumber.isPositive(delayMs, true)
            ? NNumber.floor(delayMs, 0)
            : 500;

        if (this.#autoSaveTimer) {
            this.#autoSaveTimer.cancel();
            this.#autoSaveTimer = null;
        }

        this.#autoSaveTimer = this.setTimeout(async () => {
            this.#autoSaveTimer = null;
            await this.#save(true);
        }, wait);
    }

    /**
     * Annule la sauvegarde automatique planifiée en attente.
     *
     * @method cancelAutoSave
     * @returns {boolean} Statut d'annulation du timer actif.
     *
     * @example <caption>Exemple 1 : Annuler une sauvegarde en attente</caption>
     * const cancelled = db.cancelAutoSave();
     * console.log('Annulée :', cancelled);
     *
     * @example <caption>Exemple 2 : Nettoyer avant fermeture</caption>
     * db.cancelAutoSave();
     */
    cancelAutoSave() {
        if (this.#autoSaveTimer) {
            this.#autoSaveTimer.cancel();
            this.#autoSaveTimer = null;
            return true;
        }
        return false;
    }

    /**
     * Exécute immédiatement la sauvegarde automatique planifiée.
     *
     * @async
     * @method flushAutoSave
     * @returns {Promise<Uint8Array|null>} Données binaires sauvegardées ou `null`.
     *
     * @example <caption>Exemple 1 : Purger une sauvegarde planifiée avant navigation</caption>
     * await db.flushAutoSave();
     *
     * @example <caption>Exemple 2 : Vérifier les données retournées</caption>
     * const data = await db.flushAutoSave();
     * if (data) console.log('Sauvegarde exécutée :', data.length);
     */
    async flushAutoSave() {
        if (this.#autoSaveTimer) {
            this.#autoSaveTimer.cancel();
            this.#autoSaveTimer = null;
            return await this.#save(true);
        }
        return null;
    }

    // =========================================================================
    // Création & Gestion des Tables
    // =========================================================================

    /**
     * Crée une table dans la base de données.
     *
     * @async
     * @method createTable
     * @param {string} tableName - Nom de la table.
     * @param {string} sqlCreateTable - Requête SQL de création de table.
     * @returns {Promise<boolean>} Statut de création de la table.
     *
     * @example <caption>Exemple 1 : Créer une table utilisateurs</caption>
     * const ok = await db.createTable('users', 'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT);');
     * console.log('Table créée :', ok);
     *
     * @example <caption>Exemple 2 : Créer une table de configuration</caption>
     * await db.createTable('settings', 'CREATE TABLE settings (key TEXT PRIMARY KEY, val TEXT);');
     */
    async createTable(tableName, sqlCreateTable) {
        if (NStr.isEmpty(tableName) || NStr.isEmpty(sqlCreateTable)) return false;

        if (this.isNative) {
            const res = await this.#requestNative('createTable', { tableName, sqlCreateTable });
            return NJson.getBoolean(res, 'data', false);
        }

        if (!this.#ensureDbReady()) return false;

        try {
            this.#db.run(sqlCreateTable);
            this.scheduleAutoSave();
            return true;
        } catch (err) {
            NLog.error(`NSql.createTable : Échec de la création de la table "${tableName}".`, {
                code: 'ERR_SQL_CREATE_TABLE',
                tableName,
                sql: sqlCreateTable,
                error: err,
                stack: err ? err.stack : null
            });
            return false;
        }
    }

    /**
     * Crée plusieurs tables à partir d'un dictionnaire de définitions SQL.
     *
     * @async
     * @method createTables
     * @param {Object<string, string>} dbStructure - Dictionnaire associant chaque nom de table à sa requête de création.
     * @returns {Promise<boolean>} Statut de création groupée des tables.
     *
     * @example <caption>Exemple 1 : Créer un jeu complet de tables</caption>
     * await db.createTables({
     *     clients: 'CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT);',
     *     factures: 'CREATE TABLE factures (id INTEGER PRIMARY KEY, montant REAL, client_id INTEGER);'
     * });
     *
     * @example <caption>Exemple 2 : Vérification du succès groupé</caption>
     * const success = await db.createTables(schema);
     */
    async createTables(dbStructure) {
        if (!NJson.isNJson(dbStructure) || NArray.isArray(dbStructure)) return false;

        for (const [tableName, sqlCreate] of Object.entries(dbStructure)) {
            const ok = await this.createTable(tableName, sqlCreate);
            if (!ok) return false;
        }
        return true;
    }

    // =========================================================================
    // Exécution de Requêtes (Query & Selections)
    // =========================================================================

    /**
     * Exécute une requête SQL d'action et retourne son statut d'exécution.
     *
     * @async
     * @method query
     * @param {string} sql - Requête SQL à exécuter.
     * @param {Array|Object} [params=[]] - Paramètres nommés ou positionnels.
     * @returns {Promise<boolean>} Statut d'exécution de la requête.
     *
     * @example <caption>Exemple 1 : Créer un index via query()</caption>
     * await db.query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);');
     *
     * @example <caption>Exemple 2 : Suppression avec paramètres nommés</caption>
     * await db.query('DELETE FROM users WHERE age < :minAge', { minAge: 18 });
     */
    async query(sql, params = []) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) return false;

        if (this.isNative) {
            const res = await this.#requestNative('query', { query: sql, params });
            return NJson.getBoolean(res, 'data', false);
        }

        if (!this.#ensureDbReady()) return false;

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = this.#normalizeParams(sql, params);
            stmt = this.#db.prepare(cleanSql);
            stmt.bind(cleanParams);
            stmt.step();

            if (this.#inspectSqlAction(sql)) {
                this.scheduleAutoSave();
            }

            return true;
        } catch (err) {
            NLog.error('NSql.query : Échec d\'exécution de la requête.', {
                code: 'ERR_SQL_QUERY',
                sql,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return false;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore les erreurs de libération
                }
            }
        }
    }

    /**
     * Exécute une requête SQL générale et retourne les lignes et métadonnées associées.
     *
     * @async
     * @method execute
     * @param {string} sql - Requête SQL à exécuter.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<{ rows: Array<Object>, rowsModified: number, lastInsertRowId: number|string|null }|null>} Lignes et métadonnées ou `null`.
     *
     * @example <caption>Exemple 1 : Exécuter un SELECT via execute()</caption>
     * const data = await db.execute('SELECT * FROM users WHERE active = :act', { act: 1 });
     * if (data) { console.log('Lignes :', data.rows); }
     *
     * @example <caption>Exemple 2 : Exécuter un UPDATE avec vérification des lignes modifiées</caption>
     * const data = await db.execute('UPDATE users SET role = ? WHERE id = ?', ['admin', 1]);
     * console.log('Modifiées :', data?.rowsModified);
     */
    async execute(sql, params = []) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) {
            return null;
        }

        if (this.isNative) {
            const res = await this.#requestNative('execute', { query: sql, params });
            return NJson.get(res, 'data', null);
        }

        if (!this.#ensureDbReady()) {
            return null;
        }

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = this.#normalizeParams(sql, params);
            stmt = this.#db.prepare(cleanSql);
            stmt.bind(cleanParams);

            const rows = [];
            while (stmt.step()) {
                rows.push(stmt.getAsObject());
            }

            const action = this.#inspectSqlAction(sql);
            const isDml = Boolean(action && (action.type === 'insert' || action.type === 'update' || action.type === 'delete'));

            const rowsModified = isDml && typeof this.#db.getRowsModified === 'function'
                ? this.#db.getRowsModified()
                : 0;

            let lastInsertRowId = null;
            if (action && action.type === 'insert') {
                try {
                    const lastIdRes = this.#db.exec('SELECT last_insert_rowid() AS lastId');
                    lastInsertRowId = NJson.get(lastIdRes, [0, 'values', 0, 0], null);
                } catch {
                    // Ignore
                }
            }

            if (action) {
                this.scheduleAutoSave();
            }

            return {
                rows,
                rowsModified,
                lastInsertRowId
            };
        } catch (err) {
            NLog.error('NSql.execute : Échec lors de l\'exécution de la requête SQL.', {
                code: 'ERR_SQL_EXECUTE',
                sql,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return null;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    /**
     * Exécute une requête de sélection et retourne les lignes correspondantes.
     *
     * @async
     * @method select
     * @param {string} sql - Requête SQL de sélection.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Array<Object>>} Tableau des lignes sélectionnées.
     *
     * @example <caption>Exemple 1 : Sélection avec paramètres positionnels (?)</caption>
     * const rows = await db.select('SELECT * FROM users WHERE age >= ?', [21]);
     * console.log('Majeurs :', rows);
     *
     * @example <caption>Exemple 2 : Sélection avec paramètres nommés (:role)</caption>
     * const admins = await db.select('SELECT id, name FROM users WHERE role = :role', { role: 'admin' });
     * admins.forEach(a => console.log(a.name));
     */
    async select(sql, params = []) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) return [];

        if (this.isNative) {
            const res = await this.#requestNative('select', { query: sql, params });
            return NJson.getArray(res, 'data', []);
        }

        if (!this.#ensureDbReady()) return [];

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = this.#normalizeParams(sql, params);
            stmt = this.#db.prepare(cleanSql);
            stmt.bind(cleanParams);

            const results = [];
            while (stmt.step()) {
                results.push(stmt.getAsObject());
            }
            return results;
        } catch (err) {
            NLog.error('NSql.select : Échec lors de la sélection SQL.', {
                code: 'ERR_SQL_SELECT',
                sql,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return [];
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    /**
     * Sélectionne la première ligne correspondant à la requête.
     *
     * @async
     * @method selectOne
     * @param {string} sql - Requête SQL de sélection.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Object|null>} Première ligne trouvée ou `null`.
     *
     * @example <caption>Exemple 1 : Trouver un utilisateur par ID</caption>
     * const user = await db.selectOne('SELECT * FROM users WHERE id = ?', [1]);
     * console.log('Nom :', user?.name);
     *
     * @example <caption>Exemple 2 : Recherche avec paramètres nommés</caption>
     * const product = await db.selectOne('SELECT * FROM products WHERE code = :code', { code: 'P01' });
     */
    async selectOne(sql, params = []) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) return null;

        if (this.isNative) {
            const res = await this.#requestNative('selectOne', { query: sql, params });
            return NJson.getObject(res, 'data', null);
        }

        if (!this.#ensureDbReady()) return null;

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = this.#normalizeParams(sql, params);
            stmt = this.#db.prepare(cleanSql);
            stmt.bind(cleanParams);
            return stmt.step() ? stmt.getAsObject() : null;
        } catch (err) {
            NLog.error('NSql.selectOne : Échec lors de la sélection SQL.', {
                code: 'ERR_SQL_SELECT_ONE',
                sql,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return null;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    /**
     * Sélectionne toutes les lignes d'une table donnée.
     *
     * @async
     * @method selectAll
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<Array<Object>>} Ensemble des lignes de la table.
     *
     * @example <caption>Exemple 1 : Récupérer tout le catalogue produit</caption>
     * const products = await db.selectAll('products');
     * console.log(`Nombre de produits : ${products.length}`);
     *
     * @example <caption>Exemple 2 : Lister toutes les configurations</caption>
     * const configs = await db.selectAll('settings');
     */
    async selectAll(tableName) {
        if (NStr.isEmpty(tableName)) return [];
        return this.select(`SELECT * FROM \`${this.#escapeIdentifier(tableName)}\``);
    }

    /**
     * Exécute une requête de sélection et formate les colonnes sous forme de liste ou de vecteurs.
     *
     * @async
     * @method selectAsList
     * @param {string} sql - Requête SQL de sélection.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Array<any>|Object<string, Array<any>>|null>} Résultat formaté par colonne ou `null`.
     *
     * @example <caption>Exemple 1 : Colonne unique (retourne un tableau direct)</caption>
     * const ids = await db.selectAsList('SELECT id FROM users');
     * console.log(ids); // [1, 2, 3]
     *
     * @example <caption>Exemple 2 : Plusieurs colonnes (colonnes transposées en vecteurs)</caption>
     * const vectors = await db.selectAsList('SELECT id, name FROM users');
     * console.log(vectors); // { id: [1, 2, 3], name: ['Alice', 'Bob', 'Charlie'] }
     */
    async selectAsList(sql, params = []) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) return null;

        if (this.isNative) {
            const res = await this.#requestNative('selectAsList', { query: sql, params });
            return NJson.get(res, 'data', null);
        }

        const rows = await this.select(sql, params);
        if (rows.length === 0) return null;

        const keys = Object.keys(rows[0]);

        if (keys.length === 1) {
            const singleKey = keys[0];
            return rows.map((r) => r[singleKey]);
        }

        const resultObject = Object.fromEntries(keys.map((k) => [k, []]));
        for (const row of rows) {
            for (const key of keys) {
                resultObject[key].push(row[key]);
            }
        }
        return resultObject;
    }

    /**
     * Compte le nombre de lignes dans une table.
     *
     * @async
     * @method countRows
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Nombre de lignes de la table.
     *
     * @example <caption>Exemple 1 : Compter le nombre de clients</caption>
     * const total = await db.countRows('customers');
     * console.log(`Clients enregistrés : ${total}`);
     *
     * @example <caption>Exemple 2 : Vérifier si une table est vide</caption>
     * if (await db.countRows('logs') === 0) { console.log('Aucun log'); }
     */
    async countRows(tableName) {
        if (NStr.isEmpty(tableName)) return 0;

        if (this.isNative) {
            const res = await this.#requestNative('countRows', { tableName });
            return NJson.getInt(res, 'data', 0);
        }

        const safeTable = this.#escapeIdentifier(tableName);
        const row = await this.selectOne(`SELECT COUNT(*) AS total FROM \`${safeTable}\``);
        return NJson.getInt(row, 'total', 0);
    }

    // =========================================================================
    // Helpers CRUD (Insert, Update, Delete)
    // =========================================================================

    /**
     * Insère un enregistrement dans une table cible.
     *
     * @async
     * @method insert
     * @param {string} tableName - Nom de la table cible.
     * @param {Object<string, any>} data - Données à insérer.
     * @returns {Promise<number|string|boolean>} Identifiant de la ligne insérée ou statut booléen.
     *
     * @example <caption>Exemple 1 : Insérer un utilisateur</caption>
     * const id = await db.insert('users', { name: 'David', age: 30, email: 'david@test.com' });
     * console.log('Nouvel ID :', id);
     *
     * @example <caption>Exemple 2 : Insérer un paramètre</caption>
     * const ok = await db.insert('settings', { key: 'theme', val: 'dark' });
     */
    async insert(tableName, data) {
        if (NStr.isEmpty(tableName) || !NJson.isNJson(data) || NArray.isArray(data) || NJson.isEmpty(data)) return false;

        if (this.isNative) {
            const res = await this.#requestNative('insert', { tableName, data });
            return NJson.get(res, 'data', false);
        }

        if (!this.#ensureDbReady()) return false;

        let stmt = null;
        try {
            const fields = [];
            const values = [];
            NJson.forEach(data, (val, field) => {
                fields.push(field);
                values.push(this.#formatParamValue(val));
            });
            const placeholders = fields.map(() => '?').join(', ');
            const escapedFields = fields.map((f) => `\`${this.#escapeIdentifier(f)}\``).join(', ');
            const safeTable = this.#escapeIdentifier(tableName);

            const sql = `INSERT INTO \`${safeTable}\` (${escapedFields}) VALUES (${placeholders})`;
            stmt = this.#db.prepare(sql);
            stmt.bind(values);
            stmt.step();

            const lastIdRes = this.#db.exec('SELECT last_insert_rowid() AS lastId');
            const generatedId = NJson.get(lastIdRes, [0, 'values', 0, 0], true);

            this.scheduleAutoSave();
            return generatedId;
        } catch (err) {
            NLog.error(`NSql.insert : Échec d'insertion dans "${tableName}".`, {
                code: 'ERR_SQL_INSERT',
                tableName,
                data,
                error: err,
                stack: err ? err.stack : null
            });
            return false;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    /**
     * Met à jour les enregistrements d'une table répondant à une condition.
     *
     * @async
     * @method update
     * @param {string} tableName - Nom de la table.
     * @param {Object<string, any>} data - Données à mettre à jour.
     * @param {string} condition - Clause SQL conditionnelle.
     * @param {Array|Object} [params=[]] - Paramètres de la condition.
     * @returns {Promise<number>} Nombre de lignes modifiées.
     *
     * @example <caption>Exemple 1 : Mettre à jour un produit par son ID</caption>
     * const updated = await db.update('products', { price: 250 }, 'id = ?', [10]);
     * console.log(`${updated} ligne(s) modifiée(s)`);
     *
     * @example <caption>Exemple 2 : Mettre à jour avec paramètres nommés dans la condition</caption>
     * await db.update('users', { active: 1 }, 'role = :r', { r: 'member' });
     */
    async update(tableName, data, condition, params = []) {
        if (NStr.isEmpty(tableName) || !NJson.isNJson(data) || NArray.isArray(data) || NJson.isEmpty(data) || NStr.isEmpty(condition)) return 0;

        if (this.isNative) {
            const res = await this.#requestNative('update', { tableName, data, condition, params });
            return NJson.getInt(res, 'data', 0);
        }

        if (!this.#ensureDbReady()) return 0;

        let stmt = null;
        try {
            const fields = [];
            const values = [];
            NJson.forEach(data, (val, field) => {
                fields.push(field);
                values.push(this.#formatParamValue(val));
            });
            const setClause = fields.map((f) => `\`${this.#escapeIdentifier(f)}\` = ?`).join(', ');
            const safeTable = this.#escapeIdentifier(tableName);

            const { cleanSql: cleanCond, cleanParams: condParams } = this.#normalizeParams(condition, params);
            const fullSql = `UPDATE \`${safeTable}\` SET ${setClause} WHERE ${cleanCond}`;

            stmt = this.#db.prepare(fullSql);
            stmt.bind([...values, ...condParams]);
            stmt.step();

            const rowsModified = typeof this.#db.getRowsModified === 'function' ? this.#db.getRowsModified() : 0;
            if (rowsModified > 0) {
                this.scheduleAutoSave();
            }
            return rowsModified;
        } catch (err) {
            NLog.error(`NSql.update : Échec de mise à jour de "${tableName}".`, {
                code: 'ERR_SQL_UPDATE',
                tableName,
                data,
                condition,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return 0;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    /**
     * Supprime les enregistrements d'une table répondant à une condition.
     *
     * @async
     * @method delete
     * @param {string} tableName - Nom de la table.
     * @param {string} condition - Clause SQL conditionnelle.
     * @param {Array|Object} [params=[]] - Paramètres de la condition.
     * @returns {Promise<number>} Nombre de lignes supprimées.
     *
     * @example <caption>Exemple 1 : Supprimer un élément par ID</caption>
     * const deleted = await db.delete('users', 'id = ?', [5]);
     * console.log('Lignes supprimées :', deleted);
     *
     * @example <caption>Exemple 2 : Supprimer les sessions expirées</caption>
     * await db.delete('sessions', 'expires_at < :now', { now: NDate.timestamp() });
     */
    async delete(tableName, condition, params = []) {
        if (NStr.isEmpty(tableName) || NStr.isEmpty(condition)) return 0;

        if (this.isNative) {
            const res = await this.#requestNative('delete', { tableName, condition, params });
            return NJson.getInt(res, 'data', 0);
        }

        if (!this.#ensureDbReady()) return 0;

        let stmt = null;
        try {
            const safeTable = this.#escapeIdentifier(tableName);
            const { cleanSql: cleanCond, cleanParams: condParams } = this.#normalizeParams(condition, params);
            const fullSql = `DELETE FROM \`${safeTable}\` WHERE ${cleanCond}`;

            stmt = this.#db.prepare(fullSql);
            stmt.bind(condParams);
            stmt.step();

            const rowsModified = typeof this.#db.getRowsModified === 'function' ? this.#db.getRowsModified() : 0;
            if (rowsModified > 0) {
                this.scheduleAutoSave();
            }
            return rowsModified;
        } catch (err) {
            NLog.error(`NSql.delete : Échec de suppression dans "${tableName}".`, {
                code: 'ERR_SQL_DELETE',
                tableName,
                condition,
                params,
                error: err,
                stack: err ? err.stack : null
            });
            return 0;
        } finally {
            if (stmt) {
                try {
                    stmt.free();
                } catch {
                    // Ignore
                }
            }
        }
    }

    // =========================================================================
    // Schéma & Métadonnées (Fields, Primary Key, Auto Increment)
    // =========================================================================

    /**
     * Récupère la liste des noms de champs (colonnes) d'une table.
     *
     * @async
     * @method getTableFields
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<string[]>} Liste des noms des colonnes.
     *
     * @example <caption>Exemple 1 : Obtenir les colonnes de la table users</caption>
     * const fields = await db.getTableFields('users');
     * console.log('Colonnes :', fields); // ['id', 'name', 'email']
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une colonne</caption>
     * if ((await db.getTableFields('products')).includes('barcode')) { ... }
     */
    async getTableFields(tableName) {
        if (NStr.isEmpty(tableName)) return [];

        if (this.isNative) {
            const res = await this.#requestNative('getTableFields', { tableName });
            return NJson.getArray(res, 'data', []);
        }

        const safeTable = this.#escapeIdentifier(tableName);
        const rows = await this.select(`PRAGMA table_info(\`${safeTable}\`)`);
        return rows.map((r) => r.name);
    }

    /**
     * Récupère la clé primaire d'une table.
     *
     * @async
     * @method getPrimaryKey
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<string|string[]|null>} Nom de la clé primaire ou `null`.
     *
     * @example <caption>Exemple 1 : Lire la clé primaire d'une table</caption>
     * const pk = await db.getPrimaryKey('users');
     * console.log('Clé primaire :', pk); // 'id'
     *
     * @example <caption>Exemple 2 : Lire une clé composite</caption>
     * const pk = await db.getPrimaryKey('order_items');
     */
    async getPrimaryKey(tableName) {
        if (NStr.isEmpty(tableName)) return null;

        if (this.isNative) {
            const res = await this.#requestNative('getPrimaryKey', { tableName });
            return NJson.get(res, 'data', null);
        }

        const safeTable = this.#escapeIdentifier(tableName);
        const rows = await this.select(`PRAGMA table_info(\`${safeTable}\`)`);
        const pkFields = rows
            .filter((r) => r.pk > 0)
            .sort((a, b) => a.pk - b.pk)
            .map((r) => r.name);

        if (pkFields.length === 1) return pkFields[0];
        if (pkFields.length > 1) return pkFields;
        return null;
    }

    /**
     * Calcule la prochaine valeur d'identifiant disponible pour une table.
     *
     * @async
     * @method getNextId
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Valeur d'identifiant suivante.
     *
     * @example <caption>Exemple 1 : Obtenir le prochain ID d'utilisateur</caption>
     * const nextId = await db.getNextId('users');
     * console.log('Prochain ID disponible :', nextId);
     *
     * @example <caption>Exemple 2 : Pré-remplir un formulaire avec le prochain ID</caption>
     * form.orderId = await db.getNextId('orders');
     */
    async getNextId(tableName) {
        if (NStr.isEmpty(tableName)) return 1;

        if (this.isNative) {
            const res = await this.#requestNative('getNextId', { tableName });
            return NJson.getInt(res, 'data', 1);
        }

        const seqRow = await this.selectOne('SELECT seq FROM sqlite_sequence WHERE name = ?', [tableName]);
        const seq = NJson.getInt(seqRow, 'seq', null);
        if (seq !== null) {
            return seq + 1;
        }

        return this.generatePrimaryKeyValue(tableName);
    }

    /**
     * Génère la prochaine valeur numérique de clé primaire d'une table.
     *
     * @async
     * @method generatePrimaryKeyValue
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Valeur de clé primaire calculée.
     *
     * @example <caption>Exemple 1 : Générer un identifiant</caption>
     * const newKey = await db.generatePrimaryKeyValue('products');
     *
     * @example <caption>Exemple 2 : Valeur de départ</caption>
     * console.log(await db.generatePrimaryKeyValue('empty_table')); // 1
     */
    async generatePrimaryKeyValue(tableName) {
        const pk = await this.getPrimaryKey(tableName);
        const pkName = NArray.isArray(pk) ? pk[0] : pk;

        if (pkName) {
            const safeTable = this.#escapeIdentifier(tableName);
            const safePk = this.#escapeIdentifier(pkName);
            const row = await this.selectOne(`SELECT MAX(\`${safePk}\`) AS max_val FROM \`${safeTable}\``);
            const maxVal = NJson.getInt(row, 'max_val', null);
            if (maxVal !== null) {
                return maxVal + 1;
            }
        }
        return 1;
    }

    /**
     * Récupère la structure complète des tables et colonnes de la base.
     *
     * @async
     * @method getDbStruct
     * @returns {Promise<Array<{ name: string, columns: Array<Object> }>>} Liste des tables et de leurs colonnes.
     *
     * @example <caption>Exemple 1 : Inspecter le schéma complet de la base</caption>
     * const struct = await db.getDbStruct();
     * console.log(struct);
     *
     * @example <caption>Exemple 2 : Lister toutes les tables existantes</caption>
     * const tableNames = (await db.getDbStruct()).map(t => t.name);
     */
    async getDbStruct() {
        if (!this.isOpen) return [];

        const tables = await this.select(`
            SELECT name FROM sqlite_master
            WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            ORDER BY name
        `);

        const result = [];
        for (const t of tables) {
            const tableName = t.name;
            const columns = await this.select(`PRAGMA table_info(\`${this.#escapeIdentifier(tableName)}\`)`);
            result.push({
                name: tableName,
                columns: columns.map((c) => ({
                    name: c.name,
                    type: c.type,
                    notnull: Boolean(c.notnull),
                    default: c.dflt_value,
                    pk: c.pk
                }))
            });
        }
        return result;
    }

    // =========================================================================
    // Export, Purge & Suppression
    // =========================================================================

    /**
     * Exporte la base de données SQLite sous forme binaire (`Uint8Array`).
     *
     * @async
     * @method export
     * @returns {Promise<Uint8Array|null>} Données binaires exportées ou `null`.
     *
     * @example <caption>Exemple 1 : Exporter la base SQLite en Uint8Array</caption>
     * const bytes = await db.export();
     * console.log('Taille exportée :', bytes?.length, 'octets');
     *
     * @example <caption>Exemple 2 : Écrire dans un stockage personnalisé</caption>
     * const uint8 = await db.export();
     * if (uint8) { console.log(uint8.byteLength); }
     */
    async export() {
        if (this.isNative) {
            const base64 = await this.exportBase64();
            if (!base64) return null;
            const bytes = NCrypto.base64ToBytes(base64);
            return bytes.length > 0 ? bytes : null;
        }

        if (!this.#ensureDbReady()) return null;

        try {
            return this.#db.export();
        } catch (err) {
            NLog.error('NSql.export : Échec de l\'export binaire de la base.', {
                code: 'ERR_SQL_EXPORT_BINARY',
                error: err,
                stack: err ? err.stack : null,
                database: this.#name
            });
            return null;
        }
    }

    /**
     * Exporte la base de données au format Base64.
     *
     * @async
     * @method exportBase64
     * @returns {Promise<string>} Représentation Base64 de la base.
     *
     * @example <caption>Exemple 1 : Obtenir la base encodée en Base64</caption>
     * const b64 = await db.exportBase64();
     * console.log('Longueur Base64 :', b64.length);
     *
     * @example <caption>Exemple 2 : Envoi vers un serveur par API</caption>
     * await NNetwork.post('/api/sync-db', { dbData: await db.exportBase64() });
     */
    async exportBase64() {
        if (this.isNative) {
            const res = await this.#requestNative('export');
            return NJson.getString(res, 'data', '');
        }

        const uint8 = await this.export();
        return uint8 ? NCrypto.bytesToBase64(uint8) : '';
    }

    /**
     * Vide les données de toutes les tables utilisateur de la base.
     *
     * @async
     * @method clear
     * @returns {Promise<boolean>} Statut de purge de la base.
     *
     * @example <caption>Exemple 1 : Vider les données de la base</caption>
     * const ok = await db.clear();
     * console.log('Base vidée :', ok);
     *
     * @example <caption>Exemple 2 : Réinitialisation avant ré-import</caption>
     * await db.clear();
     */
    async clear() {
        if (this.isNative) {
            const res = await this.#requestNative('clear');
            return NJson.getBoolean(res, 'data', false);
        }

        if (!this.#ensureDbReady()) return false;

        try {
            this.#db.run('BEGIN TRANSACTION');
            const tables = await this.select(`
                SELECT name FROM sqlite_master
                WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            `);

            for (const t of tables) {
                this.#db.run(`DELETE FROM \`${this.#escapeIdentifier(t.name)}\``);
            }

            try {
                this.#db.run('DELETE FROM sqlite_sequence');
            } catch {
                // Ignore si sqlite_sequence n'existe pas encore
            }

            this.#db.run('COMMIT');
            this.scheduleAutoSave();
            return true;
        } catch (err) {
            try {
                this.#db.run('ROLLBACK');
            } catch {
                // Ignore
            }
            NLog.error('NSql.clear : Échec lors de la purge des tables.', {
                code: 'ERR_SQL_CLEAR',
                error: err,
                database: this.#name
            });
            return false;
        }
    }

    /**
     * Supprime toutes les tables utilisateur de la base de données.
     *
     * @async
     * @method deleteDb
     * @returns {Promise<boolean>} Statut de suppression des tables.
     *
     * @example <caption>Exemple 1 : Supprimer toutes les tables de la base</caption>
     * const ok = await db.deleteDb();
     * console.log('Base supprimée :', ok);
     *
     * @example <caption>Exemple 2 : Remise à zéro complète</caption>
     * await db.deleteDb();
     */
    async deleteDb() {
        if (this.isNative) {
            const res = await this.#requestNative('deleteDb');
            return NJson.getBoolean(res, 'data', false);
        }

        if (!this.#ensureDbReady()) return false;

        try {
            this.#db.run('BEGIN TRANSACTION');
            const tables = await this.select(`
                SELECT name FROM sqlite_master
                WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            `);

            for (const t of tables) {
                this.#db.run(`DROP TABLE IF EXISTS \`${this.#escapeIdentifier(t.name)}\``);
            }

            this.#db.run('COMMIT');
            this.scheduleAutoSave();
            return true;
        } catch (err) {
            try {
                this.#db.run('ROLLBACK');
            } catch {
                // Ignore
            }
            NLog.error('NSql.deleteDb : Échec lors de la suppression des tables.', {
                code: 'ERR_SQL_DELETE_DB',
                error: err,
                database: this.#name
            });
            return false;
        }
    }

    /**
     * Construit une clause SQL de recherche paramétrée multi-mots avec tri par pertinence.
     *
     * @method buildSearchClause
     * @param {string} queryText - Termes recherchés séparés par des espaces.
     * @param {string[]} fields - Liste des colonnes ciblées.
     * @returns {{ where: string, order: string, params: Object<string, string> }|null} Clauses SQL et paramètres nommés ou `null`.
     *
     * @example <caption>Exemple 1 : Recherche paramétrée sur plusieurs colonnes</caption>
     * const search = db.buildSearchClause('alice paris', ['name', 'city']);
     * if (search) {
     *     const rows = await db.select(
     *         `SELECT * FROM clients WHERE ${search.where} ORDER BY ${search.order}`,
     *         search.params
     *     );
     * }
     *
     * @example <caption>Exemple 2 : Recherche sur une colonne unique</caption>
     * const search = db.buildSearchClause('facture', ['title']);
     */
    buildSearchClause(queryText, fields) {
        if (!NStr.isString(queryText) || NStr.isEmpty(queryText) || !NArray.isArray(fields) || NArray.isEmpty(fields)) {
            return null;
        }

        const validFields = fields
            .filter((f) => NStr.isString(f) && !NStr.isEmpty(NStr.trim(f)))
            .map((f) => NStr.trim(f));
        if (NArray.isEmpty(validFields)) return null;

        const words = NStr.trim(queryText).split(/\s+/).filter(Boolean);
        if (NArray.isEmpty(words)) return null;

        const conditions = [];
        const caseConditions = [];
        const params = {};
        let paramIdx = 0;

        for (const word of words) {
            let weight = validFields.length;
            const escapedWord = word.replace(/[\\%_]/g, '\\$&');

            for (const field of validFields) {
                const safeField = `\`${this.#escapeIdentifier(field)}\``;
                const exactParamName = `n_exact_${paramIdx}`;
                const likeParamName = `n_word_${paramIdx}`;
                paramIdx++;
                params[exactParamName] = word;
                params[likeParamName] = `%${escapedWord}%`;

                conditions.push(`LOWER(${safeField}) LIKE LOWER(:${likeParamName}) ESCAPE '\\'`);

                const scoreExact = 10 + weight;
                const scorePartial = 5 + weight;
                caseConditions.push(
                    `(CASE WHEN LOWER(${safeField}) = LOWER(:${exactParamName}) THEN ${scoreExact} ` +
                    `WHEN LOWER(${safeField}) LIKE LOWER(:${likeParamName}) ESCAPE '\\' THEN ${scorePartial} ELSE 0 END)`
                );
                weight--;
            }
        }

        return {
            where: conditions.length > 0 ? `(${conditions.join(' OR ')})` : '',
            order: caseConditions.length > 0 ? `(${caseConditions.join(' + ')}) DESC` : '',
            params
        };
    }

    /**
     * Construit une clause SQL de pagination `LIMIT` et `OFFSET`.
     *
     * @method buildLimitClause
     * @param {number} limit - Nombre maximal de lignes.
     * @param {number} [offset=0] - Décalage de départ.
     * @returns {string} Clause SQL formatée.
     *
     * @example <caption>Exemple 1 : Limite simple et pagination complète</caption>
     * const c1 = db.buildLimitClause(20); // ' LIMIT 20'
     * const c2 = db.buildLimitClause(25, 50); // ' LIMIT 50, 25'
     *
     * @example <caption>Exemple 2 : Décalage seul</caption>
     * const clause = db.buildLimitClause(0, 50); // ' LIMIT -1 OFFSET 50'
     */
    buildLimitClause(limit, offset = 0) {
        const lim = NNumber.isPositive(limit) ? NNumber.floor(limit, 0) : 0;
        const off = NNumber.isPositive(offset) ? NNumber.floor(offset, 0) : 0;

        if (lim > 0 && off > 0) {
            return ` LIMIT ${off}, ${lim}`;
        }
        if (lim > 0) {
            return ` LIMIT ${lim}`;
        }
        if (off > 0) {
            return ` LIMIT -1 OFFSET ${off}`;
        }
        return '';
    }

    /**
     * Ferme la base SQLite et libère les ressources de l'instance.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'instance NSql</caption>
     * db.destroy();
     * console.log(db.isOpen); // false
     *
     * @example <caption>Exemple 2 : Nettoyer entre deux suites de tests</caption>
     * db.destroy();
     * console.log(db.isInitialized); // false
     */
    destroy() {
        this.close();
        this.#name = 'sqldb';
        this.#initPromise = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes Privées Internes
    // =========================================================================

    /**
     * Retourne la clé de stockage persistant de la base.
     *
     * @private
     * @method #persistKey
     * @returns {string} Clé de persistance.
     *
     * @example <caption>Exemple 1 : Clé de la base par défaut</caption>
     * // this.#persistKey() -> '__nsql__:sqldb'
     *
     * @example <caption>Exemple 2 : Clé d'une base nommée</caption>
     * // this.#persistKey() -> '__nsql__:pos_db'
     */
    #persistKey() {
        return `__nsql__:${this.#name}`;
    }

    /**
     * Charge la dernière version persistée de la base depuis le stockage local.
     *
     * @private
     * @async
     * @method #loadPersisted
     * @returns {Promise<Uint8Array|null>} Données binaires de la base.
     *
     * @example <caption>Exemple 1 : Charger la base persistée</caption>
     * // const bytes = await this.#loadPersisted();
     *
     * @example <caption>Exemple 2 : Vérifier les données chargées</caption>
     * // const bytes = await this.#loadPersisted();
     */
    async #loadPersisted() {
        if (!this.#persist || !NIDB.isAvailable) {
            return null;
        }
        const stored = await NIDB.get(this.#persistKey());
        return stored instanceof Uint8Array && stored.length > 0 ? stored : null;
    }

    /**
     * Enregistre l'état binaire de la base dans le stockage local.
     *
     * @private
     * @async
     * @method #persistToStore
     * @param {Uint8Array} binary - Données binaires de la base.
     * @returns {Promise<boolean>} Indique si la persistance a réussi.
     *
     * @example <caption>Exemple 1 : Persister l'export courant</caption>
     * // await this.#persistToStore(binary);
     *
     * @example <caption>Exemple 2 : Vérifier le statut de persistance</caption>
     * // const ok = await this.#persistToStore(binary);
     */
    async #persistToStore(binary) {
        if (!this.#persist || !NIDB.isAvailable || !(binary instanceof Uint8Array)) {
            return false;
        }
        const key = this.#persistKey();
        const savedKey = await NIDB.put(key, binary);
        if (savedKey === null) {
            NLog.warn('NSql.save : Échec de la persistance de la base dans le stockage local.', {
                code: 'WARN_SQL_PERSIST',
                database: this.#name
            });
            return false;
        }
        return true;
    }

    /**
     * Charge une ressource distante d'initialisation via le réseau.
     *
     * @private
     * @async
     * @method #loadRemoteOption
     * @param {string} url - URL de la ressource à charger.
     * @param {'json'|'text'} responseType - Type de réponse attendu.
     * @param {string} logCode - Code de journalisation associé.
     * @returns {Promise<any>} Données chargées ou `null`.
     *
     * @example <caption>Exemple 1 : Chargement d'une structure JSON</caption>
     * // const schema = await this.#loadRemoteOption('/db/structure.json', 'json', 'ERR_SQL_STRUCTURE_URL');
     *
     * @example <caption>Exemple 2 : Chargement d'un script SQL</caption>
     * // const sql = await this.#loadRemoteOption('/db/seed.sql', 'text', 'ERR_SQL_BASEDATA_URL');
     */
    async #loadRemoteOption(url, responseType, logCode) {
        const targetUrl = NStr.trim(url);
        if (NStr.isEmpty(targetUrl)) {
            return null;
        }
        try {
            const res = await NNetwork.get({ url: targetUrl, responseType });
            if (!NJson.getBoolean(res, 'status', false)) {
                const status = NJson.getInt(res, 'httpStatus', 0);
                NLog.error(`NSql.open : Échec HTTP ${status} lors du chargement de "${targetUrl}".`, {
                    code: logCode,
                    url: targetUrl,
                    status,
                    database: this.#name
                });
                return null;
            }
            return NJson.get(res, 'data', null);
        } catch (err) {
            NLog.error(`NSql.open : Erreur lors du chargement de "${targetUrl}".`, {
                code: logCode,
                url: targetUrl,
                error: err,
                database: this.#name
            });
            return null;
        }
    }

    /**
     * Exporte l'état binaire courant de la base et émet l'événement de sauvegarde.
     *
     * @private
     * @async
     * @method #save
     * @fires NSql#save
     * @param {boolean} [auto=false] - Indique si la sauvegarde est automatique.
     * @returns {Promise<Uint8Array|null>} Données binaires exportées ou `null`.
     *
     * @example <caption>Exemple 1 : Sauvegarde manuelle interne</caption>
     * // const data = await this.#save();
     *
     * @example <caption>Exemple 2 : Sauvegarde automatique interne</caption>
     * // const data = await this.#save(true);
     */
    async #save(auto = false) {
        try {
            if (!this.isOpen) {
                return null;
            }
            const binary = await this.export();
            if (!binary) {
                return null;
            }

            await this.#persistToStore(binary);

            this.emit('save', {
                name: this.#name,
                data: binary,
                auto: Boolean(auto)
            });

            return binary;
        } catch (err) {
            NLog.error('NSql.save : Exception lors de la préparation de sauvegarde SQL.', {
                code: 'ERR_SQL_SAVE',
                error: err,
                database: this.#name
            });
            return null;
        }
    }

    /**
     * Identifie le type d'action d'écriture et la table ciblée par une requête SQL.
     *
     * @private
     * @method #inspectSqlAction
     * @param {string} sql - Requête SQL brute.
     * @returns {{ type: string, table: string }|null} Description de l'action ou `null`.
     *
     * @example <caption>Exemple 1 : Détection d'une insertion</caption>
     * // this.#inspectSqlAction('INSERT INTO users (name) VALUES (?)') -> { type: 'insert', table: 'users' }
     *
     * @example <caption>Exemple 2 : Requête de lecture</caption>
     * // this.#inspectSqlAction('SELECT * FROM users') -> null
     */
    #inspectSqlAction(sql) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) return null;

        // Ignore les commentaires SQL en tête (-- ... et /* ... */)
        let trimmed = NStr.trim(sql);
        let prev;
        do {
            prev = trimmed;
            trimmed = trimmed
                .replace(/^--[^\n]*(?:\n|$)/, '')
                .replace(/^\/\*[\s\S]*?\*\//, '');
            trimmed = NStr.trim(trimmed);
        } while (trimmed !== prev);

        const tableIdent = '(?:(?:[`"\'][^`"\']+[`"\']|[a-zA-Z0-9_]+)\\.)?(?:`([^`]+)`|"([^"]+)"|\'([^\']+)\'|([a-zA-Z0-9_]+))';
        const extractTable = (match) => match[1] || match[2] || match[3] || match[4] || '';

        // INSERT [OR REPLACE|IGNORE...] INTO [schema.]table
        const insertMatch = trimmed.match(new RegExp(`^INSERT\\s+(?:OR\\s+\\w+\\s+)?INTO\\s+${tableIdent}`, 'i'));
        if (insertMatch) {
            return { type: 'insert', table: extractTable(insertMatch) };
        }

        // REPLACE INTO [schema.]table
        const replaceMatch = trimmed.match(new RegExp(`^REPLACE\\s+INTO\\s+${tableIdent}`, 'i'));
        if (replaceMatch) {
            return { type: 'insert', table: extractTable(replaceMatch) };
        }

        // UPDATE [OR ...] [schema.]table
        const updateMatch = trimmed.match(new RegExp(`^UPDATE\\s+(?:OR\\s+\\w+\\s+)?${tableIdent}`, 'i'));
        if (updateMatch) {
            return { type: 'update', table: extractTable(updateMatch) };
        }

        // DELETE FROM [schema.]table
        const deleteMatch = trimmed.match(new RegExp(`^DELETE\\s+FROM\\s+${tableIdent}`, 'i'));
        if (deleteMatch) {
            return { type: 'delete', table: extractTable(deleteMatch) };
        }

        // CREATE TABLE [IF NOT EXISTS] [schema.]table
        const createMatch = trimmed.match(new RegExp(`^CREATE\\s+(?:TEMP\\s+|TEMPORARY\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?${tableIdent}`, 'i'));
        if (createMatch) {
            return { type: 'createTable', table: extractTable(createMatch) };
        }

        // DROP TABLE [IF EXISTS] [schema.]table
        const dropMatch = trimmed.match(new RegExp(`^DROP\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?${tableIdent}`, 'i'));
        if (dropMatch) {
            return { type: 'dropTable', table: extractTable(dropMatch) };
        }

        // ALTER TABLE [schema.]table
        const alterMatch = trimmed.match(new RegExp(`^ALTER\\s+TABLE\\s+${tableIdent}`, 'i'));
        if (alterMatch) {
            return { type: 'alterTable', table: extractTable(alterMatch) };
        }

        return null;
    }

    /**
     * Relaye une action SQLite vers le pont applicatif natif.
     *
     * @private
     * @async
     * @method #requestNative
     * @param {string} actionType - Type d'action demandée.
     * @param {Object} [extraParams={}] - Paramètres transmis.
     * @returns {Promise<{ status: boolean, code: string, data: any, error: string|null, requestId: string|null, meta: Object|null }>} Réponse native normalisée.
     *
     * @example <caption>Exemple 1 : Requête SELECT native</caption>
     * // await this.#requestNative('select', { query: 'SELECT * FROM users', params: [] });
     *
     * @example <caption>Exemple 2 : Export natif</caption>
     * // await this.#requestNative('export');
     */
    async #requestNative(actionType, extraParams = {}) {
        try {
            const params = NJson.merge({ database: this.#name }, extraParams);
            return await NSys.invokeNative({
                type: ['app', 'sql', actionType],
                params
            });
        } catch (err) {
            NLog.error(`NSql : Échec de l'appel natif "${actionType}".`, {
                code: 'ERR_SQL_NATIVE_REQUEST',
                action: actionType,
                error: err,
                stack: err ? err.stack : null,
                database: this.#name
            });
            return {
                status: false,
                code: 'ERR_SQL_NATIVE_REQUEST',
                data: null,
                error: NJson.getString(err, 'message', 'Erreur lors de la requête native.'),
                requestId: null,
                meta: null
            };
        }
    }

    /**
     * Charge et met en cache le module WebAssembly `sql.js`.
     *
     * @private
     * @static
     * @async
     * @method #ensureSqlJsModule
     * @param {string|Function} wasmPath - Chemin du binaire WebAssembly ou fonction de résolution.
     * @returns {Promise<any|null>} Instance du module `sql.js` ou `null`.
     *
     * @example <caption>Exemple 1 : Chargement depuis un chemin WASM</caption>
     * // const SQL = await NSql.#ensureSqlJsModule('/assets/sql-wasm.wasm');
     *
     * @example <caption>Exemple 2 : Chargement avec fonction locateFile personnalisée</caption>
     * // const SQL = await NSql.#ensureSqlJsModule((file) => `/wasm/${file}`);
     */
    static async #ensureSqlJsModule(wasmPath) {
        if (NSql.#sqlJsModule) {
            return NSql.#sqlJsModule;
        }

        if (NSql.#moduleLoadingPromise) {
            return NSql.#moduleLoadingPromise;
        }

        NSql.#moduleLoadingPromise = (async () => {
            try {
                const initSqlJsFn = NSql.#resolveInitSqlJs();
                if (typeof initSqlJsFn !== 'function') {
                    NLog.error('NSql : Le module sql.js (initSqlJs) est introuvable.', {
                        code: 'ERR_SQL_JS_NOT_FOUND'
                    });
                    return null;
                }

                const cleanPath = NStr.isString(wasmPath) ? NStr.trim(wasmPath) : '';
                const locateFile = typeof wasmPath === 'function'
                    ? wasmPath
                    : (filename) => {
                        return NStr.endsWith(cleanPath, '.wasm')
                            ? cleanPath
                            : `${cleanPath.replace(/\/+$/, '')}/${filename}`;
                    };

                const loaded = await initSqlJsFn({ locateFile });
                NSql.#sqlJsModule = loaded;
                return loaded;
            } catch (err) {
                NLog.error('NSql : Échec du chargement du binaire WebAssembly sql.js.', {
                    code: 'ERR_SQL_JS_LOAD_FAILED',
                    error: err,
                    stack: err ? err.stack : null
                });
                return null;
            } finally {
                NSql.#moduleLoadingPromise = null;
            }
        })();

        return NSql.#moduleLoadingPromise;
    }

    /**
     * Recherche la fonction `initSqlJs` disponible dans l'environnement global.
     *
     * @private
     * @static
     * @method #resolveInitSqlJs
     * @returns {Function|null} Fonction `initSqlJs` ou `null`.
     *
     * @example <caption>Exemple 1 : Résolution depuis globalThis</caption>
     * // const fn = NSql.#resolveInitSqlJs();
     *
     * @example <caption>Exemple 2 : Vérification de disponibilité</caption>
     * // if (typeof NSql.#resolveInitSqlJs() === 'function') { ... }
     */
    static #resolveInitSqlJs() {
        if (typeof globalThis !== 'undefined' && typeof globalThis.initSqlJs === 'function') {
            return globalThis.initSqlJs;
        }
        if (typeof window !== 'undefined' && typeof window.initSqlJs === 'function') {
            return window.initSqlJs;
        }
        if (typeof self !== 'undefined' && typeof self.initSqlJs === 'function') {
            return self.initSqlJs;
        }
        return null;
    }

    /**
     * Vérifie la disponibilité de l'instance SQLite active.
     *
     * @private
     * @method #ensureDbReady
     * @returns {boolean} Statut de disponibilité de la base.
     *
     * @example <caption>Exemple 1 : Garde avant requête</caption>
     * // if (!this.#ensureDbReady()) return [];
     *
     * @example <caption>Exemple 2 : Contrôle d'état</caption>
     * // const ready = this.#ensureDbReady();
     */
    #ensureDbReady() {
        if (!this.#db) {
            NLog.warn('NSql : La base de données n\'est pas initialisée. Appelez d\'abord await db.open().', {
                code: 'WARN_SQL_NOT_INITIALIZED',
                database: this.#name
            });
            return false;
        }
        return true;
    }

    /**
     * Normalise une requête SQL et ses paramètres nommés ou positionnels.
     *
     * @private
     * @method #normalizeParams
     * @param {string} sql - Requête SQL source.
     * @param {Array|Object} params - Paramètres positionnels ou nommés.
     * @returns {{ cleanSql: string, cleanParams: Array<any> }} Requête normalisée et paramètres ordonnés.
     *
     * @example <caption>Exemple 1 : Paramètres nommés</caption>
     * // this.#normalizeParams('SELECT * FROM users WHERE id = :id', { id: 5 })
     * // -> { cleanSql: 'SELECT * FROM users WHERE id = ?', cleanParams: [5] }
     *
     * @example <caption>Exemple 2 : Paramètres positionnels</caption>
     * // this.#normalizeParams('SELECT * FROM users WHERE id = ?', [5])
     * // -> { cleanSql: 'SELECT * FROM users WHERE id = ?', cleanParams: [5] }
     */
    #normalizeParams(sql, params) {
        if (!NStr.isString(sql) || NStr.isEmpty(sql)) {
            return { cleanSql: '', cleanParams: [] };
        }

        if (!params || (NArray.isArray(params) && NArray.isEmpty(params))) {
            return { cleanSql: sql, cleanParams: [] };
        }

        if (NArray.isArray(params)) {
            return {
                cleanSql: sql,
                cleanParams: params.map((p) => this.#formatParamValue(p))
            };
        }

        if (NJson.isNJson(params) && !NArray.isArray(params)) {
            const cleanParams = [];
            const len = sql.length;
            let resultSql = '';
            let i = 0;

            while (i < len) {
                const char = sql[i];

                // 1. Chaîne entre apostrophes simples '...' (avec support des échappements '')
                if (char === "'") {
                    resultSql += char;
                    i++;
                    while (i < len) {
                        const c = sql[i];
                        resultSql += c;
                        if (c === "'") {
                            if (i + 1 < len && sql[i + 1] === "'") {
                                i++;
                                resultSql += sql[i];
                            } else {
                                i++;
                                break;
                            }
                        }
                        i++;
                    }
                    continue;
                }

                // 2. Chaîne entre guillemets doubles "..."
                if (char === '"') {
                    resultSql += char;
                    i++;
                    while (i < len) {
                        const c = sql[i];
                        resultSql += c;
                        if (c === '"') {
                            if (i + 1 < len && sql[i + 1] === '"') {
                                i++;
                                resultSql += sql[i];
                            } else {
                                i++;
                                break;
                            }
                        }
                        i++;
                    }
                    continue;
                }

                // 3. Identifiant entre backticks `...` (avec support des échappements ``)
                if (char === '`') {
                    resultSql += char;
                    i++;
                    while (i < len) {
                        const c = sql[i];
                        resultSql += c;
                        if (c === '`') {
                            if (i + 1 < len && sql[i + 1] === '`') {
                                i++;
                                resultSql += sql[i];
                            } else {
                                i++;
                                break;
                            }
                        }
                        i++;
                    }
                    continue;
                }

                // 4. Commentaire mono-ligne -- ...
                if (char === '-' && i + 1 < len && sql[i + 1] === '-') {
                    while (i < len && sql[i] !== '\n') {
                        resultSql += sql[i];
                        i++;
                    }
                    continue;
                }

                // 5. Commentaire multi-lignes /* ... */
                if (char === '/' && i + 1 < len && sql[i + 1] === '*') {
                    resultSql += '/*';
                    i += 2;
                    while (i < len) {
                        if (sql[i] === '*' && i + 1 < len && sql[i + 1] === '/') {
                            resultSql += '*/';
                            i += 2;
                            break;
                        }
                        resultSql += sql[i];
                        i++;
                    }
                    continue;
                }

                // 6. Opérateur double deux-points :: (ex. cast) préservé tel quel
                if (char === ':' && i + 1 < len && sql[i + 1] === ':') {
                    resultSql += '::';
                    i += 2;
                    continue;
                }

                // 7. Paramètre nommé :paramName (accepte les clés `paramName` ou `:paramName`)
                if (char === ':' && i + 1 < len && /[a-zA-Z_]/.test(sql[i + 1])) {
                    let key = '';
                    i++; // saute le ':'
                    while (i < len && /[a-zA-Z0-9_]/.test(sql[i])) {
                        key += sql[i];
                        i++;
                    }

                    const prefixedKey = `:${key}`;
                    if (NJson.has(params, key)) {
                        cleanParams.push(this.#formatParamValue(NJson.get(params, key)));
                    } else if (NJson.has(params, prefixedKey)) {
                        cleanParams.push(this.#formatParamValue(NJson.get(params, prefixedKey)));
                    } else {
                        NLog.warn(`NSql : Paramètre nommé manquant "${key}". Liaison avec null.`, {
                            code: 'WARN_SQL_MISSING_PARAM',
                            key,
                            sql
                        });
                        cleanParams.push(null);
                    }
                    resultSql += '?';
                    continue;
                }

                // Caractère standard
                resultSql += char;
                i++;
            }

            return { cleanSql: resultSql, cleanParams };
        }

        return {
            cleanSql: sql,
            cleanParams: [this.#formatParamValue(params)]
        };
    }

    /**
     * Convertit une valeur JavaScript en type compatible avec SQLite.
     *
     * @private
     * @method #formatParamValue
     * @param {any} val - Valeur source.
     * @returns {any} Valeur normalisée pour SQLite.
     *
     * @example <caption>Exemple 1 : Booléen et Date</caption>
     * // this.#formatParamValue(true) -> 1
     * // this.#formatParamValue(new Date(0)) -> '1970-01-01T00:00:00.000Z'
     *
     * @example <caption>Exemple 2 : Objet sérialisé</caption>
     * // this.#formatParamValue({ a: 1 }) -> '{"a":1}'
     */
    #formatParamValue(val) {
        if (val === undefined || val === null) {
            return null;
        }
        if (typeof val === 'number') {
            return Number.isFinite(val) ? val : null;
        }
        if (typeof val === 'boolean') {
            return val ? 1 : 0;
        }
        if (val instanceof Date) {
            return NDate.isValid(val) ? val.toISOString() : null;
        }
        if (typeof val === 'bigint') {
            return (val >= BigInt(Number.MIN_SAFE_INTEGER) && val <= BigInt(Number.MAX_SAFE_INTEGER))
                ? Number(val)
                : val.toString();
        }
        if (val instanceof Uint8Array) {
            return val;
        }
        if (typeof val === 'object') {
            return NJson.stringify(val, { fallback: String(val) });
        }
        return val;
    }

    /**
     * Échappe un identifiant SQL.
     *
     * @private
     * @method #escapeIdentifier
     * @param {string} name - Nom d'identifiant à échapper.
     * @returns {string} Identifiant échappé.
     *
     * @example <caption>Exemple 1 : Identifiant simple</caption>
     * // this.#escapeIdentifier('users') -> 'users'
     *
     * @example <caption>Exemple 2 : Identifiant contenant un backtick</caption>
     * // this.#escapeIdentifier('my`table') -> 'my``table'
     */
    #escapeIdentifier(name) {
        return String(name).replace(/`/g, '``');
    }

    /**
     * Crée et initialise une nouvelle instance de `NSql`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options d'initialisation de la base SQLite.
     * @returns {NSql} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const db = NSql.create({ name: 'app_db', wasmPath: '/assets/sql-wasm.wasm' });
     * await db.open();
     *
     * @example <caption>Exemple 2 : Création avec structure de tables</caption>
     * const db = NSql.create({
     *     wasmPath: '/assets/sql-wasm.wasm',
     *     dbStructure: { users: 'CREATE TABLE users (id INTEGER PRIMARY KEY)' }
     * });
     * await db.open();
     */
    static create(options = {}) {
        return super.create(options);
    }
}


export default NSql;
