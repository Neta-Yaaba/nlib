<?php

namespace NLib\Core;

use NLib\Cache\NCache;
use NLib\Config\NConfig;
use NLib\Database\NDatabase;
use NLib\Environment\NEnv;
use NLib\Language\NLang;
use NLib\Log\NLog;
use NLib\Requests\NRequestManager;
use NLib\System\NSys;
use NLib\Utils\NJson;
use NLib\Utils\NStr;
use NLib\Worker\NWorker;

/**
 * Point d'entrée général et extensible de NLib PHP pour sites web, applications API et scripts CLI.
 *
 * Orchestre le cycle de vie (`init`, `onInit`, `onReady`, `run`, `destroy`, `onDestroy`),
 * centralise l'accès aux modules NLib (`env`, `config`, `log`, `cache`, `lang`, `db`,
 * `requests`, `worker`, `sys`) et fournit un routeur HTTP léger pour sites et APIs.
 *
 * @example
 * class MyApp extends NServer {
 *     protected function onInit(): void {
 *         $this->get('/hello/{name}', fn (array $req): array => ['hello' => $req['params']['name']]);
 *     }
 * }
 * $app = new MyApp(['env' => __DIR__ . '/.env']);
 * $app->run();
 *
 * @example
 * $app = new NServer(['log' => ['console' => true, 'captureGlobal' => true]]);
 * $app->init();
 * $app->log('info', 'Script démarré');
 */
class NServer
{
    /**
     * Instance active unique de l'application (ou de la sous-classe).
     *
     * @var static|null
     */
    private static ?self $instance = null;

    /**
     * Options de configuration initiales passées au constructeur.
     *
     * @var array<string, mixed>
     */
    protected array $options = [];

    /**
     * Indique si `init()` a déjà été exécuté.
     *
     * @var bool
     */
    protected bool $initialized = false;

    /**
     * Indique si `destroy()` a été appelé.
     *
     * @var bool
     */
    protected bool $destroyed = false;

    /**
     * Instance de base de données associée à l'application.
     *
     * @var NDatabase|null
     */
    protected ?NDatabase $database = null;

    /**
     * Gestionnaire de requêtes de tables associé à l'application.
     *
     * @var NRequestManager|null
     */
    protected ?NRequestManager $requestManager = null;

    /**
     * Routes HTTP enregistrées (`[['method' => ..., 'pattern' => ..., 'handler' => ...]]`).
     *
     * @var array<int, array{method: string, pattern: string, handler: callable}>
     */
    protected array $routes = [];

    /**
     * Initialise le point d'entrée applicatif `NServer`.
     *
     * @param array<string, mixed> $options Options (`env`, `config`, `log`, `cache`, `lang`, `database`, `worker`, `routes`, `autoInit`).
     *
     * @example
     * $app = new NServer(['config' => ['app' => ['name' => 'MonSite']]]);
     *
     * @example
     * $app = new NServer(['env' => __DIR__ . '/.env', 'autoInit' => true]);
     */
    public function __construct(array $options = [])
    {
        $this->options = $options;
        self::$instance = $this;

        if (isset($options['routes']) && is_array($options['routes'])) {
            foreach ($options['routes'] as $route) {
                if (is_array($route) && isset($route['pattern'], $route['handler']) && is_callable($route['handler'])) {
                    $method = is_string($route['method'] ?? null) ? $route['method'] : 'ANY';
                    $this->route($method, (string) $route['pattern'], $route['handler']);
                }
            }
        }

        if (($options['autoInit'] ?? false) === true) {
            $this->init();
        }
    }

    /**
     * Retourne l'instance courante de `NServer` (ou crée une instance par défaut si absente).
     *
     * @return static Instance active.
     *
     * @example
     * $app = NServer::instance();
     *
     * @example
     * $db = MyApp::instance()->db();
     */
    public static function instance(): static
    {
        if (self::$instance instanceof static) {
            return self::$instance;
        }
        $created = new static();
        self::$instance = $created;
        return $created;
    }

