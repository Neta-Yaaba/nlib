/**
 * @file NObject.js
 * @module @nlib/js-backend/core/NObject
 * @description Classe de base des objets NLib assurant la gestion des événements et du cycle de vie.
 * @see NEvent
 */

import { NEvent } from './NEvent.js';

/**
 * @class NObject
 * @classdesc Classe de base des entités et composants logiques de NLib assurant la gestion des événements et du cycle de vie.
 *
 * @see NEvent
 * @fires NObject#beforeDestroy
 *
 * @example <caption>Exemple 1 : Utilisation directe avec écouteurs d'événements</caption>
 * const obj = NObject.create();
 * obj.on('updated', ({ value }) => {
 *     console.log(`Valeur mise à jour : ${value}`);
 * });
 * obj.emit('updated', { value: 10 });
 *
 * @example <caption>Exemple 2 : Sous-classe avec émission d'événements</caption>
 * class UserService extends NObject {
 *     connect(name) {
 *         this.emit('connected', { name });
 *     }
 * }
 * const service = UserService.create();
 * service.on('connected', ({ name }) => console.log(`Bienvenue ${name}`));
 * service.connect('Neta');
 *
 * @example <caption>Exemple 3 : Nettoyage lors de la destruction</caption>
 * const obj = NObject.create();
 * obj.on('beforeDestroy', ({ target }) => console.log('Nettoyage de', target));
 * obj.destroy();
 */
export class NObject {

    // =========================================================================
    // Propriétés privées (Variables internes à initialisation paresseuse)
    // =========================================================================

    /**
     * Instance interne de `NEvent` gérant les écouteurs d'événements de l'objet.
     * @type {NEvent|null}
     * @private
     */
    #event = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NObject` via `create()`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création directe</caption>
     * const obj = NObject.create();
     * console.log(NObject.isNObject(obj)); // true
     *
     * @example <caption>Exemple 2 : Création d'une sous-classe avec options</caption>
     * class MonComposant extends NObject {}
     * const comp = MonComposant.create({ enabled: true });
     * console.log(comp instanceof NObject); // true
     */
    constructor() {
    }

    // =========================================================================
    // Méthodes publiques — Événements (Délégation vers NEvent)
    // =========================================================================

