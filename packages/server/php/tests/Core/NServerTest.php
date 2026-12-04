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
    public bool $initHookCalled = false;
    public bool $readyHookCalled = false;
    public bool $destroyHookCalled = false;

    protected function onInit(): void
    {
        $this->initHookCalled = true;

        $this->get('/hello/{name}', function (array $req): array {
            return ['message' => NLang::get('greet', ['name' => $req['params']['name']])];
        });

        $this->get('/site', function (): string {
            return '<h1>Site Web</h1>';
        });

        $this->post('/api/users', function (array $req): array {
            return $this->requests()->execute([
                'table' => 'users',
                'type' => 'INSERT',
                'data' => $req['body'],
            ]);
        });
    }

    protected function onReady(): void
    {
        $this->readyHookCalled = true;
    }

    protected function onRequest(array $request): ?array
    {
        if ($request['path'] === '/blocked') {
            return $this->json(['ok' => false, 'error' => 'Bloque'], 403);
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

assertTrue(NServer::instance() === $app, 'instance() retourne CustomApp');
assertTrue(!$app->isInitialized(), 'non initialise avant init()');

$app->init();
assertTrue($app->isInitialized(), 'isInitialized true');
assertTrue($app->initHookCalled && $app->readyHookCalled, 'hooks onInit et onReady appeles');
assertSameValue('TestNServer', NConfig::getString(['app', 'name']), 'config chargee');
assertTrue($app->isCli() && !$app->isWeb(), 'isCli / isWeb');

// 1. Route JSON avec parametre {name}
$resHello = $app->dispatch([
    'method' => 'GET',
    'uri' => '/hello/Alice',
    'returnOnly' => true,
]);
assertSameValue(200, $resHello['status'], 'GET /hello/{name} status 200');
assertSameValue('{"message":"Bonjour Alice"}', $resHello['body'], 'GET /hello/{name} body');

// 2. Route HTML pour site web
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

// 4. Route 404
$res404 = $app->dispatch([
    'method' => 'GET',
    'uri' => '/absent',
    'returnOnly' => true,
]);
assertSameValue(404, $res404['status'], 'route absente 404');

// 5. Integration NDatabase + NRequestManager
if ($hasSqlite) {
    $app->db()?->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL)');
    $app->requests()->addTableRequest('users', new NTableRequest(['table' => 'users']));

    $resCreate = $app->dispatch([
        'method' => 'POST',
        'uri' => '/api/users',
        'body' => '{"name":"Bob"}',
        'returnOnly' => true,
    ]);
    assertSameValue(200, $resCreate['status'], 'POST /api/users status 200');
    $decoded = json_decode($resCreate['body'], true);
    assertTrue(($decoded['ok'] ?? false) === true && ($decoded['id'] ?? 0) === 1, 'POST /api/users insere en BDD');
}

// 6. Mode CLI via run()
$cliOut = $app->run(static fn (NServer $a): string => 'cli_ok_' . count($a->sys()));
assertTrue(str_starts_with((string) $cliOut, 'cli_ok_'), 'run() en mode CLI');

// 7. log() et destroy()
$logEntry = $app->log('info', 'Fin test');
assertSameValue('INFO', $logEntry['level'], 'log() info');

$app->destroy();
assertTrue($app->destroyHookCalled, 'onDestroy appele');

echo "[OK] NServerTest\n";
