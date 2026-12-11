/**
 * @file NNumber.js
 * @module @nlib/js-backend/utils/NNumber
 * @description Classe utilitaire statique pour la validation, la conversion, le calcul et le formatage des nombres.
 */

/**
 * @class NNumber
 * @classdesc Utilitaire statique de validation, calcul et formatage des nombres.
 *
 * @example <caption>Exemple 1 : Validation, arrondi et bornage</caption>
 * console.log(NNumber.isNumeric('42.5'));  // true
 * console.log(NNumber.round(3.14159, 2));  // 3.14
 * console.log(NNumber.clamp(150, 0, 100)); // 100
 *
 * @example <caption>Exemple 2 : Formatage de nombres et tailles de fichiers</caption>
 * console.log(NNumber.format(1250000.5, { decimals: 2 })); // '1 250 000,50'
 * console.log(NNumber.formatBytes(1048576));               // '1 Mo'
 *
 * @example <caption>Exemple 3 : Pourcentages et statistiques</caption>
 * console.log(NNumber.percentage(25, 200));   // 12.5
 * console.log(NNumber.sum([10, 20, 30]));     // 60
 * console.log(NNumber.average([10, 20, 30])); // 20
 */
export class NNumber {

    // =========================================================================
    // Méthodes publiques — Vérifications & Comparaisons (Validation)
    // =========================================================================

    /**
     * Vérifie si une valeur est un nombre fini.
     *
     * @static
     * @method isNumber
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un nombre fini, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombres valides</caption>
     * console.log(NNumber.isNumber(42));    // true
     * console.log(NNumber.isNumber(-3.14)); // true
     *
     * @example <caption>Exemple 2 : Chaînes, NaN et Infinity</caption>
     * console.log(NNumber.isNumber('42'));     // false
     * console.log(NNumber.isNumber(NaN));      // false
     * console.log(NNumber.isNumber(Infinity)); // false
     */
    static isNumber(value) {
        return typeof value === 'number' && Number.isFinite(value);
    }

    /**
     * Vérifie si une valeur est un nombre ou une chaîne numérique valide.
     *
     * @static
     * @method isNumeric
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si la valeur est numérique, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombres et chaînes numériques</caption>
     * console.log(NNumber.isNumeric(100));     // true
     * console.log(NNumber.isNumeric('42.75')); // true
     *
     * @example <caption>Exemple 2 : Valeurs non numériques</caption>
     * console.log(NNumber.isNumeric('abc')); // false
     * console.log(NNumber.isNumeric(''));    // false
     * console.log(NNumber.isNumeric(null));  // false
     */
    static isNumeric(value) {
        if (this.isNumber(value)) {
            return true;
        }
        if (typeof value !== 'string') {
            return false;
        }
        const trimmed = value.trim();
        if (trimmed.length === 0) {
            return false;
        }
        return Number.isFinite(Number(trimmed));
    }

    /**
     * Vérifie si une valeur est un nombre entier.
     *
     * @static
     * @method isInteger
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un entier, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre entier</caption>
     * console.log(NNumber.isInteger(25));  // true
     * console.log(NNumber.isInteger(-10)); // true
     *
     * @example <caption>Exemple 2 : Nombre décimal ou chaîne</caption>
     * console.log(NNumber.isInteger(25.5)); // false
     * console.log(NNumber.isInteger('25')); // false
     */
    static isInteger(value) {
        return Number.isInteger(value);
    }

    /**
     * Vérifie si une valeur est un nombre décimal non entier.
     *
     * @static
     * @method isFloat
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un nombre décimal, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre décimal</caption>
     * console.log(NNumber.isFloat(3.14)); // true
     *
     * @example <caption>Exemple 2 : Nombre entier</caption>
     * console.log(NNumber.isFloat(10));   // false
     * console.log(NNumber.isFloat(10.0)); // false
     */
    static isFloat(value) {
        return this.isNumber(value) && !Number.isInteger(value);
    }

