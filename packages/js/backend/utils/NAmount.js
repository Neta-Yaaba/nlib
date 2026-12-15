/**
 * @file NAmount.js
 * @module @nlib/js-backend/utils/NAmount
 * @description Classe utilitaire statique de validation, d'analyse et de formatage des montants financiers.
 */

/**
 * @class NAmount
 * @classdesc Utilitaire statique de validation, d'analyse et de formatage des montants financiers.
 *
 * @example <caption>Exemple 1 : Validation et analyse de montants</caption>
 * console.log(NAmount.isValid('1 500,50 €')); // true
 * console.log(NAmount.parse('12 500,75 €'));  // 12500.75
 *
 * @example <caption>Exemple 2 : Formatage avec devise</caption>
 * console.log(NAmount.format(25, '€')); // '25,00 €'
 * console.log(NAmount.format(125000, 'FCFA', { decimals: 0 })); // '125 000 FCFA'
 *
 * @example <caption>Exemple 3 : Montants négatifs</caption>
 * console.log(NAmount.parse('(1 500,00 €)')); // -1500
 * console.log(NAmount.format(-10.555, '€'));  // '-10,56 €'
 */
export class NAmount {

    // =========================================================================
    // Propriétés privées internes
    // =========================================================================

    /**
     * Motif d'une devise : un symbole monétaire ou un code de 1 à 4 lettres.
     * @type {string}
     * @private
     */
    static #CURRENCY = '(?:\\p{Sc}|\\p{L}){1,4}';

