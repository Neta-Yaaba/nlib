<?php

namespace NLib\Admin\Core;

use NLib\Admin\Database\NAdminDatabase;
use NLib\Admin\Resources\NAdminResource;
use NLib\Core\NServer;
use NLib\Database\NDatabase;
use NLib\Log\NLog;
use NLib\Requests\NTableRequest;
use NLib\System\NSys;
use NLib\Utils\NJson;
use NLib\Utils\NPass;
use NLib\Utils\NStr;

/**
 * Classe de base abstraite du serveur d'administration NAdmin basée sur `NServer`.
 *
 * Doit être étendue par le développeur pour administrer sa plateforme. Découvre automatiquement
 * les tables de la base `NDatabase` connectée, expose les routes d'authentification, d'exploration
 * de schéma, de CRUD paginé/filtré, de console SQL, d'import/export et de génération de code,
 * tout en permettant de personnaliser les ressources (`configureResources`), l'authentification
 * (`authenticateCredentials`, `authenticate`) et les routes (`init`).
 *
 * @example
 * class MonAdmin extends NAdminServer {
 *     protected function configureResources(): void {
 *         $this->registerResource('users', (new NAdminResource('users'))->setHiddenFields(['password_hash']));
 *     }
 * }
 * $admin = new MonAdmin([
 *     'database' => ['host' => '127.0.0.1', 'dbname' => 'app', 'username' => 'root', 'password' => ''],
 *     'admin' => ['username' => 'admin', 'password' => 'secret'],
 * ]);
 * $admin->run();
 *
 * @example
 * class PlateformeAdmin extends NAdminServer {
 *     protected function init(): static {
 *         parent::init();
 *         $this->get('/admin/api/stats', fn (): array => ['ok' => true]);
 *         return $this;
 *     }
 * }
 */
class NAdminServer extends NServer
{
    protected string $basePath = '/admin';
    protected string $adminUsername = 'admin';
    protected string $adminPassword = '';
    protected string $adminPasswordHash = '';
    protected string $adminAccessCode = '';
    protected string $adminAccessCodeHash = '';
    protected string $tokenSecret = 'nadmin_default_secret_change_me';
    protected int $tokenTtlSeconds = 86400;
    protected bool $allowSqlConsole = true;
    protected bool $allowCodeGen = true;

    /**
     * @var array<int, string>
     */
    protected array $hiddenTables = [];

    /**
     * @var array<string, NAdminResource>
     */
    protected array $resources = [];

    /**
     * Initialise `NAdminServer`, ses options d'administration, ses ressources et ses routes par défaut.
     *
     * @return static Instance courante.
     *
     * @example
     * // Appelée automatiquement à la construction de NAdminServer.
     *
     * @example
     * // Redéfinir dans une sous-classe avec parent::init() pour ajouter des routes personnalisées.
     */
    protected function init(): static
    {
        parent::init();

        if (isset($this->options['basePath']) && is_string($this->options['basePath'])) {
            $cleanBase = '/' . trim($this->options['basePath'], '/');
            $this->basePath = $cleanBase === '/' ? '' : $cleanBase;
        }

        if (isset($this->options['admin']) && is_array($this->options['admin'])) {
            $adm = $this->options['admin'];
            if (isset($adm['username']) && is_string($adm['username']) && NStr::trim($adm['username']) !== '') {
                $this->adminUsername = NStr::trim($adm['username']);
            }
            if (isset($adm['password']) && is_string($adm['password'])) {
                $this->adminPassword = $adm['password'];
            }
            if (isset($adm['passwordHash']) && is_string($adm['passwordHash'])) {
                $this->adminPasswordHash = $adm['passwordHash'];
            }
            if (isset($adm['accessCode']) && is_string($adm['accessCode'])) {
                $this->adminAccessCode = $adm['accessCode'];
            }
            if (isset($adm['accessCodeHash']) && is_string($adm['accessCodeHash'])) {
                $this->adminAccessCodeHash = $adm['accessCodeHash'];
            }
            if (isset($adm['tokenSecret']) && is_string($adm['tokenSecret']) && NStr::trim($adm['tokenSecret']) !== '') {
                $this->tokenSecret = NStr::trim($adm['tokenSecret']);
            }
            if (isset($adm['tokenTtl']) && is_numeric($adm['tokenTtl'])) {
                $this->tokenTtlSeconds = max(60, (int) $adm['tokenTtl']);
            }
        }

        if (isset($this->options['hiddenTables']) && is_array($this->options['hiddenTables'])) {
            $this->hiddenTables = array_values(array_map('strval', $this->options['hiddenTables']));
        }
        if (isset($this->options['allowSqlConsole'])) {
            $this->allowSqlConsole = (bool) $this->options['allowSqlConsole'];
        }
        if (isset($this->options['allowCodeGen'])) {
            $this->allowCodeGen = (bool) $this->options['allowCodeGen'];
        }

        $this->ensureAdminDatabase();
        $this->configureResources();
        $this->protectDefaultAdminResource();
        $this->registerTablesInRequestManager();
        $this->registerDefaultAdminRoutes();

        return $this;
    }

    /**
     * Enregistre les tables visibles de `NDatabase` dans `NRequestManager` (`$this->requests()`).
     *
     * @return void
     *
     * @example
     * // Permet d'exécuter les opérations CRUD via $this->requests()->execute($req).
     *
     * @example
     * // Appelé automatiquement par init() après configureResources().
     */
    protected function registerTablesInRequestManager(): void
    {
        $db = $this->db();
        if ($db === null) {
            return;
        }

        $schema = $db->generateNSqlFromDatabase();
        foreach (array_keys($schema) as $tableName) {
            if ($this->isTableHidden($tableName) || $this->requests()->hasTableRequest($tableName)) {
                continue;
            }
            $pk = $db->getPrimaryKey($tableName) ?? 'id';
            $this->requests()->addTableRequest($tableName, new NTableRequest([
                'table' => $tableName,
                'primaryKey' => $pk,
                'db' => $db,
            ]));
        }
    }

    /**
     * Point d'extension permettant aux sous-classes d'enregistrer ou personnaliser leurs `NAdminResource`.
     *
     * @return void
     *
     * @example
     * // Surcharger pour appeler $this->registerResource('users', ...).
     *
     * @example
     * // Exécuté automatiquement lors de init() avant l'enregistrement des routes.
     */
    protected function configureResources(): void
    {
    }

