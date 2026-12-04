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

use NLib\Database\NDatabase;
use NLib\Requests\NRequestManager;
use NLib\Requests\NSyncJournal;
use NLib\Requests\NTableRequest;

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

if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    fwrite(STDERR, "[SKIP] Pilote pdo_sqlite indisponible\n");
    exit(0);
}

$db = new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
$db->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT DEFAULT "user")');
$db->query('CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, price INTEGER DEFAULT 0)');

// 1. NRequestManager + NSyncJournal externe (SQLite en memoire)
$journal = new NSyncJournal('sqlite::memory:', 'sqlite');
$manager = new NRequestManager([
    'db' => $db,
    'syncJournal' => $journal,
    'tables' => [
        'users' => new NTableRequest(['table' => 'users', 'primaryKey' => 'id', 'trackEvents' => true]),
    ],
]);

$manager->addTableRequest('products', new NTableRequest());
assertSameValue(2, $manager->count(), 'count() 2 tables');
assertTrue($manager->hasTableRequest('users'), 'hasTableRequest users');
assertTrue($manager->hasTableRequest('PRODUCTS'), 'hasTableRequest insensible a la casse');
assertSameValue(['users', 'products'], $manager->getTableNames(), 'getTableNames');

// 2. Execution routee INSERT, GET, GETS, COUNT, UPDATE, DELETE
$ins1 = $manager->execute([
    'table' => 'users',
    'type' => 'INSERT',
    'data' => ['name' => 'Alice', 'role' => 'admin'],
]);
assertTrue($ins1['ok'], 'execute INSERT ok');
assertSameValue(1, $ins1['id'], 'insert id 1');

$ins2 = $manager->execute([
    'type' => ['table' => 'users', 'type' => 'INSERT'],
    'data' => ['name' => 'Bob', 'role' => 'user'],
]);
assertTrue($ins2['ok'], 'execute INSERT nested type ok');
assertSameValue(2, $ins2['id'], 'insert id 2');

$user1 = $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
assertSameValue('Alice', $user1['name'] ?? null, 'execute GET par id');

$user2 = $manager->getTableRequest('users')?->getDataByPrimaryKey(2);
assertSameValue('Bob', $user2['name'] ?? null, 'getDataByPrimaryKey');

$list = $manager->execute([
    'table' => 'users',
    'type' => 'GETS',
    'where' => 'role = ?',
    'params' => ['admin'],
]);
assertSameValue(1, $list['total'], 'execute GETS filtre');
assertSameValue('Alice', $list['dataList'][0]['name'] ?? null, 'execute GETS ligne');

$cnt = $manager->execute(['table' => 'users', 'type' => 'COUNT']);
assertSameValue(2, $cnt, 'execute COUNT');

$upd = $manager->execute([
    'table' => 'users',
    'type' => 'UPDATE',
    'data' => ['name' => 'Alice Mod'],
    'id' => 1,
]);
assertTrue($upd['ok'], 'execute UPDATE ok');
assertSameValue('Alice Mod', $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1])['name'] ?? null, 'nom mis a jour');

$del = $manager->execute(['table' => 'users', 'type' => 'DELETE', 'id' => 2]);
assertTrue($del['ok'] && $del['deleted'] === 1, 'execute DELETE ok');
assertSameValue(1, $manager->execute(['table' => 'users', 'type' => 'COUNT']), 'count apres DELETE');

// 3. Verification du journal externe NSyncJournal (insert x2, update x1, delete x1 = 4 events) et aucune table nevent dans la BDD
assertSameValue(null, $db->getTableFields('nevent'), 'aucune table nevent dans la BDD metier');
assertSameValue(4, $journal->count('users'), 'NSyncJournal 4 evenements users');
$events = $journal->getEventsAfter(0, 'users');
assertSameValue('create', $events[0]['action'] ?? null, 'evenement 1 create');
assertSameValue('update', $events[2]['action'] ?? null, 'evenement 3 update');
assertSameValue('delete', $events[3]['action'] ?? null, 'evenement 4 delete');

// 3b. Test NSyncJournal pilote JSONL
$jsonlPath = __DIR__ . '/tmp_sync_' . uniqid('', true) . '.jsonl';
$jsonlJournal = new NSyncJournal($jsonlPath, 'jsonl');
$ev1 = $jsonlJournal->record('products', '10', 'create', ['id' => 10, 'title' => 'Pain']);
assertSameValue(1, $ev1['id'], 'jsonl event id 1');
assertSameValue(1, $jsonlJournal->count('products'), 'jsonl count');
assertSameValue(1, count($jsonlJournal->getEventsAfter(0, 'products')), 'jsonl getEventsAfter');
$jsonlJournal->clear('products');
assertSameValue(0, $jsonlJournal->count(), 'jsonl clear');
@unlink($jsonlPath);

// 4. Cas d'erreur et gestion des tables
$missingTableRes = $manager->execute(['table' => 'unknown', 'type' => 'GET']);
assertSameValue(false, $missingTableRes['ok'], 'table inconnue ok=false');

$noTableRes = $manager->execute(['type' => 'GET']);
assertSameValue(false, $noTableRes['ok'], 'table manquante ok=false');

assertTrue($manager->removeTableRequest('products'), 'removeTableRequest products');
assertSameValue(1, $manager->count(), 'count apres remove');

$manager->clear();
assertSameValue(0, $manager->count(), 'clear vide');

$manager->destroy();
assertSameValue(null, $manager->getDb(), 'destroy libere db');

echo "[OK] NRequestManagerTest\n";
