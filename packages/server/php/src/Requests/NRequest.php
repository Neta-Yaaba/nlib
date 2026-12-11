<?php

namespace NLib\Requests;

use NLib\Database\NDatabase;
use NLib\Log\NLog;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Accès statique aux superglobales HTTP (`$_GET`, `$_POST`, `$_FILES`, `$_COOKIE`, `$_SERVER`, `php://input`)
 * et gestionnaire centralisé des instances `NTableRequest`.
 *
 * @example
 * $page = NRequest::getInt('page', 1);
 * $token = NRequest::bearerToken();
 *
 * @example
 * $manager = new NRequest(['db' => $db]);
 * $manager->addTableRequest('users', new NTableRequest(['table' => 'users', 'primaryKey' => 'id']));
 * $user = $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
 */
class NRequest
{
    /**
     * Dictionnaire des `NTableRequest` indexés par nom de table en minuscules.
     *
     * @var array<string, NTableRequest>
     */
    private array $tableRequests = [];

    /**
     * Instance `NDatabase` partagée par défaut avec les tables enregistrées.
     *
     * @var NDatabase|null
     */
    private ?NDatabase $db = null;

    /**
     * Crée une nouvelle instance de `NRequest` pour orchestrer les `NTableRequest`.
     *
     * @param array<string, mixed> $options Options (`db`, `tables`).
     *
     * @example
     * $manager = new NRequest(['db' => $db]);
     *
     * @example
     * $manager = new NRequest([
     *     'db' => $db,
     *     'tables' => ['users' => new NTableRequest(['table' => 'users'])],
     * ]);
     */
    public function __construct(array $options = [])
    {
        if (isset($options['db']) && $options['db'] instanceof NDatabase) {
            $this->db = $options['db'];
        }

        if (isset($options['tables']) && is_array($options['tables'])) {
            foreach ($options['tables'] as $tableName => $tableRequest) {
                if ($tableRequest instanceof NTableRequest) {
                    $this->addTableRequest((string) $tableName, $tableRequest);
                }
            }
        }
    }

    /**
     * Retourne l'instance `NDatabase` partagée par ce gestionnaire.
     *
     * @return NDatabase|null Instance `NDatabase` ou `null`.
     *
     * @example
     * $db = $manager->getDb();
     *
     * @example
     * $driver = $manager->getDb()?->getDriver();
     */
    public function getDb(): ?NDatabase
    {
        return $this->db;
    }

    /**
     * Définit l'instance `NDatabase` partagée avec les tables enregistrées.
     *
     * @param NDatabase|null $db Instance `NDatabase`.
     * @return self Instance courante.
     *
     * @example
     * $manager->setDb($db);
     *
     * @example
     * $manager->setDb(null);
     */
    public function setDb(?NDatabase $db): self
    {
        $this->db = $db;
        return $this;
    }

    /**
     * Retourne la liste des noms de tables enregistrées.
     *
     * @return array<int, string> Noms des tables.
     *
     * @example
     * $tables = $manager->getTableNames();
     *
     * @example
     * $total = count($manager->getTableNames());
     */
    public function getTableNames(): array
    {
        return array_keys($this->tableRequests);
    }

    /**
     * Retourne le nombre de gestionnaires de tables enregistrés.
     *
     * @return int Nombre de tables enregistrées.
     *
     * @example
     * $count = $manager->count();
     *
     * @example
     * if ($manager->count() === 0) { $manager->addTableRequest('users', new NTableRequest()); }
     */
    public function count(): int
    {
        return count($this->tableRequests);
    }

