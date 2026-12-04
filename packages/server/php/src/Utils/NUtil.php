<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique transversal pour les identifiants uniques, la vérification de types, la temporisation et la résilience.
 *
 * @example <caption>Exemple 1 : Générer des identifiants et inspecter des types</caption>
 * echo NUtil::uuid();               // ex: 'f47ac10b-58cc-4372-a567-0e02b2c3d479'
 * echo NUtil::uid('usr_');          // ex: 'usr_m3k9z1_a8f4k2p9'
 * var_dump(NUtil::isEmpty(''));     // true
 * echo NUtil::getType([1, 2, 3]);   // 'array'
 *
 * @example <caption>Exemple 2 : Temporisation et nouvelles tentatives</caption>
 * NUtil::sleep(10);
 * $res = NUtil::retry(static fn (): string => 'ok', ['attempts' => 3, 'delayMs' => 10]);
 */
class NUtil
{
    /**
     * Normalise des options passées sous forme de tableau ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['attempts' => 3])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"attempts":3}')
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
     * Génère un identifiant unique universel au format UUID v4.
     *
     * @return string Chaîne UUID v4 en minuscules.
     *
     * @example <caption>Exemple 1 : Générer un UUID v4</caption>
     * $id = NUtil::uuid();
     * echo strlen($id); // 36
     *
     * @example <caption>Exemple 2 : Vérifier la validité de l'UUID</caption>
     * var_dump(NUtil::isUuid(NUtil::uuid())); // true
     */
    public static function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return sprintf(
            '%s-%s-%s-%s-%s',
            substr($hex, 0, 8),
            substr($hex, 8, 4),
            substr($hex, 12, 4),
            substr($hex, 16, 4),
            substr($hex, 20, 12)
        );
    }

    /**
     * Vérifie si une valeur est un UUID valide (versions 1 à 5).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si la chaîne est un UUID valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : UUID valide</caption>
     * var_dump(NUtil::isUuid('f47ac10b-58cc-4372-a567-0e02b2c3d479')); // true
     *
     * @example <caption>Exemple 2 : Chaîne non UUID</caption>
     * var_dump(NUtil::isUuid('12345')); // false
     */
    public static function isUuid(mixed $value): bool
    {
        if (!is_string($value)) {
            return false;
        }
        return preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i', trim($value)) === 1;
    }

    /**
     * Génère un identifiant court unique horodaté avec préfixe optionnel.
     *
     * @param string $prefix Préfixe optionnel.
     * @param int $randomLength Nombre de caractères aléatoires après l'horodatage.
     * @return string Identifiant court unique.
     *
     * @example <caption>Exemple 1 : ID court avec préfixe</caption>
     * echo NUtil::uid('tx_');
     *
     * @example <caption>Exemple 2 : ID court sans préfixe</caption>
     * echo NUtil::uid();
     */
    public static function uid(string $prefix = '', int $randomLength = 8): string
    {
        $timePart = base_convert((string) (int) floor(microtime(true) * 1000), 10, 36);
        $charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        $maxIdx = strlen($charset) - 1;
        $len = max(4, $randomLength);
        $randPart = '';
        for ($i = 0; $i < $len; $i++) {
            $randPart .= $charset[random_int(0, $maxIdx)];
        }
        return $prefix !== '' ? $prefix . $timePart . '_' . $randPart : $timePart . '_' . $randPart;
    }

    /**
     * Vérifie si une valeur est définie (non `null`).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value !== null`.
     *
     * @example <caption>Exemple 1 : Valeurs définies</caption>
     * var_dump(NUtil::isDefined(0));     // true
     * var_dump(NUtil::isDefined(false)); // true
     *
     * @example <caption>Exemple 2 : Valeur null</caption>
     * var_dump(NUtil::isDefined(null)); // false
     */
    public static function isDefined(mixed $value): bool
    {
        return $value !== null;
    }

    /**
     * Vérifie si une valeur est vide (`null`, `NAN`, chaîne blanche, tableau vide, objet `stdClass` vide).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si la valeur est vide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Valeurs vides</caption>
     * var_dump(NUtil::isEmpty('   ')); // true
     * var_dump(NUtil::isEmpty([]));    // true
     *
     * @example <caption>Exemple 2 : Valeurs non vides</caption>
     * var_dump(NUtil::isEmpty(0));      // false
     * var_dump(NUtil::isEmpty('NLib')); // false
     */
    public static function isEmpty(mixed $value): bool
    {
        if ($value === null) {
            return true;
        }
        if (is_float($value)) {
            return is_nan($value);
        }
        if (is_string($value)) {
            return trim($value) === '';
        }
        if (is_array($value)) {
            return count($value) === 0;
        }
        if ($value instanceof \Countable) {
            return count($value) === 0;
        }
        if ($value instanceof \stdClass) {
            return count(get_object_vars($value)) === 0;
        }
        return false;
    }

    /**
     * Vérifie si une valeur est un booléen (`true` ou `false`).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `is_bool($value)`.
     *
     * @example <caption>Exemple 1 : Valeur booléenne</caption>
     * var_dump(NUtil::isBoolean(false)); // true
     *
     * @example <caption>Exemple 2 : Chaîne ou entier</caption>
     * var_dump(NUtil::isBoolean('true')); // false
     */
    public static function isBoolean(mixed $value): bool
    {
        return is_bool($value);
    }

    /**
     * Convertit une valeur (`true`, `1`, `'1'`, `'true'`, `'yes'`, `'oui'`, `'on'`, `'vrai'`) en booléen.
     *
     * @param mixed $value Valeur à convertir.
     * @param bool $fallback Valeur par défaut si non reconnue.
     * @return bool Booléen converti.
     *
     * @example <caption>Exemple 1 : Valeurs reconnues comme true</caption>
     * var_dump(NUtil::toBoolean('oui')); // true
     * var_dump(NUtil::toBoolean(1));     // true
     *
     * @example <caption>Exemple 2 : Valeurs reconnues comme false</caption>
     * var_dump(NUtil::toBoolean('false')); // false
     * var_dump(NUtil::toBoolean('0'));     // false
     */
    public static function toBoolean(mixed $value, bool $fallback = false): bool
    {
        if (is_bool($value)) {
            return $value;
        }
        if (is_int($value) || is_float($value)) {
            return $value == 1 ? true : ($value == 0 ? false : $fallback);
        }
        if (is_string($value)) {
            $norm = strtolower(trim($value));
            if (in_array($norm, ['true', '1', 'yes', 'oui', 'on', 'vrai'], true)) {
                return true;
            }
            if (in_array($norm, ['false', '0', 'no', 'non', 'off', 'faux', ''], true)) {
                return false;
            }
        }
        return $fallback;
    }

    /**
     * Vérifie si une valeur est une fonction exécutable (closure ou callable non-chaîne).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est exécutable.
     *
     * @example <caption>Exemple 1 : Closure valide</caption>
     * var_dump(NUtil::isFunction(static fn (): int => 1)); // true
     *
     * @example <caption>Exemple 2 : Tableau ou chaîne</caption>
     * var_dump(NUtil::isFunction([])); // false
     */
    public static function isFunction(mixed $value): bool
    {
        return !is_string($value) && is_callable($value);
    }

    /**
     * Retourne le nom du type normalisé en minuscules d'une valeur PHP.
     *
     * @param mixed $value Valeur à inspecter.
     * @return string Nom du type en minuscules (`'null'`, `'boolean'`, `'int'`, `'float'`, `'string'`, `'array'`, `'object'`, ...).
     *
     * @example <caption>Exemple 1 : Types composés</caption>
     * echo NUtil::getType(null);       // 'null'
     * echo NUtil::getType([1, 2]);     // 'array'
     *
     * @example <caption>Exemple 2 : Scalaires et objets</caption>
     * echo NUtil::getType((object) ['a' => 1]); // 'object'
     * echo NUtil::getType('NLib');              // 'string'
     */
    public static function getType(mixed $value): string
    {
        return match (true) {
            $value === null => 'null',
            is_bool($value) => 'boolean',
            is_int($value) => 'int',
            is_float($value) => 'float',
            is_string($value) => 'string',
            is_array($value) => 'array',
            is_object($value) => 'object',
            is_resource($value) => 'resource',
            default => strtolower(gettype($value)),
        };
    }

    /**
     * Met en pause l'exécution pendant `$ms` millisecondes.
     *
     * @param int $ms Durée de la pause en millisecondes.
     * @return void
     *
     * @example <caption>Exemple 1 : Attendre 10 ms</caption>
     * NUtil::sleep(10);
     *
     * @example <caption>Exemple 2 : Délai nul</caption>
     * NUtil::sleep(0);
     */
    public static function sleep(int $ms = 0): void
    {
        if ($ms > 0) {
            usleep($ms * 1000);
        }
    }

    /**
     * Crée une closure *throttled* qui limite l'exécution de `$fn` à une fois toutes les `$limitMs` ms.
     *
     * @param callable $fn Fonction à limiter.
     * @param int $limitMs Intervalle minimal entre deux exécutions en millisecondes.
     * @return \Closure Fonction limitée.
     *
     * @example <caption>Exemple 1 : Limiter la fréquence d'appel</caption>
     * $throttled = NUtil::throttle(static fn (int $x): int => $x * 2, 100);
     * echo $throttled(5); // 10
     *
     * @example <caption>Exemple 2 : Appels rapprochés ignorés</caption>
     * $throttled = NUtil::throttle(static fn (): string => 'ok', 500);
     * $throttled(); // 'ok'
     * $throttled(); // null
     */
    public static function throttle(callable $fn, int $limitMs = 200): \Closure
    {
        $lastCallMs = 0.0;
        $interval = max(0, $limitMs);

        return static function (mixed ...$args) use ($fn, &$lastCallMs, $interval): mixed {
            $nowMs = microtime(true) * 1000;
            if ($lastCallMs === 0.0 || ($nowMs - $lastCallMs) >= $interval) {
                $lastCallMs = $nowMs;
                return $fn(...$args);
            }
            return null;
        };
    }

    /**
     * Exécute une fonction `$fn` avec réessais automatiques en cas d'exception.
     *
     * @param callable $fn Fonction `fn(int $attemptIndex): mixed`.
     * @param array|string $options Options (`attempts`, `delayMs`, `exponential`, `fallback`).
     * @return mixed Résultat de `$fn`, valeur `fallback` ou `['success' => false, 'code' => ..., 'error' => ..., 'attempts' => ...]`.
     *
     * @example <caption>Exemple 1 : Réessayer jusqu'à 3 fois</caption>
     * $res = NUtil::retry(static fn (): string => 'succès', ['attempts' => 3, 'delayMs' => 10]);
     * echo $res; // 'succès'
     *
     * @example <caption>Exemple 2 : Backoff exponentiel avec valeur de repli</caption>
     * $data = NUtil::retry(static fn () => throw new \RuntimeException('KO'), ['attempts' => 2, 'exponential' => true, 'fallback' => null]);
     */
    public static function retry(callable $fn, array|string $options = []): mixed
    {
        $opts = self::parseOptions($options);
        $hasFallback = array_key_exists('fallback', $opts);
        $maxAttempts = max(1, (int) ($opts['attempts'] ?? 3));
        $baseDelay = max(0, (int) ($opts['delayMs'] ?? 300));
        $exponential = ($opts['exponential'] ?? false) === true;

        $lastError = null;
        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            try {
                return $fn($attempt);
            } catch (\Throwable $err) {
                $lastError = $err;
                if ($attempt < $maxAttempts && $baseDelay > 0) {
                    $wait = $exponential ? $baseDelay * (2 ** ($attempt - 1)) : $baseDelay;
                    self::sleep($wait);
                }
            }
        }

        if ($hasFallback) {
            return $opts['fallback'];
        }

        return [
            'success' => false,
            'code' => 'ERR_RETRY_EXHAUSTED',
            'error' => $lastError?->getMessage() ?? 'Unknown error',
            'attempts' => $maxAttempts,
        ];
    }
}
