<?php

namespace NLib\Requests;

use NLib\Database\NDatabase;
use NLib\Log\NLog;
use NLib\Utils\NStr;

/**
 * Gestionnaire de requêtes SQL structurées pour une table donnée (`NDatabase`).
 *
 * Centralise les opérations de lecture (`get`, `getDataByPrimaryKey`, `gets`, `count`),
 * d'écriture (`insert`, `update`, `delete`) et le routage unifié via `execute()`,
 * avec journalisation optionnelle des mutations dans `nevent`.
 *
 * @example
 * $tr = new NTableRequest(['table' => 'users', 'primaryKey' => 'id', 'db' => $db]);
 * $user = $tr->execute(['type' => 'GET', 'id' => 1]);
 *
 * @example
 * $res = $tr->insert(['data' => ['name' => 'Alice', 'email' => 'alice@test.com']]);
 * $list = $tr->gets(['where' => 'active = ?', 'params' => [1], 'limit' => 20]);
 */
class NTableRequest
{
    private ?NRequestManager $request = null;
    private string $table = '';
    private string $primaryKey = 'id';
    private ?NDatabase $db = null;
    private ?NSyncJournal $syncJournal = null;
    private bool $trackEvents = false;

    /**
     * Initialise une instance de `NTableRequest`.
     *
     * @param array<string, mixed> $options Options (`table`, `primaryKey`, `db`, `request`, `syncJournal`, `trackEvents`).
     *
     * @example
     * $tr = new NTableRequest(['table' => 'users', 'primaryKey' => 'id', 'db' => $db]);
     *
     * @example
     * $tr = new NTableRequest(['table' => 'orders', 'trackEvents' => true, 'syncJournal' => $journal]);
     */
    public function __construct(array $options = [])
    {
        if (isset($options['table']) && is_string($options['table'])) {
            $this->table = NStr::trim($options['table']);
        }
        if (isset($options['primaryKey']) && is_string($options['primaryKey']) && NStr::trim($options['primaryKey']) !== '') {
            $this->primaryKey = NStr::trim($options['primaryKey']);
        }
        if (isset($options['db']) && $options['db'] instanceof NDatabase) {
            $this->db = $options['db'];
        }
        if (isset($options['request']) && $options['request'] instanceof NRequestManager) {
            $this->request = $options['request'];
        }
        if (isset($options['syncJournal']) && $options['syncJournal'] instanceof NSyncJournal) {
            $this->syncJournal = $options['syncJournal'];
        }
        if (isset($options['trackEvents'])) {
            $this->trackEvents = (bool) $options['trackEvents'];
        }
    }

    /**
     * Retourne le nom de la table ciblée.
     *
     * @return string Nom de la table.
     *
     * @example
     * $name = $tr->getTable(); // 'users'
     *
     * @example
     * $tr->setTable('products');
     * $name = $tr->getTable(); // 'products'
     */
    public function getTable(): string
    {
        return $this->table;
    }

    /**
     * Définit le nom de la table ciblée.
     *
     * @param string $table Nom de la table.
     * @return self Instance courante.
     *
     * @example
     * $tr->setTable('users');
     *
     * @example
     * $tr->setTable('orders')->setPrimaryKey('order_id');
     */
    public function setTable(string $table): self
    {
        $this->table = NStr::trim($table);
        return $this;
    }

    /**
     * Retourne le nom de la colonne clé primaire.
     *
     * @return string Nom de la clé primaire.
     *
     * @example
     * $pk = $tr->getPrimaryKey(); // 'id'
     *
     * @example
     * $tr->setPrimaryKey('uuid');
     * $pk = $tr->getPrimaryKey(); // 'uuid'
     */
    public function getPrimaryKey(): string
    {
        return $this->primaryKey;
    }

    /**
     * Définit le nom de la colonne clé primaire.
     *
     * @param string $primaryKey Nom de la clé primaire.
     * @return self Instance courante.
     *
     * @example
     * $tr->setPrimaryKey('user_id');
     *
     * @example
     * $tr->setPrimaryKey('code');
     */
    public function setPrimaryKey(string $primaryKey): self
    {
        $clean = NStr::trim($primaryKey);
        if ($clean !== '') {
            $this->primaryKey = $clean;
        }
        return $this;
    }