    /**
     * Vérifie si un nombre est pair.
     *
     * @static
     * @method isEven
     * @param {number} value - Nombre à tester.
     * @returns {boolean} `true` si le nombre est pair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre pair</caption>
     * console.log(NNumber.isEven(4)); // true
     * console.log(NNumber.isEven(0)); // true
     *
     * @example <caption>Exemple 2 : Nombre impair</caption>
     * console.log(NNumber.isEven(7)); // false
     */
    static isEven(value) {
        return this.isInteger(value) && value % 2 === 0;
    }

    /**
     * Vérifie si un nombre est impair.
     *
     * @static
     * @method isOdd
     * @param {number} value - Nombre à tester.
     * @returns {boolean} `true` si le nombre est impair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre impair</caption>
     * console.log(NNumber.isOdd(3));  // true
     * console.log(NNumber.isOdd(-5)); // true
     *
     * @example <caption>Exemple 2 : Nombre pair</caption>
     * console.log(NNumber.isOdd(8)); // false
     */
    static isOdd(value) {
        return this.isInteger(value) && Math.abs(value % 2) === 1;
    }

    /**
     * Vérifie si un nombre est positif.
     *
     * @static
     * @method isPositive
     * @param {number} value - Nombre à tester.
     * @param {boolean} [includeZero=false] - Considère `0` comme positif si `true`.
     * @returns {boolean} `true` si le nombre est positif, sinon `false`.
     *
     * @example <caption>Exemple 1 : Strictement positif</caption>
     * console.log(NNumber.isPositive(10)); // true
     * console.log(NNumber.isPositive(0));  // false
     *
     * @example <caption>Exemple 2 : Positif ou nul</caption>
     * console.log(NNumber.isPositive(0, true)); // true
     */
    static isPositive(value, includeZero = false) {
        if (!this.isNumber(value)) {
            return false;
        }
        return includeZero ? value >= 0 : value > 0;
    }

    /**
     * Vérifie si un nombre est négatif.
     *
     * @static
     * @method isNegative
     * @param {number} value - Nombre à tester.
     * @param {boolean} [includeZero=false] - Considère `0` comme négatif si `true`.
     * @returns {boolean} `true` si le nombre est négatif, sinon `false`.
     *
     * @example <caption>Exemple 1 : Strictement négatif</caption>
     * console.log(NNumber.isNegative(-5)); // true
     * console.log(NNumber.isNegative(0));  // false
     *
     * @example <caption>Exemple 2 : Négatif ou nul</caption>
     * console.log(NNumber.isNegative(0, true)); // true
     */
    static isNegative(value, includeZero = false) {
        if (!this.isNumber(value)) {
            return false;
        }
        return includeZero ? value <= 0 : value < 0;
    }

    /**
     * Vérifie si un nombre est compris entre `min` et `max`.
     *
     * @static
     * @method isBetween
     * @param {number} value - Nombre à tester.
     * @param {number} min - Borne inférieure.
     * @param {number} max - Borne supérieure.
     * @param {boolean} [inclusive=true] - Inclut les bornes si `true`.
     * @returns {boolean} `true` si `value` est dans l'intervalle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Intervalle inclusif</caption>
     * console.log(NNumber.isBetween(10, 10, 20)); // true
     *
     * @example <caption>Exemple 2 : Intervalle exclusif</caption>
     * console.log(NNumber.isBetween(10, 10, 20, false)); // false
     * console.log(NNumber.isBetween(15, 10, 20, false)); // true
     */
    static isBetween(value, min, max, inclusive = true) {
        if (!this.isNumber(value) || !this.isNumber(min) || !this.isNumber(max)) {
            return false;
        }
        const lower = Math.min(min, max);
        const upper = Math.max(min, max);
        return inclusive
            ? value >= lower && value <= upper
            : value > lower && value < upper;
    }