    /**
     * Enregistre un écouteur pour l'événement spécifié.
     *
     * @method on
     * @param {string} event - Nom de l'événement à écouter.
     * @param {Function} callback - Fonction de rappel invoquée lors de l'émission.
     * @returns {this} L'instance courante pour le chaînage.
     *
     * @example <caption>Exemple 1 : Écouter un événement personnalisé</caption>
     * const obj = NObject.create();
     * obj.on('ready', (data) => console.log('Prêt :', data));
     * obj.emit('ready', { ok: true });
     *
     * @example <caption>Exemple 2 : Enregistrement chaîné</caption>
     * const obj = NObject.create();
     * obj.on('start', () => console.log('Démarré')).emit('start');
     */
    on(event, callback) {
        if (!this.#event) {
            this.#event = NEvent.create();
        }
        this.#event.on(event, callback);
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
     * Émet l'événement spécifié vers les écouteurs enregistrés avec une donnée associée.
     *
     * @method emit
     * @param {string} event - Nom de l'événement à émettre.
     * @param {any} [data=null] - Donnée transmise aux écouteurs.
     * @returns {this} L'instance courante pour le chaînage.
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
        return this.#event ? this.#event.has(event, callback) : false;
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
     * console.log(NObject.create().eventNames()); // []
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
    // Méthodes publiques — Temporisation (Timers)
    // =========================================================================

    /**
     * Planifie l'exécution d'un callback après `delay` millisecondes sur l'horloge réelle (`Date.now()`).
     *
     * @method setTimeout
     * @param {Function} callback - Fonction à exécuter lorsque le délai est écoulé.
     * @param {number} [delay=0] - Délai en millisecondes.
     * @param {...any} args - Arguments transmis au callback lors de son exécution.
     * @returns {Object} Descripteur de timer doté des méthodes `.cancel()` et `.clear()`.
     *
     * @example <caption>Exemple 1 : Délai en millisecondes</caption>
     * const obj = NObject.create();
     * const timer = obj.setTimeout(() => console.log('Exécuté'), 1000);
     *
     * @example <caption>Exemple 2 : Annulation du timer</caption>
     * const timer = obj.setTimeout((user) => console.log(user), 5000, 'Alice');
     * timer.cancel();
     */
    setTimeout(callback, delay = 0, ...args) {
        if (typeof callback !== 'function') {
            return {
                targetTime: 0,
                delay: 0,
                active: false,
                cancel: () => { },
                clear: () => { }
            };
        }

        const now = Date.now();
        const requestedDelay = (typeof delay === 'number' && Number.isFinite(delay)) ? Math.max(0, delay) : 0;
        const targetTime = now + requestedDelay;

        let nativeTimeoutId = null;
        let isActive = true;

        const cleanup = () => {
            isActive = false;
            if (nativeTimeoutId !== null) {
                globalThis.clearTimeout(nativeTimeoutId);
                nativeTimeoutId = null;
            }
        };

        const tick = () => {
            if (!isActive) return;

            const current = Date.now();
            const remaining = targetTime - current;

            if (remaining <= 0) {
                cleanup();
                try {
                    callback(...args);
                } catch {
                    // Ignorer les erreurs levées par le callback utilisateur
                }
                return;
            }

            const nextStep = remaining > 1000 ? Math.min(1000, remaining) : remaining;
            nativeTimeoutId = globalThis.setTimeout(tick, nextStep);
        };

        const timerHandle = {
            targetTime,
            delay: requestedDelay,
            get active() {
                return isActive;
            },
            cancel: () => cleanup(),
            clear: () => cleanup()
        };

        const initialRemaining = targetTime - now;
        if (initialRemaining <= 0) {
            nativeTimeoutId = globalThis.setTimeout(tick, 0);
        } else {
            const firstStep = initialRemaining > 1000 ? Math.min(1000, initialRemaining) : initialRemaining;
            nativeTimeoutId = globalThis.setTimeout(tick, firstStep);
        }

        return timerHandle;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie (Lifecycle)
    // =========================================================================

    /**
     * Initialise l'instance après sa construction.
     *
     * @method init
     * @protected
     * @param {Object} [options] - Options de configuration.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation dans une sous-classe</caption>
     * class MonService extends NObject {
     *     init(options) {
     *         super.init(options);
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Initialisation d'une sous-classe avec options</caption>
     * class CacheService extends NObject {
     *     init(options) {
     *         super.init(options);
     *         this.emit('ready', options);
     *     }
     * }
     */
    init(options) {
    }

    /**
     * Détruit l'instance.
     *
     * @method destroy
     * @fires NObject#beforeDestroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Destruction simple</caption>
     * const obj = NObject.create();
     * obj.on('ready', () => {});
     * obj.destroy();
     * console.log(obj.listenerCount()); // 0
     *
     * @example <caption>Exemple 2 : Nettoyage avant destruction</caption>
     * const obj = NObject.create();
     * obj.on('beforeDestroy', ({ target }) => {
     *     console.log('Nettoyage de :', target);
     * });
     * obj.destroy();
     */
    destroy() {
        if (this.#event) {
            this.#event.emit('beforeDestroy', { target: this });
            this.clearEvents();
            this.#event = null;
        }
    }

    // =========================================================================
    // Méthodes statiques
    // =========================================================================

    /**
     * Crée et initialise une nouvelle instance de la classe courante.
     *
     * @static
     * @method create
     * @param {Object} [options] - Options de configuration transmises à `init`.
     * @returns {NObject} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création directe</caption>
     * const obj = NObject.create();
     * console.log(NObject.isNObject(obj)); // true
     *
     * @example <caption>Exemple 2 : Création depuis une sous-classe avec options</caption>
     * class Service extends NObject {}
     * const srv = Service.create({ debug: true });
     * console.log(srv instanceof Service); // true
     */
    static create(options) {
        const instance = new this();
        instance.init(options);
        instance.init = () => { };
        return instance;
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
     * const obj = NObject.create();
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
