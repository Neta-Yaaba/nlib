<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de manipulation, calcul et formatage des montants financiers.
 *
 * @example <caption>Exemple 1 : Calculs financiers et formatage</caption>
 * $total = NAmount::add(19.99, 5.01);
 * echo NAmount::format($total, 'EUR'); // '25,00 €'
 * echo NAmount::format(125000, 'XOF', ['decimals' => 0]); // '125 000 FCFA'
 *
 * @example <caption>Exemple 2 : TVA, remises et répartition</caption>
 * echo NAmount::addTax(100, 18); // 118
 * print_r(NAmount::extractTax(118, 18)); // ['ht' => 100.0, 'tax' => 18.0, 'ttc' => 118.0]
 * print_r(NAmount::allocate(100, 3)); // [33.34, 33.33, 33.33]
 */
class NAmount
{
    /**
     * Arrondit un montant financier selon le nombre de décimales souhaité.
     *
     * @param float $value Montant brut à arrondir.
     * @param int $decimals Nombre de décimales (`0` pour XOF/XAF/JPY, `2` pour EUR/USD).
     * @return float Montant arrondi.
     *
     * @example <caption>Exemple 1 : Arrondi à 2 décimales</caption>
     * // Interne : self::roundAmount(10.555, 2) -> 10.56
     *
     * @example <caption>Exemple 2 : Arrondi à 0 décimale</caption>
     * // Interne : self::roundAmount(1500.6, 0) -> 1501.0
     */
    private static function roundAmount(float $value, int $decimals = 2): float
    {
        $d = max(0, $decimals);
        $rounded = round($value + ($value >= 0 ? 1e-12 : -1e-12), $d, PHP_ROUND_HALF_UP);
        return $rounded == 0.0 ? 0.0 : $rounded;
    }

    /**
     * Retourne le symbole d'affichage associé à un code ou symbole de devise.
     *
     * @param string $currency Code ISO (`EUR`, `USD`, `XOF`, `XAF`, `GBP`, `CAD`, `CHF`, `JPY`, `CNY`, `MAD`, `NGN`) ou symbole.
     * @return string Symbole de la devise.
     *
     * @example <caption>Exemple 1 : Code ISO vers symbole</caption>
     * // Interne : self::resolveCurrencySymbol('EUR') -> '€'
     *
     * @example <caption>Exemple 2 : Franc CFA</caption>
     * // Interne : self::resolveCurrencySymbol('XOF') -> 'FCFA'
     */
    private static function resolveCurrencySymbol(string $currency = ''): string
    {
        $trimmed = trim($currency);
        if ($trimmed === '') {
            return '';
        }

        $map = [
            'EUR' => '€',
            'USD' => '$',
            'GBP' => '£',
            'XOF' => 'FCFA',
            'XAF' => 'FCFA',
            'CAD' => '$ CA',
            'CHF' => 'CHF',
            'JPY' => '¥',
            'CNY' => '¥',
            'MAD' => 'DH',
            'NGN' => '₦',
        ];

        return $map[strtoupper($trimmed)] ?? $trimmed;
    }

    /**
     * Normalise les options passées sous forme de tableau associatif ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif normalisé.
     *
     * @example <caption>Exemple 1 : Options en tableau</caption>
     * // Interne : self::parseOptions(['decimals' => 0])
     *
     * @example <caption>Exemple 2 : Options en JSON</caption>
     * // Interne : self::parseOptions('{"allowNegative":true}')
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
     * Vérifie si une valeur est un montant valide.
     *
     * @param mixed $value Valeur à tester.
     * @param array|string $options Options de validation (`allowNegative`, `allowZero`).
     * @return bool `true` si le montant est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Montants positifs valides</caption>
     * var_dump(NAmount::isValid(1500.50)); // true
     * var_dump(NAmount::isValid('1 250,00 €')); // true
     *
     * @example <caption>Exemple 2 : Montants négatifs</caption>
     * var_dump(NAmount::isValid(-50)); // false
     * var_dump(NAmount::isValid(-50, ['allowNegative' => true])); // true
     */
    public static function isValid(mixed $value, array|string $options = []): bool
    {
        $parsed = self::parse($value, null);
        if ($parsed === null) {
            return false;
        }

        $opts = self::parseOptions($options);
        $allowNegative = ($opts['allowNegative'] ?? false) === true;
        $allowZero = ($opts['allowZero'] ?? true) !== false;

        if (!$allowNegative && $parsed < 0) {
            return false;
        }
        if (!$allowZero && $parsed == 0.0) {
            return false;
        }
        return true;
    }

