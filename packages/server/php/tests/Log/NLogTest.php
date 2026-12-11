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

use NLib\Log\NLog;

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

// 1. Etat initial et configuration
NLog::destroy();
assertTrue(!NLog::isConsoleEnabled(), 'console desactivee par defaut');
assertTrue(NLog::isTraceEnabled(), 'trace activee par defaut');
assertSameValue(null, NLog::getFilePath(), 'filePath null par defaut');
assertTrue(!NLog::isGlobalCaptureEnabled(), 'captureGlobal inactive par defaut');

NLog::setTraceEnabled(false);
assertTrue(!NLog::isTraceEnabled(), 'setTraceEnabled(false)');
NLog::setTraceEnabled(true);
assertTrue(NLog::isTraceEnabled(), 'setTraceEnabled(true)');

// 2. Ecriture des niveaux et captureException
$d = NLog::debug('Debug msg', ['k' => 1], 'DbgCtx');
$i = NLog::info('Info msg', ['k' => 2], 'Auth');
$w = NLog::warn('Warn msg', null, 'Cache');
$w2 = NLog::warning('Warning alias msg', null, 'Cache');
$e = NLog::error('Error msg', new \RuntimeException('Echec IO', 503), 'Storage');

assertSameValue('DEBUG', $d['level'], 'level DEBUG');
assertSameValue('INFO', $i['level'], 'level INFO');
assertSameValue('WARN', $w['level'], 'level WARN');
assertSameValue('WARN', $w2['level'], 'warning() alias WARN');
assertSameValue('ERROR', $e['level'], 'level ERROR');
assertSameValue(503, $e['code'], 'error Throwable code');
assertTrue(is_string($e['caller']) && $e['caller'] !== '', 'caller capture');

$cap = NLog::captureException(new \InvalidArgumentException('Payload invalide', 400), ['source' => 'api']);
assertSameValue(false, $cap['success'], 'captureException success false');
assertSameValue('Payload invalide', $cap['message'], 'captureException message');
assertSameValue(400, $cap['code'], 'captureException code');

// 3. Filtrage getLogs()
assertSameValue(6, count(NLog::getLogs()), 'total 6 logs');
assertSameValue(2, count(NLog::getLogs(['level' => 'warn'])), 'filtre level warn');
assertSameValue(2, count(NLog::getLogs(['context' => 'cache'])), 'filtre context');
assertSameValue(1, count(NLog::getLogs(['search' => 'payload'])), 'filtre search');
assertSameValue(2, count(NLog::getLogs(['limit' => 2])), 'filtre limit');

// 4. Export json / text / raw (sans limite de logs)
$raw = NLog::export('raw');
assertTrue(is_array($raw) && count($raw) === 6, 'export raw');
$text = NLog::export('text');
assertTrue(is_string($text) && str_contains($text, '[ERROR]'), 'export text');
$json = NLog::export('json');
assertTrue(is_string($json) && is_array(json_decode($json, true)), 'export json valide');

// 6. Persistance fichier via setFilePath()
$logFile = __DIR__ . DIRECTORY_SEPARATOR . 'nlib_nlog_test_' . uniqid('', true) . '.log';
NLog::setFilePath($logFile);
NLog::info('Ligne persistee', ['ok' => true], 'FileTest');
assertTrue(is_file($logFile), 'fichier log cree');
$content = (string) file_get_contents($logFile);
assertTrue(str_contains($content, 'Ligne persistee'), 'contenu ecrit dans fichier log');
NLog::setFilePath(null);
@unlink($logFile);

// 6b. Rotation automatique via setDirectory()
$logDir = __DIR__ . DIRECTORY_SEPARATOR . 'nlib_nlog_rot_' . uniqid('', true);
NLog::setDirectory($logDir, ['prefix' => 'app', 'maxFileSize' => 1024, 'maxFiles' => 2]);
assertSameValue($logDir, NLog::getDirectory(), 'getDirectory()');
$bigPayload = str_repeat('X', 700);
NLog::info('Log 1 ' . $bigPayload);
NLog::info('Log 2 ' . $bigPayload);
NLog::info('Log 3 ' . $bigPayload);
NLog::info('Log 4 ' . $bigPayload);
$rotFiles = glob($logDir . DIRECTORY_SEPARATOR . 'app-*.log') ?: [];
assertTrue(count($rotFiles) >= 1 && count($rotFiles) <= 2, 'rotation et retention maxFiles=2');
NLog::setDirectory(null);
foreach ($rotFiles as $rf) {
    @unlink($rf);
}
@rmdir($logDir);

// 6c. Journal JSONL avec rotation dans le meme dossier
$syncDir = __DIR__ . DIRECTORY_SEPARATOR . 'nlib_sync_dir_' . uniqid('', true);
NLog::setDirectory($syncDir, ['journalPrefix' => 'sync_journal', 'maxFileSize' => 150, 'maxFiles' => 2]);
assertSameValue($syncDir . DIRECTORY_SEPARATOR . 'sync_journal.jsonl', NLog::getJournalPath(), 'getJournalPath dans directory');
$ev1 = NLog::recordJournal('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
$ev2 = NLog::recordJournal('users', '1', 'update', ['id' => 1, 'name' => 'Alice 2'], ['id' => 1, 'name' => 'Alice']);
$ev3 = NLog::recordJournal('posts', '10', 'create', ['id' => 10, 'title' => 'Article de test']);
assertSameValue(1, $ev1['id'], 'journal id 1');
assertSameValue(3, NLog::getLatestJournalId(), 'getLatestJournalId');
assertSameValue(2, NLog::countJournal('users'), 'countJournal users');
assertSameValue(1, count(NLog::getJournalAfter(1, 'users')), 'getJournalAfter(1)');
$journalFiles = glob($syncDir . DIRECTORY_SEPARATOR . 'sync_journal*.jsonl') ?: [];
assertTrue(count($journalFiles) >= 1 && count($journalFiles) <= 2, 'rotation journal et retention maxFiles=2');
NLog::clearJournal();
assertSameValue(0, NLog::countJournal(), 'clearJournal vide');
foreach (glob($syncDir . DIRECTORY_SEPARATOR . 'sync_journal*.jsonl') ?: [] as $jf) {
    @unlink($jf);
}
NLog::setDirectory(null);
@rmdir($syncDir);

// 7. Interception centralisee captureGlobal()
NLog::clear();
NLog::captureGlobal(true, ['passthrough' => false, 'shutdown' => false]);
assertTrue(NLog::isGlobalCaptureEnabled(), 'captureGlobal active');

trigger_error('Avertissement test', E_USER_WARNING);
trigger_error('Notice test', E_USER_NOTICE);

$captured = NLog::getLogs(['context' => 'phpError']);
assertSameValue(2, count($captured), '2 erreurs PHP interceptees');
assertSameValue('WARN', $captured[0]['level'], 'E_USER_WARNING -> WARN');
assertTrue(str_contains($captured[0]['message'], 'Avertissement test'), 'message warning PHP');
assertSameValue('INFO', $captured[1]['level'], 'E_USER_NOTICE -> INFO');

NLog::captureGlobal(false);
assertTrue(!NLog::isGlobalCaptureEnabled(), 'captureGlobal desactivee');

NLog::destroy();
assertSameValue(0, count(NLog::getLogs()), 'destroy vide les logs');

echo "[OK] NLogTest\n";
