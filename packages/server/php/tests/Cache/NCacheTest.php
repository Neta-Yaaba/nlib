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

use NLib\Cache\NCache;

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

// 1. Moteur memoire par defaut, set/get/has/remember/clearByTag
NCache::clear();
assertSameValue('memory', NCache::driver(), 'driver() memoire par defaut');

assertTrue(NCache::set('user_1', ['id' => 1, 'name' => 'Alice'], ['tags' => ['users', 'admins']]), 'set user_1');
assertTrue(NCache::has('user_1'), 'has user_1');
assertSameValue(['id' => 1, 'name' => 'Alice'], NCache::get('user_1'), 'get user_1');
assertSameValue('default_val', NCache::get('missing_key', ['fallback' => 'default_val']), 'get fallback');

$computeCount = 0;
$v1 = NCache::remember('computed_key', 60, static function () use (&$computeCount): string {
    $computeCount += 1;
    return 'computed_value';
});
$v2 = NCache::remember('computed_key', 60, static function () use (&$computeCount): string {
    $computeCount += 1;
    return 'other_value';
});
assertSameValue('computed_value', $v1, 'remember 1');
assertSameValue('computed_value', $v2, 'remember 2');
assertSameValue(1, $computeCount, 'remember appele 1 seule fois');

$removed = NCache::clearByTag('admins');
assertSameValue(1, $removed, 'clearByTag admins');
assertTrue(!NCache::has('user_1'), 'user_1 invalide par tag');

// 2. getOrSet, keys, delete, remove, stats, prune
assertSameValue(99, NCache::getOrSet('k_or_set', 60, static fn (): int => 99), 'getOrSet');
assertSameValue(99, NCache::get('k_or_set'), 'get apres getOrSet');
assertTrue(in_array('k_or_set', NCache::keys(), true), 'keys contient k_or_set');

assertTrue(NCache::delete('k_or_set'), 'delete k_or_set');
assertTrue(!NCache::has('k_or_set'), 'has false apres delete');

NCache::set('to_remove', 'x');
assertTrue(NCache::remove('to_remove'), 'remove alias');
assertTrue(!NCache::has('to_remove'), 'has false apres remove');

$stats = NCache::stats();
assertTrue(is_int($stats['hits']) && $stats['hits'] >= 1, 'stats hits');
assertTrue(is_int($stats['misses']) && $stats['misses'] >= 1, 'stats misses');
assertTrue(is_int(NCache::prune()), 'prune retourne int');

// 3. cacheFile/getFile et putResponse/matchUrl/deleteUrl
assertTrue(NCache::cacheFile('notes.txt', 'Contenu test', ['mimeType' => 'text/plain']), 'cacheFile');
assertSameValue('Contenu test', NCache::getFile('notes.txt', ['format' => 'text']), 'getFile text');

assertTrue(NCache::cacheFile('cfg.json', '{"ok":true}'), 'cacheFile json');
assertSameValue(['ok' => true], NCache::getFile('cfg.json', ['format' => 'json']), 'getFile json');

assertTrue(NCache::putResponse('https://nlib.dev/api/ping', ['ok' => true]), 'putResponse');
assertSameValue(['ok' => true], NCache::matchUrl('https://nlib.dev/api/ping'), 'matchUrl');
$resp = NCache::matchUrl('https://nlib.dev/api/ping', ['format' => 'response']);
assertSameValue(200, $resp['status'] ?? null, 'matchUrl format response');
assertTrue(NCache::deleteUrl('https://nlib.dev/api/ping'), 'deleteUrl');
assertSameValue(null, NCache::matchUrl('https://nlib.dev/api/ping'), 'matchUrl null apres deleteUrl');

// 4. Eviction LRU en memoire
NCache::clear();
NCache::configure(['maxMemoryEntries' => 2]);
NCache::set('k1', 1);
NCache::set('k2', 2);
NCache::set('k3', 3);
assertTrue(!NCache::has('k1'), 'LRU evince k1');
assertTrue(NCache::has('k2'), 'LRU conserve k2');
assertTrue(NCache::has('k3'), 'LRU conserve k3');
NCache::configure(['maxMemoryEntries' => 500]);

// 5. Moteur fichier ('file')
$cacheDir = __DIR__ . DIRECTORY_SEPARATOR . 'tmp_ncache_' . uniqid('', true);
NCache::configure(['driver' => 'file', 'cacheDir' => $cacheDir]);
assertSameValue('file', NCache::driver(), 'driver() file');

assertTrue(NCache::set('file_key', ['hello' => 'world'], ['tags' => ['disk']]), 'set file');
assertSameValue(['hello' => 'world'], NCache::get('file_key'), 'get file');
assertTrue(in_array('file_key', NCache::keys(), true), 'keys file');
assertSameValue(1, NCache::clearByTag('disk'), 'clearByTag file');
assertTrue(!NCache::has('file_key'), 'has false apres clearByTag file');

NCache::clear();
NCache::configure(['driver' => 'memory', 'cacheDir' => null]);
@rmdir($cacheDir);

echo "[OK] NCacheTest\n";