    /**
     * Compare deux nombres avec une tolérance optionnelle.
     *
     * @static
     * @method equals
     * @param {number} numA - Premier nombre.
     * @param {number} numB - Second nombre.
     * @param {number} [tolerance=0] - Marge d'écart maximale autorisée.
     * @returns {boolean} `true` si les nombres sont égaux à `tolerance` près, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison exacte</caption>
     * console.log(NNumber.equals(42, 42)); // true
     * console.log(NNumber.equals(42, 43)); // false
     *
     * @example <caption>Exemple 2 : Comparaison avec tolérance</caption>
     * console.log(NNumber.equals(0.1 + 0.2, 0.3, 1e-9)); // true
     */
    static equals(numA, numB, tolerance = 0) {
        if (!this.isNumber(numA) || !this.isNumber(numB)) {
            return false;
        }
        const eps = Math.max(0, Number(tolerance) || 0);
        return Math.abs(numA - numB) <= eps;
    }

    // =========================================================================
    // Méthodes publiques — Conversions, Arrondis & Bornage
    // =========================================================================

    /**
     * Convertit une valeur en entier, ou retourne `defaultValue` en cas d'échec.
     *
     * @static
     * @method toInt
     * @param {any} value - Valeur à convertir.
     * @param {number} [defaultValue=0] - Valeur de repli.
     * @param {number} [radix=10] - Base numérique.
     * @returns {number} Entier converti ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Chaîne en entier</caption>
     * console.log(NNumber.toInt('128'));      // 128
     * console.log(NNumber.toInt('invalide')); // 0
     *
     * @example <caption>Exemple 2 : Base hexadécimale</caption>
     * console.log(NNumber.toInt('FF', 0, 16)); // 255
     */
    static toInt(value, defaultValue = 0, radix = 10) {
        if (this.isInteger(value)) {
            return value;
        }
        const parsed = Number.parseInt(String(value ?? '').trim(), radix);
        return Number.isNaN(parsed) ? defaultValue : parsed;
    }

    /**
     * Convertit une valeur en nombre décimal, ou retourne `defaultValue` en cas d'échec.
     *
     * @static
     * @method toFloat
     * @param {any} value - Valeur à convertir.
     * @param {number} [defaultValue=0] - Valeur de repli.
     * @returns {number} Nombre décimal ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Point ou virgule</caption>
     * console.log(NNumber.toFloat('12.75')); // 12.75
     * console.log(NNumber.toFloat('12,75')); // 12.75
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * console.log(NNumber.toFloat('erreur', -1)); // -1
     */
    static toFloat(value, defaultValue = 0) {
        if (this.isNumber(value)) {
            return value;
        }
        const normalized = String(value ?? '').trim().replace(',', '.');
        const parsed = Number.parseFloat(normalized);
        return Number.isNaN(parsed) ? defaultValue : parsed;
    }

    /**
     * Contraint un nombre dans l'intervalle `[min, max]`.
     *
     * @static
     * @method clamp
     * @param {number} value - Nombre à borner.
     * @param {number} min - Borne minimale.
     * @param {number} max - Borne maximale.
     * @returns {number} Nombre borné entre `min` et `max`.
     *
     * @example <caption>Exemple 1 : Bornage entre 0 et 100</caption>
     * console.log(NNumber.clamp(120, 0, 100)); // 100
     * console.log(NNumber.clamp(-15, 0, 100)); // 0
     *
     * @example <caption>Exemple 2 : Valeur déjà dans l'intervalle</caption>
     * console.log(NNumber.clamp(45, 0, 100)); // 45
     */
    static clamp(value, min, max) {
        const lower = Math.min(min, max);
        const upper = Math.max(min, max);
        return Math.min(Math.max(Number(value) || 0, lower), upper);
    }

    /**
     * Arrondit un nombre au plus proche selon le nombre de décimales.
     *
     * @static
     * @method round
     * @param {number} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales.
     * @returns {number} Nombre arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à l'entier</caption>
     * console.log(NNumber.round(4.6)); // 5
     *
     * @example <caption>Exemple 2 : Arrondi à 2 décimales</caption>
     * console.log(NNumber.round(19.995, 2)); // 20
     * console.log(NNumber.round(3.14159, 2)); // 3.14
     */
    static round(value, decimals = 0) {
        const num = Number(value);
        if (!Number.isFinite(num)) {
            return 0;
        }
        const dec = Math.max(0, Math.floor(Number(decimals) || 0));
        const factor = 10 ** dec;
        const eps = num >= 0 ? Number.EPSILON : -Number.EPSILON;
        return Math.round((num + eps) * factor) / factor;
    }

