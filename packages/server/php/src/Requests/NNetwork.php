<?php

namespace NLib\Requests;

use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Accès statique unifié aux requêtes HTTP (`$_GET`, `$_POST`, `$_FILES`, `$_COOKIE`, `$_SESSION`, `$_SERVER`, en-têtes et `php://input`).
 *
 * @example
 * $page = NNetwork::getInt('page', 1);
 * $token = NNetwork::bearerToken();
 *
 * @example
 * NNetwork::setCookie('theme', 'dark', ['ttl' => 86400]);
 * NNetwork::startSession();
 * NNetwork::setSession('userId', 42);
 *
 * @example
 * NNetwork::setHeader('Content-Type', 'application/json; charset=UTF-8');
 * NNetwork::status(200);
 */
class NNetwork
{
    /**
     * Retourne la méthode HTTP en majuscules (`GET`, `POST`, `PUT`, `DELETE`, ...).
     *
     * @return string Méthode HTTP.
     *
     * @example
     * $method = NNetwork::method();
     *
     * @example
     * if (NNetwork::method() === 'POST') { /* ... *\/ }
     */
    public static function method(): string
    {
        $raw = NJson::getString($_SERVER, 'REQUEST_METHOD', 'GET');
        $clean = strtoupper(NStr::trim($raw));
        return $clean !== '' ? $clean : 'GET';
    }

    /**
     * Retourne l'URI brute de la requête depuis `$_SERVER['REQUEST_URI']`.
     *
     * @return string URI brute.
     *
     * @example
     * $uri = NNetwork::uri();
     *
     * @example
     * // '/users?page=2'
     */
    public static function uri(): string
    {
        return NJson::getString($_SERVER, 'REQUEST_URI', '/');
    }

    /**
     * Retourne le chemin normalisé (sans query string).
     *
     * @return string Chemin HTTP.
     *
     * @example
     * $path = NNetwork::path();
     *
     * @example
     * if (NNetwork::path() === '/login') { /* ... *\/ }
     */
    public static function path(): string
    {
        $parsedPath = (string) parse_url(self::uri(), PHP_URL_PATH);
        return '/' . trim($parsedPath, '/');
    }

    /**
     * Retourne le nom d'hôte HTTP (`HTTP_HOST` ou `SERVER_NAME`).
     *
     * @return string Nom d'hôte.
     *
     * @example
     * $host = NNetwork::host();
     *
     * @example
     * $origin = NNetwork::scheme() . '://' . NNetwork::host();
     */
    public static function host(): string
    {
        $host = NStr::trim(NJson::getString($_SERVER, 'HTTP_HOST', ''));
        return $host !== '' ? $host : NStr::trim(NJson::getString($_SERVER, 'SERVER_NAME', 'localhost'));
    }

    /**
     * Retourne le port serveur (`SERVER_PORT`).
     *
     * @return int Numéro de port.
     *
     * @example
     * $port = NNetwork::port();
     *
     * @example
     * if (NNetwork::port() === 443) { /* HTTPS *\/ }
     */
    public static function port(): int
    {
        return NJson::getInt($_SERVER, 'SERVER_PORT', 80) ?? 80;
    }

    /**
     * Indique si la requête utilise HTTPS.
     *
     * @return bool `true` si HTTPS, sinon `false`.
     *
     * @example
     * $secure = NNetwork::isHttps();
     *
     * @example
     * if (NNetwork::isHttps()) { /* ... *\/ }
     */
    public static function isHttps(): bool
    {
        $https = strtolower(NStr::trim(NJson::getString($_SERVER, 'HTTPS', '')));
        if ($https !== '' && $https !== 'off') {
            return true;
        }
        $proto = strtolower(NStr::trim(self::header('x-forwarded-proto', '')));
        return $proto === 'https' || self::port() === 443;
    }

    /**
     * Retourne le schéma HTTP (`'http'` ou `'https'`).
     *
     * @return string Schéma HTTP.
     *
     * @example
     * $scheme = NNetwork::scheme();
     *
     * @example
     * $origin = NNetwork::scheme() . '://' . NNetwork::host();
     */
    public static function scheme(): string
    {
        return self::isHttps() ? 'https' : 'http';
    }

