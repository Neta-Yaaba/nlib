<?php

namespace NLib\Database;

use NLib\Config\NConfig;
use NLib\Log\NLog;
use NLib\Utils\NStr;
use PDO;
use PDOException;
use PDOStatement;
use RuntimeException;
use Throwable;

/**
 * Gestionnaire instanciable de base de données basé sur PDO.
 *
 * Fournit la connexion (MySQL ou DSN personnalisé/PDO), l'exécution de requêtes préparées,
 * les opérations CRUD, l'inspection de schéma, l'export/import SQL et la génération de
 * définitions SQLite, NSql et constantes multi-langages.
 *
 * @example
 * $db = new NDatabase('localhost', 'testdb', 'username', 'password');
 * $results = $db->select('SELECT * FROM users WHERE active = ?', [1]);
 *
 * @example
 * $db = new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
 * $db->query('CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT)');
 * $id = $db->insert('items', ['name' => 'Test']);
 */
class NDatabase
{
    private ?PDO $pdo = null;
    private ?string $host = null;
    private ?string $dbname = null;
    private ?string $username = null;
    private ?string $password = null;

    /**
     * Initialise la connexion à la base de données via PDO.
     *
     * @param string|null $host Hôte de la base de données (ou valeur `dbHost` de `NConfig`).
     * @param string|null $dbname Nom de la base de données (ou valeur `dbName` de `NConfig`).
     * @param string|null $username Nom d'utilisateur (ou valeur `dbUser` de `NConfig`).
     * @param string|null $password Mot de passe (ou valeur `dbPass` de `NConfig`).
     * @param array<string, mixed> $options Options (`pdo`, `dsn`, `pdoOptions`).
     * @throws RuntimeException Si la connexion à la base de données échoue.
     *
     * @example
     * $db = new NDatabase('localhost', 'testdb', 'root', 'secret');
     *
     * @example
     * $db = new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
     */
    public function __construct(
        ?string $host = null,
        ?string $dbname = null,
        ?string $username = null,
        ?string $password = null,
        array $options = []
    ) {
        if (isset($options['pdo']) && $options['pdo'] instanceof PDO) {
            $this->pdo = $options['pdo'];
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $this->host = $host;
            $this->dbname = $dbname;
            $this->username = $username;
            $this->password = $password;
            return;
        }

        if (isset($options['dsn']) && is_string($options['dsn']) && NStr::trim($options['dsn']) !== '') {
            try {
                $pdoOptions = is_array($options['pdoOptions'] ?? null) ? $options['pdoOptions'] : [];
                $this->pdo = new PDO(NStr::trim($options['dsn']), $username, $password, $pdoOptions);
                $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                $this->host = $host;
                $this->dbname = $dbname;
                $this->username = $username;
                $this->password = $password;
            } catch (PDOException $e) {
                NLog::error('Erreur de connexion à la base de données : ' . $e->getMessage(), $e, 'NDatabase');
                throw new RuntimeException('Erreur de connexion à la base de données : ' . $e->getMessage(), 0, $e);
            }
            return;
        }

        if ($host === null && $dbname === null && $username === null && $password === null) {
            $host = NConfig::getString('dbHost', '');
            $dbname = NConfig::getString('dbName', '');
            $username = NConfig::getString('dbUser', '');
            $password = NConfig::getString('dbPass', '');
        }

        if ($host !== null && $host !== '' && $username !== null && $username !== '') {
            $dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";
            try {
                $pdoOptions = [
                    PDO::MYSQL_ATTR_INIT_COMMAND => 'SET NAMES utf8mb4',
                ];
                if (isset($options['pdoOptions']) && is_array($options['pdoOptions'])) {
                    $pdoOptions = $options['pdoOptions'] + $pdoOptions;
                }
                $this->pdo = new PDO($dsn, $username, $password ?? '', $pdoOptions);
                $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
                $this->host = $host;
                $this->dbname = $dbname;
                $this->username = $username;
                $this->password = $password;
            } catch (PDOException $e) {
                NLog::error('Erreur de connexion à la base de données : ' . $e->getMessage(), $e, 'NDatabase');
                throw new RuntimeException('Erreur de connexion à la base de données : ' . $e->getMessage(), 0, $e);
            }
        }
    }

    /**
     * Retourne l'instance PDO sous-jacente.
     *
     * @return PDO|null Instance PDO ou `null` si non connectée.
     *
     * @example
     * $pdo = $db->pdo();
     *
     * @example
     * $driver = $db->pdo()?->getAttribute(PDO::ATTR_DRIVER_NAME);
     */
    public function pdo(): ?PDO
    {
        return $this->pdo;
    }

    /**
     * Retourne l'hôte configuré pour la connexion.
     *
     * @return string|null Hôte de la base de données.
     *
     * @example
     * $host = $db->getHost();
     *
     * @example
     * $db = new NDatabase('127.0.0.1', 'app', 'user', 'pass');
     * $host = $db->getHost(); // '127.0.0.1'
     */
    public function getHost(): ?string
    {
        return $this->host;
    }

    /**
     * Retourne le nom de la base de données configurée.
     *
     * @return string|null Nom de la base de données.
     *
     * @example
     * $name = $db->getDbName();
     *
     * @example
     * $db = new NDatabase('localhost', 'testdb', 'user', 'pass');
     * $name = $db->getDbName(); // 'testdb'
     */
    public function getDbName(): ?string
    {
        return $this->dbname;
    }

