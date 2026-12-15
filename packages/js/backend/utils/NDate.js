/**
 * @file NDate.js
 * @module @nlib/js-backend/utils/NDate
 * @description Classe utilitaire statique pour la validation, la conversion, le calcul et le formatage des dates.
 */

/**
 * @class NDate
 * @classdesc Utilitaire statique de manipulation, comparaison et formatage des dates et heures. `toDate` n'accepte que des formats explicites (ISO 8601, `DD/MM/YYYY`) ; un nombre est un timestamp en millisecondes, sauf quand la méthode attend une année. Les méthodes ne lèvent jamais d'exception.
 *
 * @example <caption>Exemple 1 : Création et formatage</caption>
 * const date = NDate.create(2026, 11, 10, 14, 30, 0);
 * console.log(NDate.format(date, 'DD/MM/YYYY HH:mm')); // '10/11/2026 14:30'
 * console.log(NDate.toSql(date));                      // '2026-11-10 14:30:00'
 *
 * @example <caption>Exemple 2 : Arithmétique de dates</caption>
 * const nextWeek = NDate.addDays('2026-11-10', 7);
 * console.log(NDate.format(nextWeek, 'YYYY-MM-DD')); // '2026-11-17'
 *
 * @example <caption>Exemple 3 : Comparaison, écarts et âge</caption>
 * console.log(NDate.diffInDays('2026-11-01', '2026-11-10'));              // 9
 * console.log(NDate.isBetween('2026-11-10', '2026-11-01', '2026-11-30')); // true
 * console.log(NDate.getAge('2000-05-15', '2026-11-10'));                  // 26
 */
export class NDate {

    // =========================================================================
    // Propriétés privées internes
    // =========================================================================

    /**
     * Format ISO 8601 local : `YYYY-MM-DD` avec heure optionnelle (`T` ou espace), sans fuseau.
     * @type {RegExp}
     * @private
     */
    static #ISO_LOCAL = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/;

    /**
     * Format ISO 8601 avec fuseau explicite (`Z`, `+hh:mm` ou `+hhmm`).
     * @type {RegExp}
     * @private
     */
    static #ISO_OFFSET = /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})$/i;

    /**
     * Format français `DD/MM/YYYY` avec heure optionnelle, sans fuseau.
     * @type {RegExp}
     * @private
     */
    static #FR = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/;

    // =========================================================================
    // Méthodes privées internes (Normalisation & Helpers)
    // =========================================================================