    /**
     * Vérifie si la méthode HTTP courante correspond à `$method`.
     *
     * @param string $method Méthode attendue.
     * @return bool `true` si identique.
     *
     * @example
     * if (NNetwork::isMethod('PUT')) { /* ... *\/ }
     *
     * @example
     * $ok = NNetwork::isMethod('post');
     */
    public static function isMethod(string $method): bool
    {
        return self::method() === strtoupper(NStr::trim($method));
    }

    /**
     * Indique si la requête courante utilise `GET`.
     *
     * @return bool `true` si `GET`.
     *
     * @example
     * if (NNetwork::isGet()) { /* ... *\/ }
     *
     * @example
     * $readOnly = NNetwork::isGet();
     */
    public static function isGet(): bool
    {
        return self::method() === 'GET';
    }

    /**
     * Indique si la requête courante utilise `POST`.
     *
     * @return bool `true` si `POST`.
     *
     * @example
     * if (NNetwork::isPost()) { /* ... *\/ }
     *
     * @example
     * $submitted = NNetwork::isPost();
     */
    public static function isPost(): bool
    {
        return self::method() === 'POST';
    }

    /**
     * Indique si l'en-tête `Content-Type` indique du JSON.
     *
     * @return bool `true` si JSON.
     *
     * @example
     * if (NNetwork::isJson()) { $data = NNetwork::body(); }
     *
     * @example
     * $json = NNetwork::isJson();
     */
    public static function isJson(): bool
    {
        $ct = strtolower((string) self::header('content-type', ''));
        return str_contains($ct, 'application/json') || str_contains($ct, '+json');
    }

    /**
     * Indique si la requête est un appel AJAX ou attend du JSON.
     *
     * @return bool `true` si AJAX/JSON.
     *
     * @example
     * if (NNetwork::isAjax()) { /* réponse JSON *\/ }
     *
     * @example
     * $api = NNetwork::isAjax();
     */
    public static function isAjax(): bool
    {
        $xrw = strtolower((string) self::header('x-requested-with', ''));
        $accept = strtolower((string) self::header('accept', ''));
        return $xrw === 'xmlhttprequest' || str_contains($accept, 'application/json') || self::isJson();
    }

    /**
     * Indique si le script s'exécute en ligne de commande (CLI).
     *
     * @return bool `true` en mode CLI, sinon `false`.
     *
     * @example
     * $cli = NNetwork::isCli();
     *
     * @example
     * if (!NNetwork::isCli()) { /* mode Web *\/ }
     */
    public static function isCli(): bool
    {
        return PHP_SAPI === 'cli' || PHP_SAPI === 'phpdbg';
    }

    /**
     * Lit un paramètre dans `$_GET` (ou tout `$_GET` si `$path` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin dans `$_GET`.
     * @param mixed $fallback Valeur par défaut si absente.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $page = NNetwork::query('page', 1);
     *
     * @example
     * $allGet = NNetwork::query();
     */
    public static function query(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        return $path === null ? $_GET : NJson::get($_GET, $path, $fallback);
    }

    /**
     * Lit une valeur depuis la source demandée (`null` utilise la méthode HTTP courante).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin, ou `null` pour toute la source.
     * @param mixed $fallback Valeur par défaut si absente.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'header'`, `'file'`, `'body'`, `'all'`) ou `null`.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $page = NNetwork::get('page', 1, 'get');
     *
     * @example
     * $userId = NNetwork::get('userId', 0, 'session');
     */
    public static function get(string|int|float|array|null $path = null, mixed $fallback = null, ?string $method = null): mixed
    {
        $data = self::resolveSource($method);
        return $path === null ? $data : NJson::get($data, $path, $fallback);
    }

    /**
     * Lit un paramètre dans `$_POST` (ou tout `$_POST` si `$path` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin dans `$_POST`.
     * @param mixed $fallback Valeur par défaut si absente.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $username = NNetwork::post('username', '');
     *
     * @example
     * $allPost = NNetwork::post();
     */
    public static function post(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        return $path === null ? $_POST : NJson::get($_POST, $path, $fallback);
    }

    /**
     * Retourne le corps brut reçu via `php://input`.
     *
     * @return string Corps brut.
     *
     * @example
     * $raw = NNetwork::rawBody();
     *
     * @example
     * $sig = hash_hmac('sha256', NNetwork::rawBody(), $secret);
     */
    public static function rawBody(): string
    {
        $raw = @file_get_contents('php://input');
        return is_string($raw) ? $raw : '';
    }