    /**
     * Retourne le nom d'utilisateur configuré pour la connexion.
     *
     * @return string|null Nom d'utilisateur.
     *
     * @example
     * $user = $db->getUserName();
     *
     * @example
     * $db = new NDatabase('localhost', 'testdb', 'admin', 'pass');
     * $user = $db->getUserName(); // 'admin'
     */
    public function getUserName(): ?string
    {
        return $this->username;
    }

    /**
     * Retourne le mot de passe configuré pour la connexion.
     *
     * @return string|null Mot de passe.
     *
     * @example
     * $pass = $db->getPassword();
     *
     * @example
     * $db = new NDatabase('localhost', 'testdb', 'admin', 'secret');
     * $pass = $db->getPassword(); // 'secret'
     */
    public function getPassword(): ?string
    {
        return $this->password;
    }

    /**
     * Retourne le nom du pilote PDO actif (`mysql`, `sqlite`, etc.).
     *
     * @return string|null Nom du pilote ou `null` si non connecté.
     *
     * @example
     * $driver = $db->getDriver(); // 'mysql' ou 'sqlite'
     *
     * @example
     * if ($db->getDriver() === 'sqlite') { $db->countRows('users'); }
     */
    public function getDriver(): ?string
    {
        if ($this->pdo === null) {
            return null;
        }
        $driver = $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        return is_string($driver) ? $driver : null;
    }

    /**
     * Démarre une transaction PDO.
     *
     * @return bool `true` si la transaction a démarré, sinon `false`.
     *
     * @example
     * $db->beginTransaction();
     * $db->insert('users', ['name' => 'Alice']);
     * $db->commit();
     *
     * @example
     * if ($db->beginTransaction()) { $db->insert('users', ['name' => 'Bob']); }
     */
    public function beginTransaction(): bool
    {
        return $this->pdo !== null && $this->pdo->beginTransaction();
    }

    /**
     * Valide la transaction PDO active.
     *
     * @return bool `true` si validée, sinon `false`.
     *
     * @example
     * $db->beginTransaction();
     * $db->commit();
     *
     * @example
     * if ($db->inTransaction()) { $db->commit(); }
     */
    public function commit(): bool
    {
        return $this->pdo !== null && $this->pdo->inTransaction() && $this->pdo->commit();
    }

    /**
     * Annule la transaction PDO active.
     *
     * @return bool `true` si annulée, sinon `false`.
     *
     * @example
     * $db->beginTransaction();
     * $db->rollBack();
     *
     * @example
     * if ($db->inTransaction()) { $db->rollBack(); }
     */
    public function rollBack(): bool
    {
        return $this->pdo !== null && $this->pdo->inTransaction() && $this->pdo->rollBack();
    }

    /**
     * Indique si une transaction PDO est actuellement active.
     *
     * @return bool `true` si une transaction est en cours, sinon `false`.
     *
     * @example
     * $active = $db->inTransaction();
     *
     * @example
     * $db->beginTransaction();
     * $active = $db->inTransaction(); // true
     */
    public function inTransaction(): bool
    {
        return $this->pdo !== null && $this->pdo->inTransaction();
    }

    /**
     * Exécute une requête SQL préparée avec des paramètres.
     *
     * @param string $sql Requête SQL à exécuter (`?` ou `:param`).
     * @param array<int|string, mixed> $params Paramètres de la requête préparée.
     * @return PDOStatement|null Résultat `PDOStatement`, ou `null` en cas d'erreur.
     *
     * @example
     * $stmt = $db->query('SELECT * FROM users WHERE id = ?', [1]);
     *
     * @example
     * $stmt = $db->query('UPDATE users SET active = :active WHERE id = :id', ['active' => 1, 'id' => 5]);
     */
    public function query(string $sql, array $params = []): ?PDOStatement
    {
        if ($this->pdo === null) {
            return null;
        }

        try {
            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($params);
            return $stmt;
        } catch (PDOException $e) {
            NLog::error('Erreur SQL : ' . $e->getMessage(), ['sql' => $sql, 'code' => $e->getCode()], 'NDatabase');
            return null;
        }
    }

    /**
     * Exécute une requête SQL de sélection et retourne toutes les lignes sous forme de tableau associatif.
     *
     * @param string $sql Requête SQL de sélection.
     * @param array<int|string, mixed> $params Paramètres de la requête.
     * @return array<int, array<string, mixed>>|null Liste des lignes ou `null` en cas d'erreur.
     *
     * @example
     * $users = $db->select('SELECT * FROM users WHERE age > :age', ['age' => 30]);
     *
     * @example
     * $items = $db->select('SELECT id, label FROM items');
     */
    public function select(string $sql, array $params = []): ?array
    {
        $stmt = $this->query($sql, $params);
        if ($stmt === null) {
            return null;
        }

        try {
            return $stmt->fetchAll(PDO::FETCH_ASSOC);
        } catch (PDOException $e) {
            NLog::error('Erreur select : ' . $e->getMessage(), ['sql' => $sql], 'NDatabase');
            return null;
        }
    }