    /**
     * Arrondit un nombre à l'inférieur selon le nombre de décimales.
     *
     * @static
     * @method floor
     * @param {number} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales.
     * @returns {number} Nombre arrondi à l'inférieur.
     *
     * @example <caption>Exemple 1 : Entier inférieur</caption>
     * console.log(NNumber.floor(4.9)); // 4
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * console.log(NNumber.floor(3.149, 2)); // 3.14
     */
    static floor(value, decimals = 0) {
        const dec = Math.max(0, Math.floor(Number(decimals) || 0));
        const factor = 10 ** dec;
        return Math.floor(Number(value) * factor) / factor;
    }

    /**
     * Arrondit un nombre au supérieur selon le nombre de décimales.
     *
     * @static
     * @method ceil
     * @param {number} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales.
     * @returns {number} Nombre arrondi au supérieur.
     *
     * @example <caption>Exemple 1 : Entier supérieur</caption>
     * console.log(NNumber.ceil(4.1)); // 5
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * console.log(NNumber.ceil(3.141, 2)); // 3.15
     */
    static ceil(value, decimals = 0) {
        const dec = Math.max(0, Math.floor(Number(decimals) || 0));
        const factor = 10 ** dec;
        return Math.ceil(Number(value) * factor) / factor;
    }

    // =========================================================================
    // Méthodes publiques — Calculs, Pourcentages, Aléatoire & Statistiques
    // =========================================================================

    /**
     * Calcule le pourcentage de `part` par rapport à `total`.
     *
     * @static
     * @method percentage
     * @param {number} part - Valeur partielle.
     * @param {number} total - Valeur totale.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Pourcentage calculé, ou `0` si `total` est nul.
     *
     * @example <caption>Exemple 1 : Taux de réussite</caption>
     * console.log(NNumber.percentage(45, 60)); // 75
     *
     * @example <caption>Exemple 2 : Total nul</caption>
     * console.log(NNumber.percentage(10, 0)); // 0
     */
    static percentage(part, total, decimals = 2) {
        const t = Number(total);
        if (!t) {
            return 0;
        }
        return this.round((Number(part) / t) * 100, decimals);
    }

    /**
     * Calcule la valeur correspondant à `percent` % de `total`.
     *
     * @static
     * @method percentageOf
     * @param {number} percent - Pourcentage à appliquer.
     * @param {number} total - Valeur de base.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Valeur calculée.
     *
     * @example <caption>Exemple 1 : Remise de 15% sur 200</caption>
     * console.log(NNumber.percentageOf(15, 200)); // 30
     *
     * @example <caption>Exemple 2 : Taxe de 18% sur 15 000</caption>
     * console.log(NNumber.percentageOf(18, 15000)); // 2700
     */
    static percentageOf(percent, total, decimals = 2) {
        return this.round((Number(percent) / 100) * Number(total), decimals);
    }

    /**
     * Calcule la somme des nombres d'un tableau.
     *
     * @static
     * @method sum
     * @param {number[]} [numbers=[]] - Tableau de nombres.
     * @returns {number} Somme totale.
     *
     * @example <caption>Exemple 1 : Somme d'une liste</caption>
     * console.log(NNumber.sum([100, 250, 50])); // 400
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NNumber.sum([])); // 0
     */
    static sum(numbers = []) {
        if (!Array.isArray(numbers) || numbers.length === 0) {
            return 0;
        }
        return numbers.reduce((acc, val) => acc + (Number(val) || 0), 0);
    }

