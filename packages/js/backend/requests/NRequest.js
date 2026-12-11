/**
 * @file NRequest.js
 * @module @nlib/js-backend/requests/NRequest
 * @description Gestionnaire centralisé des requêtes d'actions `NActionRequest`.
 * @see NObject
 * @see NLog
 * @see NJson
 * @see NStr
 * @see NArray
 * @see NNetwork
 * @see NActionRequest
 */

import { NObject } from '../core/NObject.js';
import { NLog } from '../log/NLog.js';
import NJson from '../utils/NJson.js';
import NStr from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NNetwork } from './NNetwork.js';
import { NActionRequest } from './NActionRequest.js';

/**
 * @class NRequest
 * @extends NObject
 * @classdesc Gestionnaire de routage et d'instanciation paresseuse d'actions `NActionRequest`.
 *
 * @example <caption>Exemple 1 : Enregistrement d'une classe d'action et exécution</caption>
 * const manager = new NRequest();
 * manager.registerAction('users', NTableRequest, { table: 'users', primaryKey: 'id' });
 * const res = await manager.execute({ action: 'users', Type: 'GET', SQL: 'SELECT * FROM users WHERE id = :id', PARAMS: { id: 1 } });
 *
 * @example <caption>Exemple 2 : Enregistrement de plusieurs alias sur une même classe</caption>
 * const manager = new NRequest();
 * manager.registerAction(['auth', 'session'], AuthActionRequest, { timeout: 5000 });
 *
 * @example <caption>Exemple 3 : Vérification et suppression d'une action enregistrée</caption>
 * const manager = new NRequest();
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
     * @type {Object<string, { actionName: string, ActionClass: Function, options: Object, instance: NActionRequest|null }>|null}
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
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const manager = new NRequest();
     *
     * @example <caption>Exemple 2 : Sous-classe avec redéfinition de init()</caption>
     * class AppRequest extends NRequest {
     *     init() {
     *         this.registerAction('users', NTableRequest, { table: 'users' });
     *     }
     * }
     * const manager = new AppRequest();
     */
    constructor(options = {}) {
        super(options);
        queueMicrotask(() => {
            this.init();
        });
    }

    /**
     * Initialise le gestionnaire de requêtes après son instanciation.
     *
     * @method init
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Redéfinir init() dans une sous-classe</caption>
     * class AppRequest extends NRequest {
     *     init() {
     *         this.registerAction('auth', AuthAction, { strict: true });
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Appel manuel de réinitialisation</caption>
     * const manager = new NRequest();
     * manager.init();
     */
    init() { }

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
     * Enregistre une classe d'action et ses options pour un ou plusieurs noms d'actions.
     *
     * @method registerAction
     * @param {string|string[]} actions - Nom d'action ou liste de noms associés.
     * @param {Function} ActionClass - Classe héritant de `NActionRequest`.
     * @param {Object} [options={}] - Options transmises au constructeur lors du premier appel.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Enregistrer une table</caption>
     * manager.registerAction('clients', NTableRequest, { table: 'clients', primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Enregistrement chaîné d'actions</caption>
     * manager.registerAction('users', NTableRequest, { table: 'users' })
     *        .registerAction(['auth', 'login'], AuthAction, { tokenTtl: 3600 });
     */
    registerAction(actions, ActionClass, options = {}) {
        if (typeof ActionClass !== 'function') {
            NLog.error('NRequest.registerAction : ActionClass doit être une classe valide.', {
                code: 'INVALID_ACTION_CLASS',
                actions,
                ActionClass
            });
            return this;
        }

        const rawList = NArray.isArray(actions) ? actions : [actions];
        const cleanNames = rawList
            .filter((name) => NStr.isString(name) && !NStr.isEmpty(NStr.trim(name)))
            .map((name) => NStr.trim(name));

        if (cleanNames.length === 0) {
            NLog.error('NRequest.registerAction : le nom de l\'action doit être une chaîne valide.', {
                code: 'INVALID_ACTION_NAME',
                actions
            });
            return this;
        }

        const opts = NJson.isNJson(options) && !NArray.isArray(options) ? { ...options } : {};
        const entry = {
            actionName: cleanNames[0],
            ActionClass,
            options: opts,
            instance: null
        };

        this.#actionRegistry ??= {};
        for (const cleanName of cleanNames) {
            const key = NStr.toLower(cleanName);
            const previous = this.#actionRegistry[key];
            if (previous && previous !== entry && previous.instance) {
                this.#destroyEntryInstanceIfUnused(previous);
            }
            this.#actionRegistry[key] = entry;
        }

        return this;
    }

    /**
     * Retire un nom d'action ou une classe d'action du registre.
     *
     * @method unregisterAction
     * @param {string|Function} actionOrClass - Nom de l'action ou classe à retirer.
     * @returns {boolean} `true` si au moins une entrée a été retirée.
     *
     * @example <caption>Exemple 1 : Retirer une action par nom</caption>
     * manager.unregisterAction('temp_logs');
     *
     * @example <caption>Exemple 2 : Retirer toutes les actions d'une classe</caption>
     * manager.unregisterAction(LegacyAction);
     */
    unregisterAction(actionOrClass) {
        if (!this.#actionRegistry) {
            return false;
        }

        let removed = false;
        if (typeof actionOrClass === 'function') {
            for (const [key, entry] of Object.entries(this.#actionRegistry)) {
                if (entry.ActionClass === actionOrClass) {
                    delete this.#actionRegistry[key];
                    this.#destroyEntryInstanceIfUnused(entry);
                    removed = true;
                }
            }
        } else if (NStr.isString(actionOrClass)) {
            const cleanName = NStr.trim(actionOrClass);
            if (!NStr.isEmpty(cleanName)) {
                const key = NStr.toLower(cleanName);
                const entry = this.#actionRegistry[key];
                if (entry) {
                    delete this.#actionRegistry[key];
                    this.#destroyEntryInstanceIfUnused(entry);
                    removed = true;
                }
            }
        }

        if (this.#actionRegistry && Object.keys(this.#actionRegistry).length === 0) {
            this.#actionRegistry = null;
        }
        return removed;
    }

    /**
     * Vérifie si une action est enregistrée.
     *
     * @method hasAction
     * @param {string} actionName - Nom de l'action.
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
    hasAction(actionName) {
        if (!this.#actionRegistry || !NStr.isString(actionName)) {
            return false;
        }
        const cleanName = NStr.trim(actionName);
        if (NStr.isEmpty(cleanName)) {
            return false;
        }
        return Boolean(this.#actionRegistry[NStr.toLower(cleanName)]);
    }

    /**
     * Récupère l'instance associée à une action en l'instanciant au premier appel.
     *
     * @method getAction
     * @param {string} actionName - Nom de l'action.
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
    getAction(actionName) {
        const cleanName = NStr.isString(actionName) ? NStr.trim(actionName) : '';
        if (NStr.isEmpty(cleanName)) {
            NLog.error('NRequest.getAction : le nom de l\'action doit être une chaîne valide.', {
                code: 'INVALID_ACTION_NAME',
                actionName
            });
            return null;
        }
        if (!this.#actionRegistry) {
            return null;
        }

        const key = NStr.toLower(cleanName);
        const entry = this.#actionRegistry[key];
        if (!entry) {
            return null;
        }

        if (!entry.instance) {
            const instanceOptions = { action: entry.actionName, ...entry.options };
            const created = new entry.ActionClass(instanceOptions);
            if (!(created instanceof NActionRequest)) {
                NLog.error('NRequest.getAction : la classe enregistrée doit hériter de NActionRequest.', {
                    code: 'INVALID_ACTION_REQUEST_INSTANCE',
                    actionName: cleanName
                });
                return null;
            }
            entry.instance = created;
        }

        return entry.instance;
    }

    /**
     * Retourne la liste des classes d'actions enregistrées.
     *
     * @method getActionClasses
     * @returns {Array<Function>} Liste des classes enregistrées.
     *
     * @example <caption>Exemple 1 : Lister les classes enregistrées</caption>
     * const classes = manager.getActionClasses();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une classe</caption>
     * const hasUsers = manager.getActionClasses().includes(UsersAction);
     */
    getActionClasses() {
        if (!this.#actionRegistry) {
            return [];
        }
        return NArray.union(Object.values(this.#actionRegistry).map((entry) => entry.ActionClass));
    }

    /**
     * Supprime toutes les actions enregistrées et libère leurs instances.
     *
     * @method clear
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Vider le registre d'actions</caption>
     * manager.clear();
     * console.log(manager.count); // 0
     *
     * @example <caption>Exemple 2 : Réinitialisation complète</caption>
     * manager.clear();
     */
    clear() {
        if (this.#actionRegistry) {
            const entries = NArray.union(Object.values(this.#actionRegistry));
            for (const entry of entries) {
                if (entry.instance && typeof entry.instance.destroy === 'function') {
                    entry.instance.destroy();
                }
                entry.instance = null;
            }
            this.#actionRegistry = null;
        }
    }

    // =========================================================================
    // Routage d'Exécution vers NActionRequest
    // =========================================================================

    /**
     * Détruit l'instance d'une entrée lorsqu'elle n'est plus référencée dans le registre.
     *
     * @private
     * @method #destroyEntryInstanceIfUnused
     * @param {{ instance: NActionRequest|null }} entry - Entrée du registre.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Libérer une entrée détachée</caption>
     * // this.#destroyEntryInstanceIfUnused(entry);
     *
     * @example <caption>Exemple 2 : Entrée sans instance</caption>
     * // this.#destroyEntryInstanceIfUnused({ instance: null });
     */
    #destroyEntryInstanceIfUnused(entry) {
        if (!entry || !entry.instance) {
            return;
        }
        const stillReferenced = this.#actionRegistry
            ? Object.values(this.#actionRegistry).some((other) => other === entry)
            : false;
        if (!stillReferenced) {
            if (typeof entry.instance.destroy === 'function') {
                entry.instance.destroy();
            }
            entry.instance = null;
        }
    }

    /**
     * Résout le nom de l'action cible d'une requête.
     *
     * @private
     * @method #resolveActionName
     * @param {Object} req - Requête transmise.
     * @returns {string|null} Nom de l'action ou `null`.
     *
     * @example <caption>Exemple 1 : Action directe dans la requête</caption>
     * // this.#resolveActionName({ action: 'users' }); // 'users'
     *
     * @example <caption>Exemple 2 : Action encapsulée dans req.type</caption>
     * // this.#resolveActionName({ type: { action: 'products' } }); // 'products'
     */
    #resolveActionName(req) {
        if (!NJson.isNJson(req) || NArray.isArray(req)) return null;

        const directAction = NStr.trim(NJson.getString(req, 'action', ''));
        if (!NStr.isEmpty(directAction)) {
            return directAction;
        }

        const nestedAction = NStr.trim(NJson.getString(req, 'type.action', '') || NJson.getString(req, 'type.table', ''));
        if (!NStr.isEmpty(nestedAction)) {
            return nestedAction;
        }

        const rawType = NJson.get(req, 'type', null);
        if (NStr.isString(rawType)) {
            const cleanType = NStr.trim(rawType);
            if (!NStr.isEmpty(cleanType)) {
                return cleanType;
            }
        }

        return null;
    }

    /**
     * Exécute une requête en la routant vers le gestionnaire approprié.
     *
     * @async
     * @method execute
     * @param {Object} [req={}] - Paramètres de la requête.
     * @returns {Promise<any>} Résultat de l'exécution.
     *
     * @example <caption>Exemple 1 : Avec action directe</caption>
     * const res = await manager.execute({ action: 'products', id: 1 });
     *
     * @example <caption>Exemple 2 : Récupérer le journal serveur via GET_JOURNAL</caption>
     * const res = await manager.execute({
     *     type: 'GET_JOURNAL',
     *     table: 'users',
     *     afterId: 0
     * });
     */
    async execute(req = {}) {
        const type = NJson.get(req, 'type', null);
        if (NStr.equals(type, 'GET_JOURNAL', { caseSensitive: false })) {
            return await this.getJournal(req);
        }

        const actionName = this.#resolveActionName(req);
        if (actionName) {
            const actionRequest = this.getAction(actionName);
            if (!actionRequest) {
                return null;
            }
            return await actionRequest.execute(req);
        }
        return null;
    }

    /**
     * Récupère les entrées du journal depuis le serveur et les enregistre localement.
     *
     * @async
     * @method getJournal
     * @param {Object} [req={}] - Paramètres de la requête.
     * @returns {Promise<{ ok: boolean, events: Array<Object>, latestId: number, count: number, error?: string }>} Résultat de récupération et d'enregistrement local.
     *
     * @example <caption>Exemple 1 : Récupérer le journal depuis le serveur</caption>
     * const res = await manager.getJournal({ type: 'GET_JOURNAL', table: 'users', afterId: 0, limit: 100 });
     * console.log(res.ok, res.count, res.latestId);
     *
     * @example <caption>Exemple 2 : Appel via execute() avec GET_JOURNAL</caption>
     * const res = await manager.execute({ type: 'GET_JOURNAL', afterId: 10 });
     */
    async getJournal(req = {}) {
        const res = await NNetwork.post({ url: '', body: req });

        const payload = NJson.get(res, 'data', res);
        if (!NJson.getBoolean(res, 'status', false) || !NJson.getBoolean(payload, 'ok', true)) {
            return {
                ok: false,
                events: [],
                latestId: await NLog.getLatestJournalId(),
                count: 0,
                error: NJson.getString(res, 'error', NJson.getString(payload, 'error', ''))
            };
        }

        const remoteEvents = NJson.getArray(payload, 'events', []);
        const recorded = [];
        for (const ev of remoteEvents) {
            recorded.push(await NLog.recordJournal(
                NJson.getString(ev, 'table', ''),
                NJson.get(ev, 'recordId', ''),
                NJson.getString(ev, 'action', ''),
                NJson.get(ev, 'data', null),
                NJson.get(ev, 'oldData', null)
            ));
        }

        const latestId = NJson.has(payload, 'latestId')
            ? NJson.getNumber(payload, 'latestId', 0)
            : await NLog.getLatestJournalId();

        return {
            ok: true,
            events: recorded,
            latestId,
            count: recorded.length
        };
    }

    /**
     * Synchronise les gestionnaires d'actions enregistrés.
     *
     * @async
     * @method sync
     * @param {string|null} [actionName=null] - Nom de l'action à synchroniser, ou `null` pour toutes.
     * @param {Object} [options={}] - Options de synchronisation.
     * @returns {Promise<{ ok: boolean, results: Object<string, boolean> }>} Résumé d'exécution de la synchronisation.
     *
     * @example <caption>Exemple 1 : Synchroniser toutes les actions actives</caption>
     * const report = await manager.sync();
     * console.log(report.ok, report.results);
     *
     * @example <caption>Exemple 2 : Synchroniser une action spécifique</caption>
     * const res = await manager.sync('clients', { direction: 'push' });
     */
    async sync(actionName = null, options = {}) {
        if (NStr.isString(actionName) && !NStr.isEmpty(NStr.trim(actionName))) {
            const key = NStr.toLower(NStr.trim(actionName));
            const ar = this.getAction(key);
            if (!ar) {
                return { ok: false, results: {} };
            }
            const ok = typeof ar.sync === 'function'
                ? await ar.sync(options)
                : (typeof ar.syncDatas === 'function' ? await ar.syncDatas(options) : true);
            return { ok, results: { [key]: ok } };
        }

        if (!this.#actionRegistry) {
            return { ok: true, results: {} };
        }

        const results = {};
        let allOk = true;
        for (const key of Object.keys(this.#actionRegistry)) {
            const ar = this.getAction(key);
            const ok = ar && typeof ar.sync === 'function'
                ? await ar.sync(options)
                : (ar && typeof ar.syncDatas === 'function' ? await ar.syncDatas(options) : true);
            results[key] = ok;
            if (!ok) {
                allOk = false;
            }
        }
        return { ok: allOk, results };
    }

    /**
     * Libère les ressources du gestionnaire de requêtes.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le gestionnaire de requêtes</caption>
     * const manager = new NRequest();
     * manager.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier le vidage après destruction</caption>
     * manager.destroy();
     * console.log(manager.count); // 0
     */
    destroy() {
        this.clear();
        super.destroy();
    }
}

export default NRequest;
