/**
 * @file NEvent.js
 * @module @nlib/js-backend/core/NEvent
 * @description Gestionnaire d'événements synchrone.
 * @see NStr
 */

import NStr from '../utils/NStr.js';

/**
 * @class NEvent
 * @classdesc Gestionnaire d'événements synchrone.
 *
 *
 * @example <caption>Exemple 1 : Utiliser NEvent via un NObject</caption>
 * const obj = new NObject();
 * obj.on('updated', ({ value }) => {
 *     console.log(`Valeur : ${value}`);
 * });
 * obj.emit('updated', { value: 10 });
 *
 * @example <caption>Exemple 2 : Utiliser NEvent comme bus d'événements autonome</caption>
 * const bus = NEvent.create();
 * bus.on('message', (data) => console.log('Reçu :', data));
 * bus.emit('message', { texte: 'Bonjour NLib' });
 *
 * @example <caption>Exemple 3 : Désabonnement et nettoyage</caption>
 * const evt = NEvent.create();
 * const fn = () => console.log('Initialisé');
 * evt.on('pret', fn);
 * evt.emit('pret');
 * evt.off('pret', fn);
 * evt.clear();
 */
export class NEvent {

    // =========================================================================
    // Propriétés privées (Allocation paresseuse : null par défaut)
    // =========================================================================

    /**
     * Registre interne des écouteurs d'événements (`nomEvenement -> Set<Function>`).
     * @type {Map<string, Set<Function>>|null}
     * @private
     */
    #listeners = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NEvent`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création directe</caption>
     * const evt = NEvent.create();
     * console.log(evt.listenerCount()); // 0
     *
     * @example <caption>Exemple 2 : Abonnement immédiat</caption>
     * const evt = NEvent.create().on('ping', () => console.log('pong'));
     * evt.emit('ping');
     */
    constructor() {

    }

    // =========================================================================
    // Méthodes publiques — Consultation & Décompte
    // =========================================================================

    /**
     * Vérifie si un événement possède au moins un écouteur, ou si `callback` y est abonné.
     *
     * @method has
     * @param {string} event - Nom de l'événement.
     * @param {Function} [callback] - Fonction de rappel à rechercher.
     * @returns {boolean} `true` si l'écouteur ou l'événement est présent, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier si un événement est écouté</caption>
     * const evt = NEvent.create();
     * evt.on('message', () => {});
     * console.log(evt.has('message')); // true
     *
     * @example <caption>Exemple 2 : Vérifier une fonction précise</caption>
     * const evt = NEvent.create();
     * const fn = () => {};
     * evt.on('message', fn);
     * console.log(evt.has('message', fn)); // true
     */
    has(event, callback) {
        if (!NStr.isString(event) || NStr.isEmpty(event) || !this.#listeners || !this.#listeners.has(event)) {
            return false;
        }
        const set = this.#listeners.get(event);
        if (!callback) {
            return set.size > 0;
        }
        return set.has(callback);
    }

    /**
     * Retourne le nombre d'écouteurs enregistrés pour un événement, ou le total si `event` est omis.
     *
     * @method listenerCount
     * @param {string} [event] - Nom de l'événement.
     * @returns {number} Nombre d'écouteurs actifs.
     *
     * @example <caption>Exemple 1 : Compter les écouteurs d'un événement</caption>
     * const evt = NEvent.create();
     * evt.on('log', () => {}).on('log', () => {});
     * console.log(evt.listenerCount('log')); // 2
     *
     * @example <caption>Exemple 2 : Compter tous les écouteurs</caption>
     * const evt = NEvent.create();
     * evt.on('a', () => {}).on('b', () => {});
     * console.log(evt.listenerCount()); // 2
     */
    listenerCount(event) {
        if (!this.#listeners) {
            return 0;
        }
        if (NStr.isString(event) && !NStr.isEmpty(event)) {
            return this.#listeners.get(event)?.size ?? 0;
        }
        let total = 0;
        for (const set of this.#listeners.values()) {
            total += set.size;
        }
        return total;
    }

    /**
     * Retourne la liste des noms d'événements possédant actuellement au moins un écouteur.
     *
     * @method eventNames
     * @returns {string[]} Tableau des noms d'événements actifs.
     *
     * @example <caption>Exemple 1 : Lister les événements écoutés</caption>
     * const evt = NEvent.create();
     * evt.on('open', () => {}).on('close', () => {});
     * console.log(evt.eventNames()); // ['open', 'close']
     *
     * @example <caption>Exemple 2 : Aucun événement enregistré</caption>
     * const evt = NEvent.create();
     * console.log(evt.eventNames()); // []
     */
    eventNames() {
        return this.#listeners ? Array.from(this.#listeners.keys()) : [];
    }

    // =========================================================================
    // Méthodes publiques — Abonnement, Désabonnement & Émission
    // =========================================================================