    /**
     * Complète un nombre avec des zéros en tête (ex: `5` -> `'05'`).
     *
     * @static
     * @private
     * @method #pad
     * @param {number} num - Nombre à formater.
     * @param {number} [length=2] - Longueur souhaitée.
     * @returns {string} Chaîne complétée avec des zéros.
     *
     * @example <caption>Exemple 1 : Compléter sur 2 chiffres</caption>
     * // Interne : #pad(5, 2) -> '05'
     *
     * @example <caption>Exemple 2 : Compléter une année sur 4 chiffres</caption>
     * // Interne : #pad(99, 4) -> '0099'
     */
    static #pad(num, length = 2) {
        return String(Math.trunc(Math.abs(num))).padStart(length, '0');
    }

    /**
     * Formate une instance `Date` selon un modèle en heure locale ou UTC. Les jetons sont reconnus de gauche à droite ; `MMM` n'est pas un jeton et donne `MM` suivi d'un `M`.
     *
     * @static
     * @private
     * @method #formatDate
     * @param {Date} date - Instance `Date` valide.
     * @param {string} pattern - Modèle de formatage.
     * @param {boolean} [utc=false] - Utilise les composants UTC si `true`.
     * @returns {string} Date formatée.
     *
     * @example <caption>Exemple 1 : Formatage local</caption>
     * // Interne : #formatDate(new Date(), 'YYYY-MM-DD', false)
     *
     * @example <caption>Exemple 2 : Formatage UTC</caption>
     * // Interne : #formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss', true)
     */
    static #formatDate(date, pattern, utc = false) {
        const year = utc ? date.getUTCFullYear() : date.getFullYear();
        const month = utc ? date.getUTCMonth() + 1 : date.getMonth() + 1;
        const day = utc ? date.getUTCDate() : date.getDate();
        const hours = utc ? date.getUTCHours() : date.getHours();
        const minutes = utc ? date.getUTCMinutes() : date.getMinutes();
        const seconds = utc ? date.getUTCSeconds() : date.getSeconds();
        const ms = utc ? date.getUTCMilliseconds() : date.getMilliseconds();

        const tokens = {
            YYYY: NDate.#pad(year, 4),
            YY: NDate.#pad(year % 100, 2),
            MM: NDate.#pad(month, 2),
            DD: NDate.#pad(day, 2),
            HH: NDate.#pad(hours, 2),
            mm: NDate.#pad(minutes, 2),
            ss: NDate.#pad(seconds, 2),
            SSS: NDate.#pad(ms, 3)
        };
        return String(pattern).replace(/YYYY|YY|MM|DD|HH|mm|ss|SSS/g, (match) => tokens[match]);
    }

    /**
     * Vérifie que les composants d'une date sont des entiers dans leurs bornes.
     *
     * @static
     * @private
     * @method #inRange
     * @param {Array<number>} parts - `[année, mois, jour, heures, minutes, secondes, millisecondes]`, mois de 1 à 12.
     * @returns {boolean} `true` si tous les composants sont valides, sinon `false`.
     *
     * @example <caption>Exemple 1 : Composants valides</caption>
     * // Interne : #inRange([2026, 11, 10, 0, 0, 0, 0]) -> true
     *
     * @example <caption>Exemple 2 : Mois hors bornes</caption>
     * // Interne : #inRange([2026, 13, 1, 0, 0, 0, 0]) -> false
     */
    static #inRange(parts) {
        const [y, m, d, h, mi, s, ms] = parts;
        return parts.every(Number.isInteger)
            && m >= 1 && m <= 12 && d >= 1 && d <= 31
            && h >= 0 && h <= 23 && mi >= 0 && mi <= 59
            && s >= 0 && s <= 59 && ms >= 0 && ms <= 999;
    }

    /**
     * Compare les composants d'une date à ceux attendus, en local ou en UTC. Détecte les jours inexistants (`31/02`) et les heures absentes (changement d'heure).
     *
     * @static
     * @private
     * @method #matches
     * @param {Date} date - Date à vérifier.
     * @param {Array<number>} parts - Composants attendus.
     * @param {boolean} utc - Compare en UTC si `true`.
     * @returns {boolean} `true` si les composants correspondent.
     *
     * @example <caption>Exemple 1 : Date conforme</caption>
     * // Interne : #matches(new Date(2026, 10, 10), [2026, 11, 10, 0, 0, 0, 0], false) -> true
     *
     * @example <caption>Exemple 2 : Jour inexistant</caption>
     * // Interne : #matches(new Date(2026, 1, 31), [2026, 2, 31, 0, 0, 0, 0], false) -> false
     */
    static #matches(date, parts, utc) {
        const [y, m, d, h, mi, s, ms] = parts;
        const actual = utc
            ? [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()]
            : [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()];
        return actual[0] === y && actual[1] === m && actual[2] === d
            && actual[3] === h && actual[4] === mi && actual[5] === s && actual[6] === ms;
    }

    /**
     * Construit une date locale à partir de composants validés, ou `null`. Les années 0 à 99 sont conservées telles quelles.
     *
     * @static
     * @private
     * @method #buildLocal
     * @param {Array<number>} parts - Composants `[année, mois, jour, heures, minutes, secondes, millisecondes]`.
     * @returns {Date|null} Date locale ou `null`.
     *
     * @example <caption>Exemple 1 : Date locale valide</caption>
     * // Interne : #buildLocal([2026, 11, 10, 14, 30, 0, 0]) -> Date
     *
     * @example <caption>Exemple 2 : Composants invalides</caption>
     * // Interne : #buildLocal([2026, 2, 30, 0, 0, 0, 0]) -> null
     */
    static #buildLocal(parts) {
        if (!NDate.#inRange(parts)) {
            return null;
        }
        const [y, m, d, h, mi, s, ms] = parts;
        const date = new Date(2000, 0, 1, 0, 0, 0, 0);
        date.setFullYear(y, m - 1, d);
        date.setHours(h, mi, s, ms);
        return NDate.#matches(date, parts, false) ? date : null;
    }

    /**
     * Construit une date à partir de composants exprimés dans un fuseau de décalage connu.
     *
     * @static
     * @private
     * @method #buildOffset
     * @param {Array<number>} parts - Composants `[année, mois, jour, heures, minutes, secondes, millisecondes]`.
     * @param {number} offsetMinutes - Décalage par rapport à UTC, en minutes (`+60` pour UTC+1).
     * @returns {Date|null} Instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Décalage +01:00</caption>
     * // Interne : #buildOffset([2026, 11, 10, 14, 0, 0, 0], 60) -> 13:00 UTC
     *
     * @example <caption>Exemple 2 : Composants invalides</caption>
     * // Interne : #buildOffset([2026, 2, 31, 0, 0, 0, 0], 0) -> null
     */
    static #buildOffset(parts, offsetMinutes) {
        if (!NDate.#inRange(parts)) {
            return null;
        }
        const [y, m, d, h, mi, s, ms] = parts;
        const date = new Date(0);
        date.setUTCFullYear(y, m - 1, d);
        date.setUTCHours(h, mi, s, ms);
        if (!NDate.#matches(date, parts, true)) {
            return null;
        }
        return new Date(date.getTime() - offsetMinutes * 60000);
    }

    /**
     * Convertit un fuseau ISO (`Z`, `+hh:mm`, `+hhmm`) en décalage en minutes.
     *
     * @static
     * @private
     * @method #parseOffset
     * @param {string} zone - Fuseau à analyser.
     * @returns {number|null} Décalage en minutes, ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Zoulou</caption>
     * // Interne : #parseOffset('Z') -> 0
     *
     * @example <caption>Exemple 2 : Fuseau invalide</caption>
     * // Interne : #parseOffset('+25:00') -> null
     */
    static #parseOffset(zone) {
        if (/^z$/i.test(zone)) {
            return 0;
        }
        const match = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
        if (!match) {
            return null;
        }
        const hh = Number(match[2]);
        const mm = Number(match[3]);
        if (hh > 23 || mm > 59) {
            return null;
        }
        return (match[1] === '-' ? -1 : 1) * (hh * 60 + mm);
    }

    /**
     * Retourne la date si elle est valide, sinon `null`.
     *
     * @static
     * @private
     * @method #valid
     * @param {Date} date - Date à contrôler.
     * @returns {Date|null} La date ou `null`.
     *
     * @example <caption>Exemple 1 : Date valide</caption>
     * // Interne : #valid(new Date()) -> Date
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * // Interne : #valid(new Date(NaN)) -> null
     */
    static #valid(date) {
        return date && !Number.isNaN(date.getTime()) ? date : null;
    }

    // =========================================================================
    // Méthodes publiques — Création & Conversion (Parsing)
    // =========================================================================

    /**
     * Retourne la date et l'heure actuelles formatées, en UTC par défaut.
     *
     * @static
     * @method now
     * @param {string} [format='YYYY-MM-DD HH:mm:ss'] - Modèle de formatage.
     * @param {boolean} [utc=false] - Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @returns {string} Date et heure actuelles formatées.
     *
     * @example <caption>Exemple 1 : Format standard</caption>
     * console.log(NDate.now());
     *
     * @example <caption>Exemple 2 : Format personnalisé en UTC</caption>
     * console.log(NDate.now('DD/MM/YYYY HH:mm', true));
     */
    static now(format = 'YYYY-MM-DD HH:mm:ss', utc = false) {
        return NDate.#formatDate(new Date(), format, utc);
    }

    /**
     * Retourne la date actuelle formatée, en local par défaut.
     *
     * @static
     * @method nowDate
     * @param {string} [format='YYYY-MM-DD'] - Modèle de formatage.
     * @param {boolean} [utc=false] - Utilise la date UTC si `true`, sinon la date locale.
     * @returns {string} Date actuelle formatée.
     *
     * @example <caption>Exemple 1 : Format ISO</caption>
     * console.log(NDate.nowDate());
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * console.log(NDate.nowDate('DD/MM/YYYY'));
     */
    static nowDate(format = 'YYYY-MM-DD', utc = false) {
        return NDate.now(format, utc);
    }

    /**
     * Retourne l'heure actuelle formatée, en local par défaut.
     *
     * @static
     * @method nowTime
     * @param {string} [format='HH:mm:ss'] - Modèle de formatage.
     * @param {boolean} [utc=false] - Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @returns {string} Heure actuelle formatée.
     *
     * @example <caption>Exemple 1 : Heure complète</caption>
     * console.log(NDate.nowTime());
     *
     * @example <caption>Exemple 2 : Heure et minutes</caption>
     * console.log(NDate.nowTime('HH:mm'));
     */
    static nowTime(format = 'HH:mm:ss', utc = false) {
        return NDate.now(format, utc);
    }

    /**
     * Retourne le timestamp actuel en millisecondes ou en secondes.
     *
     * @static
     * @method timestamp
     * @param {boolean} [inSeconds=false] - Retourne le timestamp en secondes si `true`.
     * @returns {number} Timestamp numérique.
     *
     * @example <caption>Exemple 1 : En millisecondes</caption>
     * console.log(typeof NDate.timestamp()); // 'number'
     *
     * @example <caption>Exemple 2 : En secondes</caption>
     * console.log(NDate.timestamp(true));
     */
    static timestamp(inSeconds = false) {
        const ms = Date.now();
        return inSeconds ? Math.floor(ms / 1000) : ms;
    }

    /**
     * Crée une instance `Date` locale à partir de composants entiers. Retourne `null` si un composant est hors bornes ou si le jour n'existe pas (`31/02`). Les années 0 à 99 sont conservées telles quelles.
     *
     * @static
     * @method create
     * @param {number} year - Année complète.
     * @param {number} [month=1] - Mois (`1` à `12`).
     * @param {number} [day=1] - Jour du mois (`1` à `31`, selon le mois).
     * @param {number} [hours=0] - Heures (`0` à `23`).
     * @param {number} [minutes=0] - Minutes (`0` à `59`).
     * @param {number} [seconds=0] - Secondes (`0` à `59`).
     * @param {number} [ms=0] - Millisecondes (`0` à `999`).
     * @returns {Date|null} Nouvelle instance `Date`, ou `null` si les composants sont invalides.
     *
     * @example <caption>Exemple 1 : Créer une date simple</caption>
     * const d = NDate.create(2026, 11, 10);
     * console.log(NDate.format(d, 'YYYY-MM-DD')); // '2026-11-10'
     *
     * @example <caption>Exemple 2 : Composants invalides</caption>
     * console.log(NDate.create(2026, 2, 31)); // null
     */
    static create(year, month = 1, day = 1, hours = 0, minutes = 0, seconds = 0, ms = 0) {
        return NDate.#buildLocal([year, month, day, hours, minutes, seconds, ms]);
    }

    /**
     * Convertit une valeur en instance `Date` valide, ou retourne `null`. Une chaîne doit être au format ISO 8601 (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm:ss`, avec ou sans fuseau `Z`/`+hh:mm`) ou `DD/MM/YYYY`, avec heure optionnelle. Un nombre est un timestamp en millisecondes.
     *
     * @static
     * @method toDate
     * @param {Date|number|string} value - Valeur à convertir.
     * @returns {Date|null} Instance `Date` ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Convertir une chaîne SQL ou française</caption>
     * const d1 = NDate.toDate('2026-11-10 14:30:00');
     * const d2 = NDate.toDate('10/11/2026');
     * console.log(NDate.format(d1, 'YYYY-MM-DD'), NDate.format(d2, 'YYYY-MM-DD'));
     *
     * @example <caption>Exemple 2 : Valeur invalide ou format non reconnu</caption>
     * console.log(NDate.toDate('date-invalide')); // null
     * console.log(NDate.toDate('abc 2'));         // null
     */
    static toDate(value) {
        if (value instanceof Date) {
            const copy = NDate.#valid(value);
            return copy ? new Date(copy.getTime()) : null;
        }
        if (typeof value === 'number') {
            return Number.isFinite(value) ? NDate.#valid(new Date(value)) : null;
        }
        if (typeof value !== 'string') {
            return null;
        }
        const text = value.trim();
        if (text.length === 0) {
            return null;
        }
        const toInt = (part) => (part === undefined ? 0 : Number(part));
        const toMs = (part) => (part === undefined ? 0 : Number(part.padEnd(3, '0').slice(0, 3)));

        const local = NDate.#ISO_LOCAL.exec(text);
        if (local) {
            return NDate.#buildLocal([
                Number(local[1]), Number(local[2]), Number(local[3]),
                toInt(local[4]), toInt(local[5]), toInt(local[6]), toMs(local[7])
            ]);
        }
        const offset = NDate.#ISO_OFFSET.exec(text);
        if (offset) {
            const minutes = NDate.#parseOffset(offset[8]);
            if (minutes === null) {
                return null;
            }
            return NDate.#buildOffset([
                Number(offset[1]), Number(offset[2]), Number(offset[3]),
                toInt(offset[4]), toInt(offset[5]), toInt(offset[6]), toMs(offset[7])
            ], minutes);
        }
        const fr = NDate.#FR.exec(text);
        if (fr) {
            return NDate.#buildLocal([
                Number(fr[3]), Number(fr[2]), Number(fr[1]),
                toInt(fr[4]), toInt(fr[5]), toInt(fr[6]), 0
            ]);
        }
        return null;
    }

    // =========================================================================
    // Méthodes publiques — Vérifications & Comparaisons
    // =========================================================================

    /**
     * Vérifie si une valeur correspond à une date valide au sens de `toDate`.
     *
     * @static
     * @method isValid
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si la date est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Dates valides</caption>
     * console.log(NDate.isValid(new Date()));   // true
     * console.log(NDate.isValid('2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Dates invalides</caption>
     * console.log(NDate.isValid('2026-02-31')); // false
     * console.log(NDate.isValid('12'));         // false
     */
    static isValid(value) {
        return NDate.toDate(value) !== null;
    }

    /**
     * Vérifie si une année ou une date appartient à une année bissextile. Un nombre est toujours lu comme une année.
     *
     * @static
     * @method isLeapYear
     * @param {number|Date|string} yearOrDate - Année ou date à tester.
     * @returns {boolean} `true` si l'année est bissextile, sinon `false`.
     *
     * @example <caption>Exemple 1 : Année numérique</caption>
     * console.log(NDate.isLeapYear(2024)); // true
     * console.log(NDate.isLeapYear(2026)); // false
     *
     * @example <caption>Exemple 2 : À partir d'une date</caption>
     * console.log(NDate.isLeapYear('2024-02-29')); // true
     */
    static isLeapYear(yearOrDate) {
        const year = typeof yearOrDate === 'number'
            ? Math.trunc(yearOrDate)
            : NDate.getYear(yearOrDate);
        if (year === null || !Number.isFinite(year)) {
            return false;
        }
        return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
    }

    /**
     * Vérifie si une date tombe un week-end.
     *
     * @static
     * @method isWeekend
     * @param {Date|number|string} value - Date à tester.
     * @returns {boolean} `true` si c'est samedi ou dimanche, sinon `false`.
     *
     * @example <caption>Exemple 1 : Samedi</caption>
     * console.log(NDate.isWeekend('2026-11-14')); // true
     *
     * @example <caption>Exemple 2 : Jour ouvré</caption>
     * console.log(NDate.isWeekend('2026-11-10')); // false
     */
    static isWeekend(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return false;
        }
        const day = d.getDay();
        return day === 0 || day === 6;
    }

    /**
     * Vérifie si une date tombe un jour ouvré (lundi à vendredi).
     *
     * @static
     * @method isWeekday
     * @param {Date|number|string} value - Date à tester.
     * @returns {boolean} `true` si la date est entre lundi et vendredi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Jour de semaine</caption>
     * console.log(NDate.isWeekday('2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Week-end</caption>
     * console.log(NDate.isWeekday('2026-11-15')); // false
     */
    static isWeekday(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return false;
        }
        const day = d.getDay();
        return day >= 1 && day <= 5;
    }

    /**
     * Vérifie si une date correspond à la date d'aujourd'hui (en local).
     *
     * @static
     * @method isToday
     * @param {Date|number|string} value - Date à tester.
     * @returns {boolean} `true` si la date correspond à aujourd'hui, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date du jour</caption>
     * console.log(NDate.isToday(new Date())); // true
     *
     * @example <caption>Exemple 2 : Date passée</caption>
     * console.log(NDate.isToday('2000-01-01')); // false
     */
    static isToday(value) {
        return NDate.equals(value, new Date(), { ignoreTime: true });
    }

    /**
     * Vérifie si une date est antérieure à une date de référence.
     *
     * @static
     * @method isPast
     * @param {Date|number|string} value - Date à tester.
     * @param {Date|number|string} [reference=new Date()] - Date de référence.
     * @returns {boolean} `true` si `value` est antérieure à `reference`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date passée</caption>
     * console.log(NDate.isPast('2020-01-01')); // true
     *
     * @example <caption>Exemple 2 : Avec référence</caption>
     * console.log(NDate.isPast('2026-11-05', '2026-11-10')); // true
     */
    static isPast(value, reference = new Date()) {
        return NDate.isBefore(value, reference);
    }

    /**
     * Vérifie si une date est postérieure à une date de référence.
     *
     * @static
     * @method isFuture
     * @param {Date|number|string} value - Date à tester.
     * @param {Date|number|string} [reference=new Date()] - Date de référence.
     * @returns {boolean} `true` si `value` est postérieure à `reference`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date future</caption>
     * console.log(NDate.isFuture('2099-01-01')); // true
     *
     * @example <caption>Exemple 2 : Avec référence</caption>
     * console.log(NDate.isFuture('2026-11-15', '2026-11-10')); // true
     */
    static isFuture(value, reference = new Date()) {
        return NDate.isAfter(value, reference);
    }

    /**
     * Vérifie si deux dates sont égales. Retourne `false` si l'une des deux est invalide.
     *
     * @static
     * @method equals
     * @param {Date|number|string} dateA - Première date.
     * @param {Date|number|string} dateB - Seconde date.
     * @param {Object|string} [options={}] - Options de comparaison (objet ou chaîne JSON).
     * @param {boolean} [options.ignoreTime=false] - Compare uniquement la date sans l'heure si `true`.
     * @returns {boolean} `true` si les deux dates sont égales, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison exacte</caption>
     * console.log(NDate.equals('2026-11-10 14:00:00', '2026-11-10 14:00:00')); // true
     *
     * @example <caption>Exemple 2 : Ignorer l'heure</caption>
     * console.log(NDate.equals('2026-11-10 08:00:00', '2026-11-10 22:30:00', { ignoreTime: true })); // true
     */
    static equals(dateA, dateB, options = {}) {
        const a = NDate.toDate(dateA);
        const b = NDate.toDate(dateB);
        if (!a || !b) {
            return false;
        }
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
        if (opts.ignoreTime === true) {
            return (
                a.getFullYear() === b.getFullYear() &&
                a.getMonth() === b.getMonth() &&
                a.getDate() === b.getDate()
            );
        }
        return a.getTime() === b.getTime();
    }

    /**
     * Vérifie si `dateA` est strictement antérieure à `dateB`.
     *
     * @static
     * @method isBefore
     * @param {Date|number|string} dateA - Date à vérifier.
     * @param {Date|number|string} dateB - Date de référence.
     * @returns {boolean} `true` si `dateA < dateB`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date antérieure</caption>
     * console.log(NDate.isBefore('2026-11-01', '2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Date postérieure</caption>
     * console.log(NDate.isBefore('2026-11-15', '2026-11-10')); // false
     */
    static isBefore(dateA, dateB) {
        const a = NDate.toDate(dateA);
        const b = NDate.toDate(dateB);
        if (!a || !b) {
            return false;
        }
        return a.getTime() < b.getTime();
    }

    /**
     * Vérifie si `dateA` est strictement postérieure à `dateB`.
     *
     * @static
     * @method isAfter
     * @param {Date|number|string} dateA - Date à vérifier.
     * @param {Date|number|string} dateB - Date de référence.
     * @returns {boolean} `true` si `dateA > dateB`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date postérieure</caption>
     * console.log(NDate.isAfter('2026-11-15', '2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Date antérieure</caption>
     * console.log(NDate.isAfter('2026-11-01', '2026-11-10')); // false
     */
    static isAfter(dateA, dateB) {
        const a = NDate.toDate(dateA);
        const b = NDate.toDate(dateB);
        if (!a || !b) {
            return false;
        }
        return a.getTime() > b.getTime();
    }

    /**
     * Vérifie si une date est comprise entre `start` et `end`. Si `start` est postérieur à `end`, les bornes sont échangées.
     *
     * @static
     * @method isBetween
     * @param {Date|number|string} value - Date à tester.
     * @param {Date|number|string} start - Date de début.
     * @param {Date|number|string} end - Date de fin.
     * @param {boolean} [inclusive=true] - Inclut les bornes si `true`.
     * @returns {boolean} `true` si la date est dans l'intervalle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Intervalle inclusif</caption>
     * console.log(NDate.isBetween('2026-11-10', '2026-11-01', '2026-11-30')); // true
     *
     * @example <caption>Exemple 2 : Intervalle exclusif</caption>
     * console.log(NDate.isBetween('2026-11-01', '2026-11-01', '2026-11-30', false)); // false
     */
    static isBetween(value, start, end, inclusive = true) {
        const d = NDate.toDate(value);
        const s = NDate.toDate(start);
        const e = NDate.toDate(end);
        if (!d || !s || !e) {
            return false;
        }
        const t = d.getTime();
        const min = Math.min(s.getTime(), e.getTime());
        const max = Math.max(s.getTime(), e.getTime());
        return inclusive ? (t >= min && t <= max) : (t > min && t < max);
    }

    // =========================================================================
    // Méthodes publiques — Extraction de Composants
    // =========================================================================

    /**
     * Retourne l'année d'une date, ou `null` si invalide. Un nombre est lu comme un timestamp.
     *
     * @static
     * @method getYear
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Année ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire l'année</caption>
     * console.log(NDate.getYear('2026-11-10')); // 2026
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * console.log(NDate.getYear('invalide')); // null
     */
    static getYear(value) {
        const d = NDate.toDate(value);
        return d ? d.getFullYear() : null;
    }

    /**
     * Retourne le numéro du mois (`1` à `12`), ou `null` si invalide.
     *
     * @static
     * @method getMonth
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Mois (`1` à `12`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire le mois</caption>
     * console.log(NDate.getMonth('2026-11-10')); // 11
     *
     * @example <caption>Exemple 2 : Janvier</caption>
     * console.log(NDate.getMonth('2026-01-15')); // 1
     */
    static getMonth(value) {
        const d = NDate.toDate(value);
        return d ? d.getMonth() + 1 : null;
    }

    /**
     * Retourne le jour du mois (`1` à `31`), ou `null` si invalide.
     *
     * @static
     * @method getDay
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Jour du mois (`1` à `31`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire le jour</caption>
     * console.log(NDate.getDay('2026-11-10')); // 10
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * console.log(NDate.getDay('25/12/2026')); // 25
     */
    static getDay(value) {
        const d = NDate.toDate(value);
        return d ? d.getDate() : null;
    }

    /**
     * Retourne le jour de la semaine (`1` = Lundi à `7` = Dimanche), ou `null` si invalide.
     *
     * @static
     * @method getDayOfWeek
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Jour de la semaine (`1` à `7`) ou `null`.
     *
     * @example <caption>Exemple 1 : Mardi</caption>
     * console.log(NDate.getDayOfWeek('2026-11-10')); // 2
     *
     * @example <caption>Exemple 2 : Dimanche</caption>
     * console.log(NDate.getDayOfWeek('2026-11-15')); // 7
     */
    static getDayOfWeek(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        const day = d.getDay();
        return day === 0 ? 7 : day;
    }

    /**
     * Retourne les heures (`0` à `23`), ou `null` si invalide.
     *
     * @static
     * @method getHours
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Heures (`0` à `23`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire l'heure</caption>
     * console.log(NDate.getHours('2026-11-10 14:35:20')); // 14
     *
     * @example <caption>Exemple 2 : Date sans heure</caption>
     * console.log(NDate.getHours('2026-11-10')); // 0
     */
    static getHours(value) {
        const d = NDate.toDate(value);
        return d ? d.getHours() : null;
    }

    /**
     * Retourne les minutes (`0` à `59`), ou `null` si invalide.
     *
     * @static
     * @method getMinutes
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Minutes (`0` à `59`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire les minutes</caption>
     * console.log(NDate.getMinutes('2026-11-10 14:35:20')); // 35
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * console.log(NDate.getMinutes('invalide')); // null
     */
    static getMinutes(value) {
        const d = NDate.toDate(value);
        return d ? d.getMinutes() : null;
    }

    /**
     * Retourne les secondes (`0` à `59`), ou `null` si invalide.
     *
     * @static
     * @method getSeconds
     * @param {Date|number|string} value - Date cible.
     * @returns {number|null} Secondes (`0` à `59`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire les secondes</caption>
     * console.log(NDate.getSeconds('2026-11-10 14:35:20')); // 20
     *
     * @example <caption>Exemple 2 : Date sans secondes</caption>
     * console.log(NDate.getSeconds('2026-11-10 14:35')); // 0
     */
    static getSeconds(value) {
        const d = NDate.toDate(value);
        return d ? d.getSeconds() : null;
    }

    /**
     * Retourne le nombre de jours dans le mois d'une date, ou d'un couple `(année, mois)`. Un nombre seul, sans mois, est ambigu et donne `null`.
     *
     * @static
     * @method daysInMonth
     * @param {Date|number|string} yearOrDate - Date, ou année numérique si `month` est fourni.
     * @param {number} [month] - Mois (`1` à `12`) si le premier argument est une année.
     * @returns {number|null} Nombre de jours ou `null`.
     *
     * @example <caption>Exemple 1 : À partir d'une date</caption>
     * console.log(NDate.daysInMonth('2026-11-10')); // 30
     *
     * @example <caption>Exemple 2 : Février bissextile</caption>
     * console.log(NDate.daysInMonth(2024, 2)); // 29
     */
    static daysInMonth(yearOrDate, month) {
        if (typeof yearOrDate === 'number') {
            if (!Number.isInteger(yearOrDate) || !Number.isInteger(month) || month < 1 || month > 12) {
                return null;
            }
            const probe = new Date(2000, 0, 1);
            probe.setFullYear(yearOrDate, month, 0);
            return probe.getDate();
        }
        const d = NDate.toDate(yearOrDate);
        if (!d) {
            return null;
        }
        return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    }

    // =========================================================================
    // Méthodes publiques — Arithmétique & Manipulation de Dates
    // =========================================================================

    /**
     * Ajoute ou soustrait un nombre d'années à une date. Retourne `null` si l'année obtenue est hors de la plage supportée.
     *
     * @static
     * @method addYears
     * @param {Date|number|string} value - Date initiale.
     * @param {number} years - Nombre d'années à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 5 ans</caption>
     * console.log(NDate.format(NDate.addYears('2026-11-10', 5), 'YYYY-MM-DD')); // '2031-11-10'
     *
     * @example <caption>Exemple 2 : Retirer 2 ans</caption>
     * console.log(NDate.format(NDate.addYears('2026-11-10', -2), 'YYYY-MM-DD')); // '2024-11-10'
     */
    static addYears(value, years) {
        if (typeof years !== 'number' || !Number.isFinite(years)) {
            return null;
        }
        return NDate.addMonths(value, Math.trunc(years) * 12);
    }

    /**
     * Ajoute ou soustrait un nombre de mois à une date. Si le jour n'existe pas dans le mois obtenu, il est ramené au dernier jour de ce mois.
     *
     * @static
     * @method addMonths
     * @param {Date|number|string} value - Date initiale.
     * @param {number} months - Nombre de mois à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 3 mois</caption>
     * console.log(NDate.format(NDate.addMonths('2026-11-10', 3), 'YYYY-MM-DD')); // '2027-02-10'
     *
     * @example <caption>Exemple 2 : Fin de mois</caption>
     * console.log(NDate.format(NDate.addMonths('2026-01-31', 1), 'YYYY-MM-DD')); // '2026-02-28'
     */
    static addMonths(value, months) {
        const d = NDate.toDate(value);
        if (!d || typeof months !== 'number' || !Number.isFinite(months)) {
            return null;
        }
        const originalDay = d.getDate();
        d.setDate(1);
        d.setMonth(d.getMonth() + Math.trunc(months));
        if (Number.isNaN(d.getTime())) {
            return null;
        }
        const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        d.setDate(Math.min(originalDay, maxDay));
        return NDate.#valid(d);
    }

    /**
     * Ajoute ou soustrait un nombre de jours à une date, en calendrier local.
     *
     * @static
     * @method addDays
     * @param {Date|number|string} value - Date initiale.
     * @param {number} days - Nombre de jours à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 10 jours</caption>
     * console.log(NDate.format(NDate.addDays('2026-11-10', 10), 'YYYY-MM-DD')); // '2026-11-20'
     *
     * @example <caption>Exemple 2 : Soustraire 15 jours</caption>
     * console.log(NDate.format(NDate.addDays('2026-11-10', -15), 'YYYY-MM-DD')); // '2026-10-26'
     */
    static addDays(value, days) {
        const d = NDate.toDate(value);
        if (!d || typeof days !== 'number' || !Number.isFinite(days)) {
            return null;
        }
        d.setDate(d.getDate() + Math.trunc(days));
        return NDate.#valid(d);
    }

    /**
     * Ajoute ou soustrait un nombre d'heures à une date.
     *
     * @static
     * @method addHours
     * @param {Date|number|string} value - Date initiale.
     * @param {number} hours - Nombre d'heures à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 5 heures</caption>
     * console.log(NDate.toSql(NDate.addHours('2026-11-10 10:00:00', 5))); // '2026-11-10 15:00:00'
     *
     * @example <caption>Exemple 2 : Retirer 2 heures</caption>
     * console.log(NDate.toSql(NDate.addHours('2026-11-10 01:00:00', -2))); // '2026-11-09 23:00:00'
     */
    static addHours(value, hours) {
        if (typeof hours !== 'number' || !Number.isFinite(hours)) {
            return null;
        }
        return NDate.addMinutes(value, hours * 60);
    }

    /**
     * Ajoute ou soustrait un nombre de minutes à une date.
     *
     * @static
     * @method addMinutes
     * @param {Date|number|string} value - Date initiale.
     * @param {number} minutes - Nombre de minutes à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 45 minutes</caption>
     * console.log(NDate.toSql(NDate.addMinutes('2026-11-10 14:30:00', 45))); // '2026-11-10 15:15:00'
     *
     * @example <caption>Exemple 2 : Retirer 30 minutes</caption>
     * console.log(NDate.toSql(NDate.addMinutes('2026-11-10 14:15:00', -30))); // '2026-11-10 13:45:00'
     */
    static addMinutes(value, minutes) {
        if (typeof minutes !== 'number' || !Number.isFinite(minutes)) {
            return null;
        }
        return NDate.addSeconds(value, minutes * 60);
    }

    /**
     * Ajoute ou soustrait un nombre de secondes à une date. Retourne `null` si le résultat est hors de la plage supportée.
     *
     * @static
     * @method addSeconds
     * @param {Date|number|string} value - Date initiale.
     * @param {number} seconds - Nombre de secondes à ajouter.
     * @returns {Date|null} Nouvelle instance `Date` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 90 secondes</caption>
     * console.log(NDate.toSql(NDate.addSeconds('2026-11-10 14:00:00', 90))); // '2026-11-10 14:01:30'
     *
     * @example <caption>Exemple 2 : Dépassement de la plage</caption>
     * console.log(NDate.addSeconds('2026-11-10', 1e20)); // null
     */
    static addSeconds(value, seconds) {
        const d = NDate.toDate(value);
        if (!d || typeof seconds !== 'number' || !Number.isFinite(seconds)) {
            return null;
        }
        return NDate.#valid(new Date(d.getTime() + Math.trunc(seconds * 1000)));
    }

    // =========================================================================
    // Méthodes publiques — Bornes de Périodes (Début / Fin de journée, mois, année)
    // =========================================================================

    /**
     * Retourne une date positionnée au début de la journée (`00:00:00.000`).
     *
     * @static
     * @method startOfDay
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Date en début de journée ou `null`.
     *
     * @example <caption>Exemple 1 : Début de journée</caption>
     * console.log(NDate.toSql(NDate.startOfDay('2026-11-10 18:45:12'))); // '2026-11-10 00:00:00'
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * console.log(NDate.startOfDay('invalide')); // null
     */
    static startOfDay(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setHours(0, 0, 0, 0);
        return d;
    }

    /**
     * Retourne une date positionnée à la fin de la journée (`23:59:59.999`).
     *
     * @static
     * @method endOfDay
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Date en fin de journée ou `null`.
     *
     * @example <caption>Exemple 1 : Fin de journée</caption>
     * console.log(NDate.toSql(NDate.endOfDay('2026-11-10 09:15:00'))); // '2026-11-10 23:59:59'
     *
     * @example <caption>Exemple 2 : Millisecondes</caption>
     * console.log(NDate.endOfDay('2026-11-10').getMilliseconds()); // 999
     */
    static endOfDay(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setHours(23, 59, 59, 999);
        return d;
    }

    /**
     * Retourne une date positionnée au premier jour du mois (`00:00:00.000`).
     *
     * @static
     * @method startOfMonth
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Début du mois ou `null`.
     *
     * @example <caption>Exemple 1 : Premier jour du mois</caption>
     * console.log(NDate.toSql(NDate.startOfMonth('2026-11-18 14:20:00'))); // '2026-11-01 00:00:00'
     *
     * @example <caption>Exemple 2 : Format court</caption>
     * console.log(NDate.format(NDate.startOfMonth('2026-02-15'), 'YYYY-MM-DD')); // '2026-02-01'
     */
    static startOfMonth(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    /**
     * Retourne une date positionnée au dernier jour du mois (`23:59:59.999`).
     *
     * @static
     * @method endOfMonth
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Fin du mois ou `null`.
     *
     * @example <caption>Exemple 1 : Dernier jour de novembre</caption>
     * console.log(NDate.toSql(NDate.endOfMonth('2026-11-10'))); // '2026-11-30 23:59:59'
     *
     * @example <caption>Exemple 2 : Février bissextile</caption>
     * console.log(NDate.format(NDate.endOfMonth('2024-02-05'), 'YYYY-MM-DD')); // '2024-02-29'
     */
    static endOfMonth(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setMonth(d.getMonth() + 1, 0);
        d.setHours(23, 59, 59, 999);
        return d;
    }

    /**
     * Retourne une date positionnée au 1er janvier de l'année (`00:00:00.000`).
     *
     * @static
     * @method startOfYear
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Début de l'année ou `null`.
     *
     * @example <caption>Exemple 1 : Début de l'année</caption>
     * console.log(NDate.toSql(NDate.startOfYear('2026-11-10'))); // '2026-01-01 00:00:00'
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * console.log(NDate.format(NDate.startOfYear('2026-07-14'), 'DD/MM/YYYY')); // '01/01/2026'
     */
    static startOfYear(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setMonth(0, 1);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    /**
     * Retourne une date positionnée au 31 décembre de l'année (`23:59:59.999`).
     *
     * @static
     * @method endOfYear
     * @param {Date|number|string} value - Date cible.
     * @returns {Date|null} Fin de l'année ou `null`.
     *
     * @example <caption>Exemple 1 : Fin de l'année</caption>
     * console.log(NDate.toSql(NDate.endOfYear('2026-11-10'))); // '2026-12-31 23:59:59'
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * console.log(NDate.format(NDate.endOfYear('2026-03-01'), 'DD/MM/YYYY')); // '31/12/2026'
     */
    static endOfYear(value) {
        const d = NDate.toDate(value);
        if (!d) {
            return null;
        }
        d.setMonth(11, 31);
        d.setHours(23, 59, 59, 999);
        return d;
    }

    // =========================================================================
    // Méthodes publiques — Calculs d'Écarts (Différences & Âge)
    // =========================================================================

    /**
     * Calcule la différence en secondes entre deux dates.
     *
     * @static
     * @method diffInSeconds
     * @param {Date|number|string} dateA - Date de départ.
     * @param {Date|number|string} dateB - Date de fin.
     * @param {boolean} [absolute=true] - Retourne une valeur absolue si `true`.
     * @returns {number|null} Différence en secondes ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * console.log(NDate.diffInSeconds('2026-11-10 14:00:00', '2026-11-10 14:02:30')); // 150
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * console.log(NDate.diffInSeconds('2026-11-10 14:02:00', '2026-11-10 14:00:00', false)); // -120
     */
    static diffInSeconds(dateA, dateB, absolute = true) {
        const a = NDate.toDate(dateA);
        const b = NDate.toDate(dateB);
        if (!a || !b) {
            return null;
        }
        const diff = Math.trunc((b.getTime() - a.getTime()) / 1000);
        return absolute ? Math.abs(diff) : diff;
    }

    /**
     * Calcule la différence en minutes entre deux dates.
     *
     * @static
     * @method diffInMinutes
     * @param {Date|number|string} dateA - Date de départ.
     * @param {Date|number|string} dateB - Date de fin.
     * @param {boolean} [absolute=true] - Retourne une valeur absolue si `true`.
     * @returns {number|null} Différence en minutes ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * console.log(NDate.diffInMinutes('2026-11-10 14:00:00', '2026-11-10 15:30:00')); // 90
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * console.log(NDate.diffInMinutes('2026-11-10 15:30:00', '2026-11-10 14:00:00', false)); // -90
     */
    static diffInMinutes(dateA, dateB, absolute = true) {
        const sec = NDate.diffInSeconds(dateA, dateB, absolute);
        return sec === null ? null : Math.trunc(sec / 60);
    }

    /**
     * Calcule la différence en heures entre deux dates.
     *
     * @static
     * @method diffInHours
     * @param {Date|number|string} dateA - Date de départ.
     * @param {Date|number|string} dateB - Date de fin.
     * @param {boolean} [absolute=true] - Retourne une valeur absolue si `true`.
     * @returns {number|null} Différence en heures ou `null`.
     *
     * @example <caption>Exemple 1 : Écart dans la même journée</caption>
     * console.log(NDate.diffInHours('2026-11-10 08:00:00', '2026-11-10 20:00:00')); // 12
     *
     * @example <caption>Exemple 2 : Écart sur plusieurs jours</caption>
     * console.log(NDate.diffInHours('2026-11-10 00:00:00', '2026-11-12 00:00:00')); // 48
     */
    static diffInHours(dateA, dateB, absolute = true) {
        const min = NDate.diffInMinutes(dateA, dateB, absolute);
        return min === null ? null : Math.trunc(min / 60);
    }

    /**
     * Calcule la différence en jours calendaires entre deux dates, en local.
     *
     * @static
     * @method diffInDays
     * @param {Date|number|string} dateA - Date de départ.
     * @param {Date|number|string} dateB - Date de fin.
     * @param {boolean} [absolute=true] - Retourne une valeur absolue si `true`.
     * @returns {number|null} Différence en jours ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * console.log(NDate.diffInDays('2026-11-01', '2026-11-10')); // 9
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * console.log(NDate.diffInDays('2026-11-10', '2026-11-01', false)); // -9
     */
    static diffInDays(dateA, dateB, absolute = true) {
        const a = NDate.toDate(dateA);
        const b = NDate.toDate(dateB);
        if (!a || !b) {
            return null;
        }
        const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
        const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
        const diff = Math.round((utcB - utcA) / 86400000);
        return absolute ? Math.abs(diff) : diff;
    }

    /**
     * Calcule l'âge en années révolues à partir d'une date de naissance. Retourne `null` si la date de référence est antérieure à la naissance.
     *
     * @static
     * @method getAge
     * @param {Date|number|string} birthDate - Date de naissance.
     * @param {Date|number|string} [referenceDate=new Date()] - Date de référence.
     * @returns {number|null} Âge en années, ou `null` si invalide ou si la référence précède la naissance.
     *
     * @example <caption>Exemple 1 : Anniversaire déjà passé</caption>
     * console.log(NDate.getAge('1995-06-15', '2026-11-10')); // 31
     *
     * @example <caption>Exemple 2 : Référence antérieure à la naissance</caption>
     * console.log(NDate.getAge('2030-01-01', '2026-01-01')); // null
     */
    static getAge(birthDate, referenceDate = new Date()) {
        const birth = NDate.toDate(birthDate);
        const ref = NDate.toDate(referenceDate);
        if (!birth || !ref) {
            return null;
        }
        const keyOf = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
        if (keyOf(ref) < keyOf(birth)) {
            return null;
        }
        let age = ref.getFullYear() - birth.getFullYear();
        const monthDiff = ref.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && ref.getDate() < birth.getDate())) {
            age--;
        }
        return age;
    }

    // =========================================================================
    // Méthodes publiques — Formatage (Pattern, SQL, ISO)
    // =========================================================================

    /**
     * Formate une date en heure locale selon un modèle (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`). Le modèle est lu de gauche à droite : `MMM` n'est pas un jeton et donne `MM` suivi de `M`.
     *
     * @static
     * @method format
     * @param {Date|number|string} value - Date à formater.
     * @param {string} [pattern='YYYY-MM-DD HH:mm:ss'] - Modèle de formatage.
     * @returns {string} Date formatée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Format français</caption>
     * console.log(NDate.format('2026-11-10 14:05:09', 'DD/MM/YYYY à HH:mm')); // '10/11/2026 à 14:05'
     *
     * @example <caption>Exemple 2 : Format avec millisecondes</caption>
     * const d = NDate.create(2026, 11, 10, 8, 5, 3, 42);
     * console.log(NDate.format(d, 'YYYYMMDD_HHmmss_SSS')); // '20261110_080503_042'
     */
    static format(value, pattern = 'YYYY-MM-DD HH:mm:ss') {
        const d = NDate.toDate(value);
        if (!d || typeof pattern !== 'string') {
            return '';
        }
        return NDate.#formatDate(d, pattern, false);
    }

    /**
     * Formate une date au format SQL (`YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DD`), en local.
     *
     * @static
     * @method toSql
     * @param {Date|number|string} [value=new Date()] - Date à formater.
     * @param {boolean} [includeTime=true] - Inclut l'heure si `true`.
     * @returns {string} Date formatée pour SQL, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Format DATETIME SQL</caption>
     * console.log(NDate.toSql('10/11/2026 14:30:00')); // '2026-11-10 14:30:00'
     *
     * @example <caption>Exemple 2 : Format DATE SQL</caption>
     * console.log(NDate.toSql('10/11/2026 14:30:00', false)); // '2026-11-10'
     */
    static toSql(value = new Date(), includeTime = true) {
        return NDate.format(value, includeTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
    }

    /**
     * Formate une date au standard ISO 8601 UTC.
     *
     * @static
     * @method toIso
     * @param {Date|number|string} [value=new Date()] - Date à convertir.
     * @returns {string} Chaîne ISO 8601, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Chaîne ISO 8601</caption>
     * console.log(NDate.toIso('2026-11-10').startsWith('2026-11-')); // true
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * console.log(NDate.toIso('invalide')); // ''
     */
    static toIso(value = new Date()) {
        const d = NDate.toDate(value);
        return d ? d.toISOString() : '';
    }
}

export default NDate;
