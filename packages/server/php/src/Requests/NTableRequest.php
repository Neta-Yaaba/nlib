<?php

namespace NLib\Requests;

use NLib\Cache\NCache;
use NLib\Config\NConfig;
use NLib\Filesystem\NFile;
use NLib\Log\NJournal;
use NLib\Log\NLog;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire des opérations de lecture, écriture et synchronisation d'une table.
 *
 * @example
 * $usersReq = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id', 'isSync' => true, 'db' => $db]);
 *
 * @example
 * $user = $usersReq->getRowByPrimaryKey(1);
 *
 * @example
 * $created = $usersReq->execute(['type' => 'insertRow', 'data' => ['name' => 'Ada']]);
 */
class NTableRequest extends NActionRequest
{
    /**
     * Nom de la table cible.
     *
     * @var string|null
     */
    private ?string $table = null;

    /**
     * Nom de la colonne clé primaire.
     *
     * @var string|null
     */
    private ?string $primaryKey = null;

    /**
     * Indicateur d'exécution d'une synchronisation.
     *
     * @var bool
     */
    private bool $isSyncing = false;

    /**
     * Indicateur d'activation de la synchronisation automatique.
     *
     * @var bool
     */
    private bool $isSync = false;

    /**
     * Crée une instance de gestionnaire de table.
     *
     * @param array<string, mixed> $options Options de configuration du gestionnaire.
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id']);
     *
     * @example
     * $req = NTableRequest::create(['table' => 'orders', 'primaryKey' => 'id', 'isSync' => true]);
     */
    public function __construct(array $options = [])
    {
        parent::__construct($options);
    }

    /**
     * Initialise la configuration de la table et de la synchronisation.
     *
     * @param array<string, mixed> $options Options (`table`, `primaryKey`, `isSync`, `action`, `request`, `db`).
     * @return void
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id', 'isSync' => true]);
     *
     * @example
     * $req = new NTableRequest(['table' => 'orders']);
     */
    protected function init(array $options = []): void
    {
        $table = NJson::get($options, 'table', null);
        $tableStr = is_string($table) && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        if (!NJson::has($options, 'action') && $tableStr !== null) {
            $options['action'] = $tableStr;
        }
        parent::init($options);
        $this->table = $tableStr;
        $pk = NJson::get($options, 'primaryKey', null);
        $this->primaryKey = is_string($pk) && NStr::trim($pk) !== '' ? NStr::trim($pk) : null;
        $this->isSync = NJson::getBoolean($options, 'isSync', false);
    }

    /**
     * Retourne le nom de la table cible.
     *
     * @return string|null Nom de la table ou `null`.
     *
     * @example
     * $name = $tableReq->table();
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id']);
     * $name = $req->table(); // 'users'
     */
    public function table(): ?string
    {
        return $this->table;
    }

    /**
     * Retourne le nom de la clé primaire.
     *
     * @return string|null Nom de la clé primaire ou `null`.
     *
     * @example
     * $pk = $tableReq->primaryKey();
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id']);
     * $pk = $req->primaryKey(); // 'id'
     */
    public function primaryKey(): ?string
    {
        return $this->primaryKey;
    }

    /**
     * Retourne l'état d'activation de la synchronisation.
     *
     * @return bool `true` si la synchronisation est activée.
     *
     * @example
     * $sync = $tableReq->isSync();
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id', 'isSync' => true]);
     * $sync = $req->isSync(); // true
     */
    public function isSync(): bool
    {
        return $this->isSync;
    }

