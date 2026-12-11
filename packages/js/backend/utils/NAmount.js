/**
 * @file NAmount.js
 * @module @nlib/js-backend/utils/NAmount
 * @description Classe utilitaire statique pour le calcul financier, la conversion, les taxes et le formatage des montants.
 */

/**
 * @class NAmount
 * @classdesc Utilitaire statique de manipulation, calcul et formatage des montants financiers.
 *
 * @example <caption>Exemple 1 : Validation et analyse de montants</caption>
 * console.log(NAmount.isValid('1 500,50 €')); // true
 * console.log(NAmount.parse('12 500,75 €'));  // 12500.75
 *
 * @example <caption>Exemple 2 : Formatage avec devise</caption>
 * console.log(NAmount.format(25, '€')); // '25,00 €'
 * console.log(NAmount.format(125000, 'FCFA', { decimals: 0 })); // '125 000 FCFA'
 */
export class NAmount {

    // =========================================================================
    // Méthodes privées internes (Arrondi financier exact)
    // =========================================================================

    /**
     * Arrondit un montant financier selon le nombre de décimales souhaité en compensant
     * les imprécisions de représentation IEEE 754 (`Number.EPSILON`).
     *
     * @param {number} value - Montant brut à arrondir.
     * @param {number} [decimals=2] - Nombre de décimales (`0` pour XOF/XAF/JPY, `2` pour EUR/USD).
     * @returns {number} Montant arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à 2 décimales</caption>
     * // Interne : #round(10.555, 2) -> 10.56
     *
     * @example <caption>Exemple 2 : Arrondi à 0 décimale</caption>
     * // Interne : #round(1500.6, 0) -> 1501
     */
    static #round(value, decimals = 2) {
        const d = Math.max(0, Math.trunc(decimals));
        const factor = 10 ** d;
        return Math.round((value + Number.EPSILON) * factor) / factor;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Parsing de Montants
    // =========================================================================

    /**
     * Vérifie si une valeur est un montant valide.
     *
     * @static
     * @method isValid
     * @param {string} value - Chaîne monétaire à tester.
     * @param {Object} [options={}] - Options de validation.
     * @param {boolean} [options.allowNegative=false] - Autorise les montants négatifs si `true`.
     * @param {boolean} [options.allowZero=true] - Rejette le montant `0` si `false`.
     * @returns {boolean} `true` si le montant est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Montants positifs valides</caption>
     * console.log(NAmount.isValid('1500.50'));     // true
     * console.log(NAmount.isValid('1 250,00 €')); // true
     *
     * @example <caption>Exemple 2 : Montants négatifs</caption>
     * console.log(NAmount.isValid('-50'));                          // false
     * console.log(NAmount.isValid('-50', { allowNegative: true })); // true
     */
    static isValid(value, options = {}) {
        const parsed = this.parse(value, null);
        if (parsed === null) {
            return false;
        }
        const { allowNegative = false, allowZero = true } = options || {};
        if (!allowNegative && parsed < 0) {
            return false;
        }
        if (!allowZero && parsed === 0) {
            return false;
        }
        return true;
    }

    /**
     * Convertit une chaîne monétaire en montant numérique.
     *
     * @static
     * @method parse
     * @param {string} value - Chaîne monétaire à analyser.
     * @param {number|null} [fallback=0] - Valeur retournée en cas d'échec.
     * @returns {number|null} Montant numérique ou `fallback`.
     *
     * @example <caption>Exemple 1 : Analyser une chaîne formatée</caption>
     * console.log(NAmount.parse('12 500,75 €'));  // 12500.75
     * console.log(NAmount.parse('250 000 FCFA')); // 250000
     *
     * @example <caption>Exemple 2 : Format anglo-saxon ou valeur invalide</caption>
     * console.log(NAmount.parse('$1,250.50'));   // 1250.5
     * console.log(NAmount.parse('aucun', null)); // null
     */
    static parse(value, fallback = 0) {
        if (typeof value !== 'string') {
            return fallback;
        }
        // Retirer tout sauf les chiffres, signes (-/+), points et virgules
        const cleaned = value.replace(/[^\d.,+-]/g, '').trim();
        if (!cleaned || !/\d/.test(cleaned)) {
            return fallback;
        }

        const lastComma = cleaned.lastIndexOf(',');
        const lastDot = cleaned.lastIndexOf('.');
        let normalized = cleaned;

        if (lastComma !== -1 && lastDot !== -1) {
            // Les deux sont présents : le dernier est le séparateur décimal
            if (lastComma > lastDot) {
                normalized = cleaned.replace(/\./g, '').replace(',', '.');
            } else {
                normalized = cleaned.replace(/,/g, '');
            }
        } else if (lastComma !== -1) {
            const parts = cleaned.split(',');
            if (parts.length === 2) {
                normalized = `${parts[0]}.${parts[1]}`;
            } else {
                normalized = cleaned.replace(/,/g, '');
            }
        }

        const num = Number(normalized);
        return Number.isFinite(num) ? num : fallback;
    }

    // =========================================================================
    // Méthodes publiques — Formatage Monétaire
    // =========================================================================

    /**
     * Formate un montant avec séparateurs et devise optionnelle.
     *
     * @static
     * @method format
     * @param {number} amount - Montant à formater.
     * @param {string} [currency=''] - Code ISO ou symbole de devise.
     * @param {Object} [options={}] - Options de formatage.
     * @param {number} [options.decimals] - Nombre de décimales.
     * @param {string} [options.thousandsSeparator=' '] - Séparateur des milliers.
     * @param {string} [options.decimalSeparator=','] - Séparateur décimal.
     * @param {'after'|'before'} [options.symbolPosition='after'] - Position du symbole de devise.
     * @param {boolean} [options.showPlusSign=false] - Affiche `'+'` devant les montants positifs si `true`.
     * @returns {string} Montant formaté, ou `''` si le montant est invalide.
     *
     * @example <caption>Exemple 1 : Formatage en Euros et Francs CFA</caption>
     * console.log(NAmount.format(1250.5, '€')); // '1 250,50 €'
     * console.log(NAmount.format(75000, 'FCFA', { decimals: 0 }));  // '75 000 FCFA'
     *
     * @example <caption>Exemple 2 : Formatage personnalisé en Dollars</caption>
     * console.log(NAmount.format(1250.5, '$', {
     *     thousandsSeparator: ',',
     *     decimalSeparator: '.',
     *     symbolPosition: 'before'
     * })); // '$1,250.50'
     */
    static format(amount, currency = '', options = {}) {
        const num = typeof amount === 'number' && Number.isFinite(amount)
            ? amount
            : this.parse(amount, null);
        if (num === null) {
            return '';
        }

        const {
            decimals = 2,
            thousandsSeparator = ' ',
            decimalSeparator = ',',
            symbolPosition = 'after',
            showPlusSign = false
        } = options || {};

        const rounded = this.#round(num, decimals);
        const isNeg = rounded < 0;
        const absFixed = Math.abs(rounded).toFixed(decimals);
        const [intPart, decPart] = absFixed.split('.');

        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator);
        const sign = isNeg ? '-' : (showPlusSign && rounded > 0 ? '+' : '');
        const numberStr = decPart !== undefined ? `${formattedInt}${decimalSeparator}${decPart}` : formattedInt;

        if (!currency) {
            return `${sign}${numberStr}`;
        }

        if (symbolPosition === 'before') {
            return `${sign}${currency}${numberStr}`;
        }
        return `${sign}${numberStr} ${currency}`;
    }
}

export default NAmount;

