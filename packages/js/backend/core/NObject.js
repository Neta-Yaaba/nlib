/**
 * @file NObject.js
 * @module @nlib/js-backend/core/NObject
 * @description Classe de base des objets NLib assurant la gestion du cycle de vie et des événements.
 * @see NEvent
 */

import { NEvent } from './NEvent.js';
import { NLog } from '../log/NLog.js';

/**
 * @class NObject
 * @classdesc Classe de base universelle des entités et composants logiques de NLib.
 *
 * @see NEvent
 * @fires NObject#beforeDestroy
 *
 * @example <caption>Exemple 1 : Utilisation directe avec écouteurs d'événements</caption>
 * const obj = new NObject();
 * obj.on('updated', ({ value }) => {
 *     console.log(`Valeur mise à jour : ${value}`);
 * });
 * obj.emit('updated', { value: 10 });
 *
 * @example <caption>Exemple 2 : Sous-classe avec événements</caption>
 * class UserService extends NObject {
 *     connect(name) {
 *         this.emit('connected', { name });
 *     }
 * }
 * const service = UserService.create();
 * service.on('connected', ({ name }) => console.log(`Bienvenue ${name}`));
 * service.connect('Neta');
 *
 * @example <caption>Exemple 3 : Nettoyage du cycle de vie avec destroy()</caption>
 * const obj = new NObject();
 * obj.on('beforeDestroy', ({ target }) => console.log('Nettoyage de', target.className));
 * obj.destroy();
 */
export class NObject {

    // =========================================================================
    // Propriétés privées (Variables internes à initialisation paresseuse)
    // =========================================================================

    /**
     * Instance interne de `NEvent` gérant les événements de cet objet.
     * Initialisée lors du premier appel à `this.event`.
     * @type {NEvent|null}
     * @private
     */
    #event = null;

    /**
     * Indique si la méthode `destroy()` a été appelée et que l'instance est détruite.
     * @type {boolean}
     * @private
     */
    #destroyed = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NObject`.
     *
     * @constructor
     * @param {Object} [options={}] - Options facultatives pour les sous-classes.
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const obj = new NObject();
     * console.log(obj.isDestroyed); // false
     *
     * @example <caption>Exemple 2 : Instanciation d'une sous-classe</caption>
     * class MonComposant extends NObject {}
     * const comp = new MonComposant();
     * console.log(comp.className); // 'MonComposant'
     */
    constructor(options = null) {

    }

    // =========================================================================
    // Getters (Accesseurs en lecture)
    // =========================================================================

    /**
     * Retourne l'instance `NEvent` associée à cet objet.
     *
     * @readonly
     * @type {NEvent}
     *
     * @example <caption>Exemple 1 : Écouter et émettre un événement via event</caption>
     * const obj = new NObject();
     * obj.event.on('message', (txt) => console.log('Reçu :', txt));
     * obj.event.emit('message', 'Bonjour');
     *
     * @example <caption>Exemple 2 : Écouter la destruction de l'objet</caption>
     * const obj = new NObject();
     * obj.event.on('beforeDestroy', ({ target }) => console.log('Destruction :', target.className));
     * obj.destroy();
     */
    get event() {
        if (!this.#event) {
            this.#event = new NEvent(this);
        }
        return this.#event;
    }

    /**
     * Retourne le nom de la classe de l'instance.
     *
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Sur une instance directe de NObject</caption>
     * const obj = new NObject();
     * console.log(obj.className); // 'NObject'
     *
     * @example <caption>Exemple 2 : Sur une instance de sous-classe</caption>
     * class MonMoteur extends NObject {}
     * const moteur = new MonMoteur();
     * console.log(moteur.className); // 'MonMoteur'
     */
    get className() {
        return this.constructor.name;
    }