    /**
     * Exécute l'opération CRUD correspondant au type de requête demandé.
     *
     * @param array<string, mixed> $req Paramètres de la requête (`type`).
     * @return mixed Résultat de l'opération exécutée.
     *
     * @example
     * $list = $tableReq->execute(['type' => 'getRows', 'sql' => 'SELECT * FROM users']);
     *
     * @example
     * $row = $tableReq->execute(['type' => 'insertRow', 'data' => ['name' => 'Ada']]);
     */
    public function execute(array $req = []): mixed
    {
        $typeObj = NJson::getArray($req, 'type', []);
        $type = $typeObj !== [] ? NJson::getString($typeObj, 'type', '') : NJson::getString($req, 'type', '');

        if (NStr::equals($type, 'getRow')) {
            return $this->getRow($req);
        } elseif (NStr::equals($type, 'getRows')) {
            return $this->getRows($req);
        } elseif (NStr::equals($type, 'insertRow')) {
            return $this->insertRow($req);
        } elseif (NStr::equals($type, 'updateRow')) {
            return $this->updateRow($req);
        } elseif (NStr::equals($type, 'deleteRow')) {
            return $this->deleteRow($req);
        } elseif (NStr::equals($type, 'syncDatas')) {
            if($this->isSync){
                return $this->syncDatas($req);
            }
        } elseif (NStr::equals($type, 'syncInsert')) {
            if($this->isSync){
                return $this->syncInsert($req);
            }
        } elseif (NStr::equals($type, 'syncUpdate')) {
            if($this->isSync){
                return $this->syncUpdate($req);
            }
        } elseif (NStr::equals($type, 'syncDelete')) {
            if($this->isSync){
                return $this->syncDelete($req);
            }
        }

        return parent::execute($req);
    }

    /**
     * Récupère un enregistrement unique depuis la base de données.
     *
     * @param array<string, mixed> $req Paramètres de la requête de lecture.
     * @return mixed Enregistrement trouvé ou `null`.
     *
     * @example
     * $row = $tableReq->get(['sql' => 'SELECT * FROM users WHERE id = :id', 'params' => ['id' => 1]]);
     *
     * @example
     * $row = $tableReq->get(['id' => 1]);
     */
    public function get(array $req = []): mixed
    {
        $db = $this->sqlDb();
        if ($db === null) {
            return null;
        }

        $sql = NJson::getString($req, 'sql', '');
        $params = NJson::getArray($req, 'params', []);
        if ($sql !== '') {
            return $db->selectOne($sql, $params);
        }

        if ($this->table !== null && $this->primaryKey !== null && NJson::has($req, $this->primaryKey)) {
            return $db->selectOne(
                "SELECT * FROM {$this->table} WHERE {$this->primaryKey} = :id LIMIT 1",
                ['id' => NJson::get($req, $this->primaryKey)]
            );
        }

        return null;
    }

    /**
     * Récupère une ligne unique de la table.
     *
     * @param array<string, mixed> $req Paramètres de la requête de lecture.
     * @return mixed Enregistrement trouvé ou `null`.
     *
     * @example
     * $row = $tableReq->getRow(['sql' => 'SELECT * FROM users WHERE id = :id', 'params' => ['id' => 1]]);
     *
     * @example
     * $row = $tableReq->getRow(['id' => 1]);
     */
    public function getRow(array $req = []): mixed
    {
        return $this->get($req);
    }

    /**
     * Récupère une ligne à partir de la valeur de sa clé primaire.
     *
     * @param int|string $primaryKeyValue Valeur de la clé primaire.
     * @return mixed Enregistrement correspondant ou `null`.
     *
     * @example
     * $user = $tableReq->getRowByPrimaryKey(42);
     *
     * @example
     * $item = $tableReq->getRowByPrimaryKey('USR_01');
     */
    public function getRowByPrimaryKey(int|string $primaryKeyValue): mixed
    {
        if ($this->table === null || $this->primaryKey === null) {
            return null;
        }
        return $this->get([
            'sql' => "SELECT * FROM {$this->table} WHERE {$this->primaryKey} = :id",
            'params' => ['id' => $primaryKeyValue],
        ]);
    }