    /**
     * Initialise les modules configurés (`NEnv`, `NConfig`, `NLog`, `NCache`, `NLang`, `NWorker`, `NDatabase`)
     * et déclenche les hooks `onInit()` et `onReady()`.
     *
     * @return static Instance courante pour chaînage.
     *
     * @example
     * $app = (new NServer(['config' => ['debug' => true]]))->init();
     *
     * @example
     * $app->init();
     */
    public function init(): static
    {
        if ($this->initialized || $this->destroyed) {
            return $this;
        }

        if (isset($this->options['env']) && is_string($this->options['env'])) {
            NEnv::load($this->options['env']);
        }

        if (isset($this->options['config'])) {
            $cfg = $this->options['config'];
            if (is_array($cfg) || is_string($cfg)) {
                NConfig::configure($cfg);
            }
        }

        if (isset($this->options['log']) && is_array($this->options['log'])) {
            $logOpts = $this->options['log'];
            if (array_key_exists('console', $logOpts)) {
                NLog::setConsoleEnabled((bool) $logOpts['console']);
            }
            if (array_key_exists('file', $logOpts)) {
                NLog::setFilePath(is_string($logOpts['file']) ? $logOpts['file'] : null);
            }
            if (array_key_exists('trace', $logOpts)) {
                NLog::setTraceEnabled((bool) $logOpts['trace']);
            }
            if (($logOpts['captureGlobal'] ?? false) === true) {
                $captureOpts = is_array($logOpts['captureOptions'] ?? null) ? $logOpts['captureOptions'] : [];
                NLog::captureGlobal(true, $captureOpts);
            }
        }

        if (isset($this->options['cache']) && is_array($this->options['cache'])) {
            NCache::configure($this->options['cache']);
        }

        if (isset($this->options['lang']) && is_array($this->options['lang'])) {
            NLang::init($this->options['lang']);
        }

        if (isset($this->options['worker']) && is_array($this->options['worker'])) {
            NWorker::configure($this->options['worker']);
        }

        if (isset($this->options['database'])) {
            $dbOpt = $this->options['database'];
            if ($dbOpt instanceof NDatabase) {
                $this->database = $dbOpt;
            } elseif (is_array($dbOpt)) {
                $this->database = new NDatabase(
                    $dbOpt['host'] ?? null,
                    $dbOpt['dbname'] ?? null,
                    $dbOpt['username'] ?? null,
                    $dbOpt['password'] ?? null,
                    $dbOpt['options'] ?? $dbOpt
                );
            }
        }

        $this->onInit();
        $this->initialized = true;
        $this->onReady();

        return $this;
    }

    /**
     * Indique si l'application a terminé son initialisation.
     *
     * @return bool `true` après `init()`, sinon `false`.
     *
     * @example
     * $ready = $app->isInitialized();
     *
     * @example
     * if (!$app->isInitialized()) { $app->init(); }
     */
    public function isInitialized(): bool
    {
        return $this->initialized;
    }

    /**
     * Indique si le script courant s'exécute en ligne de commande (CLI).
     *
     * @return bool `true` en mode CLI, sinon `false`.
     *
     * @example
     * if ($app->isCli()) { echo "Script CLI\n"; }
     *
     * @example
     * $mode = $app->isCli() ? 'cli' : 'web';
     */
    public function isCli(): bool
    {
        return NEnv::isCli();
    }

    /**
     * Indique si le script courant s'exécute dans un contexte serveur Web.
     *
     * @return bool `true` en contexte Web, sinon `false`.
     *
     * @example
     * if ($app->isWeb()) { $app->dispatch(); }
     *
     * @example
     * $isWeb = $app->isWeb();
     */
    public function isWeb(): bool
    {
        return NEnv::isWeb();
    }

    /**
     * Retourne ou crée l'instance `NDatabase` de l'application.
     *
     * @return NDatabase|null Instance `NDatabase` ou `null` si non configurée.
     *
     * @example
     * $users = $app->db()?->selectAll('users');
     *
     * @example
     * $app->setDb($db);
     */
    public function db(): ?NDatabase
    {
        return $this->database;
    }

