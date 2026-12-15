/**
 * @file NInputText.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputText
 * @description Composant de saisie textuelle complet héritant de `NInput` avec synchronisation bidirectionnelle et validation de bornes.
 * @see NInput
 */

import { NStr } from '../../../../backend/index.js';
import { NInput } from './NInput.js';

/**
 * @class NInputText
 * @extends NInput
 * @classdesc Champ de saisie textuelle structuré synchronisant la valeur métier et le contrôle `<input>`, avec gestion de `minLength`, `maxLength`, `minValue`, `maxValue` et sélection `NDataList`.
 *
 * @see NInput
 *
 * @example <caption>Exemple 1 : Champ texte avec contraintes de longueur</caption>
 * const username = NInputText.create({
 *     label: "Nom d'utilisateur",
 *     minLength: 3,
 *     maxLength: 20,
 *     required: true
 * });
 *
 * @example <caption>Exemple 2 : Champ texte avec saisie et validation</caption>
 * const code = NInputText.create({ label: 'Code', minLength: 4, maxLength: 4 });
 * code.setValue('12');
 * console.log(code.validate().code); // 'minlength'
 */
export class NInputText extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #maxLength = null;
    #minLength = null;
    #maxValue = null;
    #minValue = null;
    #isSyncing = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputText`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {number|null} [options.minLength=null] - Longueur minimale autorisée.
     * @param {number|null} [options.maxLength=null] - Longueur maximale autorisée.
     * @param {number|null} [options.minValue=null] - Valeur numérique minimale autorisée.
     * @param {number|null} [options.maxValue=null] - Valeur numérique maximale autorisée.
     *
    /**
     * Crée une instance brute de `NInputText` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec longueur maximale</caption>
     * const input = NInputText.create({ label: 'Titre', maxLength: 100 });
     *
     * @example <caption>Exemple 2 : Instanciation avec bornes numériques</caption>
     * const age = NInputText.create({ label: 'Âge', inputType: 'text', minValue: 18, maxValue: 99 });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ texte et ses contraintes de longueur/bornes.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const input = NInputText.create({ label: 'Titre' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputText extends NInputText {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            minLength = null,
            maxLength = null,
            minValue = null,
            maxValue = null,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: true,
            inputTagName: 'input',
            inputType: 'text',
            ...inputOpts
        });

        this.addClass('n-inputtext');

        if (minLength !== null && minLength !== undefined) {
            this.setMinLength(minLength);
        }
        if (maxLength !== null && maxLength !== undefined) {
            this.setMaxLength(maxLength);
        }
        if (minValue !== null && minValue !== undefined) {
            this.setMinValue(minValue);
        }
        if (maxValue !== null && maxValue !== undefined) {
            this.setMaxValue(maxValue);
        }
        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Synchronisation & Sélection
    // =========================================================================

    /**
     * Synchronise la valeur métier lorsqu'une modification provient de la saisie utilisateur.
     *
     * @param {*} value - Valeur saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour depuis la saisie</caption>
     * inputText.onInputValueChange('Bonjour');
     * console.log(inputText.getValue()); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Valeur vide conservée</caption>
     * inputText.onInputValueChange('');
     */
    onInputValueChange(value) {
        super.onInputValueChange(value);
        if (this.#isSyncing) return this;
        const current = this.getValue();
        if (!value && !current) return this;
        if (value !== current) {
            this.#isSyncing = true;
            this.setValue(value);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Synchronise le contrôle `<input>` lorsqu'une modification provient de `setValue()`.
     *
     * @param {*} value - Nouvelle valeur métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour via setValue</caption>
     * inputText.setValue('Paris');
     * console.log(inputText.getInputValue()); // 'Paris'
     *
     * @example <caption>Exemple 2 : Appeler onValueChange directement</caption>
     * inputText.onValueChange('Lyon');
     */
    onValueChange(value) {
        super.onValueChange(value);
        if (this.#isSyncing) return this;
        const currentInput = this.getInputValue();
        if (!value && !currentInput) return this;
        if (value !== currentInput) {
            this.#isSyncing = true;
            this.setInputValue(value);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Applique la valeur métier et le libellé d'un élément sélectionné dans `NDataList`.
     *
     * @param {NItem} item - Élément sélectionné.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter la sélection d'une suggestion</caption>
     * inputText.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Simuler la sélection d'une option</caption>
     * inputText.onItemSelect(optionItem);
     */
    onItemSelect(item) {
        if (item) {
            const itemValue = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
            const itemTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(itemValue ?? '');
            this.#isSyncing = true;
            this.setValue(itemValue);
            this.setInputValue(itemTitle);
            this.#isSyncing = false;
        }
        return super.onItemSelect(item);
    }

    // =========================================================================
    // Méthodes publiques — Bornes & Validation
    // =========================================================================

    /**
     * Définit la longueur maximale autorisée.
     *
     * @param {number|null} max - Nombre maximal de caractères.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Limiter à 50 caractères</caption>
     * inputText.setMaxLength(50);
     *
     * @example <caption>Exemple 2 : Retirer la limite</caption>
     * inputText.setMaxLength(null);
     */
    setMaxLength(max) {
        const numeric = max === null || max === undefined ? null : Number(max);
        this.#maxLength = Number.isFinite(numeric) ? numeric : null;
        const ctrl = this.getInputTag();
        if (ctrl && typeof ctrl.setMaxLength === 'function') {
            ctrl.setMaxLength(this.#maxLength);
        }
        return this;
    }

    /**
     * Retourne la longueur maximale configurée, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire maxLength</caption>
     * console.log(inputText.getMaxLength());
     *
     * @example <caption>Exemple 2 : Vérifier après setMaxLength</caption>
     * inputText.setMaxLength(32);
     * console.log(inputText.getMaxLength()); // 32
     */
    getMaxLength() {
        return this.#maxLength;
    }

    /**
     * Définit la longueur minimale autorisée.
     *
     * @param {number|null} min - Nombre minimal de caractères.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Exiger au moins 3 caractères</caption>
     * inputText.setMinLength(3);
     *
     * @example <caption>Exemple 2 : Retirer le minimum</caption>
     * inputText.setMinLength(null);
     */
    setMinLength(min) {
        const numeric = min === null || min === undefined ? null : Number(min);
        this.#minLength = Number.isFinite(numeric) ? numeric : null;
        const ctrl = this.getInputTag();
        if (ctrl && typeof ctrl.setMinLength === 'function') {
            ctrl.setMinLength(this.#minLength);
        }
        return this;
    }

    /**
     * Retourne la longueur minimale configurée, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire minLength</caption>
     * console.log(inputText.getMinLength());
     *
     * @example <caption>Exemple 2 : Vérifier après setMinLength</caption>
     * inputText.setMinLength(4);
     * console.log(inputText.getMinLength()); // 4
     */
    getMinLength() {
        return this.#minLength;
    }

    /**
     * Définit la valeur numérique maximale autorisée.
     *
     * @param {number|null} max - Borne supérieure.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Borner à 100</caption>
     * inputText.setMaxValue(100);
     *
     * @example <caption>Exemple 2 : Retirer la borne</caption>
     * inputText.setMaxValue(null);
     */
    setMaxValue(max) {
        const numeric = max === null || max === undefined ? null : Number(max);
        this.#maxValue = Number.isFinite(numeric) ? numeric : null;
        const ctrl = this.getInputTag();
        if (ctrl) {
            if (typeof ctrl.setMaxValue === 'function') {
                ctrl.setMaxValue(this.#maxValue);
            } else if (this.#maxValue !== null) {
                ctrl.setAttr('max', String(this.#maxValue));
            } else {
                ctrl.removeAttr('max');
            }
        }
        return this;
    }

    /**
     * Retourne la valeur numérique maximale configurée, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire maxValue</caption>
     * console.log(inputText.getMaxValue());
     *
     * @example <caption>Exemple 2 : Vérifier après setMaxValue</caption>
     * inputText.setMaxValue(50);
     * console.log(inputText.getMaxValue()); // 50
     */
    getMaxValue() {
        return this.#maxValue;
    }

    /**
     * Définit la valeur numérique minimale autorisée.
     *
     * @param {number|null} min - Borne inférieure.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Borner à 0</caption>
     * inputText.setMinValue(0);
     *
     * @example <caption>Exemple 2 : Retirer la borne</caption>
     * inputText.setMinValue(null);
     */
    setMinValue(min) {
        const numeric = min === null || min === undefined ? null : Number(min);
        this.#minValue = Number.isFinite(numeric) ? numeric : null;
        const ctrl = this.getInputTag();
        if (ctrl) {
            if (typeof ctrl.setMinValue === 'function') {
                ctrl.setMinValue(this.#minValue);
            } else if (this.#minValue !== null) {
                ctrl.setAttr('min', String(this.#minValue));
            } else {
                ctrl.removeAttr('min');
            }
        }
        return this;
    }

    /**
     * Retourne la valeur numérique minimale configurée, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire minValue</caption>
     * console.log(inputText.getMinValue());
     *
     * @example <caption>Exemple 2 : Vérifier après setMinValue</caption>
     * inputText.setMinValue(1);
     * console.log(inputText.getMinValue()); // 1
     */
    getMinValue() {
        return this.#minValue;
    }

    /**
     * Valide le champ en complétant la validation de `NInput` par les bornes `minLength`, `maxLength`, `minValue` et `maxValue`.
     *
     * @returns {{ isValid: boolean, code: string, message: string }}
     *
     * @example <caption>Exemple 1 : Contrôle de longueur minimale</caption>
     * inputText.setMinLength(5).setValue('abc');
     * console.log(inputText.validate()); // { isValid: false, code: 'minlength', ... }
     *
     * @example <caption>Exemple 2 : Contrôle de valeur maximale</caption>
     * inputText.setMaxValue(10).setValue('25');
     * console.log(inputText.validate()); // { isValid: false, code: 'maxvalue', ... }
     */
    validate() {
        const result = super.validate();
        const strVal = this.getStringValue();

        if (!result.isValid || NStr.isEmpty(strVal)) {
            return result;
        }

        if (this.#maxLength !== null && this.#maxLength > 0 && strVal.length > this.#maxLength) {
            return {
                isValid: false,
                code: 'maxlength',
                message: `Ce champ ne doit pas dépasser ${this.#maxLength} caractères`
            };
        }

        if (this.#minLength !== null && this.#minLength > 0 && strVal.length < this.#minLength) {
            return {
                isValid: false,
                code: 'minlength',
                message: `Ce champ doit contenir au moins ${this.#minLength} caractères`
            };
        }

        if (this.#maxValue !== null && this.getNumberValue() > this.#maxValue) {
            return {
                isValid: false,
                code: 'maxvalue',
                message: `La valeur ne doit pas dépasser ${this.#maxValue}`
            };
        }

        if (this.#minValue !== null && this.getNumberValue() < this.#minValue) {
            return {
                isValid: false,
                code: 'minvalue',
                message: `La valeur doit être supérieure ou égale à ${this.#minValue}`
            };
        }

        return result;
    }

    /**
     * Crée et initialise une nouvelle instance `NInputText`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputText} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const field = NInputText.create({ label: 'Nom' });
     *
     * @example <caption>Exemple 2 : Création avec bornes</caption>
     * const field = NInputText.create({ label: 'Code', minLength: 4, maxLength: 4 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputText;