    /**
     * Indique si l'instance a été détruite.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Instance active</caption>
     * const obj = new NObject();
     * console.log(obj.isDestroyed); // false
     *
     * @example <caption>Exemple 2 : Après appel à destroy()</caption>
     * const obj = new NObject();
     * obj.destroy();
     * console.log(obj.isDestroyed); // true
     */
    get isDestroyed() {
        return this.#destroyed;
    }

    // =========================================================================
    // Méthodes publiques — Événements (Délégation vers NEvent)
    // =========================================================================

    /**
     * Enregistre un écouteur pour l'événement spécifié.
     *
     * @method on
     * @param {string} event - Nom de l'événement.
     * @param {Function} callback - Fonction de rappel.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Écouter un événement personnalisé</caption>
     * const obj = new NObject();
     * obj.on('ready', (data) => console.log('Prêt :', data));
     * obj.emit('ready', { ok: true });
     *
     * @example <caption>Exemple 2 : Enregistrement chaîné</caption>
     * const obj = new NObject();
     * obj.on('start', () => console.log('Démarré')).emit('start');
     */
    on(event, callback) {
        this.event.on(event, callback);
        return this;
    }

    /**
     * Supprime un écouteur spécifique ou tous les écouteurs d'un événement.
     *
     * @method off
     * @param {string} [event] - Nom de l'événement (tous si omis).
     * @param {Function} [callback] - Fonction de rappel spécifique à retirer.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur spécifique</caption>
     * obj.off('ready', handler);
     *
     * @example <caption>Exemple 2 : Retirer tous les écouteurs d'un événement</caption>
     * obj.off('ready');
     */
    off(event, callback) {
        if (this.#event) {
            this.#event.off(event, callback);
        }
        return this;
    }

    /**
     * Émet un événement avec une donnée associée.
     *
     * @method emit
     * @param {string} event - Nom de l'événement.
     * @param {any} [data=null] - Donnée transmise aux écouteurs.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Émettre un événement avec donnée</caption>
     * obj.emit('saved', { id: 42 });
     *
     * @example <caption>Exemple 2 : Chaîner plusieurs émissions</caption>
     * obj.emit('start').emit('end');
     */
    emit(event, data = null) {
        if (this.#event) {
            this.#event.emit(event, data);
        }
        return this;
    }

    /**
     * Vérifie si un écouteur est enregistré pour un événement.
     *
     * @method hasListener
     * @param {string} event - Nom de l'événement.
     * @param {Function} callback - Fonction de rappel à vérifier.
     * @returns {boolean} `true` si l'écouteur est enregistré, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier un écouteur enregistré</caption>
     * obj.on('ping', fn);
     * console.log(obj.hasListener('ping', fn)); // true
     *
     * @example <caption>Exemple 2 : Vérifier après suppression</caption>
     * obj.off('ping', fn);
     * console.log(obj.hasListener('ping', fn)); // false
     */
    hasListener(event, callback) {
        return this.#event ? this.#event.hasListener(event, callback) : false;
    }

    /**
     * Retourne le nombre d'écouteurs enregistrés pour un événement ou au total.
     *
     * @method listenerCount
     * @param {string} [event] - Nom de l'événement (total si omis).
     * @returns {number} Nombre d'écouteurs enregistrés.
     *
     * @example <caption>Exemple 1 : Compter les écouteurs d'un événement</caption>
     * obj.on('save', () => {});
     * console.log(obj.listenerCount('save')); // 1
     *
     * @example <caption>Exemple 2 : Compter tous les écouteurs</caption>
     * console.log(obj.listenerCount());
     */
    listenerCount(event) {
        return this.#event ? this.#event.listenerCount(event) : 0;
    }

    /**
     * Retourne la liste des noms d'événements ayant au moins un écouteur.
     *
     * @method eventNames
     * @returns {string[]} Tableau des noms d'événements.
     *
     * @example <caption>Exemple 1 : Lister les événements enregistrés</caption>
     * obj.on('open', () => {}).on('close', () => {});
     * console.log(obj.eventNames()); // ['open', 'close']
     *
     * @example <caption>Exemple 2 : Objet sans écouteur</caption>
     * console.log(new NObject().eventNames()); // []
     */
    eventNames() {
        return this.#event ? this.#event.eventNames() : [];
    }

