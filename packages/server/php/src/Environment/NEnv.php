<?php

namespace NLib\Environment;

use NLib\Utils\NJson;
use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique de l'environnement d'exécution PHP et des variables d'environnement (`.env`).
 *
 * Fournit la détection du système (`os`, `isCli`, `isWeb`, `isHttps`, `timezone`, `info`),
 * le chargement de fichiers `.env`, les accesseurs typés (`getString`, `getInt`, `getFloat`,
 * `getBoolean`, `getArray`), la validation de variables requises (`require`) et la détection
 * du mode applicatif (`isProduction`, `isDevelopment`, `isStaging`, `isTest`).
 *
 * @example
 * NEnv::load(__DIR__ . '/.env');
 * $port = NEnv::getInt('APP_PORT', 8080);
 * $debug = NEnv::getBoolean('APP_DEBUG', false);
 *
 * @example
 * if (NEnv::isProduction()) {
 *     $tz = NEnv::timezone();
 * }
 */
class NEnv
{
    /**
     * Type d'exécution PHP (`'cli'` ou `'web'`).
     *
     * @return string `'cli'` en ligne de commande, `'web'` en contexte serveur HTTP.
     *
     * @example
     * $type = NEnv::type(); // 'cli' ou 'web'
     *
     * @example
     * if (NEnv::type() === 'cli') { echo "Mode console\n"; }
     */
    public static function type(): string
    {
        return self::isCli() ? 'cli' : 'web';
    }

    /**
     * Retourne le nom de l'interface serveur PHP (`PHP_SAPI`).
     *
     * @return string Nom du SAPI (`'cli'`, `'fpm-fcgi'`, `'apache2handler'`, etc.).
     *
     * @example
     * $sapi = NEnv::sapi();
     *
     * @example
     * $isFpm = NEnv::sapi() === 'fpm-fcgi';
     */
    public static function sapi(): string
    {
        return PHP_SAPI;
    }

    /**
     * Indique si le script s'exécute en ligne de commande (`cli` ou `phpdbg`).
     *
     * @return bool `true` en mode CLI, sinon `false`.
     *
     * @example
     * $cli = NEnv::isCli();
     *
     * @example
     * if (NEnv::isCli()) { fwrite(STDOUT, "CLI\n"); }
     */
    public static function isCli(): bool
    {
        return PHP_SAPI === 'cli' || PHP_SAPI === 'phpdbg';
    }

    /**
     * Indique si le script s'exécute dans un contexte serveur Web.
     *
     * @return bool `true` en contexte Web, sinon `false`.
     *
     * @example
     * $web = NEnv::isWeb();
     *
     * @example
     * if (NEnv::isWeb()) { header('Content-Type: application/json'); }
     */
    public static function isWeb(): bool
    {
        return !self::isCli();
    }

    /**
     * Retourne la version courante de PHP.
     *
     * @return string Version de PHP (`PHP_VERSION`).
     *
     * @example
     * $ver = NEnv::phpVersion(); // ex: '8.3.28'
     *
     * @example
     * $isPhp8 = version_compare(NEnv::phpVersion(), '8.1.0', '>=');
     */
    public static function phpVersion(): string
    {
        return PHP_VERSION;
    }

    /**
     * Retourne le système d'exploitation normalisé (`'windows'`, `'macos'`, `'linux'`, `'unknown'`).
     *
     * @return string Nom normalisé du système d'exploitation.
     *
     * @example
     * $os = NEnv::os(); // 'windows', 'macos' ou 'linux'
     *
     * @example
     * $isWin = NEnv::os() === 'windows';
     */
    public static function os(): string
    {
        $family = NStr::toLower(PHP_OS_FAMILY);
        return match ($family) {
            'windows' => 'windows',
            'darwin' => 'macos',
            'linux' => 'linux',
            default => 'unknown',
        };
    }

    /**
     * Indique si le serveur s'exécute sous Windows.
     *
     * @return bool `true` sous Windows, sinon `false`.
     *
     * @example
     * $win = NEnv::isWindows();
     *
     * @example
     * $sep = NEnv::isWindows() ? '\\' : '/';
     */
    public static function isWindows(): bool
    {
        return self::os() === 'windows';
    }

    /**
     * Indique si le serveur s'exécute sous macOS.
     *
     * @return bool `true` sous macOS, sinon `false`.
     *
     * @example
     * $mac = NEnv::isMacOS();
     *
     * @example
     * $isMac = NEnv::isMacOS();
     */
    public static function isMacOS(): bool
    {
        return self::os() === 'macos';
    }

