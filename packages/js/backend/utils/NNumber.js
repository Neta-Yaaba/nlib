/**
 * @file NNumber.js
 * @module @nlib/js-backend/utils/NNumber
 * @description Classe utilitaire statique pour la validation, la conversion, le calcul et le formatage des nombres.
 */

/**
 * @class NNumber
 * @classdesc Utilitaire statique de validation, conversion, calcul et formatage des nombres. Les chaînes acceptent la notation française (`'1 250,75'`) et anglaise (`'1,250.75'`). Les arrondis portent sur la valeur décimale exacte. Les méthodes ne lèvent jamais d'exception.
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
    // Propriétés privées internes
    // =========================================================================

    /**
     * Nombre maximal de décimales pris en charge.
     * @type {number}
     * @private
     */
    static #MAX_DECIMALS = 100;

    /**
     * Nombre maximal de valeurs distinctes produites par `randomInt` (2^32).
     * @type {number}
     * @private
     */
    static #MAX_SPAN = 4294967296;

    /**
     * Longueur maximale produite par `pad`.
     * @type {number}
     * @private
     */
    static #MAX_PAD = 1000;

    /**
     * Motif d'un nombre décimal écrit avec un point, signe et exposant optionnels.
     * @type {RegExp}
     * @private
     */
    static #DECIMAL_PATTERN = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

    /**
     * Unités utilisées par `formatBytes`, de l'octet au pétaoctet.
     * @type {string[]}
     * @private
     */
    static #UNITS = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];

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
     */
    static isNumber(value) {
        return typeof value === 'number' && Number.isFinite(value);
    }

    /**
     * Vérifie si une valeur est un nombre fini ou une chaîne décimale valide. Les chaînes acceptent les mêmes formes que `toFloat` ; les écritures hexadécimales (`'0xFF'`) sont refusées.
     *
     * @static
     * @method isNumeric
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si la valeur est numérique, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombres et chaînes numériques</caption>
     * console.log(NNumber.isNumeric(100));     // true
     * console.log(NNumber.isNumeric('42,75')); // true
     *
     * @example <caption>Exemple 2 : Valeurs non numériques</caption>
     * console.log(NNumber.isNumeric('0xFF')); // false
     * console.log(NNumber.isNumeric('12abc')); // false
     */
    static isNumeric(value) {
        if (NNumber.isNumber(value)) {
            return true;
        }
        return typeof value === 'string' && NNumber.#parseDecimal(value) !== null;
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
        return NNumber.isNumber(value) && !Number.isInteger(value);
    }

    /**
     * Vérifie si un nombre est pair.
     *
     * @static
     * @method isEven
     * @param {number} value - Nombre à tester.
     * @returns {boolean} `true` si le nombre est un entier pair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre pair</caption>
     * console.log(NNumber.isEven(4)); // true
     * console.log(NNumber.isEven(0)); // true
     *
     * @example <caption>Exemple 2 : Nombre impair ou décimal</caption>
     * console.log(NNumber.isEven(7));   // false
     * console.log(NNumber.isEven(4.5)); // false
     */
    static isEven(value) {
        return NNumber.isInteger(value) && value % 2 === 0;
    }

    /**
     * Vérifie si un nombre est impair.
     *
     * @static
     * @method isOdd
     * @param {number} value - Nombre à tester.
     * @returns {boolean} `true` si le nombre est un entier impair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre impair</caption>
     * console.log(NNumber.isOdd(3));  // true
     * console.log(NNumber.isOdd(-5)); // true
     *
     * @example <caption>Exemple 2 : Nombre pair ou décimal</caption>
     * console.log(NNumber.isOdd(8));   // false
     * console.log(NNumber.isOdd(3.5)); // false
     */
    static isOdd(value) {
        return NNumber.isInteger(value) && Math.abs(value % 2) === 1;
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
        if (!NNumber.isNumber(value)) {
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
        if (!NNumber.isNumber(value)) {
            return false;
        }
        return includeZero ? value <= 0 : value < 0;
    }

    /**
     * Vérifie si un nombre est compris entre `min` et `max`. Si `min` est supérieur à `max`, les bornes sont échangées.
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
        if (!NNumber.isNumber(value) || !NNumber.isNumber(min) || !NNumber.isNumber(max)) {
            return false;
        }
        const lower = Math.min(min, max);
        const upper = Math.max(min, max);
        return inclusive
            ? value >= lower && value <= upper
            : value > lower && value < upper;
    }

    /**
     * Compare deux nombres avec une tolérance optionnelle. Deux infinis de même signe sont égaux ; `NaN` n'est égal à rien.
     *
     * @static
     * @method equals
     * @param {number} numA - Premier nombre.
     * @param {number} numB - Second nombre.
     * @param {number} [tolerance=0] - Écart maximal autorisé (fini et positif ; sinon `0`).
     * @returns {boolean} `true` si les nombres sont égaux à `tolerance` près, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison exacte</caption>
     * console.log(NNumber.equals(42, 42)); // true
     * console.log(NNumber.equals(42, 43)); // false
     *
     * @example <caption>Exemple 2 : Comparaison avec tolérance</caption>
     * console.log(NNumber.equals(0.1 + 0.2, 0.3, 1e-9)); // true
     * console.log(NNumber.equals(Infinity, Infinity));   // true
     */
    static equals(numA, numB, tolerance = 0) {
        if (typeof numA !== 'number' || typeof numB !== 'number') {
            return false;
        }
        if (numA === numB) {
            return true;
        }
        if (!Number.isFinite(numA) || !Number.isFinite(numB)) {
            return false;
        }
        const eps = Math.max(0, NNumber.toFloat(tolerance, 0));
        return Math.abs(numA - numB) <= eps;
    }

    // =========================================================================
    // Méthodes publiques — Conversions, Arrondis & Bornage
    // =========================================================================

    /**
     * Convertit une valeur en entier. Le texte doit être entièrement un nombre (`'42px'` est refusé). Un nombre décimal, fini, ou une chaîne décimale valide est tronqué vers zéro. Avec une base différente de 10, le texte doit ne contenir que des chiffres de cette base (`'FF'` en base 16, `'0xFF'` refusé). Retourne `defaultValue` dans les autres cas.
     *
     * @static
     * @method toInt
     * @param {any} value - Valeur à convertir.
     * @param {number} [defaultValue=0] - Valeur de repli.
     * @param {number} [radix=10] - Base numérique (entier de 2 à 36) ; autre valeur donne `defaultValue`.
     * @returns {number} Entier converti ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Chaîne en entier</caption>
     * console.log(NNumber.toInt('128'));      // 128
     * console.log(NNumber.toInt('42px', -1)); // -1
     *
     * @example <caption>Exemple 2 : Base hexadécimale</caption>
     * console.log(NNumber.toInt('FF', 0, 16));   // 255
     * console.log(NNumber.toInt('0xFF', 0, 16)); // 0
     */
    static toInt(value, defaultValue = 0, radix = 10) {
        if (NNumber.isNumber(value)) {
            return Math.trunc(value);
        }
        if (typeof value !== 'string') {
            return defaultValue;
        }
        const base = NNumber.toFloat(radix, NaN);
        if (!Number.isInteger(base) || base < 2 || base > 36) {
            return defaultValue;
        }
        const text = value.replace(/[\s  ]/g, '');
        if (base === 10) {
            const parsed = NNumber.#parseDecimal(text);
            return parsed === null ? defaultValue : Math.trunc(parsed);
        }
        const body = text.replace(/^[+-]/, '');
        const valid = body.length > 0 && [...body].every((ch) => parseInt(ch, 36) < base);
        if (!valid) {
            return defaultValue;
        }
        const parsed = Number.parseInt(text, base);
        return Number.isNaN(parsed) ? defaultValue : parsed;
    }

    /**
     * Convertit une valeur en nombre décimal. Les chaînes acceptent l'espace comme séparateur de milliers (`'1 250,75'`), la virgule ou le point comme décimale (`'12,75'`, `'12.75'`) et les deux séparateurs ensemble (`'1.250,5'`, `'1,250.5'`). Une chaîne qui contient du texte en plus (`'12abc'`) ou une écriture hexadécimale (`'0xFF'`) donne `defaultValue`.
     *
     * @static
     * @method toFloat
     * @param {any} value - Valeur à convertir.
     * @param {number} [defaultValue=0] - Valeur de repli.
     * @returns {number} Nombre décimal ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Point, virgule et séparateurs de milliers</caption>
     * console.log(NNumber.toFloat('12.75'));      // 12.75
     * console.log(NNumber.toFloat('1 250,75'));   // 1250.75
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * console.log(NNumber.toFloat('erreur', -1)); // -1
     * console.log(NNumber.toFloat('12abc', -1));  // -1
     */
    static toFloat(value, defaultValue = 0) {
        if (NNumber.isNumber(value)) {
            return value;
        }
        if (typeof value !== 'string') {
            return defaultValue;
        }
        const parsed = NNumber.#parseDecimal(value);
        return parsed === null ? defaultValue : parsed;
    }

    /**
     * Contraint un nombre dans l'intervalle `[min, max]`. Si `min` est supérieur à `max`, les bornes sont échangées. Une valeur non numérique est traitée comme `0`.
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
     * Arrondit au plus proche, moitiés éloignées de zéro, sur la valeur décimale exacte (`8.345` arrondi à 2 décimales donne `8.35`). Une valeur non numérique donne `0`.
     *
     * @static
     * @method round
     * @param {number|string} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales (de 0 à 100).
     * @returns {number} Nombre arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à l'entier</caption>
     * console.log(NNumber.round(4.6)); // 5
     *
     * @example <caption>Exemple 2 : Arrondi à 2 décimales</caption>
     * console.log(NNumber.round(19.995, 2)); // 20
     * console.log(NNumber.round(8.345, 2));  // 8.35
     */
    static round(value, decimals = 0) {
        const num = NNumber.#toFinite(value);
        if (num === null) {
            return 0;
        }
        const dec = NNumber.#decimals(decimals);
        const shifted = NNumber.#shift(Math.abs(num), dec);
        if (!Number.isFinite(shifted)) {
            return num;
        }
        const result = NNumber.#shift(Math.round(shifted), -dec);
        if (result === 0) {
            return 0;
        }
        return num < 0 ? -result : result;
    }

    /**
     * Arrondit à l'inférieur selon le nombre de décimales, sur la valeur décimale exacte. Une valeur non numérique donne `0`.
     *
     * @static
     * @method floor
     * @param {number|string} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales (de 0 à 100).
     * @returns {number} Nombre arrondi à l'inférieur.
     *
     * @example <caption>Exemple 1 : Entier inférieur</caption>
     * console.log(NNumber.floor(4.9)); // 4
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * console.log(NNumber.floor(0.57, 2)); // 0.57
     * console.log(NNumber.floor(3.149, 2)); // 3.14
     */
    static floor(value, decimals = 0) {
        return NNumber.#directedRound(value, decimals, Math.floor);
    }

    /**
     * Arrondit au supérieur selon le nombre de décimales, sur la valeur décimale exacte. Une valeur non numérique donne `0`.
     *
     * @static
     * @method ceil
     * @param {number|string} value - Nombre à arrondir.
     * @param {number} [decimals=0] - Nombre de décimales (de 0 à 100).
     * @returns {number} Nombre arrondi au supérieur.
     *
     * @example <caption>Exemple 1 : Entier supérieur</caption>
     * console.log(NNumber.ceil(4.1)); // 5
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * console.log(NNumber.ceil(3.141, 2)); // 3.15
     * console.log(NNumber.ceil(1.1, 1));   // 1.1
     */
    static ceil(value, decimals = 0) {
        return NNumber.#directedRound(value, decimals, Math.ceil);
    }

    // =========================================================================
    // Méthodes publiques — Calculs, Pourcentages, Aléatoire & Statistiques
    // =========================================================================

    /**
     * Calcule le pourcentage de `part` par rapport à `total`. Retourne `0` si `total` est nul ou si une valeur n'est pas numérique.
     *
     * @static
     * @method percentage
     * @param {number|string} part - Valeur partielle.
     * @param {number|string} total - Valeur totale.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Pourcentage calculé.
     *
     * @example <caption>Exemple 1 : Taux de réussite</caption>
     * console.log(NNumber.percentage(45, 60)); // 75
     *
     * @example <caption>Exemple 2 : Total nul</caption>
     * console.log(NNumber.percentage(10, 0)); // 0
     */
    static percentage(part, total, decimals = 2) {
        const p = NNumber.toFloat(part, NaN);
        const t = NNumber.toFloat(total, NaN);
        if (!Number.isFinite(p) || !Number.isFinite(t) || t === 0) {
            return 0;
        }
        return NNumber.round((p / t) * 100, decimals);
    }

    /**
     * Calcule la valeur correspondant à `percent` % de `total`. Retourne `0` si une valeur n'est pas numérique.
     *
     * @static
     * @method percentageOf
     * @param {number|string} percent - Pourcentage à appliquer.
     * @param {number|string} total - Valeur de base.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Valeur calculée.
     *
     * @example <caption>Exemple 1 : Remise de 15 % sur 200</caption>
     * console.log(NNumber.percentageOf(15, 200)); // 30
     *
     * @example <caption>Exemple 2 : Taxe de 18 % sur 15 000</caption>
     * console.log(NNumber.percentageOf(18, 15000)); // 2700
     */
    static percentageOf(percent, total, decimals = 2) {
        const p = NNumber.toFloat(percent, NaN);
        const t = NNumber.toFloat(total, NaN);
        if (!Number.isFinite(p) || !Number.isFinite(t)) {
            return 0;
        }
        return NNumber.round((p / 100) * t, decimals);
    }

    /**
     * Calcule la somme des valeurs numériques d'un tableau. Les valeurs non numériques (`null`, booléens, texte) sont ignorées.
     *
     * @static
     * @method sum
     * @param {Array<number|string>} [numbers=[]] - Tableau de nombres.
     * @returns {number} Somme des valeurs numériques.
     *
     * @example <caption>Exemple 1 : Somme d'une liste</caption>
     * console.log(NNumber.sum([100, 250, 50])); // 400
     *
     * @example <caption>Exemple 2 : Valeurs non numériques ignorées</caption>
     * console.log(NNumber.sum([10, 'abc', null, '5'])); // 15
     */
    static sum(numbers = []) {
        return NNumber.#validNumbers(numbers).reduce((acc, val) => acc + val, 0);
    }

    /**
     * Calcule la moyenne arithmétique des valeurs numériques d'un tableau. Les valeurs non numériques sont ignorées, et la moyenne se calcule sur les valeurs retenues.
     *
     * @static
     * @method average
     * @param {Array<number|string>} [numbers=[]] - Tableau de nombres.
     * @param {number} [decimals=2] - Nombre de décimales.
     * @returns {number} Moyenne calculée, ou `0` s'il n'y a aucune valeur numérique.
     *
     * @example <caption>Exemple 1 : Moyenne exacte</caption>
     * console.log(NNumber.average([12, 15, 18])); // 15
     *
     * @example <caption>Exemple 2 : Valeur non numérique ignorée</caption>
     * console.log(NNumber.average([10, 11, 13], 2)); // 11.33
     * console.log(NNumber.average([10, 'abc']));     // 10
     */
    static average(numbers = [], decimals = 2) {
        const valid = NNumber.#validNumbers(numbers);
        if (valid.length === 0) {
            return 0;
        }
        return NNumber.round(valid.reduce((acc, val) => acc + val, 0) / valid.length, decimals);
    }

    /**
     * Retourne la plus petite valeur numérique d'un tableau. Les valeurs non numériques sont ignorées.
     *
     * @static
     * @method min
     * @param {Array<number|string>} [numbers=[]] - Tableau de nombres.
     * @returns {number|null} Valeur minimale, ou `null` s'il n'y a aucune valeur numérique.
     *
     * @example <caption>Exemple 1 : Minimum d'un tableau</caption>
     * console.log(NNumber.min([45, 12, 89, 3])); // 3
     *
     * @example <caption>Exemple 2 : Valeurs non numériques ignorées</caption>
     * console.log(NNumber.min([null, 'abc', 7])); // 7
     * console.log(NNumber.min([]));               // null
     */
    static min(numbers = []) {
        const valid = NNumber.#validNumbers(numbers);
        if (valid.length === 0) {
            return null;
        }
        return valid.reduce((acc, val) => (val < acc ? val : acc));
    }

    /**
     * Retourne la plus grande valeur numérique d'un tableau. Les valeurs non numériques sont ignorées.
     *
     * @static
     * @method max
     * @param {Array<number|string>} [numbers=[]] - Tableau de nombres.
     * @returns {number|null} Valeur maximale, ou `null` s'il n'y a aucune valeur numérique.
     *
     * @example <caption>Exemple 1 : Maximum d'un tableau</caption>
     * console.log(NNumber.max([45, 12, 89, 3])); // 89
     *
     * @example <caption>Exemple 2 : Valeurs non numériques ignorées</caption>
     * console.log(NNumber.max([true, 0, '-4'])); // 0
     * console.log(NNumber.max([]));              // null
     */
    static max(numbers = []) {
        const valid = NNumber.#validNumbers(numbers);
        if (valid.length === 0) {
            return null;
        }
        return valid.reduce((acc, val) => (val > acc ? val : acc));
    }

    /**
     * Génère un entier aléatoire entre `min` et `max` inclus, avec `crypto.getRandomValues` lorsqu'il est disponible. Les bornes sont ramenées à des entiers (`ceil` pour `min`, `floor` pour `max`) ; si elles n'encadrent aucun entier, ou si une borne n'est pas finie, la méthode renvoie `0`. L'étendue est limitée à 2^32 valeurs distinctes.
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
     * @example <caption>Exemple 2 : Bornes sans entier disponible</caption>
     * console.log(NNumber.randomInt(1.2, 1.8)); // 0
     */
    static randomInt(min = 0, max = 100) {
        const a = NNumber.#toFinite(min);
        const b = NNumber.#toFinite(max);
        if (a === null || b === null) {
            return 0;
        }
        const lower = Math.ceil(Math.min(a, b));
        const upper = Math.floor(Math.max(a, b));
        if (upper < lower) {
            return 0;
        }
        const span = Math.min(upper - lower, NNumber.#MAX_SPAN - 1);
        return lower + NNumber.#secureRandomIndex(span + 1);
    }

    /**
     * Génère un nombre décimal aléatoire entre `min` et `max` inclus, à la précision `decimals`. Le tirage se fait sur les valeurs de cette précision, donc le résultat reste toujours dans l'intervalle. Si aucune valeur de cette précision n'existe dans l'intervalle, renvoie `0`.
     *
     * @static
     * @method randomFloat
     * @param {number} [min=0] - Borne minimale.
     * @param {number} [max=1] - Borne maximale.
     * @param {number} [decimals=2] - Nombre de décimales (de 0 à 100).
     * @returns {number} Nombre décimal aléatoire.
     *
     * @example <caption>Exemple 1 : Entre 0 et 1</caption>
     * const val = NNumber.randomFloat();
     * console.log(NNumber.isBetween(val, 0, 1)); // true
     *
     * @example <caption>Exemple 2 : Entre 1,001 et 1,002 à 2 décimales</caption>
     * console.log(NNumber.randomFloat(1.001, 1.002, 2)); // 0
     */
    static randomFloat(min = 0, max = 1, decimals = 2) {
        const a = NNumber.#toFinite(min);
        const b = NNumber.#toFinite(max);
        if (a === null || b === null) {
            return 0;
        }
        const dec = NNumber.#decimals(decimals);
        const lowUnits = Math.ceil(NNumber.#shift(Math.min(a, b), dec));
        const highUnits = Math.floor(NNumber.#shift(Math.max(a, b), dec));
        if (!Number.isFinite(lowUnits) || !Number.isFinite(highUnits) || highUnits < lowUnits) {
            return 0;
        }
        const units = NNumber.randomInt(lowUnits, highUnits);
        return NNumber.#shift(units, -dec);
    }

    // =========================================================================
    // Méthodes publiques — Formatage (Formatting)
    // =========================================================================

    /**
     * Formate un nombre avec séparateurs de milliers et décimales. Une valeur non numérique est traitée comme `0`. Les séparateurs sont insérés littéralement, sans interprétation des motifs `$`.
     *
     * @static
     * @method format
     * @param {number|string} value - Nombre à formater.
     * @param {Object|string} [options={}] - Options de formatage (objet ou chaîne JSON).
     * @param {number} [options.decimals=0] - Nombre de décimales (de 0 à 100).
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
        const opts = NNumber.#parseOptions(options);
        const dec = NNumber.#decimals(opts.decimals);
        const thousandsSep = typeof opts.thousandsSeparator === 'string' ? opts.thousandsSeparator : ' ';
        const decimalSep = typeof opts.decimalSeparator === 'string' ? opts.decimalSeparator : ',';

        const num = NNumber.toFloat(value, 0);
        const fixed = NNumber.#formatPlain(Math.abs(num), dec, dec);
        const [intPart, decPart] = fixed.split('.');
        const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, () => thousandsSep);
        const body = dec > 0 ? `${grouped}${decimalSep}${decPart}` : grouped;
        const isZero = /^0(\.0*)?$/.test(fixed);

        return num < 0 && !isZero ? `-${body}` : body;
    }

    /**
     * Formate une taille en octets vers une unité lisible (`o`, `Ko`, `Mo`, `Go`, `To`, `Po`), avec une virgule comme séparateur décimal. Une valeur négative, nulle ou non finie donne `'0 o'`.
     *
     * @static
     * @method formatBytes
     * @param {number|string} bytes - Taille en octets.
     * @param {number} [decimals=2] - Nombre maximal de décimales (de 0 à 100).
     * @returns {string} Taille formatée avec son unité.
     *
     * @example <caption>Exemple 1 : Conversion en Ko et Mo</caption>
     * console.log(NNumber.formatBytes(1024));    // '1 Ko'
     * console.log(NNumber.formatBytes(1572864)); // '1,5 Mo'
     *
     * @example <caption>Exemple 2 : Passage automatique à l'unité supérieure</caption>
     * console.log(NNumber.formatBytes(1024 ** 3)); // '1 Go'
     * console.log(NNumber.formatBytes(0));         // '0 o'
     */
    static formatBytes(bytes, decimals = 2) {
        const b = NNumber.toFloat(bytes, NaN);
        if (!Number.isFinite(b) || b <= 0) {
            return '0 o';
        }
        const k = 1024;
        const dec = NNumber.#decimals(decimals);
        const last = NNumber.#UNITS.length - 1;
        let i = 0;
        let value = b;
        while (value >= k && i < last) {
            value /= k;
            i++;
        }
        let rounded = NNumber.round(value, dec);
        if (rounded >= k && i < last) {
            i++;
            rounded = NNumber.round(rounded / k, dec);
        }
        return `${NNumber.#formatPlain(rounded, 0, dec).replace('.', ',')} ${NNumber.#UNITS[i]}`;
    }

    /**
     * Complète un entier avec des zéros en tête jusqu'à la longueur spécifiée. Une valeur décimale est tronquée vers zéro, et la longueur est bornée entre 1 et 1000.
     *
     * @static
     * @method pad
     * @param {number|string} value - Nombre à compléter.
     * @param {number} [length=2] - Longueur minimale souhaitée (de 1 à 1000).
     * @returns {string} Chaîne complétée avec des zéros.
     *
     * @example <caption>Exemple 1 : Sur 2 chiffres</caption>
     * console.log(NNumber.pad(7)); // '07'
     *
     * @example <caption>Exemple 2 : Sur 5 chiffres, avec signe</caption>
     * console.log(NNumber.pad(42, 5));  // '00042'
     * console.log(NNumber.pad(-42, 4)); // '-0042'
     */
    static pad(value, length = 2) {
        const num = NNumber.toInt(value, 0);
        const sign = num < 0 ? '-' : '';
        const size = Math.min(NNumber.#MAX_PAD, Math.max(1, NNumber.toInt(length, 2)));
        const digits = BigInt(Math.abs(num)).toString().padStart(size, '0');
        return `${sign}${digits}`;
    }

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Convertit une valeur en nombre fini, ou `null`.
     *
     * @static
     * @method #toFinite
     * @param {any} value - Valeur à convertir.
     * @returns {number|null} Nombre fini ou `null`.
     *
     * @example <caption>Exemple 1 : Chaîne décimale</caption>
     * // Interne : #toFinite('2,5') -> 2.5
     *
     * @example <caption>Exemple 2 : Valeur non numérique</caption>
     * // Interne : #toFinite(null) -> null
     */
    static #toFinite(value) {
        const n = NNumber.toFloat(value, NaN);
        return Number.isFinite(n) ? n : null;
    }

    /**
     * Normalise un nombre de décimales entre 0 et 100.
     *
     * @static
     * @method #decimals
     * @param {any} value - Nombre de décimales demandé.
     * @returns {number} Entier entre 0 et 100.
     *
     * @example <caption>Exemple 1 : Valeur décimale</caption>
     * // Interne : #decimals(2.9) -> 2
     *
     * @example <caption>Exemple 2 : Valeur hors bornes</caption>
     * // Interne : #decimals(500) -> 100
     */
    static #decimals(value) {
        const n = NNumber.toFloat(value, 0);
        return Math.min(NNumber.#MAX_DECIMALS, Math.max(0, Math.floor(n)));
    }

    /**
     * Calcule `num × 10^exp` en décalant l'exposant de la représentation décimale, ce qui évite les erreurs de multiplication flottante.
     *
     * @static
     * @method #shift
     * @param {number} num - Nombre fini à décaler.
     * @param {number} exp - Décalage en puissances de 10.
     * @returns {number} Nombre décalé (peut valoir `Infinity` si le résultat dépasse la capacité d'un nombre).
     *
     * @example <caption>Exemple 1 : Décalage positif</caption>
     * // Interne : #shift(0.57, 2) -> 57
     *
     * @example <caption>Exemple 2 : Décalage négatif</caption>
     * // Interne : #shift(57, -2) -> 0.57
     */
    static #shift(num, exp) {
        const [mantissa, power = '0'] = String(num).split('e');
        return Number(`${mantissa}e${Number(power) + exp}`);
    }

    /**
     * Applique `Math.floor` ou `Math.ceil` à la précision demandée, sur la valeur décimale exacte.
     *
     * @static
     * @method #directedRound
     * @param {any} value - Nombre à arrondir.
     * @param {any} decimals - Nombre de décimales.
     * @param {Function} op - `Math.floor` ou `Math.ceil`.
     * @returns {number} Nombre arrondi, ou `0` si la valeur n'est pas numérique.
     *
     * @example <caption>Exemple 1 : Plancher à 2 décimales</caption>
     * // Interne : #directedRound(0.57, 2, Math.floor) -> 0.57
     *
     * @example <caption>Exemple 2 : Valeur non numérique</caption>
     * // Interne : #directedRound('abc', 2, Math.ceil) -> 0
     */
    static #directedRound(value, decimals, op) {
        const num = NNumber.#toFinite(value);
        if (num === null) {
            return 0;
        }
        const dec = NNumber.#decimals(decimals);
        const shifted = NNumber.#shift(num, dec);
        if (!Number.isFinite(shifted)) {
            return num;
        }
        return NNumber.#shift(op(shifted), -dec);
    }

    /**
     * Retourne les valeurs numériques d'un tableau, sous forme de nombres finis.
     *
     * @static
     * @method #validNumbers
     * @param {any} numbers - Tableau à filtrer.
     * @returns {number[]} Nombres finis retenus.
     *
     * @example <caption>Exemple 1 : Chaînes et nombres</caption>
     * // Interne : #validNumbers([1, '2', 'x']) -> [1, 2]
     *
     * @example <caption>Exemple 2 : Valeur absente</caption>
     * // Interne : #validNumbers(null) -> []
     */
    static #validNumbers(numbers) {
        if (!Array.isArray(numbers)) {
            return [];
        }
        const result = [];
        for (const item of numbers) {
            const n = NNumber.toFloat(item, NaN);
            if (Number.isFinite(n)) {
                result.push(n);
            }
        }
        return result;
    }

    /**
     * Analyse une chaîne décimale. Les espaces sont ignorés ; si les deux séparateurs sont présents, le dernier est la décimale ; une virgule seule est une décimale, sauf répétée (séparateur de milliers).
     *
     * @static
     * @method #parseDecimal
     * @param {string} text - Chaîne à analyser.
     * @returns {number|null} Nombre fini ou `null`.
     *
     * @example <caption>Exemple 1 : Notation française</caption>
     * // Interne : #parseDecimal('1 250,75') -> 1250.75
     *
     * @example <caption>Exemple 2 : Hexadécimal refusé</caption>
     * // Interne : #parseDecimal('0xFF') -> null
     */
    static #parseDecimal(text) {
        let s = text.replace(/[\s  ]/g, '');
        const commas = s.split(',').length - 1;
        const dots = s.split('.').length - 1;
        if (commas > 0 && dots > 0) {
            const decimal = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
            const thousands = decimal === ',' ? '.' : ',';
            s = s.split(thousands).join('').replace(decimal, '.');
        } else if (commas === 1) {
            s = s.replace(',', '.');
        } else if (commas > 1) {
            s = s.split(',').join('');
        }
        if (!NNumber.#DECIMAL_PATTERN.test(s)) {
            return null;
        }
        const n = Number(s);
        return Number.isFinite(n) ? n : null;
    }

    /**
     * Formate un nombre fini positif ou négatif sans notation exponentielle, avec point décimal.
     *
     * @static
     * @method #formatPlain
     * @param {number} value - Nombre fini.
     * @param {number} minDecimals - Nombre minimal de décimales affichées.
     * @param {number} maxDecimals - Nombre maximal de décimales affichées.
     * @returns {string} Texte sans séparateur de milliers.
     *
     * @example <caption>Exemple 1 : Décimales fixes</caption>
     * // Interne : #formatPlain(1.5, 2, 2) -> '1.50'
     *
     * @example <caption>Exemple 2 : Grands nombres</caption>
     * // Interne : #formatPlain(1e21, 0, 0) -> '1000000000000000000000'
     */
    static #formatPlain(value, minDecimals, maxDecimals) {
        return new Intl.NumberFormat('en-US', {
            useGrouping: false,
            minimumFractionDigits: minDecimals,
            maximumFractionDigits: maxDecimals
        }).format(value);
    }

    /**
     * Normalise les options d'une chaîne JSON ou d'un objet.
     *
     * @static
     * @method #parseOptions
     * @param {Object|string} options - Options à analyser.
     * @returns {Object} Objet d'options.
     *
     * @example <caption>Exemple 1 : Chaîne JSON</caption>
     * // Interne : #parseOptions('{"decimals":2}') -> { decimals: 2 }
     *
     * @example <caption>Exemple 2 : Chaîne invalide</caption>
     * // Interne : #parseOptions('{') -> {}
     */
    static #parseOptions(options) {
        if (typeof options === 'string') {
            try {
                const parsed = JSON.parse(options);
                return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
            } catch {
                return {};
            }
        }
        return options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    }

    /**
     * Tire un entier uniforme entre `0` (inclus) et `maxExclusive` (exclu), sans biais de modulo.
     *
     * @static
     * @method #secureRandomIndex
     * @param {number} maxExclusive - Borne supérieure exclue, entre 1 et 2^32.
     * @returns {number} Entier aléatoire.
     *
     * @example <caption>Exemple 1 : Indice dans un alphabet de 10 éléments</caption>
     * // Interne : #secureRandomIndex(10) -> entier entre 0 et 9
     *
     * @example <caption>Exemple 2 : Borne de 1</caption>
     * // Interne : #secureRandomIndex(1) -> 0
     */
    static #secureRandomIndex(maxExclusive) {
        const cryptoApi = globalThis.crypto;
        if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
            const range = 0x100000000;
            const limit = range - (range % maxExclusive);
            const buffer = new Uint32Array(1);
            let value;
            do {
                cryptoApi.getRandomValues(buffer);
                value = buffer[0];
            } while (value >= limit);
            return value % maxExclusive;
        }
        return Math.floor(Math.random() * maxExclusive);
    }
}

export default NNumber;
