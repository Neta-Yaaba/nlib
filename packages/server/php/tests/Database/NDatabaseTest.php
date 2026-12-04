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

// 1. Instanciation via DSN SQLite en memoire sans polluer la BDD
$db = new NDatabase('localhost', 'memdb', 'tester', 'secret', [
    'dsn' => 'sqlite::memory:',
]);

assertTrue($db->pdo() instanceof PDO, 'pdo() retourne PDO');
assertSameValue('sqlite', $db->getDriver(), 'getDriver() sqlite');
assertSameValue('localhost', $db->getHost(), 'getHost()');
assertSameValue('memdb', $db->getDbName(), 'getDbName()');
assertSameValue('tester', $db->getUserName(), 'getUserName()');
assertSameValue('secret', $db->getPassword(), 'getPassword()');

assertSameValue(null, $db->getTableFields('nevent'), 'aucune table nevent creee dans la BDD');

// 2. Creation table users et CRUD
$db->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT, age INTEGER DEFAULT 18)');

$id1 = $db->insert('users', ['name' => 'Alice', 'email' => 'alice@test.com', 'age' => 30]);
$id2 = $db->insert('users', ['name' => 'Bob', 'email' => 'bob@test.com', 'age' => 25]);
assertSameValue(1, $id1, 'insert id 1');
assertSameValue(2, $id2, 'insert id 2');
assertSameValue(2, $db->countRows('users'), 'countRows()');

$all = $db->selectAll('users');
assertSameValue(2, count($all ?? []), 'selectAll()');

$one = $db->selectOne('SELECT * FROM users WHERE id = :id', ['id' => 1]);
assertSameValue('Alice', $one['name'] ?? null, 'selectOne()');

$ids = $db->selectAsList('SELECT id FROM users ORDER BY id ASC');
assertSameValue([1, 2], $ids, 'selectAsList() 1 colonne');

$cols = $db->selectAsList('SELECT id, name FROM users ORDER BY id ASC');
assertSameValue(['id' => [1, 2], 'name' => ['Alice', 'Bob']], $cols, 'selectAsList() multi colonnes');

// 3. update() avec parametres positionnels et nommes
assertSameValue(1, $db->update('users', ['name' => 'Alice Mod'], 'id = ?', [1]), 'update positionnel');
assertSameValue('Alice Mod', $db->selectOne('SELECT name FROM users WHERE id = 1')['name'] ?? null, 'valeur mise a jour');

assertSameValue(1, $db->update('users', ['age' => 26], 'email = :email', ['email' => 'bob@test.com']), 'update nomme');
assertSameValue(26, (int) ($db->selectOne('SELECT age FROM users WHERE id = 2')['age'] ?? 0), 'valeur age mise a jour');

// 4. Schema & ID helpers
assertSameValue('id', $db->getPrimaryKey('users'), 'getPrimaryKey()');
assertSameValue(3, $db->getNextId('users'), 'getNextId()');
assertSameValue(3, $db->generatePrimaryKeyValue('users'), 'generatePrimaryKeyValue()');

// 5. Transactions
$db->beginTransaction();
assertTrue($db->inTransaction(), 'inTransaction() true');
$db->insert('users', ['name' => 'Temp', 'email' => 'temp@test.com', 'age' => 20]);
$db->rollBack();
assertTrue(!$db->inTransaction(), 'inTransaction() false apres rollBack');
assertSameValue(2, $db->countRows('users'), 'rollBack annule insertion');

// 6. delete()
assertSameValue(1, $db->delete('users', 'id = ?', [2]), 'delete()');
assertSameValue(1, $db->countRows('users'), 'countRows apres delete');

// 7. Generation NSql, SQLite et export SQLite
$nsql = $db->generateNSqlFromDatabase();
assertTrue(isset($nsql['users']['columns']['name']), 'generateNSqlFromDatabase users');
assertSameValue('INTEGER', $nsql['users']['columns']['id']['type'] ?? null, 'NSql id INTEGER');

$sqliteCreates = $db->generateSqlLiteFromDatabase();
assertTrue(isset($sqliteCreates['users']) && !str_contains($sqliteCreates['users'], 'n_local'), 'generateSqlLiteFromDatabase sans n_local');

$sqliteExport = $db->exporteDataBaseForSqlLite(['users']);
assertTrue(str_contains($sqliteExport, 'CREATE TABLE "users"') && str_contains($sqliteExport, 'INSERT INTO "users"'), 'exporteDataBaseForSqlLite');

// 8. Export & Import SQL + generateJavaJsPhp
$tmpDir = __DIR__;
$dumpPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_db_dump_' . uniqid('', true) . '.sql';
$javaPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_fields_' . uniqid('', true) . '.java';
$jsPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_fields_' . uniqid('', true) . '.js';
$phpPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_fields_' . uniqid('', true) . '.php';

$db->exporteDataBase($dumpPath);
assertTrue(is_file($dumpPath), 'exporteDataBase cree fichier');

$db2 = new NDatabase(null, null, null, null, [
    'dsn' => 'sqlite::memory:',
    'autoCreateEventTable' => false,
]);
$db2->importeDataBase($dumpPath);
assertSameValue(1, $db2->countRows('users'), 'importeDataBase restaure les donnees');

$db->generateJavaJsPhp($javaPath, $jsPath, $phpPath);
assertTrue(is_file($javaPath) && str_contains((string) file_get_contents($javaPath), 'public static final String users="users";'), 'generateJavaJsPhp Java');
assertTrue(is_file($jsPath) && str_contains((string) file_get_contents($jsPath), 'Field.users="users";'), 'generateJavaJsPhp JS');
assertTrue(is_file($phpPath) && str_contains((string) file_get_contents($phpPath), 'public static $users="users";'), 'generateJavaJsPhp PHP');

@unlink($dumpPath);
@unlink($javaPath);
@unlink($jsPath);
@unlink($phpPath);

echo "[OK] NDatabaseTest\n";