    /**
     * Exécute une requête de sélection et retourne les résultats regroupés par colonne.
     *
     * Retourne un tableau linéaire si une seule colonne est sélectionnée, ou un tableau
     * associatif `[nomColonne => [...valeurs]]` si plusieurs colonnes sont sélectionnées.
     *
     * @param string $sql Requête SQL de sélection.
     * @param array<int|string, mixed> $params Paramètres de la requête.
     * @return array<int|string, mixed>|null Liste linéaire, tableau par colonne ou `null` si vide/erreur.
     *
     * @example
     * $ids = $db->selectAsList('SELECT id FROM users'); // [1, 2, 3]
     *
     * @example
     * $cols = $db->selectAsList('SELECT id, email FROM users'); // ['id' => [1, 2], 'email' => ['a@b.c', 'd@e.f']]
     */
    public function selectAsList(string $sql, array $params = []): ?array
    {
        $rows = $this->select($sql, $params);
        if (!is_array($rows) || count($rows) === 0) {
            return null;
        }

        $listKeys = array_keys($rows[0]);
        if (count($listKeys) === 1) {
            return array_column($rows, $listKeys[0]);
        }

        $result = [];
        foreach ($listKeys as $key) {
            $result[$key] = array_column($rows, $key);
        }

        return $result;
    }

    /**
     * Exécute une requête de sélection et retourne la première ligne trouvée.
     *
     * @param string $sql Requête SQL de sélection.
     * @param array<int|string, mixed> $params Paramètres de la requête.
     * @return array<string, mixed>|null Première ligne associative ou `null` si absente.
     *
     * @example
     * $user = $db->selectOne('SELECT * FROM users WHERE id = :id', ['id' => 1]);
     *
     * @example
     * $row = $db->selectOne('SELECT * FROM settings WHERE key_name = ?', ['site_name']);
     */
    public function selectOne(string $sql, array $params = []): ?array
    {
        $stmt = $this->query($sql, $params);
        if ($stmt === null) {
            return null;
        }

        try {
            $result = $stmt->fetch(PDO::FETCH_ASSOC);
            return is_array($result) ? $result : null;
        } catch (PDOException $e) {
            NLog::error('Erreur selectOne : ' . $e->getMessage(), ['sql' => $sql], 'NDatabase');
            return null;
        }
    }

    /**
     * Récupère toutes les lignes d'une table spécifiée.
     *
     * @param string $tableName Nom de la table.
     * @return array<int, array<string, mixed>>|null Lignes de la table ou `null` en cas d'erreur.
     *
     * @example
     * $users = $db->selectAll('users');
     *
     * @example
     * $events = $db->selectAll('nevent');
     */
    public function selectAll(string $tableName): ?array
    {
        return $this->select('SELECT * FROM ' . $this->quoteIdentifier($tableName));
    }

    /**
     * Compte le nombre total de lignes dans une table spécifiée.
     *
     * @param string $tableName Nom de la table.
     * @return int Nombre de lignes dans la table.
     *
     * @example
     * $total = $db->countRows('users');
     *
     * @example
     * $eventsCount = $db->countRows('nevent');
     */
    public function countRows(string $tableName): int
    {
        $stmt = $this->query('SELECT COUNT(*) FROM ' . $this->quoteIdentifier($tableName));
        if ($stmt === null) {
            return 0;
        }

        $count = $stmt->fetchColumn();
        return $count !== false ? (int) $count : 0;
    }

