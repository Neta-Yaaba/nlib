/**
 * @file NAmount.js
 * @module @nlib/js-backend/utils/NAmount
 * @description Classe utilitaire statique pour le calcul financier, la conversion, les taxes et le formatage des montants.
 */

import { NLog } from '../log/NLog.js';
import { NJson } from './NJson.js';

/**
 * @class NAmount
 * @classdesc Utilitaire statique de manipulation, calcul et formatage des montants financiers.
 *
 * @example <caption>Exemple 1 : Calculs financiers et formatage</caption>
 * const total = NAmount.add(19.99, 5.01);
 * console.log(NAmount.format(total, 'EUR')); // '25,00 €'
 * console.log(NAmount.format(125000, 'XOF', { decimals: 0 })); // '125 000 FCFA'
 *
 * @example <caption>Exemple 2 : TVA et remises</caption>
 * console.log(NAmount.addTax(100, 18));        // 118
 * console.log(NAmount.extractTax(118, 18));    // { ht: 100, tax: 18, ttc: 118 }
 * console.log(NAmount.applyDiscount(200, 15)); // 170
 *
 * @example <caption>Exemple 3 : Répartition d'un montant</caption>
 * console.log(NAmount.allocate(100, 3)); // [33.34, 33.33, 33.33]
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

    /**
     * Retourne le symbole d'affichage associé à un code ou symbole de devise.
     *
     * @param {string} [currency=''] - Code ISO (`EUR`, `USD`, `XOF`, `XAF`, `GBP`, `CAD`, `CHF`, `MAD`, `NGN`) ou symbole.
     * @returns {string} Symbole de la devise.
     *
     * @example <caption>Exemple 1 : Code ISO vers symbole</caption>
     * // Interne : #resolveCurrencySymbol('EUR') -> '€'
     *
     * @example <caption>Exemple 2 : Franc CFA</caption>
     * // Interne : #resolveCurrencySymbol('XOF') -> 'FCFA'
     */
    static #resolveCurrencySymbol(currency = '') {
        if (typeof currency !== 'string') {
            return '';
        }
        const trimmed = currency.trim();
        const map = {
            EUR: '€',
            USD: '$',
            GBP: '£',
            XOF: 'FCFA',
            XAF: 'FCFA',
            CAD: '$ CA',
            CHF: 'CHF',
            JPY: '¥',
            CNY: '¥',
            MAD: 'DH',
            NGN: '₦'
        };
        return map[trimmed.toUpperCase()] ?? trimmed;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Parsing de Montants
    // =========================================================================

    /**
     * Vérifie si une valeur est un montant valide.
     *
     * @static
     * @method isValid
     * @param {any} value - Valeur à tester.
     * @param {Object|string} [options={}] - Options de validation.
     * @param {boolean} [options.allowNegative=false] - Autorise les montants négatifs si `true`.
     * @param {boolean} [options.allowZero=true] - Rejette le montant `0` si `false`.
     * @returns {boolean} `true` si le montant est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Montants positifs valides</caption>
     * console.log(NAmount.isValid(1500.50));       // true
     * console.log(NAmount.isValid('1 250,00 €')); // true
     *
     * @example <caption>Exemple 2 : Montants négatifs</caption>
     * console.log(NAmount.isValid(-50));                          // false
     * console.log(NAmount.isValid(-50, { allowNegative: true })); // true
     */
    static isValid(value, options = {}) {
        const parsed = this.parse(value, null);
        if (parsed === null) {
            return false;
        }
        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const allowNegative = NJson.get(opts, 'allowNegative', false) === true;
        const allowZero = NJson.get(opts, 'allowZero', true) !== false;
        if (!allowNegative && parsed < 0) {
            return false;
        }
        if (!allowZero && parsed === 0) {
            return false;
        }
        return true;
    }

    /**
     * Convertit une chaîne monétaire ou un nombre en montant numérique.
     *
     * @static
     * @method parse
     * @param {any} value - Valeur ou chaîne monétaire à analyser.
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
        if (typeof value === 'number') {
            return Number.isFinite(value) ? value : fallback;
        }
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
            // Seulement des virgules : si une seule virgule suivie de 1 ou 2 chiffres (ou plus), c'est la décimale
            const parts = cleaned.split(',');
            if (parts.length === 2 && parts[1].length !== 3) {
                normalized = `${parts[0]}.${parts[1]}`;
            } else if (parts.length === 2 && parts[1].length === 3) {
                normalized = `${parts[0]}.${parts[1]}`;
            } else {
                normalized = cleaned.replace(/,/g, '');
            }
        }

        const num = Number(normalized);
        return Number.isFinite(num) ? num : fallback;
    }

    /**
     * Compare deux montants à la précision décimale spécifiée.
     *
     * @static
     * @method equals
     * @param {number|string} amountA - Premier montant.
     * @param {number|string} amountB - Second montant.
     * @param {number} [decimals=2] - Précision décimale de comparaison.
     * @returns {boolean} `true` si les montants sont égaux, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison de nombres décimaux</caption>
     * console.log(NAmount.equals(0.1 + 0.2, 0.3)); // true
     *
     * @example <caption>Exemple 2 : Comparer un nombre et une chaîne</caption>
     * console.log(NAmount.equals(1500, '1 500,00 €')); // true
     */
    static equals(amountA, amountB, decimals = 2) {
        const a = this.parse(amountA, null);
        const b = this.parse(amountB, null);
        if (a === null || b === null) {
            return false;
        }
        return this.toMinorUnits(a, decimals) === this.toMinorUnits(b, decimals);
    }

    // =========================================================================
    // Méthodes publiques — Conversion Unités Majeures / Sous-unités (Centimes)
    // =========================================================================

    /**
     * Convertit un montant en sous-unités entières (ex. centimes).
     *
     * @static
     * @method toMinorUnits
     * @param {number|string} amount - Montant en unité majeure.
     * @param {number} [decimals=2] - Nombre de décimales de la devise.
     * @returns {number} Montant entier en sous-unités.
     *
     * @example <caption>Exemple 1 : Convertir des euros en centimes</caption>
     * console.log(NAmount.toMinorUnits(19.99)); // 1999
     *
     * @example <caption>Exemple 2 : Convertir une chaîne formatée</caption>
     * console.log(NAmount.toMinorUnits('1 250,50 €')); // 125050
     */
    static toMinorUnits(amount, decimals = 2) {
        const parsed = this.parse(amount, 0);
        const factor = 10 ** Math.max(0, Math.trunc(decimals));
        return Math.round((parsed + Number.EPSILON) * factor);
    }

    /**
     * Convertit un montant exprimé en sous-unités vers l'unité majeure.
     *
     * @static
     * @method fromMinorUnits
     * @param {number|string} minorUnits - Montant en sous-unités.
     * @param {number} [decimals=2] - Nombre de décimales de la devise.
     * @returns {number} Montant en unité majeure.
     *
     * @example <caption>Exemple 1 : Convertir des centimes en euros</caption>
     * console.log(NAmount.fromMinorUnits(1999)); // 19.99
     *
     * @example <caption>Exemple 2 : Avec 3 décimales</caption>
     * console.log(NAmount.fromMinorUnits(15500, 3)); // 15.5
     */
    static fromMinorUnits(minorUnits, decimals = 2) {
        const parsed = this.parse(minorUnits, 0);
        const factor = 10 ** Math.max(0, Math.trunc(decimals));
        return this.#round(parsed / factor, decimals);
    }

    // =========================================================================
    // Méthodes publiques — Opérations Arithmétiques Financières Exactes
    // =========================================================================

    /**
     * Additionne deux montants ou un tableau de montants.
     *
     * @static
     * @method add
     * @param {number|string|Array<number|string>} amountA - Premier montant ou tableau de montants.
     * @param {number|string|number} [amountB=0] - Second montant ou précision décimale si `amountA` est un tableau.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Somme arrondie.
     *
     * @example <caption>Exemple 1 : Additionner deux montants</caption>
     * console.log(NAmount.add(19.99, 5.01)); // 25
     *
     * @example <caption>Exemple 2 : Additionner un tableau de montants</caption>
     * console.log(NAmount.add([10.10, 20.20, 30.30])); // 60.6
     */
    static add(amountA, amountB, decimals = 2) {
        if (Array.isArray(amountA)) {
            const d = typeof amountB === 'number' ? amountB : decimals;
            let totalMinor = 0;
            for (let i = 0; i < amountA.length; i++) {
                totalMinor += this.toMinorUnits(amountA[i], d);
            }
            return this.fromMinorUnits(totalMinor, d);
        }
        const totalMinor = this.toMinorUnits(amountA, decimals) + this.toMinorUnits(amountB ?? 0, decimals);
        return this.fromMinorUnits(totalMinor, decimals);
    }

    /**
     * Soustrait `amountB` de `amountA`.
     *
     * @static
     * @method subtract
     * @param {number|string} amountA - Montant initial.
     * @param {number|string} amountB - Montant à déduire.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Différence arrondie.
     *
     * @example <caption>Exemple 1 : Soustraction simple</caption>
     * console.log(NAmount.subtract(100, 19.99)); // 80.01
     *
     * @example <caption>Exemple 2 : Soustraction avec chaînes formatées</caption>
     * console.log(NAmount.subtract('5 000 FCFA', '1 250 FCFA', 0)); // 3750
     */
    static subtract(amountA, amountB, decimals = 2) {
        const diffMinor = this.toMinorUnits(amountA, decimals) - this.toMinorUnits(amountB, decimals);
        return this.fromMinorUnits(diffMinor, decimals);
    }

    /**
     * Multiplie un montant par un facteur.
     *
     * @static
     * @method multiply
     * @param {number|string} amount - Montant de base.
     * @param {number|string} factor - Multiplicateur.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Produit arrondi.
     *
     * @example <caption>Exemple 1 : Prix unitaire multiplié par une quantité</caption>
     * console.log(NAmount.multiply(19.99, 3)); // 59.97
     *
     * @example <caption>Exemple 2 : Coefficient décimal</caption>
     * console.log(NAmount.multiply(150, 1.5)); // 225
     */
    static multiply(amount, factor, decimals = 2) {
        const a = this.parse(amount, 0);
        const f = this.parse(factor, 0);
        return this.#round(a * f, decimals);
    }

    /**
     * Divise un montant par un diviseur non nul.
     *
     * @static
     * @method divide
     * @param {number|string} amount - Montant à diviser.
     * @param {number|string} divisor - Diviseur.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Quotient arrondi, ou `0` si le diviseur est nul.
     *
     * @example <caption>Exemple 1 : Division exacte</caption>
     * console.log(NAmount.divide(100, 4)); // 25
     *
     * @example <caption>Exemple 2 : Arrondi à 2 décimales</caption>
     * console.log(NAmount.divide(100, 3)); // 33.33
     */
    static divide(amount, divisor, decimals = 2) {
        const a = this.parse(amount, 0);
        const d = this.parse(divisor, 0);
        if (d === 0) {
            NLog.warn('NAmount.divide: Division par zéro impossible.', {
                code: 'WARN_DIVIDE_BY_ZERO',
                amount,
                divisor
            });
            return 0;
        }
        return this.#round(a / d, decimals);
    }

    /**
     * Répartit un montant en parts égales ou selon des ratios.
     *
     * @static
     * @method allocate
     * @param {number|string} amount - Montant total à répartir.
     * @param {number|number[]} partsOrRatios - Nombre de parts égales ou tableau de poids.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number[]} Tableau des montants répartis.
     *
     * @example <caption>Exemple 1 : Répartition en 3 parts égales</caption>
     * console.log(NAmount.allocate(100, 3)); // [33.34, 33.33, 33.33]
     *
     * @example <caption>Exemple 2 : Répartition par ratios</caption>
     * console.log(NAmount.allocate(250, [50, 30, 20])); // [125, 75, 50]
     */
    static allocate(amount, partsOrRatios, decimals = 2) {
        const totalMinor = this.toMinorUnits(amount, decimals);
        let ratios = [];

        if (typeof partsOrRatios === 'number' && partsOrRatios > 0) {
            ratios = Array(Math.trunc(partsOrRatios)).fill(1);
        } else if (Array.isArray(partsOrRatios) && partsOrRatios.length > 0) {
            ratios = partsOrRatios.map((r) => Math.max(0, Number(r) || 0));
        } else {
            NLog.warn('NAmount.allocate: Paramètre partsOrRatios invalide.', {
                code: 'WARN_ALLOCATE_INVALID_PARAM',
                partsOrRatios
            });
            return [];
        }

        const totalRatio = ratios.reduce((acc, r) => acc + r, 0);
        if (totalRatio <= 0) {
            NLog.warn('NAmount.allocate: Somme des ratios nulle ou négative.', {
                code: 'WARN_ALLOCATE_ZERO_RATIO',
                ratios
            });
            return ratios.map(() => 0);
        }

        let remainder = totalMinor;
        const shares = ratios.map((ratio) => {
            const share = Math.trunc((totalMinor * ratio) / totalRatio);
            remainder -= share;
            return share;
        });

        const step = remainder >= 0 ? 1 : -1;
        let i = 0;
        while (remainder !== 0) {
            shares[i % shares.length] += step;
            remainder -= step;
            i++;
        }

        return shares.map((s) => this.fromMinorUnits(s, decimals));
    }

    // =========================================================================
    // Méthodes publiques — Taxes (TVA / HT / TTC), Remises & Marges
    // =========================================================================

    /**
     * Calcule le montant de la taxe sur un montant hors taxe (HT).
     *
     * @static
     * @method taxAmount
     * @param {number|string} amountHT - Montant Hors Taxes (HT).
     * @param {number|string} taxRate - Taux de taxe en pourcentage.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Montant de la taxe.
     *
     * @example <caption>Exemple 1 : TVA à 20% sur 150 € HT</caption>
     * console.log(NAmount.taxAmount(150, 20)); // 30
     *
     * @example <caption>Exemple 2 : TVA à 18% sans décimale</caption>
     * console.log(NAmount.taxAmount(10000, 18, 0)); // 1800
     */
    static taxAmount(amountHT, taxRate, decimals = 2) {
        const ht = this.parse(amountHT, 0);
        const rate = this.parse(taxRate, 0);
        return this.#round((ht * rate) / 100, decimals);
    }

    /**
     * Ajoute une taxe à un montant HT pour obtenir le montant TTC.
     *
     * @static
     * @method addTax
     * @param {number|string} amountHT - Montant Hors Taxes (HT).
     * @param {number|string} taxRate - Taux de taxe en pourcentage.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Montant Toutes Taxes Comprises (TTC).
     *
     * @example <caption>Exemple 1 : Calculer le TTC à 20%</caption>
     * console.log(NAmount.addTax(100, 20)); // 120
     *
     * @example <caption>Exemple 2 : Calculer le TTC à 18%</caption>
     * console.log(NAmount.addTax(50000, 18, 0)); // 59000
     */
    static addTax(amountHT, taxRate, decimals = 2) {
        const ht = this.parse(amountHT, 0);
        const tax = this.taxAmount(ht, taxRate, decimals);
        return this.add(ht, tax, decimals);
    }

    /**
     * Extrait le montant HT et la taxe à partir d'un montant TTC.
     *
     * @static
     * @method extractTax
     * @param {number|string} amountTTC - Montant Toutes Taxes Comprises (TTC).
     * @param {number|string} taxRate - Taux de taxe en pourcentage.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {{ ht: number, tax: number, ttc: number }} Détail `ht`, `tax` et `ttc`.
     *
     * @example <caption>Exemple 1 : Extraire HT et TVA à 20%</caption>
     * console.log(NAmount.extractTax(120, 20)); // { ht: 100, tax: 20, ttc: 120 }
     *
     * @example <caption>Exemple 2 : Extraire HT et TVA à 18%</caption>
     * console.log(NAmount.extractTax(118, 18)); // { ht: 100, tax: 18, ttc: 118 }
     */
    static extractTax(amountTTC, taxRate, decimals = 2) {
        const ttc = this.#round(this.parse(amountTTC, 0), decimals);
        const rate = this.parse(taxRate, 0);
        const divisor = 1 + rate / 100;
        if (divisor === 0) {
            NLog.warn('NAmount.extractTax: Taux de taxe entraînant une division par zéro (-100%).', {
                code: 'WARN_TAX_RATE_INVALID',
                taxRate
            });
            return { ht: 0, tax: ttc, ttc };
        }
        const ht = this.#round(ttc / divisor, decimals);
        const tax = this.subtract(ttc, ht, decimals);
        return { ht, tax, ttc };
    }

    /**
     * Applique un pourcentage de remise sur un montant.
     *
     * @static
     * @method applyDiscount
     * @param {number|string} amount - Montant initial.
     * @param {number|string} discountPercent - Pourcentage de remise.
     * @param {number} [decimals=2] - Précision décimale.
     * @returns {number} Montant net après remise.
     *
     * @example <caption>Exemple 1 : Remise de 15%</caption>
     * console.log(NAmount.applyDiscount(200, 15)); // 170
     *
     * @example <caption>Exemple 2 : Remise de 25%</caption>
     * console.log(NAmount.applyDiscount(99.90, 25)); // 74.93
     */
    static applyDiscount(amount, discountPercent, decimals = 2) {
        const base = this.#round(this.parse(amount, 0), decimals);
        const rate = this.parse(discountPercent, 0);
        return this.#round((base * (100 - rate)) / 100, decimals);
    }

    /**
     * Convertit un montant selon un taux de change.
     *
     * @static
     * @method convert
     * @param {number|string} amount - Montant source.
     * @param {number|string} exchangeRate - Taux de change.
     * @param {number} [decimals=2] - Précision décimale cible.
     * @returns {number} Montant converti.
     *
     * @example <caption>Exemple 1 : Convertir EUR vers XOF</caption>
     * console.log(NAmount.convert(100, 655.957, 0)); // 65596
     *
     * @example <caption>Exemple 2 : Convertir USD vers EUR</caption>
     * console.log(NAmount.convert(250, 0.92, 2)); // 230
     */
    static convert(amount, exchangeRate, decimals = 2) {
        return this.multiply(amount, exchangeRate, decimals);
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
     * @param {Object|string} [options={}] - Options de formatage.
     * @param {number} [options.decimals] - Nombre de décimales.
     * @param {string} [options.thousandsSeparator=' '] - Séparateur des milliers.
     * @param {string} [options.decimalSeparator=','] - Séparateur décimal.
     * @param {'after'|'before'} [options.symbolPosition='after'] - Position du symbole de devise.
     * @param {boolean} [options.showPlusSign=false] - Affiche `'+'` devant les montants positifs si `true`.
     * @returns {string} Montant formaté, ou `''` si le montant est invalide.
     *
     * @example <caption>Exemple 1 : Formatage en Euros et Francs CFA</caption>
     * console.log(NAmount.format(1250.5, 'EUR')); // '1 250,50 €'
     * console.log(NAmount.format(75000, 'XOF'));  // '75 000 FCFA'
     *
     * @example <caption>Exemple 2 : Formatage personnalisé en Dollars</caption>
     * console.log(NAmount.format(1250.5, 'USD', {
     *     thousandsSeparator: ',',
     *     decimalSeparator: '.',
     *     symbolPosition: 'before'
     * })); // '$1,250.50'
     */
    static format(amount, currency = '', options = {}) {
        const num = this.parse(amount, null);
        if (num === null) {
            NLog.warn('NAmount.format: Montant non convertible fourni.', {
                code: 'WARN_FORMAT_INVALID_AMOUNT',
                amount
            });
            return '';
        }

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const upperCurr = typeof currency === 'string' ? currency.trim().toUpperCase() : '';
        const isZeroDecimalCurrency = upperCurr === 'XOF' || upperCurr === 'XAF' || upperCurr === 'JPY' || upperCurr === 'FCFA';
        const optDecimals = NJson.get(opts, 'decimals');
        const decimals = optDecimals !== undefined
            ? Math.max(0, Math.trunc(optDecimals))
            : (isZeroDecimalCurrency ? 0 : 2);

        const thousandsSeparator = NJson.getString(opts, 'thousandsSeparator', ' ');
        const decimalSeparator = NJson.getString(opts, 'decimalSeparator', ',');
        const symbolPosition = NJson.getString(opts, 'symbolPosition', 'after');
        const showPlusSign = NJson.get(opts, 'showPlusSign', false) === true;

        const rounded = this.#round(num, decimals);
        const isNeg = rounded < 0;
        const absFixed = Math.abs(rounded).toFixed(decimals);
        const [intPart, decPart] = absFixed.split('.');

        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator);
        const sign = isNeg ? '-' : (showPlusSign && rounded > 0 ? '+' : '');
        const numberStr = decPart !== undefined ? `${formattedInt}${decimalSeparator}${decPart}` : formattedInt;

        const symbol = this.#resolveCurrencySymbol(currency);
        if (!symbol) {
            return `${sign}${numberStr}`;
        }

        if (symbolPosition === 'before') {
            return `${sign}${symbol}${numberStr}`;
        }
        return `${sign}${numberStr} ${symbol}`;
    }
}

export default NAmount;

