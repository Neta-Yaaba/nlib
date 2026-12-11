<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Requests\NRequest;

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

$_SERVER['REQUEST_METHOD'] = 'post';
$_SERVER['REQUEST_URI'] = '/api/users?page=3&active=true';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer my_jwt_token';
$_SERVER['CONTENT_TYPE'] = 'application/json';
$_SERVER['HTTP_X_REQUESTED_WITH'] = 'XMLHttpRequest';

$_GET = ['page' => '3', 'active' => 'true', '_token' => 'fallback_tok'];
$_POST = ['username' => 'alice', 'meta' => ['level' => 5], 'tags' => ['a', 'b']];
$_COOKIE = ['lang' => 'fr'];
$_FILES = ['avatar' => ['name' => 'photo.png', 'size' => 1024]];

assertSameValue('POST', NRequest::method(), 'method() majuscule');
assertSameValue('/api/users', NRequest::path(), 'path() normalise');
assertTrue(NRequest::isPost() && !NRequest::isGet() && NRequest::isMethod('post'), 'isPost / isGet / isMethod');
assertTrue(NRequest::isJson() && NRequest::isAjax(), 'isJson / isAjax');
assertSameValue('3', NRequest::query('page'), 'query() lit $_GET');
assertSameValue('alice', NRequest::post('username'), 'post() lit $_POST');
assertSameValue('alice', NRequest::getString('username'), 'getString()');
assertSameValue(3, NRequest::getInt('page'), 'getInt()');
assertSameValue(5, NRequest::getInt(['meta', 'level']), 'getInt() chemin imbrique');
assertSameValue(true, NRequest::getBoolean('active'), 'getBoolean()');
assertSameValue(['a', 'b'], NRequest::getArray('tags'), 'getArray()');
assertSameValue('fr', NRequest::cookie('lang'), 'cookie() lit $_COOKIE');
assertSameValue('photo.png', NRequest::file('avatar')['name'] ?? null, 'file() lit $_FILES');
assertSameValue('my_jwt_token', NRequest::bearerToken(), 'bearerToken() extrait Bearer');
assertSameValue('127.0.0.1', NRequest::ip(), 'ip() lit REMOTE_ADDR');
assertTrue(NRequest::has(['meta', 'level']) && !NRequest::has('absent'), 'has()');

// 2. Orchestration NTableRequest + journal JSONL dans NLog via NRequest
if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $syncDir = __DIR__ . DIRECTORY_SEPARATOR . 'tmp_nlog_sync_' . uniqid('', true);
    \NLib\Log\NLog::setDirectory($syncDir);
    \NLib\Log\NLog::clearJournal();

    $db = new \NLib\Database\NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
    $db->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT DEFAULT "user")');
    $db->query('CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, price INTEGER DEFAULT 0)');

    $manager = new NRequest([
        'db' => $db,
        'tables' => [
            'users' => new \NLib\Requests\NTableRequest(['table' => 'users', 'primaryKey' => 'id', 'trackEvents' => true]),
        ],
    ]);

    $manager->addTableRequest('products', new \NLib\Requests\NTableRequest());
    assertSameValue(2, $manager->count(), 'count() 2 tables');
    assertTrue($manager->hasTableRequest('users') && $manager->hasTableRequest('PRODUCTS'), 'hasTableRequest');

    $ins1 = $manager->execute(['table' => 'users', 'type' => 'INSERT', 'data' => ['name' => 'Alice', 'role' => 'admin']]);
    assertTrue($ins1['ok'] && $ins1['id'] === 1, 'execute INSERT ok');
    assertSameValue(1, \NLib\Log\NLog::countJournal('users'), 'NLog JSONL enregistre INSERT');

    $user1 = $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
    assertSameValue('Alice', $user1['name'] ?? null, 'execute GET par id');

    $journalRes = $manager->execute(['type' => 'GET_JOURNAL', 'table' => 'users', 'afterId' => 0, 'limit' => 50]);
    assertTrue($journalRes['ok'] && $journalRes['count'] === 1 && $journalRes['latestId'] === 1, 'execute GET_JOURNAL ok');
    assertSameValue('create', $journalRes['events'][0]['action'] ?? null, 'execute GET_JOURNAL action create');

    $manager->destroy();
    assertSameValue(null, $manager->getDb(), 'destroy libere db');

    @unlink(\NLib\Log\NLog::getJournalPath());
    \NLib\Log\NLog::setDirectory(null);
    @rmdir($syncDir);
}

echo "[OK] NRequestTest\n";