    /**
     * Retourne le corps décodé (JSON depuis `php://input`, ou `$_POST`, ou chaîne brute).
     *
     * @return mixed Corps décodé.
     *
     * @example
     * $payload = NNetwork::body();
     *
     * @example
     * $type = NJson::getString(NNetwork::body(), 'type');
     */
    public static function body(): mixed
    {
        $raw = self::rawBody();
        if (NStr::trim($raw) !== '') {
            $parsed = NJson::parse($raw, null);
            return $parsed !== null ? $parsed : $raw;
        }
        return $_POST !== [] ? $_POST : [];
    }

    /**
     * Fusionne `$_GET`, `$_POST` et le corps JSON (priorité : corps > `$_POST` > `$_GET`).
     *
     * @return array<string, mixed> Ensemble des entrées.
     *
     * @example
     * $all = NNetwork::all();
     *
     * @example
     * $keys = array_keys(NNetwork::all());
     */
    public static function all(): array
    {
        $body = self::body();
        $bodyArr = is_array($body) ? $body : [];
        return array_merge($_GET, $_POST, $bodyArr);
    }

    /**
     * Lit une valeur depuis toutes les sources (`body`, `$_POST`, `$_GET`) via `NJson::get()`.
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin, ou `null` pour `all()`.
     * @param mixed $fallback Valeur par défaut si absente.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $email = NNetwork::input('email', '');
     *
     * @example
     * $city = NNetwork::input(['address', 'city'], 'Paris');
     */
    public static function input(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        return $path === null ? self::all() : NJson::get(self::all(), $path, $fallback);
    }

    /**
     * Vérifie si une clé ou un chemin existe dans la source demandée (`null` = méthode HTTP courante).
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'header'`, `'file'`, `'all'`) ou `null`.
     * @return bool `true` si présent.
     *
     * @example
     * if (NNetwork::has('token')) { /* ... *\/ }
     *
     * @example
     * $ok = NNetwork::has(['user', 'role'], 'session');
     */
    public static function has(string|int|float|array $path, ?string $method = null): bool
    {
        return NJson::has(self::resolveSource($method), $path);
    }

    /**
     * Lit une chaîne depuis la source demandée via `NJson::getString()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param string $fallback Valeur par défaut.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'header'`, `'all'`) ou `null`.
     * @return string Chaîne ou `$fallback`.
     *
     * @example
     * $name = NNetwork::getString('name', 'Anonyme');
     *
     * @example
     * $host = NNetwork::getString('HTTP_HOST', 'localhost', 'server');
     */
    public static function getString(string|int|float|array $path, string $fallback = '', ?string $method = null): string
    {
        return NJson::getString(self::resolveSource($method), $path, $fallback);
    }

    /**
     * Lit un entier depuis la source demandée via `NJson::getInt()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param int|null $fallback Valeur par défaut.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'all'`) ou `null`.
     * @return int|null Entier ou `$fallback`.
     *
     * @example
     * $page = NNetwork::getInt('page', 1, 'get');
     *
     * @example
     * $userId = NNetwork::getInt('userId', 0, 'session');
     */
    public static function getInt(string|int|float|array $path, ?int $fallback = 0, ?string $method = null): ?int
    {
        return NJson::getInt(self::resolveSource($method), $path, $fallback);
    }

    /**
     * Lit un flottant depuis la source demandée via `NJson::getFloat()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param float|null $fallback Valeur par défaut.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'all'`) ou `null`.
     * @return float|null Flottant ou `$fallback`.
     *
     * @example
     * $amount = NNetwork::getFloat('amount', 0.0);
     *
     * @example
     * $rate = NNetwork::getFloat('rate', 0.2, 'session');
     */
    public static function getFloat(string|int|float|array $path, ?float $fallback = 0.0, ?string $method = null): ?float
    {
        return NJson::getFloat(self::resolveSource($method), $path, $fallback);
    }

    /**
     * Lit un booléen depuis la source demandée via `NJson::getBoolean()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param bool $fallback Valeur par défaut.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'all'`) ou `null`.
     * @return bool Booléen ou `$fallback`.
     *
     * @example
     * $active = NNetwork::getBoolean('active', false, 'get');
     *
     * @example
     * $isAdmin = NNetwork::getBoolean('isAdmin', false, 'session');
     */
    public static function getBoolean(string|int|float|array $path, bool $fallback = false, ?string $method = null): bool
    {
        return NJson::getBoolean(self::resolveSource($method), $path, $fallback);
    }