    /**
     * Abonne une fonction de rappel à l'événement spécifié.
     *
     * @method on
     * @param {string} event - Nom de l'événement.
     * @param {Function} callback - Fonction exécutée lors de l'émission.
     * @returns {this} L'instance courante pour le chaînage.
     *
     * @example <caption>Exemple 1 : Écouter un événement personnalisé</caption>
     * const evt = NEvent.create();
     * evt.on('message', (texte) => console.log('Reçu :', texte));
     * evt.emit('message', 'Bonjour NLib');
     *
     * @example <caption>Exemple 2 : Chaîner plusieurs abonnements</caption>
     * const evt = NEvent.create();
     * evt.on('start', () => {}).on('stop', () => {});
     */
    on(event, callback) {
        if (!NStr.isString(event) || NStr.isEmpty(event)) {
            return this;
        }
        if (typeof callback !== 'function') {
            return this;
        }
        if (!this.#listeners) {
            this.#listeners = new Map();
        }
        if (!this.#listeners.has(event)) {
            this.#listeners.set(event, new Set());
        }
        this.#listeners.get(event).add(callback);
        return this;
    }

    /**
     * Désabonne une fonction de rappel spécifique, ou tous les écouteurs de l'événement si `callback` est omis.
     *
     * @method off
     * @param {string} event - Nom de l'événement.
     * @param {Function} [callback] - Fonction spécifique à retirer.
     * @returns {this} L'instance courante pour le chaînage.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur spécifique</caption>
     * const evt = NEvent.create();
     * const fn = () => console.log('Alarme !');
     * evt.on('alarme', fn);
     * evt.off('alarme', fn);
     *
     * @example <caption>Exemple 2 : Supprimer tous les écouteurs d'un événement</caption>
     * const evt = NEvent.create();
     * evt.on('log', () => {}).on('log', () => {});
     * evt.off('log');
     * console.log(evt.has('log')); // false
     */
    off(event, callback) {
        if (!NStr.isString(event) || NStr.isEmpty(event) || !this.#listeners || !this.#listeners.has(event)) {
            return this;
        }
        if (!callback) {
            this.#listeners.delete(event);
        } else {
            const set = this.#listeners.get(event);
            set.delete(callback);
            if (set.size === 0) {
                this.#listeners.delete(event);
            }
        }
        if (this.#listeners.size === 0) {
            this.#listeners = null;
        }
        return this;
    }

    /**
     * Émet un événement et exécute de façon synchrone ses écouteurs avec `data`.
     *
     * @method emit
     * @param {string} event - Nom de l'événement.
     * @param {any} [data=null] - Donnée transmise à chaque écouteur.
     * @returns {this} L'instance courante pour le chaînage.
     *
     * @example <caption>Exemple 1 : Émettre un événement sans données</caption>
     * const evt = NEvent.create();
     * evt.on('ping', () => console.log('pong'));
     * evt.emit('ping');
     *
     * @example <caption>Exemple 2 : Émettre un événement avec données</caption>
     * const evt = NEvent.create();
     * evt.on('erreur', ({ code }) => console.log(`Erreur ${code}`));
     * evt.emit('erreur', { code: 500 });
     */
    emit(event, data = null) {
        if (!NStr.isString(event) || NStr.isEmpty(event) || !this.#listeners || !this.#listeners.has(event)) {
            return this;
        }
        const listenersList = Array.from(this.#listeners.get(event));
        for (const callback of listenersList) {
            try {
                callback(data);
            } catch (error) {

            }
        }
        return this;
    }

    /**
     * Supprime tous les écouteurs enregistrés sur l'instance.
     *
     * @method clear
     * @returns {this} L'instance courante pour le chaînage.
     *
     * @example <caption>Exemple 1 : Nettoyer tous les écouteurs</caption>
     * const evt = NEvent.create();
     * evt.on('a', () => {}).on('b', () => {});
     * evt.clear();
     * console.log(evt.listenerCount()); // 0
     *
     * @example <caption>Exemple 2 : Chaîner après clear()</caption>
     * const evt = NEvent.create().clear().on('nouveau', () => {});
     */
    clear() {
        if (this.#listeners) {
            this.#listeners.clear();
            this.#listeners = null;
        }
        return this;
    }

    // =========================================================================
    // Méthodes statiques
    // =========================================================================

    /**
     * Crée et retourne une nouvelle instance de `NEvent`.
     *
     * @static
     * @method create
     * @returns {NEvent} Nouvelle instance créée.
     *
     * @example <caption>Exemple 1 : Création via la fabrique</caption>
     * const bus = NEvent.create();
     * bus.on('ready', () => console.log('Prêt'));
     *
     * @example <caption>Exemple 2 : Vérification de l'instance</caption>
     * const bus = NEvent.create();
     * console.log(NEvent.isNEvent(bus)); // true
     */
    static create() {
        return new NEvent();
    }

    /**
     * Vérifie si une valeur est une instance de `NEvent`.
     *
     * @static
     * @method isNEvent
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est une instance de `NEvent`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Instance NEvent valide</caption>
     * const bus = NEvent.create();
     * console.log(NEvent.isNEvent(bus)); // true
     *
     * @example <caption>Exemple 2 : Objet simple ou null</caption>
     * console.log(NEvent.isNEvent({}));   // false
     * console.log(NEvent.isNEvent(null)); // false
     */
    static isNEvent(value) {
        try {
            return value instanceof NEvent;
        } catch {
            return false;
        }
    }
}

export default NEvent;
