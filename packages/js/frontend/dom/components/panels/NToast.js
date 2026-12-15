/**
 * @file NToast.js
 * @module @nlib/js-frontend/dom/components/panels/NToast
 * @description Composant de notification toast temporaire de NLib.
 * @see NTag
 */

import { NTag } from '../../elements/NTag.js';

/**
 * @class NToast
 * @extends NTag
 * @description Panneau de notification toast superposé (`div.n-toast`).
 *
 * @example <caption>Exemple 1 : Afficher une notification via la méthode statique</caption>
 * NToast.show('Enregistrement effectué', { type: 'success' });
 *
 * @example <caption>Exemple 2 : Afficher une alerte persistante puis la masquer</caption>
 * NToast.show('Mode hors-ligne actif', { type: 'warning', duration: 0 });
 * NToast.hide();
 */
export class NToast extends NTag {

    // =========================================================================
    // Propriétés statiques
    // =========================================================================

    /**
     * Instance partagée utilisée par `NToast.show()` et `NToast.hide()`.
     * @type {NToast|null}
     */
    static #instance = null;

    /**
     * Variantes visuelles autorisées pour `NToast`.
     * @type {Set<string>}
     */
    static #VALID_TYPES = new Set(['info', 'success', 'warning', 'error']);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Identifiant du minuteur de masquage automatique.
     * @type {ReturnType<typeof setTimeout>|null}
     */
    #timer = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée un composant `NToast`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Créer un toast personnalisé</caption>
     * const toast = NToast.create({ theme: 'dark' });
     * toast.showMessage('Bienvenue');
     *
     * @example <caption>Exemple 2 : Créer un toast avec classes personnalisées</caption>
     * const toast = NToast.create({ classes: ['custom-toast'] });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le toast, le masque par défaut et le monte dans `document.body`.
     *
     * @method init
     * @protected
     * @param {object} [options={}] - Options de configuration.
     * @param {string} [options.id] - Identifiant DOM optionnel.
     * @param {string|string[]} [options.classes] - Classes CSS additionnelles.
     * @param {Object<string, any>} [options.attrs] - Attributs HTML additionnels.
     * @param {Object<string, string>} [options.style] - Styles CSS inline.
     * @param {string} [options.theme] - Thème appliqué au composant.
     * @param {string} [options.styleName] - Style visuel appliqué au composant.
     * @param {object} [options.state] - État initial transmis à `NTag` / `NObject`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class AppToast extends NToast {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('app-toast');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const toast = NToast.create({ theme: 'dark' });
     */
    init(options = {}) {
        const opts = options && typeof options === 'object' ? options : {};

        super.init({
            tagName: 'div',
            id: opts.id,
            className: 'n-toast',
            classes: opts.classes,
            attrs: {
                role: 'status',
                'aria-live': 'polite',
                ...opts.attrs
            },
            style: opts.style,
            theme: opts.theme,
            styleName: opts.styleName,
            state: opts.state
        });

        this.hide();

        if (typeof document !== 'undefined' && document.body && this.element) {
            document.body.appendChild(this.element);
        }
    }

    // =========================================================================
    // Méthodes statiques
    // =========================================================================

    /**
     * Crée et initialise une nouvelle instance de `NToast`.
     *
     * @static
     * @method create
     * @param {object} [options={}] - Options de configuration.
     * @returns {NToast} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const toast = NToast.create();
     *
     * @example <caption>Exemple 2 : Création avec thème</caption>
     * const toast = NToast.create({ theme: 'dark' });
     */
    static create(options = {}) {
        return super.create(options);
    }

    /**
     * Affiche un message toast via l'instance statique partagée (la crée si nécessaire).
     *
     * @param {string} message - Texte du message à afficher.
     * @param {object} [options={}] - Options d'affichage.
     * @param {string} [options.type='info'] - Variante (`info`, `success`, `warning`, `error`).
     * @param {number} [options.duration=3000] - Durée en millisecondes (`0` pour persistant).
     * @param {string} [options.position='bottom'] - Position verticale (`bottom`, `top`).
     * @returns {NToast} L'instance partagée `NToast`.
     *
     * @example <caption>Exemple 1 : Afficher un toast de succès</caption>
     * NToast.show('Profil mis à jour', { type: 'success' });
     *
     * @example <caption>Exemple 2 : Afficher une erreur en haut de l'écran</caption>
     * NToast.show('Erreur réseau', { type: 'error', position: 'top', duration: 5000 });
     */
    static show(message, options = {}) {
        if (!NToast.#instance) {
            NToast.#instance = NToast.create(options);
        }
        return NToast.#instance.showMessage(message, options);
    }

    /**
     * Masque le toast de l'instance statique partagée s'il existe.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Masquer le toast actif</caption>
     * NToast.hide();
     *
     * @example <caption>Exemple 2 : Masquer après une action utilisateur</caption>
     * button.on('click', () => NToast.hide());
     */
    static hide() {
        NToast.#instance?.hideMessage();
    }

    // =========================================================================
    // Méthodes d'instance
    // =========================================================================

    /**
     * Met à jour le texte, la variante et la position du toast, puis l'affiche.
     *
     * @param {string} message - Texte à afficher.
     * @param {object} [options={}] - Options d'affichage.
     * @param {string} [options.type='info'] - Variante (`info`, `success`, `warning`, `error`).
     * @param {number} [options.duration=3000] - Durée en millisecondes (`0` pour persistant).
     * @param {string} [options.position='bottom'] - Position verticale (`bottom`, `top`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher une notification d'information</caption>
     * toast.showMessage('Synchronisation démarrée');
     *
     * @example <caption>Exemple 2 : Afficher une erreur persistante</caption>
     * toast.showMessage('Session expirée', { type: 'error', duration: 0 });
     */
    showMessage(message, options = {}) {
        const opts = options && typeof options === 'object' ? options : {};
        const type = NToast.#VALID_TYPES.has(opts.type) ? opts.type : 'info';
        const duration = opts.duration !== undefined ? Number(opts.duration) : 3000;
        const position = opts.position === 'top' ? 'top' : 'bottom';

        if (this.#timer !== null) {
            clearTimeout(this.#timer);
            this.#timer = null;
        }

        this.setAttr('role', type === 'error' ? 'alert' : 'status')
            .setAttr('aria-live', type === 'error' ? 'assertive' : 'polite')
            .removeClass(
                'n-toast--info',
                'n-toast--success',
                'n-toast--warning',
                'n-toast--error',
                'n-toast--top',
                'n-toast--bottom'
            )
            .addClass(`n-toast--${type}`, `n-toast--${position}`)
            .setText(message ? String(message) : '')
            .show();

        if (Number.isFinite(duration) && duration > 0) {
            this.#timer = setTimeout(() => {
                this.hideMessage();
            }, duration);
        }

        return this;
    }

    /**
     * Annule la minuterie active et masque le toast.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer manuellement le toast</caption>
     * toast.hideMessage();
     *
     * @example <caption>Exemple 2 : Enchaîner le masquage avec un autre appel</caption>
     * toast.hideMessage().removeClass('custom-highlight');
     */
    hideMessage() {
        if (this.#timer !== null) {
            clearTimeout(this.#timer);
            this.#timer = null;
        }
        this.hide();
        return this;
    }

    /**
     * Annule la minuterie, détache l'instance statique si elle correspond et détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire un toast dédié</caption>
     * toast.destroy();
     *
     * @example <caption>Exemple 2 : Nettoyer lors du démontage d'un module</caption>
     * toast.destroy();
     */
    destroy() {
        if (this.#timer !== null) {
            clearTimeout(this.#timer);
            this.#timer = null;
        }
        if (NToast.#instance === this) {
            NToast.#instance = null;
        }
        super.destroy();
    }
}

export default NToast;