    /**
     * Retourne l'instance `NRequestManager` parente associée, ou `null`.
     *
     * @return NRequestManager|null Gestionnaire parent.
     *
     * @example
     * $manager = $tr->getRequest();
     *
     * @example
     * if ($tr->getRequest() !== null) { $count = $tr->getRequest()->count(); }
     */
    public function getRequest(): ?NRequestManager
    {
        return $this->request;
    }

    /**
     * Associe cette instance à un `NRequestManager` parent.
     *
     * @param NRequestManager|null $request Gestionnaire parent.
     * @return self Instance courante.
     *
     * @example
     * $tr->setRequest($manager);
     *
     * @example
     * $tr->setRequest(null);
     */
    public function setRequest(?NRequestManager $request): self
    {
        $this->request = $request;
        return $this;
    }

    /**
     * Retourne l'instance `NDatabase` associée à cette table ou héritée du `NRequestManager`.
     *
     * @return NDatabase|null Instance `NDatabase` ou `null`.
     *
     * @example
     * $db = $tr->getDb();
     *
     * @example
     * $driver = $tr->getDb()?->getDriver();
     */
    public function getDb(): ?NDatabase
    {
        if ($this->db !== null) {
            return $this->db;
        }
        return $this->request?->getDb();
    }

    /**
     * Définit l'instance `NDatabase` utilisée par cette table.
     *
     * @param NDatabase|null $db Instance `NDatabase`.
     * @return self Instance courante.
     *
     * @example
     * $tr->setDb($db);
     *
     * @example
     * $tr->setDb($db)->setTable('users');
     */
    public function setDb(?NDatabase $db): self
    {
        $this->db = $db;
        return $this;
    }

    /**
     * Retourne le journal de synchronisation externe associé à cette table ou hérité du `NRequestManager`.
     *
     * @return NSyncJournal|null Journal externe ou `null`.
     *
     * @example
     * $journal = $tr->getSyncJournal();
     *
     * @example
     * $events = $tr->getSyncJournal()?->getEventsAfter(0, 'users') ?? [];
     */
    public function getSyncJournal(): ?NSyncJournal
    {
        if ($this->syncJournal !== null) {
            return $this->syncJournal;
        }
        return $this->request?->getSyncJournal();
    }

    /**
     * Définit le journal de synchronisation externe utilisé par cette table.
     *
     * @param NSyncJournal|null $journal Instance `NSyncJournal`.
     * @return self Instance courante.
     *
     * @example
     * $tr->setSyncJournal($journal);
     *
     * @example
     * $tr->setSyncJournal($journal)->setTrackEvents(true);
     */
    public function setSyncJournal(?NSyncJournal $journal): self
    {
        $this->syncJournal = $journal;
        return $this;
    }

    /**
     * Active ou désactive l'enregistrement des mutations (`insert`, `update`, `delete`) dans le journal externe `NSyncJournal`.
     *
     * @param bool $enabled `true` pour activer le suivi, `false` pour le désactiver.
     * @return self Instance courante.
     *
     * @example
     * $tr->setTrackEvents(true);
     *
     * @example
     * $tr->setTrackEvents(false);
     */
    public function setTrackEvents(bool $enabled = true): self
    {
        $this->trackEvents = $enabled;
        return $this;
    }

    /**
     * Exécute une requête routée selon le champ `type` (`GET`, `GETS`, `INSERT`, `UPDATE`, `DELETE`, `COUNT`).
     *
     * @param array<string, mixed> $req Paramètres de la requête (`type`, `sql`, `params`, `data`, `where`, `id`, etc.).
     * @return mixed Résultat de l'opération exécutée.
     *
     * @example
     * $user = $tr->execute(['type' => 'GET', 'id' => 1]);
     *
     * @example
     * $res = $tr->execute(['type' => 'INSERT', 'data' => ['name' => 'Alice']]);
     */
    public function execute(array $req = []): mixed
    {
        $actionType = $this->resolveActionType($req['type'] ?? 'GET');

        return match ($actionType) {
            'GET' => $this->get($req),
            'GETS', 'LIST', 'SELECT' => $this->gets($req),
            'COUNT' => $this->count($req),
            'INSERT', 'POST', 'CREATE' => $this->insert($req),
            'UPDATE', 'PUT', 'PATCH' => $this->update($req),
            'DELETE', 'REMOVE' => $this->delete($req),
            default => $this->fail("Type d'action non pris en charge : \"{$actionType}\"."),
        };
    }

