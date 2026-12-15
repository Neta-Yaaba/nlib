<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Log\NJournal;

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

$syncDir = __DIR__ . DIRECTORY_SEPARATOR . 'nlib_journal_dir_' . uniqid('', true);
NJournal::setDirectory($syncDir, ['prefix' => 'sync_journal', 'maxFileSize' => 150, 'maxFiles' => 2]);
assertSameValue($syncDir . DIRECTORY_SEPARATOR . 'sync_journal.jsonl', NJournal::getPath(), 'getPath dans directory');

$ev1 = NJournal::record('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
$ev2 = NJournal::record('users', '1', 'update', ['id' => 1, 'name' => 'Alice 2'], ['id' => 1, 'name' => 'Alice']);
$ev3 = NJournal::record('posts', '10', 'create', ['id' => 10, 'title' => 'Article de test']);

assertSameValue(1, $ev1['id'], 'journal id 1');
assertSameValue(3, NJournal::getLatestId(), 'getLatestId');
assertSameValue(2, NJournal::count('users'), 'count users');
assertSameValue(1, count(NJournal::getAfter(1, 'users')), 'getAfter(1)');

$journalFiles = glob($syncDir . DIRECTORY_SEPARATOR . 'sync_journal*.jsonl') ?: [];
assertTrue(count($journalFiles) >= 1 && count($journalFiles) <= 2, 'rotation journal et retention maxFiles=2');

NJournal::clear();
assertSameValue(0, NJournal::count(), 'clear vide');

foreach (glob($syncDir . DIRECTORY_SEPARATOR . 'sync_journal*.jsonl') ?: [] as $jf) {
    @unlink($jf);
}
NJournal::destroy();
@rmdir($syncDir);

echo "[OK] NJournalTest\n";