    /**
     * Convertit une chaîne monétaire ou un nombre en montant numérique.
     *
     * @param mixed $value Valeur ou chaîne monétaire à analyser.
     * @param int|float|null $fallback Valeur retournée en cas d'échec.
     * @return int|float|null Montant numérique ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Analyser une chaîne formatée</caption>
     * echo NAmount::parse('12 500,75 €'); // 12500.75
     * echo NAmount::parse('250 000 FCFA'); // 250000
     *
     * @example <caption>Exemple 2 : Format anglo-saxon ou valeur invalide</caption>
     * echo NAmount::parse('$1,250.50'); // 1250.5
     * var_dump(NAmount::parse('aucun', null)); // null
     */
    public static function parse(mixed $value, int|float|null $fallback = 0): int|float|null
    {
        if (is_int($value) || is_float($value)) {
            return is_finite((float) $value) ? $value : $fallback;
        }
        if (!is_string($value)) {
            return $fallback;
        }

        $cleaned = trim((string) preg_replace('/[^\d.,+-]/', '', $value));
        if ($cleaned === '' || preg_match('/\d/', $cleaned) !== 1) {
            return $fallback;
        }

        $lastComma = strrpos($cleaned, ',');
        $lastDot = strrpos($cleaned, '.');
        $normalized = $cleaned;

        if ($lastComma !== false && $lastDot !== false) {
            if ($lastComma > $lastDot) {
                $normalized = str_replace(['.', ','], ['', '.'], $cleaned);
            } else {
                $normalized = str_replace(',', '', $cleaned);
            }
        } elseif ($lastComma !== false) {
            $parts = explode(',', $cleaned);
            if (count($parts) === 2) {
                $normalized = $parts[0] . '.' . $parts[1];
            } else {
                $normalized = str_replace(',', '', $cleaned);
            }
        }

        if (!is_numeric($normalized)) {
            return $fallback;
        }

        $num = (float) $normalized;
        return is_finite($num) ? $num : $fallback;
    }

    /**
     * Compare deux montants à la précision décimale spécifiée.
     *
     * @param int|float|string $amountA Premier montant.
     * @param int|float|string $amountB Second montant.
     * @param int $decimals Précision décimale de comparaison.
     * @return bool `true` si les montants sont égaux, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison de nombres décimaux</caption>
     * var_dump(NAmount::equals(0.1 + 0.2, 0.3)); // true
     *
     * @example <caption>Exemple 2 : Comparer un nombre et une chaîne</caption>
     * var_dump(NAmount::equals(1500, '1 500,00 €')); // true
     */
    public static function equals(int|float|string $amountA, int|float|string $amountB, int $decimals = 2): bool
    {
        $a = self::parse($amountA, null);
        $b = self::parse($amountB, null);
        if ($a === null || $b === null) {
            return false;
        }
        return self::toMinorUnits($a, $decimals) === self::toMinorUnits($b, $decimals);
    }