    /**
     * Récupère un enregistrement unique à partir d'une requête SQL, d'une condition ou de la clé primaire.
     *
     * @param array<string, mixed> $req Paramètres (`sql`, `params`, `where`, ou clé primaire / `'id'`).
     * @return array<string, mixed>|null Ligne trouvée ou `null`.
     *
     * @example
     * $user = $tr->get(['sql' => 'SELECT * FROM users WHERE email = ?', 'params' => ['a@b.c']]);
     *
     * @example
     * $user = $tr->get(['id' => 1]);
     */
    public function get(array $req = []): ?array
    {
        $db = $this->getDb();
        if ($db === null) {
            NLog::error('NTableRequest::get: Aucune instance NDatabase disponible.', ['table' => $this->table]);
            return null;
        }

        $params = isset($req['params']) && is_array($req['params']) ? $req['params'] : [];
        if (isset($req['sql']) && is_string($req['sql']) && NStr::trim($req['sql']) !== '') {
            return $db->selectOne($req['sql'], $params);
        }

        if (isset($req['where']) && is_string($req['where']) && NStr::trim($req['where']) !== '') {
            $sql = 'SELECT * FROM ' . $this->quoteIdentifier($this->table) . ' WHERE ' . $req['where'] . ' LIMIT 1';
            return $db->selectOne($sql, $params);
        }

        if (array_key_exists($this->primaryKey, $req)) {
            return $this->getDataByPrimaryKey($req[$this->primaryKey]);
        }
        if (array_key_exists('id', $req)) {
            return $this->getDataByPrimaryKey($req['id']);
        }

        return null;
    }

    /**
     * Alias de `get()`.
     *
     * @param array<string, mixed> $req Paramètres de sélection.
     * @return array<string, mixed>|null Ligne trouvée ou `null`.
     *
     * @example
     * $user = $tr->getData(['id' => 1]);
     *
     * @example
     * $user = $tr->getData(['where' => 'code = ?', 'params' => ['U01']]);
     */
    public function getData(array $req = []): ?array
    {
        return $this->get($req);
    }

    /**
     * Récupère un enregistrement à partir de la valeur de sa clé primaire.
     *
     * @param int|string $primaryKeyValue Valeur de la clé primaire.
     * @return array<string, mixed>|null Ligne trouvée ou `null`.
     *
     * @example
     * $user = $tr->getDataByPrimaryKey(42);
     *
     * @example
     * $item = $tr->getDataByPrimaryKey('PRD-001');
     */
    public function getDataByPrimaryKey(int|string $primaryKeyValue): ?array
    {
        $db = $this->getDb();
        if ($db === null || $this->table === '') {
            return null;
        }

        $sql = 'SELECT * FROM ' . $this->quoteIdentifier($this->table)
            . ' WHERE ' . $this->quoteIdentifier($this->primaryKey) . ' = ? LIMIT 1';
        return $db->selectOne($sql, [$primaryKeyValue]);
    }

