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

// 1. Chemins, extensions, MIME et conversions
assertSameValue('fs', NFile::driver(), 'driver fs');
assertSameValue('a/b/doc.txt', NFile::normalizePath('a//b/./c/../doc.txt'), 'normalizePath');
assertSameValue('folder/sub/image.png', NFile::joinPath('folder', 'sub', 'image.png'), 'joinPath');
assertSameValue('image.png', NFile::getFileName('folder/sub/image.png'), 'getFileName');
assertSameValue('image', NFile::getBaseName('folder/sub/image.png'), 'getBaseName');
assertSameValue('png', NFile::getExtension('folder/sub/image.png'), 'getExtension');
assertSameValue('.pdf', NFile::getExtension('rapport.pdf', true), 'getExtension avec point');
assertSameValue('docs/2026', NFile::getDirName('docs/2026/rapport.pdf'), 'getDirName');
assertSameValue('application/pdf', NFile::getMimeType('report.pdf'), 'getMimeType');

$parts = NFile::splitPath('docs/2026/rapport.pdf');
assertSameValue('docs/2026/rapport.pdf', $parts['path'], 'splitPath path');
assertSameValue('docs/2026', $parts['directory'], 'splitPath directory');
assertSameValue('rapport.pdf', $parts['name'], 'splitPath name');
assertSameValue('rapport', $parts['baseName'], 'splitPath baseName');
assertSameValue('pdf', $parts['extension'], 'splitPath extension');

$b64 = NFile::toBase64('NLib');
assertSameValue('NLib', NFile::fromBase64($b64), 'toBase64/fromBase64');
$dataUrl = NFile::toDataUrl('Hello', 'text/plain');
assertTrue(str_starts_with($dataUrl, 'data:text/plain;base64,'), 'toDataUrl');
assertSameValue('Hello', NFile::fromBase64($dataUrl), 'fromBase64 DataUrl');

// 2. stat() et exists() sur cas invalides
$invalidStat = NFile::stat('');
assertSameValue(false, $invalidStat['ok'], 'stat vide ok=false');
assertSameValue('ERR_FILE_INVALID_PATH', $invalidStat['code'], 'stat vide code');
assertTrue(!NFile::exists(''), 'exists vide false');

// 3. Ecriture, lecture, append, copy, move, rename, checksum, delete
$tmpDir = __DIR__ . '/tmp_nfile_' . uniqid('', true);
assertTrue(NFile::ensureDir($tmpDir), 'ensureDir');
assertTrue(NFile::isDir($tmpDir), 'isDir');

$jsonPath = $tmpDir . '/cfg.json';
$writeJsonRes = NFile::writeJson($jsonPath, ['theme' => 'dark']);
assertTrue($writeJsonRes['ok'], 'writeJson ok');
assertTrue(NFile::isFile($jsonPath), 'isFile');
assertSameValue(['theme' => 'dark'], NFile::readJson($jsonPath), 'readJson');

$logPath = $tmpDir . '/log.txt';
assertTrue(NFile::append($logPath, 'ligne1')['ok'], 'append 1');
assertTrue(NFile::append($logPath, 'ligne2', ['separator' => "\n"])['ok'], 'append 2');
assertSameValue("ligne1\nligne2", NFile::readText($logPath), 'readText apres append');

$stat = NFile::info($logPath);
assertTrue($stat['ok'], 'info/stat ok');
assertSameValue(strlen("ligne1\nligne2"), $stat['size'], 'stat size');
assertSameValue('text/plain', $stat['mimeType'], 'stat mimeType');

$b64File = $tmpDir . '/b64.txt';
assertTrue(NFile::writeBase64($b64File, 'data:text/plain;base64,SGVsbG8=')['ok'], 'writeBase64');
assertSameValue('Hello', NFile::readBytes($b64File), 'readBytes');
assertSameValue('SGVsbG8=', NFile::readBase64($b64File), 'readBase64');
assertSameValue('data:text/plain;base64,SGVsbG8=', NFile::readDataUrl($b64File), 'readDataUrl');

$sum = NFile::checksum($logPath, 'sha256');
assertTrue($sum['ok'], 'checksum ok');
assertSameValue(hash('sha256', "ligne1\nligne2"), $sum['hash'], 'checksum sha256 exact');

$copyPath = $tmpDir . '/log_copy.txt';
assertTrue(NFile::copy($logPath, $copyPath)['ok'], 'copy ok');
assertTrue(NFile::rename($copyPath, 'log_ren.txt')['ok'], 'rename ok');
$renPath = $tmpDir . '/log_ren.txt';
assertTrue(NFile::exists($renPath), 'fichier renomme existe');

$movedPath = $tmpDir . '/sub/log_moved.txt';
assertTrue(NFile::move($renPath, $movedPath)['ok'], 'move ok');
assertTrue(NFile::exists($movedPath) && !NFile::exists($renPath), 'move deplace bien le fichier');

assertTrue(NFile::delete($jsonPath)['ok'], 'delete json');
assertTrue(NFile::remove($logPath)['ok'], 'remove log');
assertTrue(NFile::delete($b64File)['ok'], 'delete b64');
assertTrue(NFile::delete($movedPath)['ok'], 'delete moved');

@rmdir($tmpDir . '/sub');
@rmdir($tmpDir);

echo "[OK] NFileTest\n";
