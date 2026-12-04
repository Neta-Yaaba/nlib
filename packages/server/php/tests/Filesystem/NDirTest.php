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

use NLib\Filesystem\NDir;
use NLib\Filesystem\NFile;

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

// 1. Normalisation et decomposition de chemins
assertSameValue('fs', NDir::driver(), 'driver fs');
assertSameValue('a/b/c', NDir::normalizePath('a/b/c/'), 'normalizePath');
assertSameValue('projets/2026/rapports', NDir::joinPath('projets', '2026', 'rapports'), 'joinPath');
assertSameValue('rapports', NDir::getName('projets/2026/rapports'), 'getName');
assertSameValue('projets/2026', NDir::getParent('projets/2026/rapports'), 'getParent');

// 2. Protection contre la suppression de la racine
$rootDel = NDir::delete('');
assertSameValue(false, $rootDel['ok'], 'delete vide refuse');
assertSameValue('ERR_DIR_ROOT_DELETE', $rootDel['code'], 'code ERR_DIR_ROOT_DELETE');
$slashDel = NDir::delete('/');
assertSameValue('ERR_DIR_ROOT_DELETE', $slashDel['code'], 'delete / refuse');

// 3. CRUD, list, tree, find, size, copy, rename, move, clear, delete
$baseDir = __DIR__ . '/tmp_ndir_' . uniqid('', true);
$subDir = $baseDir . '/sub';

assertTrue(NDir::create($subDir)['ok'], 'create');
assertTrue(NDir::exists($subDir), 'exists');
assertTrue(NDir::mkdir($baseDir . '/extra')['ok'], 'mkdir');
assertTrue(NDir::ensure($baseDir . '/extra')['ok'], 'ensure');

NFile::writeText($subDir . '/a.txt', '12345');
NFile::writeText($baseDir . '/b.log', 'abc');

assertSameValue(8, NDir::size($baseDir), 'size total 8 octets');

$stat = NDir::stat($baseDir);
assertTrue($stat['ok'], 'stat ok');
assertSameValue(2, $stat['fileCount'], 'stat fileCount');
assertSameValue(2, $stat['directoryCount'], 'stat directoryCount');
assertSameValue(8, $stat['size'], 'stat size');

$files = NDir::listFiles($baseDir, ['recursive' => true]);
assertSameValue(2, count($files), 'listFiles recursive');

$dirs = NDir::listDirectories($baseDir);
assertSameValue(2, count($dirs), 'listDirectories');

$found = NDir::find($baseDir, ['query' => 'a', 'extension' => 'txt']);
assertSameValue(1, count($found), 'find a.txt');
assertSameValue('a.txt', $found[0]['name'], 'find nom exact');

$tree = NDir::tree($baseDir);
assertTrue(isset($tree['children']) && count($tree['children']) === 3, 'tree enfants');

$copyDir = __DIR__ . '/tmp_ndir_copy_' . uniqid('', true);
assertTrue(NDir::copy($baseDir, $copyDir)['ok'], 'copy ok');
assertTrue(NFile::exists($copyDir . '/sub/a.txt'), 'copy contenu present');

$renName = 'tmp_ndir_ren_' . uniqid('', true);
assertTrue(NDir::rename($copyDir, $renName)['ok'], 'rename ok');
$renDir = __DIR__ . '/' . $renName;
assertTrue(NDir::exists($renDir . '/sub') && NFile::exists($renDir . '/sub/a.txt'), 'rename conserve contenu');

$movedDir = __DIR__ . '/tmp_ndir_moved_' . uniqid('', true);
assertTrue(NDir::move($renDir, $movedDir)['ok'], 'move ok');
assertTrue(NDir::exists($movedDir) && !NDir::exists($renDir), 'move deplace dossier');

assertTrue(NDir::clear($movedDir)['ok'], 'clear ok');
assertTrue(NDir::exists($movedDir) && count(NDir::list($movedDir)) === 0, 'clear vide sans supprimer dossier');

assertTrue(NDir::delete($baseDir)['ok'], 'delete baseDir');
assertTrue(NDir::rmdir($movedDir)['ok'], 'rmdir movedDir');
assertTrue(!NDir::exists($baseDir) && !NDir::exists($movedDir), 'dossiers supprimes');

echo "[OK] NDirTest\n";