    /**
     * Indique si le serveur s'exécute sous Linux.
     *
     * @return bool `true` sous Linux, sinon `false`.
     *
     * @example
     * $linux = NEnv::isLinux();
     *
     * @example
     * $isLinux = NEnv::isLinux();
     */
    public static function isLinux(): bool
    {
        return self::os() === 'linux';
    }

    /**
     * Retourne le fuseau horaire actif de PHP.
     *
     * @return string Identifiant IANA du fuseau horaire (ex. `'UTC'`, `'Europe/Paris'`).
     *
     * @example
     * $tz = NEnv::timezone();
     *
     * @example
     * date_default_timezone_set('Europe/Paris');
     * $tz = NEnv::timezone(); // 'Europe/Paris'
     */
    public static function timezone(): string
    {
        return date_default_timezone_get();
    }

    /**
     * Détermine la langue principale de la requête HTTP ou de l'environnement.
     *
     * @param string $fallback Code langue par défaut (`'fr'`).
     * @return string Code langue court normalisé (ex. `'fr'`, `'en'`).
     *
     * @example
     * $lang = NEnv::language(); // 'fr'
     *
     * @example
     * $lang = NEnv::language('en');
     */
    public static function language(string $fallback = 'fr'): string
    {
        $accept = $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '';
        if (is_string($accept) && NStr::trim($accept) !== '') {
            $first = explode(',', $accept)[0] ?? '';
            $langPart = explode(';', $first)[0] ?? '';
            $code = explode('-', str_replace('_', '-', NStr::trim($langPart)))[0] ?? '';
            if ($code !== '' && ctype_alpha($code)) {
                return NStr::toLower($code);
            }
        }
        return $fallback;
    }

