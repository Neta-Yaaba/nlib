<?php

namespace NLib\Requests;

use NLib\Database\NDatabase;
use NLib\Log\NLog;
use NLib\Utils\NStr;

/**
 * Gestionnaire centralisé des instances `NTableRequest`.
 *
 * Enregistre les gestionnaires de tables par nom, partage l'instance `NDatabase`
 * commune et route les requêtes reçues par `execute()` vers le `NTableRequest` cible.
 *
 * @example
 * $manager = new NRequestManager(['db' => $db]);
 * $manager->addTableRequest('users', new NTableRequest(['table' => 'users', 'primaryKey' => 'id']));
 * $user = $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
 *
 * @example
 * $res = $manager->execute([
 *     'type' => ['table' => 'products', 'type' => 'INSERT'],
 *     'data' => ['name' => 'Pain', 'price' => 200],
 * ]);
 */
class NRequestManager
{
    /**
     * Dictionnaire des `NTableRequest` indexés par nom de table en minuscules.
     *
     * @var array<string, NTableRequest>
     */
    private array $tableRequests = [];

    /**
     * Instance `NDatabase` partagée par défaut avec les tables enregistrées.
     *
     * @var NDatabase|null
     */
    private ?NDatabase $db = null;

    /**
     * Journal de synchronisation externe partagé par défaut.
     *
     * @var NSyncJournal|null
     */
    private ?NSyncJournal $syncJournal = null;

    /**
     * Crée une nouvelle instance de `NRequestManager`.
     *
     * @param array<string, mixed> $options Options (`db` instance `NDatabase`, `syncJournal` instance `NSyncJournal`, `tables` tableau associatif `[nom => NTableRequest]`).
     *
     * @example
     * $manager = new NRequestManager(['db' => $db]);
     *
     * @example
     * $manager = new NRequestManager([
     *     'db' => $db,
     *     'syncJournal' => new NSyncJournal(__DIR__ . '/sync.sqlite'),
     *     'tables' => ['users' => new NTableRequest(['table' => 'users'])],
     * ]);
     */
    public function __construct(array $options = [])
    {
        if (isset($options['db']) && $options['db'] instanceof NDatabase) {
            $this->db = $options['db'];
        }

        if (isset($options['syncJournal']) && $options['syncJournal'] instanceof NSyncJournal) {
            $this->syncJournal = $options['syncJournal'];
        }

        if (isset($options['tables']) && is_array($options['tables'])) {
            foreach ($options['tables'] as $tableName => $tableRequest) {
                if ($tableRequest instanceof NTableRequest) {
                    $this->addTableRequest((string) $tableName, $tableRequest);
                }
            }
        }
    }

    /**
     * Retourne l'instance `NDatabase` partagée par ce gestionnaire.
     *
     * @return NDatabase|null Instance `NDatabase` ou `null`.
     *
     * @example
     * $db = $manager->getDb();
     *
     * @example
     * $driver = $manager->getDb()?->getDriver();
     */
    public function getDb(): ?NDatabase
    {
        return $this->db;
    }

    /**
     * Définit l'instance `NDatabase` partagée avec les tables enregistrées.
     *
     * @param NDatabase|null $db Instance `NDatabase`.
     * @return self Instance courante.
     *
     * @example
     * $manager->setDb($db);
     *
     * @example
     * $manager->setDb(null);
     */
    public function setDb(?NDatabase $db): self
    {
        $this->db = $db;
        return $this;
    }

    /**
     * Retourne le journal de synchronisation externe partagé par ce gestionnaire.
     *
     * @return NSyncJournal|null Journal externe ou `null`.
     *
     * @example
     * $journal = $manager->getSyncJournal();
     *
     * @example
     * $events = $manager->getSyncJournal()?->getEventsAfter(0) ?? [];
     */
    public function getSyncJournal(): ?NSyncJournal
    {
        return $this->syncJournal;
    }

    /**
     * Définit le journal de synchronisation externe partagé avec les tables enregistrées.
     *
     * @param NSyncJournal|null $journal Instance `NSyncJournal`.
     * @return self Instance courante.
     *
     * @example
     * $manager->setSyncJournal($journal);
     *
     * @example
     * $manager->setSyncJournal(null);
     */
    public function setSyncJournal(?NSyncJournal $journal): self
    {
        $this->syncJournal = $journal;
        return $this;
    }

    /**
     * Retourne la liste des noms de tables enregistrées.
     *
     * @return array<int, string> Noms des tables.
     *
     * @example
     * $tables = $manager->getTableNames(); // ['users', 'orders']
     *
     * @example
     * $total = count($manager->getTableNames());
     */
    public function getTableNames(): array
    {
        return array_keys($this->tableRequests);
    }

    /**
     * Retourne le nombre de gestionnaires de tables enregistrés.
     *
     * @return int Nombre de tables enregistrées.
     *
     * @example
     * $count = $manager->count();
     *
     * @example
     * if ($manager->count() === 0) { $manager->addTableRequest('users', new NTableRequest()); }
     */
    public function count(): int
    {
        return count($this->tableRequests);
    }

