<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NUtil.php';

use NLib\Utils\NUtil;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

$uuid = NUtil::uuid();
assertEqual(strlen($uuid), 36, 'uuid length');
assertEqual(NUtil::isUuid($uuid), true, 'isUuid generated');
assertEqual(NUtil::isUuid('12345'), false, 'isUuid invalid');

$uid = NUtil::uid('tx_', 6);
assertEqual(str_starts_with($uid, 'tx_'), true, 'uid prefix');

assertEqual(NUtil::isDefined(0), true, 'isDefined 0');
assertEqual(NUtil::isDefined(null), false, 'isDefined null');
assertEqual(NUtil::isEmpty('   '), true, 'isEmpty spaces');
assertEqual(NUtil::isEmpty([]), true, 'isEmpty empty array');
assertEqual(NUtil::isEmpty(0), false, 'isEmpty 0');

assertEqual(NUtil::isBoolean(false), true, 'isBoolean');
assertEqual(NUtil::toBoolean('oui'), true, 'toBoolean oui');
assertEqual(NUtil::toBoolean('0'), false, 'toBoolean 0');
assertEqual(NUtil::isFunction(static fn (): int => 1), true, 'isFunction');
assertEqual(NUtil::getType([1, 2]), 'array', 'getType array');
assertEqual(NUtil::getType(null), 'null', 'getType null');

NUtil::sleep(1);

$calls = 0;
$throttled = NUtil::throttle(static function (int $x) use (&$calls): int {
    $calls++;
    return $x * 2;
}, 500);
assertEqual($throttled(5), 10, 'throttle first call');
assertEqual($throttled(6), null, 'throttle second call skipped');
assertEqual($calls, 1, 'throttle count');

$attempts = 0;
$res = NUtil::retry(static function (int $attempt) use (&$attempts): string {
    $attempts = $attempt;
    if ($attempt < 2) {
        throw new \RuntimeException('Echec temporaire');
    }
    return 'ok';
}, ['attempts' => 3, 'delayMs' => 1]);
assertEqual($res, 'ok', 'retry succeeds on second attempt');
assertEqual($attempts, 2, 'retry attempt count');

$failed = NUtil::retry(static fn () => throw new \RuntimeException('KO'), ['attempts' => 2, 'delayMs' => 1]);
assertEqual($failed['success'] ?? null, false, 'retry exhausted');
assertEqual($failed['attempts'] ?? 0, 2, 'retry exhausted attempts');

$fallbackRes = NUtil::retry(static fn () => throw new \RuntimeException('KO'), ['attempts' => 2, 'delayMs' => 1, 'fallback' => 'default']);
assertEqual($fallbackRes, 'default', 'retry fallback');

echo "[OK] NUtilTest (toutes les assertions passent)\n";
