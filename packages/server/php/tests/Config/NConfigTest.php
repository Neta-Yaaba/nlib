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

use NLib\Config\NConfig;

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

// 1. Etat initial et clear()
NConfig::clear();
assertTrue(NConfig::isEmpty(), 'isEmpty apres clear');
assertTrue(!NConfig::isFrozen(), 'isFrozen false par defaut');
assertSameValue([], NConfig::all(), 'all() vide par defaut');
assertSameValue(null, NConfig::get('missing'), 'get() retourne null par defaut');
assertSameValue('fallback', NConfig::get('missing', 'fallback'), 'get() retourne fallback');

// 2. configure() avec tableau et chaîne JSON
assertTrue(NConfig::configure([
    'app' => ['name' => 'NLib', 'debug' => 'true', 'ratio' => '1,75'],
    'server' => ['host' => '127.0.0.1', 'port' => '8080'],
    'cors' => ['origins' => ['https://a.com', 'https://b.com']],
]), 'configure tableau');

assertTrue(!NConfig::isEmpty(), 'isEmpty false apres configure');
assertTrue(NConfig::has(['app', 'name']), 'has chemin imbrique');
assertTrue(!NConfig::has(['app', 'unknown']), 'has chemin absent');
assertSameValue('NLib', NConfig::getString(['app', 'name']), 'getString');
assertSameValue(8080, NConfig::getInt(['server', 'port']), 'getInt');
assertSameValue(1.75, NConfig::getFloat(['app', 'ratio']), 'getFloat');
assertSameValue(8080.0, NConfig::getNumber(['server', 'port']), 'getNumber');
assertSameValue(true, NConfig::getBoolean(['app', 'debug']), 'getBoolean');
assertSameValue(['https://a.com', 'https://b.com'], NConfig::getArray(['cors', 'origins']), 'getArray');
assertSameValue(['host' => '127.0.0.1', 'port' => '8080'], NConfig::getObject('server'), 'getObject');

// 3. set(), merge(), remove(), all(section)
assertTrue(NConfig::set(['server', 'ssl'], true), 'set chemin imbrique');
assertSameValue(true, NConfig::getBoolean(['server', 'ssl']), 'getBoolean apres set');
assertTrue(NConfig::configure('{"env":"production","tax":"18.5"}'), 'configure JSON string');
assertSameValue('production', NConfig::getString('env'), 'getString depuis JSON');
assertSameValue(18.5, NConfig::getNumber('tax'), 'getNumber depuis JSON');

assertTrue(NConfig::merge(['server' => ['port' => 9090, 'workers' => 4]]), 'merge partiel');
assertSameValue(9090, NConfig::getInt(['server', 'port']), 'getInt apres merge');
assertSameValue(4, NConfig::getInt(['server', 'workers']), 'getInt nouvelle cle merge');
assertSameValue('127.0.0.1', NConfig::getString(['server', 'host']), 'cle preservee apres merge');

$serverSection = NConfig::all('server');
assertSameValue(9090, $serverSection['port'], 'all(section)');

assertTrue(NConfig::remove(['server', 'workers']), 'remove cle existante');
assertTrue(!NConfig::has(['server', 'workers']), 'cle supprimee absente');
assertTrue(!NConfig::remove(['server', 'unknown']), 'remove cle absente retourne false');

// 4. require() et toJSON()
assertTrue(NConfig::require([['app', 'name'], ['server', 'host']]), 'require cles presentes');
assertTrue(!NConfig::require([['app', 'name'], ['db', 'password']]), 'require cle manquante');
assertTrue(NConfig::require('["env"]'), 'require JSON string');
assertTrue(NConfig::require([]), 'require vide retourne true');

$exported = NConfig::toJSON();
assertSameValue(false, $exported['frozen'], 'toJSON frozen false');
assertSameValue('NLib', $exported['data']['app']['name'], 'toJSON data');

// 5. Verrouillage freeze()
NConfig::freeze();
assertTrue(NConfig::isFrozen(), 'isFrozen true');
assertTrue(!NConfig::set('blocked', 1), 'set bloque apres freeze');
assertTrue(!NConfig::merge(['blocked' => 2]), 'merge bloque apres freeze');
assertTrue(!NConfig::remove('env'), 'remove bloque apres freeze');
assertTrue(!NConfig::configure(['blocked' => 3]), 'configure bloque apres freeze');
assertTrue(!NConfig::has('blocked'), 'aucune mutation apres freeze');
assertSameValue(true, NConfig::toJSON()['frozen'], 'toJSON frozen true');

NConfig::clear();
assertTrue(NConfig::isEmpty(), 'clear vide apres freeze');
assertTrue(!NConfig::isFrozen(), 'clear deverrouille');

// 6. Chargement .ini via loadIni() et configure()
$tmpDir = __DIR__;
$iniPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_nconfig_test_' . uniqid('', true) . '.ini';
$iniContent = <<<INI
APP_ENV = production
[database]
host = localhost
port = 3306
ssl = true
INI;
file_put_contents($iniPath, $iniContent);

assertTrue(NConfig::loadIni($iniPath), 'loadIni reussi');
assertSameValue('production', NConfig::getString('APP_ENV'), 'ini cle racine');
assertSameValue('localhost', NConfig::getString(['database', 'host']), 'ini section host');
assertSameValue(3306, NConfig::getInt(['database', 'port']), 'ini section port');
assertSameValue(true, NConfig::getBoolean(['database', 'ssl']), 'ini section ssl');

NConfig::clear();
assertTrue(NConfig::configure($iniPath), 'configure avec chemin .ini');
assertSameValue(3306, NConfig::getInt(['database', 'port']), 'configure .ini port');

@unlink($iniPath);
assertTrue(!NConfig::loadIni($iniPath), 'loadIni fichier inexistant retourne false');

// 7. Chargement .json via configure()
$jsonPath = $tmpDir . DIRECTORY_SEPARATOR . 'nlib_nconfig_test_' . uniqid('', true) . '.json';
file_put_contents($jsonPath, '{"service":{"timeout":2500,"enabled":true}}');
NConfig::clear();
assertTrue(NConfig::configure($jsonPath), 'configure avec chemin .json');
assertSameValue(2500, NConfig::getInt(['service', 'timeout']), 'configure .json timeout');
assertSameValue(true, NConfig::getBoolean(['service', 'enabled']), 'configure .json enabled');
@unlink($jsonPath);

echo "[OK] NConfigTest\n";
