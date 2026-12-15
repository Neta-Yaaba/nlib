/**
 * @file NCheckButton.js
 * @module @nlib/js-frontend/dom/elements/NCheckButton
 * @description Composant bouton à case à cocher de NLib combinant `NButton` et une instance `NCheckBox`.
 * @see NButton
 * @see NCheckBox
 */

import { NButton } from './NButton.js';
import { NCheckBox } from './NCheckBox.js';

/**
 * @class NCheckButton
 * @extends NButton
 * @classdesc Bouton interactif intégrant une case à cocher `NCheckBox` positionnable (`left`, `right`, `top`, `bottom`).
 *
 * @see NButton
 * @see NCheckBox
 *
 * @example <caption>Exemple 1 : Bouton à cocher simple</caption>
 * const checkBtn = NCheckButton.create({
 *     text: 'Accepter les conditions',
 *     name: 'terms',
 *     checked: false
 * }).mount('#form');
 *
 * @example <caption>Exemple 2 : Case positionnée à droite avec icône</caption>
 * const filterBtn = NCheckButton.create({
 *     text: 'Favoris',
 *     icon: '/icons/star.svg',
 *     checkboxPosition: 'right',
 *     checked: true
 * });
 */
export class NCheckButton extends NButton {

    // =========================================================================
    // Constantes statiques privées
    // =========================================================================

    /**
     * Ensemble des positions valides pour la case à cocher.
     * @type {Set<string>}
     * @private
     */
    static #VALID_POSITIONS = new Set(['left', 'right', 'top', 'bottom']);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Instance `NCheckBox` interne du bouton.
     * @type {NCheckBox|null}
     * @private
     */
    #checkbox = null;

    /**
     * Position de la case à cocher (`left`, `right`, `top`, `bottom`).
     * @type {'left'|'right'|'top'|'bottom'}
     * @private
     */
    #checkboxPosition = 'left';

    /**
     * Gestionnaire de clic sur le bouton.
     * @type {Function|null}
     * @private
     */
    #onClickHandler = null;

    /**
     * Gestionnaire de changement sur `#checkbox`.
     * @type {Function|null}
     * @private
     */
    #onCheckboxChangeHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NCheckButton`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création rapide par texte</caption>
     * const btn = NCheckButton.create('Activer');
     *
     * @example <caption>Exemple 2 : Bouton coché avec case au-dessus</caption>
     * const btn = NCheckButton.create({
     *     text: 'Option A',
     *     checked: true,
     *     checkboxPosition: 'top'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le bouton à cocher et sa case interne `NCheckBox`.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou texte du bouton.
     * @param {string} [options.name] - Nom du champ transmis à `NCheckBox`.
     * @param {string|number} [options.value] - Valeur transmise à `NCheckBox`.
     * @param {boolean} [options.checked=false] - État coché initial.
     * @param {boolean} [options.indeterminate=false] - État indéterminé initial.
     * @param {'left'|'right'|'top'|'bottom'} [options.checkboxPosition='left'] - Position de la case à cocher.
     * @param {Object} [options.checkboxAttrs] - Attributs HTML supplémentaires pour `NCheckBox`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomCheckButton extends NCheckButton {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-checkbutton');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const btn = NCheckButton.create({ text: 'Accepter', checked: true });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { text: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            name,
            value,
            checked = false,
            indeterminate = false,
            checkboxPosition = 'left',
            checkboxAttrs,
            ...buttonOpts
        } = opts;

        super.init(buttonOpts);

        this.addClass('n-checkbutton');

        this.#checkbox = NCheckBox.create({
            name,
            value,
            checked: Boolean(checked),
            indeterminate: Boolean(indeterminate),
            disabled: this.isDisabled() || this.isLoading(),
            attrs: checkboxAttrs
        });
        this.#checkbox.addClass('n-checkbutton__checkbox');

        this.setCheckboxPosition(checkboxPosition);
        this.#syncCheckState();

