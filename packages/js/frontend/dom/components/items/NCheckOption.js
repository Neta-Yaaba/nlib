/**
 * @file NCheckOption.js
 * @module @nlib/js-frontend/dom/components/items/NCheckOption
 * @description Option de liste structurée intégrant une case à cocher (`NCheckBox`).
 * @see NOption
 * @see NCheckBox
 */

import { NTag } from '../../elements/NTag.js';
import { NCheckBox } from '../../elements/NCheckBox.js';
import { NOption } from './NOption.js';

/**
 * @class NCheckOption
 * @extends NOption
 * @classdesc Option de liste combinant l'affichage structuré de `NOption` et une case à cocher `NCheckBox`.
 *
 * @see NOption
 * @see NCheckBox
 *
 * @example <caption>Exemple 1 : Création d'une option cochable</caption>
 * const option = NCheckOption.create({
 *     data: { ID: 1, ITEM_TITLE: 'Notifications e-mail', ITEM_TEXT: 'Recevoir les alertes' },
 *     checked: true
 * });
 *
 * @example <caption>Exemple 2 : Écoute de l'événement itemcheck</caption>
 * const option = NCheckOption.create({ data: { ITEM_TITLE: 'Option A' } });
 * option.on('itemcheck', (ev) => {
 *     console.log(ev.detail.isChecked);
 * });
 */
export class NCheckOption extends NOption {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Conteneur de la case à cocher (`div.n-checkoption__control`).
     * @type {NTag|null}
     * @private
     */
    #controlTag = null;

    /**
     * Case à cocher interne (`NCheckBox.n-checkoption__checkbox`).
     * @type {NCheckBox|null}
     * @private
     */
    #checkTag = null;

    /**
     * Gestionnaire de changement sur la case à cocher.
     * @type {Function|null}
     * @private
     */
    #onCheckChangeHandler = null;

    /**
     * Gestionnaire de clic sur la ligne d'option.
     * @type {Function|null}
     * @private
     */
    #onClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NCheckOption`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création et sélection</caption>
     * const option = NCheckOption.create().setData({ ITEM_TITLE: 'Activer la sauvegarde' }).setChecked(true);
     *
     * @example <caption>Exemple 2 : Création avec nom de balise</caption>
     * const option = NCheckOption.create('li');
     */
    constructor() {
        super();
    }

