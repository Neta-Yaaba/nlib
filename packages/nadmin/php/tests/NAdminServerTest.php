<?php

require_once __DIR__ . '/../bootstrap.php';

use NLib\Admin\Core\NAdminServer;
use NLib\Admin\Database\NAdminDatabase;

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

// 1. NAdminServer construit et sert la page HTML sur /admin
$admin = new class([
    'config' => [
        'title' => 'Backoffice Test',
        'styles' => ['/css/nlib.css'],
        'jsEntry' => '/js/nadmin.js',
        'window' => ['theme' => 'dark'],
    ],
]) extends NAdminServer {};

$res = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin',
    'returnOnly' => true,
]);

assertSameValue(200, $res['status'], 'GET /admin -> 200');
assertSameValue('text/html; charset=UTF-8', $res['headers']['Content-Type'] ?? null, 'Content-Type HTML');
assertTrue(str_contains($res['body'], '<!DOCTYPE html>'), 'page contient doctype');
assertTrue(str_contains($res['body'], '<title>Backoffice Test</title>'), 'page contient title');
assertTrue(str_contains($res['body'], '<link rel="stylesheet" href="/css/nlib.css">'), 'page contient stylesheet');
assertTrue(str_contains($res['body'], 'new NAdminWindow({"theme":"dark"})'), 'page instancie NAdminWindow');

// 2. NAdminDatabase cree les tables par defaut a l'ouverture
if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = new NAdminDatabase(null, null, null, null, [
        'dsn' => 'sqlite::memory:',
        'adminTables' => [
            'extraTables' => [
                'nadmin_audit' => [
                    'id' => 'pk',
                    'action' => 'varchar(255)',
                    'created_at' => 'datetime',
                ],
            ],
        ],
    ]);

    foreach (['nadmins', 'nadmin_roles', 'nadmin_role_tables', 'nadmin_role_rows', 'nadmin_audit'] as $table) {
        assertTrue($db->tableExists($table), "table {$table} creee");
    }
}

echo "[OK] NAdminServerTest\n";