    /**
     * Récupère la liste des noms de colonnes d'une table.
     *
     * @param string $tableName Nom de la table.
     * @return array<int, string>|null Noms des colonnes ou `null` en cas d'erreur.
     *
     * @example
     * $fields = $db->getTableFields('users'); // ['id', 'name', 'email']
     *
     * @example
     * $fields = $db->getTableFields('nevent');
     */
    public function getTableFields(string $tableName): ?array
    {
        if ($this->getDriver() === 'sqlite') {
            $rows = $this->select('PRAGMA table_info(' . $this->quoteIdentifier($tableName) . ')');
            if ($rows === null || $rows === []) {
                return null;
            }
            return array_values(array_map(static fn (array $col): string => (string) $col['name'], $rows));
        }

        $stmt = $this->query('DESCRIBE ' . $this->quoteIdentifier($tableName));
        if ($stmt === null) {
            return null;
        }

        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    /**
     * Récupère le nom de la colonne clé primaire d'une table.
     *
     * @param string $tableName Nom de la table.
     * @return string|null Nom de la clé primaire ou `null` si introuvable.
     *
     * @example
     * $pk = $db->getPrimaryKey('users'); // 'id'
     *
     * @example
     * $pk = $db->getPrimaryKey('nevent'); // 'id'
     */
    public function getPrimaryKey(string $tableName): ?string
    {
        if ($this->getDriver() === 'sqlite') {
            $rows = $this->select('PRAGMA table_info(' . $this->quoteIdentifier($tableName) . ')');
            if ($rows === null) {
                return null;
            }
            foreach ($rows as $col) {
                if ((int) ($col['pk'] ?? 0) > 0) {
                    return (string) $col['name'];
                }
            }
            return null;
        }

        $stmt = $this->query('SHOW COLUMNS FROM ' . $this->quoteIdentifier($tableName) . ' WHERE `Key` = "PRI"');
        if ($stmt === null) {
            return null;
        }

        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return is_array($row) && isset($row['Field']) ? (string) $row['Field'] : null;
    }

    /**
     * Récupère la prochaine valeur de clé primaire pour une table.
     *
     * @param string $tableName Nom de la table.
     * @return int Prochaine valeur de clé primaire.
     *
     * @example
     * $nextId = $db->getNextId('users');
     *
     * @example
     * $nextEventId = $db->getNextId('nevent');
     */
    public function getNextId(string $tableName): int
    {
        if ($this->getDriver() === 'mysql') {
            $sql = 'SELECT AUTO_INCREMENT FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?';
            $stmt = $this->query($sql, [$tableName]);
            if ($stmt !== null) {
                $result = $stmt->fetch(PDO::FETCH_ASSOC);
                if (is_array($result) && isset($result['AUTO_INCREMENT'])) {
                    return (int) $result['AUTO_INCREMENT'];
                }
            }
        }

        return $this->generatePrimaryKeyValue($tableName);
    }

    /**
     * Calcule la prochaine valeur de clé primaire à partir du maximum existant (`MAX(pk) + 1`).
     *
     * @param string $tableName Nom de la table.
     * @return int Valeur générée (au minimum `1`).
     *
     * @example
     * $nextId = $db->generatePrimaryKeyValue('users');
     *
     * @example
     * $id = $db->generatePrimaryKeyValue('orders');
     */
    public function generatePrimaryKeyValue(string $tableName): int
    {
        $primaryKey = $this->getPrimaryKey($tableName);
        if ($primaryKey !== null) {
            $sql = 'SELECT MAX(' . $this->quoteIdentifier($primaryKey) . ') FROM ' . $this->quoteIdentifier($tableName);
            $stmt = $this->query($sql);
            if ($stmt !== null) {
                $maxValue = $stmt->fetchColumn();
                return ((int) $maxValue) + 1;
            }
        }

        return 1;
    }

    /**
     * Insère une nouvelle ligne dans une table et retourne l'identifiant inséré.
     *
     * @param string $tableName Nom de la table cible.
     * @param array<string, mixed> $data Données associatives `[colonne => valeur]` (optionnel : `'placeholders'`).
     * @return int|string Identifiant inséré (ou `0` en cas d'échec).
     *
     * @example
     * $id = $db->insert('users', ['name' => 'John Doe', 'email' => 'john@mail.com']);
     *
     * @example
     * $id = $db->insert('logs', ['created_at' => null, 'placeholders' => ['NOW()']]);
     */
    public function insert(string $tableName, array $data): int|string
    {
        if ($this->pdo === null) {
            return 0;
        }

        $placeholders = null;
        if (array_key_exists('placeholders', $data)) {
            $placeholders = is_array($data['placeholders']) ? $data['placeholders'] : null;
            unset($data['placeholders']);
        }

        $fields = array_map(fn (string $f): string => $this->quoteIdentifier($f), array_keys($data));
        $values = array_values($data);

        if ($placeholders === null) {
            $placeholders = array_fill(0, count($values), '?');
        }

        $sql = 'INSERT INTO ' . $this->quoteIdentifier($tableName)
            . ' (' . implode(',', $fields) . ') VALUES (' . implode(',', $placeholders) . ')';

        $stmt = $this->query($sql, $values);
        if ($stmt === null) {
            return 0;
        }

        $lastId = $this->pdo->lastInsertId();
        if ($lastId !== false && $lastId !== '' && $lastId !== '0') {
            return is_numeric($lastId) ? (int) $lastId : $lastId;
        }

        $pk = $this->getPrimaryKey($tableName);
        if ($pk !== null && isset($data[$pk])) {
            return is_numeric($data[$pk]) ? (int) $data[$pk] : (string) $data[$pk];
        }

        return 0;
    }

    /**
     * Met à jour une ou plusieurs lignes dans une table selon une condition.
     *
     * @param string $tableName Nom de la table cible.
     * @param array<string, mixed> $data Données à mettre à jour `[colonne => valeur]` (optionnel : `'placeholders'`).
     * @param string $condition Clause `WHERE` (sans le mot-clé `WHERE`).
     * @param array<int|string, mixed> $params Paramètres de la clause `WHERE` (`?` ou `:nom`).
     * @return int `1` si la requête a réussi, `0` sinon.
     *
     * @example
     * $ok = $db->update('users', ['name' => 'Jane Doe'], 'id = ?', [1]);
     *
     * @example
     * $ok = $db->update('users', ['active' => 1], 'email = :email', ['email' => 'jane@mail.com']);
     */
    public function update(string $tableName, array $data, string $condition = '', array $params = []): int
    {
        $placeholders = null;
        if (array_key_exists('placeholders', $data)) {
            $placeholders = is_array($data['placeholders']) ? $data['placeholders'] : null;
            unset($data['placeholders']);
        }

        $fields = array_keys($data);
        $values = array_values($data);
        $set = [];

        if ($placeholders !== null && count($placeholders) === count($fields)) {
            foreach ($fields as $index => $field) {
                $set[] = $this->quoteIdentifier((string) $field) . ' = ' . $placeholders[$index];
            }
        } else {
            foreach ($fields as $field) {
                $set[] = $this->quoteIdentifier((string) $field) . ' = ?';
            }
        }

        $sql = 'UPDATE ' . $this->quoteIdentifier($tableName) . ' SET ' . implode(', ', $set);
        $whereParams = [];

        if (NStr::trim($condition) !== '') {
            if (!array_is_list($params) && $params !== []) {
                $condition = (string) preg_replace_callback('/:(\w+)/', static function (array $match) use (&$whereParams, $params): string {
                    $key = $match[1];
                    if (!array_key_exists($key, $params)) {
                        throw new RuntimeException("Paramètre SQL manquant : {$key}");
                    }
                    $whereParams[] = $params[$key];
                    return '?';
                }, $condition);
            } else {
                $whereParams = array_values($params);
            }

            $sql .= ' WHERE ' . $condition;
        }

        $stmt = $this->query($sql, array_merge($values, $whereParams));
        return $stmt !== null ? 1 : 0;
    }

    /**
     * Supprime une ou plusieurs lignes d'une table selon une condition.
     *
     * @param string $tableName Nom de la table cible.
     * @param string $condition Clause `WHERE` optionnelle (sans le mot-clé `WHERE`).
     * @param array<int|string, mixed> $params Paramètres de la clause `WHERE`.
     * @return int Nombre de lignes supprimées.
     *
     * @example
     * $deleted = $db->delete('users', 'id = ?', [1]);
     *
     * @example
     * $deleted = $db->delete('sessions', 'expires_at < ?', ['2026-01-01']);
     */
    public function delete(string $tableName, string $condition = '', array $params = []): int
    {
        $sql = 'DELETE FROM ' . $this->quoteIdentifier($tableName);
        if (NStr::trim($condition) !== '') {
            $sql .= ' WHERE ' . $condition;
        }

        $stmt = $this->query($sql, $params);
        return $stmt !== null ? $stmt->rowCount() : 0;
    }

    /**
     * Exporte la base de données dans un fichier SQL via PDO.
     *
     * @param string $path Chemin du fichier SQL de sortie.
     * @param string $dumpPath Chemin optionnel vers `mysqldump` (conservé pour compatibilité de signature).
     * @return void
     * @throws RuntimeException Si la connexion PDO est absente ou si l'écriture échoue.
     *
     * @example
     * $db->exporteDataBase(__DIR__ . '/backup.sql');
     *
     * @example
     * $db->exporteDataBase('/tmp/dump.sql', '');
     */
    public function exporteDataBase(string $path, string $dumpPath = 'mysqldump'): void
    {
        if ($this->pdo === null) {
            throw new RuntimeException("Connexion PDO indisponible pour l'export.");
        }

        $tables = $this->listTables();
        $driver = $this->getDriver();

        $sql = "-- Export SQL genere par NDatabase\n";
        $sql .= '-- Date: ' . gmdate('Y-m-d H:i:s') . "\n\n";
        if ($driver === 'mysql') {
            $sql .= "SET FOREIGN_KEY_CHECKS=0;\n";
            $sql .= "SET NAMES utf8mb4;\n\n";
        }

        foreach ($tables as $table) {
            $createSql = $this->getCreateTableSql($table);
            if ($createSql === null) {
                continue;
            }

            $qTable = $this->quoteIdentifier($table);
            $sql .= "-- Structure de {$qTable}\n";
            $sql .= "DROP TABLE IF EXISTS {$qTable};\n";
            $sql .= $createSql . ";\n\n";

            $rows = $this->select("SELECT * FROM {$qTable}") ?? [];
            if ($rows !== []) {
                $sql .= "-- Donnees de {$qTable}\n";
                foreach ($rows as $row) {
                    $cols = array_map(fn (string $c): string => $this->quoteIdentifier($c), array_keys($row));
                    $vals = array_map(function (mixed $v): string {
                        return $v === null ? 'NULL' : $this->pdo->quote((string) $v);
                    }, array_values($row));

                    $sql .= "INSERT INTO {$qTable} (" . implode(',', $cols) . ') VALUES (' . implode(',', $vals) . ");\n";
                }
                $sql .= "\n";
            }
        }

        if ($driver === 'mysql') {
            $sql .= "SET FOREIGN_KEY_CHECKS=1;\n";
        }

        if (@file_put_contents($path, $sql) === false) {
            throw new RuntimeException("Impossible d'écrire le fichier d'export : {$path}");
        }
    }

    /**
     * Importe un fichier SQL dans la base de données courante via PDO.
     *
     * @param string $path Chemin du fichier SQL à exécuter.
     * @param string $mysqlPath Chemin optionnel vers le client `mysql` (conservé pour compatibilité de signature).
     * @return void
     * @throws RuntimeException Si le fichier est introuvable ou si l'import échoue.
     *
     * @example
     * $db->importeDataBase(__DIR__ . '/backup.sql');
     *
     * @example
     * $db->importeDataBase('/tmp/seed.sql', '');
     */
    public function importeDataBase(string $path, string $mysqlPath = 'mysql'): void
    {
        if ($this->pdo === null) {
            throw new RuntimeException("Connexion PDO indisponible pour l'import.");
        }
        if (!is_file($path)) {
            throw new RuntimeException("Fichier SQL introuvable : {$path}");
        }

        $sql = @file_get_contents($path);
        if ($sql === false) {
            throw new RuntimeException("Impossible de lire le fichier SQL : {$path}");
        }

        $lines = preg_split('/\R/', $sql) ?: [];
        $cleanLines = [];
        foreach ($lines as $line) {
            $trim = ltrim($line);
            if ($trim === '' || str_starts_with($trim, '--') || str_starts_with($trim, '#')) {
                continue;
            }
            $cleanLines[] = $line;
        }
        $cleanSql = implode("\n", $cleanLines);

        $queries = [];
        $buffer = '';
        $inString = false;
        $stringChar = '';
        $len = strlen($cleanSql);

        for ($i = 0; $i < $len; $i++) {
            $ch = $cleanSql[$i];
            $prev = $i > 0 ? $cleanSql[$i - 1] : '';

            if (($ch === "'" || $ch === '"') && $prev !== '\\') {
                if (!$inString) {
                    $inString = true;
                    $stringChar = $ch;
                } elseif ($stringChar === $ch) {
                    $inString = false;
                    $stringChar = '';
                }
            }

            if ($ch === ';' && !$inString) {
                $q = NStr::trim($buffer);
                if ($q !== '') {
                    $queries[] = $q;
                }
                $buffer = '';
            } else {
                $buffer .= $ch;
            }
        }

        $last = NStr::trim($buffer);
        if ($last !== '') {
            $queries[] = $last;
        }

        $this->pdo->beginTransaction();
        try {
            foreach ($queries as $q) {
                $this->pdo->exec($q);
            }
            if ($this->pdo->inTransaction()) {
                $this->pdo->commit();
            }
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                try {
                    $this->pdo->rollBack();
                } catch (Throwable) {
                    // Transaction déjà fermée par un DDL implicite.
                }
            }
            throw new RuntimeException('Échec import SQL : ' . $e->getMessage(), 0, $e);
        }
    }

