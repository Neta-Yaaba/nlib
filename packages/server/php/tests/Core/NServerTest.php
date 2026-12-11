<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Config\NConfig;
use NLib\Core\NServer;
use NLib\Language\NLang;
use NLib\Log\NLog;
use NLib\Requests\NTableRequest;

function assertTrue(bool $condition, string $label): void
{
    if (!$condition) {
        fwrite(STDERR, "[FAIL] {$label}\n");
        exit(1);
    }
}

function assertSameValue(mixed $expected, mixed $actual, string $label): void
{
    if ($expected !== $actual) {
        fwrite(
            STDERR,
            "[FAIL] {$label} - Expected: " . var_export($expected, true) . ' | Actual: ' . var_export($actual, true) . "\n"
        );
        exit(1);
    }
}

class CustomApp extends NServer
{
    public bool $initCalled = false;
    public bool $destroyHookCalled = false;

    protected function init(array $options = []): static
    {
        parent::init($options);
        $this->initCalled = true;
        return $this;
    }

    protected function onRequest(array $request): ?array
    {
        if ($request['path'] === '/blocked') {
            return $this->json(['ok' => false, 'error' => 'Bloque par middleware'], 403);
        }
        if ($request['path'] === '/hello') {
            $name = $request['query']['name'] ?? 'Monde';
            return $this->json(['message' => NLang::get('greet', ['name' => $name])]);
        }
        if ($request['path'] === '/site') {
            return $this->html('<h1>Site Web</h1>');
        }
        return null;
    }

    protected function onDestroy(): void
    {
        $this->destroyHookCalled = true;
    }
}

NConfig::clear();
NLog::clear();
NLang::destroy();

$hasSqlite = in_array('sqlite', PDO::getAvailableDrivers(), true);

$app = new CustomApp([
    'config' => ['app' => ['name' => 'TestNServer']],
    'lang' => [
        'language' => 'fr',
        'languages' => ['fr' => ['greet' => 'Bonjour {name}']],
    ],
    'database' => $hasSqlite ? ['dsn' => 'sqlite::memory:'] : null,
]);

assertTrue($app->initCalled, 'init() appele automatiquement');
assertSameValue('TestNServer', NConfig::getString(['app', 'name']), 'config chargee');
assertTrue($app->isCli() && !$app->isWeb(), 'isCli / isWeb');

// 1. Reponse JSON via onRequest()
$resHello = $app->dispatch([
    'method' => 'GET',
    'uri' => '/hello',
    'query' => ['name' => 'Alice'],
    'returnOnly' => true,
]);
assertSameValue(200, $resHello['status'], 'GET /hello status 200');
assertSameValue('{"message":"Bonjour Alice"}', $resHello['body'], 'GET /hello body');

// 2. Reponse HTML via onRequest()
$resSite = $app->dispatch([
    'method' => 'GET',
    'uri' => '/site',
    'returnOnly' => true,
]);
assertSameValue(200, $resSite['status'], 'GET /site status 200');
assertSameValue('<h1>Site Web</h1>', $resSite['body'], 'GET /site html');
assertSameValue('text/html; charset=UTF-8', $resSite['headers']['Content-Type'], 'GET /site Content-Type');

// 3. Middleware onRequest()
$resBlocked = $app->dispatch([
    'method' => 'GET',
    'uri' => '/blocked',
    'returnOnly' => true,
]);
assertSameValue(403, $resBlocked['status'], 'onRequest interception 403');

// 4. Par defaut dispatch() sert la page HTML generique
$resDefault = $app->dispatch([
    'method' => 'GET',
    'uri' => '/',
    'returnOnly' => true,
]);
assertSameValue(200, $resDefault['status'], 'GET / sert la page HTML par defaut');
assertTrue(str_contains($resDefault['body'], '<!DOCTYPE html>'), 'GET / contient doctype');

// 5. Integration NDatabase + NRequestManager
if ($hasSqlite) {
    $app->db()?->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)');
    $app->requests()->addTableRequest('users', new NTableRequest(['table' => 'users']));

    $resCreate = $app->requests()->execute([
        'table' => 'users',
        'type' => 'INSERT',
        'data' => ['name' => 'Bob'],
    ]);
    assertTrue(($resCreate['ok'] ?? false) === true && ($resCreate['id'] ?? 0) === 1, 'NRequestManager insere en BDD');
}

// 6. Mode CLI via run()
$cliOut = $app->run(static fn (NServer $a): string => 'cli_ok_' . count($a->sys()));
assertTrue(str_starts_with((string) $cliOut, 'cli_ok_'), 'run() en mode CLI');

// 7. Construction generique de page HTML via renderPage() / page()
$pageRes = $app->page([
    'title' => 'Accueil <Test>',
    'lang' => 'fr',
    'styles' => ['/css/nlib.css'],
    'bodyClass' => 'app-shell',
    'body' => '<main>Contenu</main>',
    'scripts' => [['src' => '/js/app.js', 'type' => 'module', 'defer' => true]],
    'inlineScript' => 'console.log("ok");',
]);
assertSameValue(200, $pageRes['status'], 'page() status 200');
assertSameValue('text/html; charset=UTF-8', $pageRes['headers']['Content-Type'], 'page() Content-Type');
assertTrue(str_contains($pageRes['body'], '<!DOCTYPE html>') && str_contains($pageRes['body'], '<html lang="fr">'), 'page() doctype et lang');
assertTrue(str_contains($pageRes['body'], '<title>Accueil &lt;Test&gt;</title>'), 'page() echappement title');
assertTrue(str_contains($pageRes['body'], '<link rel="stylesheet" href="/css/nlib.css">'), 'page() stylesheet');
assertTrue(str_contains($pageRes['body'], '<body class="app-shell">'), 'page() bodyClass');
assertTrue(str_contains($pageRes['body'], '<script src="/js/app.js" type="module" defer></script>'), 'page() script module defer');

// 8. log() et destroy()
$logEntry = $app->log('info', 'Fin test');
assertSameValue('INFO', $logEntry['level'], 'log() info');

$app->destroy();
assertTrue($app->destroyHookCalled, 'onDestroy appele');

echo "[OK] NServerTest\n";
