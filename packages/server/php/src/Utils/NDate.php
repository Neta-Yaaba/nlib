<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de manipulation, comparaison et formatage des dates et heures.
 *
 * @example <caption>Exemple 1 : Création et formatage</caption>
 * $date = NDate::create(2026, 11, 10, 14, 30, 0);
 * echo NDate::format($date, 'DD/MM/YYYY HH:mm'); // '10/11/2026 14:30'
 * echo NDate::toSql($date);                      // '2026-11-10 14:30:00'
 *
 * @example <caption>Exemple 2 : Arithmétique, écarts et âge</caption>
 * $nextWeek = NDate::addDays('2026-11-10', 7);
 * echo NDate::format($nextWeek, 'YYYY-MM-DD'); // '2026-11-17'
 * echo NDate::diffInDays('2026-11-01', '2026-11-10'); // 9
 * echo NDate::getAge('2000-05-15', '2026-11-10'); // 26
 */
class NDate
{
    /**
     * Remplace les jetons (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`) sur un `DateTimeInterface`.
     *
     * @param \DateTimeInterface $date Date à formater.
     * @param string $pattern Modèle de formatage.
     * @return string Chaîne formatée.
     *
     * @example <caption>Exemple 1 : Format standard</caption>
     * // Interne : self::applyPattern(new \DateTimeImmutable('2026-11-10 14:05:09'), 'DD/MM/YYYY HH:mm')
     *
     * @example <caption>Exemple 2 : Format avec millisecondes</caption>
     * // Interne : self::applyPattern($d, 'YYYYMMDD_HHmmss_SSS')
     */
    private static function applyPattern(\DateTimeInterface $date, string $pattern): string
    {
        $ms = str_pad((string) ((int) floor(((int) $date->format('u')) / 1000)), 3, '0', STR_PAD_LEFT);
        $tokens = [
            'YYYY' => $date->format('Y'),
            'YY' => $date->format('y'),
            'MM' => $date->format('m'),
            'DD' => $date->format('d'),
            'HH' => $date->format('H'),
            'mm' => $date->format('i'),
            'ss' => $date->format('s'),
            'SSS' => $ms,
        ];

        return (string) preg_replace_callback(
            '/YYYY|YY|MM|DD|HH|mm|ss|SSS/',
            static fn (array $m): string => $tokens[$m[0]],
            $pattern
        );
    }

    /**
     * Normalise des options passées sous forme de tableau ou chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['ignoreTime' => true])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"ignoreTime":true}')
     */
    private static function parseOptions(array|string $options): array
    {
        if (is_array($options)) {
            return $options;
        }
        $decoded = json_decode($options, true);
        return is_array($decoded) ? $decoded : [];
    }

    /**
     * Retourne la date et l'heure actuelles formatées.
     *
     * @param string $format Modèle de formatage.
     * @param bool $utc Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @return string Date et heure actuelles formatées.
     *
     * @example <caption>Exemple 1 : Format standard</caption>
     * echo NDate::now();
     *
     * @example <caption>Exemple 2 : Format personnalisé</caption>
     * echo NDate::now('DD/MM/YYYY HH:mm');
     */
    public static function now(string $format = 'YYYY-MM-DD HH:mm:ss', bool $utc = true): string
    {
        $tz = $utc ? new \DateTimeZone('UTC') : new \DateTimeZone(date_default_timezone_get());
        return self::applyPattern(new \DateTimeImmutable('now', $tz), $format);
    }

    /**
     * Retourne la date actuelle formatée.
     *
     * @param string $format Modèle de formatage.
     * @param bool $utc Utilise la date UTC si `true`, sinon la date locale.
     * @return string Date actuelle formatée.
     *
     * @example <caption>Exemple 1 : Format ISO</caption>
     * echo NDate::nowDate();
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * echo NDate::nowDate('DD/MM/YYYY');
     */
    public static function nowDate(string $format = 'YYYY-MM-DD', bool $utc = true): string
    {
        return self::now($format, $utc);
    }

    /**
     * Retourne l'heure actuelle formatée.
     *
     * @param string $format Modèle de formatage.
     * @param bool $utc Utilise l'heure UTC si `true`, sinon l'heure locale.
     * @return string Heure actuelle formatée.
     *
     * @example <caption>Exemple 1 : Heure complète</caption>
     * echo NDate::nowTime();
     *
     * @example <caption>Exemple 2 : Heure et minutes</caption>
     * echo NDate::nowTime('HH:mm');
     */
    public static function nowTime(string $format = 'HH:mm:ss', bool $utc = true): string
    {
        return self::now($format, $utc);
    }

