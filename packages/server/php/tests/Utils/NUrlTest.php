<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NUrl.php';

use NLib\Utils\NUrl;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NUrl::isValid('https://nlib.dev/docs'), true, 'isValid https');
assertEqual(NUrl::isValid('http://localhost:3000/api'), true, 'isValid localhost');
assertEqual(NUrl::isValid('/api/users'), false, 'isValid relative rejected');
assertEqual(NUrl::isValid('/api/users', ['allowRelative' => true]), true, 'isValid relative allowed');

assertEqual(NUrl::isHttps('https://nlib.dev'), true, 'isHttps true');
assertEqual(NUrl::isHttps('http://nlib.dev'), false, 'isHttps false');
assertEqual(NUrl::isAbsolute('https://nlib.dev/v1'), true, 'isAbsolute');
assertEqual(NUrl::isRelative('/dashboard/settings'), true, 'isRelative');
assertEqual(NUrl::isSameOrigin('https://nlib.dev/a', 'https://nlib.dev/b?x=1'), true, 'isSameOrigin true');
assertEqual(NUrl::isSameOrigin('https://nlib.dev', 'https://api.nlib.dev'), false, 'isSameOrigin false');

assertEqual(NUrl::equals('https://nlib.dev/items?b=2&a=1', 'https://nlib.dev/items/?a=1&b=2'), true, 'equals query order');
assertEqual(NUrl::equals('https://nlib.dev/docs#intro', 'https://nlib.dev/docs', ['stripHash' => true]), true, 'equals stripHash');

$info = NUrl::parse('https://api.nlib.dev:8443/v1/users?role=admin#top');
assertEqual($info['protocol'] ?? '', 'https', 'parse protocol');
assertEqual($info['hostname'] ?? '', 'api.nlib.dev', 'parse hostname');
assertEqual($info['port'] ?? '', '8443', 'parse port');
assertEqual(NUrl::getDomain('https://www.nlib.dev:8080/docs', true), 'nlib.dev', 'getDomain stripWww');
assertEqual(NUrl::getPath('https://nlib.dev/v1/users?id=10'), '/v1/users', 'getPath');
assertEqual(NUrl::getPathSegments('https://nlib.dev/api/v1/users/42/'), ['api', 'v1', 'users', '42'], 'getPathSegments');
assertEqual(NUrl::getHash('https://nlib.dev/guide#installation'), 'installation', 'getHash');

assertEqual(NUrl::parseQueryString('?tag=js&tag=php'), ['tag' => ['js', 'php']], 'parseQueryString multi');
assertEqual(NUrl::stringifyQueryParams(['q' => 'nlib framework', 'page' => 2]), 'q=nlib+framework&page=2', 'stringifyQueryParams');
assertEqual(NUrl::getQueryParam('https://nlib.dev/items?id=42', 'id'), '42', 'getQueryParam');
assertEqual(NUrl::setQueryParams('/api/items', ['sort' => 'asc']), '/api/items?sort=asc', 'setQueryParams relative');
assertEqual(NUrl::removeQueryParams('https://nlib.dev/page?token=secret&id=5', 'token'), 'https://nlib.dev/page?id=5', 'removeQueryParams');

assertEqual(NUrl::join('https://api.nlib.dev/', '/v1/', '/users/', 'profile'), 'https://api.nlib.dev/v1/users/profile', 'join abs');
assertEqual(NUrl::join('/assets/', '/images/', 'logo.png'), '/assets/images/logo.png', 'join rel');
assertEqual(
    NUrl::build(['base' => 'https://api.nlib.dev', 'path' => ['v1', 'products'], 'query' => ['category' => 'books', 'limit' => 10], 'hash' => 'results']),
    'https://api.nlib.dev/v1/products?category=books&limit=10#results',
    'build'
);
assertEqual(NUrl::normalize('HTTPS://NLib.DEV/api/users/?z=2&a=1'), 'https://nlib.dev/api/users?a=1&z=2', 'normalize');

assertEqual(NUrl::encode('a&b=c?d/e'), 'a%26b%3Dc%3Fd%2Fe', 'encode');
assertEqual(NUrl::decode('Bonjour+le+monde'), 'Bonjour le monde', 'decode');

$b64u = NUrl::encodeBase64Url('user:42|role:admin');
assertEqual($b64u, 'dXNlcjo0Mnxyb2xlOmFkbWlu', 'encodeBase64Url');
assertEqual(NUrl::decodeBase64Url($b64u), 'user:42|role:admin', 'decodeBase64Url');

$maskedId = NUrl::encodeId(42, 'mon-secret');
assertEqual(NUrl::decodeId($maskedId, 'mon-secret', true), 42, 'encodeId/decodeId int');
assertEqual(NUrl::decodeId($maskedId, 'autre-secret'), null, 'decodeId wrong salt');

echo "[OK] NUrlTest (toutes les assertions passent)\n";
