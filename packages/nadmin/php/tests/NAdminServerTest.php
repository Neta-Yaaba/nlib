<?php

require_once __DIR__ . '/../bootstrap.php';

use NLib\Admin\Core\NAdminServer;
use NLib\Admin\Database\NAdminDatabase;
use NLib\Admin\Resources\NAdminResource;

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

class CustomAdminServer extends NAdminServer
{
    protected function configureResources(): void
    {
        $usersRes = (new NAdminResource('users'))
            ->setLabel('Membres')
            ->setHiddenFields(['password_hash'])
            ->setSearchableFields(['name', 'email'])
            ->setFieldMeta('role', ['input' => 'select', 'options' => ['admin', 'user']])
            ->onBeforeSave(static function (array $data, bool $isCreate): array {
                if (isset($data['name'])) {
                    $data['name'] = trim((string) $data['name']);
                }
                return $data;
            })
            ->onBeforeDelete(static fn (int|string $id): bool => (int) $id !== 1);

        $this->registerResource('users', $usersRes);
        $this->registerResource('audit_logs', (new NAdminResource('audit_logs'))->setReadOnly(true));
    }
}

$admin = new CustomAdminServer([
    'database' => ['dsn' => 'sqlite::memory:'],
    'admin' => [
        'username' => 'superadmin',
        'password' => 'secret123',
        'tokenSecret' => 'test_secret_key',
    ],
    'hiddenTables' => ['secret_internal'],
]);

$admin->db()?->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT, role TEXT DEFAULT "user", password_hash TEXT)');
$admin->db()?->query('CREATE TABLE audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT NOT NULL)');
$admin->db()?->query('CREATE TABLE secret_internal (id INTEGER PRIMARY KEY AUTOINCREMENT, val TEXT)');
$admin->db()?->insert('users', ['name' => 'Root', 'email' => 'root@nlib.dev', 'role' => 'admin', 'password_hash' => 'hash']);

// 1. Acces sans jeton -> 401
$unauth = $admin->dispatch(['method' => 'GET', 'uri' => '/admin/api/tables', 'returnOnly' => true]);
assertSameValue(401, $unauth['status'], 'sans jeton -> 401');

// 2. Login mauvais mot de passe -> 401
$badLogin = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api/login',
    'body' => ['username' => 'superadmin', 'password' => 'wrong'],
    'returnOnly' => true,
]);
assertSameValue(401, $badLogin['status'], 'mauvais login -> 401');

// 3. Login valide -> token
$loginRes = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api/login',
    'body' => ['username' => 'superadmin', 'password' => 'secret123'],
    'returnOnly' => true,
]);
assertSameValue(200, $loginRes['status'], 'login valide -> 200');
$loginJson = json_decode($loginRes['body'], true);
$token = $loginJson['token'] ?? '';
assertTrue(is_string($token) && $token !== '', 'token recu');

// 4. Liste des tables (exclut secret_internal)
$tablesRes = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin/api/tables',
    'query' => ['_token' => $token],
    'returnOnly' => true,
]);
assertSameValue(200, $tablesRes['status'], 'GET /tables -> 200');
$tablesJson = json_decode($tablesRes['body'], true);
$tableNames = array_column($tablesJson['tables'], 'name');
assertTrue(in_array('users', $tableNames, true) && in_array('audit_logs', $tableNames, true), 'tables visibles');
assertTrue(!in_array('secret_internal', $tableNames, true), 'hiddenTables masque');

// 5. Schema users fusionne avec NAdminResource
$schemaRes = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin/api/table/users/schema',
    'query' => ['_token' => $token],
    'returnOnly' => true,
]);
$schemaJson = json_decode($schemaRes['body'], true);
assertSameValue('select', $schemaJson['schema']['columns']['role']['input'] ?? null, 'fieldMeta fusionne');
assertSameValue(['password_hash'], $schemaJson['resource']['hiddenFields'] ?? null, 'hiddenFields');