    /**
     * Enregistre une ressource personnalisée pour une table donnée.
     *
     * @param string $table Nom de la table SQL.
     * @param NAdminResource $resource Descripteur de ressource.
     * @return static Instance courante.
     *
     * @example
     * $admin->registerResource('users', (new NAdminResource('users'))->setLabel('Membres'));
     *
     * @example
     * $admin->registerResource('logs', (new NAdminResource('logs'))->setReadOnly(true));
     */
    public function registerResource(string $table, NAdminResource $resource): static
    {
        $clean = NStr::trim($table);
        if ($clean !== '') {
            $this->resources[$clean] = $resource;
        }
        return $this;
    }

    /**
     * Retourne la ressource associée à une table, ou `null` si aucune personnalisation n'est enregistrée.
     *
     * @param string $table Nom de la table.
     * @return NAdminResource|null Ressource associée ou `null`.
     *
     * @example
     * $res = $admin->getResource('users');
     *
     * @example
     * $isReadOnly = $admin->getResource('logs')?->isReadOnly() ?? false;
     */
    public function getResource(string $table): ?NAdminResource
    {
        return $this->resources[$table] ?? null;
    }

    /**
     * Vérifie l'authentification sur toutes les routes `{basePath}/api/*` (hors `/api/login`).
     *
     * @param array<string, mixed> $request Requête entrante.
     * @return array<string, mixed>|null Réponse `401` si non autorisé, ou `null` pour continuer.
     *
     * @example
     * // Protège automatiquement les endpoints API NAdmin par jeton Bearer.
     *
     * @example
     * // Peut être redéfinie dans une sous-classe pour brancher une session PHP existante.
     */
    protected function onRequest(array $request): ?array
    {
        $apiEndpoint = $this->basePath . '/api';
        $apiPrefix = $this->basePath . '/api/';
        $loginPath = $this->basePath . '/api/login';
        $accessCodePath = $this->basePath . '/api/access-code';
        $path = (string) ($request['path'] ?? '');

        if ($path !== $apiEndpoint && !str_starts_with($path, $apiPrefix)) {
            return null;
        }
        if ($path === $loginPath) {
            return null;
        }

        $actionType = '';
        if ($path === $apiEndpoint) {
            $body = is_array($request['body'] ?? null) ? $request['body'] : [];
            $rawType = $body['type'] ?? '';
            $actionType = strtoupper(NStr::trim((string) (is_array($rawType) ? ($rawType['type'] ?? '') : $rawType)));
            if ($actionType === 'LOGIN') {
                return null;
            }
        }

        $authUser = $this->authenticate($request);
        if ($authUser === null) {
            return $this->json(['ok' => false, 'code' => 'UNAUTHORIZED', 'error' => 'Authentification requise.'], 401);
        }

        if (!empty($authUser['pending']) && $path !== $accessCodePath && $actionType !== 'VERIFY_ACCESS_CODE') {
            return $this->json(['ok' => false, 'code' => 'ACCESS_CODE_REQUIRED', 'error' => "Code d'accès requis."], 401);
        }

        return null;
    }

    /**
     * Indique si une double vérification par code d'accès est configurée.
     *
     * @return bool `true` si un code d'accès est exigé après le login.
     *
     * @example
     * if ($admin->hasAccessCode()) { /* rediriger vers /access-code *\/ }
     *
     * @example
     * // Redéfinir dans une sous-classe pour activer le code d'accès dynamiquement.
     */
    protected function hasAccessCode(): bool
    {
        return $this->adminAccessCode !== '' || $this->adminAccessCodeHash !== '';
    }

    /**
     * Vérifie le code d'accès saisi après la connexion.
     *
     * @param string $code Code d'accès fourni.
     * @param array<string, mixed> $user Utilisateur issu de la première étape de login.
     * @return bool `true` si le code d'accès est valide.
     *
     * @example
     * // Redéfinir dans une sous-classe pour vérifier un code TOTP ou propre à chaque utilisateur.
     *
     * @example
     * // Par défaut, compare avec admin['accessCode'] ou admin['accessCodeHash'].
     */
    protected function verifyAccessCode(string $code, array $user = []): bool
    {
        $db = $this->db();
        if ($db instanceof NAdminDatabase && !empty($user['has_access_code'])) {
            $row = $this->findAdminInDb((string) ($user['username'] ?? ''));
            $hash = (string) ($row['code_acces'] ?? '');
            return $hash !== '' && NPass::verify($code, $hash);
        }
        if ($this->adminAccessCodeHash !== '') {
            return NPass::verify($code, $this->adminAccessCodeHash);
        }
        if ($this->adminAccessCode !== '') {
            return hash_equals($this->adminAccessCode, $code);
        }
        return false;
    }

    /**
     * Convertit l'instance `NDatabase` en `NAdminDatabase` (qui vérifie/crée les tables à l'ouverture)
     * et initialise le rôle `superadmin` et l'administrateur par défaut si nécessaire.
     *
     * @return void
     *
     * @example
     * // Appelé automatiquement dans init() avant configureResources().
     *
     * @example
     * // Surcharger pour personnaliser l'initialisation des données d'administration.
     */
    protected function ensureAdminDatabase(): void
    {
        if ($this->database === null) {
            return;
        }

        $tablesCfg = is_array($this->options['adminTables'] ?? null) ? $this->options['adminTables'] : [];

        if (!($this->database instanceof NAdminDatabase)) {
            $pdo = $this->database->pdo();
            if ($pdo !== null) {
                $this->setDb(new NAdminDatabase(
                    $this->database->getHost(),
                    $this->database->getDbName(),
                    $this->database->getUserName(),
                    $this->database->getPassword(),
                    ['pdo' => $pdo, 'adminTables' => $tablesCfg]
                ));
            }
        } elseif ($tablesCfg !== []) {
            if (isset($tablesCfg['extraTables']) && is_array($tablesCfg['extraTables'])) {
                foreach ($tablesCfg['extraTables'] as $tableName => $columns) {
                    if (is_string($tableName) && is_array($columns)) {
                        $this->database->registerTable($tableName, $columns);
                    }
                }
            }
            if (($tablesCfg['autoCreate'] ?? true) !== false) {
                $this->database->ensureTables();
            }
        }

        $db = $this->db();
        if ($db instanceof NAdminDatabase && ($tablesCfg['autoCreate'] ?? true) !== false) {
            $this->seedDefaultAdmin($db);
        }
    }

