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

use NLib\System\NSys;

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

assertTrue(is_string(NSys::arch()) && NSys::arch() !== '', 'arch');
assertTrue(is_string(NSys::hostname()) && NSys::hostname() !== '', 'hostname');
assertTrue(is_int(NSys::pid()) && NSys::pid() > 0, 'pid');
assertTrue(NSys::cpuCores() >= 1, 'cpuCores');

$mem = NSys::memory();
assertTrue(is_int($mem['used']) && $mem['used'] > 0, 'memory used');
assertTrue(is_string($mem['formattedPeak']) && $mem['formattedPeak'] !== '', 'memory formattedPeak');

$disk = NSys::diskUsage(__DIR__);
assertTrue($disk['total'] > 0, 'disk total > 0');
assertTrue($disk['free'] >= 0, 'disk free >= 0');

assertTrue(NSys::hrtime() > 0, 'hrtime > 0');
assertTrue(NSys::uptime(false) >= 0, 'uptime ms >= 0');
assertTrue(NSys::uptime(true) >= 0, 'uptime s >= 0');

$bench = NSys::measure('sum', static fn (): int => array_sum([1, 2, 3, 4]));
assertSameValue('sum', $bench['label'], 'measure label');
assertSameValue(10, $bench['result'], 'measure result');
assertTrue($bench['durationMs'] >= 0, 'measure durationMs');

assertTrue(is_string(NSys::tempDir()) && NSys::tempDir() !== '', 'tempDir');
assertTrue(NSys::hasExtension('json'), 'hasExtension json');
assertTrue(in_array('json', array_map('strtolower', NSys::extensions()), true), 'extensions contient json');
assertTrue(is_bool(NSys::isExecAvailable()), 'isExecAvailable bool');

$snap = NSys::getSnapshot();
assertSameValue(PHP_VERSION, $snap['phpVersion'], 'snapshot phpVersion');
assertSameValue(array_keys($snap), array_keys(NSys::toJSON()), 'getSnapshot et toJSON memes cles');

echo "[OK] NSysTest\n";
