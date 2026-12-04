<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de validation, calcul et formatage des nombres.
 *
 * @example <caption>Exemple 1 : Validation, arrondi et bornage</caption>
 * var_dump(NNumber::isNumeric('42.5'));  // true
 * echo NNumber::round(3.14159, 2);       // 3.14
 * echo NNumber::clamp(150, 0, 100);      // 100
 *
 * @example <caption>Exemple 2 : Formatage et statistiques</caption>
 * echo NNumber::format(1250000.5, ['decimals' => 2]); // '1 250 000,50'
 * echo NNumber::formatBytes(1048576);                 // '1 Mo'
 * echo NNumber::average([10, 20, 30]);                // 20
 */
class NNumber
{
    /**
     * Vérifie si une valeur est un nombre fini (`int` ou `float`).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est un nombre fini, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombres valides</caption>
     * var_dump(NNumber::isNumber(42));    // true
     * var_dump(NNumber::isNumber(-3.14)); // true
     *
     * @example <caption>Exemple 2 : Chaîne ou valeur non finie</caption>
     * var_dump(NNumber::isNumber('42')); // false
     * var_dump(NNumber::isNumber(INF));  // false
     */
    public static function isNumber(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && is_finite((float) $value);
    }

    /**
     * Vérifie si une valeur est un nombre ou une chaîne numérique valide.
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si la valeur est numérique, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombres et chaînes numériques</caption>
     * var_dump(NNumber::isNumeric(100));     // true
     * var_dump(NNumber::isNumeric('42.75')); // true
     *
     * @example <caption>Exemple 2 : Valeurs non numériques</caption>
     * var_dump(NNumber::isNumeric('abc')); // false
     * var_dump(NNumber::isNumeric(null));  // false
     */
    public static function isNumeric(mixed $value): bool
    {
        if (self::isNumber($value)) {
            return true;
        }
        if (!is_string($value)) {
            return false;
        }
        $trimmed = trim($value);
        return $trimmed !== '' && is_numeric($trimmed);
    }

    /**
     * Vérifie si une valeur est un nombre entier (`int` ou `float` sans partie décimale).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est un entier, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre entier</caption>
     * var_dump(NNumber::isInteger(25));  // true
     * var_dump(NNumber::isInteger(-10)); // true
     *
     * @example <caption>Exemple 2 : Décimal ou chaîne</caption>
     * var_dump(NNumber::isInteger(25.5)); // false
     * var_dump(NNumber::isInteger('25')); // false
     */
    public static function isInteger(mixed $value): bool
    {
        if (is_int($value)) {
            return true;
        }
        return is_float($value) && is_finite($value) && floor($value) === $value;
    }

    /**
     * Vérifie si une valeur est un nombre décimal non entier.
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est un nombre décimal, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre décimal</caption>
     * var_dump(NNumber::isFloat(3.14)); // true
     *
     * @example <caption>Exemple 2 : Nombre entier</caption>
     * var_dump(NNumber::isFloat(10));   // false
     * var_dump(NNumber::isFloat(10.0)); // false
     */
    public static function isFloat(mixed $value): bool
    {
        return self::isNumber($value) && !self::isInteger($value);
    }

    /**
     * Vérifie si un nombre est pair.
     *
     * @param mixed $value Nombre à tester.
     * @return bool `true` si le nombre est pair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre pair</caption>
     * var_dump(NNumber::isEven(4)); // true
     *
     * @example <caption>Exemple 2 : Nombre impair</caption>
     * var_dump(NNumber::isEven(7)); // false
     */
    public static function isEven(mixed $value): bool
    {
        return self::isInteger($value) && ((int) $value % 2 === 0);
    }