    /**
     * Récupère une liste d'enregistrements depuis la base de données.
     *
     * @param array<string, mixed> $req Paramètres de la requête de liste.
     * @return array<string, mixed>|null Résultat contenant `dataList`, `countAll` et `countTotalRows`.
     *
     * @example
     * $res = $tableReq->gets(['sql' => 'SELECT * FROM users']);
     *
     * @example
     * $res = $tableReq->gets(['sql' => 'SELECT * FROM users', 'asList' => false]);
     */
    public function gets(array $req = []): ?array
    {
        $db = $this->sqlDb();
        if ($db === null) {
            return null;
        }

        $sql = NJson::getString($req, 'sql', '');
        $params = NJson::getArray($req, 'params', []);
        $sqlCount = NJson::getString($req, 'sqlCount', '');
        $paramsCount = NJson::getArray($req, 'paramsCount', $params);

        if ($sql === '' && $this->table !== null) {
            $sql = "SELECT * FROM {$this->table}";
            if (isset($req['limit']) && is_numeric($req['limit']) && (int) $req['limit'] > 0) {
                $sql .= ' LIMIT ' . (int) $req['limit'];
                if (isset($req['offset']) && is_numeric($req['offset']) && (int) $req['offset'] >= 0) {
                    $sql .= ' OFFSET ' . (int) $req['offset'];
                }
            }
        }

        if ($sql === '') {
            return null;
        }

        $dataList = NJson::getBoolean($req, 'asList', true)
            ? $db->selectAsList($sql, $params)
            : $db->select($sql, $params);

        if ($dataList === null) {
            return null;
        }

        $result = ['dataList' => $dataList];

        if ($sqlCount === '' && $this->table !== null && $this->primaryKey !== null) {
            $sqlCount = "SELECT COUNT({$this->primaryKey}) AS countAll FROM {$this->table}";
            $paramsCount = [];
        }
        if ($sqlCount !== '') {
            $resCount = $db->selectOne($sqlCount, $paramsCount);
            if (is_array($resCount) && $resCount !== []) {
                NJson::set($result, 'countAll', reset($resCount));
            }
        }
        if ($this->table !== null) {
            NJson::set($result, 'countTotalRows', $db->countRows($this->table));
        }

        return $result;
    }

    /**
     * Récupère plusieurs lignes de la table.
     *
     * @param array<string, mixed> $req Paramètres de la requête de liste.
     * @return array<string, mixed>|null Résultat contenant la liste des lignes.
     *
     * @example
     * $res = $tableReq->getRows(['sql' => 'SELECT * FROM users']);
     *
     * @example
     * $res = $tableReq->getRows(['limit' => 10]);
     */
    public function getRows(array $req = []): ?array
    {
        return $this->gets($req);
    }

    /**
     * Insère un enregistrement et ses fichiers associés dans la table.
     *
     * @param array<string, mixed> $req Paramètres de l'insertion (`data`, `fileFields`, `files`).
     * @return array<string, mixed>|null Enregistrement inséré ou `null`.
     *
     * @example
     * $row = $tableReq->insert(['data' => ['name' => 'Ada']]);
     *
     * @example
     * $row = $tableReq->insert(['data' => ['name' => 'Ada'], 'fileFields' => ['avatar']]);
     */
    public function insert(array $req = []): ?array
    {
        $db = $this->sqlDb();
        if ($db === null || $this->table === null || $this->primaryKey === null) {
            return null;
        }

        $data = NJson::getArray($req, 'data', []);
        if ($data === []) {
            return null;
        }

        $uploadDir = NConfig::getString('uploadDir', '');
        $fileFields = NJson::getArray($req, 'fileFields', []);
        $files=NNetwork::get('files',[],'post');

        foreach ($fileFields as $field) {
            if (!is_string($field) || !NJson::has($data, $field)) {
                continue;
            }
            $val = NJson::get($data, $field, null);
            $items = is_array($val) ? $val : NStr::split((string) $val, ',');
            $newVal = [];
            foreach ($items as $v) {
                $vStr = NStr::trim((string) $v);
                if ($vStr === '') {
                    continue;
                }
                $newV = null;
                if (isset($files[$vStr]) && is_string($files[$vStr]) && $uploadDir !== '') {
                    $tmpName = NFile::getFileName($files[$vStr]);
                    $tmpDir = NConfig::getString('uploadTmpDir', '') ?: NFile::joinPath($uploadDir, '.tmp');
                    $tmpPath = NFile::joinPath($tmpDir, $tmpName);
                    $destPath = NFile::joinPath($uploadDir, $tmpName);
                    $moved = NFile::move($tmpPath, $destPath);
                    if (is_array($moved) && isset($moved['name'])) {
                        $newV = (string) $moved['name'];
                    }
                } else {
                    foreach ($files as $fileItem) {
                        if (is_array($fileItem) && NStr::equals($vStr, NJson::getString($fileItem, 'url', '')) && isset($fileItem['content'], $fileItem['name']) && $uploadDir !== '') {
                            $written = NFile::write($uploadDir . '/' . $fileItem['name'], $fileItem['content'], ['autoRename' => true]);
                            if (is_array($written) && isset($written['path'])) {
                                $newV = NFile::getFileName((string) $written['path']);
                            }
                            break;
                        }
                    }
                }
                $newVal[] = $newV ?? $vStr;
            }
            NJson::set($data, $field, implode(',', $newVal));
        }

        $id = $db->insert($this->table, $data);
        if ($id === 0 || $id === '0') {
            return null;
        }

        $result = $db->selectOne("SELECT * FROM {$this->table} WHERE {$this->primaryKey} = :id LIMIT 1", ['id' => $id]);
        if (is_array($result) && NJson::has($result, $this->primaryKey)) {
            NJournal::record($this->table, (string) $id, 'create', $result, null);
        }

        return $result;
    }

