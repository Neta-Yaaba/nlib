<?php

namespace NLib\Core;

use NLib\Cache\NCache;
use NLib\Config\NConfig;
use NLib\Database\NDatabase;
use NLib\Environment\NEnv;
use NLib\Filesystem\NFile;
use NLib\Language\NLang;
use NLib\Log\NLog;
use NLib\Requests\NRequest;
use NLib\System\NSys;
use NLib\Utils\NJson;
use NLib\Utils\NStr;
use NLib\Worker\NWorker;

/**
 * Point d'entrée général et extensible de NLib PHP pour sites web, applications API et scripts CLI.
 *
 * Orchestre le cycle de vie (`init`, `run`, `destroy`, `onDestroy`),
 * centralise l'accès aux modules NLib (`env`, `config`, `log`, `cache`, `lang`, `db`,
 * `requests`, `worker`, `sys`) et fournit un routeur HTTP léger pour sites et APIs.
 *
 * @example
 * class MyApp extends NServer {
 *     protected function init(): static {
 *         parent::init();
 *         $this->get('/hello/{name}', fn (array $req): array => ['hello' => $req['params']['name']]);
 *         return $this;
 *     }
 * }
 * $app = new MyApp(['env' => __DIR__ . '/.env']);
 * $app->run();
 *
 * @example
 * $app = new NServer(['log' => ['console' => true, 'captureGlobal' => true]]);
 * $app->log('info', 'Script démarré');
 */
class NServer
{
    /**
     * Instance de base de données associée à l'application.
     *
     * @var NDatabase|null
     */
    protected ?NDatabase $database = null;

    /**
     * Gestionnaire de requêtes de tables associé à l'application.
     *
     * @var NRequest|null
     */
    protected ?NRequest $requestManager = null;

    /**
     * Initialise le point d'entrée applicatif `NServer` et appelle `init()`.
     *
     * @param array<string, mixed> $options Options (`env`, `config`, `log`, `cache`, `lang`, `database`, `worker`).
     *
     * @example
     * $app = new NServer(['config' => ['app' => ['name' => 'MonSite']]]);
     *
     * @example
     * $app = new NServer(['env' => __DIR__ . '/.env']);
     */
    public function __construct(array $options = [])
    {
        $this->init($options);
    }

