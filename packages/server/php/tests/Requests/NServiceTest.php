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

// 1. configure, reset, ID fixe et callback idProvider
NService::reset();
NService::configure(['id' => 15]);
assertSameValue(15, NService::getId(), 'getId initial');
assertSameValue(15, NService::resolveId(5), 'resolveId fixe');

NService::setId(42);
assertSameValue(42, NService::resolveId(5), 'resolveId apres setId');

NService::setIdProvider(static fn (int $clientId): int => $clientId + 10);
assertSameValue(15, NService::resolveId(5), 'resolveId avec idProvider');

// 2. extractClientId, formatJsonResponse, formatSseFrame, isSseRequest
assertSameValue(25, NService::extractClientId(['id' => '25'], ''), 'extractClientId query');
assertSameValue(88, NService::extractClientId([], '88'), 'extractClientId body int');
assertSameValue(99, NService::extractClientId([], '{"lastId":99}'), 'extractClientId body json');
assertSameValue('{"lastId":42}', NService::formatJsonResponse(42), 'formatJsonResponse');
assertSameValue("id: 42\ndata: 42\n\n", NService::formatSseFrame(42), 'formatSseFrame');

assertTrue(NService::isSseRequest(['HTTP_ACCEPT' => 'text/event-stream'], []), 'isSseRequest Accept');
assertTrue(NService::isSseRequest([], ['stream' => '1']), 'isSseRequest query');
assertTrue(!NService::isSseRequest([], []), 'isSseRequest false');

// 3. handle() OPTIONS, GET polling, POST send, SSE
$optRes = NService::handle(['method' => 'OPTIONS', 'returnOnly' => true]);
assertSameValue(204, $optRes['status'] ?? null, 'OPTIONS status 204');
assertSameValue('*', $optRes['headers']['Access-Control-Allow-Origin'] ?? null, 'CORS header');

$getRes = NService::handle([
    'method' => 'GET',
    'query' => ['id' => '10'],
    'returnOnly' => true,
]);
assertSameValue(200, $getRes['status'] ?? null, 'GET polling status 200');
assertSameValue('{"lastId":20}', $getRes['body'] ?? null, 'GET polling body');

$received = null;
NService::setOnSend(static function (int $id) use (&$received): int {
    $received = $id;
    return $id * 2;
});
$postRes = NService::handle([
    'method' => 'POST',
    'body' => '30',
    'returnOnly' => true,
]);
assertSameValue(30, $received, 'onSend recoit clientId');
assertSameValue('{"lastId":60}', $postRes['body'] ?? null, 'POST body retourne par onSend');

$sseRes = NService::handle([
    'method' => 'GET',
    'server' => ['HTTP_ACCEPT' => 'text/event-stream'],
    'query' => ['id' => '10'],
    'returnOnly' => true,
]);
assertSameValue('text/event-stream; charset=UTF-8', $sseRes['headers']['Content-Type'] ?? null, 'SSE Content-Type');
assertSameValue("id: 20\ndata: 20\n\n", $sseRes['body'] ?? null, 'SSE frame');

// 4. serviceId, Last-Event-ID, lastId query fallback, POST sans onSend met à jour currentId
NService::reset();
NService::configure(['serviceId' => 'orders', 'id' => 5]);
assertSameValue('orders', NService::getServiceId(), 'getServiceId initial');
assertSameValue('orders', NService::extractServiceId([], []), 'extractServiceId fallback');
assertSameValue('billing', NService::extractServiceId(['serviceId' => 'billing'], []), 'extractServiceId query');
assertSameValue('chat', NService::extractServiceId([], ['HTTP_X_SERVICE_ID' => 'chat']), 'extractServiceId header');

assertSameValue(77, NService::extractClientId(['lastId' => '77'], '', []), 'extractClientId lastId query');
assertSameValue(88, NService::extractClientId([], '', ['HTTP_LAST_EVENT_ID' => '88']), 'extractClientId Last-Event-ID header');

$postDefaultRes = NService::handle([
    'method' => 'POST',
    'query' => ['id' => '12'],
    'body' => '12',
    'returnOnly' => true,
]);
assertSameValue('{"lastId":12}', $postDefaultRes['body'] ?? null, 'POST sans onSend');
assertSameValue(12, NService::getId(), 'POST sans onSend met a jour currentId');

echo "[OK] NServiceTest\n";
