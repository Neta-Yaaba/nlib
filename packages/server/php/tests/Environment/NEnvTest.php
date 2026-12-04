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

use NLib\Environment\NEnv;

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

// 1. Detection runtime et systeme
assertSameValue('cli', NEnv::type(), 'type cli');
assertTrue(NEnv::isCli() && !NEnv::isWeb(), 'isCli / isWeb');
assertSameValue(PHP_SAPI, NEnv::sapi(), 'sapi');
assertSameValue(PHP_VERSION, NEnv::phpVersion(), 'phpVersion');
assertTrue(in_array(NEnv::os(), ['windows', 'macos', 'linux', 'unknown'], true), 'os valide');
assertTrue(is_string(NEnv::timezone()) && NEnv::timezone() !== '', 'timezone');
assertTrue(is_string(NEnv::host()) && NEnv::host() !== '', 'host');

$info = NEnv::info();
assertSameValue('cli', $info['type'], 'info type');
assertSameValue(PHP_VERSION, $info['phpVersion'], 'info phpVersion');

// 2. set, has, get, accesseurs types, remove, require
NEnv::set('NLIB_TEST_STR', 'bonjour');
NEnv::set('NLIB_TEST_INT', '8080');
NEnv::set('NLIB_TEST_FLOAT', '1,75');
NEnv::set('NLIB_TEST_BOOL', 'true');
NEnv::set('NLIB_TEST_LIST', 'https://a.com, https://b.com');
NEnv::set('NLIB_TEST_JSON', '["x","y"]');

assertTrue(NEnv::has('NLIB_TEST_STR'), 'has true');
assertSameValue('bonjour', NEnv::getString('NLIB_TEST_STR'), 'getString');
assertSameValue(8080, NEnv::getInt('NLIB_TEST_INT'), 'getInt');
assertSameValue(1.75, NEnv::getFloat('NLIB_TEST_FLOAT'), 'getFloat');
assertSameValue(true, NEnv::getBoolean('NLIB_TEST_BOOL'), 'getBoolean');
assertSameValue(['https://a.com', 'https://b.com'], NEnv::getArray('NLIB_TEST_LIST'), 'getArray CSV');
assertSameValue(['x', 'y'], NEnv::getArray('NLIB_TEST_JSON'), 'getArray JSON');

assertTrue(NEnv::require(['NLIB_TEST_STR', 'NLIB_TEST_INT']), 'require present');
assertTrue(!NEnv::require(['NLIB_TEST_STR', 'NLIB_MISSING_KEY']), 'require absent');

// 3. Modes applicatifs
NEnv::set('APP_ENV', 'development');
assertSameValue('development', NEnv::envName(), 'envName development');
assertTrue(NEnv::isDevelopment() && !NEnv::isProduction(), 'isDevelopment');

NEnv::set('APP_ENV', 'staging');
assertTrue(NEnv::isStaging(), 'isStaging');

NEnv::set('APP_ENV', 'testing');
assertTrue(NEnv::isTest(), 'isTest');

NEnv::set('APP_ENV', 'production');
assertTrue(NEnv::isProduction(), 'isProduction');

// 4. Chargement fichier .env
$envFile = __DIR__ . '/tmp_nenv_' . uniqid('', true) . '.env';
$envContent = <<<ENV
# Commentaire
APP_NAME="NLib Server"
export DB_HOST=localhost # commentaire inline
DB_PORT='3306'
APP_DEBUG=yes
ENV;
file_put_contents($envFile, $envContent);

NEnv::remove('APP_NAME');
NEnv::remove('DB_HOST');
NEnv::remove('DB_PORT');
NEnv::remove('APP_DEBUG');

assertTrue(NEnv::load($envFile), 'load .env');
assertSameValue('NLib Server', NEnv::getString('APP_NAME'), '.env APP_NAME');
assertSameValue('localhost', NEnv::getString('DB_HOST'), '.env DB_HOST export + inline comment');
assertSameValue(3306, NEnv::getInt('DB_PORT'), '.env DB_PORT single quotes');
assertSameValue(true, NEnv::getBoolean('APP_DEBUG'), '.env APP_DEBUG yes');

@unlink($envFile);
assertTrue(!NEnv::load($envFile), 'load fichier inexistant retourne false');

foreach (['NLIB_TEST_STR', 'NLIB_TEST_INT', 'NLIB_TEST_FLOAT', 'NLIB_TEST_BOOL', 'NLIB_TEST_LIST', 'NLIB_TEST_JSON', 'APP_ENV', 'APP_NAME', 'DB_HOST', 'DB_PORT', 'APP_DEBUG'] as $k) {
    NEnv::remove($k);
}
assertTrue(!NEnv::has('NLIB_TEST_STR'), 'remove nettoie variable');

echo "[OK] NEnvTest\n";