    /**
     * Récupère une liste d'enregistrements selon une requête SQL ou des critères de filtrage/pagination.
     *
     * @param array<string, mixed> $req Paramètres (`sql`, `params`, `where`, `orderBy`, `limit`, `offset`).
     * @return array{dataList: array<int, array<string, mixed>>, total: int} Liste des lignes et total.
     *
     * @example
     * $res = $tr->gets(['where' => 'active = ?', 'params' => [1], 'orderBy' => 'id DESC', 'limit' => 10]);
     *
     * @example
     * $res = $tr->gets(['sql' => 'SELECT * FROM users WHERE role = :role', 'params' => ['role' => 'admin']]);
     */
    public function gets(array $req = []): array
    {
        $db = $this->getDb();
        if ($db === null) {
            NLog::error('NTableRequest::gets: Aucune instance NDatabase disponible.', ['table' => $this->table]);
            return ['dataList' => [], 'total' => 0];
        }

        $params = isset($req['params']) && is_array($req['params']) ? $req['params'] : [];

        if (isset($req['sql']) && is_string($req['sql']) && NStr::trim($req['sql']) !== '') {
            $rows = $db->select($req['sql'], $params) ?? [];
            return ['dataList' => $rows, 'total' => count($rows)];
        }

        if ($this->table === '') {
            return ['dataList' => [], 'total' => 0];
        }

        $sql = 'SELECT * FROM ' . $this->quoteIdentifier($this->table);
        if (isset($req['where']) && is_string($req['where']) && NStr::trim($req['where']) !== '') {
            $sql .= ' WHERE ' . $req['where'];
        }
        if (isset($req['orderBy']) && is_string($req['orderBy']) && NStr::trim($req['orderBy']) !== '') {
            $sql .= ' ORDER BY ' . $req['orderBy'];
        }
        if (isset($req['limit']) && is_numeric($req['limit']) && (int) $req['limit'] > 0) {
            $sql .= ' LIMIT ' . (int) $req['limit'];
            if (isset($req['offset']) && is_numeric($req['offset']) && (int) $req['offset'] >= 0) {
                $sql .= ' OFFSET ' . (int) $req['offset'];
            }
        }

        $rows = $db->select($sql, $params) ?? [];
        return ['dataList' => $rows, 'total' => count($rows)];
    }

    /**
     * Alias de `gets()`.
     *
     * @param array<string, mixed> $req Paramètres de sélection.
     * @return array{dataList: array<int, array<string, mixed>>, total: int} Liste des lignes et total.
     *
     * @example
     * $res = $tr->getDatas(['limit' => 50]);
     *
     * @example
     * $res = $tr->getDatas(['where' => 'status = ?', 'params' => ['open']]);
     */
    public function getDatas(array $req = []): array
    {
        return $this->gets($req);
    }

    /**
     * Compte le nombre de lignes correspondant à une condition optionnelle.
     *
     * @param array<string, mixed> $req Paramètres (`where`, `params`).
     * @return int Nombre de lignes.
     *
     * @example
     * $total = $tr->count();
     *
     * @example
     * $activeCount = $tr->count(['where' => 'active = ?', 'params' => [1]]);
     */
    public function count(array $req = []): int
    {
        $db = $this->getDb();
        if ($db === null || $this->table === '') {
            return 0;
        }

        if (isset($req['where']) && is_string($req['where']) && NStr::trim($req['where']) !== '') {
            $params = isset($req['params']) && is_array($req['params']) ? $req['params'] : [];
            $sql = 'SELECT COUNT(*) FROM ' . $this->quoteIdentifier($this->table) . ' WHERE ' . $req['where'];
            $stmt = $db->query($sql, $params);
            $val = $stmt !== null ? $stmt->fetchColumn() : false;
            return $val !== false ? (int) $val : 0;
        }

        return $db->countRows($this->table);
    }

    /**
     * Insère une nouvelle ligne dans la table.
     *
     * @param array<string, mixed> $req Paramètres (`data` tableau associatif des colonnes à insérer).
     * @return array<string, mixed> Résultat normalisé (`ok`, `id`, `data`).
     *
     * @example
     * $res = $tr->insert(['data' => ['name' => 'Alice', 'email' => 'alice@test.com']]);
     *
     * @example
     * $res = $tr->insert(['data' => ['title' => 'Note', 'status' => 1]]);
     */
    public function insert(array $req = []): array
    {
        $db = $this->getDb();
        if ($db === null || $this->table === '') {
            return $this->fail('Base de données ou table non configurée.');
        }

        $data = $req['data'] ?? null;
        if (!is_array($data) || $data === []) {
            return $this->fail('Données à insérer manquantes ou invalides.');
        }

        $insertedId = $db->insert($this->table, $data);
        if ($insertedId === 0 || $insertedId === '0') {
            return $this->fail("Échec d'insertion dans \"{$this->table}\".");
        }

        $row = $this->getDataByPrimaryKey($insertedId) ?? array_merge($data, [$this->primaryKey => $insertedId]);

        if ($this->trackEvents) {
            $this->recordExternalEvent((string) $insertedId, 'create', $row, null);
        }

        return [
            'ok' => true,
            'id' => $insertedId,
            'data' => $row,
        ];
    }