// 6. CRUD : INSERT, GETS (hiddenFields absent + recherche), UPDATE, DELETE
$createRes = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api/table/users/row',
    'query' => ['_token' => $token],
    'body' => ['name' => '  Alice  ', 'email' => 'alice@test.com', 'role' => 'user'],
    'returnOnly' => true,
]);
assertSameValue(200, $createRes['status'], 'POST row -> 200');
$newId = json_decode($createRes['body'], true)['id'] ?? 0;
assertSameValue(2, $newId, 'nouvel id 2');

$rowsRes = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin/api/table/users/rows',
    'query' => ['_token' => $token, 'search' => 'alice'],
    'returnOnly' => true,
]);
$rowsJson = json_decode($rowsRes['body'], true);
assertSameValue(1, $rowsJson['total'], 'recherche alice -> 1');
assertSameValue('Alice', $rowsJson['rows'][0]['name'] ?? null, 'beforeSave trim applique');
assertTrue(!array_key_exists('password_hash', $rowsJson['rows'][0]), 'password_hash masque');

$updRes = $admin->dispatch([
    'method' => 'PUT',
    'uri' => "/admin/api/table/users/row/{$newId}",
    'query' => ['_token' => $token],
    'body' => ['name' => 'Alice Updated'],
    'returnOnly' => true,
]);
assertSameValue(200, $updRes['status'], 'PUT row -> 200');

$blockedDel = $admin->dispatch([
    'method' => 'DELETE',
    'uri' => '/admin/api/table/users/row/1',
    'query' => ['_token' => $token],
    'returnOnly' => true,
]);
assertSameValue(403, $blockedDel['status'], 'beforeDelete bloque id=1 -> 403');

$okDel = $admin->dispatch([
    'method' => 'DELETE',
    'uri' => "/admin/api/table/users/row/{$newId}",
    'query' => ['_token' => $token],
    'returnOnly' => true,
]);
assertSameValue(200, $okDel['status'], 'DELETE id=2 -> 200');

// 7. Table readOnly -> 403
$roRes = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api/table/audit_logs/row',
    'query' => ['_token' => $token],
    'body' => ['action' => 'test'],
    'returnOnly' => true,
]);
assertSameValue(403, $roRes['status'], 'readOnly -> 403');

// 8. Console SQL, export, generate, system
$sqlRes = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api/sql',
    'query' => ['_token' => $token],
    'body' => ['sql' => 'SELECT COUNT(*) AS c FROM users'],
    'returnOnly' => true,
]);
$sqlJson = json_decode($sqlRes['body'], true);
assertTrue($sqlJson['ok'] && (int) $sqlJson['rows'][0]['c'] === 1, 'console SQL select');

$genRes = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin/api/generate',
    'query' => ['_token' => $token, 'target' => 'sqlite'],
    'returnOnly' => true,
]);
assertSameValue(200, $genRes['status'], 'generate sqlite -> 200');

$sysRes = $admin->dispatch([
    'method' => 'GET',
    'uri' => '/admin/api/system',
    'query' => ['_token' => $token],
    'returnOnly' => true,
]);
assertSameValue(200, $sysRes['status'], 'system -> 200');

// 9. Communication AJAX unifiee via POST /admin/api (NRequestManager)
$ajaxTables = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $token],
    'body' => ['type' => 'TABLES'],
    'returnOnly' => true,
]);
assertSameValue(200, $ajaxTables['status'], 'POST /admin/api TABLES -> 200');

$ajaxIns = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $token],
    'body' => ['table' => 'users', 'type' => 'INSERT', 'data' => ['name' => '  Bob  ', 'email' => 'bob@test.com']],
    'returnOnly' => true,
]);
assertSameValue(200, $ajaxIns['status'], 'POST /admin/api INSERT via NRequestManager -> 200');