    /**
     * Vérifie si un nombre est impair.
     *
     * @param mixed $value Nombre à tester.
     * @return bool `true` si le nombre est impair, sinon `false`.
     *
     * @example <caption>Exemple 1 : Nombre impair</caption>
     * var_dump(NNumber::isOdd(3));  // true
     * var_dump(NNumber::isOdd(-5)); // true
     *
     * @example <caption>Exemple 2 : Nombre pair</caption>
     * var_dump(NNumber::isOdd(8)); // false
     */
    public static function isOdd(mixed $value): bool
    {
        return self::isInteger($value) && (abs((int) $value % 2) === 1);
    }

    /**
     * Vérifie si un nombre est positif.
     *
     * @param mixed $value Nombre à tester.
     * @param bool $includeZero Considère `0` comme positif si `true`.
     * @return bool `true` si le nombre est positif, sinon `false`.
     *
     * @example <caption>Exemple 1 : Strictement positif</caption>
     * var_dump(NNumber::isPositive(10)); // true
     * var_dump(NNumber::isPositive(0));  // false
     *
     * @example <caption>Exemple 2 : Positif ou nul</caption>
     * var_dump(NNumber::isPositive(0, true)); // true
     */
    public static function isPositive(mixed $value, bool $includeZero = false): bool
    {
        if (!self::isNumber($value)) {
            return false;
        }
        return $includeZero ? $value >= 0 : $value > 0;
    }

    /**
     * Vérifie si un nombre est négatif.
     *
     * @param mixed $value Nombre à tester.
     * @param bool $includeZero Considère `0` comme négatif si `true`.
     * @return bool `true` si le nombre est négatif, sinon `false`.
     *
     * @example <caption>Exemple 1 : Strictement négatif</caption>
     * var_dump(NNumber::isNegative(-5)); // true
     * var_dump(NNumber::isNegative(0));  // false
     *
     * @example <caption>Exemple 2 : Négatif ou nul</caption>
     * var_dump(NNumber::isNegative(0, true)); // true
     */
    public static function isNegative(mixed $value, bool $includeZero = false): bool
    {
        if (!self::isNumber($value)) {
            return false;
        }
        return $includeZero ? $value <= 0 : $value < 0;
    }

    /**
     * Vérifie si un nombre est compris entre `$min` et `$max`.
     *
     * @param mixed $value Nombre à tester.
     * @param mixed $min Borne inférieure.
     * @param mixed $max Borne supérieure.
     * @param bool $inclusive Inclut les bornes si `true`.
     * @return bool `true` si `$value` est dans l'intervalle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Intervalle inclusif</caption>
     * var_dump(NNumber::isBetween(10, 10, 20)); // true
     *
     * @example <caption>Exemple 2 : Intervalle exclusif</caption>
     * var_dump(NNumber::isBetween(10, 10, 20, false)); // false
     */
    public static function isBetween(mixed $value, mixed $min, mixed $max, bool $inclusive = true): bool
    {
        if (!self::isNumber($value) || !self::isNumber($min) || !self::isNumber($max)) {
            return false;
        }
        $lower = min($min, $max);
        $upper = max($min, $max);
        return $inclusive
            ? ($value >= $lower && $value <= $upper)
            : ($value > $lower && $value < $upper);
    }

    /**
     * Compare deux nombres avec une tolérance optionnelle.
     *
     * @param mixed $numA Premier nombre.
     * @param mixed $numB Second nombre.
     * @param float $tolerance Marge d'écart maximale autorisée.
     * @return bool `true` si les nombres sont égaux à `$tolerance` près, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison exacte</caption>
     * var_dump(NNumber::equals(42, 42)); // true
     *
     * @example <caption>Exemple 2 : Comparaison avec tolérance</caption>
     * var_dump(NNumber::equals(0.1 + 0.2, 0.3, 1e-9)); // true
     */
    public static function equals(mixed $numA, mixed $numB, float $tolerance = 0.0): bool
    {
        if (!self::isNumber($numA) || !self::isNumber($numB)) {
            return false;
        }
        $eps = max(0.0, $tolerance);
        return abs((float) $numA - (float) $numB) <= $eps;
    }