    /**
     * Convertit un montant en sous-unités entières (ex. centimes).
     *
     * @param int|float|string $amount Montant en unité majeure.
     * @param int $decimals Nombre de décimales de la devise.
     * @return int Montant entier en sous-unités.
     *
     * @example <caption>Exemple 1 : Convertir des euros en centimes</caption>
     * echo NAmount::toMinorUnits(19.99); // 1999
     *
     * @example <caption>Exemple 2 : Convertir une chaîne formatée</caption>
     * echo NAmount::toMinorUnits('1 250,50 €'); // 125050
     */
    public static function toMinorUnits(int|float|string $amount, int $decimals = 2): int
    {
        $parsed = (float) (self::parse($amount, 0) ?? 0);
        $factor = 10 ** max(0, $decimals);
        return (int) round(($parsed + ($parsed >= 0 ? 1e-12 : -1e-12)) * $factor, 0, PHP_ROUND_HALF_UP);
    }

    /**
     * Convertit un montant exprimé en sous-unités vers l'unité majeure.
     *
     * @param int|float|string $minorUnits Montant en sous-unités.
     * @param int $decimals Nombre de décimales de la devise.
     * @return float Montant en unité majeure.
     *
     * @example <caption>Exemple 1 : Convertir des centimes en euros</caption>
     * echo NAmount::fromMinorUnits(1999); // 19.99
     *
     * @example <caption>Exemple 2 : Avec 3 décimales</caption>
     * echo NAmount::fromMinorUnits(15500, 3); // 15.5
     */
    public static function fromMinorUnits(int|float|string $minorUnits, int $decimals = 2): float
    {
        $parsed = (float) (self::parse($minorUnits, 0) ?? 0);
        $factor = 10 ** max(0, $decimals);
        return self::roundAmount($parsed / $factor, $decimals);
    }

    /**
     * Additionne deux montants ou un tableau de montants.
     *
     * @param int|float|string|array $amountA Premier montant ou tableau de montants.
     * @param int|float|string|null $amountB Second montant ou précision décimale si `$amountA` est un tableau.
     * @param int $decimals Précision décimale.
     * @return float Somme arrondie.
     *
     * @example <caption>Exemple 1 : Additionner deux montants</caption>
     * echo NAmount::add(19.99, 5.01); // 25.0
     *
     * @example <caption>Exemple 2 : Additionner un tableau de montants</caption>
     * echo NAmount::add([10.10, 20.20, 30.30]); // 60.6
     */
    public static function add(int|float|string|array $amountA, int|float|string|null $amountB = null, int $decimals = 2): float
    {
        if (is_array($amountA)) {
            $d = is_int($amountB) ? $amountB : $decimals;
            $totalMinor = 0;
            foreach ($amountA as $item) {
                $totalMinor += self::toMinorUnits($item, $d);
            }
            return self::fromMinorUnits($totalMinor, $d);
        }

        $totalMinor = self::toMinorUnits($amountA, $decimals) + self::toMinorUnits($amountB ?? 0, $decimals);
        return self::fromMinorUnits($totalMinor, $decimals);
    }

    /**
     * Soustrait `$amountB` de `$amountA`.
     *
     * @param int|float|string $amountA Montant initial.
     * @param int|float|string $amountB Montant à déduire.
     * @param int $decimals Précision décimale.
     * @return float Différence arrondie.
     *
     * @example <caption>Exemple 1 : Soustraction simple</caption>
     * echo NAmount::subtract(100, 19.99); // 80.01
     *
     * @example <caption>Exemple 2 : Soustraction avec chaînes formatées</caption>
     * echo NAmount::subtract('5 000 FCFA', '1 250 FCFA', 0); // 3750.0
     */
    public static function subtract(int|float|string $amountA, int|float|string $amountB, int $decimals = 2): float
    {
        $diffMinor = self::toMinorUnits($amountA, $decimals) - self::toMinorUnits($amountB, $decimals);
        return self::fromMinorUnits($diffMinor, $decimals);
    }

