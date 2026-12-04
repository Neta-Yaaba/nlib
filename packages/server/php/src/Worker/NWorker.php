<?php

namespace NLib\Worker;

use NLib\Log\NLog;
use NLib\System\NSys;
use NLib\Utils\NJson;
use NLib\Utils\NStr;
use PDO;
use Throwable;

/**
 * Gestionnaire statique de tâches en arrière-plan à sélection automatique d'un moteur unique (`process`, `fpm`, `shutdown`).
 *
 * Sélectionne automatiquement le mode d'exécution le plus efficace disponible dans
 * l'environnement PHP (`process` CLI détaché, `fpm` via `fastcgi_finish_request`, ou `shutdown`),
 * fournit un registre d'actions (`register`, `request`) et une file de tâches persistante
 * externe (SQLite ou JSONL).
 *
 * @example
 * NWorker::register('send_email', static function (array $params): array {
 *     return ['sent' => true, 'to' => $params['to'] ?? ''];
 * });
 * $res = NWorker::dispatch('send_email', ['to' => 'alice@test.com']);
 *
 * @example
 * // Dans un script CLI ou Cron :
 * $processed = NWorker::work();
 */
class NWorker
{
    /**
     * Handlers enregistrés indexés par nom d'action.
     *
     * @var array<string, callable>
     */
    private static array $handlers = [];

    /**
     * Tâches différées en attente pour les modes `fpm` et `shutdown`.
     *
     * @var array<int, string>
     */
    private static array $deferredJobIds = [];

    /**
     * Indique si le hook de fin de requête (`register_shutdown_function`) a déjà été installé.
     *
     * @var bool
     */
    private static bool $shutdownRegistered = false;

    /**
     * Indique si `fastcgi_finish_request()` a déjà été appelé sur la requête courante.
     *
     * @var bool
     */
    private static bool $fpmFinished = false;

    /**
     * Mode forcé (`'auto'`, `'process'`, `'fpm'`, `'shutdown'`).
     *
     * @var string
     */
    private static string $preferredDriver = 'auto';

    /**
     * Chemin vers le script PHP CLI exécutant les tâches en mode `'process'`.
     *
     * @var string|null
     */
    private static ?string $workerScript = null;

    /**
     * Binaire PHP CLI utilisé pour lancer les processus détachés.
     *
     * @var string
     */
    private static string $phpBinary = 'php';

    /**
     * Chemin vers la file persistante externe (`.sqlite` ou `.jsonl`).
     *
     * @var string|null
     */
    private static ?string $queuePath = null;

    /**
     * Connexion PDO SQLite pour la file persistante si `pdo_sqlite` est disponible.
     *
     * @var PDO|null
     */
    private static ?PDO $queuePdo = null;

    /**
     * Retourne l'unique moteur actif sélectionné automatiquement selon l'environnement :
     * `'process'`, `'fpm'` ou `'shutdown'`.
     *
     * @return string Nom du moteur actif.
     *
     * @example
     * $driver = NWorker::driver();
     *
     * @example
     * if (NWorker::driver() === 'process') { NWorker::dispatch('export', ['id' => 1]); }
     */
    public static function driver(): string
    {
        if (self::$preferredDriver === 'process' && self::isProcessAvailable()) {
            return 'process';
        }
        if (self::$preferredDriver === 'fpm' && self::isFpmAvailable()) {
            return 'fpm';
        }
        if (self::$preferredDriver === 'shutdown') {
            return 'shutdown';
        }

        if (self::isProcessAvailable()) {
            return 'process';
        }
        if (self::isFpmAvailable()) {
            return 'fpm';
        }
        return 'shutdown';
    }

    /**
     * Indique si le lancement de processus PHP CLI détachés est disponible et configuré.
     *
     * @return bool `true` si `exec()` est actif et `workerScript` existe sur disque.
     *
     * @example
     * $ok = NWorker::isProcessAvailable();
     *
     * @example
     * NWorker::configure(['workerScript' => __DIR__ . '/worker.php']);
     * $ok = NWorker::isProcessAvailable();
     */
    public static function isProcessAvailable(): bool
    {
        return NSys::isExecAvailable()
            && self::$workerScript !== null
            && is_file(self::$workerScript);
    }