    /**
     * Exporte le schéma et les données de la base courante au format SQL compatible SQLite.
     *
     * Ajoute les colonnes de synchronisation hors ligne `n_local` et `nevent_id`.
     *
     * @param array<int, string>|null $filterTables Liste optionnelle de tables à exporter (`null` pour toutes).
     * @return string Instructions SQL SQLite (`DROP TABLE`, `CREATE TABLE`, `INSERT INTO`).
     *
     * @example
     * $sqliteDump = $db->exporteDataBaseForSqlLite();
     *
     * @example
     * $partialDump = $db->exporteDataBaseForSqlLite(['users', 'settings']);
     */
    public function exporteDataBaseForSqlLite(?array $filterTables = null): string
    {
        $schema = $this->generateNSqlFromDatabase();
        $sql = '';

        foreach ($schema as $table => $def) {
            if ($filterTables !== null && !in_array($table, $filterTables, true)) {
                continue;
            }

            $sql .= "DROP TABLE IF EXISTS \"{$table}\";\n";
            $sql .= "CREATE TABLE \"{$table}\" (\n";
            $colDefs = [];

            foreach ($def['columns'] as $colName => $colDef) {
                $type = isset($colDef['type']) ? strtoupper((string) $colDef['type']) : 'TEXT';
                $extra = ($type === 'INTEGER' && !empty($colDef['autoIncrement']))
                    ? ' PRIMARY KEY AUTOINCREMENT'
                    : '';
                $default = isset($colDef['default'])
                    ? ' DEFAULT ' . (is_numeric($colDef['default']) ? $colDef['default'] : "'{$colDef['default']}'")
                    : '';
                $colDefs[] = "\"{$colName}\" {$type}{$extra}{$default}";
            }

            $sql .= implode(",\n", $colDefs) . "\n);\n\n";

            $rows = $this->select('SELECT * FROM ' . $this->quoteIdentifier($table)) ?? [];
            foreach ($rows as $row) {
                $columns = array_map(static fn (string $k): string => "\"{$k}\"", array_keys($row));
                $values = array_map(static function (mixed $v): string {
                    if ($v === null) {
                        return 'NULL';
                    }
                    if (is_int($v) || is_float($v)) {
                        return (string) $v;
                    }
                    return "'" . str_replace("'", "''", (string) $v) . "'";
                }, array_values($row));

                $sql .= "INSERT INTO \"{$table}\" (" . implode(', ', $columns) . ') VALUES (' . implode(', ', $values) . ");\n";
            }
            $sql .= "\n";
        }

        return $sql;
    }

