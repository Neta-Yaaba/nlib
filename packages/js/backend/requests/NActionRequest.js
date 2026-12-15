/**
 * @file NActionRequest.js
 * @module @nlib/js-backend/requests/NActionRequest
 * @description Gestionnaire d'exécution de requêtes orientées actions.
 * @see NObject
 * @see NLog
 * @see NNetwork
 * @see NRequest
 * @see NJson
 * @see NStr
 * @see NArray
 */

import { NObject } from '../core/NObject.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';

/**
 * @class NActionRequest
 * @extends NObject
 * @classdesc Gestionnaire d'exécution de requêtes par action.
 *
 * @example <caption>Exemple 1 : Créer avec une action par défaut</caption>
 * const actionReq = NActionRequest.create({ action: 'ping' });
 * const res = await actionReq.execute();
 * console.log(res);
 *
 * @example <caption>Exemple 2 : Exécuter une action explicite</caption>
 * const authReq = NActionRequest.create();
 * const res = await authReq.execute({ action: 'logout' });
 * console.log(res);
 *
 * @example <caption>Exemple 3 : Exécuter une action avec type objet</caption>
 * const req = NActionRequest.create();
 * const res = await req.execute({ type: { action: 'sync' }, force: true });
 * console.log(res);
 */
export class NActionRequest extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Nom d'action par défaut.
     * @type {string}
     * @private
     */
    #action = '';

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NActionRequest`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const ar = NActionRequest.create({ action: 'status' });
     *
     * @example <caption>Exemple 2 : Création sans action par défaut</caption>
     * const ar = NActionRequest.create();
     */
    constructor() {
        super();
    }

    /**
     * Initialise la configuration de l'action.
     *
     * @method init
     * @protected
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @param {string} [options.action=''] - Action par défaut.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomAction extends NActionRequest {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create() avec action</caption>
     * const ar = NActionRequest.create({ action: 'sync' });
     */
    init(options = {}) {
        super.init(options);
        this.#action = NStr.trim(NJson.getString(options, 'action', ''));
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le nom d'action par défaut.
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire l'action par défaut</caption>
     * console.log(ar.action);
     *
     * @example <caption>Exemple 2 : Vérifier l'action configurée</caption>
     * const ar = NActionRequest.create({ action: 'sync' });
     * console.log(ar.action); // 'sync'
     */
    get action() {
        return this.#action;
    }

    /**
     * Définit le nom d'action par défaut.
     * @param {string} value - Nom de l'action.
     *
     * @example <caption>Exemple 1 : Définir l'action par défaut</caption>
     * ar.action = 'refresh';
     *
     * @example <caption>Exemple 2 : Mettre à jour l'action</caption>
     * ar.action = 'status';
     */
    set action(value) {
        this.#action = NStr.isString(value) ? NStr.trim(value) : '';
    }

    // =========================================================================
    // Exécution & Cycle de vie
    // =========================================================================

    /**
     * Retourne l'instance `NRequest` associée.
     *
     * @method request
     * @returns {NRequest|null} Instance `NRequest` ou `null`.
     *
     * @example <caption>Exemple 1 : Appel par défaut</caption>
     * console.log(ar.request()); // null
     *
     * @example <caption>Exemple 2 : Redéfinir dans une sous-classe</caption>
     * // request() { return myRequestManager; }
     */
    request() {
        return null;
    }

    /**
     * Retourne la base SQL du gestionnaire de requêtes associé.
     *
     * @returns {NSql|null} Base SQL associée ou `null`.
     *
     * @example <caption>Exemple 1 : Appel direct</caption>
     * const manager = NActionRequest.create();
     * const db = manager.sqlDb();
     * if (db) await db.execute('SELECT * FROM users');
     *
     * @example <caption>Exemple 2 : Appel après initialisation</caption>
     * const manager = NActionRequest.create();
     * const db = manager.sqlDb();
     * if (db) await db.execute('SELECT * FROM products');
     */
    sqlDb() {
        if (this.request() && this.request().sqlDb) {
            return this.request().sqlDb();
        }
        return null;
    }

    /**
     * Fournit le point d'extension d'exécution d'une action.
     *
     * @async
     * @method execute
     * @param {Object} [req={}] - Paramètres de la requête d'action.
     * @param {string|{ action?: string, type?: string }} [req.type] - Nom ou descripteur de l'action.
     * @param {string} [req.action] - Nom de l'action à exécuter.
     * @returns {Promise<any>} Résultat retourné par la requête ou `null`.
     *
     * @example <caption>Exemple 1 : Définir l'exécution d'une action</caption>
     * class PingRequest extends NActionRequest {
     *     async execute(req = {}) {
     *         return { action: this.action, value: req.value ?? null };
     *     }
     * }
     * const res = await PingRequest.create({ action: 'ping' }).execute({ value: 1 });
     *
     * @example <caption>Exemple 2 : Appeler l'implémentation de base</caption>
     * const res = await NActionRequest.create({ action: 'ping' }).execute();
     * console.log(res); // null
     */
    async execute(req = {}) {
        return null;
    }

    /**
     * Libère les ressources de l'instance.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'instance</caption>
     * ar.destroy();
     *
     * @example <caption>Exemple 2 : Réinitialiser l'action à la destruction</caption>
     * ar.destroy();
     * console.log(ar.action); // ''
     */
    destroy() {
        this.#action = '';
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NActionRequest`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @returns {NActionRequest} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const ar = NActionRequest.create({ action: 'ping' });
     *
     * @example <caption>Exemple 2 : Création sans options</caption>
     * const ar = NActionRequest.create();
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NActionRequest;