    /**
     * Convertit une valeur en entier, ou retourne `$defaultValue` en cas d'échec.
     *
     * @param mixed $value Valeur à convertir.
     * @param int $defaultValue Valeur de repli.
     * @param int $radix Base numérique (`2` à `36`).
     * @return int Entier converti ou `$defaultValue`.
     *
     * @example <caption>Exemple 1 : Chaîne en entier</caption>
     * echo NNumber::toInt('128');      // 128
     * echo NNumber::toInt('invalide'); // 0
     *
     * @example <caption>Exemple 2 : Base hexadécimale</caption>
     * echo NNumber::toInt('FF', 0, 16); // 255
     */
    public static function toInt(mixed $value, int $defaultValue = 0, int $radix = 10): int
    {
        if (is_int($value)) {
            return $value;
        }
        if (is_float($value) && is_finite($value)) {
            return (int) $value;
        }
        if (!is_string($value)) {
            return $defaultValue;
        }
        $trimmed = trim($value);
        if ($trimmed === '') {
            return $defaultValue;
        }
        if ($radix === 10) {
            return preg_match('/^[+-]?\d+/', $trimmed, $m) === 1 ? (int) $m[0] : $defaultValue;
        }
        if (preg_match('/^[+-]?[0-9a-zA-Z]+$/', $trimmed) !== 1) {
            return $defaultValue;
        }
        $sign = str_starts_with($trimmed, '-') ? -1 : 1;
        $digits = ltrim($trimmed, '+-');
        return $sign * (int) base_convert($digits, $radix, 10);
    }

    /**
     * Convertit une valeur en nombre décimal, ou retourne `$defaultValue` en cas d'échec.
     *
     * @param mixed $value Valeur à convertir.
     * @param int|float $defaultValue Valeur de repli.
     * @return float Nombre décimal ou `$defaultValue`.
     *
     * @example <caption>Exemple 1 : Point ou virgule</caption>
     * echo NNumber::toFloat('12.75'); // 12.75
     * echo NNumber::toFloat('12,75'); // 12.75
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * echo NNumber::toFloat('erreur', -1); // -1.0
     */
    public static function toFloat(mixed $value, int|float $defaultValue = 0.0): float
    {
        if (self::isNumber($value)) {
            return (float) $value;
        }
        if (!is_string($value)) {
            return (float) $defaultValue;
        }
        $normalized = str_replace(',', '.', trim($value));
        if ($normalized === '' || !is_numeric($normalized)) {
            return (float) $defaultValue;
        }
        $parsed = (float) $normalized;
        return is_finite($parsed) ? $parsed : (float) $defaultValue;
    }

    /**
     * Contraint un nombre dans l'intervalle `[$min, $max]`.
     *
     * @param int|float $value Nombre à borner.
     * @param int|float $min Borne minimale.
     * @param int|float $max Borne maximale.
     * @return int|float Nombre borné entre `$min` et `$max`.
     *
     * @example <caption>Exemple 1 : Bornage entre 0 et 100</caption>
     * echo NNumber::clamp(120, 0, 100); // 100
     *
     * @example <caption>Exemple 2 : Valeur déjà dans l'intervalle</caption>
     * echo NNumber::clamp(45, 0, 100); // 45
     */
    public static function clamp(int|float $value, int|float $min, int|float $max): int|float
    {
        $lower = min($min, $max);
        $upper = max($min, $max);
        return min(max($value, $lower), $upper);
    }

    /**
     * Arrondit un nombre au plus proche selon le nombre de décimales.
     *
     * @param int|float $value Nombre à arrondir.
     * @param int $decimals Nombre de décimales.
     * @return float Nombre arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à l'entier</caption>
     * echo NNumber::round(4.6); // 5.0
     *
     * @example <caption>Exemple 2 : Arrondi à 2 décimales</caption>
     * echo NNumber::round(3.14159, 2); // 3.14
     */
    public static function round(int|float $value, int $decimals = 0): float
    {
        $dec = max(0, $decimals);
        $val = (float) $value;
        $rounded = round($val + ($val >= 0 ? 1e-12 : -1e-12), $dec, PHP_ROUND_HALF_UP);
        return $rounded == 0.0 ? 0.0 : $rounded;
    }