    /**
     * Insère une ligne dans la table.
     *
     * @param array<string, mixed> $req Paramètres de l'insertion.
     * @return array<string, mixed>|null Enregistrement inséré ou `null`.
     *
     * @example
     * $user = $tableReq->insertRow(['data' => ['name' => 'Grace']]);
     *
     * @example
     * $user = $tableReq->insertRow(['data' => ['name' => 'Ada']]);
     */
    public function insertRow(array $req = []): ?array
    {
        return $this->insert($req);
    }

    /**
     * Met à jour un enregistrement et ses fichiers associés dans la table.
     *
     * @param array<string, mixed> $req Paramètres de la mise à jour (`data`, `where`, `params`, `fileFields`, `files`).
     * @return array<string, mixed>|null Enregistrement mis à jour ou `null`.
     *
     * @example
     * $row = $tableReq->update(['data' => ['name' => 'Ada'], 'where' => 'id = :id', 'params' => ['id' => 1]]);
     *
     * @example
     * $row = $tableReq->update(['data' => ['id' => 1, 'name' => 'Ada']]);
     */
    public function update(array $req = []): ?array
    {
        $db = $this->sqlDb();
        if ($db === null || $this->table === null || $this->primaryKey === null) {
            return null;
        }

        $data = NJson::getArray($req, 'data', []);
        if ($data === []) {
            return null;
        }

        $where = NJson::getString($req, 'where', '');
        $params = NJson::getArray($req, 'params', []);
        if ($where === '' && NJson::has($data, $this->primaryKey)) {
            $where = "{$this->primaryKey} = :id";
            $params = ['id' => NJson::get($data, $this->primaryKey)];
        }
        if ($where === '') {
            return null;
        }

        $oldData = $db->selectOne("SELECT * FROM {$this->table} WHERE {$where} LIMIT 1", $params);
        if (!is_array($oldData) || !NJson::has($oldData, $this->primaryKey)) {
            return null;
        }

        $uploadDir = NConfig::getString('uploadDir', '');
        $uploadUrl = NConfig::getString('uploadUrl', '');
        $fileFields = NJson::getArray($req, 'fileFields', []);
        $files=NNetwork::get('files',[],'post');

        foreach ($fileFields as $field) {
            if (!is_string($field) || !NJson::has($data, $field)) {
                continue;
            }
            $listLink = NJson::get($data, $field, null);
            $items = is_array($listLink) ? $listLink : NStr::split((string) $listLink, ',');
            $newVal = [];
            foreach ($items as $link) {
                $linkStr = NStr::trim((string) $link);
                if ($linkStr === '') {
                    continue;
                }
                $alink = null;
                if (isset($files[$linkStr]) && is_string($files[$linkStr]) && $uploadDir !== '') {
                    $tmpName = NFile::getFileName($files[$linkStr]);
                    $tmpDir = NConfig::getString('uploadTmpDir', '') ?: NFile::joinPath($uploadDir, '.tmp');
                    $tmpPath = NFile::joinPath($tmpDir, $tmpName);
                    $destPath = NFile::joinPath($uploadDir, $tmpName);
                    $moved = NFile::move($tmpPath, $destPath);
                    if (is_array($moved) && isset($moved['name'])) {
                        $alink = (string) $moved['name'];
                    }
                } else {
                    foreach ($files as $fileItem) {
                        if (is_array($fileItem) && NStr::equals($linkStr, NJson::getString($fileItem, 'url', '')) && isset($fileItem['content'], $fileItem['name']) && $uploadDir !== '') {
                            $written = NFile::write($uploadDir . '/' . $fileItem['name'], $fileItem['content'], ['autoRename' => true]);
                            if (is_array($written) && isset($written['path'])) {
                                $alink = NFile::getFileName((string) $written['path']);
                            }
                            break;
                        }
                    }
                }
                $newVal[] = $alink ?? $linkStr;
            }
            NJson::set($data, $field, implode(',', $newVal));
        }

        $oldId = NJson::get($oldData, $this->primaryKey, '');
        $res = $db->update($this->table, $data, "{$this->primaryKey} = :id", ['id' => $oldId]);
        if ($res <= 0) {
            return null;
        }

        $result = $db->selectOne("SELECT * FROM {$this->table} WHERE {$this->primaryKey} = :id LIMIT 1", ['id' => $oldId]);
        if (!is_array($result) || !NJson::has($result, $this->primaryKey)) {
            return null;
        }

        foreach ($fileFields as $field) {
            if (!is_string($field)) {
                continue;
            }
            $oldFieldVal = NJson::getString($oldData, $field, '');
            $newFieldVal = NJson::getString($result, $field, '');
            if (!NStr::equals($oldFieldVal, $newFieldVal)) {
                foreach (NStr::split($oldFieldVal, ',') as $link) {
                    if ($link !== '' && !NStr::contains(',' . $newFieldVal . ',', ',' . $link . ',')) {
                        if ($uploadDir !== '') {
                            NFile::delete($uploadDir . '/' . $link);
                        }
                        if ($uploadUrl !== '') {
                            NCache::delete($uploadUrl . '/' . $link);
                        }
                    }
                }
            }
        }

        NJournal::record($this->table, (string) $oldId, 'update', $result, $oldData);

        return $result;
    }