    /**
     * Motif d'un montant : signe, devise, nombre, devise et signe final (groupes 1 à 6).
     * @type {RegExp}
     * @private
     */
    static #AMOUNT_PATTERN = new RegExp(
        `^(?:([+-]) ?)?(?:(${NAmount.#CURRENCY}) ?)?(?:([+-]) ?)?([.,]?\\d[\\d .,]*)(?: ?(${NAmount.#CURRENCY}))?(?: ?(-))?$`,
        'u'
    );

    // =========================================================================
    // Méthodes privées internes (nombres et arrondi décimal exact)
    // =========================================================================

    /**
     * Décale la virgule décimale d'un nombre de `exponent` positions sans erreur de flottant.
     *
     * @static
     * @method #shift
     * @param {number} value - Nombre à décaler.
     * @param {number} exponent - Nombre de positions (positif vers la gauche des décimales).
     * @returns {number} Nombre décalé.
     *
     * @example <caption>Exemple 1 : Décalage vers les unités</caption>
     * // Interne : #shift(1.005, 2) -> 100.5
     *
     * @example <caption>Exemple 2 : Décalage inverse</caption>
     * // Interne : #shift(101, -2) -> 1.01
     */
    static #shift(value, exponent) {
        const [mantissa, power = '0'] = String(value).split('e');
        return Number(`${mantissa}e${Number(power) + exponent}`);
    }

    /**
     * Retourne un nombre de décimales entier compris entre `0` et `15` (`2` par défaut).
     *
     * @static
     * @method #getDecimals
     * @param {*} value - Nombre de décimales demandé.
     * @returns {number} Nombre de décimales valide.
     *
     * @example <caption>Exemple 1 : Valeur valide</caption>
     * // Interne : #getDecimals(0) -> 0
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * // Interne : #getDecimals(NaN) -> 2
     */
    static #getDecimals(value) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            return 2;
        }
        return Math.min(15, Math.max(0, Math.trunc(value)));
    }

    /**
     * Arrondit un montant à la décimale la plus proche, les demis s'éloignant de zéro.
     *
     * @static
     * @method #round
     * @param {number} value - Montant brut à arrondir.
     * @param {number} [decimals=2] - Nombre de décimales (`0` pour XOF/XAF/JPY, `2` pour EUR/USD).
     * @returns {number} Montant arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à 2 décimales</caption>
     * // Interne : #round(10.555, 2) -> 10.56
     *
     * @example <caption>Exemple 2 : Montant négatif</caption>
     * // Interne : #round(-10.555, 2) -> -10.56
     */
    static #round(value, decimals = 2) {
        const d = NAmount.#getDecimals(decimals);
        const rounded = NAmount.#shift(Math.round(NAmount.#shift(Math.abs(value), d)), -d);
        if (rounded === 0) {
            return 0;
        }
        return value < 0 ? -rounded : rounded;
    }

    /**
     * Convertit la partie numérique d'un montant (séparateurs inclus) en nombre.
     *
     * @static
     * @method #parseNumber
     * @param {string} text - Partie numérique (`'1 250,50'`, `'1.250.000'`, `'12.5'`).
     * @returns {number|null} Nombre ou `null` si la forme est invalide.
     *
     * @example <caption>Exemple 1 : Milliers et décimales</caption>
     * // Interne : #parseNumber('1.250,50') -> 1250.5
     *
     * @example <caption>Exemple 2 : Forme invalide</caption>
     * // Interne : #parseNumber('12.5.3') -> null
     */
    static #parseNumber(text) {
        let normalized = null;
        let match = null;

        if (/^\d+$/.test(text)) {
            normalized = text;
        } else if (/^\d*[.,]\d+$/.test(text)) {
            normalized = text.replace(',', '.');
        } else if ((match = /^\d{1,3}(?:([ .,])\d{3})(?:\1\d{3})*$/.exec(text)) !== null) {
            normalized = text.split(match[1]).join('');
        } else if ((match = /^\d{1,3}(?:([ .,])\d{3})(?:\1\d{3})*([.,])\d+$/.exec(text)) !== null && match[1] !== match[2]) {
            normalized = text.split(match[1]).join('').replace(match[2], '.');
        }

        if (normalized === null) {
            return null;
        }
        const num = Number(normalized);
        return Number.isFinite(num) ? num : null;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Parsing de Montants
    // =========================================================================

    /**
     * Vérifie si une chaîne est un montant valide.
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
     * @example <caption>Exemple 2 : Montants négatifs et texte quelconque</caption>
     * console.log(NAmount.isValid('-50'));                          // false
     * console.log(NAmount.isValid('-50', { allowNegative: true })); // true
     * console.log(NAmount.isValid('12/05/2024'));                   // false
     */
    static isValid(value, options = {}) {
        const parsed = NAmount.parse(value, null);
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
     * @example <caption>Exemple 2 : Format anglo-saxon, négatif comptable ou valeur invalide</caption>
     * console.log(NAmount.parse('$1,250.50'));   // 1250.5
     * console.log(NAmount.parse('(1 500 €)'));   // -1500
     * console.log(NAmount.parse('aucun', null)); // null
     */
    static parse(value, fallback = 0) {
        if (typeof value !== 'string') {
            return fallback;
        }

        let text = value.replace(/\s+/g, ' ').trim();
        let negative = false;

        const wrapped = /^\((.*)\)$/.exec(text);
        if (wrapped !== null) {
            negative = true;
            text = wrapped[1].trim();
        }

        const match = NAmount.#AMOUNT_PATTERN.exec(text);
        if (match === null) {
            return fallback;
        }

        const signs = [match[1], match[3], match[6]].filter(Boolean);
        if (signs.length > 1 || (match[2] && match[5]) || (negative && signs.length > 0)) {
            return fallback;
        }

        const num = NAmount.#parseNumber(match[4].trim());
        if (num === null) {
            return fallback;
        }
        if (num === 0) {
            return 0;
        }
        return negative || signs[0] === '-' ? -num : num;
    }

    // =========================================================================
    // Méthodes publiques — Formatage Monétaire
    // =========================================================================

    /**
     * Formate un montant avec séparateurs et devise optionnelle.
     *
     * @static
     * @method format
     * @param {number|string} amount - Montant à formater.
     * @param {string} [currency=''] - Code ISO ou symbole de devise.
     * @param {Object} [options={}] - Options de formatage.
     * @param {number} [options.decimals=2] - Nombre de décimales (entier de `0` à `15`).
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
            : NAmount.parse(amount, null);
        if (num === null) {
            return '';
        }

        const opts = options !== null && typeof options === 'object' ? options : {};
        const decimals = NAmount.#getDecimals(opts.decimals);
        const thousandsSeparator = typeof opts.thousandsSeparator === 'string' ? opts.thousandsSeparator : ' ';
        const decimalSeparator = typeof opts.decimalSeparator === 'string' ? opts.decimalSeparator : ',';
        const symbolPosition = opts.symbolPosition === 'before' ? 'before' : 'after';
        const showPlusSign = opts.showPlusSign === true;
        const symbol = typeof currency === 'string' ? currency.trim() : '';

        if (Math.abs(num) * 10 ** decimals > Number.MAX_SAFE_INTEGER) {
            return '';
        }

        const rounded = NAmount.#round(num, decimals);
        const [intPart, decPart] = Math.abs(rounded).toFixed(decimals).split('.');

        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, () => thousandsSeparator);
        const sign = rounded < 0 ? '-' : (showPlusSign && rounded > 0 ? '+' : '');
        const numberStr = decPart !== undefined ? `${formattedInt}${decimalSeparator}${decPart}` : formattedInt;

        if (symbol === '') {
            return `${sign}${numberStr}`;
        }
        if (symbolPosition === 'before') {
            return `${sign}${symbol}${numberStr}`;
        }
        return `${sign}${numberStr} ${symbol}`;
    }
}

export default NAmount;