    /**
     * Enregistre un `NTableRequest` pour une table donnée.
     *
     * @param string $tableName Nom de la table.
     * @param NTableRequest $tableRequest Instance à enregistrer.
     * @return self Instance courante.
     *
     * @example
     * $manager->addTableRequest('users', new NTableRequest(['table' => 'users', 'primaryKey' => 'id']));
     *
     * @example
     * $manager->addTableRequest('logs', new NTableRequest());
     */
    public function addTableRequest(string $tableName, NTableRequest $tableRequest): self
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '') {
            NLog::error('NRequestManager::addTableRequest: Nom de table invalide.');
            return $this;
        }

        if ($tableRequest->getTable() === '') {
            $tableRequest->setTable(NStr::trim($tableName));
        }

        $tableRequest->setRequest($this);
        if ($tableRequest->getDb() === null && $this->db !== null) {
            $tableRequest->setDb($this->db);
        }
        if ($tableRequest->getSyncJournal() === null && $this->syncJournal !== null) {
            $tableRequest->setSyncJournal($this->syncJournal);
        }

        $this->tableRequests[$cleanName] = $tableRequest;
        return $this;
    }

    /**
     * Vérifie si un gestionnaire de table est enregistré pour `$tableName`.
     *
     * @param string $tableName Nom de la table.
     * @return bool `true` si enregistré, sinon `false`.
     *
     * @example
     * $exists = $manager->hasTableRequest('users');
     *
     * @example
     * if (!$manager->hasTableRequest('logs')) { $manager->addTableRequest('logs', new NTableRequest()); }
     */
    public function hasTableRequest(string $tableName): bool
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        return $cleanName !== '' && isset($this->tableRequests[$cleanName]);
    }

    /**
     * Retourne le `NTableRequest` associé à `$tableName`, ou `null`.
     *
     * @param string $tableName Nom de la table.
     * @return NTableRequest|null Instance associée ou `null`.
     *
     * @example
     * $usersTr = $manager->getTableRequest('users');
     *
     * @example
     * $missing = $manager->getTableRequest('unknown'); // null
     */
    public function getTableRequest(string $tableName): ?NTableRequest
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '') {
            return null;
        }
        return $this->tableRequests[$cleanName] ?? null;
    }

    /**
     * Supprime le gestionnaire associé à `$tableName`.
     *
     * @param string $tableName Nom de la table.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * $removed = $manager->removeTableRequest('logs');
     *
     * @example
     * $removed = $manager->removeTableRequest('inexistant'); // false
     */
    public function removeTableRequest(string $tableName): bool
    {
        $cleanName = NStr::toLower(NStr::trim($tableName));
        if ($cleanName === '' || !isset($this->tableRequests[$cleanName])) {
            return false;
        }

        $this->tableRequests[$cleanName]->setRequest(null);
        unset($this->tableRequests[$cleanName]);
        return true;
    }

    /**
     * Supprime tous les gestionnaires de tables enregistrés.
     *
     * @return void
     *
     * @example
     * $manager->clear();
     *
     * @example
     * $manager->clear();
     * $count = $manager->count(); // 0
     */
    public function clear(): void
    {
        foreach ($this->tableRequests as $tr) {
            $tr->setRequest(null);
        }
        $this->tableRequests = [];
    }

    /**
     * Route une requête vers le `NTableRequest` cible (`$req['table']` ou `$req['type']['table']`) et l'exécute.
     *
     * @param array<string, mixed> $req Paramètres de la requête.
     * @return mixed Résultat retourné par `NTableRequest::execute()`, ou réponse d'erreur si introuvable.
     *
     * @example
     * $res = $manager->execute(['table' => 'users', 'type' => 'GET', 'id' => 1]);
     *
     * @example
     * $res = $manager->execute(['type' => ['table' => 'users', 'type' => 'GETS'], 'limit' => 10]);
     */
    public function execute(array $req = []): mixed
    {
        $tableName = $this->resolveTableName($req);
        if ($tableName === null) {
            NLog::error('NRequestManager::execute: Nom de table manquant dans la requête.');
            return [
                'ok' => false,
                'error' => 'Nom de table manquant dans la requête.',
            ];
        }

        $tableRequest = $this->getTableRequest($tableName);
        if ($tableRequest === null) {
            NLog::error("NRequestManager::execute: Aucun NTableRequest enregistré pour \"{$tableName}\".");
            return [
                'ok' => false,
                'error' => "Table non enregistrée : \"{$tableName}\".",
            ];
        }

        return $tableRequest->execute($req);
    }

    /**
     * Libère les gestionnaires de tables et les références internes.
     *
     * @return void
     *
     * @example
     * $manager->destroy();
     *
     * @example
     * $manager->destroy();
     * $count = $manager->count(); // 0
     */
    public function destroy(): void
    {
        foreach ($this->tableRequests as $tr) {
            $tr->destroy();
        }
        $this->tableRequests = [];
        $this->db = null;
        $this->syncJournal = null;
    }

    /**
     * Extrait le nom de la table depuis `$req['table']` ou `$req['type']['table']`.
     *
     * @param array<string, mixed> $req Paramètres de la requête.
     * @return string|null Nom de la table ou `null` si absent.
     *
     * @example
     * // ['table' => 'users'] -> 'users'
     *
     * @example
     * // ['type' => ['table' => 'orders', 'type' => 'GET']] -> 'orders'
     */
    private function resolveTableName(array $req): ?string
    {
        if (isset($req['table']) && is_string($req['table']) && NStr::trim($req['table']) !== '') {
            return NStr::trim($req['table']);
        }
        if (isset($req['type']) && is_array($req['type'])) {
            $nested = $req['type']['table'] ?? '';
            if (is_string($nested) && NStr::trim($nested) !== '') {
                return NStr::trim($nested);
            }
        }
        return null;
    }
}