    /**
     * Insère le rôle `superadmin` et l'administrateur initial si la table des admins est vide.
     *
     * @param NAdminDatabase $db Instance `NAdminDatabase`.
     * @return void
     */
    protected function seedDefaultAdmin(NAdminDatabase $db): void
    {
        if (!$db->tableExists('nadmin_roles') || !$db->tableExists('nadmins')) {
            return;
        }

        $roleRow = $db->selectOne('SELECT id FROM nadmin_roles WHERE nom = ? LIMIT 1', ['superadmin']);
        if ($roleRow === null) {
            $roleId = $db->insert('nadmin_roles', [
                'nom' => 'superadmin',
                'description' => 'Super Administrateur',
            ]);
        } else {
            $roleId = $roleRow['id'];
        }

        if ($db->countRows('nadmins') > 0) {
            return;
        }

        $adm = is_array($this->options['admin'] ?? null) ? $this->options['admin'] : [];
        $username = NStr::trim((string) ($adm['username'] ?? $this->adminUsername));
        $passwordHash = (string) ($adm['passwordHash'] ?? $this->adminPasswordHash);
        if ($passwordHash === '' && isset($adm['password']) && (string) $adm['password'] !== '') {
            $passwordHash = NPass::hash((string) $adm['password']);
        }
        if ($username === '' || $passwordHash === '') {
            return;
        }

        $accessCodeHash = (string) ($adm['accessCodeHash'] ?? $this->adminAccessCodeHash);
        if ($accessCodeHash === '' && isset($adm['accessCode']) && (string) $adm['accessCode'] !== '') {
            $accessCodeHash = NPass::hash((string) $adm['accessCode']);
        }

        $now = date('Y-m-d H:i:s');
        $db->insert('nadmins', [
            'nom_utilisateur' => $username,
            'mot_passe' => $passwordHash,
            'code_acces' => $accessCodeHash,
            'nom' => (string) ($adm['nom'] ?? $username),
            'prenom' => (string) ($adm['prenom'] ?? ''),
            'email' => (string) ($adm['email'] ?? ''),
            'telephone' => (string) ($adm['telephone'] ?? ''),
            'photo' => (string) ($adm['photo'] ?? ''),
            'role_id' => (int) $roleId,
            'statut' => 1,
            'derniere_connexion' => $now,
            'date_creation' => $now,
        ]);
    }

    /**
     * Recherche un administrateur actif par son nom d'utilisateur avec son rôle associé.
     *
     * @param string $username Nom d'utilisateur.
     * @return array<string, mixed>|null Enregistrement administrateur ou `null`.
     */
    protected function findAdminInDb(string $username): ?array
    {
        $db = $this->db();
        if (!($db instanceof NAdminDatabase) || !$db->tableExists('nadmins')) {
            return null;
        }

        $sql = 'SELECT a.*, r.nom AS role_nom
                FROM nadmins a
                LEFT JOIN nadmin_roles r ON r.id = a.role_id
                WHERE a.nom_utilisateur = ? AND a.statut = 1
                LIMIT 1';

        return $db->selectOne($sql, [NStr::trim($username)]);
    }

    /**
     * Masque automatiquement `mot_passe` et `code_acces` sur la table `nadmins`.
     *
     * @return void
     */
    protected function protectDefaultAdminResource(): void
    {
        $db = $this->db();
        if (!($db instanceof NAdminDatabase)) {
            return;
        }

        if (!isset($this->resources['nadmins']) && $db->tableExists('nadmins')) {
            $this->registerResource(
                'nadmins',
                (new NAdminResource('nadmins'))
                    ->setLabel('Administrateurs')
                    ->setHiddenFields(['mot_passe', 'code_acces'])
            );
        }
    }

    /**
     * Vérifie les identifiants fournis lors de la connexion `/api/login`.
     *
     * @param string $username Nom d'utilisateur.
     * @param string $password Mot de passe en clair.
     * @return array<string, mixed>|null Profil utilisateur authentifié ou `null` si invalide.
     *
     * @example
     * // Redéfinir dans une sous-classe pour valider depuis la table `users` du projet.
     *
     * @example
     * // Par défaut, compare avec les options admin['username'] et admin['password'] / admin['passwordHash'].
     */
    protected function authenticateCredentials(string $username, string $password): ?array
    {
        $db = $this->db();
        if ($db instanceof NAdminDatabase && $db->tableExists('nadmins')) {
            $row = $this->findAdminInDb($username);
            if ($row === null) {
                return null;
            }
            $hash = (string) ($row['mot_passe'] ?? '');
            if ($hash === '' || !NPass::verify($password, $hash)) {
                return null;
            }
            return [
                'id' => $row['id'] ?? null,
                'username' => (string) $row['nom_utilisateur'],
                'role' => (string) ($row['role_nom'] ?? 'admin'),
                'role_id' => $row['role_id'] ?? null,
                'has_access_code' => !empty($row['code_acces']),
            ];
        }

        if (!NStr::equals($username, $this->adminUsername)) {
            return null;
        }

        if ($this->adminPasswordHash !== '') {
            return NPass::verify($password, $this->adminPasswordHash)
                ? ['username' => $username, 'role' => 'admin']
                : null;
        }

        if ($this->adminPassword !== '' && hash_equals($this->adminPassword, $password)) {
            return ['username' => $username, 'role' => 'admin'];
        }

        return null;
    }

    /**
     * Valide la requête entrante (jeton `Authorization: Bearer ...` ou paramètre `_token`).
     *
     * @param array<string, mixed> $request Requête entrante.
     * @return array<string, mixed>|null Payload authentifié ou `null`.
     *
     * @example
     * // Extrait et vérifie le jeton Bearer signé HMAC.
     *
     * @example
     * // Redéfinir dans une sous-classe pour utiliser $_SESSION.
     */
    protected function authenticate(array $request): ?array
    {
        $token = '';
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if (is_string($authHeader) && preg_match('/^Bearer\s+(.+)$/i', NStr::trim($authHeader), $m)) {
            $token = NStr::trim($m[1]);
        } elseif (isset($request['query']['_token']) && is_string($request['query']['_token'])) {
            $token = NStr::trim($request['query']['_token']);
        }

        if ($token === '') {
            return null;
        }

        return $this->verifyToken($token);
    }