    /**
     * Indique si la requête HTTP courante utilise HTTPS (directement ou via proxy).
     *
     * @return bool `true` si HTTPS est actif, sinon `false`.
     *
     * @example
     * $secure = NEnv::isHttps();
     *
     * @example
     * $scheme = NEnv::isHttps() ? 'https' : 'http';
     */
    public static function isHttps(): bool
    {
        $https = $_SERVER['HTTPS'] ?? '';
        if (is_string($https) && NStr::toLower($https) !== 'off' && $https !== '') {
            return true;
        }
        if ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443) {
            return true;
        }
        $proto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
        return is_string($proto) && NStr::toLower($proto) === 'https';
    }

    /**
     * Retourne le nom d'hôte HTTP ou système courant.
     *
     * @return string Nom d'hôte.
     *
     * @example
     * $host = NEnv::host();
     *
     * @example
     * $url = (NEnv::isHttps() ? 'https://' : 'http://') . NEnv::host();
     */
    public static function host(): string
    {
        $httpHost = $_SERVER['HTTP_HOST'] ?? '';
        if (is_string($httpHost) && NStr::trim($httpHost) !== '') {
            return NStr::trim($httpHost);
        }
        $sysHost = gethostname();
        return is_string($sysHost) && $sysHost !== '' ? $sysHost : 'localhost';
    }

    /**
     * Retourne l'en-tête `User-Agent` de la requête HTTP courante.
     *
     * @return string Chaîne User-Agent ou `''`.
     *
     * @example
     * $ua = NEnv::userAgent();
     *
     * @example
     * $isBot = str_contains(NEnv::userAgent(), 'bot');
     */
    public static function userAgent(): string
    {
        return isset($_SERVER['HTTP_USER_AGENT']) && is_string($_SERVER['HTTP_USER_AGENT'])
            ? $_SERVER['HTTP_USER_AGENT']
            : '';
    }

    /**
     * Retourne un résumé complet des informations d'environnement.
     *
     * @return array<string, mixed> Tableau d'informations système et applicatives.
     *
     * @example
     * $info = NEnv::info();
     *
     * @example
     * $os = NEnv::info()['os'];
     */
    public static function info(): array
    {
        return [
            'type' => self::type(),
            'sapi' => self::sapi(),
            'phpVersion' => self::phpVersion(),
            'os' => self::os(),
            'isWindows' => self::isWindows(),
            'isMacOS' => self::isMacOS(),
            'isLinux' => self::isLinux(),
            'isCli' => self::isCli(),
            'isWeb' => self::isWeb(),
            'isHttps' => self::isHttps(),
            'host' => self::host(),
            'timezone' => self::timezone(),
            'language' => self::language(),
            'env' => self::envName(),
        ];
    }

    /**
     * Charge un fichier `.env` et injecte ses variables dans `$_ENV`, `$_SERVER` et `putenv()`.
     *
     * @param string $path Chemin vers le fichier `.env`.
     * @param bool $overwrite Écrase les variables déjà existantes si `true`.
     * @return bool `true` si le fichier a été chargé, sinon `false`.
     *
     * @example
     * NEnv::load(__DIR__ . '/.env');
     *
     * @example
     * NEnv::load(__DIR__ . '/.env.local', true);
     */
    public static function load(string $path, bool $overwrite = false): bool
    {
        $trimmedPath = NStr::trim($path);
        if ($trimmedPath === '' || !is_file($trimmedPath)) {
            return false;
        }

        $content = @file_get_contents($trimmedPath);
        if ($content === false) {
            return false;
        }

        $lines = preg_split('/\R/', $content) ?: [];
        foreach ($lines as $rawLine) {
            $line = NStr::trim($rawLine);
            if ($line === '' || str_starts_with($line, '#') || str_starts_with($line, ';')) {
                continue;
            }

            if (str_starts_with($line, 'export ')) {
                $line = NStr::trim(substr($line, 7));
            }

            $eqPos = strpos($line, '=');
            if ($eqPos === false || $eqPos === 0) {
                continue;
            }

            $key = NStr::trim(substr($line, 0, $eqPos));
            $val = NStr::trim(substr($line, $eqPos + 1));

            if ($key === '' || (!$overwrite && self::has($key))) {
                continue;
            }

            $parsedVal = self::parseEnvValue($val);
            self::set($key, $parsedVal);
        }

        return true;
    }

    /**
     * Vérifie si une variable d'environnement est définie.
     *
     * @param string $key Nom de la variable.
     * @return bool `true` si définie, sinon `false`.
     *
     * @example
     * $hasDb = NEnv::has('DB_HOST');
     *
     * @example
     * if (!NEnv::has('APP_KEY')) { NEnv::set('APP_KEY', 'dev'); }
     */
    public static function has(string $key): bool
    {
        $clean = NStr::trim($key);
        if ($clean === '') {
            return false;
        }
        return array_key_exists($clean, $_ENV)
            || array_key_exists($clean, $_SERVER)
            || getenv($clean) !== false;
    }

    /**
     * Récupère une variable d'environnement brute ou `$fallback` si absente.
     *
     * @param string $key Nom de la variable.
     * @param mixed $fallback Valeur de repli.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $host = NEnv::get('DB_HOST', 'localhost');
     *
     * @example
     * $port = NEnv::get('APP_PORT', 8080);
     */
    public static function get(string $key, mixed $fallback = null): mixed
    {
        $clean = NStr::trim($key);
        if ($clean === '') {
            return $fallback;
        }
        if (array_key_exists($clean, $_ENV)) {
            return $_ENV[$clean];
        }
        if (array_key_exists($clean, $_SERVER)) {
            return $_SERVER[$clean];
        }
        $val = getenv($clean);
        return $val !== false ? $val : $fallback;
    }

    /**
     * Récupère une variable d'environnement sous forme de chaîne de caractères.
     *
     * @param string $key Nom de la variable.
     * @param string $fallback Chaîne par défaut.
     * @return string Chaîne trouvée ou `$fallback`.
     *
     * @example
     * $env = NEnv::getString('APP_ENV', 'production');
     *
     * @example
     * $name = NEnv::getString('APP_NAME', 'NLib');
     */
    public static function getString(string $key, string $fallback = ''): string
    {
        $val = self::get($key, null);
        if ($val === null) {
            return $fallback;
        }
        if (is_bool($val)) {
            return $val ? 'true' : 'false';
        }
        return is_scalar($val) ? (string) $val : $fallback;
    }

    /**
     * Récupère une variable d'environnement convertie en entier.
     *
     * @param string $key Nom de la variable.
     * @param int $fallback Entier par défaut.
     * @return int Entier converti ou `$fallback`.
     *
     * @example
     * $port = NEnv::getInt('APP_PORT', 8080);
     *
     * @example
     * $ttl = NEnv::getInt('CACHE_TTL', 300);
     */
    public static function getInt(string $key, int $fallback = 0): int
    {
        $val = self::get($key, null);
        if ($val === null || $val === '') {
            return $fallback;
        }
        return NNumber::toInt($val, $fallback);
    }

    /**
     * Récupère une variable d'environnement convertie en nombre flottant.
     *
     * @param string $key Nom de la variable.
     * @param float $fallback Flottant par défaut.
     * @return float Flottant converti ou `$fallback`.
     *
     * @example
     * $rate = NEnv::getFloat('TAX_RATE', 0.2);
     *
     * @example
     * $timeout = NEnv::getFloat('HTTP_TIMEOUT', 5.0);
     */
    public static function getFloat(string $key, float $fallback = 0.0): float
    {
        $val = self::get($key, null);
        if ($val === null || $val === '') {
            return $fallback;
        }
        if (is_string($val)) {
            $val = str_replace(',', '.', NStr::trim($val));
        }
        return NNumber::toFloat($val, $fallback);
    }

    /**
     * Récupère une variable d'environnement convertie en booléen.
     *
     * @param string $key Nom de la variable.
     * @param bool $fallback Booléen par défaut.
     * @return bool Booléen converti ou `$fallback`.
     *
     * @example
     * $debug = NEnv::getBoolean('APP_DEBUG', false);
     *
     * @example
     * $ssl = NEnv::getBoolean('DB_SSL', true);
     */
    public static function getBoolean(string $key, bool $fallback = false): bool
    {
        $val = self::get($key, null);
        if ($val === null) {
            return $fallback;
        }
        if (is_bool($val)) {
            return $val;
        }
        if (is_int($val) || is_float($val)) {
            return $val != 0;
        }
        if (is_string($val)) {
            $norm = NStr::toLower(NStr::trim($val));
            if (in_array($norm, ['1', 'true', 'yes', 'oui', 'on'], true)) {
                return true;
            }
            if (in_array($norm, ['0', 'false', 'no', 'non', 'off', ''], true)) {
                return false;
            }
        }
        return $fallback;
    }

    /**
     * Récupère une variable d'environnement sous forme de liste (JSON ou séparée par `$separator`).
     *
     * @param string $key Nom de la variable.
     * @param array<int|string, mixed> $fallback Tableau par défaut.
     * @param string $separator Séparateur utilisé lorsque la valeur n'est pas un tableau JSON.
     * @return array<int|string, mixed> Tableau résultant ou `$fallback`.
     *
     * @example
     * // CORS_ORIGINS=https://a.com,https://b.com
     * $origins = NEnv::getArray('CORS_ORIGINS');
     *
     * @example
     * // ALLOWED_IDS=["1","2","3"]
     * $ids = NEnv::getArray('ALLOWED_IDS', []);
     */
    public static function getArray(string $key, array $fallback = [], string $separator = ','): array
    {
        $val = self::get($key, null);
        if ($val === null) {
            return $fallback;
        }
        if (is_array($val)) {
            return $val;
        }
        $str = NStr::trim((string) $val);
        if ($str === '') {
            return $fallback;
        }
        if (str_starts_with($str, '[') && str_ends_with($str, ']')) {
            $parsed = NJson::parse($str, null);
            if (is_array($parsed)) {
                return $parsed;
            }
        }
        return array_values(array_filter(
            array_map(static fn (string $item): string => NStr::trim($item), explode($separator, $str)),
            static fn (string $item): bool => $item !== ''
        ));
    }

    /**
     * Définit ou met à jour une variable d'environnement dans `$_ENV`, `$_SERVER` et `putenv()`.
     *
     * @param string $key Nom de la variable.
     * @param mixed $value Valeur à associer.
     * @return void
     *
     * @example
     * NEnv::set('APP_ENV', 'staging');
     *
     * @example
     * NEnv::set('APP_DEBUG', 'true');
     */
    public static function set(string $key, mixed $value): void
    {
        $clean = NStr::trim($key);
        if ($clean === '') {
            return;
        }

        $strVal = is_bool($value) ? ($value ? 'true' : 'false') : (string) ($value ?? '');
        $_ENV[$clean] = $strVal;
        $_SERVER[$clean] = $strVal;
        putenv("{$clean}={$strVal}");
    }

    /**
     * Supprime une variable d'environnement de `$_ENV`, `$_SERVER` et `putenv()`.
     *
     * @param string $key Nom de la variable.
     * @return void
     *
     * @example
     * NEnv::remove('TEMP_TOKEN');
     *
     * @example
     * NEnv::set('FOO', 'bar');
     * NEnv::remove('FOO');
     */
    public static function remove(string $key): void
    {
        $clean = NStr::trim($key);
        if ($clean === '') {
            return;
        }
        unset($_ENV[$clean], $_SERVER[$clean]);
        putenv($clean);
    }

    /**
     * Retourne toutes les variables d'environnement fusionnées (`$_ENV` et `getenv()`).
     *
     * @return array<string, mixed> Dictionnaire des variables d'environnement.
     *
     * @example
     * $vars = NEnv::all();
     *
     * @example
     * $hasPath = array_key_exists('PATH', NEnv::all());
     */
    public static function all(): array
    {
        $env = getenv();
        return is_array($env) ? array_merge($env, $_ENV) : $_ENV;
    }

    /**
     * Vérifie que toutes les variables d'environnement listées sont présentes et non vides.
     *
     * @param array<int, string> $keys Liste des noms de variables obligatoires.
     * @return bool `true` si toutes les variables sont définies et non vides, sinon `false`.
     *
     * @example
     * $ok = NEnv::require(['DB_HOST', 'DB_NAME']);
     *
     * @example
     * if (!NEnv::require(['JWT_SECRET'])) { exit(1); }
     */
    public static function require(array $keys): bool
    {
        foreach ($keys as $key) {
            $val = self::getString((string) $key, '');
            if (NStr::trim($val) === '') {
                return false;
            }
        }
        return true;
    }

    /**
     * Retourne le nom normalisé de l'environnement applicatif (`APP_ENV`, `NLIB_ENV` ou `ENV`).
     *
     * @param string $fallback Environnement par défaut (`'production'`).
     * @return string Nom de l'environnement en minuscules.
     *
     * @example
     * $env = NEnv::envName(); // 'production', 'development', etc.
     *
     * @example
     * NEnv::set('APP_ENV', 'staging');
     * $env = NEnv::envName(); // 'staging'
     */
    public static function envName(string $fallback = 'production'): string
    {
        foreach (['APP_ENV', 'NLIB_ENV', 'ENV'] as $var) {
            $val = NStr::trim(self::getString($var, ''));
            if ($val !== '') {
                return NStr::toLower($val);
            }
        }
        return $fallback;
    }

    /**
     * Indique si l'environnement applicatif courant est la production (`production` ou `prod`).
     *
     * @return bool `true` en production, sinon `false`.
     *
     * @example
     * if (NEnv::isProduction()) { ini_set('display_errors', '0'); }
     *
     * @example
     * $prod = NEnv::isProduction();
     */
    public static function isProduction(): bool
    {
        return in_array(self::envName(), ['production', 'prod'], true);
    }

    /**
     * Indique si l'environnement applicatif courant est le développement (`development`, `dev` ou `local`).
     *
     * @return bool `true` en développement, sinon `false`.
     *
     * @example
     * if (NEnv::isDevelopment()) { ini_set('display_errors', '1'); }
     *
     * @example
     * $dev = NEnv::isDevelopment();
     */
    public static function isDevelopment(): bool
    {
        return in_array(self::envName(), ['development', 'dev', 'local'], true);
    }

    /**
     * Indique si l'environnement applicatif courant est la préproduction (`staging`, `stage` ou `preprod`).
     *
     * @return bool `true` en staging, sinon `false`.
     *
     * @example
     * $staging = NEnv::isStaging();
     *
     * @example
     * $isStaging = NEnv::isStaging();
     */
    public static function isStaging(): bool
    {
        return in_array(self::envName(), ['staging', 'stage', 'preprod'], true);
    }

    /**
     * Indique si l'environnement applicatif courant est le mode test (`test` ou `testing`).
     *
     * @return bool `true` en test, sinon `false`.
     *
     * @example
     * $isTest = NEnv::isTest();
     *
     * @example
     * $isTest = NEnv::isTest();
     */
    public static function isTest(): bool
    {
        return in_array(self::envName(), ['test', 'testing'], true);
    }

    /**
     * Analyse la valeur brute d'une ligne `.env` (guillemets simples, doubles ou commentaires inline).
     *
     * @param string $raw Valeur brute après `=`.
     * @return string Valeur nettoyée.
     *
     * @example
     * // '"hello world"' -> 'hello world'
     *
     * @example
     * // 'localhost # host local' -> 'localhost'
     */
    private static function parseEnvValue(string $raw): string
    {
        if ($raw === '') {
            return '';
        }

        $first = $raw[0];
        if (($first === '"' || $first === "'") && strlen($raw) >= 2 && str_ends_with($raw, $first)) {
            $inner = substr($raw, 1, -1);
            if ($first === '"') {
                return str_replace(['\\n', '\\r', '\\t', '\\"'], ["\n", "\r", "\t", '"'], $inner);
            }
            return $inner;
        }

        $commentPos = strpos($raw, ' #');
        if ($commentPos !== false) {
            $raw = substr($raw, 0, $commentPos);
        }

        return NStr::trim($raw);
    }
}