    /**
     * Indique si `fastcgi_finish_request()` (PHP-FPM) est disponible.
     *
     * @return bool `true` sous PHP-FPM, sinon `false`.
     *
     * @example
     * $isFpm = NWorker::isFpmAvailable();
     *
     * @example
     * if (NWorker::isFpmAvailable()) { NWorker::configure(['driver' => 'fpm']); }
     */
    public static function isFpmAvailable(): bool
    {
        return function_exists('fastcgi_finish_request');
    }

    /**
     * Configure les options globales de `NWorker`.
     *
     * @param array<string, mixed> $options Options (`driver`, `workerScript`, `phpBinary`, `queuePath`).
     * @return void
     *
     * @example
     * NWorker::configure(['queuePath' => __DIR__ . '/nworker_queue.sqlite']);
     *
     * @example
     * NWorker::configure(['workerScript' => __DIR__ . '/worker.php', 'driver' => 'auto']);
     */
    public static function configure(array $options = []): void
    {
        if (isset($options['driver']) && is_string($options['driver'])) {
            $drv = NStr::toLower(NStr::trim($options['driver']));
            if (in_array($drv, ['auto', 'process', 'fpm', 'shutdown'], true)) {
                self::$preferredDriver = $drv;
            }
        }

        if (array_key_exists('workerScript', $options)) {
            if ($options['workerScript'] === null) {
                self::$workerScript = null;
            } elseif (is_string($options['workerScript'])) {
                $path = NStr::trim($options['workerScript']);
                self::$workerScript = $path !== '' ? $path : null;
            }
        }

        if (isset($options['phpBinary']) && is_string($options['phpBinary']) && NStr::trim($options['phpBinary']) !== '') {
            self::$phpBinary = NStr::trim($options['phpBinary']);
        }

        if (array_key_exists('queuePath', $options)) {
            self::$queuePdo = null;
            if ($options['queuePath'] === null) {
                self::$queuePath = null;
            } elseif (is_string($options['queuePath'])) {
                $qPath = NStr::trim($options['queuePath']);
                self::$queuePath = $qPath !== '' ? $qPath : null;
            }
        }
    }

    /**
     * Enregistre un gestionnaire pour une action donnée.
     *
     * @param string $action Nom de l'action.
     * @param callable $handler Fonction `fn(array $params): mixed`.
     * @return bool `true` si enregistré, sinon `false`.
     *
     * @example
     * NWorker::register('send_mail', static fn (array $p): bool => true);
     *
     * @example
     * NWorker::register('resize_image', static fn (array $p): array => ['width' => $p['w'] ?? 800]);
     */
    public static function register(string $action, callable $handler): bool
    {
        $clean = NStr::trim($action);
        if ($clean === '') {
            return false;
        }
        self::$handlers[$clean] = $handler;
        return true;
    }

    /**
     * Supprime le gestionnaire associé à une action.
     *
     * @param string $action Nom de l'action.
     * @return bool `true` si l'action existait et a été supprimée, sinon `false`.
     *
     * @example
     * NWorker::unregister('send_mail');
     *
     * @example
     * $removed = NWorker::unregister('unknown'); // false
     */
    public static function unregister(string $action): bool
    {
        $clean = NStr::trim($action);
        if ($clean === '' || !isset(self::$handlers[$clean])) {
            return false;
        }
        unset(self::$handlers[$clean]);
        return true;
    }

    /**
     * Vérifie si un gestionnaire est enregistré pour une action donnée.
     *
     * @param string $action Nom de l'action.
     * @return bool `true` si enregistrée, sinon `false`.
     *
     * @example
     * $exists = NWorker::has('send_mail');
     *
     * @example
     * if (!NWorker::has('cleanup')) { NWorker::register('cleanup', static fn () => true); }
     */
    public static function has(string $action): bool
    {
        $clean = NStr::trim($action);
        return $clean !== '' && isset(self::$handlers[$clean]);
    }