    /**
     * Calcule la moyenne arithmétique d'un tableau de nombres.
     *
     * @static
     * @method average
     * @param {number[]} [numbers=[]] - Tableau de nombres.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Moyenne calculée.
     *
     * @example <caption>Exemple 1 : Moyenne exacte</caption>
     * console.log(NNumber.average([12, 15, 18])); // 15
     *
     * @example <caption>Exemple 2 : Moyenne arrondie</caption>
     * console.log(NNumber.average([10, 11, 13], 2)); // 11.33
     */
    static average(numbers = [], decimals = 2) {
        if (!Array.isArray(numbers) || numbers.length === 0) {
            return 0;
        }
        return this.round(this.sum(numbers) / numbers.length, decimals);
    }

    /**
     * Retourne la plus petite valeur d'un tableau de nombres.
     *
     * @static
     * @method min
     * @param {number[]} [numbers=[]] - Tableau de nombres.
     * @returns {number|null} Valeur minimale, ou `null` si vide.
     *
     * @example <caption>Exemple 1 : Minimum d'un tableau</caption>
     * console.log(NNumber.min([45, 12, 89, 3])); // 3
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NNumber.min([])); // null
     */
    static min(numbers = []) {
        if (!Array.isArray(numbers) || numbers.length === 0) {
            return null;
        }
        let result = null;
        for (let i = 0; i < numbers.length; i++) {
            const n = Number(numbers[i]);
            if (Number.isFinite(n) && (result === null || n < result)) {
                result = n;
            }
        }
        return result;
    }

    /**
     * Retourne la plus grande valeur d'un tableau de nombres.
     *
     * @static
     * @method max
     * @param {number[]} [numbers=[]] - Tableau de nombres.
     * @returns {number|null} Valeur maximale, ou `null` si vide.
     *
     * @example <caption>Exemple 1 : Maximum d'un tableau</caption>
     * console.log(NNumber.max([45, 12, 89, 3])); // 89
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NNumber.max([])); // null
     */
    static max(numbers = []) {
        if (!Array.isArray(numbers) || numbers.length === 0) {
            return null;
        }
        let result = null;
        for (let i = 0; i < numbers.length; i++) {
            const n = Number(numbers[i]);
            if (Number.isFinite(n) && (result === null || n > result)) {
                result = n;
            }
        }
        return result;
    }

    /**
     * Génère un entier aléatoire entre `min` et `max` inclus.
     *
     * @static
     * @method randomInt
     * @param {number} [min=0] - Borne minimale.
     * @param {number} [max=100] - Borne maximale.
     * @returns {number} Entier aléatoire.
     *
     * @example <caption>Exemple 1 : Dé à 6 faces</caption>
     * const de = NNumber.randomInt(1, 6);
     * console.log(NNumber.isBetween(de, 1, 6)); // true
     *
     * @example <caption>Exemple 2 : Valeurs par défaut</caption>
     * console.log(NNumber.isInteger(NNumber.randomInt())); // true
     */
    static randomInt(min = 0, max = 100) {
        const lower = Math.ceil(Math.min(min, max));
        const upper = Math.floor(Math.max(min, max));
        return Math.floor(Math.random() * (upper - lower + 1)) + lower;
    }

    /**
     * Génère un nombre décimal aléatoire entre `min` et `max`.
     *
     * @static
     * @method randomFloat
     * @param {number} [min=0] - Borne minimale.
     * @param {number} [max=1] - Borne maximale.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Nombre décimal aléatoire.
     *
     * @example <caption>Exemple 1 : Entre 0 et 1</caption>
     * const val = NNumber.randomFloat();
     * console.log(NNumber.isBetween(val, 0, 1)); // true
     *
     * @example <caption>Exemple 2 : Entre 10 et 50</caption>
     * const prix = NNumber.randomFloat(10, 50, 2);
     * console.log(NNumber.isBetween(prix, 10, 50)); // true
     */
    static randomFloat(min = 0, max = 1, decimals = 2) {
        const lower = Math.min(min, max);
        const upper = Math.max(min, max);
        const raw = Math.random() * (upper - lower) + lower;
        return this.round(raw, decimals);
    }

    // =========================================================================
    // Méthodes publiques — Formatage (Formatting)
    // =========================================================================