    /**
     * Lit un tableau depuis la source demandée via `NJson::getArray()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param array<mixed> $fallback Valeur par défaut.
     * @param string|null $method Source cible (`'get'`, `'post'`, `'cookie'`, `'session'`, `'server'`, `'all'`) ou `null`.
     * @return array<mixed> Tableau ou `$fallback`.
     *
     * @example
     * $ids = NNetwork::getArray('ids', []);
     *
     * @example
     * $perms = NNetwork::getArray('permissions', [], 'session');
     */
    public static function getArray(string|int|float|array $path, array $fallback = [], ?string $method = null): array
    {
        return NJson::getArray(self::resolveSource($method), $path, $fallback);
    }

    /**
     * Lit un fichier téléversé dans `$_FILES` (ou tout `$_FILES` si `$key` vaut `null`).
     *
     * @param string|null $key Nom du champ fichier.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Entrée `$_FILES` ou `$fallback`.
     *
     * @example
     * $avatar = NNetwork::file('avatar');
     *
     * @example
     * $allFiles = NNetwork::file();
     */
    public static function file(?string $key = null, mixed $fallback = null): mixed
    {
        return $key === null ? $_FILES : NJson::get($_FILES, $key, $fallback);
    }

    /**
     * Lit un cookie dans `$_COOKIE` (ou tous les cookies si `$key` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $key Nom du cookie ou chemin.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Valeur du cookie ou `$fallback`.
     *
     * @example
     * $lang = NNetwork::cookie('lang', 'fr');
     *
     * @example
     * $cookies = NNetwork::cookie();
     */
    public static function cookie(string|int|float|array|null $key = null, mixed $fallback = null): mixed
    {
        return $key === null ? $_COOKIE : NJson::get($_COOKIE, $key, $fallback);
    }

    /**
     * Définit un cookie dans `$_COOKIE` et l'envoie via `setcookie()` si les en-têtes ne sont pas encore envoyés.
     *
     * @param string $name Nom du cookie.
     * @param mixed $value Valeur du cookie.
     * @param array<string, mixed> $options Options (`ttl`, `expires`, `path`, `domain`, `secure`, `httponly`, `samesite`).
     * @return bool `true` si le cookie a été défini, sinon `false`.
     *
     * @example
     * NNetwork::setCookie('lang', 'fr', ['ttl' => 3600]);
     *
     * @example
     * NNetwork::setCookie('prefs', ['theme' => 'dark'], ['samesite' => 'Strict']);
     */
    public static function setCookie(string $name, mixed $value, array $options = []): bool
    {
        $cleanName = NStr::trim($name);
        if ($cleanName === '') {
            return false;
        }

        $strVal = is_array($value) || is_object($value)
            ? NJson::stringify($value, ['fallback' => ''])
            : (is_bool($value) ? ($value ? '1' : '0') : (string) $value);

        $_COOKIE[$cleanName] = $strVal;

        if (!headers_sent()) {
            $expires = 0;
            if (isset($options['expires']) && is_numeric($options['expires'])) {
                $expires = (int) $options['expires'];
            } elseif (isset($options['ttl']) && is_numeric($options['ttl']) && (int) $options['ttl'] > 0) {
                $expires = time() + (int) $options['ttl'];
            }

            return @setcookie($cleanName, $strVal, [
                'expires' => $expires,
                'path' => is_string($options['path'] ?? null) ? $options['path'] : '/',
                'domain' => is_string($options['domain'] ?? null) ? $options['domain'] : '',
                'secure' => (bool) ($options['secure'] ?? false),
                'httponly' => ($options['httponly'] ?? true) !== false,
                'samesite' => is_string($options['samesite'] ?? null) ? $options['samesite'] : 'Lax',
            ]);
        }

        return true;
    }