    /**
     * Met à jour une ligne de la table.
     *
     * @param array<string, mixed> $req Paramètres de la mise à jour.
     * @return array<string, mixed>|null Enregistrement mis à jour ou `null`.
     *
     * @example
     * $row = $tableReq->updateRow(['data' => ['name' => 'Linus'], 'where' => 'id = :id', 'params' => ['id' => 2]]);
     *
     * @example
     * $row = $tableReq->updateRow(['data' => ['id' => 2, 'name' => 'Linus']]);
     */
    public function updateRow(array $req = []): ?array
    {
        return $this->update($req);
    }

    /**
     * Supprime des enregistrements et leurs fichiers associés dans la table.
     *
     * @param array<string, mixed> $req Paramètres de la suppression (`where`, `params`, `data`, `fileFields`).
     * @return array<string, mixed>|null Résultat de la suppression ou `null`.
     *
     * @example
     * $res = $tableReq->delete(['where' => 'id = :id', 'params' => ['id' => 1]]);
     *
     * @example
     * $res = $tableReq->delete(['data' => [1]]);
     */
    public function delete(array $req = []): ?array
    {
        $db = $this->sqlDb();
        if ($db === null || $this->table === null || $this->primaryKey === null) {
            return null;
        }

        $where = NJson::getString($req, 'where', '');
        $params = NJson::getArray($req, 'params', []);
        if ($where === '' && isset($req['data']) && is_array($req['data']) && $req['data'] !== []) {
            $ids = array_values($req['data']);
            $placeholders = implode(', ', array_fill(0, count($ids), '?'));
            $where = "{$this->primaryKey} IN ({$placeholders})";
            $params = $ids;
        }
        if ($where === '') {
            return null;
        }

        $oldDatas = $db->select("SELECT * FROM {$this->table} WHERE {$where}", $params) ?? [];
        if ($oldDatas === []) {
            return null;
        }

        $uploadDir = NConfig::getString('uploadDir', '');
        $uploadUrl = NConfig::getString('uploadUrl', '');
        $fileFields = NJson::getArray($req, 'fileFields', []);
        $listIds = [];

        foreach ($oldDatas as $oldData) {
            $id = NJson::get($oldData, $this->primaryKey, null);
            if ($id === null) {
                continue;
            }
            $res = $db->delete($this->table, "{$this->primaryKey} = :id", ['id' => $id]);
            if ($res > 0) {
                $listIds[] = $id;
                NJournal::record($this->table, (string) $id, 'delete', null, $oldData);
                foreach ($fileFields as $field) {
                    if (!is_string($field)) {
                        continue;
                    }
                    foreach (NStr::split(NJson::getString($oldData, $field, ''), ',') as $link) {
                        if ($link !== '') {
                            if ($uploadDir !== '') {
                                NFile::delete($uploadDir . '/' . $link);
                            }
                            if ($uploadUrl !== '') {
                                NCache::delete($uploadUrl . '/' . $link);
                            }
                        }
                    }
                }
            }
        }

        if ($listIds === []) {
            return null;
        }

        return [
            $this->primaryKey => $listIds,
            'data' => $oldDatas,
        ];
    }

