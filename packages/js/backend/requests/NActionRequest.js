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
import { NLog } from '../log/NLog.js';
import { NNetwork } from './NNetwork.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';

/**
 * @class NActionRequest
 * @extends NObject
 * @classdesc Gestionnaire d'exécution de requêtes par action.
 *
 * @example <caption>Exemple 1 : Instancier avec une action par défaut</caption>
 * const actionReq = new NActionRequest({ action: 'ping' });
 * const res = await actionReq.execute();
 * console.log(res);
 *
 * @example <caption>Exemple 2 : Exécuter une action explicite</caption>
 * const authReq = new NActionRequest();
 * const res = await authReq.execute({ action: 'logout' });
 * console.log(res);
 *
 * @example <caption>Exemple 3 : Exécuter une action avec type objet</caption>
 * const req = new NActionRequest();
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
     * @param {Object} [options={}] - Options de configuration du gestionnaire.
     * @param {string} [options.action=''] - Action par défaut.
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const ar = new NActionRequest({ action: 'status' });
     *
     * @example <caption>Exemple 2 : Instanciation sans action par défaut</caption>
     * const ar = new NActionRequest();
     */
    constructor(options = {}) {
        super(options);
        const opts = NActionRequest.#toOptions(options);
        this.#action = NStr.trim(NJson.getString(opts, 'action', ''));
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
     * const ar = new NActionRequest({ action: 'sync' });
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
     * Exécute une requête d'action et retourne le résultat produit.
     *
     * @async
     * @method execute
     * @param {Object} [req={}] - Paramètres de la requête d'action.
     * @param {string|{ action?: string, type?: string }} [req.type] - Nom ou descripteur de l'action.
     * @param {string} [req.action] - Nom de l'action à exécuter.
     * @returns {Promise<any>} Résultat retourné par la requête ou `null`.
     *
     * @example <caption>Exemple 1 : Exécuter via req.type</caption>
     * const res = await ar.execute({ type: 'ping' });
     *
     * @example <caption>Exemple 2 : Exécuter via req.action</caption>
     * const res = await ar.execute({ action: 'login', user: 'alice' });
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

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Résout le nom d'action depuis `req.action`, `req.type` ou `#action`.
     *
     * @private
     * @method #resolveActionName
     * @param {Object} req - Objet requête normalisé.
     * @returns {string} Nom de l'action résolu.
     *
     * @example <caption>Exemple 1 : Résoudre depuis req.action</caption>
     * // this.#resolveActionName({ action: 'ping' }) -> 'ping'
     *
     * @example <caption>Exemple 2 : Résoudre depuis req.type</caption>
     * // this.#resolveActionName({ type: { action: 'save' } }) -> 'save'
     */
    #resolveActionName(req) {
        const directAction = NStr.trim(NJson.getString(req, 'action', ''));
        if (!NStr.isEmpty(directAction)) {
            return directAction;
        }

        const rawType = NJson.get(req, 'type', null);
        if (NStr.isString(rawType)) {
            const trimmedType = NStr.trim(rawType);
            if (!NStr.isEmpty(trimmedType)) {
                return trimmedType;
            }
        } else if (NJson.isNJson(rawType) && !NArray.isArray(rawType)) {
            const nestedAction = NStr.trim(NJson.getString(rawType, 'action', '') || NJson.getString(rawType, 'type', ''));
            if (!NStr.isEmpty(nestedAction)) {
                return nestedAction;
            }
        }

        return this.#action;
    }

    /**
     * Normalise une valeur candidate en objet clé-valeur.
     *
     * @static
     * @private
     * @method #toOptions
     * @param {any} value - Valeur candidate.
     * @returns {Object} Objet normalisé.
     *
     * @example <caption>Exemple 1 : Normaliser un objet valide</caption>
     * // NActionRequest.#toOptions({ action: 'ping' });
     *
     * @example <caption>Exemple 2 : Normaliser une valeur nulle</caption>
     * // NActionRequest.#toOptions(null); // {}
     */
    static #toOptions(value) {
        return NJson.isNJson(value) && !NArray.isArray(value) ? value : {};
    }
}

export default NActionRequest;