    /**
     * Génère les définitions de schéma `NSql` à partir des tables de la base courante.
     *
     * @return array<string, array<string, mixed>> Définitions par table (`name`, `columns`).
     *
     * @example
     * $nsql = $db->generateNSqlFromDatabase();
     *
     * @example
     * $userCols = $db->generateNSqlFromDatabase()['users']['columns'] ?? [];
     */
    public function generateNSqlFromDatabase(): array
    {
        $output = [];
        foreach ($this->listTables() as $table) {
            $columns = $this->describeTable($table);
            $tableDefinition = [
                'name' => $table,
                'columns' => [],
            ];

            foreach ($columns as $column) {
                $tableDefinition['columns'][$column['field']] = $this->generateColumnDefinitionArray($column);
            }

            $output[$table] = $tableDefinition;
        }

        return $output;
    }

    /**
     * Génère les instructions `CREATE TABLE IF NOT EXISTS` SQLite à partir du schéma courant.
     *
     * @return array<string, string> Tableau associatif `[nomTable => sqlCreateTable]`.
     *
     * @example
     * $sqls = $db->generateSqlLiteFromDatabase();
     *
     * @example
     * $usersSql = $db->generateSqlLiteFromDatabase()['users'] ?? '';
     */
    public function generateSqlLiteFromDatabase(): array
    {
        $output = [];
        foreach ($this->listTables() as $table) {
            $columns = $this->describeTable($table);
            $columnDefs = [];

            foreach ($columns as $column) {
                $columnDefs[] = $this->generateSqlLiteColumnDefinition($column);
            }

            $sql = "CREATE TABLE IF NOT EXISTS `{$table}` (\n";
            $sql .= '    ' . implode(",\n    ", $columnDefs);
            $sql .= "\n);";

            $output[$table] = $sql;
        }

        return $output;
    }

