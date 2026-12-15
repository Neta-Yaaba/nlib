/**
 * @file NRequest.js
 * @module @nlib/js-backend/requests/NRequest
 * @description Gestionnaire centralisé des requêtes d'actions `NActionRequest`.
 * @see NObject
 * @see NSql
 * @see NJournal
 * @see NJson
 * @see NStr
 * @see NNetwork
 * @see NActionRequest
 */

import { NObject } from '../core/NObject.js';
import { NJournal } from '../log/NJournal.js';
import { NLog } from '../log/NLog.js';
import { NJson } from '../utils/NJson.js';
import { NArray } from '../utils/NArray.js';
import { NStr } from '../utils/NStr.js';
import { NNetwork } from './NNetwork.js';
import { NActionRequest } from './NActionRequest.js';
import { NSql } from '../database/NSql.js';

/**
 * @class NRequest
 * @extends NObject
 * @classdesc Gestionnaire de routage et d'instanciation paresseuse d'actions `NActionRequest`.
 *
 * @example <caption>Exemple 1 : Enregistrement d'une classe d'action et exécution</caption>
 * const manager = NRequest.create();
 * manager.registerAction('users', NTableRequest, { table: 'users', primaryKey: 'id' });
 * const res = await manager.execute({ type: { table: 'users', type: 'getRow' }, sql: 'SELECT * FROM users WHERE id = :id', params: { id: 1 } });
 *
 * @example <caption>Exemple 2 : Enregistrement chaîné de plusieurs actions</caption>
 * const manager = NRequest.create();
 * manager.registerAction('auth', AuthActionRequest, { timeout: 5000 })
 *        .registerAction('session', SessionActionRequest, { strict: true });
 *
 * @example <caption>Exemple 3 : Vérification et suppression d'une action enregistrée</caption>
 * const manager = NRequest.create();
 * manager.registerAction('logs', LogsActionRequest);
 * if (manager.hasAction('logs')) {
 *     manager.unregisterAction('logs');
 * }
 */