        this.#onCheckboxChangeHandler = () => {
            this.#syncCheckState();
            this.emit('change', { checked: this.isChecked(), checkbox: this.#checkbox });
        };
        this.#checkbox.on('change', this.#onCheckboxChangeHandler);

        this.#onClickHandler = (ev) => {
            if (this.isDisabled() || this.isLoading()) {
                return;
            }
            if (this.#checkbox && ev?.target === this.#checkbox.element) {
                return;
            }
            this.toggleChecked();
            this.emit('change', { checked: this.isChecked(), checkbox: this.#checkbox });
        };
        this.on('click', this.#onClickHandler);
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne l'instance interne `NCheckBox`.
     * @returns {NCheckBox|null}
     *
     * @example <caption>Exemple 1 : Accéder à la case interne</caption>
     * const cb = checkBtn.checkbox;
     *
     * @example <caption>Exemple 2 : Vérifier le type de la case</caption>
     * console.log(checkBtn.checkbox instanceof NCheckBox); // true
     */
    get checkbox() {
        return this.#checkbox;
    }

    /**
     * Retourne la position courante de la case à cocher.
     * @returns {'left'|'right'|'top'|'bottom'}
     *
     * @example <caption>Exemple 1 : Lire la position</caption>
     * console.log(checkBtn.checkboxPosition); // 'left'
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * checkBtn.setCheckboxPosition('right');
     * console.log(checkBtn.checkboxPosition); // 'right'
     */
    get checkboxPosition() {
        return this.#checkboxPosition;
    }

    /**
     * Définit la position de la case à cocher.
     * @param {'left'|'right'|'top'|'bottom'} position - Position souhaitée.
     *
     * @example <caption>Exemple 1 : Placer la case à droite</caption>
     * checkBtn.checkboxPosition = 'right';
     *
     * @example <caption>Exemple 2 : Placer la case en bas</caption>
     * checkBtn.checkboxPosition = 'bottom';
     */
    set checkboxPosition(position) {
        this.setCheckboxPosition(position);
    }

    /**
     * Retourne l'état coché du bouton.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état coché</caption>
     * console.log(checkBtn.checked);
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(NCheckButton.create('Test').checked); // false
     */
    get checked() {
        return this.isChecked();
    }

    /**
     * Définit l'état coché du bouton.
     * @param {boolean} val - `true` pour cocher.
     *
     * @example <caption>Exemple 1 : Cocher via propriété</caption>
     * checkBtn.checked = true;
     *
     * @example <caption>Exemple 2 : Décocher via propriété</caption>
     * checkBtn.checked = false;
     */
    set checked(val) {
        this.setChecked(Boolean(val));
    }

    /**
     * Retourne l'état indéterminé de la case interne.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état indéterminé</caption>
     * console.log(checkBtn.indeterminate);
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(NCheckButton.create('Test').indeterminate); // false
     */
    get indeterminate() {
        return this.isIndeterminate();
    }

    /**
     * Définit l'état indéterminé de la case interne.
     * @param {boolean} val - `true` pour activer l'état indéterminé.
     *
     * @example <caption>Exemple 1 : Activer l'état indéterminé</caption>
     * checkBtn.indeterminate = true;
     *
     * @example <caption>Exemple 2 : Désactiver l'état indéterminé</caption>
     * checkBtn.indeterminate = false;
     */
    set indeterminate(val) {
        this.setIndeterminate(Boolean(val));
    }

    /**
     * Retourne le nom du champ de la case interne (`name`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le nom</caption>
     * console.log(checkBtn.name);
     *
     * @example <caption>Exemple 2 : Sans nom défini</caption>
     * console.log(NCheckButton.create('Test').name); // ''
     */
    get name() {
        return this.#checkbox ? this.#checkbox.name : '';
    }

    /**
     * Définit le nom du champ de la case interne (`name`).
     * @param {string|null} val - Nom du champ.
     *
     * @example <caption>Exemple 1 : Définir le nom</caption>
     * checkBtn.name = 'notifications';
     *
     * @example <caption>Exemple 2 : Supprimer le nom</caption>
     * checkBtn.name = null;
     */
    set name(val) {
        this.setName(val);
    }

    /**
     * Retourne la valeur associée à la case interne (`value`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(checkBtn.value);
     *
     * @example <caption>Exemple 2 : Après affectation</caption>
     * checkBtn.setValue('enabled');
     * console.log(checkBtn.value); // 'enabled'
     */
    get value() {
        return this.getValue();
    }

    /**
     * Définit la valeur associée à la case interne (`value`).
     * @param {*} val - Valeur à assigner.
     *
     * @example <caption>Exemple 1 : Définir la valeur</caption>
     * checkBtn.value = 'yes';
     *
     * @example <caption>Exemple 2 : Vider la valeur</caption>
     * checkBtn.value = '';
     */
    set value(val) {
        this.setValue(val);
    }

    // =========================================================================
    // Méthodes publiques — Case à cocher et positionnement
    // =========================================================================

    /**
     * Modifie la position de la case à cocher (`left`, `right`, `top`, `bottom`).
     *
     * @param {'left'|'right'|'top'|'bottom'} position - Position de la case à cocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Placer la case à droite du texte</caption>
     * checkBtn.setCheckboxPosition('right');
     *
     * @example <caption>Exemple 2 : Placer la case au-dessus du texte</caption>
     * checkBtn.setCheckboxPosition('top');
     */
    setCheckboxPosition(position) {
        if (typeof position !== 'string') {
            return this;
        }
        const next = position.trim().toLowerCase();
        if (!NCheckButton.#VALID_POSITIONS.has(next)) {
            return this;
        }
        if (this.#checkboxPosition) {
            this.removeClass(`n-checkbutton--checkbox-${this.#checkboxPosition}`);
        }
        this.#checkboxPosition = next;
        this.addClass(`n-checkbutton--checkbox-${next}`);
        return this.#syncCheckboxPosition();
    }

    /**
     * Retourne la position configurée de la case à cocher.
     *
     * @returns {'left'|'right'|'top'|'bottom'}
     *
     * @example <caption>Exemple 1 : Lire la position</caption>
     * console.log(checkBtn.getCheckboxPosition()); // 'left'
     *
     * @example <caption>Exemple 2 : Après changement</caption>
     * checkBtn.setCheckboxPosition('bottom');
     * console.log(checkBtn.getCheckboxPosition()); // 'bottom'
     */
    getCheckboxPosition() {
        return this.#checkboxPosition;
    }

    /**
     * Définit l'état coché de la case interne et synchronise l'état du bouton.
     *
     * @param {boolean} [checked=true] - `true` pour cocher, `false` pour décocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Cocher le bouton</caption>
     * checkBtn.setChecked(true);
     *
     * @example <caption>Exemple 2 : Décocher le bouton</caption>
     * checkBtn.setChecked(false);
     */
    setChecked(checked = true) {
        if (!this.#checkbox) {
            return this;
        }
        this.#checkbox.setChecked(Boolean(checked));
        this.#syncCheckState();
        return this;
    }

    /**
     * Indique si le bouton est coché.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * if (checkBtn.isChecked()) console.log('Coché');
     *
     * @example <caption>Exemple 2 : Après setChecked</caption>
     * checkBtn.setChecked(true);
     * console.log(checkBtn.isChecked()); // true
     */
    isChecked() {
        return Boolean(this.#checkbox && this.#checkbox.isChecked());
    }

    /**
     * Inverse l'état coché courant.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer l'état</caption>
     * checkBtn.toggleChecked();
     *
     * @example <caption>Exemple 2 : Double bascule</caption>
     * checkBtn.toggleChecked().toggleChecked();
     */
    toggleChecked() {
        return this.setChecked(!this.isChecked());
    }

    /**
     * Définit l'état indéterminé de la case interne.
     *
     * @param {boolean} [indeterminate=true] - `true` pour activer l'état indéterminé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'état indéterminé</caption>
     * checkBtn.setIndeterminate(true);
     *
     * @example <caption>Exemple 2 : Désactiver l'état indéterminé</caption>
     * checkBtn.setIndeterminate(false);
     */
    setIndeterminate(indeterminate = true) {
        if (this.#checkbox) {
            this.#checkbox.setIndeterminate(Boolean(indeterminate));
        }
        return this;
    }

    /**
     * Indique si la case interne est en état indéterminé.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état</caption>
     * console.log(checkBtn.isIndeterminate());
     *
     * @example <caption>Exemple 2 : Après activation</caption>
     * checkBtn.setIndeterminate(true);
     * console.log(checkBtn.isIndeterminate()); // true
     */
    isIndeterminate() {
        return Boolean(this.#checkbox && this.#checkbox.isIndeterminate());
    }

    /**
     * Définit ou retire l'attribut `name` de la case interne.
     *
     * @param {string|null} name - Nom du champ.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le nom</caption>
     * checkBtn.setName('remember_me');
     *
     * @example <caption>Exemple 2 : Retirer le nom</caption>
     * checkBtn.setName(null);
     */
    setName(name) {
        if (this.#checkbox) {
            this.#checkbox.setName(name);
        }
        return this;
    }

    /**
     * Définit la valeur de la case interne.
     *
     * @param {*} value - Valeur à assigner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir la valeur</caption>
     * checkBtn.setValue('accepted');
     *
     * @example <caption>Exemple 2 : Chaîner avec setChecked</caption>
     * checkBtn.setValue('1').setChecked(true);
     */
    setValue(value) {
        if (this.#checkbox) {
            this.#checkbox.setValue(value);
        }
        return this;
    }

    /**
     * Retourne la valeur de la case interne.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(checkBtn.getValue());
     *
     * @example <caption>Exemple 2 : Après setValue</caption>
     * checkBtn.setValue('ok');
     * console.log(checkBtn.getValue()); // 'ok'
     */
    getValue() {
        return (this.#checkbox) ? this.#checkbox.getValue() : '';
    }

    // =========================================================================
    // Méthodes publiques — Surcharges NButton
    // =========================================================================

    /**
     * Définit le texte du bouton et maintient la position de la case à cocher.
     *
     * @param {string|number|null} text - Texte à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Modifier le libellé</caption>
     * checkBtn.setText('Confirmer');
     *
     * @example <caption>Exemple 2 : Supprimer le libellé</caption>
     * checkBtn.setText('');
     */
    setText(text) {
        super.setText(text);
        return #checkbox in this ? this.#syncCheckboxPosition() : this;
    }

    /**
     * Associe une clé de traduction au texte du bouton et maintient la position de la case.
     *
     * @param {string|string[]|null} textId - Clé de traduction `NLang` ou `null`.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire le libellé</caption>
     * checkBtn.setTextId('options.remember');
     *
     * @example <caption>Exemple 2 : Dissocier la traduction</caption>
     * checkBtn.setTextId(null);
     */
    setTextId(textId, params = null) {
        super.setTextId(textId, params);
        return #checkbox in this ? this.#syncCheckboxPosition() : this;
    }

    /**
     * Définit l'icône du bouton et maintient la position de la case à cocher.
     *
     * @param {string|{ type?: 'image'|'emoji', value: string, alt?: string, attrs?: Object }|null} icon - Configuration ou URL de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter une icône</caption>
     * checkBtn.setIcon('/icons/star.svg');
     *
     * @example <caption>Exemple 2 : Supprimer l'icône</caption>
     * checkBtn.setIcon(null);
     */
    setIcon(icon) {
        super.setIcon(icon);
        return #checkbox in this ? this.#syncCheckboxPosition() : this;
    }

    /**
     * Modifie la position de l'icône et maintient la position de la case à cocher.
     *
     * @param {'left'|'right'|'top'|'bottom'} position - Position de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Placer l'icône à droite</caption>
     * checkBtn.setIconPosition('right');
     *
     * @example <caption>Exemple 2 : Placer l'icône en haut</caption>
     * checkBtn.setIconPosition('top');
     */
    setIconPosition(position) {
        super.setIconPosition(position);
        return #checkbox in this ? this.#syncCheckboxPosition() : this;
    }

    /**
     * Active ou désactive le bouton ainsi que sa case à cocher interne.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver</caption>
     * checkBtn.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver</caption>
     * checkBtn.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        if (#checkbox in this && this.#checkbox) {
            this.#checkbox.setDisabled(this.isDisabled() || this.isLoading());
        }
        return this;
    }

    /**
     * Active ou désactive l'état de chargement et synchronise la case à cocher.
     *
     * @param {boolean} [loading=true] - `true` pour activer le chargement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en chargement</caption>
     * checkBtn.setLoading(true);
     *
     * @example <caption>Exemple 2 : Terminer le chargement</caption>
     * checkBtn.setLoading(false);
     */
    setLoading(loading = true) {
        super.setLoading(loading);
        if (!(#checkbox in this)) return this;
        if (this.#checkbox) {
            this.#checkbox.setDisabled(this.isDisabled() || this.isLoading());
        }
        return this.#syncCheckboxPosition();
    }

    /**
     * Applique la langue courante et maintient la position de la case à cocher.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réappliquer les traductions</caption>
     * checkBtn.applyLanguage();
     *
     * @example <caption>Exemple 2 : Chaîner après changement de langue</caption>
     * checkBtn.applyLanguage().setDisabled(false);
     */
    applyLanguage() {
        super.applyLanguage();
        return #checkbox in this ? this.#syncCheckboxPosition() : this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs internes et détruit le bouton ainsi que sa `NCheckBox`.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le bouton</caption>
     * checkBtn.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * checkBtn.destroy();
     */
    destroy() {
        if (this.#onClickHandler) {
            this.off('click', this.#onClickHandler);
            this.#onClickHandler = null;
        }
        if (this.#checkbox && this.#onCheckboxChangeHandler) {
            this.#checkbox.off('change', this.#onCheckboxChangeHandler);
        }
        this.#onCheckboxChangeHandler = null;
        this.#checkbox = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Place `#checkbox` au début ou à la fin du bouton selon `#checkboxPosition`.
     * @returns {this}
     * @private
     *
     * @example <caption>Exemple 1 : Replacer la case après mise à jour du texte</caption>
     * this.#syncCheckboxPosition();
     *
     * @example <caption>Exemple 2 : Replacer après changement de position</caption>
     * this.#checkboxPosition = 'right';
     * this.#syncCheckboxPosition();
     */
    #syncCheckboxPosition() {
        if (!this.#checkbox) {
            return this;
        }
        if (this.#checkboxPosition === 'left' || this.#checkboxPosition === 'top') {
            this.prepend(this.#checkbox);
        } else {
            this.append(this.#checkbox);
        }
        return this;
    }

    /**
     * Synchronise la classe `n-checkbutton--checked` et l'attribut `aria-pressed`.
     * @private
     *
     * @example <caption>Exemple 1 : Synchroniser après cochage</caption>
     * this.#syncCheckState();
     *
     * @example <caption>Exemple 2 : Synchroniser après événement change</caption>
     * this.#checkbox.on('change', () => this.#syncCheckState());
     */
    #syncCheckState() {
        const checked = this.isChecked();
        this.toggleClass('n-checkbutton--checked', checked);
        this.setAttr('aria-pressed', String(checked));
    }

    /**
     * Crée et initialise une nouvelle instance de `NCheckButton`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou texte du bouton.
     * @returns {NCheckButton} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par texte</caption>
     * const btn = NCheckButton.create('Activer');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const btn = NCheckButton.create({ text: 'Option A', checked: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NCheckButton;