$ajaxGets = $admin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $token],
    'body' => ['table' => 'users', 'type' => 'GETS', 'search' => 'bob'],
    'returnOnly' => true,
]);
$ajaxGetsJson = json_decode($ajaxGets['body'], true);
assertSameValue(1, $ajaxGetsJson['total'], 'POST /admin/api GETS via NRequestManager -> 1');
assertSameValue('Bob', $ajaxGetsJson['rows'][0]['name'] ?? null, 'beforeSave trim via NRequestManager');
assertTrue(!array_key_exists('password_hash', $ajaxGetsJson['rows'][0]), 'hiddenFields masque via NRequestManager');

// 10. Double authentification avec code d'acces
$secureAdmin = new class([
    'database' => ['dsn' => 'sqlite::memory:'],
    'admin' => [
        'username' => 'admin',
        'password' => 'secret123',
        'accessCode' => '2468',
        'tokenSecret' => 'test_secret_access_code',
    ],
]) extends NAdminServer {};

$step1Res = $secureAdmin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'body' => ['type' => 'LOGIN', 'username' => 'admin', 'password' => 'secret123'],
    'returnOnly' => true,
]);
$step1Json = json_decode($step1Res['body'], true);
assertTrue($step1Json['ok'] && !empty($step1Json['accessCodeRequired']) && !empty($step1Json['pendingToken']), 'login avec accessCode retourne pendingToken');

$blockedTables = $secureAdmin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $step1Json['pendingToken']],
    'body' => ['type' => 'TABLES'],
    'returnOnly' => true,
]);
assertSameValue(401, $blockedTables['status'], 'pendingToken refuse sur TABLES -> 401');

$badCodeRes = $secureAdmin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $step1Json['pendingToken']],
    'body' => ['type' => 'VERIFY_ACCESS_CODE', 'code' => '0000'],
    'returnOnly' => true,
]);
assertSameValue(401, $badCodeRes['status'], 'mauvais code d acces -> 401');

$step2Res = $secureAdmin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $step1Json['pendingToken']],
    'body' => ['type' => 'VERIFY_ACCESS_CODE', 'code' => '2468'],
    'returnOnly' => true,
]);
$step2Json = json_decode($step2Res['body'], true);
assertTrue($step2Json['ok'] && !empty($step2Json['token']), 'VERIFY_ACCESS_CODE valide retourne token complet');

$allowedTables = $secureAdmin->dispatch([
    'method' => 'POST',
    'uri' => '/admin/api',
    'query' => ['_token' => $step2Json['token']],
    'body' => ['type' => 'TABLES'],
    'returnOnly' => true,
]);
assertSameValue(200, $allowedTables['status'], 'token complet autorise sur TABLES -> 200');

// 11. NAdminDatabase : creation automatique de nroles, nadmins et tables personnalisees
$customDbAdmin = new class([
    'database' => ['dsn' => 'sqlite::memory:'],
    'admin' => [
        'username' => 'rootadmin',
        'password' => 'rootpass',
        'accessCode' => '9999',
        'tokenSecret' => 'custom_db_secret',
    ],
    'adminTables' => [
        'extraTables' => [
            'nadmin_audit' => [
                'id' => 'pk',
                'action' => 'varchar(255)',
                'created_at' => 'datetime',
            ],
        ],
    ],
]) extends NAdminServer {};

$customDb = $customDbAdmin->db();
assertTrue($customDb instanceof NAdminDatabase, 'db() retourne une instance NAdminDatabase');
foreach (['nadmins', 'nadmin_roles', 'nadmin_role_tables', 'nadmin_role_rows', 'nadmin_audit'] as $expectedTable) {
    assertTrue($customDb->tableExists($expectedTable), "table {$expectedTable} creee");
}
assertSameValue(1, $customDb->countRows('nadmins'), 'admin initial insere dans nadmins');

echo "[OK] NAdminServerTest\n";