    /**
     * Génère les fichiers de constantes de tables et colonnes pour Java, JavaScript et PHP.
     *
     * @param string $javaPath Chemin du fichier Java à écrire.
     * @param string $jsPath Chemin du fichier JavaScript à écrire.
     * @param string $phpPath Chemin du fichier PHP à écrire.
     * @return void
     *
     * @example
     * $db->generateJavaJsPhp('Fields.java', 'fields.js', 'Fields.php');
     *
     * @example
     * $db->generateJavaJsPhp(__DIR__ . '/F.java', __DIR__ . '/f.js', __DIR__ . '/F.php');
     */
    public function generateJavaJsPhp(string $javaPath, string $jsPath, string $phpPath): void
    {
        $textJava = '';
        $textJs = '';
        $textPhp = '';
        $listeField = ',';

        foreach ($this->listTables() as $table) {
            $tableName = (string) preg_replace('/\d+$/', '', $table);
            $alreadySeen = NStr::contains($listeField, ',' . $tableName . ',');
            $prefix = $alreadySeen ? '//' : '';

            $textJava .= "//-------------------------- {$tableName}\r\n";
            $textJava .= "{$prefix}public static final String {$tableName}=\"{$table}\";\r\n";

            $textJs .= "//-------------------------- {$tableName}\r\n";
            $textJs .= "{$prefix}Field.{$tableName}=\"{$table}\";\r\n";

            $textPhp .= "//-------------------------- {$tableName}\r\n";
            $textPhp .= "{$prefix}public static \${$tableName}=\"{$table}\";\r\n";

            $listeField .= $tableName . ',';

            $fields = $this->getTableFields($table) ?? [];
            foreach ($fields as $field) {
                $fieldPrefix = NStr::contains($listeField, ',' . $field . ',') ? '//' : '';
                $textJava .= "{$fieldPrefix}public static final String {$field}=\"{$field}\";\r\n";
                $textJs .= "{$fieldPrefix}Field.{$field}=\"{$field}\";\r\n";
                $textPhp .= "{$fieldPrefix}public static \${$field}=\"{$field}\";\r\n";
                $listeField .= $field . ',';
            }

            $textJava .= "\r\n\r\n";
            $textJs .= "\r\n\r\n";
            $textPhp .= "\r\n\r\n";
        }

        @file_put_contents($javaPath, $textJava);
        @file_put_contents($jsPath, $textJs);
        @file_put_contents($phpPath, $textPhp);
    }

    /**
     * Retourne la liste des tables présentes dans la base de données courante.
     *
     * @return array<int, string> Noms des tables.
     *
     * @example
     * // Retourne ['nevent', 'users'] sur MySQL ou SQLite.
     *
     * @example
     * // Utilisé par exporteDataBase() et generateNSqlFromDatabase().
     */
    private function listTables(): array
    {
        if ($this->getDriver() === 'sqlite') {
            $stmt = $this->query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
            return $stmt !== null ? $stmt->fetchAll(PDO::FETCH_COLUMN) : [];
        }

        $stmt = $this->query('SHOW TABLES');
        return $stmt !== null ? $stmt->fetchAll(PDO::FETCH_COLUMN) : [];
    }

    /**
     * Retourne l'instruction `CREATE TABLE` d'une table donnée.
     *
     * @param string $table Nom de la table.
     * @return string|null Instruction `CREATE TABLE` ou `null`.
     *
     * @example
     * // Sur MySQL : SHOW CREATE TABLE `users`.
     *
     * @example
     * // Sur SQLite : SELECT sql FROM sqlite_master.
     */
    private function getCreateTableSql(string $table): ?string
    {
        if ($this->getDriver() === 'sqlite') {
            $stmt = $this->query("SELECT sql FROM sqlite_master WHERE type='table' AND name = ?", [$table]);
            $sql = $stmt !== null ? $stmt->fetchColumn() : false;
            return is_string($sql) ? $sql : null;
        }

        $stmt = $this->query('SHOW CREATE TABLE ' . $this->quoteIdentifier($table));
        $row = $stmt !== null ? $stmt->fetch(PDO::FETCH_ASSOC) : null;
        return is_array($row) && isset($row['Create Table']) ? (string) $row['Create Table'] : null;
    }

    /**
     * Retourne la description normalisée des colonnes d'une table.
     *
     * @param string $table Nom de la table.
     * @return array<int, array<string, mixed>> Liste des colonnes (`field`, `type`, `null`, `key`, `default`, `extra`).
     *
     * @example
     * // Normalise PRAGMA table_info() sur SQLite vers le format camelCase.
     *
     * @example
     * // Normalise DESCRIBE sur MySQL vers le format camelCase.
     */
    private function describeTable(string $table): array
    {
        if ($this->getDriver() === 'sqlite') {
            $rows = $this->select('PRAGMA table_info(' . $this->quoteIdentifier($table) . ')') ?? [];
            return array_map(static function (array $col): array {
                $isPk = ((int) ($col['pk'] ?? 0)) > 0;
                $type = strtoupper((string) ($col['type'] ?? 'TEXT'));
                return [
                    'field' => (string) $col['name'],
                    'type' => $type !== '' ? $type : 'TEXT',
                    'null' => ((int) ($col['notnull'] ?? 0)) === 1 ? 'NO' : 'YES',
                    'key' => $isPk ? 'PRI' : '',
                    'default' => $col['dflt_value'],
                    'extra' => $isPk && str_contains($type, 'INT') ? 'auto_increment' : '',
                ];
            }, $rows);
        }

        $rows = $this->select('DESCRIBE ' . $this->quoteIdentifier($table)) ?? [];
        return array_map(static fn (array $col): array => array_change_key_case($col, CASE_LOWER), $rows);
    }