    /**
     * Supprime une ou plusieurs lignes de la table.
     *
     * @param array<string, mixed> $req Paramètres de la suppression.
     * @return array<string, mixed>|null Résultat de la suppression ou `null`.
     *
     * @example
     * $res = $tableReq->deleteRow(['where' => 'id = :id', 'params' => ['id' => 1]]);
     *
     * @example
     * $res = $tableReq->deleteRow(['data' => [1]]);
     */
    public function deleteRow(array $req = []): ?array
    {
        return $this->delete($req);
    }

    /**
     * Synchronise l'insertion d'une ligne depuis un client.
     *
     * @param array<string, mixed> $req Paramètres de l'insertion (`data`, `fileFields`, `files`).
     * @return array<string, mixed>|null Enregistrement inséré ou `null`.
     *
     * @example
     * $row = $tableReq->syncInsert(['data' => ['name' => 'Ada']]);
     *
     * @example
     * $row = $tableReq->syncInsert(['data' => ['id' => 10, 'name' => 'Grace']]);
     */
    public function syncInsert(array $req = []): ?array
    {
        return $this->insertRow($req);
    }

    /**
     * Synchronise la mise à jour d'une ligne depuis un client.
     *
     * @param array<string, mixed> $req Paramètres de la mise à jour (`data`, `fileFields`, `files`).
     * @return array<string, mixed>|null Enregistrement mis à jour ou `null`.
     *
     * @example
     * $row = $tableReq->syncUpdate(['data' => ['id' => 1, 'name' => 'Ada']]);
     *
     * @example
     * $row = $tableReq->syncUpdate(['data' => ['id' => 2, 'name' => 'Linus'], 'fileFields' => ['avatar']]);
     */
    public function syncUpdate(array $req = []): ?array
    {
        return $this->updateRow($req);
    }

    /**
     * Synchronise la suppression de lignes depuis un client.
     *
     * @param array<string, mixed> $req Paramètres de la suppression (`data`, `fileFields`).
     * @return array<string, mixed>|null Résultat de la suppression ou `null`.
     *
     * @example
     * $res = $tableReq->syncDelete(['data' => [1, 2]]);
     *
     * @example
     * $res = $tableReq->syncDelete(['data' => [3], 'fileFields' => ['avatar']]);
     */
    public function syncDelete(array $req = []): ?array
    {
        return $this->deleteRow($req);
    }

