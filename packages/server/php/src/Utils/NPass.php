<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de validation, génération et hachage de mots de passe et codes PIN.
 *
 * @example <caption>Exemple 1 : Validation et évaluation</caption>
 * var_dump(NPass::isValid('NLib#2026!Secure')); // true
 * print_r(NPass::evaluate('NLib#2026!Secure'));
 *
 * @example <caption>Exemple 2 : Génération et hachage PBKDF2-SHA256</caption>
 * $pwd = NPass::generate(16);
 * $hashStr = NPass::hash('MonMotDePasseSecret!');
 * var_dump(NPass::verify('MonMotDePasseSecret!', $hashStr)); // true
 */
class NPass
{
    /**
     * Normalise des options passées sous forme de tableau ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['minLength' => 10])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"requireSpecial":false}')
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
     * Vérifie si un mot de passe respecte les règles de sécurité spécifiées.
     *
     * @param mixed $password Mot de passe à valider.
     * @param array|string $options Critères (`minLength`, `maxLength`, `requireUppercase`, `requireLowercase`, `requireNumber`, `requireSpecial`, `disallowSpaces`).
     * @return bool `true` si le mot de passe est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Règles par défaut</caption>
     * var_dump(NPass::isValid('NLib#2026')); // true
     * var_dump(NPass::isValid('nlib2026'));  // false
     *
     * @example <caption>Exemple 2 : Règles personnalisées</caption>
     * var_dump(NPass::isValid('NLib2026', ['requireSpecial' => false])); // true
     */
    public static function isValid(mixed $password, array|string $options = []): bool
    {
        if (!is_string($password)) {
            return false;
        }
        return self::evaluate($password, $options)['isValid'];
    }

    /**
     * Évalue la robustesse d'un mot de passe et retourne son score, son niveau, son entropie et les règles manquantes.
     *
     * @param string $password Mot de passe à analyser.
     * @param array|string $options Critères de validation.
     * @return array{score: int, level: string, entropy: float, isValid: bool, missingRules: string[]} Rapport d'évaluation.
     *
     * @example <caption>Exemple 1 : Mot de passe fort</caption>
     * $res = NPass::evaluate('NLib@2026#Framework!');
     * echo $res['level']; // 'very-strong'
     *
     * @example <caption>Exemple 2 : Mot de passe faible</caption>
     * $res = NPass::evaluate('abc');
     * print_r($res['missingRules']); // ['minLength', 'uppercase', 'number', 'special']
     */
    public static function evaluate(string $password, array|string $options = []): array
    {
        if ($password === '') {
            return [
                'score' => 0,
                'level' => 'very-weak',
                'entropy' => 0.0,
                'isValid' => false,
                'missingRules' => ['minLength', 'uppercase', 'lowercase', 'number', 'special'],
            ];
        }

        $opts = self::parseOptions($options);
        $minLength = (int) ($opts['minLength'] ?? 8);
        $maxLength = (int) ($opts['maxLength'] ?? 128);
        $requireUppercase = ($opts['requireUppercase'] ?? true) !== false;
        $requireLowercase = ($opts['requireLowercase'] ?? true) !== false;
        $requireNumber = ($opts['requireNumber'] ?? true) !== false;
        $requireSpecial = ($opts['requireSpecial'] ?? true) !== false;
        $disallowSpaces = ($opts['disallowSpaces'] ?? false) === true;

        $hasLower = preg_match('/[a-z]/', $password) === 1;
        $hasUpper = preg_match('/[A-Z]/', $password) === 1;
        $hasDigit = preg_match('/\d/', $password) === 1;
        $hasSpecial = preg_match('/[^a-zA-Z0-9\s]/', $password) === 1;
        $hasSpace = preg_match('/\s/', $password) === 1;

        $len = strlen($password);
        $missingRules = [];
        if ($len < $minLength) $missingRules[] = 'minLength';
        if ($len > $maxLength) $missingRules[] = 'maxLength';
        if ($requireUppercase && !$hasUpper) $missingRules[] = 'uppercase';
        if ($requireLowercase && !$hasLower) $missingRules[] = 'lowercase';
        if ($requireNumber && !$hasDigit) $missingRules[] = 'number';
        if ($requireSpecial && !$hasSpecial) $missingRules[] = 'special';
        if ($disallowSpaces && $hasSpace) $missingRules[] = 'noSpaces';

        $entropy = self::calculateEntropy($password);

        $score = min(40, $len * 3);
        if ($hasLower) $score += 10;
        if ($hasUpper) $score += 15;
        if ($hasDigit) $score += 15;
        if ($hasSpecial) $score += 20;

        if (preg_match('/(.)\1{2,}/', $password) === 1) {
            $score = max(0, $score - 15);
        }
        if (self::isCommon($password)) {
            $score = min($score, 15);
        }
        $score = max(0, min(100, $score));

        $level = 'very-weak';
        if ($score >= 85) {
            $level = 'very-strong';
        } elseif ($score >= 70) {
            $level = 'strong';
        } elseif ($score >= 50) {
            $level = 'medium';
        } elseif ($score >= 30) {
            $level = 'weak';
        }

        return [
            'score' => $score,
            'level' => $level,
            'entropy' => $entropy,
            'isValid' => $missingRules === [],
            'missingRules' => $missingRules,
        ];
    }