    /**
     * Définit l'instance `NDatabase` de l'application et la partage avec `NRequestManager`.
     *
     * @param NDatabase|null $db Instance `NDatabase`.
     * @return static Instance courante.
     *
     * @example
     * $app->setDb($db);
     *
     * @example
     * $app->setDb(new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']));
     */
    public function setDb(?NDatabase $db): static
    {
        $this->database = $db;
        if ($this->requestManager !== null) {
            $this->requestManager->setDb($db);
        }
        return $this;
    }

    /**
     * Retourne l'instance `NRequestManager` associée (créée paresseusement avec `$this->database`).
     *
     * @return NRequestManager Gestionnaire de requêtes de tables.
     *
     * @example
     * $res = $app->requests()->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
     *
     * @example
     * $app->requests()->addTableRequest('users', new \NLib\Requests\NTableRequest());
     */
    public function requests(): NRequestManager
    {
        if ($this->requestManager === null) {
            $this->requestManager = new NRequestManager(['db' => $this->database]);
        }
        return $this->requestManager;
    }

    /**
     * Enregistre une route HTTP pour sites web ou APIs.
     *
     * @param string $method Méthode HTTP (`'GET'`, `'POST'`, `'PUT'`, `'DELETE'`, `'ANY'`).
     * @param string $pattern Chemin de route (supporte les paramètres `{id}`).
     * @param callable $handler Fonction `fn(array $request): mixed`.
     * @return static Instance courante.
     *
     * @example
     * $app->route('GET', '/users/{id}', fn (array $req): array => ['id' => $req['params']['id']]);
     *
     * @example
     * $app->route('ANY', '/health', fn (): array => ['ok' => true]);
     */
    public function route(string $method, string $pattern, callable $handler): static
    {
        $normPattern = '/' . trim(str_replace('\\', '/', NStr::trim($pattern)), '/');
        $this->routes[] = [
            'method' => strtoupper(NStr::trim($method) !== '' ? NStr::trim($method) : 'ANY'),
            'pattern' => $normPattern,
            'handler' => $handler,
        ];
        return $this;
    }

    /**
     * Enregistre une route HTTP `GET`.
     *
     * @param string $pattern Chemin de route.
     * @param callable $handler Gestionnaire de la route.
     * @return static Instance courante.
     *
     * @example
     * $app->get('/', fn (): string => '<h1>Accueil</h1>');
     *
     * @example
     * $app->get('/users/{id}', fn (array $req): array => ['id' => $req['params']['id']]);
     */
    public function get(string $pattern, callable $handler): static
    {
        return $this->route('GET', $pattern, $handler);
    }

    /**
     * Enregistre une route HTTP `POST`.
     *
     * @param string $pattern Chemin de route.
     * @param callable $handler Gestionnaire de la route.
     * @return static Instance courante.
     *
     * @example
     * $app->post('/users', fn (array $req): array => ['created' => $req['body']]);
     *
     * @example
     * $app->post('/login', fn (array $req): array => ['ok' => true]);
     */
    public function post(string $pattern, callable $handler): static
    {
        return $this->route('POST', $pattern, $handler);
    }

    /**
     * Enregistre une route HTTP `PUT`.
     *
     * @param string $pattern Chemin de route.
     * @param callable $handler Gestionnaire de la route.
     * @return static Instance courante.
     *
     * @example
     * $app->put('/users/{id}', fn (array $req): array => ['updated' => $req['params']['id']]);
     *
     * @example
     * $app->put('/settings', fn (array $req): array => ['saved' => true]);
     */
    public function put(string $pattern, callable $handler): static
    {
        return $this->route('PUT', $pattern, $handler);
    }

    /**
     * Enregistre une route HTTP `DELETE`.
     *
     * @param string $pattern Chemin de route.
     * @param callable $handler Gestionnaire de la route.
     * @return static Instance courante.
     *
     * @example
     * $app->delete('/users/{id}', fn (array $req): array => ['deleted' => $req['params']['id']]);
     *
     * @example
     * $app->delete('/sessions', fn (): array => ['cleared' => true]);
     */
    public function delete(string $pattern, callable $handler): static
    {
        return $this->route('DELETE', $pattern, $handler);
    }

