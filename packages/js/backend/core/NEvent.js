/**
 * @file NEvent.js
 * @module @nlib/js-backend/core/NEvent
 * @description Gestionnaire d'événements synchrone à allocation mémoire paresseuse.
 * @see NLog
 */

import { NLog } from '../log/NLog.js';

/**
 * @class NEvent
 * @classdesc Moteur d'événements synchrone léger à initialisation paresseuse.
 *
 * @see NLog
 *
 * @example <caption>Exemple 1 : Utiliser NEvent via un NObject (obj.event)</caption>
 * const obj = new NObject();
 * obj.on('updated', ({ value }) => {
 *     console.log(`Valeur : ${value}`);
 * });
 * obj.emit('updated', { value: 10 });
 *
 * @example <caption>Exemple 2 : Utiliser NEvent comme bus d'événements autonome</caption>
 * const bus = new NEvent();
 * bus.on('message', (data) => console.log('Reçu :', data));
 * bus.emit('message', { texte: 'Bonjour NLib' });
 *
 * @example <caption>Exemple 3 : Désabonnement (off) et nettoyage (clear)</caption>
 * const evt = new NEvent();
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
     * Initialisé à `null` jusqu'au premier abonnement.
     * @type {Map<string, Set<Function>>|null}
     * @private
     */
    #listeners = null;

    /**
     * Cible (`this`) optionnelle attachée aux appels des fonctions de rappel.
     * @type {any}
     * @private
     */
    #target = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NEvent`.
     *
     * @constructor
     * @param {any} [target=null] - Objet cible optionnel utilisé comme contexte `this` dans les écouteurs.
     *
     * @example <caption>Exemple 1 : Création autonome</caption>
     * const evt = new NEvent();
     * console.log(evt.isEmpty); // true
     *
     * @example <caption>Exemple 2 : Création rattachée à une instance propriétaire</caption>
     * const owner = { name: 'MonObjet' };
     * const evt = new NEvent(owner);
     * evt.on('ping', function () { console.log(this.name); });
     * evt.emit('ping'); // 'MonObjet'
     */
    constructor(target = null) {
        this.#target = target;
    }

    // =========================================================================
    // Getters
    // =========================================================================

    /**
     * Indique si aucun écouteur d'événement n'est actuellement enregistré.
     *
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Instance vide</caption>
     * const evt = new NEvent();
     * console.log(evt.isEmpty); // true
     *
     * @example <caption>Exemple 2 : Après ajout puis suppression d'un écouteur</caption>
     * const evt = new NEvent();
     * evt.on('test', () => {});
     * console.log(evt.isEmpty); // false
     * evt.off('test');
     * console.log(evt.isEmpty); // true
     */
    get isEmpty() {
        return !this.#listeners || this.#listeners.size === 0;
    }

    /**
     * Retourne l'objet cible utilisé comme contexte `this` dans les fonctions de rappel.
     *
     * @readonly
     * @type {any}
     *
     * @example <caption>Exemple 1 : Lecture du contexte cible défini</caption>
     * const proprietaire = { service: 'Auth' };
     * const evt = new NEvent(proprietaire);
     * console.log(evt.target.service); // 'Auth'
     *
     * @example <caption>Exemple 2 : Lecture sur instance autonome sans cible</caption>
     * const evt = new NEvent();
     * console.log(evt.target); // null
     */
    get target() {
        return this.#target;
    }

    // =========================================================================
    // Méthodes publiques — Consultation & Décompte
    // =========================================================================

    /**
     * Vérifie s'il existe au moins un écouteur pour un événement donné,
     * ou si une fonction de rappel spécifique (`callback`) y est abonnée.
     *
     * @method has
     * @param {string} event - Nom de l'événement à vérifier.
     * @param {Function} [callback] - Fonction précise à rechercher (optionnel).
     * @returns {boolean} `true` si l'événement (ou le couple `event` + `callback`) est écouté, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier si un événement possède au moins un écouteur</caption>
     * const evt = new NEvent();
     * console.log(evt.has('message')); // false
     * evt.on('message', () => {});
     * console.log(evt.has('message')); // true
     *
     * @example <caption>Exemple 2 : Vérifier si une fonction précise écoute déjà l'événement</caption>
     * const evt = new NEvent();
     * const fn = () => {};
     * evt.on('message', fn);
     * console.log(evt.has('message', fn));       // true
     * console.log(evt.has('message', () => {})); // false
     */
    has(event, callback) {
        if (typeof event !== 'string' || !this.#listeners || !this.#listeners.has(event)) {
            return false;
        }
        const set = this.#listeners.get(event);
        if (!callback) {
            return set.size > 0;
        }
        return set.has(callback);
    }

    /**
     * Alias de `has(event, callback)` vérifiant la présence d'un écouteur sur un événement.
     *
     * @method hasListener
     * @param {string} event - Nom de l'événement à vérifier.
     * @param {Function} [callback] - Fonction précise à rechercher (optionnel).
     * @returns {boolean} `true` si l'événement est écouté, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier l'existence d'un écouteur</caption>
     * const evt = new NEvent();
     * evt.on('save', () => {});
     * console.log(evt.hasListener('save')); // true
     *
     * @example <caption>Exemple 2 : Événement non écouté</caption>
     * const evt = new NEvent();
     * console.log(evt.hasListener('inconnu')); // false
     */
    hasListener(event, callback) {
        return this.has(event, callback);
    }

    /**
     * Retourne le nombre d'écouteurs enregistrés pour un événement donné (ou le nombre total
     * d'écouteurs tous événements confondus si `event` est omis).
     *
     * @method listenerCount
     * @param {string} [event] - Nom de l'événement (optionnel).
     * @returns {number} Nombre d'écouteurs actifs.
     *
     * @example <caption>Exemple 1 : Compter les écouteurs d'un événement précis</caption>
     * const evt = new NEvent();
     * evt.on('log', () => {}).on('log', () => {});
     * console.log(evt.listenerCount('log')); // 2
     *
     * @example <caption>Exemple 2 : Compter le total de tous les écouteurs</caption>
     * const evt = new NEvent();
     * evt.on('a', () => {}).on('b', () => {});
     * console.log(evt.listenerCount()); // 2
     */
    listenerCount(event) {
        if (!this.#listeners) {
            return 0;
        }
        if (typeof event === 'string') {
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
     * const evt = new NEvent();
     * evt.on('open', () => {}).on('close', () => {});
     * console.log(evt.eventNames()); // ['open', 'close']
     *
     * @example <caption>Exemple 2 : Aucun événement enregistré</caption>
     * const evt = new NEvent();
     * console.log(evt.eventNames()); // []
     */
    eventNames() {
        return this.#listeners ? Array.from(this.#listeners.keys()) : [];
    }

    // =========================================================================
    // Méthodes publiques — Abonnement, Désabonnement & Émission
    // =========================================================================

    /**
     * Abonne une fonction de rappel (`callback`) à un événement nommé.
     * Initialise automatiquement `this.#listeners = new Map()` lors du premier abonnement.
     * Si l'événement ou le rappel est invalide, consigne un avertissement et retourne `this`.
     *
     * @method on
     * @param {string} event - Nom de l'événement à écouter.
     * @param {Function} callback - Fonction exécutée lorsque l'événement est émis.
     * @returns {this} L'instance courante pour permettre le chaînage fluide.
     *
     * @example <caption>Exemple 1 : Écouter un événement personnalisé</caption>
     * const evt = new NEvent();
     * evt.on('message', (texte) => console.log('Reçu :', texte));
     * evt.emit('message', 'Bonjour NLib');
     *
     * @example <caption>Exemple 2 : Chaîner plusieurs abonnements</caption>
     * const evt = new NEvent();
     * evt.on('start', () => {}).on('stop', () => {});
     */
    on(event, callback) {
        if (typeof event !== 'string' || event.trim().length === 0) {
            NLog.warn('NEvent.on: Nom d\'événement invalide fourni.', {
                code: 'WARN_EVENT_INVALID',
                event
            });
            return this;
        }
        if (typeof callback !== 'function') {
            NLog.warn(`NEvent.on: Écouteur de type fonction attendu pour "${event}".`, {
                code: 'WARN_LISTENER_NOT_FUNCTION',
                event,
                callback
            });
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
     * Désabonne une fonction de rappel spécifique (ou tous les écouteurs si `callback` est omis)
     * pour un événement donné.
     * Si plus aucun écouteur n'existe, libère automatiquement `this.#listeners = null`.
     *
     * @method off
     * @param {string} event - Nom de l'événement.
     * @param {Function} [callback] - Fonction spécifique à retirer. Si omis, supprime tous les écouteurs de cet événement.
     * @returns {this} L'instance courante pour permettre le chaînage.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur spécifique</caption>
     * const evt = new NEvent();
     * const monEcouteur = () => console.log('Alarme !');
     * evt.on('alarme', monEcouteur);
     * evt.off('alarme', monEcouteur);
     *
     * @example <caption>Exemple 2 : Supprimer tous les écouteurs d'un événement</caption>
     * const evt = new NEvent();
     * evt.on('log', () => {}).on('log', () => {});
     * evt.off('log');
     * console.log(evt.has('log')); // false
     */
    off(event, callback) {
        if (typeof event !== 'string' || !this.#listeners || !this.#listeners.has(event)) {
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
     * Émet un événement et déclenche de manière synchrone tous les écouteurs enregistrés sur cet événement.
     * Chaque écouteur est exécuté dans un bloc `try/catch` : si une fonction de rappel lève une erreur,
     * celle-ci est journalisée tout en poursuivant l'exécution des autres écouteurs.
     *
     * @method emit
     * @param {string} event - Nom de l'événement à émettre.
     * @param {any} [data=null] - Données transmises en argument à chaque écouteur.
     * @returns {this} L'instance courante pour permettre le chaînage.
     *
     * @example <caption>Exemple 1 : Émettre un événement simple sans données</caption>
     * const evt = new NEvent();
     * evt.on('ping', () => console.log('pong'));
     * evt.emit('ping');
     *
     * @example <caption>Exemple 2 : Émettre un événement avec un objet de données</caption>
     * const evt = new NEvent();
     * evt.on('erreur', ({ code, message }) => NLog.error(`Erreur ${code} : ${message}`));
     * evt.emit('erreur', { code: 500, message: 'Serveur indisponible' });
     */
    emit(event, data = null) {
        if (typeof event !== 'string' || !this.#listeners || !this.#listeners.has(event)) {
            return this;
        }
        const ctx = this.#target ?? this;
        const listenersList = Array.from(this.#listeners.get(event));
        for (const callback of listenersList) {
            try {
                callback.call(ctx, data);
            } catch (error) {
                NLog.error(`NEvent: Erreur lors de l'exécution d'un écouteur pour l'événement "${event}".`, {
                    code: 'ERR_EVENT_LISTENER',
                    event,
                    error,
                    stack: error?.stack,
                    target: ctx
                });
            }
        }
        return this;
    }

    /**
     * Supprime tous les écouteurs de tous les événements et libère la mémoire (`#listeners = null`).
     *
     * @method clear
     * @returns {this} L'instance courante pour permettre le chaînage.
     *
     * @example <caption>Exemple 1 : Nettoyer tous les écouteurs</caption>
     * const evt = new NEvent();
     * evt.on('a', () => {}).on('b', () => {});
     * evt.clear();
     * console.log(evt.isEmpty); // true
     *
     * @example <caption>Exemple 2 : Chaîner après clear()</caption>
     * const evt = new NEvent().clear().on('nouveau', () => {});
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
     * Méthode de fabrique (Factory) permettant d'instancier `NEvent` sans utiliser `new`.
     *
     * @static
     * @method create
     * @param {any} [target=null] - Objet cible optionnel rattaché à l'instance.
     * @returns {NEvent} Nouvelle instance créée.
     *
     * @example <caption>Exemple 1 : Création autonome via NEvent.create()</caption>
     * const bus = NEvent.create();
     * bus.emit('initialise');
     *
     * @example <caption>Exemple 2 : Création avec contexte cible rattaché</caption>
     * const ctx = { nom: 'ModulePrincipal' };
     * const bus = NEvent.create(ctx);
     * console.log(bus.target.nom); // 'ModulePrincipal'
     */
    static create(target = null) {
        return new NEvent(target);
    }
}

export default NEvent;