    /**
     * Supprime tous les écouteurs d'événements de l'instance.
     *
     * @method clearEvents
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Vider tous les écouteurs</caption>
     * obj.clearEvents();
     *
     * @example <caption>Exemple 2 : Chaîner après nettoyage</caption>
     * obj.clearEvents().on('ready', () => {});
     */
    clearEvents() {
        if (this.#event) {
            this.#event.clear();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie (Lifecycle)
    // =========================================================================

    /**
     * Détruit l'instance et supprime ses écouteurs d'événements.
     *
     * @method destroy
     * @fires NObject#beforeDestroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Destruction simple</caption>
     * const obj = new NObject();
     * obj.destroy();
     * console.log(obj.isDestroyed); // true
     *
     * @example <caption>Exemple 2 : Nettoyage avant destruction</caption>
     * const obj = new NObject();
     * obj.on('beforeDestroy', ({ target }) => {
     *     console.log('Nettoyage de :', target.className);
     * });
     * obj.destroy();
     */
    destroy() {
        if (this.#destroyed) {
            return;
        }
        try {
            if (this.#event) {
                this.#event.emit('beforeDestroy', { target: this });
                this.clearEvents();
                this.#event = null;
            }
        } catch (error) {
            NLog.error(`NObject: Erreur lors de la destruction de ${this.className}.`, {
                code: 'ERR_DESTROY_FAILED',
                error,
                stack: error?.stack,
                target: this
            });
        } finally {
            this.#destroyed = true;
        }
    }

    // =========================================================================
    // Méthodes publiques — Utilitaires
    // =========================================================================

    /**
     * Retourne une représentation textuelle de l'instance.
     *
     * @method toString
     * @returns {string} Chaîne décrivant la classe de l'objet (ex. `"[NObject]"`).
     *
     * @example <caption>Exemple 1 : Appel explicite</caption>
     * const obj = new NObject();
     * console.log(obj.toString()); // '[NObject]'
     *
     * @example <caption>Exemple 2 : Interpolation dans une chaîne</caption>
     * class Gestionnaire extends NObject {}
     * const g = new Gestionnaire();
     * console.log(`Actif : ${g}`); // 'Actif : [Gestionnaire]'
     */
    toString() {
        return `[${this.className}]`;
    }

    // =========================================================================
    // Méthodes statiques
    // =========================================================================

    /**
     * Méthode de fabrique créant une instance de la classe sans `new`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options transmises au constructeur.
     * @returns {NObject|null} Instance créée, ou `null` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Création directe</caption>
     * const obj = NObject.create();
     *
     * @example <caption>Exemple 2 : Création depuis une sous-classe</caption>
     * class Service extends NObject {}
     * const srv = Service.create();
     * console.log(srv instanceof Service); // true
     */
    static create(options = null) {
        try {
            return new this(options);
        } catch (error) {
            const meta = {
                code: 'ERR_CREATE_FAILED',
                error,
                stack: error?.stack,
                options
            };
            NLog.error(`NObject: Échec de l'instanciation via la fabrique create() pour ${this.name}.`, meta);
            return null;
        }
    }

    /**
     * Vérifie si une valeur est une instance de `NObject` ou d'une sous-classe.
     *
     * @static
     * @method isNObject
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est une instance de `NObject`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Instance NObject valide</caption>
     * const obj = new NObject();
     * console.log(NObject.isNObject(obj)); // true
     *
     * @example <caption>Exemple 2 : Objet simple ou null</caption>
     * console.log(NObject.isNObject({ a: 1 })); // false
     * console.log(NObject.isNObject(null));     // false
     */
    static isNObject(value) {
        try {
            return value instanceof NObject;
        } catch {
            return false;
        }
    }

}

export default NObject;