    /**
     * Exécute immédiatement une action enregistrée et retourne son résultat normalisé.
     *
     * @param string $action Nom de l'action.
     * @param array<string, mixed> $params Paramètres transmis au gestionnaire.
     * @return array{ok: bool, data: mixed, error: string|null} Résultat de l'exécution.
     *
     * @example
     * $res = NWorker::request('sum', ['a' => 2, 'b' => 3]);
     *
     * @example
     * $res = NWorker::request('unknown_action'); // ['ok' => false, ...]
     */
    public static function request(string $action, array $params = []): array
    {
        $clean = NStr::trim($action);
        if ($clean === '' || !isset(self::$handlers[$clean])) {
            return [
                'ok' => false,
                'data' => null,
                'error' => "Action non enregistrée : \"{$clean}\".",
            ];
        }

        try {
            $result = (self::$handlers[$clean])($params);
            return [
                'ok' => true,
                'data' => $result,
                'error' => null,
            ];
        } catch (Throwable $e) {
            NLog::error("NWorker::request({$clean}) : " . $e->getMessage(), $e, 'NWorker');
            return [
                'ok' => false,
                'data' => null,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Planifie une tâche en arrière-plan en utilisant l'unique moteur actif (`NWorker::driver()`).
     *
     * @param string $action Nom de l'action à exécuter.
     * @param array<string, mixed> $params Paramètres de la tâche.
     * @param array<string, mixed> $options Options (`deferShutdown` booléen par défaut `true` pour `fpm`/`shutdown`).
     * @return array<string, mixed> Descripteur de tâche (`ok`, `jobId`, `driver`, `status`).
     *
     * @example
     * $job = NWorker::dispatch('send_email', ['to' => 'alice@test.com']);
     *
     * @example
     * $job = NWorker::dispatch('generate_pdf', ['id' => 42], ['deferShutdown' => false]);
     */
    public static function dispatch(string $action, array $params = [], array $options = []): array
    {
        $clean = NStr::trim($action);
        if ($clean === '') {
            return [
                'ok' => false,
                'jobId' => null,
                'driver' => self::driver(),
                'status' => 'failed',
                'error' => "Nom d'action invalide.",
            ];
        }

        $activeDriver = self::driver();
        $jobId = self::enqueueJob($clean, $params);

        if ($activeDriver === 'process') {
            $spawned = self::spawnDetachedWorker($jobId);
            return [
                'ok' => $spawned,
                'jobId' => $jobId,
                'driver' => 'process',
                'status' => $spawned ? 'dispatched' : 'pending',
            ];
        }

        $deferShutdown = ($options['deferShutdown'] ?? true) !== false;
        if ($deferShutdown) {
            self::$deferredJobIds[] = $jobId;
            self::ensureShutdownHook($activeDriver);
        }

        return [
            'ok' => true,
            'jobId' => $jobId,
            'driver' => $activeDriver,
            'status' => 'pending',
        ];
    }

    /**
     * Exécute la prochaine tâche en attente dans la file (ou la tâche ciblée par `$jobId`).
     *
     * @param string|null $jobId Identifiant spécifique de tâche ou `null` pour la plus ancienne en attente.
     * @return array<string, mixed>|null Résultat d'exécution de la tâche, ou `null` si aucune tâche en attente.
     *
     * @example
     * $ran = NWorker::runNext();
     *
     * @example
     * $ran = NWorker::runNext('job_123');
     */
    public static function runNext(?string $jobId = null): ?array
    {
        $job = self::claimNextJob($jobId);
        if ($job === null) {
            return null;
        }

        $execRes = self::request((string) $job['action'], is_array($job['params']) ? $job['params'] : []);
        $status = $execRes['ok'] ? 'done' : 'failed';
        self::updateJobStatus((string) $job['id'], $status, $execRes['data'], $execRes['error']);

        return [
            'id' => $job['id'],
            'action' => $job['action'],
            'status' => $status,
            'data' => $execRes['data'],
            'error' => $execRes['error'],
        ];
    }

    /**
     * Exécute les tâches en attente dans la file (jusqu'à `$maxJobs`, ou toutes si `0`).
     *
     * @param int $maxJobs Nombre maximal de tâches à traiter (`0` = toutes).
     * @return int Nombre de tâches traitées.
     *
     * @example
     * $count = NWorker::work();
     *
     * @example
     * $count = NWorker::work(10);
     */
    public static function work(int $maxJobs = 0): int
    {
        $processed = 0;
        while ($maxJobs <= 0 || $processed < $maxJobs) {
            $ran = self::runNext();
            if ($ran === null) {
                break;
            }
            $processed += 1;
        }
        return $processed;
    }

    /**
     * Retourne la liste des tâches enregistrées dans la file, avec filtre optionnel sur le statut.
     *
     * @param string|null $status Statut filtré (`'pending'`, `'running'`, `'done'`, `'failed'`) ou `null`.
     * @return array<int, array<string, mixed>> Liste des tâches.
     *
     * @example
     * $jobs = NWorker::getJobs();
     *
     * @example
     * $pending = NWorker::getJobs('pending');
     */
    public static function getJobs(?string $status = null): array
    {
        $cleanStatus = $status !== null && NStr::trim($status) !== '' ? NStr::toLower(NStr::trim($status)) : null;

        if (self::isSqliteQueueAvailable()) {
            $pdo = self::ensureSqliteQueue();
            if ($cleanStatus !== null) {
                $stmt = $pdo->prepare('SELECT * FROM nlib_worker_jobs WHERE status = ? ORDER BY rowid ASC');
                $stmt->execute([$cleanStatus]);
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            } else {
                $rows = $pdo->query('SELECT * FROM nlib_worker_jobs ORDER BY rowid ASC')->fetchAll(PDO::FETCH_ASSOC);
            }

            return array_map(static function (array $row): array {
                return [
                    'id' => (string) $row['id'],
                    'action' => (string) $row['action'],
                    'params' => is_string($row['params_json']) ? NJson::parse($row['params_json'], []) : [],
                    'status' => (string) $row['status'],
                    'result' => is_string($row['result_json']) ? NJson::parse($row['result_json'], null) : null,
                    'error' => $row['error'],
                    'createdAt' => (string) $row['created_at'],
                    'updatedAt' => (string) $row['updated_at'],
                ];
            }, $rows);
        }

        $jobs = self::readJsonlQueue();
        if ($cleanStatus === null) {
            return $jobs;
        }
        return array_values(array_filter($jobs, static fn (array $j): bool => ($j['status'] ?? '') === $cleanStatus));
    }

    /**
     * Retourne le nombre de tâches actuellement en attente (`'pending'`).
     *
     * @return int Nombre de tâches en attente.
     *
     * @example
     * $count = NWorker::pendingCount();
     *
     * @example
     * if (NWorker::pendingCount() > 0) { NWorker::work(); }
     */
    public static function pendingCount(): int
    {
        return count(self::getJobs('pending'));
    }

    /**
     * Vide toutes les tâches de la file externe et la liste des tâches différées.
     *
     * @return void
     *
     * @example
     * NWorker::clear();
     *
     * @example
     * NWorker::clear();
     * $count = NWorker::pendingCount(); // 0
     */
    public static function clear(): void
    {
        self::$deferredJobIds = [];

        if (self::isSqliteQueueAvailable()) {
            $pdo = self::ensureSqliteQueue();
            $pdo->exec('DELETE FROM nlib_worker_jobs');
            return;
        }

        $path = self::resolveQueuePath('jsonl');
        if (is_file($path)) {
            @file_put_contents($path, '', LOCK_EX);
        }
    }

    /**
     * Réinitialise les handlers, la file et la configuration de `NWorker`.
     *
     * @return void
     *
     * @example
     * NWorker::destroy();
     *
     * @example
     * NWorker::destroy();
     * NWorker::configure(['driver' => 'auto']);
     */
    public static function destroy(): void
    {
        self::clear();
        self::$handlers = [];
        self::$preferredDriver = 'auto';
        self::$workerScript = null;
        self::$phpBinary = 'php';
        self::$queuePdo = null;
        self::$queuePath = null;
        self::$fpmFinished = false;
    }

    /**
     * Indique si le stockage SQLite est utilisable pour la file de tâches.
     *
     * @return bool `true` si `pdo_sqlite` est disponible et le chemin n'est pas `.jsonl`.
     *
     * @example
     * // Retourne true si pdo_sqlite est chargé et queuePath ne finit pas par .jsonl.
     *
     * @example
     * // Permet de basculer automatiquement sur JSONL si pdo_sqlite est absent.
     */
    private static function isSqliteQueueAvailable(): bool
    {
        if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
            return false;
        }
        if (self::$queuePath !== null && str_ends_with(NStr::toLower(self::$queuePath), '.jsonl')) {
            return false;
        }
        return true;
    }

    /**
     * Résout le chemin du fichier de file persistante externe.
     *
     * @param string $ext Extension par défaut (`'sqlite'` ou `'jsonl'`).
     * @return string Chemin du fichier de file.
     *
     * @example
     * // Retourne queuePath si configuré, sinon sys_get_temp_dir()/nlib_worker_queue.<ext>.
     *
     * @example
     * // Conserve 'sqlite::memory:' tel quel.
     */
    private static function resolveQueuePath(string $ext = 'sqlite'): string
    {
        if (self::$queuePath !== null && self::$queuePath !== '') {
            return self::$queuePath;
        }
        return sys_get_temp_dir() . DIRECTORY_SEPARATOR . "nlib_worker_queue.{$ext}";
    }

    /**
     * Initialise la base SQLite externe dédiée à la file de tâches.
     *
     * @return PDO Instance PDO SQLite initialisée.
     *
     * @example
     * // Crée la table nlib_worker_jobs si elle n'existe pas encore.
     *
     * @example
     * // Réutilise la connexion PDO mise en cache sur la requête.
     */
    private static function ensureSqliteQueue(): PDO
    {
        if (self::$queuePdo !== null) {
            return self::$queuePdo;
        }

        $path = self::resolveQueuePath('sqlite');
        $dsn = str_starts_with($path, 'sqlite:') ? $path : 'sqlite:' . $path;
        if (!str_contains($dsn, ':memory:')) {
            $dir = dirname($path);
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
        }

        $pdo = new PDO($dsn);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS nlib_worker_jobs (
                id TEXT PRIMARY KEY,
                action TEXT NOT NULL,
                params_json TEXT,
                status TEXT NOT NULL,
                result_json TEXT,
                error TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )'
        );
        self::$queuePdo = $pdo;
        return $pdo;
    }

    /**
     * Ajoute une nouvelle tâche en statut `'pending'` dans la file externe.
     *
     * @param string $action Nom de l'action.
     * @param array<string, mixed> $params Paramètres de la tâche.
     * @return string Identifiant unique de la tâche créée.
     *
     * @example
     * // Retourne un identifiant unique de forme 'job_...'.
     *
     * @example
     * // Écrit dans SQLite ou JSONL selon isSqliteQueueAvailable().
     */
    private static function enqueueJob(string $action, array $params): string
    {
        $jobId = 'job_' . bin2hex(random_bytes(8));
        $now = gmdate('Y-m-d\TH:i:s\Z');

        if (self::isSqliteQueueAvailable()) {
            $pdo = self::ensureSqliteQueue();
            $stmt = $pdo->prepare(
                'INSERT INTO nlib_worker_jobs (id, action, params_json, status, result_json, error, created_at, updated_at)
                 VALUES (?, ?, ?, ?, NULL, NULL, ?, ?)'
            );
            $stmt->execute([
                $jobId,
                $action,
                NJson::stringify($params),
                'pending',
                $now,
                $now,
            ]);
            return $jobId;
        }

        $jobs = self::readJsonlQueue();
        $jobs[] = [
            'id' => $jobId,
            'action' => $action,
            'params' => $params,
            'status' => 'pending',
            'result' => null,
            'error' => null,
            'createdAt' => $now,
            'updatedAt' => $now,
        ];
        self::writeJsonlQueue($jobs);
        return $jobId;
    }

    /**
     * Réserve et retourne la prochaine tâche `'pending'` en la passant à `'running'`.
     *
     * @param string|null $jobId Identifiant spécifique ou `null`.
     * @return array<string, mixed>|null Tâche réservée ou `null`.
     *
     * @example
     * // Passe la tâche trouvée de 'pending' à 'running'.
     *
     * @example
     * // Retourne null si aucune tâche 'pending' n'est disponible.
     */
    private static function claimNextJob(?string $jobId = null): ?array
    {
        $now = gmdate('Y-m-d\TH:i:s\Z');

        if (self::isSqliteQueueAvailable()) {
            $pdo = self::ensureSqliteQueue();
            if ($jobId !== null) {
                $stmt = $pdo->prepare("SELECT * FROM nlib_worker_jobs WHERE id = ? AND status = 'pending' LIMIT 1");
                $stmt->execute([$jobId]);
            } else {
                $stmt = $pdo->query("SELECT * FROM nlib_worker_jobs WHERE status = 'pending' ORDER BY rowid ASC LIMIT 1");
            }
            $row = $stmt !== false ? $stmt->fetch(PDO::FETCH_ASSOC) : false;
            if (!is_array($row)) {
                return null;
            }

            $upd = $pdo->prepare("UPDATE nlib_worker_jobs SET status = 'running', updated_at = ? WHERE id = ?");
            $upd->execute([$now, $row['id']]);

            return [
                'id' => (string) $row['id'],
                'action' => (string) $row['action'],
                'params' => is_string($row['params_json']) ? NJson::parse($row['params_json'], []) : [],
                'status' => 'running',
            ];
        }

        $jobs = self::readJsonlQueue();
        foreach ($jobs as $idx => $job) {
            if (($job['status'] ?? '') !== 'pending') {
                continue;
            }
            if ($jobId !== null && ($job['id'] ?? '') !== $jobId) {
                continue;
            }
            $jobs[$idx]['status'] = 'running';
            $jobs[$idx]['updatedAt'] = $now;
            self::writeJsonlQueue($jobs);
            return $jobs[$idx];
        }

        return null;
    }

    /**
     * Met à jour le statut final (`'done'` ou `'failed'`) et le résultat d'une tâche.
     *
     * @param string $jobId Identifiant de la tâche.
     * @param string $status Nouveau statut.
     * @param mixed $result Résultat éventuel.
     * @param string|null $error Message d'erreur éventuel.
     * @return void
     *
     * @example
     * // Marque une tâche comme 'done' avec son résultat JSON.
     *
     * @example
     * // Marque une tâche comme 'failed' avec le message d'exception.
     */
    private static function updateJobStatus(string $jobId, string $status, mixed $result, ?string $error): void
    {
        $now = gmdate('Y-m-d\TH:i:s\Z');

        if (self::isSqliteQueueAvailable()) {
            $pdo = self::ensureSqliteQueue();
            $stmt = $pdo->prepare('UPDATE nlib_worker_jobs SET status = ?, result_json = ?, error = ?, updated_at = ? WHERE id = ?');
            $stmt->execute([
                $status,
                $result !== null ? NJson::stringify($result) : null,
                $error,
                $now,
                $jobId,
            ]);
            return;
        }

        $jobs = self::readJsonlQueue();
        foreach ($jobs as $idx => $job) {
            if (($job['id'] ?? '') === $jobId) {
                $jobs[$idx]['status'] = $status;
                $jobs[$idx]['result'] = $result;
                $jobs[$idx]['error'] = $error;
                $jobs[$idx]['updatedAt'] = $now;
                break;
            }
        }
        self::writeJsonlQueue($jobs);
    }

    /**
     * Lance un processus PHP CLI détaché pour exécuter une tâche sans bloquer la requête HTTP.
     *
     * @param string $jobId Identifiant de la tâche à traiter.
     * @return bool `true` si la commande de lancement a réussi, sinon `false`.
     *
     * @example
     * // Sous Windows : start /B php worker.php job_123
     *
     * @example
     * // Sous Linux/macOS : php worker.php job_123 > /dev/null 2>&1 &
     */
    private static function spawnDetachedWorker(string $jobId): bool
    {
        if (!self::isProcessAvailable() || self::$workerScript === null) {
            return false;
        }

        $php = escapeshellarg(self::$phpBinary);
        $script = escapeshellarg(self::$workerScript);
        $arg = escapeshellarg($jobId);

        if (strtoupper(substr(PHP_OS, 0, 3)) === 'WIN') {
            $cmd = "start /B \"\" {$php} {$script} {$arg} > NUL 2>&1";
            $handle = @popen($cmd, 'r');
            if (is_resource($handle)) {
                @pclose($handle);
                return true;
            }
            return false;
        }

        $cmd = "{$php} {$script} {$arg} > /dev/null 2>&1 &";
        @exec($cmd, $out, $exitCode);
        return $exitCode === 0;
    }

    /**
     * Enregistre le hook `register_shutdown_function` pour exécuter les tâches différées en fin de requête.
     *
     * @param string $activeDriver Moteur actif (`'fpm'` ou `'shutdown'`).
     * @return void
     *
     * @example
     * // Appelle fastcgi_finish_request() en mode 'fpm' avant de traiter les tâches différées.
     *
     * @example
     * // Traite les tâches différées en fin de script en mode 'shutdown'.
     */
    private static function ensureShutdownHook(string $activeDriver): void
    {
        if (self::$shutdownRegistered) {
            return;
        }
        self::$shutdownRegistered = true;

        register_shutdown_function(static function () use ($activeDriver): void {
            if (self::$deferredJobIds === []) {
                return;
            }

            @ignore_user_abort(true);
            @set_time_limit(0);

            if ($activeDriver === 'fpm' && !self::$fpmFinished && function_exists('fastcgi_finish_request')) {
                self::$fpmFinished = true;
                @fastcgi_finish_request();
            }

            $ids = self::$deferredJobIds;
            self::$deferredJobIds = [];

            foreach ($ids as $jobId) {
                self::runNext($jobId);
            }
        });
    }

    /**
     * Lit toutes les tâches depuis le fichier JSONL de file d'attente.
     *
     * @return array<int, array<string, mixed>> Liste des tâches.
     *
     * @example
     * // Retourne [] si le fichier n'existe pas encore.
     *
     * @example
     * // Décode chaque ligne JSON du fichier de file.
     */
    private static function readJsonlQueue(): array
    {
        $path = self::resolveQueuePath('jsonl');
        if (!is_file($path)) {
            return [];
        }
        $content = @file_get_contents($path);
        if ($content === false || $content === '') {
            return [];
        }
        $lines = preg_split('/\R/', $content) ?: [];
        $jobs = [];
        foreach ($lines as $line) {
            $trimmed = NStr::trim($line);
            if ($trimmed === '') {
                continue;
            }
            $parsed = NJson::parse($trimmed, null);
            if (is_array($parsed)) {
                $jobs[] = $parsed;
            }
        }
        return $jobs;
    }

    /**
     * Réécrit la liste des tâches dans le fichier JSONL de file d'attente.
     *
     * @param array<int, array<string, mixed>> $jobs Liste des tâches.
     * @return void
     *
     * @example
     * // Crée le dossier parent si nécessaire et écrit une ligne JSON par tâche.
     *
     * @example
     * // Utilisé lors de l'ajout, la réservation et la mise à jour de statut en mode JSONL.
     */
    private static function writeJsonlQueue(array $jobs): void
    {
        $path = self::resolveQueuePath('jsonl');
        $dir = dirname($path);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $lines = array_map(static fn (array $job): string => NJson::stringify($job), $jobs);
        @file_put_contents($path, $lines !== [] ? implode(PHP_EOL, $lines) . PHP_EOL : '', LOCK_EX);
    }
}
