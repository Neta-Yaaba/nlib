/**
 * @file NDate.js
 * @module @nlib/js-backend/utils/NDate
 * @description Classe utilitaire statique pour la validation, la conversion, le calcul et le formatage des dates.
 */

/**
 * @class NDate
 * @classdesc Utilitaire statique de manipulation, comparaison et formatage des dates et heures.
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
 * console.log(NDate.diffInDays('2026-11-01', '2026-11-10'));            // 9
 * console.log(NDate.isBetween('2026-11-10', '2026-11-01', '2026-11-30')); // true
 * console.log(NDate.getAge('2000-05-15', '2026-11-10'));                // 26
 */
export class NDate {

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
     * @example <caption>Exemple 2 : Compléter les millisecondes sur 3 chiffres</caption>
     * // Interne : #pad(7, 3) -> '007'
     */
    static #pad(num, length = 2) {
        return String(Math.trunc(Math.abs(num))).padStart(length, '0');
    }

    /**
     * Formate une instance `Date` selon un modèle en heure locale ou UTC.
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
            YYYY: String(year),
            YY: String(year).slice(-2),
            MM: this.#pad(month, 2),
            DD: this.#pad(day, 2),
            HH: this.#pad(hours, 2),
            mm: this.#pad(minutes, 2),
            ss: this.#pad(seconds, 2),
            SSS: this.#pad(ms, 3)
        };
        return String(pattern).replace(/YYYY|YY|MM|DD|HH|mm|ss|SSS/g, (match) => tokens[match]);
    }

    // =========================================================================
    // Méthodes publiques — Création & Conversion (Parsing)
    // =========================================================================

    /**
     * Retourne la date et l'heure actuelles formatées.
     *
     * @static
     * @method now
     * @param {string} [format='YYYY-MM-DD HH:mm:ss'] - Modèle de formatage.
     * @param {boolean} [utc=true] - Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @returns {string} Date et heure actuelles formatées.
     *
     * @example <caption>Exemple 1 : Format standard</caption>
     * console.log(NDate.now());
     *
     * @example <caption>Exemple 2 : Format personnalisé</caption>
     * console.log(NDate.now('DD/MM/YYYY HH:mm'));
     */
    static now(format = 'YYYY-MM-DD HH:mm:ss', utc = true) {
        return this.#formatDate(new Date(), format, utc);
    }

    /**
     * Retourne la date actuelle formatée.
     *
     * @static
     * @method nowDate
     * @param {string} [format='YYYY-MM-DD'] - Modèle de formatage.
     * @param {boolean} [utc=true] - Utilise la date UTC si `true`, sinon la date locale.
     * @returns {string} Date actuelle formatée.
     *
     * @example <caption>Exemple 1 : Format ISO</caption>
     * console.log(NDate.nowDate());
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * console.log(NDate.nowDate('DD/MM/YYYY'));
     */
    static nowDate(format = 'YYYY-MM-DD', utc = true) {
        return this.now(format, utc);
    }

    /**
     * Retourne l'heure actuelle formatée.
     *
     * @static
     * @method nowTime
     * @param {string} [format='HH:mm:ss'] - Modèle de formatage.
     * @param {boolean} [utc=true] - Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @returns {string} Heure actuelle formatée.
     *
     * @example <caption>Exemple 1 : Heure complète</caption>
     * console.log(NDate.nowTime());
     *
     * @example <caption>Exemple 2 : Heure et minutes</caption>
     * console.log(NDate.nowTime('HH:mm'));
     */
    static nowTime(format = 'HH:mm:ss', utc = true) {
        return this.now(format, utc);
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
     * Crée une instance `Date` à partir des composants numériques fournis.
     *
     * @static
     * @method create
     * @param {number} year - Année complète.
     * @param {number} [month=1] - Mois (`1` à `12`).
     * @param {number} [day=1] - Jour du mois (`1` à `31`).
     * @param {number} [hours=0] - Heures (`0` à `23`).
     * @param {number} [minutes=0] - Minutes (`0` à `59`).
     * @param {number} [seconds=0] - Secondes (`0` à `59`).
     * @param {number} [ms=0] - Millisecondes (`0` à `999`).
     * @returns {Date} Nouvelle instance `Date`.
     *
     * @example <caption>Exemple 1 : Créer une date simple</caption>
     * const d = NDate.create(2026, 11, 10);
     * console.log(NDate.format(d, 'YYYY-MM-DD')); // '2026-11-10'
     *
     * @example <caption>Exemple 2 : Créer une date avec heure</caption>
     * const d = NDate.create(2026, 11, 10, 14, 30, 45);
     * console.log(NDate.toSql(d)); // '2026-11-10 14:30:45'
     */
    static create(year, month = 1, day = 1, hours = 0, minutes = 0, seconds = 0, ms = 0) {
        return new Date(year, month - 1, day, hours, minutes, seconds, ms);
    }

    /**
     * Convertit une valeur en instance `Date` valide, ou retourne `null`.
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
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * console.log(NDate.toDate('date-invalide')); // null
     * console.log(NDate.toDate(null));            // null
     */
    static toDate(value) {
        if (value instanceof Date) {
            return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
        }
        if (typeof value === 'number' && Number.isFinite(value)) {
            const d = new Date(value);
            return Number.isNaN(d.getTime()) ? null : d;
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (trimmed.length === 0) {
                return null;
            }
            // Format YYYY-MM-DD (avec ou sans HH:mm:ss) interprété en heure locale
            const isoLocalMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/.exec(trimmed);
            if (isoLocalMatch) {
                const y = Number(isoLocalMatch[1]);
                const m = Number(isoLocalMatch[2]);
                const day = Number(isoLocalMatch[3]);
                const h = isoLocalMatch[4] ? Number(isoLocalMatch[4]) : 0;
                const min = isoLocalMatch[5] ? Number(isoLocalMatch[5]) : 0;
                const sec = isoLocalMatch[6] ? Number(isoLocalMatch[6]) : 0;
                const ms = isoLocalMatch[7] ? Number(isoLocalMatch[7].padEnd(3, '0')) : 0;
                const constructed = new Date(y, m - 1, day, h, min, sec, ms);
                if (
                    constructed.getFullYear() === y &&
                    constructed.getMonth() === m - 1 &&
                    constructed.getDate() === day &&
                    constructed.getHours() === h &&
                    constructed.getMinutes() === min &&
                    constructed.getSeconds() === sec
                ) {
                    return constructed;
                }
                return null;
            }
            // Format DD/MM/YYYY (avec ou sans HH:mm:ss)
            const frMatch = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed);
            if (frMatch) {
                const day = Number(frMatch[1]);
                const m = Number(frMatch[2]);
                const y = Number(frMatch[3]);
                const h = frMatch[4] ? Number(frMatch[4]) : 0;
                const min = frMatch[5] ? Number(frMatch[5]) : 0;
                const sec = frMatch[6] ? Number(frMatch[6]) : 0;
                const constructed = new Date(y, m - 1, day, h, min, sec, 0);
                if (
                    constructed.getFullYear() === y &&
                    constructed.getMonth() === m - 1 &&
                    constructed.getDate() === day &&
                    constructed.getHours() === h &&
                    constructed.getMinutes() === min &&
                    constructed.getSeconds() === sec
                ) {
                    return constructed;
                }
                return null;
            }
            const parsed = new Date(trimmed);
            return Number.isNaN(parsed.getTime()) ? null : parsed;
        }
        return null;
    }

    // =========================================================================
    // Méthodes publiques — Vérifications & Comparaisons
    // =========================================================================

    /**
     * Vérifie si une valeur correspond à une date valide.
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
     * console.log(NDate.isValid('texte'));      // false
     */
    static isValid(value) {
        return this.toDate(value) !== null;
    }

    /**
     * Vérifie si une année ou une date appartient à une année bissextile.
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
            : this.getYear(yearOrDate);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
        if (!d) {
            return false;
        }
        const day = d.getDay();
        return day >= 1 && day <= 5;
    }

    /**
     * Vérifie si une date correspond à la date d'aujourd'hui.
     *
     * @static
     * @method isToday
     * @param {Date|number|string} value - Date à tester.
     * @returns {boolean} `true` si la date correspond à aujourd'hui, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date du jour</caption>
     * console.log(NDate.isToday(NDate.now())); // true
     *
     * @example <caption>Exemple 2 : Date passée</caption>
     * console.log(NDate.isToday('2000-01-01')); // false
     */
    static isToday(value) {
        return this.equals(value, new Date(), { ignoreTime: true });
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
        return this.isBefore(value, reference);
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
        return this.isAfter(value, reference);
    }

    /**
     * Vérifie si deux dates sont égales.
     *
     * @static
     * @method equals
     * @param {Date|number|string} dateA - Première date.
     * @param {Date|number|string} dateB - Seconde date.
     * @param {Object|string} [options={}] - Options de comparaison.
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
        const a = this.toDate(dateA);
        const b = this.toDate(dateB);
        if (!a || !b) {
            return false;
        }
        let opts = {};
        if (typeof options === 'string') {
            try {
                opts = JSON.parse(options) || {};
            } catch {
                opts = {};
            }
        } else if (options && typeof options === 'object') {
            opts = options;
        }
        if (opts?.ignoreTime === true) {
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
        const a = this.toDate(dateA);
        const b = this.toDate(dateB);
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
        const a = this.toDate(dateA);
        const b = this.toDate(dateB);
        if (!a || !b) {
            return false;
        }
        return a.getTime() > b.getTime();
    }

    /**
     * Vérifie si une date est comprise entre `start` et `end`.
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
        const d = this.toDate(value);
        const s = this.toDate(start);
        const e = this.toDate(end);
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
     * Retourne l'année d'une date, ou `null` si invalide.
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
        return d ? d.getSeconds() : null;
    }

    /**
     * Retourne le nombre de jours dans le mois d'une date ou d'un couple `(year, month)`.
     *
     * @static
     * @method daysInMonth
     * @param {Date|number|string} yearOrDate - Date ou année numérique.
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
        if (typeof yearOrDate === 'number' && typeof month === 'number') {
            if (month < 1 || month > 12) {
                return null;
            }
            return new Date(yearOrDate, month, 0).getDate();
        }
        const d = this.toDate(yearOrDate);
        if (!d) {
            return null;
        }
        return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    }

    // =========================================================================
    // Méthodes publiques — Arithmétique & Manipulation de Dates
    // =========================================================================

    /**
     * Ajoute ou soustrait un nombre d'années à une date.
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
        return this.addMonths(value, Math.trunc(years) * 12);
    }

    /**
     * Ajoute ou soustrait un nombre de mois à une date.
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
        const d = this.toDate(value);
        if (!d || typeof months !== 'number' || !Number.isFinite(months)) {
            return null;
        }
        const originalDay = d.getDate();
        d.setDate(1);
        d.setMonth(d.getMonth() + Math.trunc(months));
        const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        d.setDate(Math.min(originalDay, maxDay));
        return d;
    }

    /**
     * Ajoute ou soustrait un nombre de jours à une date.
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
        const d = this.toDate(value);
        if (!d || typeof days !== 'number' || !Number.isFinite(days)) {
            return null;
        }
        d.setDate(d.getDate() + Math.trunc(days));
        return d;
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
        return this.addMinutes(value, hours * 60);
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
        return this.addSeconds(value, minutes * 60);
    }

    /**
     * Ajoute ou soustrait un nombre de secondes à une date.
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
     * @example <caption>Exemple 2 : Retirer 10 secondes</caption>
     * console.log(NDate.toSql(NDate.addSeconds('2026-11-10 14:00:05', -10))); // '2026-11-10 13:59:55'
     */
    static addSeconds(value, seconds) {
        const d = this.toDate(value);
        if (!d || typeof seconds !== 'number' || !Number.isFinite(seconds)) {
            return null;
        }
        return new Date(d.getTime() + Math.trunc(seconds * 1000));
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const d = this.toDate(value);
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
        const a = this.toDate(dateA);
        const b = this.toDate(dateB);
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
        const sec = this.diffInSeconds(dateA, dateB, absolute);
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
        const min = this.diffInMinutes(dateA, dateB, absolute);
        return min === null ? null : Math.trunc(min / 60);
    }

    /**
     * Calcule la différence en jours calendaires entre deux dates.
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
        const a = this.toDate(dateA);
        const b = this.toDate(dateB);
        if (!a || !b) {
            return null;
        }
        const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
        const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
        const diff = Math.trunc((utcB - utcA) / 86400000);
        return absolute ? Math.abs(diff) : diff;
    }

    /**
     * Calcule l'âge en années révolues à partir d'une date de naissance.
     *
     * @static
     * @method getAge
     * @param {Date|number|string} birthDate - Date de naissance.
     * @param {Date|number|string} [referenceDate=new Date()] - Date de référence.
     * @returns {number|null} Âge en années ou `null`.
     *
     * @example <caption>Exemple 1 : Anniversaire déjà passé</caption>
     * console.log(NDate.getAge('1995-06-15', '2026-11-10')); // 31
     *
     * @example <caption>Exemple 2 : Anniversaire non encore passé</caption>
     * console.log(NDate.getAge('1995-12-25', '2026-11-10')); // 30
     */
    static getAge(birthDate, referenceDate = new Date()) {
        const birth = this.toDate(birthDate);
        const ref = this.toDate(referenceDate);
        if (!birth || !ref) {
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
     * Formate une date selon un modèle (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`).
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
        const d = this.toDate(value);
        if (!d || typeof pattern !== 'string') {
            return '';
        }
        return this.#formatDate(d, pattern, false);
    }

    /**
     * Formate une date au format SQL (`YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DD`).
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
        return this.format(value, includeTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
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
        const d = this.toDate(value);
        return d ? d.toISOString() : '';
    }
}

export default NDate;