    /**
     * Enregistre une route acceptant toute méthode HTTP.
     *
     * @param string $pattern Chemin de route.
     * @param callable $handler Gestionnaire de la route.
     * @return static Instance courante.
     *
     * @example
     * $app->any('/ping', fn (): array => ['pong' => true]);
     *
     * @example
     * $app->any('/api', fn (array $req): mixed => $this->requests()->execute($req['body']));
     */
    public function any(string $pattern, callable $handler): static
    {
        return $this->route('ANY', $pattern, $handler);
    }

    /**
     * Résout et exécute la route HTTP correspondante à la requête courante ou simulée.
     *
     * @param array<string, mixed> $context Contexte optionnel (`method`, `uri`, `query`, `body`, `headers`, `returnOnly`).
     * @return array<string, mixed> Réponse normalisée (`status`, `headers`, `body`).
     *
     * @example
     * $response = $app->dispatch(['method' => 'GET', 'uri' => '/users/42', 'returnOnly' => true]);
     *
     * @example
     * $app->dispatch();
     */
    public function dispatch(array $context = []): array
    {
        if (!$this->initialized) {
            $this->init();
        }

        $method = strtoupper((string) ($context['method'] ?? ($_SERVER['REQUEST_METHOD'] ?? 'GET')));
        $rawUri = (string) ($context['uri'] ?? ($_SERVER['REQUEST_URI'] ?? '/'));
        $path = '/' . trim((string) parse_url($rawUri, PHP_URL_PATH), '/');
        $query = is_array($context['query'] ?? null) ? $context['query'] : $_GET;
        $body = $this->parseRequestBody($context['body'] ?? null);

        $request = [
            'method' => $method,
            'path' => $path,
            'query' => $query,
            'body' => $body,
            'params' => [],
        ];

        $hookResult = $this->onRequest($request);
        if (is_array($hookResult) && isset($hookResult['status'], $hookResult['body'])) {
            return $this->emitOrReturnResponse($hookResult, ($context['returnOnly'] ?? false) === true);
        }

        foreach ($this->routes as $route) {
            if ($route['method'] !== 'ANY' && $route['method'] !== $method) {
                continue;
            }
            $params = $this->matchPattern($route['pattern'], $path);
            if ($params !== null) {
                $request['params'] = $params;
                $result = ($route['handler'])($request);
                $response = $this->normalizeHandlerResult($result);
                return $this->emitOrReturnResponse($response, ($context['returnOnly'] ?? false) === true);
            }
        }

        $notFound = $this->json(['ok' => false, 'error' => "Route introuvable : {$method} {$path}"], 404);
        return $this->emitOrReturnResponse($notFound, ($context['returnOnly'] ?? false) === true);
    }

    /**
     * Exécute l'application : exécute `$cliHandler` en mode CLI (si fourni) ou `dispatch()` en mode Web.
     *
     * @param callable|null $cliHandler Fonction exécutée en mode CLI (`fn(NServer $app): mixed`).
     * @param array<string, mixed> $context Contexte optionnel pour `dispatch()`.
     * @return mixed Résultat retourné par `$cliHandler` ou par `dispatch()`.
     *
     * @example
     * $app->run(static fn (NServer $a): int => NWorker::work());
     *
     * @example
     * $app->run();
     */
    public function run(?callable $cliHandler = null, array $context = []): mixed
    {
        if (!$this->initialized) {
            $this->init();
        }

        if ($cliHandler !== null && ($context['forceWeb'] ?? false) !== true && $this->isCli()) {
            return $cliHandler($this);
        }

        return $this->dispatch($context);
    }

    /**
     * Construit une réponse JSON structurée (`status`, `headers`, `body`).
     *
     * @param mixed $data Données à sérialiser en JSON.
     * @param int $status Code HTTP.
     * @param array<string, string> $headers En-têtes additionnels.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse structurée.
     *
     * @example
     * return $app->json(['ok' => true, 'user' => ['id' => 1]]);
     *
     * @example
     * return $app->json(['ok' => false, 'error' => 'Interdit'], 403);
     */
    public function json(mixed $data, int $status = 200, array $headers = []): array
    {
        return [
            'status' => $status,
            'headers' => array_merge(['Content-Type' => 'application/json; charset=UTF-8'], $headers),
            'body' => NJson::stringify($data, ['fallback' => 'null']),
        ];
    }