    /**
     * Arrondit un nombre à l'inférieur selon le nombre de décimales.
     *
     * @param int|float $value Nombre à arrondir.
     * @param int $decimals Nombre de décimales.
     * @return float Nombre arrondi à l'inférieur.
     *
     * @example <caption>Exemple 1 : Entier inférieur</caption>
     * echo NNumber::floor(4.9); // 4.0
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * echo NNumber::floor(3.149, 2); // 3.14
     */
    public static function floor(int|float $value, int $decimals = 0): float
    {
        $dec = max(0, $decimals);
        $factor = 10 ** $dec;
        return floor(((float) $value) * $factor) / $factor;
    }

    /**
     * Arrondit un nombre au supérieur selon le nombre de décimales.
     *
     * @param int|float $value Nombre à arrondir.
     * @param int $decimals Nombre de décimales.
     * @return float Nombre arrondi au supérieur.
     *
     * @example <caption>Exemple 1 : Entier supérieur</caption>
     * echo NNumber::ceil(4.1); // 5.0
     *
     * @example <caption>Exemple 2 : À 2 décimales</caption>
     * echo NNumber::ceil(3.141, 2); // 3.15
     */
    public static function ceil(int|float $value, int $decimals = 0): float
    {
        $dec = max(0, $decimals);
        $factor = 10 ** $dec;
        return ceil(((float) $value) * $factor) / $factor;
    }

    /**
     * Calcule le pourcentage de `$part` par rapport à `$total`.
     *
     * @param int|float $part Valeur partielle.
     * @param int|float $total Valeur totale.
     * @param int $decimals Nombre de décimales.
     * @return float Pourcentage calculé, ou `0.0` si `$total` est nul.
     *
     * @example <caption>Exemple 1 : Taux de réussite</caption>
     * echo NNumber::percentage(45, 60); // 75.0
     *
     * @example <caption>Exemple 2 : Total nul</caption>
     * echo NNumber::percentage(10, 0); // 0.0
     */
    public static function percentage(int|float $part, int|float $total, int $decimals = 2): float
    {
        if ((float) $total == 0.0) {
            return 0.0;
        }
        return self::round(((float) $part / (float) $total) * 100, $decimals);
    }

    /**
     * Calcule la valeur correspondant à `$percent` % de `$total`.
     *
     * @param int|float $percent Pourcentage à appliquer.
     * @param int|float $total Valeur de base.
     * @param int $decimals Nombre de décimales.
     * @return float Valeur calculée.
     *
     * @example <caption>Exemple 1 : Remise de 15% sur 200</caption>
     * echo NNumber::percentageOf(15, 200); // 30.0
     *
     * @example <caption>Exemple 2 : Taxe de 18% sur 15 000</caption>
     * echo NNumber::percentageOf(18, 15000); // 2700.0
     */
    public static function percentageOf(int|float $percent, int|float $total, int $decimals = 2): float
    {
        return self::round(((float) $percent / 100) * (float) $total, $decimals);
    }

    /**
     * Calcule la somme des nombres d'un tableau.
     *
     * @param array<int|float|string> $numbers Tableau de nombres.
     * @return int|float Somme totale.
     *
     * @example <caption>Exemple 1 : Somme d'une liste</caption>
     * echo NNumber::sum([100, 250, 50]); // 400
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * echo NNumber::sum([]); // 0
     */
    public static function sum(array $numbers = []): int|float
    {
        if ($numbers === []) {
            return 0;
        }
        $total = 0;
        foreach ($numbers as $val) {
            if (self::isNumeric($val)) {
                $total += is_int($val) ? $val : (float) $val;
            }
        }
        return $total;
    }

