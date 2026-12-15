<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Config\NConfig;
use NLib\Database\NDatabase;
use NLib\Filesystem\NFile;
use NLib\Requests\NRequest;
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
$db->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, avatar TEXT DEFAULT "")');

$uploadDir = __DIR__ . '/tmp_ntr_' . uniqid('', true);
NFile::ensureDir($uploadDir);
NConfig::set('uploadDir', $uploadDir);

$manager = new NRequest(['db' => $db]);

class UsersTableRequest extends NTableRequest
{
    public static ?NRequest $reqInstance = null;

    public function request(): ?NRequest
    {
        return self::$reqInstance;
    }
}

UsersTableRequest::$reqInstance = $manager;

$tr = UsersTableRequest::create([
    'table' => 'users',
    'primaryKey' => 'id',
    'isSync' => true,
]);

assertSameValue('users', $tr->table(), 'table()');
assertSameValue('id', $tr->primaryKey(), 'primaryKey()');
assertSameValue('users', $tr->getAction(), 'getAction() herite table');
assertTrue($tr->isSync(), 'isSync() true');

// insertRow avec fichier
$_POST['files'] = [
    ['url' => 'blob://1', 'name' => 'pic.txt', 'content' => 'IMG1'],
];
$ins = $tr->execute([
    'type' => ['table' => 'users', 'type' => 'insertRow'],
    'data' => ['name' => 'Ada', 'avatar' => 'blob://1'],
    'fileFields' => ['avatar'],
]);
unset($_POST['files']);
assertTrue(is_array($ins) && (int) ($ins['id'] ?? 0) === 1, 'insertRow ok');
assertSameValue('pic.txt', $ins['avatar'] ?? null, 'insertRow fichier sauvegarde');
assertTrue(NFile::exists($uploadDir . '/pic.txt'), 'fichier physique cree');

// getRowByPrimaryKey & getRow
$row = $tr->getRowByPrimaryKey(1);
assertSameValue('Ada', $row['name'] ?? null, 'getRowByPrimaryKey()');
$row2 = $tr->execute(['type' => 'getRow', 'id' => 1]);
assertSameValue('Ada', $row2['name'] ?? null, 'execute getRow');

// getRows
$list = $tr->execute(['type' => 'getRows', 'asList' => false]);
assertSameValue(1, count($list['dataList'] ?? []), 'execute getRows dataList');
assertSameValue(1, $list['countTotalRows'] ?? null, 'execute getRows countTotalRows');

// updateRow
$upd = $tr->execute([
    'type' => 'updateRow',
    'where' => 'id = :id',
    'params' => ['id' => 1],
    'data' => ['name' => 'Ada Lovelace', 'avatar' => ''],
    'fileFields' => ['avatar'],
]);
assertTrue(is_array($upd), 'updateRow ok');
assertSameValue('Ada Lovelace', $upd['name'] ?? null, 'updateRow name');
assertTrue(!NFile::exists($uploadDir . '/pic.txt'), 'ancien fichier supprime apres update');

// sync, syncInsert, syncUpdate, syncDelete & downloadRowFiles
assertTrue($tr->sync(), 'sync() ok');
$tr->downloadRowFiles($upd, ['avatar']);

$sIns = $tr->execute(['type' => 'syncInsert', 'data' => ['name' => 'Alan']]);
assertTrue(is_array($sIns) && $sIns['name'] === 'Alan', 'syncInsert ok');
$sUpd = $tr->execute(['type' => 'syncUpdate', 'data' => ['id' => $sIns['id'], 'name' => 'Alan Turing']]);
assertTrue(is_array($sUpd) && $sUpd['name'] === 'Alan Turing', 'syncUpdate ok');

$sDatas = $tr->execute(['type' => 'syncDatas', 'listId' => [$sIns['id']], 'limit' => 20, 'offset' => 0]);
assertTrue(is_array($sDatas) && count($sDatas['data'] ?? []) === 1, 'syncDatas listId ok');
assertSameValue('Alan Turing', $sDatas['data'][0]['name'] ?? null, 'syncDatas retourne Alan Turing');
$sAll = $tr->execute(['type' => 'syncDatas', 'listId' => [], 'limit' => 20, 'offset' => 0]);
assertTrue(is_array($sAll) && count($sAll['data'] ?? []) === 2, 'syncDatas listId vide retourne toutes les lignes');

$sDel = $tr->execute(['type' => 'syncDelete', 'data' => [$sIns['id']]]);
assertTrue(is_array($sDel) && $sDel['id'] === [$sIns['id']], 'syncDelete ok');

// deleteRow
$grace = $tr->execute(['type' => 'insertRow', 'data' => ['name' => 'Grace']]);
$del = $tr->execute(['type' => 'deleteRow', 'data' => [1, $grace['id']]]);
assertTrue(is_array($del), 'deleteRow ok');
assertSameValue([1, $grace['id']], $del['id'] ?? null, 'deleteRow ids');

// destroy
$tr->destroy();
assertSameValue(null, $tr->table(), 'destroy() reinitialise table');
assertSameValue(null, $tr->primaryKey(), 'destroy() reinitialise primaryKey');
assertSameValue(false, $tr->isSync(), 'destroy() reinitialise isSync');

NConfig::remove('uploadDir');
@rmdir($uploadDir);

echo "[OK] NTableRequestTest\n";