    /**
     * Calcule l'entropie en bits d'un mot de passe.
     *
     * @param string $password Mot de passe à mesurer.
     * @return float Entropie en bits arrondie à 1 décimale.
     *
     * @example <caption>Exemple 1 : Entropie simple vs complexe</caption>
     * echo NPass::calculateEntropy('123456');
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * echo NPass::calculateEntropy(''); // 0.0
     */
    public static function calculateEntropy(string $password): float
    {
        if ($password === '') {
            return 0.0;
        }
        $poolSize = 0;
        if (preg_match('/[a-z]/', $password) === 1) $poolSize += 26;
        if (preg_match('/[A-Z]/', $password) === 1) $poolSize += 26;
        if (preg_match('/\d/', $password) === 1) $poolSize += 10;
        if (preg_match('/[^a-zA-Z0-9]/', $password) === 1) $poolSize += 32;

        if ($poolSize === 0) {
            return 0.0;
        }
        $rawBits = strlen($password) * log($poolSize, 2);
        return round($rawBits, 1);
    }

    /**
     * Vérifie si un mot de passe fait partie des mots de passe courants connus.
     *
     * @param string $password Mot de passe à vérifier.
     * @return bool `true` si le mot de passe est courant, sinon `false`.
     *
     * @example <caption>Exemple 1 : Mot de passe courant</caption>
     * var_dump(NPass::isCommon('Azerty123')); // true
     *
     * @example <caption>Exemple 2 : Mot de passe robuste</caption>
     * var_dump(NPass::isCommon('k9#Lm2!pQ8@vX4')); // false
     */
    public static function isCommon(string $password): bool
    {
        if (trim($password) === '') {
            return true;
        }
        $cleaned = (string) preg_replace('/[^a-z0-9]/', '', strtolower(trim($password)));
        $blacklist = [
            '123456', '12345678', '123456789', '1234567890', '000000', '111111',
            'password', 'password123', 'passer', 'passer123',
            'azerty', 'azerty123', 'qwerty', 'qwerty123',
            'admin', 'admin123', 'root', 'welcome', 'letmein', 'motdepasse',
        ];
        return in_array($cleaned, $blacklist, true);
    }

    /**
     * Génère un mot de passe aléatoire selon les options fournies.
     *
     * @param int $length Longueur du mot de passe.
     * @param array|string $options Options (`uppercase`, `lowercase`, `numbers`, `symbols`, `excludeSimilar`).
     * @return string Mot de passe généré.
     *
     * @example <caption>Exemple 1 : Mot de passe fort de 16 caractères</caption>
     * $pwd = NPass::generate(16);
     * var_dump(strlen($pwd) === 16 && NPass::isValid($pwd)); // true
     *
     * @example <caption>Exemple 2 : Sans symboles ni caractères ambigus</caption>
     * $code = NPass::generate(12, ['symbols' => false, 'excludeSimilar' => true]);
     */
    public static function generate(int $length = 16, array|string $options = []): string
    {
        $opts = self::parseOptions($options);
        $size = max(4, $length);
        $useUpper = ($opts['uppercase'] ?? true) !== false;
        $useLower = ($opts['lowercase'] ?? true) !== false;
        $useNumbers = ($opts['numbers'] ?? true) !== false;
        $useSymbols = ($opts['symbols'] ?? true) !== false;
        $excludeSimilar = ($opts['excludeSimilar'] ?? false) === true;

        $upperChars = $excludeSimilar ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        $lowerChars = $excludeSimilar ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
        $numberChars = $excludeSimilar ? '23456789' : '0123456789';
        $symbolChars = '!@#$%^&*()-_=+[]{}<>?';

        $pools = [];
        if ($useUpper) $pools[] = $upperChars;
        if ($useLower) $pools[] = $lowerChars;
        if ($useNumbers) $pools[] = $numberChars;
        if ($useSymbols) $pools[] = $symbolChars;

        if ($pools === []) {
            $pools[] = $lowerChars;
        }

        $allChars = implode('', $pools);
        $allLen = strlen($allChars);
        $passwordChars = [];

        foreach ($pools as $pool) {
            if (count($passwordChars) >= $size) {
                break;
            }
            $passwordChars[] = $pool[random_int(0, strlen($pool) - 1)];
        }

        while (count($passwordChars) < $size) {
            $passwordChars[] = $allChars[random_int(0, $allLen - 1)];
        }

        for ($i = count($passwordChars) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            $tmp = $passwordChars[$i];
            $passwordChars[$i] = $passwordChars[$j];
            $passwordChars[$j] = $tmp;
        }

        return implode('', $passwordChars);
    }

