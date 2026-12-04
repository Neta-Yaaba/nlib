/**
 * @file NSql.js
 * @module @nlib/js-backend/database/NSql
 * @description Gestionnaire de base de données SQLite (`sql.js` WebAssembly et pont applicatif natif) avec persistance IndexedDB et événements réactifs.
 */

import { NEvent } from '../core/NEvent.js';
import { NConfig } from '../config/NConfig.js';
import { NIDB } from './NIDB.js';
import { NLog } from '../log/NLog.js';
import { NSys } from '../system/NSys.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NNetwork } from '../requests/NNetwork.js';
import NEnv from '../environment/NEnv.js';

/**
 * Structure de réponse standardisée pour les opérations NSql.
 * @typedef {Object} NSqlResponse
 * @property {boolean} ok - Indique si l'opération a réussi.
 * @property {any} [data=null] - Les données retournées par l'opération.
 * @property {string|null} [error=null] - Message d'erreur explicite en cas d'échec.
 * @property {string|null} [code=null] - Code d'erreur machine.
 */

/**
 * @class NSql
 * @classdesc Gestionnaire statique de base de données relationnelle SQLite (`sql.js` WebAssembly ou pont applicatif natif).
 *
 * @example <caption>Exemple 1 : Initialiser une base SQLite avec une structure déclarative</caption>
 * NConfig.configure({
 *     sql: {
 *         wasmPath: '/assets/sql-wasm.wasm',
 *         dbStructure: {
 *             users: 'CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT);'
 *         }
 *     }
 * });
 * await NSql.init();
 * const insertRes = await NSql.insert('users', { name: 'Alice', email: 'alice@test.com' });
 * console.log('Nouvel ID inséré :', insertRes);
 *
 * @example <caption>Exemple 2 : Requêtes paramétrées (nommées ou positionnelles)</caption>
 * const user = await NSql.selectOne('SELECT * FROM users WHERE id = :id', { id: 1 });
 * console.log('Utilisateur trouvé :', user?.name);
 *
 * @example <caption>Exemple 3 : Transaction atomique</caption>
 * const txRes = await NSql.transaction(async (tx) => {
 *     await tx.insert('users', { name: 'Bob', email: 'bob@test.com' });
 *     await tx.insert('users', { name: 'Charlie', email: 'charlie@test.com' });
 *     return true;
 * });
 * console.log('Transaction réussie :', txRes.ok);
 */
export class NSql {

    // =========================================================================
    // Propriétés statiques privées
    // =========================================================================

    /**
     * Instance mise en cache du module WASM sql.js.
     * @type {any}
     * @private
     */
    static #sqlJsModule = null;

    /**
     * Promesse de chargement de sql.js en cours pour éviter les chargements simultanés redondants.
     * @type {Promise<any>|null}
     * @private
     */
    static #moduleLoadingPromise = null;

    /**
     * Bus d'événements statique de `NSql`.
     * @type {NEvent}
     * @private
     */
    static #event = new NEvent();

    /**
     * Instance de la base SQLite ouverte (SQL.Database de sql.js).
     * @type {any}
     * @private
     */
    static #db = null;

    /**
     * Nom logique de la base ou identifiant de session.
     * @type {string}
     * @private
     */
    static #name = 'sqldb';

    /**
     * Indique si la base a été initialisée et est prête pour les requêtes.
     * @type {boolean}
     * @private
     */
    static #isInitialized = false;

    /**
     * Verrou de promesse d'initialisation pour empêcher les initialisations concurrentes.
     * @type {Promise<boolean>|null}
     * @private
     */
    static #initPromise = null;

    /**
     * Profondeur d'imbrication des transactions courantes pour la gestion des SAVEPOINTs.
     * @type {number}
     * @private
     */
    static #transactionDepth = 0;

    /**
     * Identifiant de timer actif pour la sauvegarde automatique (`setTimeout`).
     * @type {any}
     * @private
     */
    static #autoSaveTimer = null;

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Retourne le bus d'événements statique de `NSql`.
     *
     * @static
     * @readonly
     * @type {NEvent}
     *
     * @example <caption>Exemple 1 : Écouter une insertion sur une table</caption>
     * NSql.event.on('insert:users', ({ data }) => console.log('Nouvel utilisateur :', data));
     *
     * @example <caption>Exemple 2 : Écouter tout changement sur la base</caption>
     * NSql.event.on('change', (evt) => console.log(evt.type, evt.table));
     */
    static get event() {
        return NSql.#event;
    }

    /**
     * Retourne le nom logique de la base de données.
     *
     * @static
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire le nom de la base</caption>
     * console.log(NSql.name); // 'sqldb'
     *
     * @example <caption>Exemple 2 : Utilisation dans un message de journalisation</caption>
     * console.log(`Base active : ${NSql.name}`);
     */
    static get name() {
        return NSql.#name;
    }

    /**
     * Indique si la base est initialisée et prête à recevoir des requêtes.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'initialisation</caption>
     * if (!NSql.isInitialized) { await NSql.init(); }
     *
     * @example <caption>Exemple 2 : Condition avant fermeture</caption>
     * console.log('Prêt :', NSql.isInitialized);
     */
    static get isInitialized() {
        return NSql.#isInitialized;
    }

    /**
     * Indique si la base est actuellement ouverte et opérationnelle.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si la base est ouverte</caption>
     * if (NSql.isOpen) { console.log('Base active'); }
     *
     * @example <caption>Exemple 2 : Condition d'export</caption>
     * if (NSql.isOpen) { await NSql.export(); }
     */
    static get isOpen() {
        return NSql.#isInitialized && Boolean(NSql.#db || NSql.#isNativeApp());
    }

    /**
     * Indique si le moteur SQL s'exécute via le pont applicatif natif.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Détecter le mode natif</caption>
     * console.log('SQLite natif :', NSql.isNative);
     *
     * @example <caption>Exemple 2 : Différencier WebAssembly et natif</caption>
     * if (!NSql.isNative) { console.log('Moteur WebAssembly sql.js'); }
     */
    static get isNative() {
        return NSql.#isNativeApp();
    }

    /**
     * Retourne l'instance sous-jacente `SQL.Database` en mode WebAssembly `sql.js`.
     *
     * @static
     * @readonly
     * @type {any}
     *
     * @example <caption>Exemple 1 : Accéder à l'objet SQL.Database</caption>
     * const rawDb = NSql.rawDatabase;
     *
     * @example <caption>Exemple 2 : Vérification de présence</caption>
     * if (NSql.rawDatabase) { console.log('Moteur sql.js actif'); }
     */
    static get rawDatabase() {
        return NSql.#db;
    }

    // =========================================================================
    // Initialisation & Cycle de Vie
    // =========================================================================