    /**
     * Retourne le timestamp actuel en millisecondes ou en secondes.
     *
     * @param bool $inSeconds Retourne le timestamp en secondes si `true`.
     * @return int Timestamp numérique.
     *
     * @example <caption>Exemple 1 : En millisecondes</caption>
     * echo NDate::timestamp();
     *
     * @example <caption>Exemple 2 : En secondes</caption>
     * echo NDate::timestamp(true);
     */
    public static function timestamp(bool $inSeconds = false): int
    {
        if ($inSeconds) {
            return time();
        }
        return (int) floor(microtime(true) * 1000);
    }

    /**
     * Crée une instance `DateTimeImmutable` à partir des composants numériques fournis.
     *
     * @param int $year Année complète.
     * @param int $month Mois (`1` à `12`).
     * @param int $day Jour du mois (`1` à `31`).
     * @param int $hours Heures (`0` à `23`).
     * @param int $minutes Minutes (`0` à `59`).
     * @param int $seconds Secondes (`0` à `59`).
     * @param int $ms Millisecondes (`0` à `999`).
     * @return \DateTimeImmutable Nouvelle instance `DateTimeImmutable`.
     *
     * @example <caption>Exemple 1 : Créer une date simple</caption>
     * $d = NDate::create(2026, 11, 10);
     * echo NDate::format($d, 'YYYY-MM-DD'); // '2026-11-10'
     *
     * @example <caption>Exemple 2 : Créer une date avec heure</caption>
     * $d = NDate::create(2026, 11, 10, 14, 30, 45);
     * echo NDate::toSql($d); // '2026-11-10 14:30:45'
     */
    public static function create(
        int $year,
        int $month = 1,
        int $day = 1,
        int $hours = 0,
        int $minutes = 0,
        int $seconds = 0,
        int $ms = 0
    ): \DateTimeImmutable {
        $base = (new \DateTimeImmutable('1970-01-01 00:00:00'))
            ->setDate($year, $month, $day)
            ->setTime($hours, $minutes, $seconds, max(0, $ms) * 1000);
        return $base;
    }

    /**
     * Convertit une valeur en instance `DateTimeImmutable` valide, ou retourne `null`.
     *
     * @param mixed $value Valeur à convertir (`DateTimeInterface`, timestamp, ou chaîne).
     * @return \DateTimeImmutable|null Instance `DateTimeImmutable` ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Convertir une chaîne SQL ou française</caption>
     * $d1 = NDate::toDate('2026-11-10 14:30:00');
     * $d2 = NDate::toDate('10/11/2026');
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * var_dump(NDate::toDate('date-invalide')); // null
     */
    public static function toDate(mixed $value): ?\DateTimeImmutable
    {
        if ($value instanceof \DateTimeImmutable) {
            return $value;
        }
        if ($value instanceof \DateTimeInterface) {
            return \DateTimeImmutable::createFromInterface($value);
        }
        if ((is_int($value) || is_float($value)) && is_finite((float) $value)) {
            $num = (float) $value;
            $ms = abs($num) >= 100000000000 ? $num : $num * 1000;
            $sec = (int) floor($ms / 1000);
            $micro = (int) round(($ms - ($sec * 1000)) * 1000);
            if ($micro >= 1000000) {
                $sec += 1;
                $micro -= 1000000;
            }
            $dt = (new \DateTimeImmutable('@' . $sec))->setTimezone(new \DateTimeZone(date_default_timezone_get()));
            return $dt->setTime((int) $dt->format('H'), (int) $dt->format('i'), (int) $dt->format('s'), $micro);
        }
        if (!is_string($value)) {
            return null;
        }

        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/', $trimmed, $m) === 1) {
            $y = (int) $m[1];
            $mon = (int) $m[2];
            $day = (int) $m[3];
            $h = isset($m[4]) && $m[4] !== '' ? (int) $m[4] : 0;
            $min = isset($m[5]) && $m[5] !== '' ? (int) $m[5] : 0;
            $sec = isset($m[6]) && $m[6] !== '' ? (int) $m[6] : 0;
            $ms = isset($m[7]) && $m[7] !== '' ? (int) str_pad($m[7], 3, '0', STR_PAD_RIGHT) : 0;

            if (!checkdate($mon, $day, $y) || $h > 23 || $min > 59 || $sec > 59) {
                return null;
            }
            return self::create($y, $mon, $day, $h, $min, $sec, $ms);
        }

        if (preg_match('/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/', $trimmed, $m) === 1) {
            $day = (int) $m[1];
            $mon = (int) $m[2];
            $y = (int) $m[3];
            $h = isset($m[4]) && $m[4] !== '' ? (int) $m[4] : 0;
            $min = isset($m[5]) && $m[5] !== '' ? (int) $m[5] : 0;
            $sec = isset($m[6]) && $m[6] !== '' ? (int) $m[6] : 0;

            if (!checkdate($mon, $day, $y) || $h > 23 || $min > 59 || $sec > 59) {
                return null;
            }
            return self::create($y, $mon, $day, $h, $min, $sec, 0);
        }

