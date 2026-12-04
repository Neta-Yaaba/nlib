<?php

namespace NLib\Requests;

use NLib\Utils\NJson;
use NLib\Utils\NStr;
use PDO;

/**
 * Journal de synchronisation externe dédié (`sqlite` ou `jsonl`).
 *
 * Enregistre les opérations de mutation (`create`, `update`, `delete`) dans un stockage
 * séparé de la base de données métier du développeur, permettant aux clients de
 * récupérer les changements de façon incrémentale via `getEventsAfter()`.
 *
 * @example
 * $journal = new NSyncJournal(__DIR__ . '/storage/nlib_sync.sqlite');
 * $event = $journal->record('users', '42', 'create', ['id' => 42, 'name' => 'Alice']);
 *
 * @example
 * $pending = $journal->getEventsAfter(0, 'users', 50);
 */
class NSyncJournal
{
    private string $driver;
    private string $path;
    private ?PDO $pdo = null;
    private int $sequence = 0;

    /**
     * Initialise le journal externe (`sqlite` par défaut si `pdo_sqlite` est disponible, sinon `jsonl`).
     *
     * @param string|null $path Chemin du fichier `.sqlite` ou `.jsonl` (ou `'sqlite::memory:'`).
     * @param string|null $driver Pilote forcé (`'sqlite'` ou `'jsonl'`), ou `null` pour sélection automatique.
     *
     * @example
     * $journal = new NSyncJournal(__DIR__ . '/sync.sqlite');
     *
     * @example
     * $journal = new NSyncJournal(__DIR__ . '/sync.jsonl', 'jsonl');
     */
    public function __construct(?string $path = null, ?string $driver = null)
    {
        $requestedDriver = $driver !== null ? NStr::toLower(NStr::trim($driver)) : '';
        $hasSqlite = in_array('sqlite', PDO::getAvailableDrivers(), true);

        if ($requestedDriver === 'jsonl') {
            $this->driver = 'jsonl';
        } elseif ($requestedDriver === 'sqlite' && $hasSqlite) {
            $this->driver = 'sqlite';
        } else {
            $this->driver = $hasSqlite ? 'sqlite' : 'jsonl';
        }

        if ($path !== null && NStr::trim($path) !== '') {
            $this->path = NStr::trim($path);
        } else {
            $ext = $this->driver === 'sqlite' ? 'sqlite' : 'jsonl';
            $this->path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . "nlib_sync.{$ext}";
        }

        if ($this->driver === 'sqlite') {
            $this->initSqlite();
        } else {
            $this->initJsonl();
        }
    }

    /**
     * Retourne le pilote actif (`'sqlite'` ou `'jsonl'`).
     *
     * @return string Nom du pilote.
     *
     * @example
     * $driver = $journal->getDriver();
     *
     * @example
     * if ($journal->getDriver() === 'sqlite') { $latest = $journal->getLatestId(); }
     */
    public function getDriver(): string
    {
        return $this->driver;
    }

    /**
     * Retourne le chemin du stockage externe utilisé.
     *
     * @return string Chemin du fichier ou DSN mémoire.
     *
     * @example
     * $path = $journal->getPath();
     *
     * @example
     * $exists = is_file($journal->getPath());
     */
    public function getPath(): string
    {
        return $this->path;
    }

    /**
     * Enregistre un événement de mutation dans le journal externe.
     *
     * @param string $table Nom de la table concernée.
     * @param string $recordId Identifiant de l'enregistrement.
     * @param string $action Action effectuée (`'create'`, `'update'`, `'delete'`).
     * @param array<string, mixed>|null $data Données actuelles de l'enregistrement.
     * @param array<string, mixed>|null $oldData Données précédentes éventuelles.
     * @return array<string, mixed> Événement enregistré (`id`, `table`, `recordId`, `action`, `data`, `oldData`, `createdAt`).
     *
     * @example
     * $ev = $journal->record('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
     *
     * @example
     * $ev = $journal->record('users', '1', 'delete', null, ['id' => 1, 'name' => 'Alice']);
     */
    public function record(
        string $table,
        string $recordId,
        string $action,
        ?array $data = null,
        ?array $oldData = null
    ): array {
        $cleanTable = NStr::trim($table);
        $cleanAction = NStr::toLower(NStr::trim($action));
        $createdAt = gmdate('Y-m-d\TH:i:s\Z');

        if ($this->driver === 'sqlite' && $this->pdo !== null) {
            $stmt = $this->pdo->prepare(
                'INSERT INTO nlib_sync_events (table_name, record_id, action, data_json, old_data_json, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $cleanTable,
                $recordId,
                $cleanAction,
                $data !== null ? NJson::stringify($data) : null,
                $oldData !== null ? NJson::stringify($oldData) : null,
                $createdAt,
            ]);
            $id = (int) $this->pdo->lastInsertId();

            return [
                'id' => $id,
                'table' => $cleanTable,
                'recordId' => $recordId,
                'action' => $cleanAction,
                'data' => $data,
                'oldData' => $oldData,
                'createdAt' => $createdAt,
            ];
        }