    /**
     * Multiplie un montant par un facteur.
     *
     * @param int|float|string $amount Montant de base.
     * @param int|float|string $factor Multiplicateur.
     * @param int $decimals Précision décimale.
     * @return float Produit arrondi.
     *
     * @example <caption>Exemple 1 : Prix unitaire multiplié par une quantité</caption>
     * echo NAmount::multiply(19.99, 3); // 59.97
     *
     * @example <caption>Exemple 2 : Coefficient décimal</caption>
     * echo NAmount::multiply(150, 1.5); // 225.0
     */
    public static function multiply(int|float|string $amount, int|float|string $factor, int $decimals = 2): float
    {
        $a = (float) (self::parse($amount, 0) ?? 0);
        $f = (float) (self::parse($factor, 0) ?? 0);
        return self::roundAmount($a * $f, $decimals);
    }

    /**
     * Divise un montant par un diviseur non nul.
     *
     * @param int|float|string $amount Montant à diviser.
     * @param int|float|string $divisor Diviseur.
     * @param int $decimals Précision décimale.
     * @return float Quotient arrondi, ou `0.0` si le diviseur est nul.
     *
     * @example <caption>Exemple 1 : Division exacte</caption>
     * echo NAmount::divide(100, 4); // 25.0
     *
     * @example <caption>Exemple 2 : Arrondi à 2 décimales</caption>
     * echo NAmount::divide(100, 3); // 33.33
     */
    public static function divide(int|float|string $amount, int|float|string $divisor, int $decimals = 2): float
    {
        $a = (float) (self::parse($amount, 0) ?? 0);
        $d = (float) (self::parse($divisor, 0) ?? 0);
        if ($d == 0.0) {
            return 0.0;
        }
        return self::roundAmount($a / $d, $decimals);
    }

    /**
     * Répartit un montant en parts égales ou selon des ratios.
     *
     * @param int|float|string $amount Montant total à répartir.
     * @param int|array<int|float> $partsOrRatios Nombre de parts égales ou tableau de poids.
     * @param int $decimals Précision décimale.
     * @return float[] Tableau des montants répartis.
     *
     * @example <caption>Exemple 1 : Répartition en 3 parts égales</caption>
     * print_r(NAmount::allocate(100, 3)); // [33.34, 33.33, 33.33]
     *
     * @example <caption>Exemple 2 : Répartition par ratios</caption>
     * print_r(NAmount::allocate(250, [50, 30, 20])); // [125.0, 75.0, 50.0]
     */
    public static function allocate(int|float|string $amount, int|array $partsOrRatios, int $decimals = 2): array
    {
        $totalMinor = self::toMinorUnits($amount, $decimals);
        $ratios = [];

        if (is_int($partsOrRatios) && $partsOrRatios > 0) {
            $ratios = array_fill(0, $partsOrRatios, 1.0);
        } elseif (is_array($partsOrRatios) && count($partsOrRatios) > 0) {
            foreach ($partsOrRatios as $r) {
                $ratios[] = max(0.0, (float) $r);
            }
        } else {
            return [];
        }

        $totalRatio = array_sum($ratios);
        if ($totalRatio <= 0.0) {
            return array_fill(0, count($ratios), 0.0);
        }

        $remainder = $totalMinor;
        $shares = [];
        foreach ($ratios as $ratio) {
            $share = (int) (($totalMinor * $ratio) / $totalRatio);
            $remainder -= $share;
            $shares[] = $share;
        }

        $step = $remainder >= 0 ? 1 : -1;
        $count = count($shares);
        $i = 0;
        while ($remainder !== 0) {
            $shares[$i % $count] += $step;
            $remainder -= $step;
            $i++;
        }

        return array_map(
            static fn (int $s): float => self::fromMinorUnits($s, $decimals),
            $shares
        );
    }