        try {
            return new \DateTimeImmutable($trimmed);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * Vérifie si une valeur correspond à une date valide.
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si la date est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Dates valides</caption>
     * var_dump(NDate::isValid('2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Dates invalides</caption>
     * var_dump(NDate::isValid('2026-02-31')); // false
     */
    public static function isValid(mixed $value): bool
    {
        return self::toDate($value) !== null;
    }

    /**
     * Vérifie si une année ou une date appartient à une année bissextile.
     *
     * @param mixed $yearOrDate Année ou date à tester.
     * @return bool `true` si l'année est bissextile, sinon `false`.
     *
     * @example <caption>Exemple 1 : Année numérique</caption>
     * var_dump(NDate::isLeapYear(2024)); // true
     *
     * @example <caption>Exemple 2 : À partir d'une date</caption>
     * var_dump(NDate::isLeapYear('2024-02-29')); // true
     */
    public static function isLeapYear(mixed $yearOrDate): bool
    {
        $year = is_int($yearOrDate) || is_float($yearOrDate)
            ? (int) $yearOrDate
            : self::getYear($yearOrDate);
        if ($year === null) {
            return false;
        }
        return ($year % 4 === 0 && $year % 100 !== 0) || ($year % 400 === 0);
    }

    /**
     * Vérifie si une date tombe un week-end.
     *
     * @param mixed $value Date à tester.
     * @return bool `true` si c'est samedi ou dimanche, sinon `false`.
     *
     * @example <caption>Exemple 1 : Samedi</caption>
     * var_dump(NDate::isWeekend('2026-11-14')); // true
     *
     * @example <caption>Exemple 2 : Jour ouvré</caption>
     * var_dump(NDate::isWeekend('2026-11-10')); // false
     */
    public static function isWeekend(mixed $value): bool
    {
        $dow = self::getDayOfWeek($value);
        return $dow === 6 || $dow === 7;
    }

    /**
     * Vérifie si une date tombe un jour ouvré (lundi à vendredi).
     *
     * @param mixed $value Date à tester.
     * @return bool `true` si la date est entre lundi et vendredi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Jour de semaine</caption>
     * var_dump(NDate::isWeekday('2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Week-end</caption>
     * var_dump(NDate::isWeekday('2026-11-15')); // false
     */
    public static function isWeekday(mixed $value): bool
    {
        $dow = self::getDayOfWeek($value);
        return $dow !== null && $dow >= 1 && $dow <= 5;
    }

    /**
     * Vérifie si une date correspond à la date d'aujourd'hui.
     *
     * @param mixed $value Date à tester.
     * @return bool `true` si la date correspond à aujourd'hui, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date du jour</caption>
     * var_dump(NDate::isToday(new \DateTimeImmutable())); // true
     *
     * @example <caption>Exemple 2 : Date passée</caption>
     * var_dump(NDate::isToday('2000-01-01')); // false
     */
    public static function isToday(mixed $value): bool
    {
        return self::equals($value, new \DateTimeImmutable(), ['ignoreTime' => true]);
    }

    /**
     * Vérifie si une date est antérieure à une date de référence.
     *
     * @param mixed $value Date à tester.
     * @param mixed $reference Date de référence (par défaut maintenant).
     * @return bool `true` si `$value` est antérieure à `$reference`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date passée</caption>
     * var_dump(NDate::isPast('2020-01-01')); // true
     *
     * @example <caption>Exemple 2 : Avec référence</caption>
     * var_dump(NDate::isPast('2026-11-05', '2026-11-10')); // true
     */
    public static function isPast(mixed $value, mixed $reference = null): bool
    {
        return self::isBefore($value, $reference ?? new \DateTimeImmutable());
    }

    /**
     * Vérifie si une date est postérieure à une date de référence.
     *
     * @param mixed $value Date à tester.
     * @param mixed $reference Date de référence (par défaut maintenant).
     * @return bool `true` si `$value` est postérieure à `$reference`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date future</caption>
     * var_dump(NDate::isFuture('2099-01-01')); // true
     *
     * @example <caption>Exemple 2 : Avec référence</caption>
     * var_dump(NDate::isFuture('2026-11-15', '2026-11-10')); // true
     */
    public static function isFuture(mixed $value, mixed $reference = null): bool
    {
        return self::isAfter($value, $reference ?? new \DateTimeImmutable());
    }

    /**
     * Vérifie si deux dates sont égales.
     *
     * @param mixed $dateA Première date.
     * @param mixed $dateB Seconde date.
     * @param array|string $options Options (`ignoreTime`).
     * @return bool `true` si les deux dates sont égales, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison exacte</caption>
     * var_dump(NDate::equals('2026-11-10 14:00:00', '2026-11-10 14:00:00')); // true
     *
     * @example <caption>Exemple 2 : Ignorer l'heure</caption>
     * var_dump(NDate::equals('2026-11-10 08:00:00', '2026-11-10 22:30:00', ['ignoreTime' => true])); // true
     */
    public static function equals(mixed $dateA, mixed $dateB, array|string $options = []): bool
    {
        $a = self::toDate($dateA);
        $b = self::toDate($dateB);
        if ($a === null || $b === null) {
            return false;
        }
        $opts = self::parseOptions($options);
        if (($opts['ignoreTime'] ?? false) === true) {
            return $a->format('Y-m-d') === $b->format('Y-m-d');
        }
        return $a->getTimestamp() === $b->getTimestamp() && $a->format('u') === $b->format('u');
    }

    /**
     * Vérifie si `$dateA` est strictement antérieure à `$dateB`.
     *
     * @param mixed $dateA Date à vérifier.
     * @param mixed $dateB Date de référence.
     * @return bool `true` si `$dateA < $dateB`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date antérieure</caption>
     * var_dump(NDate::isBefore('2026-11-01', '2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Date postérieure</caption>
     * var_dump(NDate::isBefore('2026-11-15', '2026-11-10')); // false
     */
    public static function isBefore(mixed $dateA, mixed $dateB): bool
    {
        $a = self::toDate($dateA);
        $b = self::toDate($dateB);
        if ($a === null || $b === null) {
            return false;
        }
        return $a < $b;
    }

    /**
     * Vérifie si `$dateA` est strictement postérieure à `$dateB`.
     *
     * @param mixed $dateA Date à vérifier.
     * @param mixed $dateB Date de référence.
     * @return bool `true` si `$dateA > $dateB`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Date postérieure</caption>
     * var_dump(NDate::isAfter('2026-11-15', '2026-11-10')); // true
     *
     * @example <caption>Exemple 2 : Date antérieure</caption>
     * var_dump(NDate::isAfter('2026-11-01', '2026-11-10')); // false
     */
    public static function isAfter(mixed $dateA, mixed $dateB): bool
    {
        $a = self::toDate($dateA);
        $b = self::toDate($dateB);
        if ($a === null || $b === null) {
            return false;
        }
        return $a > $b;
    }

    /**
     * Vérifie si une date est comprise entre `$start` et `$end`.
     *
     * @param mixed $value Date à tester.
     * @param mixed $start Date de début.
     * @param mixed $end Date de fin.
     * @param bool $inclusive Inclut les bornes si `true`.
     * @return bool `true` si la date est dans l'intervalle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Intervalle inclusif</caption>
     * var_dump(NDate::isBetween('2026-11-10', '2026-11-01', '2026-11-30')); // true
     *
     * @example <caption>Exemple 2 : Intervalle exclusif</caption>
     * var_dump(NDate::isBetween('2026-11-01', '2026-11-01', '2026-11-30', false)); // false
     */
    public static function isBetween(mixed $value, mixed $start, mixed $end, bool $inclusive = true): bool
    {
        $d = self::toDate($value);
        $s = self::toDate($start);
        $e = self::toDate($end);
        if ($d === null || $s === null || $e === null) {
            return false;
        }
        $min = $s <= $e ? $s : $e;
        $max = $s <= $e ? $e : $s;
        return $inclusive ? ($d >= $min && $d <= $max) : ($d > $min && $d < $max);
    }

    /**
     * Retourne l'année d'une date, ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Année ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire l'année</caption>
     * echo NDate::getYear('2026-11-10'); // 2026
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * var_dump(NDate::getYear('invalide')); // null
     */
    public static function getYear(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('Y') : null;
    }

    /**
     * Retourne le numéro du mois (`1` à `12`), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Mois (`1` à `12`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire le mois</caption>
     * echo NDate::getMonth('2026-11-10'); // 11
     *
     * @example <caption>Exemple 2 : Janvier</caption>
     * echo NDate::getMonth('2026-01-15'); // 1
     */
    public static function getMonth(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('n') : null;
    }

    /**
     * Retourne le jour du mois (`1` à `31`), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Jour du mois (`1` à `31`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire le jour</caption>
     * echo NDate::getDay('2026-11-10'); // 10
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * echo NDate::getDay('25/12/2026'); // 25
     */
    public static function getDay(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('j') : null;
    }

    /**
     * Retourne le jour de la semaine (`1` = Lundi à `7` = Dimanche), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Jour de la semaine (`1` à `7`) ou `null`.
     *
     * @example <caption>Exemple 1 : Mardi</caption>
     * echo NDate::getDayOfWeek('2026-11-10'); // 2
     *
     * @example <caption>Exemple 2 : Dimanche</caption>
     * echo NDate::getDayOfWeek('2026-11-15'); // 7
     */
    public static function getDayOfWeek(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('N') : null;
    }

    /**
     * Retourne les heures (`0` à `23`), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Heures (`0` à `23`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire l'heure</caption>
     * echo NDate::getHours('2026-11-10 14:35:20'); // 14
     *
     * @example <caption>Exemple 2 : Date sans heure</caption>
     * echo NDate::getHours('2026-11-10'); // 0
     */
    public static function getHours(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('G') : null;
    }

    /**
     * Retourne les minutes (`0` à `59`), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Minutes (`0` à `59`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire les minutes</caption>
     * echo NDate::getMinutes('2026-11-10 14:35:20'); // 35
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * var_dump(NDate::getMinutes('invalide')); // null
     */
    public static function getMinutes(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('i') : null;
    }

    /**
     * Retourne les secondes (`0` à `59`), ou `null` si invalide.
     *
     * @param mixed $value Date cible.
     * @return int|null Secondes (`0` à `59`) ou `null`.
     *
     * @example <caption>Exemple 1 : Extraire les secondes</caption>
     * echo NDate::getSeconds('2026-11-10 14:35:20'); // 20
     *
     * @example <caption>Exemple 2 : Date sans secondes</caption>
     * echo NDate::getSeconds('2026-11-10 14:35'); // 0
     */
    public static function getSeconds(mixed $value): ?int
    {
        $d = self::toDate($value);
        return $d !== null ? (int) $d->format('s') : null;
    }

    /**
     * Retourne le nombre de jours dans le mois d'une date ou d'un couple `(year, month)`.
     *
     * @param mixed $yearOrDate Date ou année numérique.
     * @param int|null $month Mois (`1` à `12`) si le premier argument est une année.
     * @return int|null Nombre de jours ou `null`.
     *
     * @example <caption>Exemple 1 : À partir d'une date</caption>
     * echo NDate::daysInMonth('2026-11-10'); // 30
     *
     * @example <caption>Exemple 2 : Février bissextile</caption>
     * echo NDate::daysInMonth(2024, 2); // 29
     */
    public static function daysInMonth(mixed $yearOrDate, ?int $month = null): ?int
    {
        if (is_int($yearOrDate) && $month !== null) {
            if ($month < 1 || $month > 12) {
                return null;
            }
            return cal_days_in_month(CAL_GREGORIAN, $month, $yearOrDate);
        }
        $d = self::toDate($yearOrDate);
        return $d !== null ? (int) $d->format('t') : null;
    }

    /**
     * Ajoute ou soustrait un nombre d'années à une date.
     *
     * @param mixed $value Date initiale.
     * @param int $years Nombre d'années à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 5 ans</caption>
     * echo NDate::format(NDate::addYears('2026-11-10', 5), 'YYYY-MM-DD'); // '2031-11-10'
     *
     * @example <caption>Exemple 2 : Retirer 2 ans</caption>
     * echo NDate::format(NDate::addYears('2026-11-10', -2), 'YYYY-MM-DD'); // '2024-11-10'
     */
    public static function addYears(mixed $value, int $years): ?\DateTimeImmutable
    {
        return self::addMonths($value, $years * 12);
    }

    /**
     * Ajoute ou soustrait un nombre de mois à une date en conservant le dernier jour valide du mois cible.
     *
     * @param mixed $value Date initiale.
     * @param int $months Nombre de mois à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 3 mois</caption>
     * echo NDate::format(NDate::addMonths('2026-11-10', 3), 'YYYY-MM-DD'); // '2027-02-10'
     *
     * @example <caption>Exemple 2 : Fin de mois</caption>
     * echo NDate::format(NDate::addMonths('2026-01-31', 1), 'YYYY-MM-DD'); // '2026-02-28'
     */
    public static function addMonths(mixed $value, int $months): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        if ($d === null) {
            return null;
        }
        $originalDay = (int) $d->format('j');
        $firstOfMonth = $d->setDate((int) $d->format('Y'), (int) $d->format('n'), 1);
        $target = $months >= 0
            ? $firstOfMonth->modify('+' . $months . ' months')
            : $firstOfMonth->modify($months . ' months');
        $maxDay = (int) $target->format('t');
        return $target->setDate((int) $target->format('Y'), (int) $target->format('n'), min($originalDay, $maxDay));
    }

    /**
     * Ajoute ou soustrait un nombre de jours à une date.
     *
     * @param mixed $value Date initiale.
     * @param int $days Nombre de jours à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 10 jours</caption>
     * echo NDate::format(NDate::addDays('2026-11-10', 10), 'YYYY-MM-DD'); // '2026-11-20'
     *
     * @example <caption>Exemple 2 : Soustraire 15 jours</caption>
     * echo NDate::format(NDate::addDays('2026-11-10', -15), 'YYYY-MM-DD'); // '2026-10-26'
     */
    public static function addDays(mixed $value, int $days): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        if ($d === null) {
            return null;
        }
        return $days >= 0 ? $d->modify('+' . $days . ' days') : $d->modify($days . ' days');
    }

    /**
     * Ajoute ou soustrait un nombre d'heures à une date.
     *
     * @param mixed $value Date initiale.
     * @param int|float $hours Nombre d'heures à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 5 heures</caption>
     * echo NDate::toSql(NDate::addHours('2026-11-10 10:00:00', 5)); // '2026-11-10 15:00:00'
     *
     * @example <caption>Exemple 2 : Retirer 2 heures</caption>
     * echo NDate::toSql(NDate::addHours('2026-11-10 01:00:00', -2)); // '2026-11-09 23:00:00'
     */
    public static function addHours(mixed $value, int|float $hours): ?\DateTimeImmutable
    {
        return self::addMinutes($value, $hours * 60);
    }

    /**
     * Ajoute ou soustrait un nombre de minutes à une date.
     *
     * @param mixed $value Date initiale.
     * @param int|float $minutes Nombre de minutes à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 45 minutes</caption>
     * echo NDate::toSql(NDate::addMinutes('2026-11-10 14:30:00', 45)); // '2026-11-10 15:15:00'
     *
     * @example <caption>Exemple 2 : Retirer 30 minutes</caption>
     * echo NDate::toSql(NDate::addMinutes('2026-11-10 14:15:00', -30)); // '2026-11-10 13:45:00'
     */
    public static function addMinutes(mixed $value, int|float $minutes): ?\DateTimeImmutable
    {
        return self::addSeconds($value, $minutes * 60);
    }

    /**
     * Ajoute ou soustrait un nombre de secondes à une date.
     *
     * @param mixed $value Date initiale.
     * @param int|float $seconds Nombre de secondes à ajouter.
     * @return \DateTimeImmutable|null Nouvelle instance `DateTimeImmutable` ou `null`.
     *
     * @example <caption>Exemple 1 : Ajouter 90 secondes</caption>
     * echo NDate::toSql(NDate::addSeconds('2026-11-10 14:00:00', 90)); // '2026-11-10 14:01:30'
     *
     * @example <caption>Exemple 2 : Retirer 10 secondes</caption>
     * echo NDate::toSql(NDate::addSeconds('2026-11-10 14:00:05', -10)); // '2026-11-10 13:59:55'
     */
    public static function addSeconds(mixed $value, int|float $seconds): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        if ($d === null || !is_finite((float) $seconds)) {
            return null;
        }
        $sec = (int) round((float) $seconds);
        return $sec >= 0 ? $d->modify('+' . $sec . ' seconds') : $d->modify($sec . ' seconds');
    }

