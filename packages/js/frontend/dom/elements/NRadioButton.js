/**
 * @file NRadioButton.js
 * @module @nlib/js-frontend/dom/elements/NRadioButton
 * @description Composant bouton radio de NLib combinant `NButton` et une instance `NRadioBox`.
 * @see NButton
 * @see NRadioBox
 */

import { NButton } from './NButton.js';
import { NRadioBox } from './NRadioBox.js';

/**
 * @class NRadioButton
 * @extends NButton
 * @classdesc Bouton interactif intégrant un bouton radio `NRadioBox` positionnable (`left`, `right`, `top`, `bottom`).
 *
 * @see NButton
 * @see NRadioBox
 *
 * @example <caption>Exemple 1 : Groupe de boutons radio</caption>
 * const freeBtn = NRadioButton.create({ name: 'plan', value: 'free', text: 'Gratuit', checked: true });
 * const proBtn = NRadioButton.create({ name: 'plan', value: 'pro', text: 'Pro' });
 *
 * @example <caption>Exemple 2 : Bouton radio positionné à droite avec icône</caption>
 * const cardBtn = NRadioButton.create({
 *     name: 'payment',
 *     value: 'card',
 *     text: 'Carte bancaire',
 *     icon: '/icons/card.svg',
 *     radioPosition: 'right'
 * });
 */
export class NRadioButton extends NButton {

    // =========================================================================
    // Constantes statiques privées
    // =========================================================================

    /**
     * Ensemble des positions valides pour le bouton radio.
     * @type {Set<string>}
     * @private
     */
    static #VALID_POSITIONS = new Set(['left', 'right', 'top', 'bottom']);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Instance `NRadioBox` interne du bouton.
     * @type {NRadioBox|null}
     * @private
     */
    #radio = null;

    /**
     * Position du bouton radio (`left`, `right`, `top`, `bottom`).
     * @type {'left'|'right'|'top'|'bottom'}
     * @private
     */
    #radioPosition = 'left';

    /**
     * Gestionnaire de clic sur le bouton.
     * @type {Function|null}
     * @private
     */
    #onClickHandler = null;

