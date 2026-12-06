<?php

namespace NLib\Admin\Database;

use NLib\Database\NDatabase;
use NLib\Utils\NStr;

/**
 * Extension de `NDatabase` dédiée à NAdmin.
 *
 * Vérifie l'existence des tables indispensables d'administration par défaut
 * (`nadmins`, `nadmin_roles`, `nadmin_role_tables`, `nadmin_role_rows`) ainsi que toute table
 * personnalisée déclarée par le développeur, et les crée automatiquement dès l'ouverture
 * de la base de données.
 *
 * @example
 * $db = new NAdminDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
 *
 * @example
 * $db = new NAdminDatabase(null, null, null, null, [
 *     'dsn' => 'sqlite::memory:',
 *     'adminTables' => [
 *         'extraTables' => ['nadmin_logs' => ['id' => 'pk', 'action' => 'varchar(255)']],
 *     ],
 * ]);
 */
class NAdminDatabase extends NDatabase
{
    /**
     * @var array<string, array<string, string>>
     */
    protected array $extraTables = [];

    /**
     * Ouvre la base de données via `NDatabase`, puis vérifie et crée les tables manquantes.
     *
     * @param string|null $host Hôte de la base de données.
     * @param string|null $dbname Nom de la base de données.
     * @param string|null $username Nom d'utilisateur.
     * @param string|null $password Mot de passe.
     * @param array<string, mixed> $options Options PDO / DSN / `adminTables`.
     *
     * @example
     * $db = new NAdminDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
     *
     * @example
     * $db = new NAdminDatabase('127.0.0.1', 'app', 'root', '', ['adminTables' => ['autoCreate' => true]]);
     */
    public function __construct(
        ?string $host = null,
        ?string $dbname = null,
        ?string $username = null,
        ?string $password = null,
        array $options = []
    ) {
        parent::__construct($host, $dbname, $username, $password, $options);

        $tablesCfg = is_array($options['adminTables'] ?? null) ? $options['adminTables'] : [];
        if (isset($tablesCfg['extraTables']) && is_array($tablesCfg['extraTables'])) {
            foreach ($tablesCfg['extraTables'] as $tableName => $columns) {
                if (is_string($tableName) && is_array($columns)) {
                    $this->registerTable($tableName, $columns);
                }
            }
        }

        if (($tablesCfg['autoCreate'] ?? true) !== false && $this->pdo() !== null) {
            $this->ensureTables();
        }
    }

    /**
     * Enregistre une table personnalisée à vérifier et créer avec `ensureTables()`.
     *
     * @param string $tableName Nom de la table.
     * @param array<string, string> $columns Colonnes (`nom => type`).
     * @return static Instance courante.
     *
     * @example
     * $db->registerTable('nadmin_logs', ['id' => 'pk', 'action' => 'varchar(255)', 'created_at' => 'datetime']);
     *
     * @example
     * $db->registerTable('nadmin_settings', ['id' => 'pk', 'cle' => 'varchar(191)', 'valeur' => 'text']);
     */
    public function registerTable(string $tableName, array $columns): static
    {
        $clean = NStr::trim($tableName);
        if ($clean !== '' && $columns !== []) {
            $this->extraTables[$clean] = $columns;
        }
        return $this;
    }

    /**
     * Vérifie si une table existe dans la base de données courante.
     *
     * @param string $tableName Nom de la table à vérifier.
     * @return bool `true` si la table existe.
     *
     * @example
     * if (!$db->tableExists('nadmins')) { $db->ensureTables(); }
     *
     * @example
     * $exists = $db->tableExists('nadmin_roles');
     */
    public function tableExists(string $tableName): bool
    {
        if ($this->pdo() === null || NStr::trim($tableName) === '') {
            return false;
        }

        $driver = strtolower((string) $this->getDriver());
        if ($driver === 'sqlite') {
            $row = $this->selectOne(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
                [$tableName]
            );
            return $row !== null;
        }

        if ($driver === 'mysql') {
            $row = $this->selectOne('SHOW TABLES LIKE ?', [$tableName]);
            return $row !== null;
        }

        if ($driver === 'pgsql') {
            $row = $this->selectOne(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?",
                [$tableName]
            );
            return $row !== null;
        }

        return $this->getTableFields($tableName) !== null;
    }