    /**
     * Alias de `insert()`.
     *
     * @param array<string, mixed> $req Paramètres d'insertion.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = $tr->insertData(['data' => ['name' => 'Pain']]);
     *
     * @example
     * $id = $tr->insertData(['data' => ['code' => 'P01']])['id'] ?? 0;
     */
    public function insertData(array $req = []): array
    {
        return $this->insert($req);
    }

    /**
     * Met à jour une ou plusieurs lignes dans la table.
     *
     * @param array<string, mixed> $req Paramètres (`data`, `where`, `params`, ou valeur de clé primaire / `id`).
     * @return array<string, mixed> Résultat normalisé (`ok`, `updated`).
     *
     * @example
     * $res = $tr->update(['data' => ['name' => 'Alice Mod'], 'id' => 1]);
     *
     * @example
     * $res = $tr->update(['data' => ['active' => 0], 'where' => 'role = ?', 'params' => ['guest']]);
     */
    public function update(array $req = []): array
    {
        $db = $this->getDb();
        if ($db === null || $this->table === '') {
            return $this->fail('Base de données ou table non configurée.');
        }

        $data = $req['data'] ?? null;
        if (!is_array($data) || $data === []) {
            return $this->fail('Données de mise à jour manquantes ou invalides.');
        }

        [$where, $params] = $this->resolveWhereClause($req);
        if ($where === '') {
            return $this->fail('Condition WHERE obligatoire pour update().');
        }

        $oldRows = $this->trackEvents
            ? ($db->select('SELECT * FROM ' . $this->quoteIdentifier($this->table) . ' WHERE ' . $where, $params) ?? [])
            : [];

        $ok = $db->update($this->table, $data, $where, $params);
        if ($ok === 0) {
            return $this->fail("Échec de mise à jour dans \"{$this->table}\".");
        }

        if ($this->trackEvents) {
            $newRows = $db->select('SELECT * FROM ' . $this->quoteIdentifier($this->table) . ' WHERE ' . $where, $params) ?? [];
            foreach ($oldRows as $idx => $oldRow) {
                $recordId = (string) ($oldRow[$this->primaryKey] ?? '');
                $newRow = $newRows[$idx] ?? $data;
                $this->recordExternalEvent($recordId, 'update', $newRow, $oldRow);
            }
        }

        return [
            'ok' => true,
            'updated' => $ok,
        ];
    }

    /**
     * Alias de `update()`.
     *
     * @param array<string, mixed> $req Paramètres de mise à jour.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = $tr->updateData(['data' => ['price' => 250], 'id' => 5]);
     *
     * @example
     * $res = $tr->updateData(['data' => ['status' => 'done'], 'where' => 'id = ?', 'params' => [3]]);
     */
    public function updateData(array $req = []): array
    {
        return $this->update($req);
    }

    /**
     * Supprime une ou plusieurs lignes de la table.
     *
     * @param array<string, mixed> $req Paramètres (`where`, `params`, ou valeur de clé primaire / `id`).
     * @return array<string, mixed> Résultat normalisé (`ok`, `deleted`).
     *
     * @example
     * $res = $tr->delete(['id' => 1]);
     *
     * @example
     * $res = $tr->delete(['where' => 'archived = ?', 'params' => [1]]);
     */
    public function delete(array $req = []): array
    {
        $db = $this->getDb();
        if ($db === null || $this->table === '') {
            return $this->fail('Base de données ou table non configurée.');
        }

        [$where, $params] = $this->resolveWhereClause($req);
        if ($where === '') {
            return $this->fail('Condition WHERE obligatoire pour delete().');
        }

        $oldRows = $this->trackEvents
            ? ($db->select('SELECT * FROM ' . $this->quoteIdentifier($this->table) . ' WHERE ' . $where, $params) ?? [])
            : [];

        $deleted = $db->delete($this->table, $where, $params);

        if ($this->trackEvents && $deleted > 0) {
            foreach ($oldRows as $row) {
                $recordId = (string) ($row[$this->primaryKey] ?? '');
                $this->recordExternalEvent($recordId, 'delete', null, $row);
            }
        }

        return [
            'ok' => $deleted > 0,
            'deleted' => $deleted,
        ];
    }