    /**
     * Construit une réponse HTML structurée (`status`, `headers`, `body`).
     *
     * @param string $content Contenu HTML.
     * @param int $status Code HTTP.
     * @param array<string, string> $headers En-têtes additionnels.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse structurée.
     *
     * @example
     * return $app->html('<h1>Bonjour NLib</h1>');
     *
     * @example
     * return $app->html('<h1>Introuvable</h1>', 404);
     */
    public function html(string $content, int $status = 200, array $headers = []): array
    {
        return [
            'status' => $status,
            'headers' => array_merge(['Content-Type' => 'text/html; charset=UTF-8'], $headers),
            'body' => $content,
        ];
    }

    /**
     * Raccourci vers `NLog::write()` / `NLog::info()` / `NLog::warn()` / `NLog::error()`.
     *
     * @param string $level Niveau (`'debug'`, `'info'`, `'warn'`, `'error'`).
     * @param string $message Message du log.
     * @param mixed $details Données complémentaires.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $app->log('info', 'Application démarrée');
     *
     * @example
     * $app->log('error', 'Échec SQL', ['code' => 500]);
     */
    public function log(string $level, string $message, mixed $details = null): array
    {
        return NLog::write($level, $message, $details, static::class);
    }

    /**
     * Retourne un résumé de diagnostic système via `NSys::toJSON()`.
     *
     * @return array<string, mixed> Instantané système.
     *
     * @example
     * $health = $app->sys();
     *
     * @example
     * $mem = $app->sys()['memory'];
     */
    public function sys(): array
    {
        return NSys::toJSON();
    }

    /**
     * Libère les ressources applicatives et déclenche le hook `onDestroy()`.
     *
     * @return void
     *
     * @example
     * $app->destroy();
     *
     * @example
     * NServer::instance()->destroy();
     */
    public function destroy(): void
    {
        if ($this->destroyed) {
            return;
        }
        $this->onDestroy();
        $this->requestManager?->destroy();
        $this->requestManager = null;
        $this->database = null;
        $this->routes = [];
        $this->initialized = false;
        $this->destroyed = true;
        if (self::$instance === $this) {
            self::$instance = null;
        }
    }

    /**
     * Hook exécuté pendant `init()` après le chargement de la configuration de base.
     * Destiné à être surchargé dans les sous-classes applicatives.
     *
     * @return void
     *
     * @example
     * // Surcharger dans une sous-classe : protected function onInit(): void { $this->get('/ping', ...); }
     *
     * @example
     * // Permet d'enregistrer des routes, tables `NRequestManager` ou actions `NWorker`.
     */
    protected function onInit(): void
    {
    }

    /**
     * Hook exécuté une fois l'initialisation terminée.
     * Destiné à être surchargé dans les sous-classes applicatives.
     *
     * @return void
     *
     * @example
     * // Surcharger dans une sous-classe : protected function onReady(): void { $this->log('info', 'Prêt'); }
     *
     * @example
     * // Exécuté immédiatement après onInit().
     */
    protected function onReady(): void
    {
    }

    /**
     * Hook exécuté avant le routage HTTP dans `dispatch()`.
     * Retourner une réponse (`['status' => ..., 'body' => ...]`) court-circuite les routes.
     *
     * @param array<string, mixed> $request Requête entrante (`method`, `path`, `query`, `body`, `params`).
     * @return array<string, mixed>|null Réponse d'interception ou `null` pour poursuivre.
     *
     * @example
     * // Surcharger pour vérifier un jeton d'authentification avant les routes.
     *
     * @example
     * // Retourner null pour laisser le routeur exécuter la route correspondante.
     */
    protected function onRequest(array $request): ?array
    {
        return null;
    }