    /**
     * Supprime un cookie de `$_COOKIE` et l'expire côté client si les en-têtes ne sont pas envoyés.
     *
     * @param string $name Nom du cookie.
     * @param array<string, mixed> $options Options (`path`, `domain`, `secure`, `httponly`, `samesite`).
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * NNetwork::removeCookie('token');
     *
     * @example
     * NNetwork::removeCookie('session', ['path' => '/app']);
     */
    public static function removeCookie(string $name, array $options = []): bool
    {
        $cleanName = NStr::trim($name);
        if ($cleanName === '') {
            return false;
        }

        $existed = array_key_exists($cleanName, $_COOKIE);
        unset($_COOKIE[$cleanName]);

        if (!headers_sent()) {
            @setcookie($cleanName, '', [
                'expires' => time() - 3600,
                'path' => is_string($options['path'] ?? null) ? $options['path'] : '/',
                'domain' => is_string($options['domain'] ?? null) ? $options['domain'] : '',
                'secure' => (bool) ($options['secure'] ?? false),
                'httponly' => ($options['httponly'] ?? true) !== false,
                'samesite' => is_string($options['samesite'] ?? null) ? $options['samesite'] : 'Lax',
            ]);
        }

        return $existed;
    }

    /**
     * Démarre la session PHP si elle n'est pas déjà active.
     *
     * @param array<string, mixed> $options Options passées à `session_start()`.
     * @return bool `true` si la session est active, sinon `false`.
     *
     * @example
     * $started = NNetwork::startSession();
     *
     * @example
     * $started = NNetwork::startSession(['cookie_httponly' => true]);
     */
    public static function startSession(array $options = []): bool
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return true;
        }
        if (headers_sent()) {
            if (!isset($_SESSION) || !is_array($_SESSION)) {
                $_SESSION = [];
            }
            return false;
        }

        $ok = @session_start($options);
        if (!isset($_SESSION) || !is_array($_SESSION)) {
            $_SESSION = [];
        }
        return $ok;
    }

    /**
     * Indique si une session PHP est actuellement active.
     *
     * @return bool `true` si active, sinon `false`.
     *
     * @example
     * $active = NNetwork::isSessionStarted();
     *
     * @example
     * if (!NNetwork::isSessionStarted()) { NNetwork::startSession(); }
     */
    public static function isSessionStarted(): bool
    {
        return session_status() === PHP_SESSION_ACTIVE;
    }

    /**
     * Retourne ou définit l'identifiant de session PHP courant.
     *
     * @param string|null $newId Nouvel identifiant optionnel.
     * @return string Identifiant de session courant.
     *
     * @example
     * $sid = NNetwork::sessionId();
     *
     * @example
     * NNetwork::sessionId('custom_sid_123');
     */
    public static function sessionId(?string $newId = null): string
    {
        if ($newId !== null && session_status() !== PHP_SESSION_ACTIVE) {
            $res = @session_id($newId);
            return is_string($res) ? $res : '';
        }
        $res = @session_id();
        return is_string($res) ? $res : '';
    }

    /**
     * Régénère l'identifiant de session PHP.
     *
     * @param bool $deleteOldSession Supprime l'ancien fichier de session si `true`.
     * @return bool `true` si régénéré, sinon `false`.
     *
     * @example
     * NNetwork::regenerateSession();
     *
     * @example
     * NNetwork::regenerateSession(false);
     */
    public static function regenerateSession(bool $deleteOldSession = true): bool
    {
        return self::isSessionStarted() && @session_regenerate_id($deleteOldSession);
    }

    /**
     * Lit une valeur dans `$_SESSION` (ou tout `$_SESSION` si `$path` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $userId = NNetwork::session('userId', 0);
     *
     * @example
     * $allSession = NNetwork::session();
     */
    public static function session(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        $data = isset($_SESSION) && is_array($_SESSION) ? $_SESSION : [];
        return $path === null ? $data : NJson::get($data, $path, $fallback);
    }

    /**
     * Définit une valeur dans `$_SESSION` à la clé ou au chemin donné.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param mixed $value Valeur à définir.
     * @return void
     *
     * @example
     * NNetwork::setSession('userId', 42);
     *
     * @example
     * NNetwork::setSession(['user', 'role'], 'admin');
     */
    public static function setSession(string|int|float|array $path, mixed $value): void
    {
        if (!isset($_SESSION) || !is_array($_SESSION)) {
            $_SESSION = [];
        }
        NJson::set($_SESSION, $path, $value);
    }

    /**
     * Supprime une clé ou un chemin dans `$_SESSION`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * NNetwork::removeSession('flash');
     *
     * @example
     * NNetwork::removeSession(['user', 'token']);
     */
    public static function removeSession(string|int|float|array $path): bool
    {
        if (!isset($_SESSION) || !is_array($_SESSION)) {
            return false;
        }
        return NJson::remove($_SESSION, $path);
    }

    /**
     * Vide `$_SESSION` et détruit la session PHP active.
     *
     * @return bool `true` si détruite, sinon `false`.
     *
     * @example
     * NNetwork::destroySession();
     *
     * @example
     * if (NNetwork::isSessionStarted()) { NNetwork::destroySession(); }
     */
    public static function destroySession(): bool
    {
        $_SESSION = [];
        if (self::isSessionStarted()) {
            return @session_destroy();
        }
        return true;
    }

    /**
     * Lit une variable `$_SERVER` (ou tout `$_SERVER` si `$key` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $key Clé serveur ou chemin.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Valeur ou `$fallback`.
     *
     * @example
     * $host = NNetwork::server('HTTP_HOST', 'localhost');
     *
     * @example
     * $allServer = NNetwork::server();
     */
    public static function server(string|int|float|array|null $key = null, mixed $fallback = null): mixed
    {
        return $key === null ? $_SERVER : NJson::get($_SERVER, $key, $fallback);
    }

    /**
     * Retourne un en-tête HTTP (insensible à la casse) ou tous les en-têtes extraits de `$_SERVER`.
     *
     * @param string|null $name Nom de l'en-tête (ou `null` pour tous).
     * @param string $fallback Valeur par défaut si absent.
     * @return string|array<string, string> Valeur de l'en-tête ou tableau associatif.
     *
     * @example
     * $ct = NNetwork::header('Content-Type');
     *
     * @example
     * $all = NNetwork::header();
     */
    public static function header(?string $name = null, string $fallback = ''): string|array
    {
        $headers = self::extractHeaders($_SERVER);
        if ($name === null) {
            return $headers;
        }
        $key = strtolower(NStr::trim($name));
        return NJson::getString($headers, $key, $fallback);
    }

    /**
     * Définit un en-tête HTTP de réponse si les en-têtes ne sont pas encore envoyés.
     *
     * @param string $name Nom de l'en-tête.
     * @param string $value Valeur de l'en-tête.
     * @param bool $replace Remplace un éventuel en-tête existant du même nom.
     * @return bool `true` si l'en-tête a été accepté, sinon `false`.
     *
     * @example
     * NNetwork::setHeader('Content-Type', 'application/json; charset=UTF-8');
     *
     * @example
     * NNetwork::setHeader('Cache-Control', 'no-store');
     */
    public static function setHeader(string $name, string $value, bool $replace = true): bool
    {
        $cleanName = NStr::trim($name);
        if ($cleanName === '' || headers_sent()) {
            return false;
        }
        header("{$cleanName}: {$value}", $replace);
        return true;
    }

    /**
     * Définit plusieurs en-têtes HTTP de réponse.
     *
     * @param array<string, string> $headers Tableau `[nom => valeur]`.
     * @param bool $replace Remplace les en-têtes existants du même nom.
     * @return void
     *
     * @example
     * NNetwork::setHeaders(['Content-Type' => 'text/plain', 'X-App' => 'NLib']);
     *
     * @example
     * NNetwork::setHeaders(['Access-Control-Allow-Origin' => '*']);
     */
    public static function setHeaders(array $headers, bool $replace = true): void
    {
        foreach ($headers as $name => $value) {
            self::setHeader((string) $name, (string) $value, $replace);
        }
    }

    /**
     * Supprime un en-tête HTTP de réponse précédemment défini.
     *
     * @param string $name Nom de l'en-tête.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * NNetwork::removeHeader('X-Powered-By');
     *
     * @example
     * NNetwork::removeHeader('Pragma');
     */
    public static function removeHeader(string $name): bool
    {
        $cleanName = NStr::trim($name);
        if ($cleanName === '' || headers_sent()) {
            return false;
        }
        header_remove($cleanName);
        return true;
    }

    /**
     * Lit ou définit le code de statut HTTP de la réponse.
     *
     * @param int|null $code Nouveau code HTTP optionnel (ex. `200`, `404`).
     * @return int Code de statut HTTP courant.
     *
     * @example
     * $code = NNetwork::status();
     *
     * @example
     * NNetwork::status(201);
     */
    public static function status(?int $code = null): int
    {
        if ($code !== null) {
            http_response_code($code);
            $current = http_response_code();
            return is_int($current) ? $current : $code;
        }
        $res = http_response_code();
        return is_int($res) ? $res : 200;
    }

    /**
     * Extrait le jeton Bearer depuis `Authorization` (ou `$_GET['_token']`).
     *
     * @return string Jeton ou chaîne vide.
     *
     * @example
     * $token = NNetwork::bearerToken();
     *
     * @example
     * if (NNetwork::bearerToken() === '') { /* 401 *\/ }
     */
    public static function bearerToken(): string
    {
        $auth = (string) self::header('authorization', '');
        if ($auth !== '' && preg_match('/^Bearer\s+(.+)$/i', $auth, $m)) {
            return NStr::trim($m[1]);
        }
        return NStr::trim(NJson::getString($_GET, '_token', ''));
    }

    /**
     * Retourne l'adresse IP du client (`X-Forwarded-For` ou `REMOTE_ADDR`).
     *
     * @return string Adresse IP ou chaîne vide.
     *
     * @example
     * $ip = NNetwork::ip();
     *
     * @example
     * // '127.0.0.1'
     */
    public static function ip(): string
    {
        $forwarded = (string) self::header('x-forwarded-for', '');
        if ($forwarded !== '') {
            $parts = explode(',', $forwarded);
            return NStr::trim($parts[0]);
        }
        return NJson::getString($_SERVER, 'REMOTE_ADDR', '');
    }

    /**
     * Retourne le `User-Agent` du client.
     *
     * @return string `User-Agent` ou `''`.
     *
     * @example
     * $ua = NNetwork::userAgent();
     *
     * @example
     * if ($ua = NNetwork::userAgent()) { /* ... *\/ }
     */
    public static function userAgent(): string
    {
        return NJson::getString($_SERVER, 'HTTP_USER_AGENT', '');
    }

    /**
     * Retourne l'URL de provenance (`HTTP_REFERER`).
     *
     * @return string Referer ou `''`.
     *
     * @example
     * $ref = NNetwork::referer();
     *
     * @example
     * if (NNetwork::referer() !== '') { /* ... *\/ }
     */
    public static function referer(): string
    {
        return NJson::getString($_SERVER, 'HTTP_REFERER', '');
    }

    /**
     * Résout le tableau source à lire selon `$method` (`null` = méthode HTTP courante).
     *
     * @param string|null $method Source demandée.
     * @return array<mixed> Tableau de données correspondant.
     *
     * @example
     * // 'get' -> $_GET, 'post' -> $_POST/body, 'session' -> $_SESSION, 'server' -> $_SERVER.
     *
     * @example
     * // null -> utilise strtolower(self::method()).
     */
    private static function resolveSource(?string $method): array
    {
        $source = $method !== null ? strtolower(NStr::trim($method)) : strtolower(self::method());
        if ($source === '') {
            $source = strtolower(self::method());
        }

        return match ($source) {
            'get', 'query' => $_GET,
            'post' => $_POST !== [] ? $_POST : (is_array($b = self::body()) ? $b : []),
            'body', 'put', 'patch', 'delete' => is_array($b = self::body()) ? $b : [],
            'cookie', 'cookies' => $_COOKIE,
            'session' => isset($_SESSION) && is_array($_SESSION) ? $_SESSION : [],
            'server' => $_SERVER,
            'file', 'files' => $_FILES,
            'header', 'headers' => self::extractHeaders($_SERVER),
            'all' => self::all(),
            default => self::all(),
        };
    }

    /**
     * Extrait les en-têtes HTTP depuis un tableau `$_SERVER`.
     *
     * @param array<string, mixed> $server Tableau `$_SERVER`.
     * @return array<string, string> En-têtes normalisés en minuscules.
     *
     * @example
     * // Usage interne dans header().
     *
     * @example
     * // Normalise HTTP_* et CONTENT_TYPE / CONTENT_LENGTH.
     */
    private static function extractHeaders(array $server): array
    {
        $headers = [];
        foreach ($server as $key => $value) {
            if (!is_string($key) || !is_scalar($value)) {
                continue;
            }
            if (str_starts_with($key, 'HTTP_')) {
                $name = strtolower(str_replace('_', '-', substr($key, 5)));
                $headers[$name] = (string) $value;
            } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH', 'CONTENT_MD5'], true)) {
                $name = strtolower(str_replace('_', '-', $key));
                $headers[$name] = (string) $value;
            } elseif ($key === 'REDIRECT_HTTP_AUTHORIZATION' && !isset($headers['authorization'])) {
                $headers['authorization'] = (string) $value;
            }
        }
        return $headers;
    }
}