    /**
     * Alias de `delete()`.
     *
     * @param array<string, mixed> $req Paramètres de suppression.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = $tr->deleteData(['id' => 10]);
     *
     * @example
     * $res = $tr->deleteData(['where' => 'id = ?', 'params' => [10]]);
     */
    public function deleteData(array $req = []): array
    {
        return $this->delete($req);
    }

    /**
     * Libère les références internes de l'instance.
     *
     * @return void
     *
     * @example
     * $tr->destroy();
     *
     * @example
     * $tr->setDb(null)->destroy();
     */
    public function destroy(): void
    {
        $this->request = null;
        $this->db = null;
        $this->syncJournal = null;
    }

    /**
     * Normalise le type d'action issu de `$req['type']` (chaîne ou tableau `['type' => ...]`).
     *
     * @param mixed $rawType Valeur brute du type de requête.
     * @return string Type d'action en majuscules.
     *
     * @example
     * // 'get' -> 'GET'
     *
     * @example
     * // ['table' => 'users', 'type' => 'insert'] -> 'INSERT'
     */
    private function resolveActionType(mixed $rawType): string
    {
        if (is_array($rawType)) {
            $rawType = $rawType['type'] ?? 'GET';
        }
        $clean = NStr::trim((string) $rawType);
        return $clean !== '' ? strtoupper($clean) : 'GET';
    }

    /**
     * Extrait la clause `WHERE` et ses paramètres depuis `$req`.
     *
     * @param array<string, mixed> $req Paramètres de la requête.
     * @return array{0: string, 1: array<int|string, mixed>} Paire `[where, params]`.
     *
     * @example
     * // ['where' => 'id = ?', 'params' => [1]] -> ['id = ?', [1]]
     *
     * @example
     * // ['id' => 5] -> ['`id` = ?', [5]]
     */
    private function resolveWhereClause(array $req): array
    {
        if (isset($req['where']) && is_string($req['where']) && NStr::trim($req['where']) !== '') {
            $params = isset($req['params']) && is_array($req['params']) ? $req['params'] : [];
            return [NStr::trim($req['where']), $params];
        }

        if (array_key_exists($this->primaryKey, $req)) {
            return [$this->quoteIdentifier($this->primaryKey) . ' = ?', [$req[$this->primaryKey]]];
        }

        if (array_key_exists('id', $req)) {
            return [$this->quoteIdentifier($this->primaryKey) . ' = ?', [$req['id']]];
        }

        return ['', []];
    }

    /**
     * Enregistre une entrée de mutation dans le journal externe `NSyncJournal`.
     *
     * @param string $recordId Identifiant de l'enregistrement concerné.
     * @param string $action Action effectuée (`'create'`, `'update'`, `'delete'`).
     * @param array<string, mixed>|null $data Données actuelles.
     * @param array<string, mixed>|null $oldData Anciennes données éventuelles.
     * @return void
     *
     * @example
     * // Enregistre une création dans le journal externe sans toucher la BDD métier.
     *
     * @example
     * // Enregistre une suppression avec les anciennes données dans NSyncJournal.
     */
    private function recordExternalEvent(string $recordId, string $action, ?array $data, ?array $oldData): void
    {
        $journal = $this->getSyncJournal();
        if ($journal === null) {
            $journal = new NSyncJournal();
            $this->syncJournal = $journal;
        }
        $journal->record($this->table, $recordId, $action, $data, $oldData);
    }

    /**
     * Protège un identifiant SQL par backticks.
     *
     * @param string $identifier Nom de table ou colonne.
     * @return string Identifiant échappé.
     *
     * @example
     * // 'users' -> '`users`'
     *
     * @example
     * // 'id' -> '`id`'
     */
    private function quoteIdentifier(string $identifier): string
    {
        $clean = str_replace('`', '``', NStr::trim($identifier));
        return "`{$clean}`";
    }

    /**
     * Construit une réponse d'erreur normalisée et la journalise.
     *
     * @param string $message Message d'erreur.
     * @return array{ok: bool, error: string} Réponse d'échec.
     *
     * @example
     * // Retourne ['ok' => false, 'error' => '...'].
     *
     * @example
     * // Journalise l'erreur dans NLog avant de retourner la réponse.
     */
    private function fail(string $message): array
    {
        NLog::error("NTableRequest({$this->table}): {$message}");
        return [
            'ok' => false,
            'error' => $message,
        ];
    }
}
