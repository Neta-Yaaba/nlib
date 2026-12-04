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

use NLib\Worker\NWorker;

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

// 1. Etat initial et driver unique
NWorker::destroy();
assertTrue(in_array(NWorker::driver(), ['process', 'fpm', 'shutdown'], true), 'driver valide');
assertTrue(!NWorker::isProcessAvailable(), 'isProcessAvailable false sans workerScript');

// 2. Registre d'actions et request()
assertTrue(NWorker::register('sum', static fn (array $p): int => ($p['a'] ?? 0) + ($p['b'] ?? 0)), 'register sum');
assertTrue(NWorker::has('sum'), 'has sum');

$okRes = NWorker::request('sum', ['a' => 7, 'b' => 5]);
assertTrue($okRes['ok'], 'request sum ok');
assertSameValue(12, $okRes['data'], 'request sum data');

$errRes = NWorker::request('missing');
assertSameValue(false, $errRes['ok'], 'request action inconnue ok=false');

NWorker::register('boom', static function (): void {
    throw new \RuntimeException('Echec tache');
});
$boomRes = NWorker::request('boom');
assertSameValue(false, $boomRes['ok'], 'request exception ok=false');
assertSameValue('Echec tache', $boomRes['error'], 'request exception message');

assertTrue(NWorker::unregister('boom'), 'unregister boom');
assertTrue(!NWorker::has('boom'), 'has boom false');

// 3. File persistante SQLite en memoire : dispatch(), runNext(), work(), getJobs(), clear()
NWorker::configure(['queuePath' => 'sqlite::memory:', 'driver' => 'shutdown']);
assertSameValue('shutdown', NWorker::driver(), 'driver force shutdown');

$d1 = NWorker::dispatch('sum', ['a' => 10, 'b' => 20], ['deferShutdown' => false]);
$d2 = NWorker::dispatch('sum', ['a' => 1, 'b' => 2], ['deferShutdown' => false]);
assertTrue($d1['ok'] && $d2['ok'], 'dispatch ok');
assertSameValue('shutdown', $d1['driver'], 'dispatch driver shutdown');
assertSameValue(2, NWorker::pendingCount(), 'pendingCount 2');

$ran1 = NWorker::runNext();
assertSameValue('done', $ran1['status'] ?? null, 'runNext status done');
assertSameValue(30, $ran1['data'] ?? null, 'runNext result 30');
assertSameValue(1, NWorker::pendingCount(), 'pendingCount 1');

$worked = NWorker::work();
assertSameValue(1, $worked, 'work traite 1 tache restante');
assertSameValue(0, NWorker::pendingCount(), 'pendingCount 0');

$doneJobs = NWorker::getJobs('done');
assertSameValue(2, count($doneJobs), 'getJobs done 2');

NWorker::clear();
assertSameValue(0, count(NWorker::getJobs()), 'clear vide la file');

// 4. File persistante JSONL
$jsonlPath = __DIR__ . '/tmp_nworker_' . uniqid('', true) . '.jsonl';
NWorker::configure(['queuePath' => $jsonlPath, 'driver' => 'shutdown']);

$dj = NWorker::dispatch('sum', ['a' => 4, 'b' => 6], ['deferShutdown' => false]);
assertTrue($dj['ok'], 'dispatch jsonl ok');
assertSameValue(1, NWorker::pendingCount(), 'jsonl pendingCount 1');
assertSameValue(1, NWorker::work(), 'jsonl work 1');
$allJsonl = NWorker::getJobs('done');
assertSameValue(10, $allJsonl[0]['result'] ?? null, 'jsonl result 10');

NWorker::destroy();
@unlink($jsonlPath);

echo "[OK] NWorkerTest\n";