    /**
     * Enregistre toutes les routes REST par défaut de NAdmin.
     *
     * @return void
     *
     * @example
     * // Enregistre /api/login, /api/tables, /api/table/{table}/schema, /api/table/{table}/rows, etc.
     *
     * @example
     * // Appelé automatiquement par init().
     */
    protected function registerDefaultAdminRoutes(): void
    {
        $bp = $this->basePath;

        $this->post("{$bp}/api", function (array $req): array {
            $body = is_array($req['body'] ?? null) ? $req['body'] : [];
            $merged = array_merge($req['query'] ?? [], $body);
            $merged['_httpRequest'] = $req;
            return $this->executeAdminRequest($merged);
        });

        $this->post("{$bp}/api/login", function (array $req): array {
            $body = is_array($req['body'] ?? null) ? $req['body'] : [];
            $username = NStr::trim((string) ($body['username'] ?? ''));
            $password = (string) ($body['password'] ?? '');

            $user = $this->authenticateCredentials($username, $password);
            if ($user === null) {
                return $this->json(['ok' => false, 'code' => 'INVALID_CREDENTIALS', 'error' => 'Identifiants invalides.'], 401);
            }

            if ($this->hasAccessCode() || !empty($user['has_access_code'])) {
                $pendingToken = $this->issueToken(array_merge($user, ['pending' => true]));
                return $this->json([
                    'ok' => true,
                    'accessCodeRequired' => true,
                    'pendingToken' => $pendingToken,
                    'user' => $user,
                ]);
            }

            $token = $this->issueToken($user);
            return $this->json([
                'ok' => true,
                'token' => $token,
                'user' => $user,
            ]);
        });

        $this->post("{$bp}/api/access-code", function (array $req): array {
            $body = is_array($req['body'] ?? null) ? $req['body'] : [];
            $code = (string) ($body['code'] ?? '');
            $user = $this->authenticate($req);
            if ($user === null || !$this->verifyAccessCode($code, $user)) {
                return $this->json(['ok' => false, 'code' => 'INVALID_ACCESS_CODE', 'error' => "Code d'accès invalide."], 401);
            }

            unset($user['pending'], $user['exp']);
            return $this->json([
                'ok' => true,
                'token' => $this->issueToken($user),
                'user' => $user,
            ]);
        });

        $this->get("{$bp}/api/me", function (array $req): array {
            $user = $this->authenticate($req);
            return $this->json(['ok' => true, 'user' => $user]);
        });

        $this->get("{$bp}/api/system", function (): array {
            return $this->json([
                'ok' => true,
                'system' => NSys::toJSON(),
                'database' => [
                    'connected' => $this->db() !== null,
                    'driver' => $this->db()?->getDriver(),
                    'name' => $this->db()?->getDbName(),
                ],
                'logsCount' => count(NLog::getLogs()),
            ]);
        });

        $this->get("{$bp}/api/logs", function (array $req): array {
            $limit = isset($req['query']['limit']) && is_numeric($req['query']['limit'])
                ? (int) $req['query']['limit']
                : 100;
            return $this->json([
                'ok' => true,
                'logs' => NLog::getLogs(['limit' => $limit]),
            ]);
        });

        $this->get("{$bp}/api/tables", function (): array {
            $db = $this->db();
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }

            $schema = $db->generateNSqlFromDatabase();
            $tables = [];

            foreach ($schema as $tableName => $def) {
                if ($this->isTableHidden($tableName)) {
                    continue;
                }
                $resource = $this->getResource($tableName);
                $tables[] = [
                    'name' => $tableName,
                    'label' => $resource?->getLabel() ?? $tableName,
                    'readOnly' => $resource?->isReadOnly() ?? false,
                    'rowCount' => $db->countRows($tableName),
                    'columnCount' => count($def['columns'] ?? []),
                ];
            }

            return $this->json(['ok' => true, 'tables' => $tables]);
        });