    /**
     * Initialise la case à cocher `NCheckBox` et les écouteurs de sélection.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomCheckOption extends NCheckOption {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-checkoption');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const option = NCheckOption.create('li');
     */
    init(options = {}) {
        if (this.#controlTag) {
            return;
        }
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        super.init(opts);
        this.addClass('n-checkoption');

        this.#controlTag = NTag.create({
            tagName: 'div',
            classes: ['n-checkoption__control']
        });

        this.#checkTag = NCheckBox.create({
            classes: ['n-checkoption__checkbox'],
            checked: this.isSelected(),
            disabled: this.isDisabled()
        });

        this.#controlTag.append(this.#checkTag);
        this.append(this.#controlTag);

        this.#onCheckChangeHandler = () => {
            if (!this.isDisabled()) {
                this.onItemCheck(this.isChecked());
            }
        };
        this.#checkTag.on('change', this.#onCheckChangeHandler);

        this.#onClickHandler = (event) => {
            this.clickItemHandler(event);
        };
        this.on('click', this.#onClickHandler);
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne le conteneur de la case à cocher (`div.n-checkoption__control`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur de contrôle</caption>
     * const control = option.getControlTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe au conteneur</caption>
     * option.getControlTag()?.addClass('custom-control');
     */
    getControlTag() {
        return this.#controlTag;
    }

    /**
     * Retourne la case à cocher (`NCheckBox`) associée à l'option.
     *
     * @returns {NCheckBox|null}
     *
     * @example <caption>Exemple 1 : Récupérer la case à cocher</caption>
     * const check = option.getCheckTag();
     *
     * @example <caption>Exemple 2 : Configurer l'état indéterminé</caption>
     * option.getCheckTag()?.setIndeterminate(true);
     */
    getCheckTag() {
        return this.#checkTag;
    }

    // =========================================================================
    // Méthodes publiques — État coché & Interactions
    // =========================================================================

    /**
     * Définit l'état coché de la case interne.
     *
     * @param {boolean} [isChecked=true] - `true` pour cocher, `false` pour décocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Cocher l'option</caption>
     * option.setChecked(true);
     *
     * @example <caption>Exemple 2 : Décocher l'option</caption>
     * option.setChecked(false);
     */
    setChecked(isChecked = true) {
        this.#checkTag?.setChecked(Boolean(isChecked));
        return this;
    }

    /**
     * Indique si l'option est actuellement cochée.
     *
     * @returns {boolean} `true` si la case est cochée.
     *
     * @example <caption>Exemple 1 : Lire l'état coché</caption>
     * if (option.isChecked()) console.log('Sélectionnée');
     *
     * @example <caption>Exemple 2 : Vérifier après setChecked</caption>
     * option.setChecked(true);
     * console.log(option.isChecked()); // true
     */
    isChecked() {
        return Boolean(this.#checkTag?.isChecked());
    }

    /**
     * Inverse l'état coché de l'option.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer l'état</caption>
     * option.toggleChecked();
     *
     * @example <caption>Exemple 2 : Double bascule</caption>
     * option.toggleChecked().toggleChecked();
     */
    toggleChecked() {
        this.#checkTag?.toggleChecked();
        return this;
    }

    /**
     * Gère le clic sur l'option en basculant la case lorsque le clic ne provient pas directement de `<input>`.
     *
     * @param {Event} event - Événement DOM de clic.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Appel lors d'un clic simulé</caption>
     * option.clickItemHandler(new MouseEvent('click'));
     *
     * @example <caption>Exemple 2 : Ignorer un clic direct sur la case</caption>
     * option.clickItemHandler({ target: option.getCheckTag().element, preventDefault() {}, stopPropagation() {} });
     */
    clickItemHandler(event) {
        if (this.isDisabled() || !this.#checkTag) {
            return;
        }
        const checkEl = this.#checkTag.element;
        if (event?.target && checkEl && (event.target === checkEl || checkEl.contains(event.target))) {
            return;
        }
        if (typeof event?.preventDefault === 'function') {
            event.preventDefault();
        }
        if (typeof event?.stopPropagation === 'function') {
            event.stopPropagation();
        }
        this.#checkTag.toggleChecked();
        this.onItemCheck(this.isChecked());
    }

    /**
     * Émet l'événement personnalisé `itemcheck` avec l'instance et son état coché.
     *
     * @param {boolean} isChecked - État coché courant.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher l'événement manuellement</caption>
     * option.onItemCheck(true);
     *
     * @example <caption>Exemple 2 : Écouter itemcheck puis notifier</caption>
     * option.on('itemcheck', (e) => console.log(e.detail.isChecked));
     * option.onItemCheck(false);
     */
    onItemCheck(isChecked) {
        this.emit('itemcheck', { item: this, isChecked: Boolean(isChecked) });
        return this;
    }

    /**
     * Active ou désactive l'option ainsi que sa case à cocher interne.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver l'option</caption>
     * option.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver l'option</caption>
     * option.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#checkTag?.setDisabled(this.isDisabled());
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs et références internes puis détruit l'option.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'option</caption>
     * option.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * option.destroy();
     */
    destroy() {
        if (this.#onClickHandler) {
            this.off('click', this.#onClickHandler);
            this.#onClickHandler = null;
        }
        if (this.#checkTag && this.#onCheckChangeHandler) {
            this.#checkTag.off('change', this.#onCheckChangeHandler);
        }
        this.#onCheckChangeHandler = null;
        this.#controlTag = null;
        this.#checkTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NCheckOption`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NCheckOption} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const option = NCheckOption.create().setData({ ITEM_TITLE: 'Notifications' });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const option = NCheckOption.create('li');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NCheckOption;