        $this->sequence += 1;
        $event = [
            'id' => $this->sequence,
            'table' => $cleanTable,
            'recordId' => $recordId,
            'action' => $cleanAction,
            'data' => $data,
            'oldData' => $oldData,
            'createdAt' => $createdAt,
        ];

        $dir = dirname($this->path);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        @file_put_contents($this->path, NJson::stringify($event) . PHP_EOL, FILE_APPEND | LOCK_EX);

        return $event;
    }

    /**
     * Retourne les événements enregistrés après `$afterId` pour synchronisation incrémentale.
     *
     * @param int $afterId Identifiant du dernier événement déjà synchronisé.
     * @param string|null $table Filtre optionnel sur le nom de la table.
     * @param int $limit Nombre maximal d'événements retournés.
     * @return array<int, array<string, mixed>> Liste ordonnée des événements.
     *
     * @example
     * $events = $journal->getEventsAfter(0, 'users', 100);
     *
     * @example
     * $next = $journal->getEventsAfter($lastId);
     */
    public function getEventsAfter(int $afterId = 0, ?string $table = null, int $limit = 100): array
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $max = $limit > 0 ? $limit : 100;

        if ($this->driver === 'sqlite' && $this->pdo !== null) {
            $sql = 'SELECT * FROM nlib_sync_events WHERE id > ?';
            $params = [$afterId];
            if ($cleanTable !== null) {
                $sql .= ' AND table_name = ?';
                $params[] = $cleanTable;
            }
            $sql .= ' ORDER BY id ASC LIMIT ' . $max;

            $stmt = $this->pdo->prepare($sql);
            $stmt->execute($params);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            return array_map(static function (array $row): array {
                return [
                    'id' => (int) $row['id'],
                    'table' => (string) $row['table_name'],
                    'recordId' => (string) $row['record_id'],
                    'action' => (string) $row['action'],
                    'data' => is_string($row['data_json']) ? NJson::parse($row['data_json'], null) : null,
                    'oldData' => is_string($row['old_data_json']) ? NJson::parse($row['old_data_json'], null) : null,
                    'createdAt' => (string) $row['created_at'],
                ];
            }, $rows);
        }

        $events = $this->readJsonlEvents();
        $filtered = array_values(array_filter($events, static function (array $ev) use ($afterId, $cleanTable): bool {
            if ((int) ($ev['id'] ?? 0) <= $afterId) {
                return false;
            }
            if ($cleanTable !== null && ($ev['table'] ?? '') !== $cleanTable) {
                return false;
            }
            return true;
        }));

        return array_slice($filtered, 0, $max);
    }

    /**
     * Retourne le dernier identifiant d'événement enregistré.
     *
     * @return int Dernier identifiant (`0` si vide).
     *
     * @example
     * $lastId = $journal->getLatestId();
     *
     * @example
     * if ($journal->getLatestId() > $cursor) { $events = $journal->getEventsAfter($cursor); }
     */
    public function getLatestId(): int
    {
        if ($this->driver === 'sqlite' && $this->pdo !== null) {
            $val = $this->pdo->query('SELECT MAX(id) FROM nlib_sync_events')->fetchColumn();
            return $val !== false && $val !== null ? (int) $val : 0;
        }

        $events = $this->readJsonlEvents();
        if ($events === []) {
            return $this->sequence;
        }
        $last = end($events);
        return (int) ($last['id'] ?? $this->sequence);
    }

    /**
     * Compte le nombre d'événements présents dans le journal.
     *
     * @param string|null $table Filtre optionnel sur le nom de la table.
     * @return int Nombre d'événements.
     *
     * @example
     * $total = $journal->count();
     *
     * @example
     * $userEvents = $journal->count('users');
     */
    public function count(?string $table = null): int
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;

        if ($this->driver === 'sqlite' && $this->pdo !== null) {
            if ($cleanTable !== null) {
                $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM nlib_sync_events WHERE table_name = ?');
                $stmt->execute([$cleanTable]);
                return (int) $stmt->fetchColumn();
            }
            return (int) $this->pdo->query('SELECT COUNT(*) FROM nlib_sync_events')->fetchColumn();
        }

        $events = $this->readJsonlEvents();
        if ($cleanTable === null) {
            return count($events);
        }
        return count(array_filter($events, static fn (array $ev): bool => ($ev['table'] ?? '') === $cleanTable));
    }

    /**
     * Vide les événements du journal (globalement ou pour une table donnée).
     *
     * @param string|null $table Table ciblée ou `null` pour tout vider.
     * @return void
     *
     * @example
     * $journal->clear('users');
     *
     * @example
     * $journal->clear();
     */
    public function clear(?string $table = null): void
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;

        if ($this->driver === 'sqlite' && $this->pdo !== null) {
            if ($cleanTable !== null) {
                $stmt = $this->pdo->prepare('DELETE FROM nlib_sync_events WHERE table_name = ?');
                $stmt->execute([$cleanTable]);
                return;
            }
            $this->pdo->exec('DELETE FROM nlib_sync_events');
            return;
        }

        if ($cleanTable === null) {
            @file_put_contents($this->path, '', LOCK_EX);
            $this->sequence = 0;
            return;
        }

        $remaining = array_filter(
            $this->readJsonlEvents(),
            static fn (array $ev): bool => ($ev['table'] ?? '') !== $cleanTable
        );
        $lines = array_map(static fn (array $ev): string => NJson::stringify($ev), $remaining);
        @file_put_contents($this->path, $lines !== [] ? implode(PHP_EOL, $lines) . PHP_EOL : '', LOCK_EX);
    }

    /**
     * Initialise la base SQLite externe et crée la table `nlib_sync_events`.
     *
     * @return void
     *
     * @example
     * // Appelé automatiquement au constructeur lorsque le pilote est 'sqlite'.
     *
     * @example
     * // Crée le répertoire parent si nécessaire avant d'ouvrir PDO SQLite.
     */
    private function initSqlite(): void
    {
        $dsn = str_starts_with($this->path, 'sqlite:') ? $this->path : 'sqlite:' . $this->path;
        if (!str_contains($dsn, ':memory:')) {
            $dir = dirname($this->path);
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
        }

        $this->pdo = new PDO($dsn);
        $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->exec(
            'CREATE TABLE IF NOT EXISTS nlib_sync_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                table_name TEXT NOT NULL,
                record_id TEXT NOT NULL,
                action TEXT NOT NULL,
                data_json TEXT,
                old_data_json TEXT,
                created_at TEXT NOT NULL
            )'
        );
        $this->pdo->exec('CREATE INDEX IF NOT EXISTS idx_nlib_sync_table ON nlib_sync_events (table_name, id)');
    }

    /**
     * Initialise le fichier JSONL externe et restaure le compteur de séquence.
     *
     * @return void
     *
     * @example
     * // Appelé automatiquement au constructeur lorsque le pilote est 'jsonl'.
     *
     * @example
     * // Calcule le dernier ID existant si le fichier est déjà présent.
     */
    private function initJsonl(): void
    {
        $events = $this->readJsonlEvents();
        if ($events !== []) {
            $last = end($events);
            $this->sequence = (int) ($last['id'] ?? count($events));
        }
    }

    /**
     * Lit et décode toutes les lignes du fichier JSONL.
     *
     * @return array<int, array<string, mixed>> Événements décodés.
     *
     * @example
     * // Retourne [] si le fichier JSONL n'existe pas encore.
     *
     * @example
     * // Ignore les lignes vides ou JSON invalides.
     */
    private function readJsonlEvents(): array
    {
        if (!is_file($this->path)) {
            return [];
        }
        $content = @file_get_contents($this->path);
        if ($content === false || $content === '') {
            return [];
        }
        $lines = preg_split('/\R/', $content) ?: [];
        $events = [];
        foreach ($lines as $line) {
            $trimmed = NStr::trim($line);
            if ($trimmed === '') {
                continue;
            }
            $parsed = NJson::parse($trimmed, null);
            if (is_array($parsed)) {
                $events[] = $parsed;
            }
        }
        return $events;
    }
}