    /**
     * Génère un code PIN ou OTP numérique.
     *
     * @param int $length Nombre de chiffres.
     * @return string Code numérique généré.
     *
     * @example <caption>Exemple 1 : Code OTP à 6 chiffres</caption>
     * echo NPass::generatePin(6);
     *
     * @example <caption>Exemple 2 : Code PIN à 4 chiffres</caption>
     * echo strlen(NPass::generatePin(4)); // 4
     */
    public static function generatePin(int $length = 6): string
    {
        $size = max(1, $length);
        $pin = '';
        for ($i = 0; $i < $size; $i++) {
            $pin .= (string) random_int(0, 9);
        }
        return $pin;
    }

    /**
     * Hache un mot de passe en PBKDF2-HMAC-SHA256 avec sel.
     *
     * @param string $password Mot de passe en clair.
     * @param array|string $options Options (`iterations`, `saltHex`).
     * @return string Empreinte formatée (`$pbkdf2-sha256$iterations$saltHex$hashHex`), ou `''` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Hachage avec sel automatique</caption>
     * $hashed = NPass::hash('MonSecret#2026');
     * var_dump(str_starts_with($hashed, '$pbkdf2-sha256$')); // true
     *
     * @example <caption>Exemple 2 : Hachage avec itérations personnalisées</caption>
     * $hashed = NPass::hash('MonSecret#2026', ['iterations' => 50000]);
     * var_dump(NPass::verify('MonSecret#2026', $hashed)); // true
     */
    public static function hash(string $password, array|string $options = []): string
    {
        if ($password === '') {
            return '';
        }

        $opts = self::parseOptions($options);
        $iterations = max(1000, (int) ($opts['iterations'] ?? 100000));
        $rawSaltHex = isset($opts['saltHex']) && is_string($opts['saltHex']) ? $opts['saltHex'] : '';

        if ($rawSaltHex !== '' && preg_match('/^[0-9a-fA-F]+$/', $rawSaltHex) === 1 && strlen($rawSaltHex) % 2 === 0) {
            $saltBytes = (string) hex2bin($rawSaltHex);
            $saltHex = strtolower($rawSaltHex);
        } else {
            $saltBytes = random_bytes(16);
            $saltHex = bin2hex($saltBytes);
        }

        $derived = hash_pbkdf2('sha256', $password, $saltBytes, $iterations, 32, true);
        $hashHex = bin2hex($derived);

        return "\$pbkdf2-sha256\${$iterations}\${$saltHex}\${$hashHex}";
    }

    /**
     * Vérifie si un mot de passe correspond à une empreinte générée par `hash()`.
     *
     * @param string $plainPassword Mot de passe en clair.
     * @param string $storedHash Empreinte stockée.
     * @return bool `true` si le mot de passe correspond, sinon `false`.
     *
     * @example <caption>Exemple 1 : Mot de passe valide</caption>
     * $h = NPass::hash('Secret#2026!');
     * var_dump(NPass::verify('Secret#2026!', $h)); // true
     *
     * @example <caption>Exemple 2 : Mot de passe erroné</caption>
     * var_dump(NPass::verify('AutreMotDePasse', $h)); // false
     */
    public static function verify(string $plainPassword, string $storedHash): bool
    {
        if ($plainPassword === '' || $storedHash === '') {
            return false;
        }
        $parts = explode('$', $storedHash);
        if (count($parts) !== 5 || $parts[1] !== 'pbkdf2-sha256') {
            return false;
        }
        if (preg_match('/^\d+$/', $parts[2]) !== 1) {
            return false;
        }
        $iterations = (int) $parts[2];
        $saltHex = $parts[3];
        if ($iterations <= 0 || $saltHex === '') {
            return false;
        }

        $recomputed = self::hash($plainPassword, ['iterations' => $iterations, 'saltHex' => $saltHex]);
        return self::timingSafeEquals($recomputed, $storedHash);
    }

    /**
     * Compare deux chaînes en temps constant.
     *
     * @param string $a Première chaîne.
     * @param string $b Seconde chaîne.
     * @return bool `true` si les deux chaînes sont identiques, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes identiques</caption>
     * var_dump(NPass::timingSafeEquals('token_123', 'token_123')); // true
     *
     * @example <caption>Exemple 2 : Chaînes différentes</caption>
     * var_dump(NPass::timingSafeEquals('token_123', 'token_124')); // false
     */
    public static function timingSafeEquals(string $a, string $b): bool
    {
        if ($a === '') {
            return false;
        }
        return hash_equals($a, $b);
    }
}