export class NRequest extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Registre paresseux des classes d'actions, de leurs options et de leur instance.
     * @type {Object<string, { action: string, ActionClass: Function, options: Object, instance: NActionRequest|null }>|null}
     * @private
     */
    #actionRegistry = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NRequest`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création standard</caption>
     * const manager = NRequest.create();
     *
     * @example <caption>Exemple 2 : Sous-classe avec redéfinition de init()</caption>
     * class AppRequest extends NRequest {
     *     init() {
     *         this.registerAction('users', NTableRequest, { table: 'users' });
     *     }
     * }
     * const manager = AppRequest.create();
     */
    constructor() {
        super();
    }

    /**
     * Représente le point d’accès SQL du gestionnaire de requêtes.
     *
     * @returns {NSql|null} Base SQL disponible ou `null`.
     *
     * @example <caption>Exemple 1 : Appel direct</caption>
     * const manager = NRequest.create();
     * const db = manager.sqlDb();
     * if (db) await db.execute('SELECT * FROM users');
     *
     * @example <caption>Exemple 2 : Appel sur une sous-classe</caption>
     * const manager = NRequest.create();
     * const db = manager.sqlDb();
     * if (db) await db.execute('SELECT * FROM products');
     */
    sqlDb() {
        return null;
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne la liste des noms d'actions enregistrées.
     * @readonly
     * @type {string[]}
     *
     * @example <caption>Exemple 1 : Lister les actions enregistrées</caption>
     * console.log(manager.actionNames); // ['users', 'products', 'orders']
     *
     * @example <caption>Exemple 2 : Compter les actions enregistrées</caption>
     * console.log(`Actions managées : ${manager.actionNames.length}`);
     */
    get actionNames() {
        return this.#actionRegistry ? Object.keys(this.#actionRegistry) : [];
    }

    /**
     * Retourne le nombre total d'actions enregistrées.
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Vérifier si le manager contient des actions</caption>
     * if (manager.count > 0) { console.log('Des actions sont enregistrées'); }
     *
     * @example <caption>Exemple 2 : Affichage direct</caption>
     * console.log(`Total actions : ${manager.count}`);
     */
    get count() {
        return this.#actionRegistry ? Object.keys(this.#actionRegistry).length : 0;
    }

    // =========================================================================
    // Registre d'Actions (NActionRequest)
    // =========================================================================

    /**
     * Enregistre une classe d'action et ses options pour un nom d'action.
     *
     * @method registerAction
     * @param {string} action - Nom de l'action associée.
     * @param {Function} ActionClass - Classe héritant de `NActionRequest`.
     * @param {Object} [options={}] - Options transmises au constructeur lors du premier appel.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Enregistrer une table</caption>
     * manager.registerAction('clients', NTableRequest, { table: 'clients', primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Enregistrement chaîné d'actions</caption>
     * manager.registerAction('users', NTableRequest, { table: 'users' })
     *        .registerAction('auth', AuthAction, { tokenTtl: 3600 });
     */
    registerAction(action, ActionClass, options = {}) {
        const entry = {
            action: action,
            ActionClass,
            options: options,
            instance: null
        };
        if (!this.#actionRegistry) {
            this.#actionRegistry = {};
        }
        this.#actionRegistry[action] = entry;
        return this;
    }

    /**
     * Retire une action enregistrée du registre.
     *
     * @method unregisterAction
     * @param {string} action - Nom de l'action à retirer.
     * @returns {boolean} `true` si l'opération a été effectuée.
     *
     * @example <caption>Exemple 1 : Retirer une action par nom</caption>
     * manager.unregisterAction('temp_logs');
     *
     * @example <caption>Exemple 2 : Retirer une action métier</caption>
     * manager.unregisterAction('legacy_users');
     */
    unregisterAction(action) {
        if (!this.#actionRegistry) {
            return false;
        }
        const entry = this.#actionRegistry[action];
        if (entry && entry.instance) {
            entry.instance.destroy();
            entry.instance = null;
        }
        NJson.remove(this.#actionRegistry, action);
        return true;
    }

    /**
     * Vérifie si une action est enregistrée.
     *
     * @method hasAction
     * @param {string} action - Nom de l'action.
     * @returns {boolean} `true` si l'action est enregistrée.
     *
     * @example <caption>Exemple 1 : Vérifier la présence d'une action</caption>
     * if (manager.hasAction('users')) {
     *     console.log('L\'action users est enregistrée.');
     * }
     *
     * @example <caption>Exemple 2 : Condition avant enregistrement</caption>
     * if (!manager.hasAction('settings')) {
     *     manager.registerAction('settings', NActionRequest, { action: 'settings' });
     * }
     */
    hasAction(action) {
        return NJson.has(this.#actionRegistry, action);
    }

    /**
     * Récupère l'instance associée à une action en l'instanciant au premier appel.
     *
     * @method getAction
     * @param {string} action - Nom de l'action.
     * @returns {NActionRequest|null} Instance de `NActionRequest` ou `null`.
     *
     * @example <caption>Exemple 1 : Récupérer un gestionnaire enregistré</caption>
     * const ar = manager.getAction('products');
     * if (ar) { console.log(ar.action); }
     *
     * @example <caption>Exemple 2 : Exécuter une requête sur l'action récupérée</caption>
     * const ar = manager.getAction('users');
     * const res = ar ? await ar.execute({ id: 1 }) : null;
     */
    getAction(action) {
        if (!this.#actionRegistry) {
            return null;
        }
        const entry = this.#actionRegistry[action];
        if (!entry) {
            return null;
        }
        if (!entry.instance) {
            entry.instance = typeof entry.ActionClass.create === 'function'
                ? entry.ActionClass.create(entry.options)
                : new entry.ActionClass(entry.options);
            entry.instance.request = () => { return this };
        }
        return entry.instance;
    }

    /**
     * Retourne l'entrée complète du registre pour une action donnée.
     *
     * @method getActionRegistry
     * @param {string} action - Nom de l'action.
     * @returns {{ action: string, ActionClass: Function, options: Object, instance: NActionRequest|null }|null|undefined} Entrée du registre ou `null`.
     *
     * @example <caption>Exemple 1 : Consulter les options d'une action</caption>
     * const entry = manager.getActionRegistry('users');
     * console.log(entry?.options);
     *
     * @example <caption>Exemple 2 : Vérifier l'entrée avant instanciation</caption>
     * const entry = manager.getActionRegistry('products');
     * console.log(entry?.ActionClass);
     */
    getActionRegistry(action) {
        if (!this.#actionRegistry) {
            return null;
        }
        return this.#actionRegistry[action];
    }

    /**
     * Exécute une requête en la routant vers le gestionnaire approprié.
     *
     * @async
     * @method execute
     * @param {Object} [req={}] - Paramètres de la requête.
     * @returns {Promise<any>} Résultat de l'exécution.
     *
     * @example <caption>Exemple 1 : Exécuter une action enregistrée</caption>
     * const res = await manager.execute({ type: { action: 'products', type: 'getRow' }, id: 1 });
     *
     * @example <caption>Exemple 2 : Récupérer le journal serveur via getJournal</caption>
     * const res = await manager.execute({
     *     type: 'getJournal'
     * });
     */
    async execute(req = {}) {
        let type = NJson.get(req, 'type', null);
        const table = NJson.getString(type, 'table', '');
        const action = NJson.getString(type, 'action', table);
        if (NJson.isPlainObject(type)) {
            type = NJson.getString(type, 'type', '');
        }
        if (action) {
            const actionRequest = this.getAction(action);
            if (!actionRequest) {
                NLog.warn('NRequest.execute : action introuvable.', { action });
                return null;
            }
            return await actionRequest.execute(req);
        }
        else if (NStr.equals(type, 'getJournal')) {
            return await this.getJournal(req);
        }
        else if (NStr.equals(type, 'sync')) {
            return await this.sync(NJson.getString(req, 'action', ''));
        }
        NLog.warn('NRequest.execute : type de requête non reconnu.', { type });
        return null;
    }

    /**
     * Récupère les entrées du journal depuis le serveur et les enregistre localement.
     *
     * @async
     * @method getJournal
     * @param {Object} [req={}] - Paramètres de la requête.
     * @returns {Promise<Array<Object>>} Entrées du journal enregistrées localement.
     *
     * @example <caption>Exemple 1 : Récupérer le journal depuis le serveur</caption>
     * const entries = await manager.getJournal();
     * console.log(entries.length);
     *
     * @example <caption>Exemple 2 : Appel via execute() avec getJournal</caption>
     * const entries = await manager.execute({ type: 'getJournal' });
     */
    async getJournal(req = {}) {
        let latestId = await NJournal.getLatestId();
        const oldLastId = latestId;
        let onlineLatestId = await NJournal.getOnlineLastId();
        while (true) {
            const res = await NNetwork.post({ body: { type: 'getJournal', id: onlineLatestId } });
            if (!res) {
                NLog.error('NRequest.getJournal : échec de récupération du journal distant.', {
                    onlineLatestId
                });
                break;
            }

            const payload = NArray.isArray(res)
                ? res
                : (NJson.getBoolean(res, 'status', true) ? NJson.getArray(res, 'data', null) : null);
            if (!payload) {
                break;
            }

            const journalEntries = [];
            await NJson.forEachAsync(payload, async (ev) => {
                const table = NJson.getString(ev, 'table', '');
                const recordId = NJson.getString(ev, 'recordId', '');
                onlineLatestId = NJson.getInt(ev, 'id', onlineLatestId);
                journalEntries.push(await NJournal.buildJournal({
                    table: table,
                    recordId: recordId,
                    action: NJson.getString(ev, 'action', ''),
                    data: NJson.get(ev, 'data', null),
                    oldData: NJson.get(ev, 'oldData', null),
                    isSynchronized: false
                }, table, recordId));
            });
            const recorded = await NJournal.recordMany(journalEntries);
            latestId = await NJournal.getLatestId();
            if (recorded && recorded.length > 0) {
                await NJournal.setOnlineLastId(onlineLatestId);
            }

            if (NJson.count(payload) < 20) {
                break;
            }
        }

        const data = await NJournal.getAll(oldLastId);
        if (data.length > 0) {
            this.sync();
        }
        return data;
    }

    /**
     * Synchronise les gestionnaires d'actions enregistrés.
     *
     * @async
     * @method sync
     * @param {string|null} [action=null] - Nom de l'action à synchroniser, ou `null` pour toutes.
     * @returns {Promise<boolean>} `true` si la synchronisation s'est exécutée.
     *
     * @example <caption>Exemple 1 : Synchroniser toutes les actions actives</caption>
     * const ok = await manager.sync();
     * console.log(ok);
     *
     * @example <caption>Exemple 2 : Synchroniser une action spécifique</caption>
     * const ok = await manager.sync('clients');
     */
    async sync(action = null) {
        if (action) {
            const v = NJson.get(this.#actionRegistry, action);
            if (v && NJson.getBoolean(v.options, 'isSync', false)) {
                const instance = this.getAction(action);
                if (instance) {
                    await instance.sync({
                        fileFields: NJson.getArray(v.options, 'fileFields', null)
                    });
                    return true;
                }
            }
            return false;
        }
        await NJson.forEachAsync(this.#actionRegistry, async (v, a) => {
            if (NJson.getBoolean(v.options, 'isSync', false)) {
                const instance = this.getAction(a);
                if (instance) {
                    await instance.sync({
                        fileFields: NJson.getArray(v.options, 'fileFields', null)
                    });
                }
            }
        });
        return true;
    }

    /**
     * Libère les ressources du gestionnaire de requêtes.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le gestionnaire de requêtes</caption>
     * const manager = NRequest.create();
     * manager.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier le vidage après destruction</caption>
     * manager.destroy();
     * console.log(manager.count); // 0
     */
    destroy() {
        NJson.forEach(this.#actionRegistry, (v, a) => {
            if (v.instance) {
                v.instance.destroy();
                v.instance = null;
            }
        });
        this.#actionRegistry = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NRequest`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @returns {NRequest} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const manager = NRequest.create();
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const manager = NRequest.create({ debug: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NRequest;