    /**
     * Retourne une date positionnée au début de la journée (`00:00:00.000`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Date en début de journée ou `null`.
     *
     * @example <caption>Exemple 1 : Début de journée</caption>
     * echo NDate::toSql(NDate::startOfDay('2026-11-10 18:45:12')); // '2026-11-10 00:00:00'
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * var_dump(NDate::startOfDay('invalide')); // null
     */
    public static function startOfDay(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setTime(0, 0, 0, 0);
    }

    /**
     * Retourne une date positionnée à la fin de la journée (`23:59:59.999`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Date en fin de journée ou `null`.
     *
     * @example <caption>Exemple 1 : Fin de journée</caption>
     * echo NDate::toSql(NDate::endOfDay('2026-11-10 09:15:00')); // '2026-11-10 23:59:59'
     *
     * @example <caption>Exemple 2 : Millisecondes</caption>
     * echo NDate::format(NDate::endOfDay('2026-11-10'), 'SSS'); // '999'
     */
    public static function endOfDay(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setTime(23, 59, 59, 999000);
    }

    /**
     * Retourne une date positionnée au premier jour du mois (`00:00:00.000`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Début du mois ou `null`.
     *
     * @example <caption>Exemple 1 : Premier jour du mois</caption>
     * echo NDate::toSql(NDate::startOfMonth('2026-11-18 14:20:00')); // '2026-11-01 00:00:00'
     *
     * @example <caption>Exemple 2 : Format court</caption>
     * echo NDate::format(NDate::startOfMonth('2026-02-15'), 'YYYY-MM-DD'); // '2026-02-01'
     */
    public static function startOfMonth(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setDate((int) $d->format('Y'), (int) $d->format('n'), 1)->setTime(0, 0, 0, 0);
    }

