<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NJson.php';

use NLib\Utils\NJson;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NJson::isValid('{"nom":"NLib","version":1}'), true, 'isValid object');
assertEqual(NJson::isValid('42', ['requireObjectOrArray' => true]), false, 'isValid requireObjectOrArray');
assertEqual(NJson::isValid('{bad json}'), false, 'isValid bad json');
assertEqual(NJson::isPlainObject(['id' => 1]), true, 'isPlainObject assoc');
assertEqual(NJson::isPlainObject([1, 2]), false, 'isPlainObject list');
assertEqual(NJson::isEmpty('{}'), true, 'isEmpty json');
assertEqual(NJson::isEmpty(['a' => 1]), false, 'isEmpty non-empty');
assertEqual(NJson::size(['user' => ['roles' => ['admin', 'editor']]], ['user', 'roles']), 2, 'size path');
assertEqual(NJson::count(['id' => 1, 'name' => 'NLib']), 2, 'count');

assertEqual(NJson::parse('{"status":"ok","count":5}'), ['status' => 'ok', 'count' => 5], 'parse');
assertEqual(NJson::parse('non-json', []), [], 'parse fallback');
assertEqual(NJson::stringify(['z' => 1, 'a' => 2], ['sortKeys' => true]), '{"a":2,"z":1}', 'stringify sortKeys');
assertEqual(NJson::minify("{\n  \"a\": 1,\n  \"b\": 2\n}"), '{"a":1,"b":2}', 'minify');
assertEqual(str_contains(NJson::prettify(['a' => 1]), "\n"), true, 'prettify');

$orig = ['user' => ['name' => 'Neta']];
$copy = NJson::clone($orig);
$copy['user']['name'] = 'Autre';
assertEqual($orig['user']['name'], 'Neta', 'clone deep');

assertEqual(NJson::equals(['a' => 1, 'b' => ['x' => 2, 'y' => 3]], ['b' => ['y' => 3, 'x' => 2], 'a' => 1]), true, 'equals');
assertEqual(NJson::merge(['db' => ['host' => 'localhost', 'port' => 3306]], ['db' => ['port' => 5432], 'debug' => true]), ['db' => ['host' => 'localhost', 'port' => 5432], 'debug' => true], 'merge');

$data = ['cle.cle.cle' => 'NLib', 'users' => [['name' => 'Ali'], ['name' => 'Neta']]];
assertEqual(NJson::get($data, 'cle.cle.cle'), 'NLib', 'get literal');
assertEqual(NJson::get($data, ['users', 1, 'name']), 'Neta', 'get nested');
assertEqual(NJson::getNumber(['price' => '150.5'], 'price'), 150.5, 'getNumber');
assertEqual(NJson::getInt(['user' => ['age' => '28']], ['user', 'age']), 28, 'getInt');
assertEqual(NJson::getFloat(['item' => ['weight' => '12,75']], ['item', 'weight']), 12.75, 'getFloat');
assertEqual(NJson::getString(['code' => 226], 'code'), '226', 'getString');
assertEqual(NJson::getBoolean('{"debug":"oui"}', 'debug'), true, 'getBoolean');
assertEqual(is_callable(NJson::getFunction(['cb' => static fn (): string => 'ok'], 'cb')), true, 'getFunction');
assertEqual(NJson::getArray(['group' => ['roles' => ['admin', 'user']]], ['group', 'roles']), ['admin', 'user'], 'getArray');
assertEqual(NJson::getObject($data, ['users', 0]), ['name' => 'Ali'], 'getObject');
assertEqual(NJson::has($data, ['users', 0, 'name']), true, 'has');

$target = [];
NJson::set($target, ['user', 'settings', 'theme'], 'dark');
assertEqual($target['user']['settings']['theme'] ?? '', 'dark', 'set nested');
assertEqual(NJson::remove($target, ['user', 'settings', 'theme']), true, 'remove nested');
assertEqual(NJson::has($target, ['user', 'settings', 'theme']), false, 'removed');

assertEqual(NJson::pick(['id' => 1, 'name' => 'Neta', 'password' => '123'], ['id', 'name']), ['id' => 1, 'name' => 'Neta'], 'pick');
assertEqual(NJson::omit(['id' => 1, 'name' => 'Neta', 'password' => '123'], ['password']), ['id' => 1, 'name' => 'Neta'], 'omit');

$flat = NJson::flatten(['db' => ['host' => 'localhost', 'port' => 3306]]);
assertEqual($flat, ['db.host' => 'localhost', 'db.port' => 3306], 'flatten');
assertEqual(NJson::unflatten($flat), ['db' => ['host' => 'localhost', 'port' => 3306]], 'unflatten');

$visited = [];
NJson::forEach(['a' => 1, 'b' => 2, 'c' => 3], static function (mixed $v, string $k) use (&$visited): bool {
    $visited[] = $k;
    return $k !== 'b';
});
assertEqual($visited, ['a', 'b'], 'forEach early stop');

echo "[OK] NJsonTest (toutes les assertions passent)\n";