    /**
     * Retourne les définitions des tables par défaut et personnalisées.
     *
     * @return array<string, array<string, string>> Dictionnaire `table => [colonne => type]`.
     *
     * @example
     * $defs = $db->getTablesDefinition();
     *
     * @example
     * // Surcharger dans une sous-classe pour ajouter des colonnes ou de nouvelles tables.
     */
    protected function getTablesDefinition(): array
    {
        $tables = [
            'nadmins' => [
                'id' => 'pk',
                'nom_utilisateur' => 'varchar(200)',
                'mot_passe' => 'varchar(255)',
                'code_acces' => 'varchar(255)',
                'nom' => 'varchar(200)',
                'prenom' => 'varchar(200)',
                'email' => 'varchar(200)',
                'telephone' => 'varchar(100)',
                'photo' => 'varchar(255)',
                'role_id' => 'int',
                'statut' => 'int',
                'derniere_connexion' => 'datetime',
                'date_creation' => 'datetime',
            ],
            'nadmin_roles' => [
                'id' => 'pk',
                'nom' => 'varchar(200)',
                'description' => 'text',
            ],
            'nadmin_role_tables' => [
                'id' => 'pk',
                'admin_role_id' => 'int',
                'table_name' => 'varchar(100)',
                'lecture' => 'int',
                'ajout' => 'int',
                'modification' => 'int',
                'suppression' => 'int',
                'total' => 'int',
            ],
            'nadmin_role_rows' => [
                'id' => 'pk',
                'admin_role_table_id' => 'int',
                'id_row' => 'int',
                'lecture' => 'int',
                'modification' => 'int',
                'suppression' => 'int',
            ],
        ];

        foreach ($this->extraTables as $tableName => $columns) {
            $tables[$tableName] = $columns;
        }

        return $tables;
    }

    /**
     * Vérifie l'existence de chaque table définie et crée celles qui n'existent pas.
     *
     * @return void
     *
     * @example
     * $db->ensureTables();
     *
     * @example
     * $db->registerTable('nadmin_audit', ['id' => 'pk', 'action' => 'varchar(255)'])->ensureTables();
     */
    public function ensureTables(): void
    {
        if ($this->pdo() === null) {
            return;
        }

        $driver = strtolower((string) $this->getDriver());
        foreach ($this->getTablesDefinition() as $tableName => $columns) {
            if ($this->tableExists($tableName)) {
                continue;
            }
            $sql = $this->buildCreateTableSql($tableName, $columns, $driver);
            $this->query($sql);
        }
    }

    /**
     * Génère la requête `CREATE TABLE IF NOT EXISTS` adaptée au pilote PDO actif.
     *
     * @param string $tableName Nom de la table.
     * @param array<string, string> $columns Définition des colonnes.
     * @param string $driver Nom du pilote PDO (`sqlite`, `mysql`, `pgsql`).
     * @return string Requête SQL DDL.
     */
    protected function buildCreateTableSql(string $tableName, array $columns, string $driver): string
    {
        $defs = [];
        foreach ($columns as $colName => $type) {
            $defs[] = "`{$colName}` " . $this->mapColumnType($type, $driver);
        }

        $body = implode(', ', $defs);
        if ($driver === 'mysql') {
            return "CREATE TABLE IF NOT EXISTS `{$tableName}` ({$body}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci";
        }
        return "CREATE TABLE IF NOT EXISTS `{$tableName}` ({$body})";
    }

    /**
     * Convertit un type de colonne abstrait vers le type SQL du pilote cible.
     *
     * @param string $type Type (`pk`, `int`, `text`, `datetime`, `varchar(N)`, ou définition SQL directe).
     * @param string $driver Nom du pilote PDO.
     * @return string Définition SQL de colonne.
     */
    protected function mapColumnType(string $type, string $driver): string
    {
        if ($type === 'pk') {
            return match ($driver) {
                'sqlite' => 'INTEGER PRIMARY KEY AUTOINCREMENT',
                'pgsql' => 'SERIAL PRIMARY KEY',
                default => 'int NOT NULL AUTO_INCREMENT PRIMARY KEY',
            };
        }
        if ($type === 'int') {
            return $driver === 'sqlite' ? 'INTEGER NOT NULL DEFAULT 0' : 'int NOT NULL';
        }
        if ($type === 'text') {
            return 'TEXT NOT NULL';
        }
        if ($type === 'datetime') {
            return $driver === 'pgsql' ? 'TIMESTAMP NOT NULL' : 'datetime NOT NULL';
        }
        if (preg_match('/^varchar\(\d+\)$/i', $type)) {
            return "{$type} NOT NULL";
        }
        return $type;
    }
}
