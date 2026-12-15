<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Requests\NNetwork;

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
$_SERVER['HTTP_HOST'] = 'api.nlib.local';
$_SERVER['SERVER_PORT'] = '443';
$_SERVER['HTTPS'] = 'on';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
$_SERVER['HTTP_AUTHORIZATION'] = 'Bearer my_jwt_token';
$_SERVER['CONTENT_TYPE'] = 'application/json';
$_SERVER['HTTP_X_REQUESTED_WITH'] = 'XMLHttpRequest';
$_SERVER['HTTP_USER_AGENT'] = 'NLib-Test/1.0';
$_SERVER['HTTP_REFERER'] = 'https://nlib.local/';

$_GET = ['page' => '3', 'active' => 'true', '_token' => 'fallback_tok'];
$_POST = ['username' => 'alice', 'meta' => ['level' => 5], 'tags' => ['a', 'b'], 'price' => '12.5'];
$_COOKIE = ['lang' => 'fr'];
$_FILES = ['avatar' => ['name' => 'photo.png', 'size' => 1024]];

assertSameValue('POST', NNetwork::method(), 'method() majuscule');
assertSameValue('/api/users', NNetwork::path(), 'path() normalise');
assertSameValue('/api/users?page=3&active=true', NNetwork::uri(), 'uri()');
assertSameValue('api.nlib.local', NNetwork::host(), 'host()');
assertSameValue(443, NNetwork::port(), 'port()');
assertTrue(NNetwork::isHttps() && NNetwork::scheme() === 'https', 'isHttps / scheme');
assertTrue(NNetwork::isPost() && !NNetwork::isGet() && NNetwork::isMethod('post'), 'isPost / isGet / isMethod');
assertTrue(NNetwork::isJson() && NNetwork::isAjax() && NNetwork::isCli(), 'isJson / isAjax / isCli');

assertSameValue('3', NNetwork::query('page'), 'query() lit $_GET');
assertSameValue('3', NNetwork::get('page', null, 'get'), 'get() avec method get');
assertSameValue('alice', NNetwork::get('username'), 'get() utilise methode courante POST');
assertSameValue('alice', NNetwork::post('username'), 'post() lit $_POST');
assertSameValue('alice', NNetwork::getString('username'), 'getString() POST par defaut');
assertSameValue(3, NNetwork::getInt('page', 0, 'get'), 'getInt() source get');
assertSameValue(5, NNetwork::getInt(['meta', 'level']), 'getInt() chemin imbrique');
assertSameValue(12.5, NNetwork::getFloat('price'), 'getFloat()');
assertSameValue(true, NNetwork::getBoolean('active', false, 'get'), 'getBoolean() source get');
assertSameValue(['a', 'b'], NNetwork::getArray('tags'), 'getArray()');
assertSameValue('api.nlib.local', NNetwork::getString('HTTP_HOST', '', 'server'), 'getString() source server');
assertSameValue('fr', NNetwork::getString('lang', '', 'cookie'), 'getString() source cookie');
assertTrue(NNetwork::has(['meta', 'level']) && NNetwork::has('page', 'get') && !NNetwork::has('absent'), 'has()');

assertSameValue('fr', NNetwork::cookie('lang'), 'cookie() lit $_COOKIE');
assertTrue(NNetwork::setCookie('theme', 'dark', ['ttl' => 3600]), 'setCookie()');
assertSameValue('dark', NNetwork::cookie('theme'), 'cookie() apres setCookie()');
assertTrue(NNetwork::removeCookie('theme'), 'removeCookie()');
assertSameValue(null, NNetwork::cookie('theme'), 'cookie() null apres removeCookie()');

NNetwork::setSession(['user', 'role'], 'admin');
assertSameValue('admin', NNetwork::session(['user', 'role']), 'setSession / session');
assertSameValue('admin', NNetwork::getString(['user', 'role'], '', 'session'), 'getString() source session');
assertTrue(NNetwork::has(['user', 'role'], 'session'), 'has() source session');
assertTrue(NNetwork::removeSession(['user', 'role']), 'removeSession()');
assertTrue(NNetwork::destroySession(), 'destroySession()');

assertSameValue('photo.png', NNetwork::file('avatar')['name'] ?? null, 'file() lit $_FILES');
assertSameValue('my_jwt_token', NNetwork::bearerToken(), 'bearerToken() extrait Bearer');
assertSameValue('127.0.0.1', NNetwork::ip(), 'ip() lit REMOTE_ADDR');
assertSameValue('NLib-Test/1.0', NNetwork::userAgent(), 'userAgent()');
assertSameValue('https://nlib.local/', NNetwork::referer(), 'referer()');
assertSameValue(201, NNetwork::status(201), 'status(201)');

echo "[OK] NNetworkTest\n";