    /**
     * Hook exécuté lors de `destroy()` pour nettoyer les ressources personnalisées.
     *
     * @return void
     *
     * @example
     * // Surcharger dans une sous-classe pour fermer des ressources spécifiques.
     *
     * @example
     * // Exécuté avant la libération de database et requestManager.
     */
    protected function onDestroy(): void
    {
    }

    /**
     * Décode le corps de requête entrant (JSON ou formulaire `$_POST`).
     *
     * @param mixed $overrideBody Corps explicite fourni en contexte.
     * @return mixed Corps décodé.
     *
     * @example
     * // Décode automatiquement un JSON brut '{"name":"Alice"}' en tableau associatif.
     *
     * @example
     * // Retourne $_POST si le corps brut n'est pas du JSON.
     */
    private function parseRequestBody(mixed $overrideBody): mixed
    {
        if ($overrideBody !== null) {
            if (is_string($overrideBody)) {
                $parsed = NJson::parse($overrideBody, null);
                return $parsed !== null ? $parsed : $overrideBody;
            }
            return $overrideBody;
        }

        $raw = @file_get_contents('php://input');
        if (is_string($raw) && NStr::trim($raw) !== '') {
            $parsed = NJson::parse($raw, null);
            if ($parsed !== null) {
                return $parsed;
            }
            return $raw;
        }

        return $_POST !== [] ? $_POST : [];
    }

    /**
     * Compare un motif de route (avec paramètres `{nom}`) à un chemin HTTP.
     *
     * @param string $pattern Motif enregistré.
     * @param string $path Chemin HTTP courant.
     * @return array<string, string>|null Paramètres extraits ou `null` si non correspondant.
     *
     * @example
     * // matchPattern('/users/{id}', '/users/42') -> ['id' => '42']
     *
     * @example
     * // matchPattern('/users/{id}', '/posts/1') -> null
     */
    private function matchPattern(string $pattern, string $path): ?array
    {
        if ($pattern === $path) {
            return [];
        }

        $regex = preg_replace('/\{([a-zA-Z0-9_]+)\}/', '(?P<$1>[^/]+)', $pattern);
        if (!is_string($regex)) {
            return null;
        }

        if (preg_match('#^' . $regex . '$#', $path, $matches)) {
            $params = [];
            foreach ($matches as $key => $val) {
                if (is_string($key)) {
                    $params[$key] = $val;
                }
            }
            return $params;
        }

        return null;
    }

    /**
     * Normalise la valeur retournée par un handler de route en structure de réponse HTTP.
     *
     * @param mixed $result Valeur retournée par le handler.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse normalisée.
     *
     * @example
     * // Un tableau sans clés ['status', 'body'] est sérialisé en JSON 200.
     *
     * @example
     * // Une chaîne brute est retournée en HTML 200.
     */
    private function normalizeHandlerResult(mixed $result): array
    {
        if (is_array($result) && isset($result['status'], $result['body']) && is_int($result['status'])) {
            return [
                'status' => $result['status'],
                'headers' => is_array($result['headers'] ?? null) ? $result['headers'] : [],
                'body' => (string) $result['body'],
            ];
        }
        if (is_string($result)) {
            return $this->html($result);
        }
        return $this->json($result);
    }

    /**
     * Émet la réponse HTTP vers le client (sauf si `$returnOnly` vaut `true`).
     *
     * @param array{status: int, headers: array<string, string>, body: string} $response Réponse structurée.
     * @param bool $returnOnly Indique s'il faut uniquement retourner le tableau sans émettre.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse structurée.
     *
     * @example
     * // En mode returnOnly: retourne ['status' => 200, 'headers' => [...], 'body' => '...'].
     *
     * @example
     * // En mode HTTP standard: envoie les en-têtes et affiche le corps.
     */
    private function emitOrReturnResponse(array $response, bool $returnOnly): array
    {
        if (!$returnOnly) {
            if (!headers_sent()) {
                http_response_code($response['status']);
                foreach ($response['headers'] as $name => $value) {
                    header("{$name}: {$value}");
                }
            }
            echo $response['body'];
        }

        return $response;
    }
}