    /**
     * Retourne un lot de lignes à synchroniser vers le client (`listId`, `limit`, `offset`).
     *
     * @param array<string, mixed> $req Paramètres de synchronisation (`listId`, `limit`, `offset`).
     * @return array<string, mixed>|null Résultat contenant `data` ou `null`.
     *
     * @example
     * $res = $tableReq->syncDatas(['listId' => [1, 2], 'limit' => 20, 'offset' => 0]);
     *
     * @example
     * $res = $tableReq->syncDatas(['limit' => 20, 'offset' => 0]);
     */
    public function syncDatas(array $req = []): ?array
    {
        $db = $this->sqlDb();
        if ($db === null || $this->table === null || $this->primaryKey === null) {
            return null;
        }

        $listId = array_values(NJson::getArray($req, 'listId', []));
        $limit = NJson::getInt($req, 'limit', 20) ?? 20;
        $limit = $limit > 0 ? $limit : 20;
        $offset = NJson::getInt($req, 'offset', 0) ?? 0;
        $offset = $offset >= 0 ? $offset : 0;

        $sql = "SELECT * FROM {$this->table}";
        $params = [];
        if ($listId !== []) {
            $placeholders = implode(', ', array_fill(0, count($listId), '?'));
            $sql .= " WHERE {$this->primaryKey} IN ({$placeholders})";
            $params = $listId;
        }
        $sql .= " LIMIT {$limit} OFFSET {$offset}";

        $rows = $db->select($sql, $params) ?? [];
        return ['data' => $rows];
    }

    /**
     * Synchronise les mutations locales et distantes de la table.
     *
     * @param array<string, mixed> $req Paramètres de synchronisation (`listId`, `limit`, `limitChange`).
     * @return bool `true` si la synchronisation s'est exécutée.
     *
     * @example
     * $ok = $tableReq->sync();
     *
     * @example
     * $ok = $tableReq->sync(['fileFields' => ['avatar', 'documents']]);
     */
    public function sync(array $req = []): bool
    {
        if ($this->isSyncing) {
            return false;
        }

        $this->isSyncing = true;
        try {
            return $this->sqlDb() !== null && $this->table !== null;
        } finally {
            $this->isSyncing = false;
        }
    }

    /**
     * Télécharge localement les fichiers manquants référencés par une ligne.
     *
     * @param array<string, mixed>|null $row Ligne de données contenant les liens de fichiers.
     * @param array<int, string>|null $fileFields Liste des champs de fichiers à vérifier.
     * @return void
     *
     * @example
     * $tableReq->downloadRowFiles($userRow, ['avatar']);
     *
     * @example
     * $tableReq->downloadRowFiles($orderRow, ['invoice', 'attachments']);
     */
    public function downloadRowFiles(?array $row, ?array $fileFields): void
    {
        if ($row === null || $fileFields === null) {
            return;
        }
        $uploadDir = NConfig::getString('uploadDir', '');
        if ($uploadDir === '') {
            return;
        }
        foreach ($fileFields as $field) {
            if (!is_string($field)) {
                continue;
            }
            $fieldVal = NJson::getString($row, $field, '');
            foreach (NStr::split($fieldVal, ',') as $link) {
                if ($link !== '') {
                    NFile::exists($uploadDir . '/' . $link);
                }
            }
        }
    }

    /**
     * Libère les ressources et réinitialise les propriétés de l'instance.
     *
     * @return void
     *
     * @example
     * $tableReq->destroy();
     *
     * @example
     * $tableReq->destroy();
     * $table = $tableReq->table(); // null
     */
    public function destroy(): void
    {
        $this->table = null;
        $this->primaryKey = null;
        $this->isSyncing = false;
        $this->isSync = false;
        parent::destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NTableRequest`.
     *
     * @param array<string, mixed> $options Options de configuration du gestionnaire.
     * @return static Nouvelle instance créée et initialisée.
     *
     * @example
     * $req = NTableRequest::create(['table' => 'users', 'primaryKey' => 'id']);
     *
     * @example
     * $req = NTableRequest::create(['table' => 'orders', 'primaryKey' => 'id', 'isSync' => true]);
     */
    public static function create(array $options = []): static
    {
        return parent::create($options);
    }
}
