<?php

spl_autoload_register(static function (string $class): void {
    $prefix = 'NLib\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/../../src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

use NLib\Requests\NService;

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

// 1. ID fixe et callback idProvider
$service = new NService(['id' => 15]);
assertSameValue(15, $service->getId(), 'getId initial');
assertSameValue(15, $service->resolveId(5), 'resolveId fixe');

$service->setId(42);
assertSameValue(42, $service->resolveId(5), 'resolveId apres setId');

$service->setIdProvider(static fn (int $clientId): int => $clientId + 10);
assertSameValue(15, $service->resolveId(5), 'resolveId avec idProvider');

// 2. extractClientId, formatJsonResponse, formatSseFrame, isSseRequest
assertSameValue(25, $service->extractClientId(['id' => '25'], ''), 'extractClientId query');
assertSameValue(88, $service->extractClientId([], '88'), 'extractClientId body int');
assertSameValue(99, $service->extractClientId([], '{"lastId":99}'), 'extractClientId body json');
assertSameValue('{"lastId":42}', $service->formatJsonResponse(42), 'formatJsonResponse');
assertSameValue("id: 42\ndata: 42\n\n", $service->formatSseFrame(42), 'formatSseFrame');

assertTrue($service->isSseRequest(['HTTP_ACCEPT' => 'text/event-stream'], []), 'isSseRequest Accept');
assertTrue($service->isSseRequest([], ['stream' => '1']), 'isSseRequest query');
assertTrue(!$service->isSseRequest([], []), 'isSseRequest false');

// 3. handle() OPTIONS, GET polling, POST send, SSE
$optRes = $service->handle(['method' => 'OPTIONS', 'returnOnly' => true]);
assertSameValue(204, $optRes['status'] ?? null, 'OPTIONS status 204');
assertSameValue('*', $optRes['headers']['Access-Control-Allow-Origin'] ?? null, 'CORS header');

$getRes = $service->handle([
    'method' => 'GET',
    'query' => ['id' => '10'],
    'returnOnly' => true,
]);
assertSameValue(200, $getRes['status'] ?? null, 'GET polling status 200');
assertSameValue('{"lastId":20}', $getRes['body'] ?? null, 'GET polling body');

$received = null;
$service->setOnSend(static function (int $id) use (&$received): int {
    $received = $id;
    return $id * 2;
});
$postRes = $service->handle([
    'method' => 'POST',
    'body' => '30',
    'returnOnly' => true,
]);
assertSameValue(30, $received, 'onSend recoit clientId');
assertSameValue('{"lastId":60}', $postRes['body'] ?? null, 'POST body retourne par onSend');

$sseRes = $service->handle([
    'method' => 'GET',
    'server' => ['HTTP_ACCEPT' => 'text/event-stream'],
    'query' => ['id' => '10'],
    'returnOnly' => true,
]);
assertSameValue('text/event-stream; charset=UTF-8', $sseRes['headers']['Content-Type'] ?? null, 'SSE Content-Type');
assertSameValue("id: 20\ndata: 20\n\n", $sseRes['body'] ?? null, 'SSE frame');

echo "[OK] NServiceTest\n";
