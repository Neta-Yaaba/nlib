/**
 * @file NRadioOption.js
 * @module @nlib/js-frontend/dom/components/items/NRadioOption
 * @description Option de liste structurée intégrant un bouton radio (`NRadioBox`).
 * @see NOption
 * @see NRadioBox
 */

import { NTag } from '../../elements/NTag.js';
import { NRadioBox } from '../../elements/NRadioBox.js';
import { NOption } from './NOption.js';

/**
 * @class NRadioOption
 * @extends NOption
 * @classdesc Option de liste combinant l'affichage structuré de `NOption` et un bouton radio `NRadioBox`.
 *
 * @see NOption
 * @see NRadioBox
 *
 * @example <caption>Exemple 1 : Création d'une option radio</caption>
 * const option = NRadioOption.create({
 *     data: { ID: 1, ITEM_TITLE: 'Livraison express', ITEM_TEXT: '24h ouvrées' },
 *     radioName: 'shipping',
 *     radioValue: 'express',
 *     checked: true
 * });
 *
 * @example <caption>Exemple 2 : Écoute de l'événement itemradio</caption>
 * const option = NRadioOption.create({ data: { ITEM_TITLE: 'Option A' }, radioName: 'group' });
 * option.on('itemradio', (ev) => {
 *     console.log(ev.detail.isChecked);
 * });
 */
export class NRadioOption extends NOption {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Conteneur du bouton radio (`div.n-radiooption__control`).
     * @type {NTag|null}
     * @private
     */
    #controlTag = null;

    /**
     * Bouton radio interne (`NRadioBox.n-radiooption__radio`).
     * @type {NRadioBox|null}
     * @private
     */
    #radioTag = null;

    /**
     * Gestionnaire de changement sur le bouton radio.
     * @type {Function|null}
     * @private
     */
    #onRadioChangeHandler = null;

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
     * Crée une nouvelle instance `NRadioOption`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création et sélection</caption>
     * const option = NRadioOption.create().setData({ ITEM_TITLE: 'Paiement par carte' }).setChecked(true);
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const option = NRadioOption.create('li');
     */
    constructor() {
        super();
    }

    /**
     * Initialise le bouton radio `NRadioBox` et les écouteurs de sélection.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomRadioOption extends NRadioOption {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-radiooption');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const option = NRadioOption.create('li');
     */
    init(options = {}) {
        if (this.#controlTag) {
            return;
        }
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        super.init(opts);
        this.addClass('n-radiooption');

        this.#controlTag = NTag.create({
            tagName: 'div',
            classes: ['n-radiooption__control']
        });

        this.#radioTag = NRadioBox.create({
            classes: ['n-radiooption__radio'],
            checked: this.isSelected(),
            disabled: this.isDisabled()
        });

        this.#controlTag.append(this.#radioTag);
        this.append(this.#controlTag);

        this.#onRadioChangeHandler = () => {
            if (!this.isDisabled()) {
                this.onItemRadio(this.isChecked());
            }
        };
        this.#radioTag.on('change', this.#onRadioChangeHandler);

        this.#onClickHandler = (event) => {
            this.clickItemHandler(event);
        };
        this.on('click', this.#onClickHandler);
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne le conteneur du bouton radio (`div.n-radiooption__control`).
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
     * Retourne le bouton radio (`NRadioBox`) associé à l'option.
     *
     * @returns {NRadioBox|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton radio</caption>
     * const radio = option.getRadioTag();
     *
     * @example <caption>Exemple 2 : Lire la valeur du bouton radio</caption>
     * console.log(option.getRadioTag()?.value);
     */
    getRadioTag() {
        return this.#radioTag;
    }

    // =========================================================================
    // Méthodes publiques — État sélectionné & Interactions
    // =========================================================================

    /**
     * Définit l'état sélectionné du bouton radio interne.
     *
     * @param {boolean} [isChecked=true] - `true` pour sélectionner, `false` pour désélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner l'option</caption>
     * option.setChecked(true);
     *
     * @example <caption>Exemple 2 : Désélectionner l'option</caption>
     * option.setChecked(false);
     */
    setChecked(isChecked = true) {
        const flag = Boolean(isChecked);
        this.setSelected(flag);
        this.#radioTag?.setChecked(flag);
        return this;
    }

    /**
     * Indique si l'option est actuellement sélectionnée.
     *
     * @returns {boolean} `true` si le bouton radio est sélectionné.
     *
     * @example <caption>Exemple 1 : Lire l'état sélectionné</caption>
     * if (option.isChecked()) console.log('Sélectionnée');
     *
     * @example <caption>Exemple 2 : Vérifier après setChecked</caption>
     * option.setChecked(true);
     * console.log(option.isChecked()); // true
     */
    isChecked() {
        return Boolean(this.#radioTag?.isChecked());
    }

    /**
     * Gère le clic sur l'option en sélectionnant le bouton radio lorsqu'il n'est pas déjà coché et que le clic ne cible pas directement `<input>`.
     *
     * @param {Event} event - Événement DOM de clic.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Appel lors d'un clic simulé</caption>
     * option.clickItemHandler(new MouseEvent('click'));
     *
     * @example <caption>Exemple 2 : Ignorer un clic direct sur le bouton radio</caption>
     * option.clickItemHandler({ target: option.getRadioTag().element, preventDefault() {}, stopPropagation() {} });
     */
    clickItemHandler(event) {
        if (this.isDisabled() || !this.#radioTag) {
            return;
        }
        const radioEl = this.#radioTag.element;
        if (event?.target && radioEl && (event.target === radioEl || radioEl.contains(event.target))) {
            return;
        }
        if (typeof event?.preventDefault === 'function') {
            event.preventDefault();
        }
        if (typeof event?.stopPropagation === 'function') {
            event.stopPropagation();
        }
        if (!this.#radioTag.isChecked()) {
            this.#radioTag.setChecked(true);
            this.onItemRadio(this.isChecked());
        }
    }

    /**
     * Émet l'événement personnalisé `itemradio` avec l'instance et son état sélectionné.
     *
     * @param {boolean} isChecked - État sélectionné courant.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher l'événement manuellement</caption>
     * option.onItemRadio(true);
     *
     * @example <caption>Exemple 2 : Écouter itemradio puis notifier</caption>
     * option.on('itemradio', (e) => console.log(e.detail.isChecked));
     * option.onItemRadio(true);
     */
    onItemRadio(isChecked) {
        this.emit('itemradio', { item: this, isChecked: Boolean(isChecked) });
        return this;
    }

    /**
     * Active ou désactive l'option ainsi que son bouton radio interne.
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
        this.#radioTag?.setDisabled(this.isDisabled());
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
        if (this.#radioTag && this.#onRadioChangeHandler) {
            this.#radioTag.off('change', this.#onRadioChangeHandler);
        }
        this.#onRadioChangeHandler = null;
        this.#controlTag = null;
        this.#radioTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NRadioOption`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NRadioOption} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const option = NRadioOption.create().setData({ ITEM_TITLE: 'Livraison express' });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const option = NRadioOption.create('li');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NRadioOption;