    /**
     * Formate un nombre avec séparateurs de milliers et décimales.
     *
     * @static
     * @method format
     * @param {number|string} value - Nombre à formater.
     * @param {Object|string} [options={}] - Options de formatage.
     * @param {number} [options.decimals=0] - Nombre de décimales.
     * @param {string} [options.thousandsSeparator=' '] - Séparateur des milliers.
     * @param {string} [options.decimalSeparator=','] - Séparateur décimal.
     * @returns {string} Nombre formaté.
     *
     * @example <caption>Exemple 1 : Entier avec espaces</caption>
     * console.log(NNumber.format(1250000)); // '1 250 000'
     *
     * @example <caption>Exemple 2 : Décimales et séparateurs personnalisés</caption>
     * console.log(NNumber.format(1250000.5, { decimals: 2 })); // '1 250 000,50'
     * console.log(NNumber.format(1250000.5, {
     *     decimals: 2,
     *     thousandsSeparator: ',',
     *     decimalSeparator: '.'
     * })); // '1,250,000.50'
     */
    static format(value, options = {}) {
        let opts = {};
        if (typeof options === 'string') {
            try {
                const parsed = JSON.parse(options);
                opts = parsed && typeof parsed === 'object' ? parsed : {};
            } catch {
                opts = {};
            }
        } else if (options && typeof options === 'object') {
            opts = options;
        }
        const rawDec = Number(opts?.decimals);
        const dec = Math.min(100, Math.max(0, Number.isFinite(rawDec) ? Math.floor(rawDec) : 0));
        const thousandsSep = typeof opts?.thousandsSeparator === 'string' ? opts.thousandsSeparator : ' ';
        const decimalSep = typeof opts?.decimalSeparator === 'string' ? opts.decimalSeparator : ',';

        const num = this.toFloat(value, 0);
        const isNeg = num < 0;
        const fixed = Math.abs(num).toFixed(dec);
        const [intPart, decPart] = fixed.split('.');

        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSep);
        const result = dec > 0 ? `${formattedInt}${decimalSep}${decPart}` : formattedInt;

        return isNeg ? `-${result}` : result;
    }

    /**
     * Formate une taille en octets vers une unité lisible (`o`, `Ko`, `Mo`, `Go`, `To`, `Po`).
     *
     * @static
     * @method formatBytes
     * @param {number} bytes - Taille en octets.
     * @param {number} [decimals=2] - Nombre maximal de décimales.
     * @returns {string} Taille formatée avec son unité.
     *
     * @example <caption>Exemple 1 : Conversion en Ko et Mo</caption>
     * console.log(NNumber.formatBytes(1024));    // '1 Ko'
     * console.log(NNumber.formatBytes(1572864)); // '1.5 Mo'
     *
     * @example <caption>Exemple 2 : Taille nulle</caption>
     * console.log(NNumber.formatBytes(0)); // '0 o'
     */
    static formatBytes(bytes, decimals = 2) {
        const b = Number(bytes) || 0;
        if (b <= 0) {
            return '0 o';
        }
        const units = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];
        const k = 1024;
        const i = Math.min(Math.floor(Math.log(b) / Math.log(k)), units.length - 1);
        const value = this.round(b / (k ** i), decimals);
        return `${value} ${units[i]}`;
    }

    /**
     * Complète un entier avec des zéros en tête jusqu'à la longueur spécifiée.
     *
     * @static
     * @method pad
     * @param {number|string} value - Nombre à compléter.
     * @param {number} [length=2] - Longueur minimale souhaitée.
     * @returns {string} Chaîne complétée avec des zéros.
     *
     * @example <caption>Exemple 1 : Sur 2 chiffres</caption>
     * console.log(NNumber.pad(7)); // '07'
     *
     * @example <caption>Exemple 2 : Sur 5 chiffres</caption>
     * console.log(NNumber.pad(42, 5)); // '00042'
     */
    static pad(value, length = 2) {
        const num = this.toInt(value, 0);
        const sign = num < 0 ? '-' : '';
        const digits = String(Math.abs(num)).padStart(Math.max(1, Math.floor(Number(length) || 2)), '0');
        return `${sign}${digits}`;
    }
}

export default NNumber;

