/**
 * @file NInputAmount.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputAmount
 * @description Composant de saisie de montant héritant de `NInputUnit` avec formatage monétaire en temps réel.
 * @see NInputUnit
 * @see NStr
 */

import { NStr } from '../../../../backend/index.js';
import { NInputUnit } from './NInputUnit.js';

/**
 * @class NInputAmount
 * @extends NInputUnit
 * @classdesc Champ de saisie de montant combinant `NInputUnit` (unité/devise) et un formatage automatique avec séparateurs de milliers, décimales et bornes `min`/`max`.
 *
 * @see NInputUnit
 *
 * @example <caption>Exemple 1 : Montant en euros avec 2 décimales</caption>
 * const amount = NInputAmount.create({
 *     label: 'Montant TTC',
 *     unit: '€',
 *     value: '1250.50'
 * });
 * console.log(amount.getValue()); // '1250.50'
 *
 * @example <caption>Exemple 2 : Montant borné avec séparateurs personnalisés</caption>
 * const price = NInputAmount.create({
 *     label: 'Prix',
 *     unit: 'USD',
 *     minValue: 0,
 *     maxValue: 10000,
 *     decimalPlaces: 2
 * });
 */
export class NInputAmount extends NInputUnit {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #decimalPlaces = 2;
    #thousandSeparator = ' ';
    #decimalSeparator = '.';
    #allowNegative = false;
    #prefix = '';
    #suffix = '';
    #onAmountInputHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputAmount` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const amount = NInputAmount.create({ label: 'Total', unit: 'EUR' });
     *
     * @example <caption>Exemple 2 : Montant entier sans décimales</caption>
     * const intAmount = NInputAmount.create({ label: 'Budget', decimalPlaces: 0, unit: 'XOF' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ de saisie de montant et son formatage.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {number} [options.decimalPlaces=2] - Nombre de décimales affichées.
     * @param {string} [options.thousandSeparator=' '] - Séparateur de milliers.
     * @param {string} [options.decimalSeparator='.'] - Séparateur décimal.
     * @param {boolean} [options.allowNegative=false] - Autorise les montants négatifs.
     * @param {string} [options.prefix=''] - Préfixe affiché dans le champ.
     * @param {string} [options.suffix=''] - Suffixe affiché dans le champ.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const amount = NInputAmount.create({ label: 'Montant', unit: 'EUR' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputAmount extends NInputAmount {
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
            decimalPlaces = 2,
            thousandSeparator = ' ',
            decimalSeparator = '.',
            allowNegative = false,
            prefix = '',
            suffix = '',
            value,
            ...unitOpts
        } = opts;

        super.init(unitOpts);

        this.#decimalPlaces = Number.isFinite(Number(decimalPlaces)) && Number(decimalPlaces) >= 0
            ? Number(decimalPlaces)
            : 2;
        this.#thousandSeparator = NStr.isString(thousandSeparator) ? thousandSeparator : ' ';
        this.#decimalSeparator = NStr.isString(decimalSeparator) && !NStr.isEmpty(decimalSeparator)
            ? decimalSeparator
            : '.';
        this.#allowNegative = Boolean(allowNegative);
        this.#prefix = NStr.isString(prefix) ? prefix : '';
        this.#suffix = NStr.isString(suffix) ? suffix : '';

        this.addClass('n-inputamount');

        const inputTag = this.getInputTag();
        if (inputTag) {
            inputTag.setAttr('data-format', 'number');
            inputTag.setAttr('inputmode', 'decimal');

            this.#onAmountInputHandler = () => {
                if (!inputTag.element) return;
                this.formatMoneyInput(inputTag.element, this.#buildFormatOptions());
            };
            inputTag.on('input', this.#onAmountInputHandler, { capture: true });
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Construit l'objet d'options transmis à `formatMoneyInput()`.
     * @returns {Object}
     * @private
     */
    #buildFormatOptions() {
        const opts = {
            decimalPlaces: this.#decimalPlaces,
            thousandSeparator: this.#thousandSeparator,
            decimalSeparator: this.#decimalSeparator,
            allowNegative: this.#allowNegative,
            prefix: this.#prefix,
            suffix: this.#suffix
        };
        if (this.getMaxValue() !== null) {
            opts.maxValue = this.getMaxValue();
        }
        if (this.getMinValue() !== null) {
            opts.minValue = this.getMinValue();
        }
        return opts;
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Définit la valeur affichée dans le champ puis applique le formatage monétaire.
     *
     * @param {*} value - Valeur à afficher et formater.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Formater un montant</caption>
     * amount.setInputValue('12345.67');
     * console.log(amount.getInputValue()); // '12 345.67'
     *
     * @example <caption>Exemple 2 : Vider le champ</caption>
     * amount.setInputValue('');
     */
    setInputValue(value) {
        super.setInputValue(value);
        const inputEl = this.getInputTag()?.element;
        if (inputEl) {
            this.formatMoneyInput(inputEl, this.#buildFormatOptions());
        }
        return this;
    }

    /**
     * Retourne la valeur numérique nettoyée sous forme de chaîne (sans séparateurs de milliers ni préfixe/suffixe).
     *
     * @returns {*}
     *
     * @example <caption>Exemple 1 : Lire la valeur brute</caption>
     * amount.setValue('12 500.75');
     * console.log(amount.getValue()); // '12500.75'
     *
     * @example <caption>Exemple 2 : Lire en nombre</caption>
     * console.log(amount.getNumberValue()); // 12500.75
     */
    getValue() {
        const val = super.getValue();
        if (NStr.isString(val)) {
            const pattern = this.#allowNegative ? /[^\d.-]/g : /[^\d.]/g;
            return val.replace(pattern, '');
        }
        return val;
    }

    /**
     * Formate un élément `<input>` en montant avec séparateurs personnalisables tout en préservant la position du curseur.
     *
     * @param {HTMLInputElement} input - Élément DOM `<input>`.
     * @param {Object} [options={}] - Options de formatage.
     * @param {number} [options.decimalPlaces=2] - Nombre de décimales (`0` pour entier).
     * @param {string} [options.thousandSeparator=' '] - Séparateur de milliers.
     * @param {string} [options.decimalSeparator=','] - Séparateur décimal.
     * @param {boolean} [options.allowNegative=false] - Autorise le signe négatif.
     * @param {number|null} [options.maxValue=null] - Borne maximale.
     * @param {number|null} [options.minValue=null] - Borne minimale.
     * @param {string} [options.prefix=''] - Préfixe textuel.
     * @param {string} [options.suffix=''] - Suffixe textuel.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Formatage standard</caption>
     * amount.formatMoneyInput(inputEl, {
     *     decimalPlaces: 2,
     *     thousandSeparator: ' ',
     *     decimalSeparator: '.'
     * });
     *
     * @example <caption>Exemple 2 : Formatage avec suffixe</caption>
     * amount.formatMoneyInput(inputEl, {
     *     decimalPlaces: 2,
     *     thousandSeparator: ' ',
     *     decimalSeparator: ',',
     *     suffix: ' €'
     * });
     */
    formatMoneyInput(input, options = {}) {
        if (!input || typeof input.value !== 'string') return this;

        const {
            decimalPlaces = 2,
            thousandSeparator = ' ',
            decimalSeparator = ',',
            allowNegative = false,
            maxValue = null,
            minValue = null,
            prefix = '',
            suffix = ''
        } = options;

        const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
        const isNegative = allowNegative && input.value.startsWith('-');

        const escapedDec = decimalSeparator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let raw = input.value.replace(new RegExp(`[^\\d${escapedDec}${allowNegative ? '-' : ''}]`, 'g'), '');

        if (allowNegative) {
            raw = raw.replace(/-/g, '');
            if (isNegative) raw = `-${raw}`;
        }

        const parts = raw.split(decimalSeparator);
        let integerPart = parts[0].replace(/^-/, '');
        let decimalPart = parts[1] || '';

        if (decimalPlaces > 0) {
            decimalPart = decimalPart.substring(0, decimalPlaces);
        } else {
            decimalPart = '';
        }

        if (integerPart === '' && decimalPart === '') {
            input.value = '';
            return this;
        }

        if (maxValue !== null || minValue !== null) {
            const sign = isNegative ? -1 : 1;
            const numValue = sign * parseFloat(`${integerPart || '0'}.${decimalPart || '0'}`);
            if (maxValue !== null && numValue > maxValue) {
                integerPart = Math.floor(maxValue).toString();
                decimalPart = maxValue.toString().split('.')[1] || '';
            }
            if (minValue !== null && numValue < minValue) {
                integerPart = Math.ceil(minValue).toString();
                decimalPart = minValue.toString().split('.')[1] || '';
            }
        }

        const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSeparator);
        let formattedValue = (isNegative ? '-' : '') + prefix + formattedInteger;

        if (decimalPlaces > 0 && (decimalPart !== '' || parts.length > 1)) {
            formattedValue += decimalSeparator + decimalPart;
        }
        formattedValue += suffix;

        const oldLength = input.value.length;
        input.value = formattedValue;

        if (typeof input.setSelectionRange === 'function') {
            const lengthDiff = formattedValue.length - oldLength;
            const newPosition = Math.max(
                prefix.length,
                Math.min(start + lengthDiff, formattedValue.length - suffix.length)
            );
            try {
                input.setSelectionRange(newPosition, newPosition);
            } catch {
                // Ignore si le type d'input ne supporte pas la sélection
            }
        }

        return this;
    }

    /**
     * Nettoie l'écouteur de formatage puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ montant</caption>
     * amount.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * amount.destroy();
     */
    destroy() {
        const inputTag = this.getInputTag();
        if (inputTag && this.#onAmountInputHandler) {
            inputTag.off('input', this.#onAmountInputHandler, { capture: true });
        }
        this.#onAmountInputHandler = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputAmount`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputAmount} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const amount = NInputAmount.create({ label: 'Montant', unit: 'EUR' });
     *
     * @example <caption>Exemple 2 : Création avec valeur initiale</caption>
     * const amount = NInputAmount.create({ value: 1250.5, unit: 'USD' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputAmount;