    /**
     * Enregistre un `NTableRequest` pour une table donnée.
     *
     * @param string $tableName Nom de la table.
     * @param NTableRequest $tableRequest Instance à enregistrer.
     * @return self Instance courante.
     *
     * @example
     * $manager->addTableRequest('users', new NTableRequest(['table' => 'users', 'primaryKey' => 'id']));
     *
     * @example
     * $manager->addTableRequest('logs', new NTableRequest());
     */
    public function addTableRequest(string $tableName, NTableRequest $tableRequest): self
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '') {
            NLog::error('NRequest::addTableRequest: Nom de table invalide.');
            return $this;
        }

        if ($tableRequest->getTable() === '') {
            $tableRequest->setTable(NStr::trim($tableName));
        }

        $tableRequest->setRequest($this);
        if ($tableRequest->getDb() === null && $this->db !== null) {
            $tableRequest->setDb($this->db);
        }

        $this->tableRequests[$cleanName] = $tableRequest;
        return $this;
    }

    /**
     * Vérifie si un gestionnaire de table est enregistré pour `$tableName`.
     *
     * @param string $tableName Nom de la table.
     * @return bool `true` si enregistré, sinon `false`.
     *
     * @example
     * $exists = $manager->hasTableRequest('users');
     *
     * @example
     * if (!$manager->hasTableRequest('logs')) { $manager->addTableRequest('logs', new NTableRequest()); }
     */
    public function hasTableRequest(string $tableName): bool
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        return $cleanName !== '' && isset($this->tableRequests[$cleanName]);
    }

    /**
     * Retourne le `NTableRequest` associé à `$tableName`, ou `null`.
     *
     * @param string $tableName Nom de la table.
     * @return NTableRequest|null Instance associée ou `null`.
     *
     * @example
     * $usersTr = $manager->getTableRequest('users');
     *
     * @example
     * $missing = $manager->getTableRequest('unknown');
     */
    public function getTableRequest(string $tableName): ?NTableRequest
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '') {
            return null;
        }
        return $this->tableRequests[$cleanName] ?? null;
    }

    /**
     * Supprime le gestionnaire associé à `$tableName`.
     *
     * @param string $tableName Nom de la table.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * $removed = $manager->removeTableRequest('logs');
     *
     * @example
     * $removed = $manager->removeTableRequest('inexistant');
     */
    public function removeTableRequest(string $tableName): bool
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '' || !isset($this->tableRequests[$cleanName])) {
            return false;
        }

        $this->tableRequests[$cleanName]->setRequest(null);
        unset($this->tableRequests[$cleanName]);
        return true;
    }

    /**
     * Supprime tous les gestionnaires de tables enregistrés.
     *
     * @return void
     *
     * @example
     * $manager->clear();
     *
     * @example
     * $manager->clear();
     * $count = $manager->count();
     */
    public function clear(): void
    {
        foreach ($this->tableRequests as $tr) {
            $tr->setRequest(null);
        }
        $this->tableRequests = [];
    }

    /**
     * Route une requête vers le `NTableRequest` cible (`$req['table']` ou `$req['type']['table']`) ou exécute `GET_JOURNAL`.
     *
     * @param array<string, mixed> $req Paramètres de la requête (`type`, `table`, `afterId`, `limit`, etc.).
     * @return mixed Résultat retourné par `NTableRequest::execute()`, liste des événements `GET_JOURNAL`, ou réponse d'erreur.
     *
     * @example
     * $res = $manager->execute(['type' => ['table'=>'tablename','type'=>'GET'], 'id' => 1]);
     *
     * @example
     * $journal = $manager->execute(['type' => 'GET_JOURNAL', 'afterId' => 0, 'table' => 'users', 'limit' => 100]);
     */
    public function execute(array $req = []): mixed
    {
        $type = NJson::get($req, 'type', '');
        $tableName = NStr::trim(NJson::getString($type, 'table', ''));

        if ($tableName !== '') {
            $tableRequest = $this->getTableRequest($tableName);
            if ($tableRequest === null) {
                NLog::error("NRequest::execute: Aucun NTableRequest enregistré pour \"{$tableName}\".");
                return [
                    'ok' => false,
                    'error' => "Table non enregistrée : \"{$tableName}\".",
                ];
            }

            return $tableRequest->execute($req);
        }
        else if (NStr::equals(NStr::trim($type), 'GET_JOURNAL', ['caseSensitive' => false])) {
            $afterId = NJson::getInt($req, 'afterId', 0);
            $limit = NJson::getInt($req, 'limit', 100);
            $table = $tableName !== '' ? $tableName : null;
            $events = NLog::getJournalAfter($afterId, $table, $limit);

            return [
                'ok' => true,
                'events' => $events,
                'latestId' => NLog::getLatestJournalId(),
                'count' => count($events),
            ];
        }

        

        return [
            'ok' => false,
            'error' => 'Aucune table ou action valide spécifiée.',
        ];
    }

    /**
     * Libère les gestionnaires de tables et les références internes.
     *
     * @return void
     *
     * @example
     * $manager->destroy();
     *
     * @example
     * $manager->destroy();
     * $count = $manager->count();
     */
    public function destroy(): void
    {
        foreach ($this->tableRequests as $tr) {
            $tr->destroy();
        }
        $this->tableRequests = [];
        $this->db = null;
    }

    /**
     * Retourne la méthode HTTP en majuscules (`GET`, `POST`, `PUT`, `DELETE`, ...).
     *
     * @return string Méthode HTTP.
     *
     * @example
     * $method = NRequest::method();
     *
     * @example
     * if (NRequest::method() === 'POST') { /* ... *\/ }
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
     * $uri = NRequest::uri();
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
     * $path = NRequest::path();
     *
     * @example
     * if (NRequest::path() === '/login') { /* ... *\/ }
     */
    public static function path(): string
    {
        $parsedPath = (string) parse_url(self::uri(), PHP_URL_PATH);
        return '/' . trim($parsedPath, '/');
    }

    /**
     * Vérifie si la méthode HTTP courante correspond à `$method`.
     *
     * @param string $method Méthode attendue.
     * @return bool `true` si identique.
     *
     * @example
     * if (NRequest::isMethod('PUT')) { /* ... *\/ }
     *
     * @example
     * $ok = NRequest::isMethod('post');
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
     * if (NRequest::isGet()) { /* ... *\/ }
     *
     * @example
     * $readOnly = NRequest::isGet();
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
     * if (NRequest::isPost()) { /* ... *\/ }
     *
     * @example
     * $submitted = NRequest::isPost();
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
     * if (NRequest::isJson()) { $data = NRequest::body(); }
     *
     * @example
     * $json = NRequest::isJson();
     */
    public static function isJson(): bool
    {
        $ct = strtolower(self::header('content-type', ''));
        return str_contains($ct, 'application/json') || str_contains($ct, '+json');
    }

    /**
     * Indique si la requête est un appel AJAX ou attend du JSON.
     *
     * @return bool `true` si AJAX/JSON.
     *
     * @example
     * if (NRequest::isAjax()) { /* réponse JSON *\/ }
     *
     * @example
     * $api = NRequest::isAjax();
     */
    public static function isAjax(): bool
    {
        $xrw = strtolower(self::header('x-requested-with', ''));
        $accept = strtolower(self::header('accept', ''));
        return $xrw === 'xmlhttprequest' || str_contains($accept, 'application/json') || self::isJson();
    }

    /**
     * Lit un paramètre dans `$_GET` (ou tout `$_GET` si `$path` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin dans `$_GET`.
     * @param mixed $fallback Valeur par défaut si absente.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $page = NRequest::query('page', 1);
     *
     * @example
     * $allGet = NRequest::query();
     */
    public static function query(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        return $path === null ? $_GET : NJson::get($_GET, $path, $fallback);
    }

    /**
     * Lit un paramètre dans `$_POST` (ou tout `$_POST` si `$path` vaut `null`).
     *
     * @param string|int|float|array<int, string|int>|null $path Clé ou chemin dans `$_POST`.
     * @param mixed $fallback Valeur par défaut si absente.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * $username = NRequest::post('username', '');
     *
     * @example
     * $allPost = NRequest::post();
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
     * $raw = NRequest::rawBody();
     *
     * @example
     * $sig = hash_hmac('sha256', NRequest::rawBody(), $secret);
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
     * $payload = NRequest::body();
     *
     * @example
     * $type = NJson::getString(NRequest::body(), 'type');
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
     * $all = NRequest::all();
     *
     * @example
     * $keys = array_keys(NRequest::all());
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
     * $email = NRequest::input('email', '');
     *
     * @example
     * $city = NRequest::input(['address', 'city'], 'Paris');
     */
    public static function input(string|int|float|array|null $path = null, mixed $fallback = null): mixed
    {
        return $path === null ? self::all() : NJson::get(self::all(), $path, $fallback);
    }

    /**
     * Vérifie si une clé ou un chemin existe dans les entrées (`body`, `$_POST`, `$_GET`).
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @return bool `true` si présent.
     *
     * @example
     * if (NRequest::has('token')) { /* ... *\/ }
     *
     * @example
     * $ok = NRequest::has(['user', 'email']);
     */
    public static function has(string|int|float|array $path): bool
    {
        return NJson::has(self::all(), $path);
    }

    /**
     * Lit une chaîne depuis les entrées (`body`, `$_POST`, `$_GET`) via `NJson::getString()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param string $fallback Valeur par défaut.
     * @return string Chaîne ou `$fallback`.
     *
     * @example
     * $name = NRequest::getString('name', 'Anonyme');
     *
     * @example
     * $role = NRequest::getString(['user', 'role'], 'guest');
     */
    public static function getString(string|int|float|array $path, string $fallback = ''): string
    {
        return NJson::getString(self::all(), $path, $fallback);
    }

    /**
     * Lit un entier depuis les entrées via `NJson::getInt()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param int|null $fallback Valeur par défaut.
     * @return int|null Entier ou `$fallback`.
     *
     * @example
     * $page = NRequest::getInt('page', 1);
     *
     * @example
     * $limit = NRequest::getInt('limit', 25);
     */
    public static function getInt(string|int|float|array $path, ?int $fallback = 0): ?int
    {
        return NJson::getInt(self::all(), $path, $fallback);
    }

    /**
     * Lit un flottant depuis les entrées via `NJson::getFloat()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param float|null $fallback Valeur par défaut.
     * @return float|null Flottant ou `$fallback`.
     *
     * @example
     * $amount = NRequest::getFloat('amount', 0.0);
     *
     * @example
     * $rate = NRequest::getFloat('rate', 0.2);
     */
    public static function getFloat(string|int|float|array $path, ?float $fallback = 0.0): ?float
    {
        return NJson::getFloat(self::all(), $path, $fallback);
    }

    /**
     * Lit un booléen depuis les entrées via `NJson::getBoolean()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param bool $fallback Valeur par défaut.
     * @return bool Booléen ou `$fallback`.
     *
     * @example
     * $active = NRequest::getBoolean('active', false);
     *
     * @example
     * $remember = NRequest::getBoolean('remember', true);
     */
    public static function getBoolean(string|int|float|array $path, bool $fallback = false): bool
    {
        return NJson::getBoolean(self::all(), $path, $fallback);
    }

    /**
     * Lit un tableau depuis les entrées via `NJson::getArray()`.
     *
     * @param string|int|float|array<int, string|int> $path Clé ou chemin.
     * @param array<mixed> $fallback Valeur par défaut.
     * @return array<mixed> Tableau ou `$fallback`.
     *
     * @example
     * $ids = NRequest::getArray('ids', []);
     *
     * @example
     * $filters = NRequest::getArray('filters', []);
     */
    public static function getArray(string|int|float|array $path, array $fallback = []): array
    {
        return NJson::getArray(self::all(), $path, $fallback);
    }

    /**
     * Lit un fichier téléversé dans `$_FILES` (ou tout `$_FILES` si `$key` vaut `null`).
     *
     * @param string|null $key Nom du champ fichier.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Entrée `$_FILES` ou `$fallback`.
     *
     * @example
     * $avatar = NRequest::file('avatar');
     *
     * @example
     * $allFiles = NRequest::file();
     */
    public static function file(?string $key = null, mixed $fallback = null): mixed
    {
        return $key === null ? $_FILES : NJson::get($_FILES, $key, $fallback);
    }

    /**
     * Lit un cookie dans `$_COOKIE` (ou tous les cookies si `$key` vaut `null`).
     *
     * @param string|null $key Nom du cookie.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Valeur du cookie ou `$fallback`.
     *
     * @example
     * $lang = NRequest::cookie('lang', 'fr');
     *
     * @example
     * $cookies = NRequest::cookie();
     */
    public static function cookie(?string $key = null, mixed $fallback = null): mixed
    {
        return $key === null ? $_COOKIE : NJson::get($_COOKIE, $key, $fallback);
    }

    /**
     * Lit une variable `$_SERVER` (ou tout `$_SERVER` si `$key` vaut `null`).
     *
     * @param string|null $key Clé serveur.
     * @param mixed $fallback Valeur par défaut.
     * @return mixed Valeur ou `$fallback`.
     *
     * @example
     * $host = NRequest::server('HTTP_HOST', 'localhost');
     *
     * @example
     * $allServer = NRequest::server();
     */
    public static function server(?string $key = null, mixed $fallback = null): mixed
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
     * $ct = NRequest::header('Content-Type');
     *
     * @example
     * $all = NRequest::header();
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
     * Extrait le jeton Bearer depuis `Authorization` (ou `$_GET['_token']`).
     *
     * @return string Jeton ou chaîne vide.
     *
     * @example
     * $token = NRequest::bearerToken();
     *
     * @example
     * if (NRequest::bearerToken() === '') { /* 401 *\/ }
     */
    public static function bearerToken(): string
    {
        $auth = self::header('authorization', '');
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
     * $ip = NRequest::ip();
     *
     * @example
     * // '127.0.0.1'
     */
    public static function ip(): string
    {
        $forwarded = self::header('x-forwarded-for', '');
        if ($forwarded !== '') {
            $parts = explode(',', $forwarded);
            return NStr::trim($parts[0]);
        }
        return NJson::getString($_SERVER, 'REMOTE_ADDR', '');
    }

    /**
     * Extrait les en-têtes HTTP depuis un tableau `$_SERVER`.
     *
     * @param array<string, mixed> $server Tableau `$_SERVER`.
     * @return array<string, string> En-têtes normalisés en minuscules.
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
            } elseif (in_array($key, ['CONTENT_TYPE', 'CONTENT_LENGTH'], true)) {
                $name = strtolower(str_replace('_', '-', $key));
                $headers[$name] = (string) $value;
            } elseif ($key === 'REDIRECT_HTTP_AUTHORIZATION' && !isset($headers['authorization'])) {
                $headers['authorization'] = (string) $value;
            }
        }
        return $headers;
    }
}