    /**
     * Génère la définition d'une colonne au format SQLite à partir d'une description de colonne.
     *
     * @param array<string, mixed> $column Ligne de description de colonne.
     * @return string Définition SQLite de la colonne.
     *
     * @example
     * // ['field' => 'id', 'type' => 'int', 'key' => 'PRI', 'extra' => 'auto_increment', 'null' => 'NO', 'default' => null]
     *
     * @example
     * // Retourne : `id` INTEGER PRIMARY KEY AUTOINCREMENT
     */
    private function generateSqlLiteColumnDefinition(array $column): string
    {
        $name = (string) $column['field'];
        $type = strtoupper((string) $column['type']);
        $null = (string) $column['null'];
        $key = (string) $column['key'];
        $default = $column['default'];
        $extra = (string) $column['extra'];

        if (str_contains($type, 'TINYINT(1)') || str_contains($type, 'INT')) {
            $sqliteType = 'INTEGER';
        } elseif (str_contains($type, 'FLOAT') || str_contains($type, 'DOUBLE') || str_contains($type, 'DECIMAL') || str_contains($type, 'REAL')) {
            $sqliteType = 'REAL';
        } elseif (str_contains($type, 'DATETIME') || str_contains($type, 'TIMESTAMP') || str_contains($type, 'DATE')) {
            $sqliteType = 'DATETIME';
        } elseif (str_contains($type, 'BLOB')) {
            $sqliteType = 'BLOB';
        } else {
            $sqliteType = 'TEXT';
        }

        $def = "`{$name}` {$sqliteType}";

        if ($key === 'PRI') {
            $def .= ' PRIMARY KEY';
            if ($extra === 'auto_increment') {
                $def .= ' AUTOINCREMENT';
            }
        }

        if ($null === 'NO' && $key !== 'PRI') {
            $def .= ' NOT NULL';
        }

        if ($default !== null) {
            $def .= ' DEFAULT ' . (is_numeric($default) ? $default : "'{$default}'");
        }

        return $def;
    }

    /**
     * Génère la définition d'une colonne pour `NSql` sous forme de tableau associatif.
     *
     * @param array<string, mixed> $column Ligne de description de colonne.
     * @return array<string, mixed> Définition de la colonne (`type`, `notNull`, `primaryKey`, etc.).
     *
     * @example
     * // Convertit un champ `int` auto-incrémenté en ['type' => 'INTEGER', 'primaryKey' => true, 'autoIncrement' => true].
     *
     * @example
     * // Convertit un champ `varchar(100)` en ['type' => 'TEXT'].
     */
    private function generateColumnDefinitionArray(array $column): array
    {
        $type = strtoupper((string) $column['type']);
        $null = (string) $column['null'];
        $key = (string) $column['key'];
        $default = $column['default'];
        $extra = (string) $column['extra'];

        $definition = [];

        if (str_contains($type, 'TINYINT(1)')) {
            $definition['type'] = 'BOOLEAN';
        } elseif (str_contains($type, 'INT')) {
            $definition['type'] = 'INTEGER';
        } elseif (str_contains($type, 'FLOAT') || str_contains($type, 'DOUBLE') || str_contains($type, 'DECIMAL') || str_contains($type, 'REAL')) {
            $definition['type'] = 'FLOAT';
        } elseif (str_contains($type, 'DATE') || str_contains($type, 'TIMESTAMP')) {
            $definition['type'] = 'DATE';
        } else {
            $definition['type'] = 'TEXT';
        }

        if ($null === 'NO') {
            $definition['notNull'] = true;
        }
        if ($key === 'PRI') {
            $definition['primaryKey'] = true;
        }
        if ($key === 'UNI') {
            $definition['unique'] = true;
        }
        if ($extra === 'auto_increment') {
            $definition['autoIncrement'] = true;
        }
        if ($default !== null) {
            $definition['default'] = is_numeric($default) ? (float) $default : $default;
        }
        if (preg_match('/int\((\d+)\)/i', $type, $matches)) {
            $digits = (int) $matches[1];
            $definition['min'] = -(2 ** (($digits * 8) - 1));
            $definition['max'] = (2 ** (($digits * 8) - 1)) - 1;
        }

        return $definition;
    }

    /**
     * Protège un identifiant SQL (nom de table ou de colonne) par backticks.
     *
     * @param string $identifier Nom de table ou de colonne.
     * @return string Identifiant échappé.
     *
     * @example
     * // 'users' -> '`users`'
     *
     * @example
     * // 'user`name' -> '`user``name`'
     */
    private function quoteIdentifier(string $identifier): string
    {
        $clean = str_replace('`', '``', NStr::trim($identifier));
        return "`{$clean}`";
    }
}