    /**
     * Calcule le montant de la taxe sur un montant hors taxe (HT).
     *
     * @param int|float|string $amountHT Montant Hors Taxes (HT).
     * @param int|float|string $taxRate Taux de taxe en pourcentage.
     * @param int $decimals Précision décimale.
     * @return float Montant de la taxe.
     *
     * @example <caption>Exemple 1 : TVA à 20% sur 150 € HT</caption>
     * echo NAmount::taxAmount(150, 20); // 30.0
     *
     * @example <caption>Exemple 2 : TVA à 18% sans décimale</caption>
     * echo NAmount::taxAmount(10000, 18, 0); // 1800.0
     */
    public static function taxAmount(int|float|string $amountHT, int|float|string $taxRate, int $decimals = 2): float
    {
        $ht = (float) (self::parse($amountHT, 0) ?? 0);
        $rate = (float) (self::parse($taxRate, 0) ?? 0);
        return self::roundAmount(($ht * $rate) / 100, $decimals);
    }

    /**
     * Ajoute une taxe à un montant HT pour obtenir le montant TTC.
     *
     * @param int|float|string $amountHT Montant Hors Taxes (HT).
     * @param int|float|string $taxRate Taux de taxe en pourcentage.
     * @param int $decimals Précision décimale.
     * @return float Montant Toutes Taxes Comprises (TTC).
     *
     * @example <caption>Exemple 1 : Calculer le TTC à 20%</caption>
     * echo NAmount::addTax(100, 20); // 120.0
     *
     * @example <caption>Exemple 2 : Calculer le TTC à 18%</caption>
     * echo NAmount::addTax(50000, 18, 0); // 59000.0
     */
    public static function addTax(int|float|string $amountHT, int|float|string $taxRate, int $decimals = 2): float
    {
        $ht = (float) (self::parse($amountHT, 0) ?? 0);
        $tax = self::taxAmount($ht, $taxRate, $decimals);
        return self::add($ht, $tax, $decimals);
    }

    /**
     * Extrait le montant HT et la taxe à partir d'un montant TTC.
     *
     * @param int|float|string $amountTTC Montant Toutes Taxes Comprises (TTC).
     * @param int|float|string $taxRate Taux de taxe en pourcentage.
     * @param int $decimals Précision décimale.
     * @return array{ht: float, tax: float, ttc: float} Détail `ht`, `tax` et `ttc`.
     *
     * @example <caption>Exemple 1 : Extraire HT et TVA à 20%</caption>
     * print_r(NAmount::extractTax(120, 20)); // ['ht' => 100.0, 'tax' => 20.0, 'ttc' => 120.0]
     *
     * @example <caption>Exemple 2 : Extraire HT et TVA à 18%</caption>
     * print_r(NAmount::extractTax(118, 18)); // ['ht' => 100.0, 'tax' => 18.0, 'ttc' => 118.0]
     */
    public static function extractTax(int|float|string $amountTTC, int|float|string $taxRate, int $decimals = 2): array
    {
        $ttc = self::roundAmount((float) (self::parse($amountTTC, 0) ?? 0), $decimals);
        $rate = (float) (self::parse($taxRate, 0) ?? 0);
        $divisor = 1 + ($rate / 100);

        if ($divisor == 0.0) {
            return ['ht' => 0.0, 'tax' => $ttc, 'ttc' => $ttc];
        }

        $ht = self::roundAmount($ttc / $divisor, $decimals);
        $tax = self::subtract($ttc, $ht, $decimals);
        return ['ht' => $ht, 'tax' => $tax, 'ttc' => $ttc];
    }

    /**
     * Applique un pourcentage de remise sur un montant.
     *
     * @param int|float|string $amount Montant initial.
     * @param int|float|string $discountPercent Pourcentage de remise.
     * @param int $decimals Précision décimale.
     * @return float Montant net après remise.
     *
     * @example <caption>Exemple 1 : Remise de 15%</caption>
     * echo NAmount::applyDiscount(200, 15); // 170.0
     *
     * @example <caption>Exemple 2 : Remise de 25%</caption>
     * echo NAmount::applyDiscount(99.90, 25); // 74.93
     */
    public static function applyDiscount(int|float|string $amount, int|float|string $discountPercent, int $decimals = 2): float
    {
        $base = self::roundAmount((float) (self::parse($amount, 0) ?? 0), $decimals);
        $rate = (float) (self::parse($discountPercent, 0) ?? 0);
        return self::roundAmount(($base * (100 - $rate)) / 100, $decimals);
    }