        $this->get("{$bp}/api/table/{table}/schema", function (array $req): array {
            $table = (string) ($req['params']['table'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable ou masquée : \"{$table}\"."], 404);
            }

            return $this->json([
                'ok' => true,
                'table' => $table,
                'schema' => $resolved['schema'],
                'resource' => $resolved['resource'],
            ]);
        });

        $this->get("{$bp}/api/table/{table}/rows", function (array $req): array {
            $db = $this->db();
            $table = (string) ($req['params']['table'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($db === null || $resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable : \"{$table}\"."], 404);
            }

            $columns = array_keys($resolved['schema']['columns'] ?? []);
            $hiddenFields = $resolved['resource']['hiddenFields'] ?? [];
            $visibleColumns = array_values(array_diff($columns, $hiddenFields));
            if ($visibleColumns === []) {
                $visibleColumns = $columns;
            }

            $page = max(1, (int) ($req['query']['page'] ?? 1));
            $limit = min(200, max(1, (int) ($req['query']['limit'] ?? 25)));
            $offset = ($page - 1) * $limit;
            $search = NStr::trim((string) ($req['query']['search'] ?? ''));

            $qCols = implode(', ', array_map(fn (string $c): string => $this->quoteSqlIdent($c), $visibleColumns));
            $qTable = $this->quoteSqlIdent($table);
            $params = [];
            $whereSql = '';

            if ($search !== '') {
                $searchCols = $resolved['resource']['searchableFields'] ?? [];
                $validSearchCols = $searchCols !== []
                    ? array_values(array_intersect($searchCols, $columns))
                    : $visibleColumns;

                if ($validSearchCols !== []) {
                    $likes = [];
                    foreach ($validSearchCols as $col) {
                        $likes[] = 'CAST(' . $this->quoteSqlIdent($col) . ' AS TEXT) LIKE ?';
                        $params[] = "%{$search}%";
                    }
                    $whereSql = ' WHERE (' . implode(' OR ', $likes) . ')';
                }
            }

            $countStmt = $db->query("SELECT COUNT(*) FROM {$qTable}{$whereSql}", $params);
            $total = $countStmt !== null ? (int) $countStmt->fetchColumn() : 0;

            $orderBy = '';
            $pk = $db->getPrimaryKey($table);
            $reqSort = NStr::trim((string) ($req['query']['sort'] ?? ''));
            $reqDir = strtoupper(NStr::trim((string) ($req['query']['dir'] ?? 'DESC'))) === 'ASC' ? 'ASC' : 'DESC';
            if ($reqSort !== '' && in_array($reqSort, $columns, true)) {
                $orderBy = ' ORDER BY ' . $this->quoteSqlIdent($reqSort) . " {$reqDir}";
            } elseif ($pk !== null) {
                $orderBy = ' ORDER BY ' . $this->quoteSqlIdent($pk) . ' DESC';
            }

            $rows = $db->select("SELECT {$qCols} FROM {$qTable}{$whereSql}{$orderBy} LIMIT {$limit} OFFSET {$offset}", $params) ?? [];

            return $this->json([
                'ok' => true,
                'table' => $table,
                'primaryKey' => $pk,
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'rows' => $rows,
            ]);
        });

        $this->get("{$bp}/api/table/{table}/row/{id}", function (array $req): array {
            $db = $this->db();
            $table = (string) ($req['params']['table'] ?? '');
            $id = (string) ($req['params']['id'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($db === null || $resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable : \"{$table}\"."], 404);
            }

            $pk = $db->getPrimaryKey($table) ?? 'id';
            $row = $db->selectOne(
                'SELECT * FROM ' . $this->quoteSqlIdent($table) . ' WHERE ' . $this->quoteSqlIdent($pk) . ' = ? LIMIT 1',
                [$id]
            );
            if ($row === null) {
                return $this->json(['ok' => false, 'error' => 'Enregistrement introuvable.'], 404);
            }

            foreach ($resolved['resource']['hiddenFields'] ?? [] as $hf) {
                unset($row[$hf]);
            }

            return $this->json(['ok' => true, 'row' => $row]);
        });

        $this->post("{$bp}/api/table/{table}/row", function (array $req): array {
            $db = $this->db();
            $table = (string) ($req['params']['table'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($db === null || $resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable : \"{$table}\"."], 404);
            }
            if (($resolved['resource']['readOnly'] ?? false) === true) {
                return $this->json(['ok' => false, 'error' => 'Table en lecture seule.'], 403);
            }

            $rawBody = is_array($req['body'] ?? null) ? $req['body'] : [];
            $allowedCols = array_keys($resolved['schema']['columns'] ?? []);
            $payload = array_intersect_key($rawBody, array_flip($allowedCols));

            $resource = $this->getResource($table);
            if ($resource !== null) {
                $payload = $resource->runBeforeSave($payload, true);
            }

            if ($payload === []) {
                return $this->json(['ok' => false, 'error' => 'Aucune colonne valide à insérer.'], 400);
            }

            $insertedId = $db->insert($table, $payload);
            if ($insertedId === 0 || $insertedId === '0') {
                return $this->json(['ok' => false, 'error' => "Échec de création dans \"{$table}\"."], 500);
            }

            if ($resource !== null) {
                $resource->runAfterSave($insertedId, $payload, true);
            }

            NLog::info("NAdmin INSERT {$table}#{$insertedId}", null, 'NAdmin');
            return $this->json(['ok' => true, 'id' => $insertedId]);
        });

        $this->put("{$bp}/api/table/{table}/row/{id}", function (array $req): array {
            $db = $this->db();
            $table = (string) ($req['params']['table'] ?? '');
            $id = (string) ($req['params']['id'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($db === null || $resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable : \"{$table}\"."], 404);
            }
            if (($resolved['resource']['readOnly'] ?? false) === true) {
                return $this->json(['ok' => false, 'error' => 'Table en lecture seule.'], 403);
            }

            $rawBody = is_array($req['body'] ?? null) ? $req['body'] : [];
            $allowedCols = array_keys($resolved['schema']['columns'] ?? []);
            $payload = array_intersect_key($rawBody, array_flip($allowedCols));

            $resource = $this->getResource($table);
            if ($resource !== null) {
                $payload = $resource->runBeforeSave($payload, false);
            }

            if ($payload === []) {
                return $this->json(['ok' => false, 'error' => 'Aucune colonne valide à mettre à jour.'], 400);
            }

            $pk = $db->getPrimaryKey($table) ?? 'id';
            $updated = $db->update($table, $payload, $this->quoteSqlIdent($pk) . ' = ?', [$id]);
            if ($updated === 0) {
                return $this->json(['ok' => false, 'error' => "Échec de mise à jour sur \"{$table}\"."], 500);
            }

            if ($resource !== null) {
                $resource->runAfterSave($id, $payload, false);
            }

            NLog::info("NAdmin UPDATE {$table}#{$id}", null, 'NAdmin');
            return $this->json(['ok' => true, 'updated' => $updated]);
        });

        $this->delete("{$bp}/api/table/{table}/row/{id}", function (array $req): array {
            $db = $this->db();
            $table = (string) ($req['params']['table'] ?? '');
            $id = (string) ($req['params']['id'] ?? '');
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($db === null || $resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable : \"{$table}\"."], 404);
            }
            if (($resolved['resource']['readOnly'] ?? false) === true) {
                return $this->json(['ok' => false, 'error' => 'Table en lecture seule.'], 403);
            }

            $resource = $this->getResource($table);
            if ($resource !== null && !$resource->runBeforeDelete($id)) {
                return $this->json(['ok' => false, 'error' => 'Suppression annulée par la règle métier.'], 403);
            }

            $pk = $db->getPrimaryKey($table) ?? 'id';
            $deleted = $db->delete($table, $this->quoteSqlIdent($pk) . ' = ?', [$id]);
            if ($deleted > 0 && $resource !== null) {
                $resource->runAfterDelete($id);
            }

            NLog::info("NAdmin DELETE {$table}#{$id}", ['deleted' => $deleted], 'NAdmin');
            return $this->json(['ok' => $deleted > 0, 'deleted' => $deleted]);
        });

        $this->post("{$bp}/api/sql", function (array $req): array {
            if (!$this->allowSqlConsole) {
                return $this->json(['ok' => false, 'error' => 'Console SQL désactivée.'], 403);
            }
            $db = $this->db();
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }

            $sql = NStr::trim((string) ($req['body']['sql'] ?? ''));
            $params = is_array($req['body']['params'] ?? null) ? $req['body']['params'] : [];
            if ($sql === '') {
                return $this->json(['ok' => false, 'error' => 'Requête SQL vide.'], 400);
            }

            $measured = NSys::measure('sql', static function () use ($db, $sql, $params): array {
                $upper = strtoupper(ltrim($sql));
                $isSelect = str_starts_with($upper, 'SELECT')
                    || str_starts_with($upper, 'SHOW')
                    || str_starts_with($upper, 'DESCRIBE')
                    || str_starts_with($upper, 'PRAGMA')
                    || str_starts_with($upper, 'EXPLAIN');

                if ($isSelect) {
                    $rows = $db->select($sql, $params);
                    return [
                        'ok' => $rows !== null,
                        'mode' => 'select',
                        'rows' => $rows ?? [],
                        'count' => is_array($rows) ? count($rows) : 0,
                    ];
                }

                $stmt = $db->query($sql, $params);
                return [
                    'ok' => $stmt !== null,
                    'mode' => 'exec',
                    'affectedRows' => $stmt !== null ? $stmt->rowCount() : 0,
                ];
            });

            $res = $measured['result'];
            $res['durationMs'] = $measured['durationMs'];
            return $this->json($res, $res['ok'] ? 200 : 400);
        });

        $this->get("{$bp}/api/export", function (array $req): array {
            $db = $this->db();
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }
            $format = NStr::toLower((string) ($req['query']['format'] ?? 'sqlite'));
            if ($format === 'sqlite') {
                return $this->json(['ok' => true, 'format' => 'sqlite', 'sql' => $db->exporteDataBaseForSqlLite()]);
            }

            $tmpFile = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'nadmin_export_' . bin2hex(random_bytes(4)) . '.sql';
            $db->exporteDataBase($tmpFile);
            $content = @file_get_contents($tmpFile) ?: '';
            @unlink($tmpFile);
            return $this->json(['ok' => true, 'format' => 'sql', 'sql' => $content]);
        });

        $this->post("{$bp}/api/import", function (): array {
            $db = $this->db();
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }
            $uploadDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'nadmin_imports';
            $res = $this->upload($uploadDir, ['allowedExtensions' => ['sql']]);
            if (!($res['ok'] ?? false)) {
                return $this->json($res, 400);
            }
            if (!($res['completed'] ?? false)) {
                return $this->json($res);
            }
            $db->importeDataBase((string) $res['path']);
            @unlink((string) $res['path']);
            return $this->json(['ok' => true, 'imported' => true]);
        });

        $this->get("{$bp}/api/generate", function (array $req): array {
            if (!$this->allowCodeGen) {
                return $this->json(['ok' => false, 'error' => 'Générateur de code désactivé.'], 403);
            }
            $db = $this->db();
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }

            $target = NStr::toLower((string) ($req['query']['target'] ?? 'nsql'));
            if ($target === 'sqlite') {
                return $this->json(['ok' => true, 'target' => 'sqlite', 'tables' => $db->generateSqlLiteFromDatabase()]);
            }
            return $this->json(['ok' => true, 'target' => 'nsql', 'schema' => $db->generateNSqlFromDatabase()]);
        });
    }

    /**
     * Exécute une requête unifiée de type `NRequestManager` reçue en AJAX sur `{basePath}/api`.
     *
     * @param array<string, mixed> $req Paramètres (`type`, `table`, `data`, `id`, `page`, `limit`, `search`, `sql`, etc.).
     * @return array<string, mixed> Réponse HTTP JSON structurée (`status`, `headers`, `body`).
     *
     * @example
     * $res = $admin->executeAdminRequest(['type' => 'TABLES']);
     *
     * @example
     * $res = $admin->executeAdminRequest(['table' => 'users', 'type' => 'GETS', 'page' => 1]);
     */
    public function executeAdminRequest(array $req): array
    {
        $rawType = $req['type'] ?? 'GET';
        $table = (string) ($req['table'] ?? (is_array($rawType) ? ($rawType['table'] ?? '') : ''));
        $type = strtoupper(NStr::trim((string) (is_array($rawType) ? ($rawType['type'] ?? 'GET') : $rawType)));

        $db = $this->db();

        if ($type === 'LOGIN') {
            $username = NStr::trim((string) ($req['username'] ?? ''));
            $password = (string) ($req['password'] ?? '');
            $user = $this->authenticateCredentials($username, $password);
            if ($user === null) {
                return $this->json(['ok' => false, 'code' => 'INVALID_CREDENTIALS', 'error' => 'Identifiants invalides.'], 401);
            }
            if ($this->hasAccessCode() || !empty($user['has_access_code'])) {
                $pendingToken = $this->issueToken(array_merge($user, ['pending' => true]));
                return $this->json([
                    'ok' => true,
                    'accessCodeRequired' => true,
                    'pendingToken' => $pendingToken,
                    'user' => $user,
                ]);
            }
            return $this->json(['ok' => true, 'token' => $this->issueToken($user), 'user' => $user]);
        }

        if ($type === 'VERIFY_ACCESS_CODE') {
            $code = (string) ($req['code'] ?? '');
            $httpReq = is_array($req['_httpRequest'] ?? null) ? $req['_httpRequest'] : $req;
            $user = $this->authenticate($httpReq);
            if ($user === null || !$this->verifyAccessCode($code, $user)) {
                return $this->json(['ok' => false, 'code' => 'INVALID_ACCESS_CODE', 'error' => "Code d'accès invalide."], 401);
            }
            unset($user['pending'], $user['exp']);
            return $this->json(['ok' => true, 'token' => $this->issueToken($user), 'user' => $user]);
        }

        if ($type === 'SYSTEM') {
            return $this->json([
                'ok' => true,
                'system' => NSys::toJSON(),
                'database' => [
                    'connected' => $db !== null,
                    'driver' => $db?->getDriver(),
                    'name' => $db?->getDbName(),
                ],
                'logsCount' => count(NLog::getLogs()),
            ]);
        }

        if ($type === 'LOGS') {
            $limit = isset($req['limit']) && is_numeric($req['limit']) ? (int) $req['limit'] : 100;
            return $this->json(['ok' => true, 'logs' => NLog::getLogs(['limit' => $limit])]);
        }

        if ($type === 'TABLES') {
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }
            $schema = $db->generateNSqlFromDatabase();
            $tables = [];
            foreach ($schema as $tableName => $def) {
                if ($this->isTableHidden($tableName)) {
                    continue;
                }
                $resource = $this->getResource($tableName);
                $tables[] = [
                    'name' => $tableName,
                    'label' => $resource?->getLabel() ?? $tableName,
                    'readOnly' => $resource?->isReadOnly() ?? false,
                    'rowCount' => $db->countRows($tableName),
                    'columnCount' => count($def['columns'] ?? []),
                ];
            }
            return $this->json(['ok' => true, 'tables' => $tables]);
        }

        if ($type === 'SCHEMA') {
            $resolved = $this->resolveAllowedTableSchema($table);
            if ($resolved === null) {
                return $this->json(['ok' => false, 'error' => "Table introuvable ou masquée : \"{$table}\"."], 404);
            }
            return $this->json(['ok' => true, 'table' => $table, 'schema' => $resolved['schema'], 'resource' => $resolved['resource']]);
        }

        if ($type === 'SQL') {
            if (!$this->allowSqlConsole) {
                return $this->json(['ok' => false, 'error' => 'Console SQL désactivée.'], 403);
            }
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }
            $sql = NStr::trim((string) ($req['sql'] ?? ''));
            $params = is_array($req['params'] ?? null) ? $req['params'] : [];
            if ($sql === '') {
                return $this->json(['ok' => false, 'error' => 'Requête SQL vide.'], 400);
            }
            $upper = strtoupper(ltrim($sql));
            $isSelect = str_starts_with($upper, 'SELECT') || str_starts_with($upper, 'SHOW')
                || str_starts_with($upper, 'DESCRIBE') || str_starts_with($upper, 'PRAGMA') || str_starts_with($upper, 'EXPLAIN');
            if ($isSelect) {
                $rows = $db->select($sql, $params);
                return $this->json(['ok' => $rows !== null, 'mode' => 'select', 'rows' => $rows ?? [], 'count' => is_array($rows) ? count($rows) : 0], $rows !== null ? 200 : 400);
            }
            $stmt = $db->query($sql, $params);
            return $this->json(['ok' => $stmt !== null, 'mode' => 'exec', 'affectedRows' => $stmt !== null ? $stmt->rowCount() : 0], $stmt !== null ? 200 : 400);
        }

        if ($type === 'GENERATE') {
            if (!$this->allowCodeGen) {
                return $this->json(['ok' => false, 'error' => 'Générateur de code désactivé.'], 403);
            }
            if ($db === null) {
                return $this->json(['ok' => false, 'error' => 'Aucune base de données configurée.'], 500);
            }
            $target = NStr::toLower((string) ($req['target'] ?? 'nsql'));
            if ($target === 'sqlite') {
                return $this->json(['ok' => true, 'target' => 'sqlite', 'tables' => $db->generateSqlLiteFromDatabase()]);
            }
            return $this->json(['ok' => true, 'target' => 'nsql', 'schema' => $db->generateNSqlFromDatabase()]);
        }

        // Routage CRUD des tables via NRequestManager ($this->requests())
        $resolved = $this->resolveAllowedTableSchema($table);
        if ($db === null || $resolved === null) {
            return $this->json(['ok' => false, 'error' => "Table introuvable ou masquée : \"{$table}\"."], 404);
        }

        if (!$this->requests()->hasTableRequest($table)) {
            $pk = $db->getPrimaryKey($table) ?? 'id';
            $this->requests()->addTableRequest($table, new NTableRequest([
                'table' => $table,
                'primaryKey' => $pk,
                'db' => $db,
            ]));
        }

        $resource = $this->getResource($table);
        $allowedCols = array_keys($resolved['schema']['columns'] ?? []);
        $hiddenFields = $resolved['resource']['hiddenFields'] ?? [];
        $pk = $db->getPrimaryKey($table) ?? 'id';

        if (in_array($type, ['INSERT', 'POST', 'CREATE', 'UPDATE', 'PUT', 'PATCH', 'DELETE', 'REMOVE'], true)
            && ($resolved['resource']['readOnly'] ?? false) === true) {
            return $this->json(['ok' => false, 'error' => 'Table en lecture seule.'], 403);
        }

        if (in_array($type, ['INSERT', 'POST', 'CREATE'], true)) {
            $rawData = is_array($req['data'] ?? null) ? $req['data'] : [];
            $payload = array_intersect_key($rawData, array_flip($allowedCols));
            if ($resource !== null) {
                $payload = $resource->runBeforeSave($payload, true);
            }
            $res = $this->requests()->execute(['table' => $table, 'type' => 'INSERT', 'data' => $payload]);
            if (($res['ok'] ?? false) && $resource !== null) {
                $resource->runAfterSave($res['id'], $payload, true);
            }
            return $this->json($res, ($res['ok'] ?? false) ? 200 : 400);
        }

        if (in_array($type, ['UPDATE', 'PUT', 'PATCH'], true)) {
            $rawData = is_array($req['data'] ?? null) ? $req['data'] : [];
            $payload = array_intersect_key($rawData, array_flip($allowedCols));
            if ($resource !== null) {
                $payload = $resource->runBeforeSave($payload, false);
            }
            $id = $req['id'] ?? ($req[$pk] ?? null);
            $res = $this->requests()->execute(['table' => $table, 'type' => 'UPDATE', 'id' => $id, 'data' => $payload]);
            if (($res['ok'] ?? false) && $resource !== null) {
                $resource->runAfterSave((string) $id, $payload, false);
            }
            return $this->json($res, ($res['ok'] ?? false) ? 200 : 400);
        }

        if (in_array($type, ['DELETE', 'REMOVE'], true)) {
            $id = $req['id'] ?? ($req[$pk] ?? null);
            if ($resource !== null && !$resource->runBeforeDelete((string) $id)) {
                return $this->json(['ok' => false, 'error' => 'Suppression annulée par la règle métier.'], 403);
            }
            $res = $this->requests()->execute(['table' => $table, 'type' => 'DELETE', 'id' => $id]);
            if (($res['ok'] ?? false) && $resource !== null) {
                $resource->runAfterDelete((string) $id);
            }
            return $this->json($res, ($res['ok'] ?? false) ? 200 : 400);
        }

        if (in_array($type, ['GETS', 'LIST', 'SELECT'], true)) {
            $page = max(1, (int) ($req['page'] ?? 1));
            $limit = min(200, max(1, (int) ($req['limit'] ?? 25)));
            $offset = ($page - 1) * $limit;
            $search = NStr::trim((string) ($req['search'] ?? ''));

            $where = '';
            $params = [];
            if ($search !== '') {
                $searchCols = $resolved['resource']['searchableFields'] ?? [];
                $visibleColumns = array_values(array_diff($allowedCols, $hiddenFields)) ?: $allowedCols;
                $validSearchCols = $searchCols !== [] ? array_values(array_intersect($searchCols, $allowedCols)) : $visibleColumns;
                if ($validSearchCols !== []) {
                    $likes = [];
                    foreach ($validSearchCols as $col) {
                        $likes[] = 'CAST(' . $this->quoteSqlIdent($col) . ' AS TEXT) LIKE ?';
                        $params[] = "%{$search}%";
                    }
                    $where = '(' . implode(' OR ', $likes) . ')';
                }
            }

            $listRes = $this->requests()->execute([
                'table' => $table,
                'type' => 'GETS',
                'where' => $where,
                'params' => $params,
                'orderBy' => $this->quoteSqlIdent($pk) . ' DESC',
                'limit' => $limit,
                'offset' => $offset,
            ]);
            $total = $this->requests()->execute(['table' => $table, 'type' => 'COUNT', 'where' => $where, 'params' => $params]);
            $rows = array_map(static function (array $row) use ($hiddenFields): array {
                foreach ($hiddenFields as $hf) {
                    unset($row[$hf]);
                }
                return $row;
            }, $listRes['dataList'] ?? []);

            return $this->json([
                'ok' => true,
                'table' => $table,
                'primaryKey' => $pk,
                'page' => $page,
                'limit' => $limit,
                'total' => (int) $total,
                'rows' => $rows,
            ]);
        }

        if ($type === 'GET') {
            $row = $this->requests()->execute($req);
            if (is_array($row)) {
                foreach ($hiddenFields as $hf) {
                    unset($row[$hf]);
                }
            }
            return $this->json(['ok' => $row !== null, 'row' => $row], $row !== null ? 200 : 404);
        }

        return $this->json(['ok' => false, 'error' => "Action non prise en charge : \"{$type}\"."], 400);
    }

    /**
     * Génère un jeton d'authentification signé HMAC-SHA256.
     *
     * @param array<string, mixed> $payload Données utilisateur à embarquer.
     * @return string Jeton encodé (`base64url.signature`).
     *
     * @example
     * $token = $admin->issueToken(['username' => 'admin', 'role' => 'admin']);
     *
     * @example
     * $valid = $admin->verifyToken($token);
     */
    public function issueToken(array $payload): string
    {
        $data = array_merge($payload, ['exp' => time() + $this->tokenTtlSeconds]);
        $encoded = rtrim(strtr(base64_encode(NJson::stringify($data)), '+/', '-_'), '=');
        $sig = hash_hmac('sha256', $encoded, $this->tokenSecret);
        return "{$encoded}.{$sig}";
    }

    /**
     * Vérifie la signature et l'expiration d'un jeton émis par `issueToken()`.
     *
     * @param string $token Jeton à vérifier.
     * @return array<string, mixed>|null Payload décodé ou `null` si invalide/expiré.
     *
     * @example
     * $user = $admin->verifyToken($token);
     *
     * @example
     * if ($admin->verifyToken($token) === null) { return 401; }
     */
    public function verifyToken(string $token): ?array
    {
        $parts = explode('.', $token, 2);
        if (count($parts) !== 2) {
            return null;
        }
        [$encoded, $sig] = $parts;
        $expected = hash_hmac('sha256', $encoded, $this->tokenSecret);
        if (!hash_equals($expected, $sig)) {
            return null;
        }

        $b64 = strtr($encoded, '-_', '+/');
        $raw = base64_decode($b64, true);
        if ($raw === false) {
            return null;
        }
        $data = NJson::parse($raw, null);
        if (!is_array($data) || !isset($data['exp']) || (int) $data['exp'] < time()) {
            return null;
        }

        return $data;
    }

    /**
     * Indique si une table est masquée via `hiddenTables` ou `NAdminResource::isHidden()`.
     *
     * @param string $table Nom de la table.
     * @return bool `true` si masquée.
     *
     * @example
     * // Retourne true si la table figure dans hiddenTables ou resource->isHidden().
     *
     * @example
     * // Retourne false pour les tables visibles dans l'explorateur.
     */
    private function isTableHidden(string $table): bool
    {
        if (in_array($table, $this->hiddenTables, true)) {
            return true;
        }
        return $this->getResource($table)?->isHidden() ?? false;
    }

    /**
     * Résout et fusionne le schéma SQL réel d'une table avec sa `NAdminResource` éventuelle.
     *
     * @param string $table Nom de la table.
     * @return array{schema: array<string, mixed>, resource: array<string, mixed>}|null Schéma + métadonnées ou `null`.
     *
     * @example
     * // Retourne null si la table n'existe pas ou est masquée.
     *
     * @example
     * // Retourne le schéma NSql et les métadonnées NAdminResource fusionnées.
     */
    private function resolveAllowedTableSchema(string $table): ?array
    {
        $db = $this->db();
        if ($db === null || NStr::trim($table) === '' || $this->isTableHidden($table)) {
            return null;
        }

        $allSchemas = $db->generateNSqlFromDatabase();
        if (!isset($allSchemas[$table])) {
            return null;
        }

        $schema = $allSchemas[$table];
        $resource = $this->getResource($table);
        $resourceArr = $resource !== null
            ? $resource->toArray()
            : (new NAdminResource($table))->toArray();

        $fieldsMeta = $resourceArr['fields'] ?? [];
        foreach ($fieldsMeta as $field => $meta) {
            if (isset($schema['columns'][$field]) && is_array($meta)) {
                $schema['columns'][$field] = array_merge($schema['columns'][$field], $meta);
            }
        }

        return [
            'schema' => $schema,
            'resource' => $resourceArr,
        ];
    }

    /**
     * Protège un identifiant SQL par backticks après validation contre le schéma.
     *
     * @param string $identifier Nom de table ou de colonne.
     * @return string Identifiant échappé.
     *
     * @example
     * // 'users' -> '`users`'
     *
     * @example
     * // 'email' -> '`email`'
     */
    private function quoteSqlIdent(string $identifier): string
    {
        return '`' . str_replace('`', '``', NStr::trim($identifier)) . '`';
    }
}