    /**
     * Calcule la moyenne arithmétique d'un tableau de nombres.
     *
     * @param array<int|float|string> $numbers Tableau de nombres.
     * @param int $decimals Nombre de décimales.
     * @return float Moyenne calculée.
     *
     * @example <caption>Exemple 1 : Moyenne exacte</caption>
     * echo NNumber::average([12, 15, 18]); // 15.0
     *
     * @example <caption>Exemple 2 : Moyenne arrondie</caption>
     * echo NNumber::average([10, 11, 13], 2); // 11.33
     */
    public static function average(array $numbers = [], int $decimals = 2): float
    {
        if ($numbers === []) {
            return 0.0;
        }
        return self::round(self::sum($numbers) / count($numbers), $decimals);
    }

    /**
     * Retourne la plus petite valeur d'un tableau de nombres.
     *
     * @param array<int|float|string> $numbers Tableau de nombres.
     * @return int|float|null Valeur minimale, ou `null` si vide.
     *
     * @example <caption>Exemple 1 : Minimum d'un tableau</caption>
     * echo NNumber::min([45, 12, 89, 3]); // 3
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * var_dump(NNumber::min([])); // null
     */
    public static function min(array $numbers = []): int|float|null
    {
        if ($numbers === []) {
            return null;
        }
        $mapped = array_map(static fn (mixed $v): int|float => is_int($v) ? $v : (float) $v, $numbers);
        return min($mapped);
    }

    /**
     * Retourne la plus grande valeur d'un tableau de nombres.
     *
     * @param array<int|float|string> $numbers Tableau de nombres.
     * @return int|float|null Valeur maximale, ou `null` si vide.
     *
     * @example <caption>Exemple 1 : Maximum d'un tableau</caption>
     * echo NNumber::max([45, 12, 89, 3]); // 89
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * var_dump(NNumber::max([])); // null
     */
    public static function max(array $numbers = []): int|float|null
    {
        if ($numbers === []) {
            return null;
        }
        $mapped = array_map(static fn (mixed $v): int|float => is_int($v) ? $v : (float) $v, $numbers);
        return max($mapped);
    }

    /**
     * Génère un entier aléatoire entre `$min` et `$max` inclus.
     *
     * @param int|float $min Borne minimale.
     * @param int|float $max Borne maximale.
     * @return int Entier aléatoire.
     *
     * @example <caption>Exemple 1 : Dé à 6 faces</caption>
     * $de = NNumber::randomInt(1, 6);
     * var_dump(NNumber::isBetween($de, 1, 6)); // true
     *
     * @example <caption>Exemple 2 : Valeurs par défaut</caption>
     * var_dump(NNumber::isInteger(NNumber::randomInt())); // true
     */
    public static function randomInt(int|float $min = 0, int|float $max = 100): int
    {
        $lower = (int) ceil(min($min, $max));
        $upper = (int) floor(max($min, $max));
        if ($lower > $upper) {
            return $lower;
        }
        return random_int($lower, $upper);
    }

    /**
     * Génère un nombre décimal aléatoire entre `$min` et `$max`.
     *
     * @param int|float $min Borne minimale.
     * @param int|float $max Borne maximale.
     * @param int $decimals Nombre de décimales.
     * @return float Nombre décimal aléatoire.
     *
     * @example <caption>Exemple 1 : Entre 0 et 1</caption>
     * $val = NNumber::randomFloat();
     * var_dump(NNumber::isBetween($val, 0, 1)); // true
     *
     * @example <caption>Exemple 2 : Entre 10 et 50</caption>
     * $prix = NNumber::randomFloat(10, 50, 2);
     * var_dump(NNumber::isBetween($prix, 10, 50)); // true
     */
    public static function randomFloat(int|float $min = 0, int|float $max = 1, int $decimals = 2): float
    {
        $lower = (float) min($min, $max);
        $upper = (float) max($min, $max);
        $ratio = random_int(0, PHP_INT_MAX) / PHP_INT_MAX;
        return self::round($lower + ($upper - $lower) * $ratio, $decimals);
    }