    /**
     * Convertit un montant selon un taux de change.
     *
     * @param int|float|string $amount Montant source.
     * @param int|float|string $exchangeRate Taux de change.
     * @param int $decimals Précision décimale cible.
     * @return float Montant converti.
     *
     * @example <caption>Exemple 1 : Convertir EUR vers XOF</caption>
     * echo NAmount::convert(100, 655.957, 0); // 65596.0
     *
     * @example <caption>Exemple 2 : Convertir USD vers EUR</caption>
     * echo NAmount::convert(250, 0.92, 2); // 230.0
     */
    public static function convert(int|float|string $amount, int|float|string $exchangeRate, int $decimals = 2): float
    {
        return self::multiply($amount, $exchangeRate, $decimals);
    }

    /**
     * Formate un montant avec séparateurs et devise optionnelle.
     *
     * @param int|float|string $amount Montant à formater.
     * @param string $currency Code ISO ou symbole de devise.
     * @param array|string $options Options (`decimals`, `thousandsSeparator`, `decimalSeparator`, `symbolPosition`, `showPlusSign`).
     * @return string Montant formaté, ou `''` si le montant est invalide.
     *
     * @example <caption>Exemple 1 : Formatage en Euros et Francs CFA</caption>
     * echo NAmount::format(1250.5, 'EUR'); // '1 250,50 €'
     * echo NAmount::format(75000, 'XOF');  // '75 000 FCFA'
     *
     * @example <caption>Exemple 2 : Formatage personnalisé en Dollars</caption>
     * echo NAmount::format(1250.5, 'USD', [
     *     'thousandsSeparator' => ',',
     *     'decimalSeparator' => '.',
     *     'symbolPosition' => 'before'
     * ]); // '$1,250.50'
     */
    public static function format(int|float|string $amount, string $currency = '', array|string $options = []): string
    {
        $num = self::parse($amount, null);
        if ($num === null) {
            return '';
        }

        $opts = self::parseOptions($options);
        $upperCurr = strtoupper(trim($currency));
        $isZeroDecimalCurrency = in_array($upperCurr, ['XOF', 'XAF', 'JPY', 'FCFA'], true);

        $decimals = isset($opts['decimals'])
            ? max(0, (int) $opts['decimals'])
            : ($isZeroDecimalCurrency ? 0 : 2);

        $thousandsSeparator = isset($opts['thousandsSeparator']) && is_string($opts['thousandsSeparator'])
            ? $opts['thousandsSeparator']
            : ' ';
        $decimalSeparator = isset($opts['decimalSeparator']) && is_string($opts['decimalSeparator'])
            ? $opts['decimalSeparator']
            : ',';
        $symbolPosition = isset($opts['symbolPosition']) && is_string($opts['symbolPosition'])
            ? $opts['symbolPosition']
            : 'after';
        $showPlusSign = ($opts['showPlusSign'] ?? false) === true;

        $rounded = self::roundAmount((float) $num, $decimals);
        $isNeg = $rounded < 0;
        $numberStr = number_format(abs($rounded), $decimals, $decimalSeparator, $thousandsSeparator);
        $sign = $isNeg ? '-' : ($showPlusSign && $rounded > 0 ? '+' : '');

        $symbol = self::resolveCurrencySymbol($currency);
        if ($symbol === '') {
            return $sign . $numberStr;
        }

        if ($symbolPosition === 'before') {
            return $sign . $symbol . $numberStr;
        }
        return $sign . $numberStr . ' ' . $symbol;
    }
}