    /**
     * Retourne une date positionnée au dernier jour du mois (`23:59:59.999`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Fin du mois ou `null`.
     *
     * @example <caption>Exemple 1 : Dernier jour de novembre</caption>
     * echo NDate::toSql(NDate::endOfMonth('2026-11-10')); // '2026-11-30 23:59:59'
     *
     * @example <caption>Exemple 2 : Février bissextile</caption>
     * echo NDate::format(NDate::endOfMonth('2024-02-05'), 'YYYY-MM-DD'); // '2024-02-29'
     */
    public static function endOfMonth(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setDate((int) $d->format('Y'), (int) $d->format('n'), (int) $d->format('t'))->setTime(23, 59, 59, 999000);
    }

    /**
     * Retourne une date positionnée au 1er janvier de l'année (`00:00:00.000`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Début de l'année ou `null`.
     *
     * @example <caption>Exemple 1 : Début de l'année</caption>
     * echo NDate::toSql(NDate::startOfYear('2026-11-10')); // '2026-01-01 00:00:00'
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * echo NDate::format(NDate::startOfYear('2026-07-14'), 'DD/MM/YYYY'); // '01/01/2026'
     */
    public static function startOfYear(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setDate((int) $d->format('Y'), 1, 1)->setTime(0, 0, 0, 0);
    }