    /**
     * Gestionnaire de changement sur `#radio`.
     * @type {Function|null}
     * @private
     */
    #onRadioChangeHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NRadioButton`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création rapide par texte</caption>
     * const btn = NRadioButton.create('Standard');
     *
     * @example <caption>Exemple 2 : Bouton sélectionné avec radio au-dessus</caption>
     * const btn = NRadioButton.create({
     *     name: 'tier',
     *     value: 'vip',
     *     text: 'VIP',
     *     checked: true,
     *     radioPosition: 'top'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le bouton radio composite et sa case interne `NRadioBox`.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou texte du bouton.
     * @param {string} [options.name] - Nom du groupe transmis à `NRadioBox`.
     * @param {string|number} [options.value] - Valeur transmise à `NRadioBox`.
     * @param {boolean} [options.checked=false] - État sélectionné initial.
     * @param {'left'|'right'|'top'|'bottom'} [options.radioPosition='left'] - Position du bouton radio.
     * @param {Object} [options.radioAttrs] - Attributs HTML supplémentaires pour `NRadioBox`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class TierRadioButton extends NRadioButton {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('tier-radio');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const btn = NRadioButton.create({ name: 'plan', value: 'pro', text: 'Pro' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { text: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            name,
            value,
            checked = false,
            radioPosition = 'left',
            radioAttrs,
            ...buttonOpts
        } = opts;

        super.init(buttonOpts);

        this.addClass('n-radiobutton');

        this.#radio = NRadioBox.create({
            name,
            value,
            checked: Boolean(checked),
            disabled: this.isDisabled() || this.isLoading(),
            attrs: radioAttrs
        });
        this.#radio.addClass('n-radiobutton__radio');

        this.setRadioPosition(radioPosition);
        this.#syncCheckState();

        this.#onRadioChangeHandler = () => {
            this.#syncGroupState();
            this.emit('change', { checked: this.isChecked(), radio: this.#radio });
        };
        this.#radio.on('change', this.#onRadioChangeHandler);

        this.#onClickHandler = (ev) => {
            if (this.isDisabled() || this.isLoading()) {
                return;
            }
            if (this.#radio && ev?.target === this.#radio.element) {
                return;
            }
            if (!this.isChecked()) {
                this.setChecked(true);
                this.emit('change', { checked: true, radio: this.#radio });
            }
        };
        this.on('click', this.#onClickHandler);
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne l'instance interne `NRadioBox`.
     * @returns {NRadioBox|null}
     *
     * @example <caption>Exemple 1 : Accéder au radio interne</caption>
     * const rb = radioBtn.radio;
     *
     * @example <caption>Exemple 2 : Vérifier le type</caption>
     * console.log(radioBtn.radio instanceof NRadioBox); // true
     */
    get radio() {
        return this.#radio;
    }

    /**
     * Retourne la position courante du bouton radio.
     * @returns {'left'|'right'|'top'|'bottom'}
     *
     * @example <caption>Exemple 1 : Lire la position</caption>
     * console.log(radioBtn.radioPosition); // 'left'
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * radioBtn.setRadioPosition('right');
     * console.log(radioBtn.radioPosition); // 'right'
     */
    get radioPosition() {
        return this.#radioPosition;
    }

    /**
     * Définit la position du bouton radio.
     * @param {'left'|'right'|'top'|'bottom'} position - Position souhaitée.
     *
     * @example <caption>Exemple 1 : Placer le radio à droite</caption>
     * radioBtn.radioPosition = 'right';
     *
     * @example <caption>Exemple 2 : Placer le radio en bas</caption>
     * radioBtn.radioPosition = 'bottom';
     */
    set radioPosition(position) {
        this.setRadioPosition(position);
    }

    /**
     * Retourne l'état sélectionné du bouton.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état</caption>
     * console.log(radioBtn.checked);
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(NRadioButton.create('Test').checked); // false
     */
    get checked() {
        return this.isChecked();
    }

    /**
     * Définit l'état sélectionné du bouton.
     * @param {boolean} val - `true` pour sélectionner.
     *
     * @example <caption>Exemple 1 : Sélectionner via propriété</caption>
     * radioBtn.checked = true;
     *
     * @example <caption>Exemple 2 : Désélectionner via propriété</caption>
     * radioBtn.checked = false;
     */
    set checked(val) {
        this.setChecked(Boolean(val));
    }

    /**
     * Retourne le nom du groupe du radio interne (`name`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le nom</caption>
     * console.log(radioBtn.name);
     *
     * @example <caption>Exemple 2 : Sans nom défini</caption>
     * console.log(NRadioButton.create('Test').name); // ''
     */
    get name() {
        return this.#radio ? this.#radio.name : '';
    }

    /**
     * Définit le nom du groupe du radio interne (`name`).
     * @param {string|null} val - Nom du groupe.
     *
     * @example <caption>Exemple 1 : Définir le nom</caption>
     * radioBtn.name = 'plan';
     *
     * @example <caption>Exemple 2 : Supprimer le nom</caption>
     * radioBtn.name = null;
     */
    set name(val) {
        this.setName(val);
    }

    /**
     * Retourne la valeur associée au radio interne (`value`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(radioBtn.value);
     *
     * @example <caption>Exemple 2 : Après affectation</caption>
     * radioBtn.setValue('pro');
     * console.log(radioBtn.value); // 'pro'
     */
    get value() {
        return this.getValue();
    }

    /**
     * Définit la valeur associée au radio interne (`value`).
     * @param {*} val - Valeur à assigner.
     *
     * @example <caption>Exemple 1 : Définir la valeur</caption>
     * radioBtn.value = 'pro';
     *
     * @example <caption>Exemple 2 : Vider la valeur</caption>
     * radioBtn.value = '';
     */
    set value(val) {
        this.setValue(val);
    }

    // =========================================================================
    // Méthodes publiques — Radio et positionnement
    // =========================================================================

    /**
     * Modifie la position du bouton radio (`left`, `right`, `top`, `bottom`).
     *
     * @param {'left'|'right'|'top'|'bottom'} position - Position du bouton radio.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Placer le radio à droite du texte</caption>
     * radioBtn.setRadioPosition('right');
     *
     * @example <caption>Exemple 2 : Placer le radio au-dessus du texte</caption>
     * radioBtn.setRadioPosition('top');
     */
    setRadioPosition(position) {
        if (typeof position !== 'string') {
            return this;
        }
        const next = position.trim().toLowerCase();
        if (!NRadioButton.#VALID_POSITIONS.has(next)) {
            return this;
        }
        if (this.#radioPosition) {
            this.removeClass(`n-radiobutton--radio-${this.#radioPosition}`);
        }
        this.#radioPosition = next;
        this.addClass(`n-radiobutton--radio-${next}`);
        return this.#syncRadioPosition();
    }

    /**
     * Retourne la position configurée du bouton radio.
     *
     * @returns {'left'|'right'|'top'|'bottom'}
     *
     * @example <caption>Exemple 1 : Lire la position</caption>
     * console.log(radioBtn.getRadioPosition()); // 'left'
     *
     * @example <caption>Exemple 2 : Après changement</caption>
     * radioBtn.setRadioPosition('bottom');
     * console.log(radioBtn.getRadioPosition()); // 'bottom'
     */
    getRadioPosition() {
        return this.#radioPosition;
    }

    /**
     * Définit l'état sélectionné du radio interne et synchronise le groupe.
     *
     * @param {boolean} [checked=true] - `true` pour sélectionner, `false` pour désélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner le bouton</caption>
     * radioBtn.setChecked(true);
     *
     * @example <caption>Exemple 2 : Désélectionner le bouton</caption>
     * radioBtn.setChecked(false);
     */
    setChecked(checked = true) {
        if (!this.#radio) {
            return this;
        }
        this.#radio.setChecked(Boolean(checked));
        this.#syncGroupState();
        return this;
    }

    /**
     * Indique si le bouton radio est sélectionné.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * if (radioBtn.isChecked()) console.log('Sélectionné');
     *
     * @example <caption>Exemple 2 : Après setChecked</caption>
     * radioBtn.setChecked(true);
     * console.log(radioBtn.isChecked()); // true
     */
    isChecked() {
        return Boolean(this.#radio && this.#radio.isChecked());
    }

    /**
     * Définit ou retire l'attribut `name` du radio interne.
     *
     * @param {string|null} name - Nom du groupe.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le nom</caption>
     * radioBtn.setName('currency');
     *
     * @example <caption>Exemple 2 : Retirer le nom</caption>
     * radioBtn.setName(null);
     */
    setName(name) {
        if (this.#radio) {
            this.#radio.setName(name);
        }
        return this;
    }

    /**
     * Définit la valeur du radio interne.
     *
     * @param {*} value - Valeur à assigner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir la valeur</caption>
     * radioBtn.setValue('EUR');
     *
     * @example <caption>Exemple 2 : Chaîner avec setChecked</caption>
     * radioBtn.setValue('USD').setChecked(true);
     */
    setValue(value) {
        if (this.#radio) {
            this.#radio.setValue(value);
        }
        return this;
    }

    /**
     * Retourne la valeur du radio interne.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(radioBtn.getValue());
     *
     * @example <caption>Exemple 2 : Après setValue</caption>
     * radioBtn.setValue('XOF');
     * console.log(radioBtn.getValue()); // 'XOF'
     */
    getValue() {
        return (this.#radio) ? this.#radio.getValue() : '';
    }

    // =========================================================================
    // Méthodes publiques — Surcharges NButton
    // =========================================================================

    /**
     * Définit le texte du bouton et maintient la position du radio.
     *
     * @param {string|number|null} text - Texte à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Modifier le libellé</caption>
     * radioBtn.setText('Mensuel');
     *
     * @example <caption>Exemple 2 : Supprimer le libellé</caption>
     * radioBtn.setText('');
     */
    setText(text) {
        super.setText(text);
        return #radio in this ? this.#syncRadioPosition() : this;
    }

    /**
     * Associe une clé de traduction au texte du bouton et maintient la position du radio.
     *
     * @param {string|string[]|null} textId - Clé de traduction `NLang` ou `null`.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire le libellé</caption>
     * radioBtn.setTextId('plans.pro');
     *
     * @example <caption>Exemple 2 : Dissocier la traduction</caption>
     * radioBtn.setTextId(null);
     */
    setTextId(textId, params = null) {
        super.setTextId(textId, params);
        return #radio in this ? this.#syncRadioPosition() : this;
    }

    /**
     * Définit l'icône du bouton et maintient la position du radio.
     *
     * @param {string|{ type?: 'image'|'emoji', value: string, alt?: string, attrs?: Object }|null} icon - Configuration ou URL de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter une icône</caption>
     * radioBtn.setIcon('/icons/card.svg');
     *
     * @example <caption>Exemple 2 : Supprimer l'icône</caption>
     * radioBtn.setIcon(null);
     */
    setIcon(icon) {
        super.setIcon(icon);
        return #radio in this ? this.#syncRadioPosition() : this;
    }

    /**
     * Modifie la position de l'icône et maintient la position du radio.
     *
     * @param {'left'|'right'|'top'|'bottom'} position - Position de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Placer l'icône à droite</caption>
     * radioBtn.setIconPosition('right');
     *
     * @example <caption>Exemple 2 : Placer l'icône en haut</caption>
     * radioBtn.setIconPosition('top');
     */
    setIconPosition(position) {
        super.setIconPosition(position);
        return #radio in this ? this.#syncRadioPosition() : this;
    }

    /**
     * Active ou désactive le bouton ainsi que son radio interne.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver</caption>
     * radioBtn.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver</caption>
     * radioBtn.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        if (#radio in this && this.#radio) {
            this.#radio.setDisabled(this.isDisabled() || this.isLoading());
        }
        return this;
    }

    /**
     * Active ou désactive l'état de chargement et synchronise le radio interne.
     *
     * @param {boolean} [loading=true] - `true` pour activer le chargement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en chargement</caption>
     * radioBtn.setLoading(true);
     *
     * @example <caption>Exemple 2 : Terminer le chargement</caption>
     * radioBtn.setLoading(false);
     */
    setLoading(loading = true) {
        super.setLoading(loading);
        if (!(#radio in this)) return this;
        if (this.#radio) {
            this.#radio.setDisabled(this.isDisabled() || this.isLoading());
        }
        return this.#syncRadioPosition();
    }

    /**
     * Applique la langue courante et maintient la position du radio.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réappliquer les traductions</caption>
     * radioBtn.applyLanguage();
     *
     * @example <caption>Exemple 2 : Chaîner après changement de langue</caption>
     * radioBtn.applyLanguage().setDisabled(false);
     */
    applyLanguage() {
        super.applyLanguage();
        return #radio in this ? this.#syncRadioPosition() : this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs internes et détruit le bouton ainsi que sa `NRadioBox`.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le bouton</caption>
     * radioBtn.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * radioBtn.destroy();
     */
    destroy() {
        if (this.#onClickHandler) {
            this.off('click', this.#onClickHandler);
            this.#onClickHandler = null;
        }
        if (this.#radio && this.#onRadioChangeHandler) {
            this.#radio.off('change', this.#onRadioChangeHandler);
        }
        this.#onRadioChangeHandler = null;
        this.#radio = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Place `#radio` au début ou à la fin du bouton selon `#radioPosition`.
     * @returns {this}
     * @private
     *
     * @example <caption>Exemple 1 : Replacer le radio après mise à jour du texte</caption>
     * this.#syncRadioPosition();
     *
     * @example <caption>Exemple 2 : Replacer après changement de position</caption>
     * this.#radioPosition = 'right';
     * this.#syncRadioPosition();
     */
    #syncRadioPosition() {
        if (!this.#radio) {
            return this;
        }
        if (this.#radioPosition === 'left' || this.#radioPosition === 'top') {
            this.prepend(this.#radio);
        } else {
            this.append(this.#radio);
        }
        return this;
    }

    /**
     * Synchronise l'état visuel de ce bouton et des autres `NRadioButton` du même groupe `name`.
     * @private
     *
     * @example <caption>Exemple 1 : Synchroniser le groupe après sélection</caption>
     * this.#syncGroupState();
     *
     * @example <caption>Exemple 2 : Synchroniser après événement change</caption>
     * this.#radio.on('change', () => this.#syncGroupState());
     */
    #syncGroupState() {
        this.#syncCheckState();
        const groupName = this.name;
        if (!groupName || typeof document === 'undefined') {
            return;
        }
        const peers = document.querySelectorAll('.n-radiobutton');
        for (const el of peers) {
            const peer = el._ntag;
            if (peer && peer !== this && peer instanceof NRadioButton && peer.name === groupName) {
                peer.#syncCheckState();
            }
        }
    }

    /**
     * Synchronise la classe `n-radiobutton--checked` et l'attribut `aria-pressed`.
     * @private
     *
     * @example <caption>Exemple 1 : Synchroniser après sélection</caption>
     * this.#syncCheckState();
     *
     * @example <caption>Exemple 2 : Synchroniser après désélection</caption>
     * this.#radio.setChecked(false);
     * this.#syncCheckState();
     */
    #syncCheckState() {
        const checked = this.isChecked();
        this.toggleClass('n-radiobutton--checked', checked);
        this.setAttr('aria-pressed', String(checked));
    }

    /**
     * Crée et initialise une nouvelle instance de `NRadioButton`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou texte du bouton.
     * @returns {NRadioButton} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par texte</caption>
     * const btn = NRadioButton.create('Standard');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const btn = NRadioButton.create({ name: 'plan', value: 'pro', text: 'Pro' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NRadioButton;