    /**
     * Initialise la base de données SQL à partir de la configuration `sql` dans `NConfig` et des options fournies.
     * Tente de restaurer les données persistées dans `NIDB` via `loadFromIndexedDB()`
     * avant d'utiliser `dbBase64Data`, `dbBaseData`/`dbBaseDataUrl` ou de créer les tables de `dbStructure`/`dbStructureUrl`.
     *
     * @static
     * @async
     * @method init
     * @param {Object} [options={}] - Options complémentaires fusionnées avec `NConfig.getObject('sql', {})`.
     * @param {string} [options.dbStructureUrl] - URL d'un fichier JSON décrivant `dbStructure` chargé via `NNetwork`.
     * @param {string} [options.dbBaseDataUrl] - URL d'un script SQL initial (`dbBaseData`) chargé via `NNetwork`.
     * @returns {Promise<boolean>} `true` si l'initialisation a réussi, `false` sinon.
     *
     * @example <caption>Exemple 1 : Initialisation depuis NConfig</caption>
     * NConfig.configure({ sql: { name: 'app_db', wasmPath: '/assets/sql-wasm.wasm' } });
     * const ok = await NSql.init();
     * console.log('Base prête :', ok);
     *
     * @example <caption>Exemple 2 : Initialisation avec structure distante</caption>
     * await NSql.init({
     *     wasmPath: '/assets/sql-wasm.wasm',
     *     dbStructureUrl: '/db/structure.json'
     * });
     */
    static async init(options = {}) {
        if (NSql.#initPromise) {
            return NSql.#initPromise;
        }
        if (NSql.#isInitialized) {
            return true;
        }

        const configOpts = NConfig.getObject('sql', {});
        const opts = NJson.isPlainObject(options) ? { ...configOpts, ...options } : configOpts;
        NSql.#name = NJson.getString(opts, 'name', 'sqldb');

        NSql.#initPromise = (async () => {
            let hasExistingData = false;

            // 1. Détection environnement Application / WebView native
            if (NEnv.isWebView) {
                try {
                    const res = await NSql.#requestNative('init', opts);
                    NSql.#isInitialized = res?.ok ?? Boolean(res);
                    if (!NSql.#isInitialized) {
                        return false;
                    }
                    hasExistingData = Boolean(res?.exists ?? res?.data?.exists ?? res?.hasDatabase ?? false);
                } catch (err) {
                    NLog.error('NSql.init : Échec de l\'initialisation SQLite native.', {
                        code: 'ERR_SQL_NATIVE_INIT',
                        error: err,
                        stack: err?.stack,
                        database: NSql.#name
                    });
                    NSql.#isInitialized = false;
                    return false;
                }
            } else {
                const hasValidWasmPath =
                    typeof opts.wasmPath === 'function' ||
                    (typeof opts.wasmPath === 'string' && opts.wasmPath.trim().length > 0);
                if (!hasValidWasmPath) {
                    return false;
                }

                // 2. Initialisation WebAssembly sql.js
                try {
                    const SQL = await NSql.#ensureSqlJsModule(opts.wasmPath);
                    if (!SQL) {
                        NLog.error('NSql.init : Module sql.js non disponible pour l\'initialisation.', {
                            code: 'ERR_SQL_JS_UNAVAILABLE',
                            database: NSql.#name
                        });
                        NSql.#isInitialized = false;
                        return false;
                    }

                    if (NSql.#db) {
                        NSql.close();
                    }

                    let initialBinaryData = await NSql.loadFromIndexedDB();
                    if (!initialBinaryData && typeof opts.dbBase64Data === 'string' && opts.dbBase64Data.trim()) {
                        initialBinaryData = NSql.#base64ToUint8(opts.dbBase64Data);
                    }

                    if (initialBinaryData && initialBinaryData.length > 0) {
                        NSql.#db = new SQL.Database(initialBinaryData);
                    } else {
                        NSql.#db = new SQL.Database();
                    }

                    if (typeof opts.dbBaseData === 'string' && opts.dbBaseData.trim()) {
                        NSql.#db.run(opts.dbBaseData);
                        hasExistingData = true;
                    } else if ((!initialBinaryData || initialBinaryData.length === 0) && NStr.isString(opts.dbBaseDataUrl) && !NStr.isEmpty(NStr.trim(opts.dbBaseDataUrl))) {
                        const remoteBaseData = await NSql.#loadRemoteOption(opts.dbBaseDataUrl, 'text', 'ERR_SQL_BASEDATA_URL');
                        if (NStr.isString(remoteBaseData) && !NStr.isEmpty(NStr.trim(remoteBaseData))) {
                            NSql.#db.run(remoteBaseData);
                            hasExistingData = true;
                        } else {
                            hasExistingData = false;
                        }
                    } else {
                        hasExistingData = Boolean(initialBinaryData && initialBinaryData.length > 0);
                    }

                    NSql.#isInitialized = true;
                } catch (err) {
                    NLog.error('NSql.init : Échec de l\'initialisation du moteur sql.js.', {
                        code: 'ERR_SQL_INIT_FAILED',
                        error: err,
                        stack: err?.stack,
                        database: NSql.#name
                    });
                    if (NSql.#db) {
                        try {
                            NSql.#db.close();
                        } catch {
                            // ignore
                        }
                        NSql.#db = null;
                    }
                    NSql.#isInitialized = false;
                    return false;
                }
            }

            // 3. Création des tables (natif ou WebAssembly) si aucune base existante n'a été chargée
            if (!hasExistingData) {
                try {
                    if (NJson.isPlainObject(opts.dbStructure)) {
                        await NSql.createTables(opts.dbStructure);
                    } else if (NStr.isString(opts.dbStructureUrl) && !NStr.isEmpty(NStr.trim(opts.dbStructureUrl))) {
                        const remoteStructure = await NSql.#loadRemoteOption(opts.dbStructureUrl, 'json', 'ERR_SQL_STRUCTURE_URL');
                        if (NJson.isPlainObject(remoteStructure)) {
                            await NSql.createTables(remoteStructure);
                        }
                    }
                } catch (err) {
                    NLog.error('NSql.init : Échec du chargement ou de la création de la structure.', {
                        code: 'ERR_SQL_STRUCTURE_INIT',
                        error: err,
                        stack: err?.stack,
                        database: NSql.#name
                    });
                    return false;
                }
            }

            return true;
        })();

        try {
            return await NSql.#initPromise;
        } finally {
            NSql.#initPromise = null;
        }
    }

    /**
     * Charge une ressource distante (`dbStructureUrl` ou `dbBaseDataUrl`) via `NNetwork`.
     *
     * @private
     * @static
     * @async
     * @method #loadRemoteOption
     * @param {string} url - URL de la ressource à charger.
     * @param {'json'|'text'} responseType - Type de réponse attendu.
     * @param {string} logCode - Code d'erreur utilisé pour la journalisation `NLog`.
     * @returns {Promise<any>} Données chargées ou `null` en cas d'échec.
     */
    static async #loadRemoteOption(url, responseType, logCode) {
        const targetUrl = NStr.trim(url);
        if (NStr.isEmpty(targetUrl)) {
            return null;
        }
        try {
            const res = await NNetwork.get(targetUrl, { responseType });
            if (!res || !res.ok) {
                NLog.error(`NSql.init : Échec HTTP ${res?.status ?? 0} lors du chargement de "${targetUrl}".`, {
                    code: logCode,
                    url: targetUrl,
                    status: res?.status ?? 0,
                    database: NSql.#name
                });
                return null;
            }
            return res.data ?? null;
        } catch (err) {
            NLog.error(`NSql.init : Erreur lors du chargement de "${targetUrl}".`, {
                code: logCode,
                url: targetUrl,
                error: err,
                database: NSql.#name
            });
            return null;
        }
    }

    /**
     * Ferme la connexion à la base de données et libère toutes les ressources WebAssembly allouées.
     *
     * @static
     * @method close
     * @returns {boolean} `true` si la base est fermée.
     *
     * @example <caption>Exemple 1 : Fermer la base SQLite</caption>
     * NSql.close();
     *
     * @example <caption>Exemple 2 : Vérifier la fermeture</caption>
     * const closed = NSql.close();
     * console.log('Fermé :', closed);
     */
    static close() {
        NSql.cancelAutoSave();
        if (NSql.#db) {
            try {
                NSql.#db.close();
            } catch (err) {
                NLog.warn('NSql.close : Avertissement lors de la fermeture de la base.', {
                    code: 'WARN_SQL_CLOSE',
                    error: err,
                    database: NSql.#name
                });
            }
            NSql.#db = null;
        }
        NSql.#isInitialized = false;
        NSql.#transactionDepth = 0;
        return true;
    }

    // =========================================================================
    // Persistance IndexedDB (Sauvegarde & Restauration WebAssembly)
    // =========================================================================

    /**
     * Sauvegarde l'état binaire courant de la base SQLite (`export()`) dans le magasin `'ntable'` de `NIDB`.
     *
     * @static
     * @async
     * @method saveToIndexedDB
     * @returns {Promise<{ ok: boolean, error?: string }>} Statut de la sauvegarde.
     *
     * @example <caption>Exemple 1 : Sauvegarder la base SQL dans IndexedDB</caption>
     * await NSql.insert('orders', { client: 'Bob', total: 4200 });
     * const res = await NSql.saveToIndexedDB();
     * if (res.ok) console.log('Base SQL sauvegardée');
     *
     * @example <caption>Exemple 2 : Vérifier le résultat de la sauvegarde</caption>
     * const res = await NSql.saveToIndexedDB();
     * console.log(res.ok, res.error);
     */
    static async saveToIndexedDB() {
        try {
            if (!NSql.isOpen) {
                return { ok: false, error: 'Base SQL fermée ou non initialisée.' };
            }
            const binary = await NSql.export();
            if (!binary) {
                return { ok: false, error: 'Échec de l\'export binaire SQLite.' };
            }

            const key = `__sql_db_${NSql.#name}__`;
            const putRes = await NIDB.put(key, binary);

            return {
                ok: Boolean(putRes?.ok),
                ...(putRes?.error ? { error: putRes.error } : {})
            };
        } catch (err) {
            NLog.error('NSql.saveToIndexedDB : Exception lors de la sauvegarde SQL dans IndexedDB.', {
                code: 'ERR_SQL_SAVE_IDB',
                error: err,
                database: NSql.#name
            });
            return { ok: false, error: err?.message || String(err) };
        }
    }

    /**
     * Charge les données binaires SQLite précédemment persistées dans `NIDB`.
     *
     * @static
     * @async
     * @method loadFromIndexedDB
     * @returns {Promise<Uint8Array|null>} Données binaires SQLite exportées ou `null`.
     *
     * @example <caption>Exemple 1 : Charger les données binaires sauvegardées</caption>
     * const bytes = await NSql.loadFromIndexedDB();
     * if (bytes) console.log('Taille sauvegardée :', bytes.length);
     *
     * @example <caption>Exemple 2 : Vérifier l'existence d'une sauvegarde</caption>
     * const hasBackup = (await NSql.loadFromIndexedDB()) !== null;
     */
    static async loadFromIndexedDB() {
        try {
            const key = `__sql_db_${NSql.#name}__`;
            const getRes = await NIDB.get(key);
            if (getRes?.ok && getRes.data) {
                return getRes.data;
            }
            return null;
        } catch (err) {
            NLog.warn('NSql.loadFromIndexedDB : Aucune sauvegarde SQL trouvée dans IndexedDB.', {
                code: 'WARN_SQL_LOAD_IDB',
                error: err,
                database: NSql.#name
            });
            return null;
        }
    }

    /**
     * Planifie une sauvegarde automatique différée de la base SQL dans IndexedDB (`saveToIndexedDB()`).
     *
     * @static
     * @method scheduleAutoSave
     * @param {number} [delayMs] - Délai d'attente en millisecondes.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Planifier une sauvegarde avec le délai par défaut</caption>
     * NSql.scheduleAutoSave();
     *
     * @example <caption>Exemple 2 : Planifier avec un délai de 1 seconde</caption>
     * NSql.scheduleAutoSave(1000);
     */
    static scheduleAutoSave(delayMs) {
        if (NSql.isNative) {
            return;
        }

        const wait = typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs >= 0
            ? Math.floor(delayMs)
            : 500;

        if (NSql.#autoSaveTimer) {
            clearTimeout(NSql.#autoSaveTimer);
            NSql.#autoSaveTimer = null;
        }

        NSql.#autoSaveTimer = setTimeout(async () => {
            NSql.#autoSaveTimer = null;
            await NSql.saveToIndexedDB();
        }, wait);
    }

    /**
     * Annule toute sauvegarde automatique planifiée en attente d'exécution.
     *
     * @static
     * @method cancelAutoSave
     * @returns {boolean} `true` si un timer était planifié et a été annulé, sinon `false`.
     *
     * @example <caption>Exemple 1 : Annuler une sauvegarde en attente</caption>
     * const cancelled = NSql.cancelAutoSave();
     * console.log('Annulée :', cancelled);
     *
     * @example <caption>Exemple 2 : Nettoyer avant fermeture</caption>
     * NSql.cancelAutoSave();
     */
    static cancelAutoSave() {
        if (NSql.#autoSaveTimer) {
            clearTimeout(NSql.#autoSaveTimer);
            NSql.#autoSaveTimer = null;
            return true;
        }
        return false;
    }

    /**
     * Force l'exécution immédiate de la sauvegarde automatique en attente.
     *
     * @static
     * @async
     * @method flushAutoSave
     * @returns {Promise<{ ok: boolean, error?: string }|null>} Résultat de `saveToIndexedDB()` ou `null` si aucune sauvegarde n'était planifiée.
     *
     * @example <caption>Exemple 1 : Purger une sauvegarde planifiée avant navigation</caption>
     * await NSql.flushAutoSave();
     *
     * @example <caption>Exemple 2 : Vérifier le statut retourné</caption>
     * const res = await NSql.flushAutoSave();
     * if (res?.ok) console.log('Sauvegarde exécutée');
     */
    static async flushAutoSave() {
        if (NSql.#autoSaveTimer) {
            clearTimeout(NSql.#autoSaveTimer);
            NSql.#autoSaveTimer = null;
            return await NSql.saveToIndexedDB();
        }
        return null;
    }

    // =========================================================================
    // Création & Gestion des Tables
    // =========================================================================

    /**
     * Crée une table dans la base à partir de son nom et de son instruction SQL de création.
     *
     * @async
     * @method createTable
     * @param {string} tableName - Nom de la table.
     * @param {string} sqlCreateTable - Requête SQL `CREATE TABLE`.
     * @returns {Promise<boolean>}
     *
     * @example <caption>Exemple 1 : Créer une table utilisateurs</caption>
     * const ok = await sql.createTable('users', 'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT);');
     * console.log('Table créée :', ok);
     *
     * @example <caption>Exemple 2 : Créer une table de configuration</caption>
     * await sql.createTable('settings', 'CREATE TABLE settings (key TEXT PRIMARY KEY, val TEXT);');
     */
    static async createTable(tableName, sqlCreateTable) {
        if (!tableName || !sqlCreateTable) return false;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('createTable', { tableName, sqlCreateTable });
            const ok = Boolean(res?.ok ?? res);
            if (ok) {
                NSql.#emitChange('createTable', tableName, { sql: sqlCreateTable });
            }
            return ok;
        }

        if (!NSql.#ensureDbReady()) return false;

        try {
            NSql.#db.run(sqlCreateTable);
            NSql.#emitChange('createTable', tableName, { sql: sqlCreateTable });
            return true;
        } catch (err) {
            NLog.error(`NSql.createTable : Échec de la création de la table "${tableName}".`, {
                code: 'ERR_SQL_CREATE_TABLE',
                tableName,
                sql: sqlCreateTable,
                error: err,
                stack: err?.stack
            });
            return false;
        }
    }

    /**
     * Crée plusieurs tables à partir d'un dictionnaire `{ tableName: sqlCreateTable }`.
     *
     * @static
     * @async
     * @method createTables
     * @param {Object<string, string>} dbStructure - Structure des tables.
     * @returns {Promise<boolean>}
     *
     * @example <caption>Exemple 1 : Créer un jeu complet de tables</caption>
     * await NSql.createTables({
     *     clients: 'CREATE TABLE clients (id INTEGER PRIMARY KEY, nom TEXT);',
     *     factures: 'CREATE TABLE factures (id INTEGER PRIMARY KEY, montant REAL, client_id INTEGER);'
     * });
     *
     * @example <caption>Exemple 2 : Vérification du succès groupé</caption>
     * const success = await NSql.createTables(schema);
     */
    static async createTables(dbStructure) {
        if (!dbStructure || typeof dbStructure !== 'object') return false;

        for (const [tableName, sqlCreate] of Object.entries(dbStructure)) {
            const ok = await NSql.createTable(tableName, sqlCreate);
            if (!ok) return false;
        }
        return true;
    }

    // =========================================================================
    // Exécution de Requêtes (Query & Selections)
    // =========================================================================

    /**
     * Exécute une requête SQL d'action (`INSERT`, `UPDATE`, `DELETE`, DDL) sans attendre de résultats.
     *
     * @static
     * @async
     * @method query
     * @param {string} sql - Requête SQL à exécuter.
     * @param {Array|Object} [params=[]] - Paramètres nommés (`{ key: val }`) ou positionnels (`[val1, val2]`).
     * @returns {Promise<boolean>} `true` si la requête s'est exécutée avec succès, `false` sinon.
     *
     * @example <caption>Exemple 1 : Créer un index via query()</caption>
     * await NSql.query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);');
     *
     * @example <caption>Exemple 2 : Suppression avec paramètres nommés</caption>
     * await NSql.query('DELETE FROM users WHERE age < :minAge', { minAge: 18 });
     */
    static async query(sql, params = []) {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('query', { query: sql, params });
            const ok = Boolean(res?.ok ?? res);
            if (ok) {
                const action = NSql.#inspectSqlAction(sql);
                if (action) {
                    NSql.#emitChange(action.type, action.table, { sql, params });
                }
            }
            return ok;
        }

        if (!NSql.#ensureDbReady()) return false;

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = NSql.#normalizeParams(sql, params);
            stmt = NSql.#db.prepare(cleanSql);
            stmt.bind(cleanParams);
            stmt.step();

            const action = NSql.#inspectSqlAction(sql);
            if (action) {
                NSql.#emitChange(action.type, action.table, { sql, params });
            }

            return true;
        } catch (err) {
            NLog.error('NSql.query : Échec d\'exécution de la requête.', {
                code: 'ERR_SQL_QUERY',
                sql,
                params,
                error: err,
                stack: err?.stack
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
     * Exécute une requête SQL générale et retourne une réponse normalisée `{ ok, data, error, code }`.
     * Fournit un accès universel avec gestion des lignes modifiées et des résultats.
     *
     * @static
     * @async
     * @method execute
     * @param {string} sql - Requête SQL à exécuter.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<NSqlResponse>} Réponse standardisée contenant les résultats et métadonnées.
     *
     * @example <caption>Exemple 1 : Exécuter un SELECT via execute()</caption>
     * const res = await NSql.execute('SELECT * FROM users WHERE active = :act', { act: 1 });
     * if (res.ok) { console.log('Lignes :', res.data.rows); }
     *
     * @example <caption>Exemple 2 : Exécuter un UPDATE avec vérification des lignes modifiées</caption>
     * const res = await NSql.execute('UPDATE users SET role = ? WHERE id = ?', ['admin', 1]);
     * console.log('Modifiées :', res.data?.rowsModified);
     */
    static async execute(sql, params = []) {
        if (!sql || typeof sql !== 'string') {
            return {
                ok: false,
                data: null,
                error: 'Requête SQL invalide ou manquante.',
                code: 'ERR_SQL_INVALID_INPUT'
            };
        }

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('execute', { query: sql, params });
            const isOk = res && typeof res === 'object' && 'ok' in res ? Boolean(res.ok) : Boolean(res);
            if (isOk) {
                const action = NSql.#inspectSqlAction(sql);
                if (action) {
                    NSql.#emitChange(action.type, action.table, {
                        sql,
                        params,
                        rowsModified: res?.data?.rowsModified ?? 0,
                        id: res?.data?.lastInsertRowId ?? null
                    });
                }
            }
            if (res && typeof res === 'object' && 'ok' in res) {
                return res;
            }
            return { ok: Boolean(res), data: res ?? null, error: null, code: null };
        }

        if (!NSql.#ensureDbReady()) {
            return {
                ok: false,
                data: null,
                error: 'Base de données non initialisée.',
                code: 'ERR_SQL_NOT_INITIALIZED'
            };
        }

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = NSql.#normalizeParams(sql, params);
            stmt = NSql.#db.prepare(cleanSql);
            stmt.bind(cleanParams);

            const rows = [];
            while (stmt.step()) {
                rows.push(stmt.getAsObject());
            }

            const rowsModified = typeof NSql.#db.getRowsModified === 'function'
                ? NSql.#db.getRowsModified()
                : 0;

            let lastInsertRowId = null;
            try {
                const lastIdRes = NSql.#db.exec('SELECT last_insert_rowid() AS lastId');
                if (lastIdRes && lastIdRes.length > 0 && lastIdRes[0].values?.length > 0) {
                    lastInsertRowId = lastIdRes[0].values[0][0];
                }
            } catch {
                // Ignore
            }

            const action = NSql.#inspectSqlAction(sql);
            if (action) {
                NSql.#emitChange(action.type, action.table, {
                    sql,
                    params,
                    rowsModified,
                    id: lastInsertRowId
                });
            }

            return {
                ok: true,
                data: {
                    rows,
                    rowsModified,
                    lastInsertRowId
                },
                error: null,
                code: null
            };
        } catch (err) {
            NLog.error('NSql.execute : Échec lors de l\'exécution de la requête SQL.', {
                code: 'ERR_SQL_EXECUTE',
                sql,
                params,
                error: err,
                stack: err?.stack
            });
            return {
                ok: false,
                data: null,
                error: err?.message || String(err),
                code: 'ERR_SQL_EXECUTE'
            };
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
     * Exécute une requête `SELECT` et retourne les lignes sous forme d'un tableau d'objets `[ { col: val }, ... ]`.
     *
     * @static
     * @async
     * @method select
     * @param {string} sql - Requête SQL de sélection.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Array<Object>>} Tableau d'objets (vide si aucun résultat ou échec).
     *
     * @example <caption>Exemple 1 : Sélection avec paramètres positionnels (?)</caption>
     * const rows = await NSql.select('SELECT * FROM users WHERE age >= ?', [21]);
     * console.log('Majeurs :', rows);
     *
     * @example <caption>Exemple 2 : Sélection avec paramètres nommés (:role)</caption>
     * const admins = await NSql.select('SELECT id, name FROM users WHERE role = :role', { role: 'admin' });
     * admins.forEach(a => console.log(a.name));
     */
    static async select(sql, params = []) {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('select', { query: sql, params });
            return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        }

        if (!NSql.#ensureDbReady()) return [];

        let stmt = null;
        try {
            const { cleanSql, cleanParams } = NSql.#normalizeParams(sql, params);
            stmt = NSql.#db.prepare(cleanSql);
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
                stack: err?.stack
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
     * Sélectionne la première ligne correspondant à la requête et la retourne sous forme d'objet `{ ... }`.
     * Retourne `null` si aucune ligne n'a été trouvée.
     *
     * @static
     * @async
     * @method selectOne
     * @param {string} sql - Requête SQL de sélection.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Object|null>} Ligne sélectionnée ou `null`.
     *
     * @example <caption>Exemple 1 : Trouver un utilisateur par ID</caption>
     * const user = await NSql.selectOne('SELECT * FROM users WHERE id = ?', [1]);
     * console.log('Nom :', user?.name);
     *
     * @example <caption>Exemple 2 : Recherche avec paramètres nommés</caption>
     * const product = await NSql.selectOne('SELECT * FROM products WHERE code = :code', { code: 'P01' });
     */
    static async selectOne(sql, params = []) {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('selectOne', { query: sql, params });
            const data = res?.data ?? res;
            return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
        }

        const rows = await NSql.select(sql, params);
        return rows.length > 0 ? rows[0] : null;
    }

    /**
     * Sélectionne toutes les lignes d'une table donnée.
     *
     * @static
     * @async
     * @method selectAll
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<Array<Object>>} Ensemble des lignes de la table.
     *
     * @example <caption>Exemple 1 : Récupérer tout le catalogue produit</caption>
     * const products = await NSql.selectAll('products');
     * console.log(`Nombre de produits : ${products.length}`);
     *
     * @example <caption>Exemple 2 : Lister toutes les configurations</caption>
     * const configs = await NSql.selectAll('settings');
     */
    static async selectAll(tableName) {
        if (!tableName) return [];
        return NSql.select(`SELECT * FROM \`${NSql.#escapeIdentifier(tableName)}\``);
    }

    /**
     * Exécute une requête `SELECT` et formate le résultat sous forme de liste :
     * - Si une seule colonne est sélectionnée : retourne un tableau simple `[val1, val2, ...]`.
     * - Si plusieurs colonnes sont sélectionnées : retourne un objet contenant un tableau pour chaque colonne `{ col1: [...], col2: [...] }`.
     * - Si aucun résultat : retourne `null`.
     *
     * @static
     * @async
     * @method selectAsList
     * @param {string} sql - Requête SQL à exécuter.
     * @param {Array|Object} [params=[]] - Paramètres de la requête.
     * @returns {Promise<Array<any>|Object<string, Array<any>>|null>}
     *
     * @example <caption>Exemple 1 : Colonne unique (retourne un tableau direct)</caption>
     * const ids = await NSql.selectAsList('SELECT id FROM users');
     * console.log(ids); // [1, 2, 3]
     *
     * @example <caption>Exemple 2 : Plusieurs colonnes (colonnes transposées en vecteurs)</caption>
     * const vectors = await NSql.selectAsList('SELECT id, name FROM users');
     * console.log(vectors); // { id: [1, 2, 3], name: ['Alice', 'Bob', 'Charlie'] }
     */
    static async selectAsList(sql, params = []) {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('selectAsList', { query: sql, params });
            return res?.data ?? res ?? null;
        }

        const rows = await NSql.select(sql, params);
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
     * @static
     * @async
     * @method countRows
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Nombre de lignes de la table.
     *
     * @example <caption>Exemple 1 : Compter le nombre de clients</caption>
     * const total = await NSql.countRows('customers');
     * console.log(`Clients enregistrés : ${total}`);
     *
     * @example <caption>Exemple 2 : Vérifier si une table est vide</caption>
     * if (await NSql.countRows('logs') === 0) { console.log('Aucun log'); }
     */
    static async countRows(tableName) {
        if (!tableName) return 0;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('countRows', { tableName });
            return typeof res?.data === 'number' ? res.data : (typeof res === 'number' ? res : 0);
        }

        const safeTable = NSql.#escapeIdentifier(tableName);
        const row = await NSql.selectOne(`SELECT COUNT(*) AS total FROM \`${safeTable}\``);
        return row ? Number(row.total) : 0;
    }

    // =========================================================================
    // Helpers CRUD (Insert, Update, Delete)
    // =========================================================================

    /**
     * Insère un enregistrement dans une table à partir d'un objet clé/valeur.
     * Retourne l'identifiant de la ligne insérée (`last_insert_rowid`) ou `false` en cas d'échec.
     *
     * @static
     * @async
     * @method insert
     * @param {string} tableName - Nom de la table cible.
     * @param {Object<string, any>} data - Données à insérer.
     * @returns {Promise<number|string|false>} ID de la nouvelle ligne ou `false`.
     *
     * @example <caption>Exemple 1 : Insérer un utilisateur</caption>
     * const id = await NSql.insert('users', { name: 'David', age: 30, email: 'david@test.com' });
     * console.log('Nouvel ID :', id);
     *
     * @example <caption>Exemple 2 : Insérer un paramètre</caption>
     * const ok = await NSql.insert('settings', { key: 'theme', val: 'dark' });
     */
    static async insert(tableName, data) {
        if (!tableName || !data || typeof data !== 'object') return false;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('insert', { tableName, data });
            const resultId = res?.data ?? res ?? false;
            if (resultId !== false) {
                NSql.#emitChange('insert', tableName, { data, id: resultId });
            }
            return resultId;
        }

        if (!NSql.#ensureDbReady()) return false;

        let stmt = null;
        try {
            const fields = Object.keys(data);
            const values = Object.values(data).map((v) => NSql.#formatParamValue(v));
            const placeholders = fields.map(() => '?').join(', ');
            const escapedFields = fields.map((f) => `\`${NSql.#escapeIdentifier(f)}\``).join(', ');
            const safeTable = NSql.#escapeIdentifier(tableName);

            const sql = `INSERT INTO \`${safeTable}\` (${escapedFields}) VALUES (${placeholders})`;
            stmt = NSql.#db.prepare(sql);
            stmt.bind(values);
            stmt.step();

            let generatedId = true;
            const lastIdRes = NSql.#db.exec('SELECT last_insert_rowid() AS lastId');
            if (lastIdRes && lastIdRes.length > 0 && lastIdRes[0].values?.length > 0) {
                generatedId = lastIdRes[0].values[0][0];
            }

            NSql.#emitChange('insert', tableName, { data, id: generatedId });
            return generatedId;
        } catch (err) {
            NLog.error(`NSql.insert : Échec d'insertion dans "${tableName}".`, {
                code: 'ERR_SQL_INSERT',
                tableName,
                data,
                error: err,
                stack: err?.stack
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
     * Met à jour des enregistrements dans une table selon une condition et retourne le nombre de lignes modifiées.
     *
     * @static
     * @async
     * @method update
     * @param {string} tableName - Nom de la table.
     * @param {Object<string, any>} data - Données à mettre à jour.
     * @param {string} condition - Clause SQL conditionnelle (ex: 'id = ?' ou 'status = :status').
     * @param {Array|Object} [params=[]] - Paramètres de la condition.
     * @returns {Promise<number>} Nombre de lignes mises à jour (0 si aucune ou échec).
     *
     * @example <caption>Exemple 1 : Mettre à jour un produit par son ID</caption>
     * const updated = await NSql.update('products', { price: 250 }, 'id = ?', [10]);
     * console.log(`${updated} ligne(s) modifiée(s)`);
     *
     * @example <caption>Exemple 2 : Mettre à jour avec paramètres nommés dans la condition</caption>
     * await NSql.update('users', { active: 1 }, 'role = :r', { r: 'member' });
     */
    static async update(tableName, data, condition, params = []) {
        if (!tableName || !data || !condition) return 0;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('update', { tableName, data, condition, params });
            const rowsCount = typeof res?.data === 'number' ? res.data : (typeof res === 'number' ? res : 0);
            NSql.#emitChange('update', tableName, { data, condition, params, rowsModified: rowsCount });
            return rowsCount;
        }

        if (!NSql.#ensureDbReady()) return 0;

        let stmt = null;
        try {
            const fields = Object.keys(data);
            const values = Object.values(data).map((v) => NSql.#formatParamValue(v));
            const setClause = fields.map((f) => `\`${NSql.#escapeIdentifier(f)}\` = ?`).join(', ');
            const safeTable = NSql.#escapeIdentifier(tableName);

            const { cleanSql: cleanCond, cleanParams: condParams } = NSql.#normalizeParams(condition, params);
            const fullSql = `UPDATE \`${safeTable}\` SET ${setClause} WHERE ${cleanCond}`;

            stmt = NSql.#db.prepare(fullSql);
            stmt.bind([...values, ...condParams]);
            stmt.step();

            const rowsModified = typeof NSql.#db.getRowsModified === 'function' ? NSql.#db.getRowsModified() : 0;
            NSql.#emitChange('update', tableName, { data, condition, params, rowsModified });
            return rowsModified;
        } catch (err) {
            NLog.error(`NSql.update : Échec de mise à jour de "${tableName}".`, {
                code: 'ERR_SQL_UPDATE',
                tableName,
                data,
                condition,
                params,
                error: err,
                stack: err?.stack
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
     * Supprime des enregistrements dans une table selon une condition et retourne le nombre de lignes supprimées.
     *
     * @static
     * @async
     * @method delete
     * @param {string} tableName - Nom de la table.
     * @param {string} condition - Condition SQL (ex: 'id = ?' ou 'created_at < :date').
     * @param {Array|Object} [params=[]] - Paramètres de la condition.
     * @returns {Promise<number>} Nombre de lignes supprimées.
     *
     * @example <caption>Exemple 1 : Supprimer un élément par ID</caption>
     * const deleted = await NSql.delete('users', 'id = ?', [5]);
     * console.log('Lignes supprimées :', deleted);
     *
     * @example <caption>Exemple 2 : Supprimer les sessions expirées</caption>
     * await NSql.delete('sessions', 'expires_at < :now', { now: Date.now() });
     */
    static async delete(tableName, condition, params = []) {
        if (!tableName || !condition) return 0;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('delete', { tableName, condition, params });
            const rowsCount = typeof res?.data === 'number' ? res.data : (typeof res === 'number' ? res : 0);
            NSql.#emitChange('delete', tableName, { condition, params, rowsModified: rowsCount });
            return rowsCount;
        }

        if (!NSql.#ensureDbReady()) return 0;

        let stmt = null;
        try {
            const safeTable = NSql.#escapeIdentifier(tableName);
            const { cleanSql: cleanCond, cleanParams: condParams } = NSql.#normalizeParams(condition, params);
            const fullSql = `DELETE FROM \`${safeTable}\` WHERE ${cleanCond}`;

            stmt = NSql.#db.prepare(fullSql);
            stmt.bind(condParams);
            stmt.step();

            const rowsModified = typeof NSql.#db.getRowsModified === 'function' ? NSql.#db.getRowsModified() : 0;
            NSql.#emitChange('delete', tableName, { condition, params, rowsModified });
            return rowsModified;
        } catch (err) {
            NLog.error(`NSql.delete : Échec de suppression dans "${tableName}".`, {
                code: 'ERR_SQL_DELETE',
                tableName,
                condition,
                params,
                error: err,
                stack: err?.stack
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
    // Transactions & Intégrité des Données
    // =========================================================================

    /**
     * Exécute une série d'opérations dans une transaction atomique avec rollback automatique en cas d'erreur
     * et support des transactions imbriquées.
     *
     * @static
     * @async
     * @method transaction
     * @param {Function} callback - Fonction asynchrone recevant la classe `NSql` `(sql) => Promise<any>`.
     * @returns {Promise<NSqlResponse>} Résultat standardisé de la transaction.
     *
     * @example <caption>Exemple 1 : Transaction simple avec validation</caption>
     * const res = await NSql.transaction(async (tx) => {
     *     await tx.insert('accounts', { id: 1, balance: 100 });
     *     await tx.insert('accounts', { id: 2, balance: 50 });
     *     return { completed: true };
     * });
     * console.log('Statut :', res.ok, 'Données :', res.data);
     *
     * @example <caption>Exemple 2 : Annulation automatique (rollback) lors d'un échec</caption>
     * const res = await NSql.transaction(async (tx) => {
     *     await tx.update('accounts', { balance: 0 }, 'id = ?', [1]);
     *     throw new Error('Erreur réseau simulée');
     * });
     * console.log(res.ok); // false (les modifications sont annulées)
     */
    static async transaction(callback) {
        if (typeof callback !== 'function') {
            return {
                ok: false,
                data: null,
                error: 'Callback de transaction manquant ou invalide.',
                code: 'ERR_TX_CALLBACK_INVALID'
            };
        }

        if (NSql.#isNativeApp()) {
            try {
                const res = await callback(NSql);
                return { ok: true, data: res, error: null, code: null };
            } catch (err) {
                NLog.error('NSql.transaction : Erreur durant la transaction native.', {
                    code: 'ERR_TX_NATIVE_FAILED',
                    error: err,
                    stack: err?.stack
                });
                return { ok: false, data: null, error: err?.message || String(err), code: 'ERR_TX_NATIVE_FAILED' };
            }
        }

        if (!NSql.#ensureDbReady()) {
            return {
                ok: false,
                data: null,
                error: 'Base de données non initialisée.',
                code: 'ERR_SQL_NOT_INITIALIZED'
            };
        }

        const isNested = NSql.#transactionDepth > 0;
        const savepointName = `sp_${NSql.#transactionDepth}`;
        NSql.#transactionDepth++;

        try {
            if (isNested) {
                NSql.#db.run(`SAVEPOINT ${savepointName}`);
            } else {
                NSql.#db.run('BEGIN TRANSACTION');
            }

            const result = await callback(NSql);

            if (isNested) {
                NSql.#db.run(`RELEASE SAVEPOINT ${savepointName}`);
            } else {
                NSql.#db.run('COMMIT');
            }

            return {
                ok: true,
                data: result,
                error: null,
                code: null
            };
        } catch (err) {
            NLog.error('NSql.transaction : Erreur durant la transaction, exécution du ROLLBACK.', {
                code: 'ERR_SQL_TRANSACTION_FAILED',
                error: err,
                stack: err?.stack,
                nested: isNested,
                savepoint: savepointName
            });

            try {
                if (isNested) {
                    NSql.#db.run(`ROLLBACK TO SAVEPOINT ${savepointName}`);
                    NSql.#db.run(`RELEASE SAVEPOINT ${savepointName}`);
                } else {
                    NSql.#db.run('ROLLBACK');
                }
            } catch (rollbackErr) {
                NLog.error('NSql.transaction : Échec critique du ROLLBACK.', {
                    code: 'ERR_SQL_ROLLBACK_FAILED',
                    error: rollbackErr,
                    stack: rollbackErr?.stack
                });
            }

            return {
                ok: false,
                data: null,
                error: err?.message || String(err),
                code: 'ERR_SQL_TRANSACTION_FAILED'
            };
        } finally {
            NSql.#transactionDepth = Math.max(0, NSql.#transactionDepth - 1);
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
     * const fields = await sql.getTableFields('users');
     * console.log('Colonnes :', fields); // ['id', 'name', 'email']
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une colonne</caption>
     * if ((await sql.getTableFields('products')).includes('barcode')) { ... }
     */
    static async getTableFields(tableName) {
        if (!tableName) return [];

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('getTableFields', { tableName });
            return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        }

        const safeTable = NSql.#escapeIdentifier(tableName);
        const rows = await NSql.select(`PRAGMA table_info(\`${safeTable}\`)`);
        return rows.map((r) => r.name);
    }

    /**
     * Récupère le nom de la clé primaire d'une table (ou un tableau de clés si composite).
     *
     * @static
     * @async
     * @method getPrimaryKey
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<string|string[]|null>} Nom de la clé primaire ou `null`.
     *
     * @example <caption>Exemple 1 : Lire la clé primaire d'une table</caption>
     * const pk = await NSql.getPrimaryKey('users');
     * console.log('Clé primaire :', pk); // 'id'
     *
     * @example <caption>Exemple 2 : Gestion de clé composite éventuelle</caption>
     * const pk = await NSql.getPrimaryKey('order_items');
     */
    static async getPrimaryKey(tableName) {
        if (!tableName) return null;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('getPrimaryKey', { tableName });
            return res?.data ?? res ?? null;
        }

        const safeTable = NSql.#escapeIdentifier(tableName);
        const rows = await NSql.select(`PRAGMA table_info(\`${safeTable}\`)`);
        const pkFields = rows.filter((r) => r.pk > 0).map((r) => r.name);

        if (pkFields.length === 1) return pkFields[0];
        if (pkFields.length > 1) return pkFields;
        return null;
    }

    /**
     * Calcule la valeur d'identifiant suivante pour une table (utilise `sqlite_sequence` ou `MAX(pk) + 1`).
     *
     * @static
     * @async
     * @method getNextId
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Valeur d'identifiant suivante calculée.
     *
     * @example <caption>Exemple 1 : Obtenir le prochain ID d'utilisateur</caption>
     * const nextId = await NSql.getNextId('users');
     * console.log('Prochain ID disponible :', nextId);
     *
     * @example <caption>Exemple 2 : Pré-remplir un formulaire avec le prochain ID</caption>
     * form.orderId = await NSql.getNextId('orders');
     */
    static async getNextId(tableName) {
        if (!tableName) return 1;

        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('getNextId', { tableName });
            return typeof res?.data === 'number' ? res.data : (typeof res === 'number' ? res : 1);
        }

        const seqRow = await NSql.selectOne('SELECT seq FROM sqlite_sequence WHERE name = ?', [tableName]);
        if (seqRow && typeof seqRow.seq === 'number') {
            return seqRow.seq + 1;
        }

        return NSql.generatePrimaryKeyValue(tableName);
    }

    /**
     * Génère une valeur d'identifiant primaire en calculant `MAX(primaryKey) + 1`.
     *
     * @static
     * @async
     * @method generatePrimaryKeyValue
     * @param {string} tableName - Nom de la table.
     * @returns {Promise<number>} Identifiant calculé (1 si table vide).
     *
     * @example <caption>Exemple 1 : Générer un identifiant</caption>
     * const newKey = await NSql.generatePrimaryKeyValue('products');
     *
     * @example <caption>Exemple 2 : Valeur de départ</caption>
     * console.log(await NSql.generatePrimaryKeyValue('empty_table')); // 1
     */
    static async generatePrimaryKeyValue(tableName) {
        const pk = await NSql.getPrimaryKey(tableName);
        const pkName = Array.isArray(pk) ? pk[0] : pk;

        if (pkName) {
            const safeTable = NSql.#escapeIdentifier(tableName);
            const safePk = NSql.#escapeIdentifier(pkName);
            const row = await NSql.selectOne(`SELECT MAX(\`${safePk}\`) AS max_val FROM \`${safeTable}\``);
            if (row && typeof row.max_val === 'number') {
                return row.max_val + 1;
            }
        }
        return 1;
    }

    /**
     * Récupère la structure complète de la base de données (liste des tables et leurs colonnes).
     *
     * @static
     * @async
     * @method getDbStruct
     * @returns {Promise<Array<{ name: string, columns: Array<Object> }>>}
     *
     * @example <caption>Exemple 1 : Inspecter le schéma complet de la base</caption>
     * const struct = await NSql.getDbStruct();
     * console.log(struct);
     *
     * @example <caption>Exemple 2 : Lister toutes les tables existantes</caption>
     * const tableNames = (await NSql.getDbStruct()).map(t => t.name);
     */
    static async getDbStruct() {
        if (!NSql.#ensureDbReady()) return [];

        const tables = await NSql.select(`
            SELECT name FROM sqlite_master
            WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            ORDER BY name
        `);

        const result = [];
        for (const t of tables) {
            const tableName = t.name;
            const columns = await NSql.select(`PRAGMA table_info(\`${NSql.#escapeIdentifier(tableName)}\`)`);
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
     * @static
     * @async
     * @method export
     * @returns {Promise<Uint8Array|null>} Données binaires exportées ou `null`.
     *
     * @example <caption>Exemple 1 : Exporter la base SQLite en Uint8Array</caption>
     * const bytes = await NSql.export();
     * console.log('Taille exportée :', bytes?.length, 'octets');
     *
     * @example <caption>Exemple 2 : Sauvegarder dans IndexedDB</caption>
     * const uint8 = await NSql.export();
     * if (uint8) { await NIDB.put('latest_backup', uint8); }
     */
    static async export() {
        if (NSql.#isNativeApp()) {
            const base64 = await NSql.exportBase64();
            return base64 ? NSql.#base64ToUint8(base64) : null;
        }

        if (!NSql.#ensureDbReady()) return null;

        try {
            return NSql.#db.export();
        } catch (err) {
            NLog.error('NSql.export : Échec de l\'export binaire de la base.', {
                code: 'ERR_SQL_EXPORT_BINARY',
                error: err,
                stack: err?.stack,
                database: NSql.#name
            });
            return null;
        }
    }

    /**
     * Exporte la base de données sous forme de chaîne de caractères Base64.
     *
     * @static
     * @async
     * @method exportBase64
     * @returns {Promise<string>} Données exportées en chaîne Base64 (vide en cas d'erreur).
     *
     * @example <caption>Exemple 1 : Obtenir la base encodée en Base64</caption>
     * const b64 = await NSql.exportBase64();
     * console.log('Longueur Base64 :', b64.length);
     *
     * @example <caption>Exemple 2 : Envoi vers un serveur par API</caption>
     * await NNetwork.post('/api/sync-db', { dbData: await NSql.exportBase64() });
     */
    static async exportBase64() {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('export');
            return typeof res?.data === 'string' ? res.data : (typeof res === 'string' ? res : '');
        }

        const uint8 = await NSql.export();
        return uint8 ? NSql.#uint8ToBase64(uint8) : '';
    }

    /**
     * Vide les données de toutes les tables utilisateur dans une transaction (sans supprimer les tables).
     *
     * @static
     * @async
     * @method clear
     * @returns {Promise<boolean>} `true` si la base a été vidée, `false` sinon.
     *
     * @example <caption>Exemple 1 : Vider les données de la base</caption>
     * const ok = await NSql.clear();
     * console.log('Base vidée :', ok);
     *
     * @example <caption>Exemple 2 : Réinitialisation avant ré-import</caption>
     * await NSql.clear();
     */
    static async clear() {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('clear');
            const ok = Boolean(res?.ok ?? res);
            if (ok) {
                NSql.#emitChange('clear', '*', { action: 'clear' });
            }
            return ok;
        }

        if (!NSql.#ensureDbReady()) return false;

        const txRes = await NSql.transaction(async (tx) => {
            const tables = await tx.select(`
                SELECT name FROM sqlite_master
                WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            `);

            for (const t of tables) {
                await tx.query(`DELETE FROM \`${NSql.#escapeIdentifier(t.name)}\``);
            }

            try {
                await tx.query('DELETE FROM sqlite_sequence');
            } catch {
                // Ignore si sqlite_sequence n'existe pas encore
            }
            return true;
        });

        if (txRes.ok) {
            NSql.#emitChange('clear', '*', { action: 'clear' });
        }

        return txRes.ok;
    }

    /**
     * Supprime toutes les tables utilisateur de la base (`DROP TABLE IF EXISTS`) dans une transaction.
     *
     * @static
     * @async
     * @method deleteDb
     * @returns {Promise<boolean>} `true` si toutes les tables ont été supprimées.
     *
     * @example <caption>Exemple 1 : Supprimer toutes les tables de la base</caption>
     * const ok = await NSql.deleteDb();
     * console.log('Base supprimée :', ok);
     *
     * @example <caption>Exemple 2 : Remise à zéro complète</caption>
     * await NSql.deleteDb();
     */
    static async deleteDb() {
        if (NSql.#isNativeApp()) {
            const res = await NSql.#requestNative('deleteDb');
            const ok = Boolean(res?.ok ?? res);
            if (ok) {
                NSql.#emitChange('deleteDb', '*', { action: 'deleteDb' });
            }
            return ok;
        }

        if (!NSql.#ensureDbReady()) return false;

        const txRes = await NSql.transaction(async (tx) => {
            const tables = await tx.select(`
                SELECT name FROM sqlite_master
                WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
            `);

            for (const t of tables) {
                await tx.query(`DROP TABLE IF EXISTS \`${NSql.#escapeIdentifier(t.name)}\``);
            }
            return true;
        });

        if (txRes.ok) {
            NSql.#emitChange('deleteDb', '*', { action: 'deleteDb' });
        }

        return txRes.ok;
    }

    // =========================================================================
    // Méthodes Privées Internes
    // =========================================================================

    /**
     * Émet les événements de changement (`'change'`, `type`, `${type}:${table}`, `${table}:change`)
     * et planifie la sauvegarde automatique.
     *
     * @private
     * @static
     * @method #emitChange
     * @param {string} type - Type d'action (`'insert'`, `'update'`, `'delete'`, `'createTable'`, `'clear'`, etc.).
     * @param {string} [table=''] - Nom de la table impactée.
     * @param {Object} [details={}] - Métadonnées associées au changement.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Émission après insertion</caption>
     * // NSql.#emitChange('insert', 'users', { id: 1 });
     *
     * @example <caption>Exemple 2 : Émission globale sans table</caption>
     * // NSql.#emitChange('clear', '*', { action: 'clear' });
     */
    static #emitChange(type, table = '', details = {}) {
        NSql.scheduleAutoSave();

        if (NSql.#event.listenerCount() === 0) {
            return;
        }

        const eventPayload = {
            type,
            table,
            database: NSql.#name,
            timestamp: Date.now(),
            ...details
        };

        NSql.#event.emit('change', eventPayload);
        NSql.#event.emit(type, eventPayload);

        if (table && table !== '*') {
            NSql.#event.emit(`${type}:${table}`, eventPayload);
            NSql.#event.emit(`${table}:change`, eventPayload);
        }
    }

    /**
     * Inspecte une requête SQL textuelle pour détecter son type d'action d'écriture et la table ciblée.
     *
     * @private
     * @static
     * @method #inspectSqlAction
     * @param {string} sql - Requête SQL brute.
     * @returns {{ type: string, table: string }|null} Description de l'action ou `null` si lecture seule.
     *
     * @example <caption>Exemple 1 : Détection d'une insertion</caption>
     * // NSql.#inspectSqlAction('INSERT INTO users (name) VALUES (?)') -> { type: 'insert', table: 'users' }
     *
     * @example <caption>Exemple 2 : Requête SELECT</caption>
     * // NSql.#inspectSqlAction('SELECT * FROM users') -> null
     */
    static #inspectSqlAction(sql) {
        if (!sql || typeof sql !== 'string') return null;
        const trimmed = sql.trim();

        // INSERT [OR REPLACE|IGNORE...] INTO `table`
        const insertMatch = trimmed.match(/^INSERT\s+(?:OR\s+\w+\s+)?INTO\s+[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (insertMatch) {
            return { type: 'insert', table: insertMatch[1] };
        }

        // UPDATE [OR ...] `table`
        const updateMatch = trimmed.match(/^UPDATE\s+(?:OR\s+\w+\s+)?[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (updateMatch) {
            return { type: 'update', table: updateMatch[1] };
        }

        // DELETE FROM `table`
        const deleteMatch = trimmed.match(/^DELETE\s+FROM\s+[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (deleteMatch) {
            return { type: 'delete', table: deleteMatch[1] };
        }

        // CREATE TABLE [IF NOT EXISTS] `table`
        const createMatch = trimmed.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (createMatch) {
            return { type: 'createTable', table: createMatch[1] };
        }

        // DROP TABLE [IF EXISTS] `table`
        const dropMatch = trimmed.match(/^DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (dropMatch) {
            return { type: 'dropTable', table: dropMatch[1] };
        }

        // ALTER TABLE `table`
        const alterMatch = trimmed.match(/^ALTER\s+TABLE\s+[`"']?([a-zA-Z0-9_]+)[`"']?/i);
        if (alterMatch) {
            return { type: 'alterTable', table: alterMatch[1] };
        }

        return null;
    }

    /**
     * Vérifie si le contexte actif est une application native (WebView / conteneur).
     *
     * @private
     * @method #isNativeApp
     * @returns {boolean} `true` si exécuté en conteneur natif, sinon `false`.
     *
     * @example <caption>Exemple 1 : Contrôle de contexte</caption>
     * // NSql.#isNativeApp() -> true | false
     *
     * @example <caption>Exemple 2 : Branchement d'exécution</caption>
     * // if (NSql.#isNativeApp()) { ... }
     */
    static #isNativeApp() {
        return NEnv.isWebView;
    }

    /**
     * Relaye une action SQLite vers le conteneur applicatif natif via `NSys.invokeNative`.
     *
     * @private
     * @static
     * @async
     * @method #requestNative
     * @param {string} actionType - Type d'action demandée.
     * @param {Object} [extraParams={}] - Paramètres transmis.
     * @returns {Promise<any>} Réponse du pont natif.
     *
     * @example <caption>Exemple 1 : Requête SELECT native</caption>
     * // await NSql.#requestNative('select', { query: 'SELECT * FROM users', params: [] });
     *
     * @example <caption>Exemple 2 : Export natif</caption>
     * // await NSql.#requestNative('export');
     */
    static async #requestNative(actionType, extraParams = {}) {
        return await NSys.invokeNative({
            type: ['app', 'sql', actionType],
            params: extraParams
        });
    }

    /**
     * Charge le module `sql.js` (WebAssembly) une seule fois et le met en cache statique.
     *
     * @private
     * @static
     * @async
     * @method #ensureSqlJsModule
     * @param {string|Function} [wasmPath] - Chemin ou fonction `locateFile`.
     * @returns {Promise<any|null>} Instance du module `sql.js` ou `null`.
     *
     * @example <caption>Exemple 1 : Chargement avec chemin par défaut</caption>
     * // const SQL = await NSql.#ensureSqlJsModule();
     *
     * @example <caption>Exemple 2 : Chargement avec chemin personnalisé</caption>
     * // const SQL = await NSql.#ensureSqlJsModule('/assets/sql-wasm.wasm');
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
                        code: 'ERR_SQL_JS_NOT_FOUND',
                        database: NSql.#name
                    });
                    return null;
                }

                const cleanPath = typeof wasmPath === 'string' ? wasmPath.trim() : '';
                const locateFile = typeof wasmPath === 'function'
                    ? wasmPath
                    : (filename) => {
                        return cleanPath.endsWith('.wasm')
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
                    stack: err?.stack,
                    database: NSql.#name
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
     * Vérifie que la base de données est ouverte et prête.
     *
     * @private
     * @static
     * @method #ensureDbReady
     * @returns {boolean} `true` si la base est prête, sinon `false`.
     *
     * @example <caption>Exemple 1 : Garde avant requête</caption>
     * // if (!NSql.#ensureDbReady()) return [];
     *
     * @example <caption>Exemple 2 : Base non initialisée</caption>
     * // NSql.#ensureDbReady() -> false (avec log NLog.warn)
     */
    static #ensureDbReady() {
        if (!NSql.#db) {
            NLog.warn('NSql : La base de données n\'est pas initialisée. Appelez d\'abord await NSql.init().', {
                code: 'WARN_SQL_NOT_INITIALIZED',
                database: NSql.#name
            });
            return false;
        }
        return true;
    }

    /**
     * Normalise les paramètres SQL nommés (`:param`) ou positionnels (`?`) en ignorant
     * les chaînes littérales, commentaires et identifiants délimités.
     *
     * @private
     * @method #normalizeParams
     * @param {string} sql - Requête SQL source.
     * @param {Array|Object} params - Paramètres positionnels ou nommés.
     * @returns {{ cleanSql: string, cleanParams: Array<any> }} Requête normalisée et paramètres ordonnés.
     *
     * @example <caption>Exemple 1 : Paramètres nommés</caption>
     * // NSql.#normalizeParams('SELECT * FROM users WHERE id = :id', { id: 5 })
     * // -> { cleanSql: 'SELECT * FROM users WHERE id = ?', cleanParams: [5] }
     *
     * @example <caption>Exemple 2 : Paramètres positionnels</caption>
     * // NSql.#normalizeParams('SELECT * FROM users WHERE id = ?', [5])
     * // -> { cleanSql: 'SELECT * FROM users WHERE id = ?', cleanParams: [5] }
     */
    static #normalizeParams(sql, params) {
        if (!sql || typeof sql !== 'string') {
            return { cleanSql: '', cleanParams: [] };
        }

        if (!params || (Array.isArray(params) && params.length === 0)) {
            return { cleanSql: sql, cleanParams: [] };
        }

        if (Array.isArray(params)) {
            return {
                cleanSql: sql,
                cleanParams: params.map((p) => NSql.#formatParamValue(p))
            };
        }

        if (typeof params === 'object') {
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

                // 3. Identifiant entre backticks `...`
                if (char === '`') {
                    resultSql += char;
                    i++;
                    while (i < len) {
                        const c = sql[i];
                        resultSql += c;
                        if (c === '`') {
                            i++;
                            break;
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

                // 6. Paramètre nommé :paramName (doit commencer par ':' suivi d'une lettre ou _)
                if (char === ':' && i + 1 < len && /[a-zA-Z_]/.test(sql[i + 1])) {
                    let key = '';
                    i++; // saute le ':'
                    while (i < len && /[a-zA-Z0-9_]/.test(sql[i])) {
                        key += sql[i];
                        i++;
                    }

                    if (key in params) {
                        cleanParams.push(NSql.#formatParamValue(params[key]));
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
            cleanParams: [NSql.#formatParamValue(params)]
        };
    }

    /**
     * Formate une valeur JavaScript en type compatible SQLite (`null`, `number`, `string`, `Uint8Array`).
     *
     * @private
     * @static
     * @method #formatParamValue
     * @param {any} val - Valeur brute.
     * @returns {any} Valeur normalisée pour SQLite.
     *
     * @example <caption>Exemple 1 : Booléen et Date</caption>
     * // NSql.#formatParamValue(true) -> 1
     * // NSql.#formatParamValue(new Date(0)) -> '1970-01-01T00:00:00.000Z'
     *
     * @example <caption>Exemple 2 : Objet sérialisé</caption>
     * // NSql.#formatParamValue({ a: 1 }) -> '{"a":1}'
     */
    static #formatParamValue(val) {
        if (val === undefined || val === null) {
            return null;
        }
        if (typeof val === 'boolean') {
            return val ? 1 : 0;
        }
        if (val instanceof Date) {
            return val.toISOString();
        }
        if (typeof val === 'bigint') {
            return Number(val);
        }
        if (val instanceof Uint8Array) {
            return val;
        }
        if (typeof val === 'object') {
            try {
                return JSON.stringify(val);
            } catch {
                return String(val);
            }
        }
        return val;
    }

    /**
     * Échappe un identifiant SQL (nom de table ou colonne) en doublant les backticks.
     *
     * @private
     * @static
     * @method #escapeIdentifier
     * @param {string} name - Nom d'identifiant à échapper.
     * @returns {string} Identifiant échappé.
     *
     * @example <caption>Exemple 1 : Identifiant simple</caption>
     * // NSql.#escapeIdentifier('users') -> 'users'
     *
     * @example <caption>Exemple 2 : Identifiant contenant un backtick</caption>
     * // NSql.#escapeIdentifier('my`table') -> 'my``table'
     */
    static #escapeIdentifier(name) {
        return String(name).replace(/`/g, '``');
    }

    /**
     * Convertit un `Uint8Array` en chaîne Base64.
     *
     * @private
     * @static
     * @method #uint8ToBase64
     * @param {Uint8Array} uint8 - Buffer binaire.
     * @returns {string} Chaîne Base64.
     *
     * @example <caption>Exemple 1 : Conversion d'un buffer</caption>
     * // NSql.#uint8ToBase64(new Uint8Array([72, 105])) -> 'SGk='
     *
     * @example <caption>Exemple 2 : Entrée invalide</caption>
     * // NSql.#uint8ToBase64(null) -> ''
     */
    static #uint8ToBase64(uint8) {
        if (!(uint8 instanceof Uint8Array)) return '';

        // Environnement Node.js ou Buffer disponible
        if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
            return Buffer.from(uint8.buffer, uint8.byteOffset, uint8.byteLength).toString('base64');
        }

        // Navigateur / Web Worker avec btoa par paquets de 8Ko pour éviter RangeError
        if (typeof btoa === 'function') {
            let binary = '';
            const len = uint8.length;
            const chunkSize = 8192;
            for (let i = 0; i < len; i += chunkSize) {
                const sub = uint8.subarray(i, Math.min(i + chunkSize, len));
                binary += String.fromCharCode.apply(null, sub);
            }
            return btoa(binary);
        }

        return '';
    }

    /**
     * Convertit une chaîne Base64 en `Uint8Array`.
     *
     * @private
     * @static
     * @method #base64ToUint8
     * @param {string} base64 - Données Base64.
     * @returns {Uint8Array} Buffer binaire.
     *
     * @example <caption>Exemple 1 : Décodage Base64</caption>
     * // NSql.#base64ToUint8('SGk=') -> Uint8Array([72, 105])
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * // NSql.#base64ToUint8('') -> Uint8Array(0)
     */
    static #base64ToUint8(base64) {
        if (!base64 || typeof base64 !== 'string') return new Uint8Array(0);

        // Environnement Node.js ou Buffer disponible
        if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
            const buf = Buffer.from(base64.trim(), 'base64');
            return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
        }

        // Navigateur / Web Worker avec atob
        if (typeof atob === 'function') {
            const binary = atob(base64.trim());
            const len = binary.length;
            const uint8 = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                uint8[i] = binary.charCodeAt(i);
            }
            return uint8;
        }

        return new Uint8Array(0);
    }

    /**
     * Construit une clause de recherche SQL paramétrée multi-mots et multi-colonnes
     * avec calcul de pertinence dans le tri `ORDER BY`.
     *
     * @static
     * @method buildSearchClause
     * @param {string} queryText - Termes recherchés (séparés par des espaces).
     * @param {string[]} fields - Liste des colonnes ciblées par la recherche.
     * @returns {{ where: string, order: string, params: Object<string, string> }|null} Clauses SQL et paramètres nommés, ou `null` si l'entrée est vide.
     *
     * @example <caption>Exemple 1 : Recherche paramétrée sur plusieurs colonnes</caption>
     * const search = NSql.buildSearchClause('alice paris', ['name', 'city']);
     * if (search) {
     *     const rows = await NSql.select(
     *         `SELECT * FROM clients WHERE ${search.where} ORDER BY ${search.order}`,
     *         search.params
     *     );
     * }
     *
     * @example <caption>Exemple 2 : Recherche sur une colonne unique</caption>
     * const search = NSql.buildSearchClause('facture', ['title']);
     */
    static buildSearchClause(queryText, fields) {
        if (!queryText || typeof queryText !== 'string' || !Array.isArray(fields) || fields.length === 0) {
            return null;
        }

        const words = queryText.trim().split(/\s+/).filter(Boolean);
        if (words.length === 0) return null;

        const conditions = [];
        const caseConditions = [];
        const params = {};
        let paramIdx = 0;

        for (const word of words) {
            let weight = fields.length;

            for (const field of fields) {
                const safeField = `\`${NSql.#escapeIdentifier(field)}\``;
                const paramName = `n_word_${paramIdx++}`;
                params[paramName] = `%${word}%`;

                conditions.push(`LOWER(${safeField}) LIKE LOWER(:${paramName})`);

                const scoreExact = 10 + weight;
                const scorePartial = 5 + weight;
                caseConditions.push(
                    `(CASE WHEN LOWER(${safeField}) = LOWER(:${paramName}) THEN ${scoreExact} ` +
                    `WHEN LOWER(${safeField}) LIKE LOWER(:${paramName}) THEN ${scorePartial} ELSE 0 END)`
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
     * Construit une clause SQL `LIMIT` / `OFFSET` pour la pagination des requêtes.
     *
     * @static
     * @method buildLimitClause
     * @param {number} limit - Nombre maximal de lignes à retourner.
     * @param {number} [offset=0] - Décalage de départ.
     * @returns {string} Clause SQL `LIMIT` formatée ou chaîne vide.
     *
     * @example <caption>Exemple 1 : Limite simple</caption>
     * const clause = NSql.buildLimitClause(20); // ' LIMIT 20'
     *
     * @example <caption>Exemple 2 : Pagination avec limite et décalage</caption>
     * const clause = NSql.buildLimitClause(25, 50); // ' LIMIT 50, 25'
     */
    static buildLimitClause(limit, offset = 0) {
        const lim = typeof limit === 'number' && limit > 0 ? Math.floor(limit) : 0;
        const off = typeof offset === 'number' && offset > 0 ? Math.floor(offset) : 0;

        if (lim > 0 && off > 0) {
            return ` LIMIT ${off}, ${lim}`;
        }
        if (lim > 0) {
            return ` LIMIT ${lim}`;
        }
        if (off > 0) {
            return ` LIMIT 0, ${off}`;
        }
        return '';
    }

    /**
     * Ferme la base SQLite active et réinitialise les ressources de `NSql`.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'état actif de NSql</caption>
     * NSql.destroy();
     * console.log(NSql.isOpen); // false
     *
     * @example <caption>Exemple 2 : Nettoyer entre deux suites de tests</caption>
     * NSql.destroy();
     * console.log(NSql.isInitialized); // false
     */
    static destroy() {
        NSql.close();
        NSql.#event.clear();
    }
}


export default NSql;