    /**
     * Retourne une date positionnée au 31 décembre de l'année (`23:59:59.999`).
     *
     * @param mixed $value Date cible.
     * @return \DateTimeImmutable|null Fin de l'année ou `null`.
     *
     * @example <caption>Exemple 1 : Fin de l'année</caption>
     * echo NDate::toSql(NDate::endOfYear('2026-11-10')); // '2026-12-31 23:59:59'
     *
     * @example <caption>Exemple 2 : Format français</caption>
     * echo NDate::format(NDate::endOfYear('2026-03-01'), 'DD/MM/YYYY'); // '31/12/2026'
     */
    public static function endOfYear(mixed $value): ?\DateTimeImmutable
    {
        $d = self::toDate($value);
        return $d?->setDate((int) $d->format('Y'), 12, 31)->setTime(23, 59, 59, 999000);
    }

    /**
     * Calcule la différence en secondes entre deux dates.
     *
     * @param mixed $dateA Date de départ.
     * @param mixed $dateB Date de fin.
     * @param bool $absolute Retourne une valeur absolue si `true`.
     * @return int|null Différence en secondes ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * echo NDate::diffInSeconds('2026-11-10 14:00:00', '2026-11-10 14:02:30'); // 150
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * echo NDate::diffInSeconds('2026-11-10 14:02:00', '2026-11-10 14:00:00', false); // -120
     */
    public static function diffInSeconds(mixed $dateA, mixed $dateB, bool $absolute = true): ?int
    {
        $a = self::toDate($dateA);
        $b = self::toDate($dateB);
        if ($a === null || $b === null) {
            return null;
        }
        $diff = $b->getTimestamp() - $a->getTimestamp();
        return $absolute ? abs($diff) : $diff;
    }