    /**
     * Formate un nombre avec séparateurs de milliers et décimales.
     *
     * @param int|float|string $value Nombre à formater.
     * @param array|string $options Options (`decimals`, `thousandsSeparator`, `decimalSeparator`).
     * @return string Nombre formaté.
     *
     * @example <caption>Exemple 1 : Entier avec espaces</caption>
     * echo NNumber::format(1250000); // '1 250 000'
     *
     * @example <caption>Exemple 2 : Décimales et séparateurs personnalisés</caption>
     * echo NNumber::format(1250000.5, ['decimals' => 2, 'thousandsSeparator' => ',', 'decimalSeparator' => '.']); // '1,250,000.50'
     */
    public static function format(int|float|string $value, array|string $options = []): string
    {
        $opts = is_array($options) ? $options : (json_decode($options, true) ?: []);
        $dec = max(0, (int) ($opts['decimals'] ?? 0));
        $thousandsSep = isset($opts['thousandsSeparator']) && is_string($opts['thousandsSeparator'])
            ? $opts['thousandsSeparator']
            : ' ';
        $decimalSep = isset($opts['decimalSeparator']) && is_string($opts['decimalSeparator'])
            ? $opts['decimalSeparator']
            : ',';

        $num = self::toFloat($value, 0.0);
        $isNeg = $num < 0;
        $formatted = number_format(abs($num), $dec, $decimalSep, $thousandsSep);
        return $isNeg ? '-' . $formatted : $formatted;
    }

    /**
     * Formate une taille en octets vers une unité lisible (`o`, `Ko`, `Mo`, `Go`, `To`, `Po`).
     *
     * @param int|float $bytes Taille en octets.
     * @param int $decimals Nombre maximal de décimales.
     * @return string Taille formatée avec son unité.
     *
     * @example <caption>Exemple 1 : Conversion en Ko et Mo</caption>
     * echo NNumber::formatBytes(1024);    // '1 Ko'
     * echo NNumber::formatBytes(1572864); // '1.5 Mo'
     *
     * @example <caption>Exemple 2 : Taille nulle</caption>
     * echo NNumber::formatBytes(0); // '0 o'
     */
    public static function formatBytes(int|float $bytes, int $decimals = 2): string
    {
        $b = (float) $bytes;
        if ($b <= 0.0) {
            return '0 o';
        }
        $units = ['o', 'Ko', 'Mo', 'Go', 'To', 'Po'];
        $k = 1024;
        $i = min((int) floor(log($b, $k)), count($units) - 1);
        $value = self::round($b / ($k ** $i), $decimals);
        $formatted = fmod($value, 1.0) === 0.0 ? (string) (int) $value : (string) $value;
        return $formatted . ' ' . $units[$i];
    }

    /**
     * Complète un entier avec des zéros en tête jusqu'à la longueur spécifiée.
     *
     * @param int|float|string $value Nombre à compléter.
     * @param int $length Longueur minimale souhaitée.
     * @return string Chaîne complétée avec des zéros.
     *
     * @example <caption>Exemple 1 : Sur 2 chiffres</caption>
     * echo NNumber::pad(7); // '07'
     *
     * @example <caption>Exemple 2 : Sur 5 chiffres</caption>
     * echo NNumber::pad(42, 5); // '00042'
     */
    public static function pad(int|float|string $value, int $length = 2): string
    {
        $num = self::toInt($value, 0);
        $sign = $num < 0 ? '-' : '';
        $digits = str_pad((string) abs($num), max(1, $length), '0', STR_PAD_LEFT);
        return $sign . $digits;
    }
}