    /**
     * Initialise les modules configurés (`NEnv`, `NConfig`, `NLog`, `NCache`, `NLang`, `NWorker`, `NDatabase`).
     * Peut être redéfinie dans une sous-classe en appelant `parent::init($options)`.
     *
     * @param array<string, mixed> $options Options passées au constructeur.
     * @return static Instance courante pour chaînage.
     *
     * @example
     * // Dans une sous-classe :
     * // protected function init(array $options = []): static { parent::init($options); $this->get('/', ...); return $this; }
     *
     * @example
     * // Appelée automatiquement à la construction de NServer.
     */
    protected function init(array $options = []): static
    {
        $envPath = NJson::getString($options, 'env', '');
        if ($envPath !== '') {
            NEnv::load($envPath);
        }

        if (NJson::has($options, 'config')) {
            $cfg = NJson::get($options, 'config');
            if (is_array($cfg) || is_string($cfg)) {
                NConfig::configure($cfg);
            }
        }

        $logOpts = NJson::getArray($options, 'log', []);
        if ($logOpts !== []) {
            if (NJson::has($logOpts, 'console')) {
                NLog::setConsoleEnabled(NJson::getBoolean($logOpts, 'console'));
            }
            if (NJson::has($logOpts, 'file')) {
                $file = NJson::get($logOpts, 'file');
                NLog::setFilePath(is_string($file) ? $file : null);
            }
            if (NJson::has($logOpts, 'dir')) {
                $dir = NJson::get($logOpts, 'dir');
                NLog::setDirectory(is_string($dir) ? $dir : null, NJson::getArray($logOpts, 'rotation', []));
            }
            if (NJson::has($logOpts, 'trace')) {
                NLog::setTraceEnabled(NJson::getBoolean($logOpts, 'trace'));
            }
            if (NJson::getBoolean($logOpts, 'captureGlobal')) {
                NLog::captureGlobal(true, NJson::getArray($logOpts, 'captureOptions', []));
            }
        }

        $cacheOpts = NJson::getArray($options, 'cache', []);
        if ($cacheOpts !== []) {
            NCache::configure($cacheOpts);
        }

        $langOpts = NJson::getArray($options, 'lang', []);
        if ($langOpts !== []) {
            NLang::init($langOpts);
        }

        $workerOpts = NJson::getArray($options, 'worker', []);
        if ($workerOpts !== []) {
            NWorker::configure($workerOpts);
        }

        if (NJson::has($options, 'database')) {
            $dbOpt = NJson::get($options, 'database');
            if ($dbOpt instanceof NDatabase) {
                $this->database = $dbOpt;
            } elseif (is_array($dbOpt)) {
                $this->database = new NDatabase(
                    NJson::get($dbOpt, 'host'),
                    NJson::get($dbOpt, 'dbname'),
                    NJson::get($dbOpt, 'username'),
                    NJson::get($dbOpt, 'password'),
                    NJson::getArray($dbOpt, 'options', $dbOpt)
                );
            }
        }

        return $this;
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
     * Retourne l'instance `NRequest` associée (créée paresseusement avec `$this->database`).
     *
     * @return NRequest Gestionnaire de requêtes de tables.
     *
     * @example
     * $res = $app->requests()->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
     *
     * @example
     * $app->requests()->addTableRequest('users', new \NLib\Requests\NTableRequest());
     */
    public function requests(): NRequest
    {
        if ($this->requestManager === null) {
            $this->requestManager = new NRequest(['db' => $this->database]);
        }
        return $this->requestManager;
    }

    /**
     * Traite la requête HTTP courante ou simulée (`onRequest` puis rendu de page par défaut).
     *
     * @param array<string, mixed> $context Contexte optionnel (`method`, `uri`, `query`, `body`, `returnOnly`).
     * @return array<string, mixed> Réponse normalisée (`status`, `headers`, `body`).
     *
     * @example
     * $response = $app->dispatch(['method' => 'GET', 'uri' => '/', 'returnOnly' => true]);
     *
     * @example
     * $app->dispatch();
     */
    public function dispatch(array $context = []): array
    {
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
        ];

        $hookResult = $this->onRequest($request);
        if ($hookResult !== null) {
            return $this->emitOrReturnResponse(
                $this->normalizeHandlerResult($hookResult),
                ($context['returnOnly'] ?? false) === true
            );
        }

        return $this->emitOrReturnResponse($this->page(), ($context['returnOnly'] ?? false) === true);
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
     * Construit une réponse HTML complète à partir de `renderPage()`.
     *
     * @param array<string, mixed> $options Options de la page (`title`, `lang`, `styles`, `meta`, `head`, `body`, `bodyClass`, `bodyAttrs`, `scripts`, `inlineScript`).
     * @param int $status Code HTTP.
     * @param array<string, string> $headers En-têtes additionnels.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse structurée.
     *
     * @example
     * $app->get('/', fn (): array => $this->page(['title' => 'Accueil', 'body' => '<h1>Bienvenue</h1>']));
     *
     * @example
     * return $app->page(['title' => 'Admin', 'styles' => ['/assets/app.css'], 'scripts' => [['src' => '/assets/app.js', 'type' => 'module']]]);
     */
    public function page(array $options = [], int $status = 200, array $headers = []): array
    {
        return $this->html($this->renderPage($options), $status, $headers);
    }

    /**
     * Génère la structure HTML5 complète (`<!DOCTYPE html>`) d'une page, extensible via `getPageHead()` et `getPageBody()`.
     *
     * @param array<string, mixed> $options Options de construction (`title`, `lang`, `styles`, `meta`, `head`, `body`, `bodyClass`, `bodyAttrs`, `scripts`, `inlineScript`).
     * @return string Document HTML complet.
     *
     * @example
     * $html = $app->renderPage(['title' => 'Ma Page', 'body' => '<div id="app"></div>']);
     *
     * @example
     * $html = $app->renderPage(['lang' => 'en', 'styles' => ['/app.css'], 'scripts' => ['/app.js']]);
     */
    public function renderPage(array $options = []): string
    {
        $lang = NStr::escapeHtml($this->getPageLang($options));
        $head = $this->getPageHead($options);
        $body = $this->getPageBody($options);

        $bodyAttrs = '';
        if (isset($options['bodyClass']) && is_string($options['bodyClass']) && NStr::trim($options['bodyClass']) !== '') {
            $bodyAttrs .= ' class="' . NStr::escapeHtml(NStr::trim($options['bodyClass'])) . '"';
        }
        if (isset($options['bodyAttrs']) && is_array($options['bodyAttrs'])) {
            foreach ($options['bodyAttrs'] as $attr => $val) {
                $attrName = NStr::trim((string) $attr);
                if ($attrName !== '') {
                    $bodyAttrs .= ' ' . NStr::escapeHtml($attrName) . '="' . NStr::escapeHtml((string) $val) . '"';
                }
            }
        }

        return "<!DOCTYPE html>\n<html lang=\"{$lang}\">\n<head>\n{$head}\n</head>\n<body{$bodyAttrs}>\n{$body}\n</body>\n</html>";
    }

    /**
     * Retourne l'attribut `lang` de la balise `<html>`.
     *
     * @param array<string, mixed> $options Options de la page.
     * @return string Code de langue.
     *
     * @example
     * $lang = $this->getPageLang(['lang' => 'en']);
     *
     * @example
     * // Redéfinir dans une sous-classe pour fixer la langue par défaut de l'application.
     */
    protected function getPageLang(array $options = []): string
    {
        $lang = isset($options['lang']) ? NStr::trim((string) $options['lang']) : '';
        return $lang !== '' ? $lang : NLang::getLanguage();
    }

    /**
     * Retourne le titre utilisé dans la balise `<title>`.
     *
     * @param array<string, mixed> $options Options de la page.
     * @return string Titre de la page.
     *
     * @example
     * $title = $this->getPageTitle(['title' => 'Tableau de bord']);
     *
     * @example
     * // Redéfinir dans une sous-classe pour définir un titre par défaut.
     */
    protected function getPageTitle(array $options = []): string
    {
        $title = NStr::trim(NJson::getString($options, 'title', ''));
        return $title !== '' ? $title : 'NLib';
    }

    /**
     * Construit le contenu de `<head>` (charset, viewport, title, meta, styles et fragments personnalisés).
     *
     * @param array<string, mixed> $options Options de la page.
     * @return string Contenu HTML de `<head>`.
     *
     * @example
     * $head = $this->getPageHead(['title' => 'Accueil', 'styles' => ['/css/app.css']]);
     *
     * @example
     * // Redéfinir dans une sous-classe pour injecter des balises <head> globales.
     */
    protected function getPageHead(array $options = []): string
    {
        $lines = [
            '<meta charset="UTF-8">',
            '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
            '<title>' . NStr::escapeHtml($this->getPageTitle($options)) . '</title>',
        ];

        foreach (NJson::getArray($options, 'meta', []) as $name => $content) {
            $lines[] = '<meta name="' . NStr::escapeHtml((string) $name) . '" content="' . NStr::escapeHtml((string) $content) . '">';
        }

        foreach (NJson::getArray($options, 'styles', []) as $href) {
            $cleanHref = NStr::trim((string) $href);
            if ($cleanHref !== '') {
                $lines[] = '<link rel="stylesheet" href="' . NStr::escapeHtml($cleanHref) . '">';
            }
        }

        $extraHead = NJson::getString($options, 'head', '');
        if (NStr::trim($extraHead) !== '') {
            $lines[] = $extraHead;
        }

        return implode("\n", $lines);
    }

    /**
     * Construit le contenu de `<body>` (HTML principal, scripts externes et script inline).
     *
     * @param array<string, mixed> $options Options de la page.
     * @return string Contenu HTML de `<body>`.
     *
     * @example
     * $body = $this->getPageBody(['body' => '<main>Contenu</main>', 'scripts' => ['/app.js']]);
     *
     * @example
     * // Redéfinir dans une sous-classe pour encadrer le contenu avec un layout commun.
     */
    protected function getPageBody(array $options = []): string
    {
        $parts = [];
        $body = NJson::getString($options, 'body', '');
        if ($body !== '') {
            $parts[] = $body;
        }

        foreach (NJson::getArray($options, 'scripts', []) as $script) {
            if (is_string($script) && NStr::trim($script) !== '') {
                $parts[] = '<script src="' . NStr::escapeHtml(NStr::trim($script)) . '"></script>';
            } elseif (is_array($script)) {
                $src = NStr::trim(NJson::getString($script, 'src', ''));
                if ($src !== '') {
                    $attrs = 'src="' . NStr::escapeHtml($src) . '"';
                    $type = NStr::trim(NJson::getString($script, 'type', ''));
                    if ($type !== '') {
                        $attrs .= ' type="' . NStr::escapeHtml($type) . '"';
                    }
                    if (NJson::getBoolean($script, 'defer')) {
                        $attrs .= ' defer';
                    }
                    if (NJson::getBoolean($script, 'async')) {
                        $attrs .= ' async';
                    }
                    $parts[] = "<script {$attrs}></script>";
                }
            }
        }

        $inlineScript = NJson::getString($options, 'inlineScript', '');
        if (NStr::trim($inlineScript) !== '') {
            $rawType = NStr::trim(NJson::getString($options, 'inlineScriptType', ''));
            $scriptType = $rawType !== '' ? ' type="' . NStr::escapeHtml($rawType) . '"' : '';
            $parts[] = "<script{$scriptType}>\n" . $inlineScript . "\n</script>";
        }

        return implode("\n", $parts);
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
     * Reçoit un fichier téléversé via HTTP (`FormData` ou `binary`, monobloc ou par chunks `NNetwork`).
     *
     * @param string $destinationDir Répertoire de destination final.
     * @param array<string, mixed> $options Options transmises à `NFile::receiveUpload()`.
     * @return array<string, mixed> Résultat normalisé de l'upload.
     *
     * @example
     * $app->post('/api/upload', fn (): array => $this->upload(__DIR__ . '/uploads'));
     *
     * @example
     * $res = $app->upload(__DIR__ . '/uploads', ['allowedExtensions' => ['png', 'jpg']]);
     */
    public function upload(string $destinationDir, array $options = []): array
    {
        return NFile::receiveUpload($destinationDir, $options);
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
        $this->onDestroy();
        $this->requestManager?->destroy();
        $this->requestManager = null;
        $this->database = null;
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
     * Normalise la valeur retournée par `onRequest()` en structure de réponse HTTP.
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