    /**
     * Calcule la différence en minutes entre deux dates.
     *
     * @param mixed $dateA Date de départ.
     * @param mixed $dateB Date de fin.
     * @param bool $absolute Retourne une valeur absolue si `true`.
     * @return int|null Différence en minutes ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * echo NDate::diffInMinutes('2026-11-10 14:00:00', '2026-11-10 15:30:00'); // 90
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * echo NDate::diffInMinutes('2026-11-10 15:30:00', '2026-11-10 14:00:00', false); // -90
     */
    public static function diffInMinutes(mixed $dateA, mixed $dateB, bool $absolute = true): ?int
    {
        $sec = self::diffInSeconds($dateA, $dateB, $absolute);
        return $sec === null ? null : intdiv($sec, 60);
    }

    /**
     * Calcule la différence en heures entre deux dates.
     *
     * @param mixed $dateA Date de départ.
     * @param mixed $dateB Date de fin.
     * @param bool $absolute Retourne une valeur absolue si `true`.
     * @return int|null Différence en heures ou `null`.
     *
     * @example <caption>Exemple 1 : Écart dans la même journée</caption>
     * echo NDate::diffInHours('2026-11-10 08:00:00', '2026-11-10 20:00:00'); // 12
     *
     * @example <caption>Exemple 2 : Écart sur plusieurs jours</caption>
     * echo NDate::diffInHours('2026-11-10 00:00:00', '2026-11-12 00:00:00'); // 48
     */
    public static function diffInHours(mixed $dateA, mixed $dateB, bool $absolute = true): ?int
    {
        $min = self::diffInMinutes($dateA, $dateB, $absolute);
        return $min === null ? null : intdiv($min, 60);
    }

    /**
     * Calcule la différence en jours calendaires entre deux dates.
     *
     * @param mixed $dateA Date de départ.
     * @param mixed $dateB Date de fin.
     * @param bool $absolute Retourne une valeur absolue si `true`.
     * @return int|null Différence en jours ou `null`.
     *
     * @example <caption>Exemple 1 : Écart absolu</caption>
     * echo NDate::diffInDays('2026-11-01', '2026-11-10'); // 9
     *
     * @example <caption>Exemple 2 : Écart signé</caption>
     * echo NDate::diffInDays('2026-11-10', '2026-11-01', false); // -9
     */
    public static function diffInDays(mixed $dateA, mixed $dateB, bool $absolute = true): ?int
    {
        $a = self::toDate($dateA);
        $b = self::toDate($dateB);
        if ($a === null || $b === null) {
            return null;
        }
        $utc = new \DateTimeZone('UTC');
        $dayA = new \DateTimeImmutable($a->format('Y-m-d') . ' 00:00:00', $utc);
        $dayB = new \DateTimeImmutable($b->format('Y-m-d') . ' 00:00:00', $utc);
        $diff = intdiv($dayB->getTimestamp() - $dayA->getTimestamp(), 86400);
        return $absolute ? abs($diff) : $diff;
    }

    /**
     * Calcule l'âge en années révolues à partir d'une date de naissance.
     *
     * @param mixed $birthDate Date de naissance.
     * @param mixed $referenceDate Date de référence (par défaut aujourd'hui).
     * @return int|null Âge en années ou `null`.
     *
     * @example <caption>Exemple 1 : Anniversaire déjà passé</caption>
     * echo NDate::getAge('1995-06-15', '2026-11-10'); // 31
     *
     * @example <caption>Exemple 2 : Anniversaire non encore passé</caption>
     * echo NDate::getAge('1995-12-25', '2026-11-10'); // 30
     */
    public static function getAge(mixed $birthDate, mixed $referenceDate = null): ?int
    {
        $birth = self::toDate($birthDate);
        $ref = self::toDate($referenceDate ?? new \DateTimeImmutable());
        if ($birth === null || $ref === null) {
            return null;
        }
        $age = (int) $ref->format('Y') - (int) $birth->format('Y');
        $monthDiff = (int) $ref->format('n') - (int) $birth->format('n');
        if ($monthDiff < 0 || ($monthDiff === 0 && (int) $ref->format('j') < (int) $birth->format('j'))) {
            $age--;
        }
        return $age;
    }

    /**
     * Formate une date selon un modèle (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`).
     *
     * @param mixed $value Date à formater.
     * @param string $pattern Modèle de formatage.
     * @return string Date formatée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Format français</caption>
     * echo NDate::format('2026-11-10 14:05:09', 'DD/MM/YYYY à HH:mm'); // '10/11/2026 à 14:05'
     *
     * @example <caption>Exemple 2 : Format avec millisecondes</caption>
     * $d = NDate::create(2026, 11, 10, 8, 5, 3, 42);
     * echo NDate::format($d, 'YYYYMMDD_HHmmss_SSS'); // '20261110_080503_042'
     */
    public static function format(mixed $value, string $pattern = 'YYYY-MM-DD HH:mm:ss'): string
    {
        $d = self::toDate($value);
        return $d !== null ? self::applyPattern($d, $pattern) : '';
    }

    /**
     * Formate une date au format SQL (`YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DD`).
     *
     * @param mixed $value Date à formater (par défaut maintenant).
     * @param bool $includeTime Inclut l'heure si `true`.
     * @return string Date formatée pour SQL, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Format DATETIME SQL</caption>
     * echo NDate::toSql('10/11/2026 14:30:00'); // '2026-11-10 14:30:00'
     *
     * @example <caption>Exemple 2 : Format DATE SQL</caption>
     * echo NDate::toSql('10/11/2026 14:30:00', false); // '2026-11-10'
     */
    public static function toSql(mixed $value = null, bool $includeTime = true): string
    {
        return self::format($value ?? new \DateTimeImmutable(), $includeTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD');
    }

    /**
     * Formate une date au standard ISO 8601 UTC.
     *
     * @param mixed $value Date à convertir (par défaut maintenant).
     * @return string Chaîne ISO 8601 UTC, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Chaîne ISO 8601</caption>
     * var_dump(str_starts_with(NDate::toIso('2026-11-10'), '2026-11-')); // true
     *
     * @example <caption>Exemple 2 : Date invalide</caption>
     * echo NDate::toIso('invalide'); // ''
     */
    public static function toIso(mixed $value = null): string
    {
        $d = self::toDate($value ?? new \DateTimeImmutable());
        if ($d === null) {
            return '';
        }
        $utc = $d->setTimezone(new \DateTimeZone('UTC'));
        $ms = str_pad((string) ((int) floor(((int) $utc->format('u')) / 1000)), 3, '0', STR_PAD_LEFT);
        return $utc->format('Y-m-d\TH:i:s') . '.' . $ms . 'Z';
    }
}
