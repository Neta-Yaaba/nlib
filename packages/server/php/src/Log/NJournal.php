<?php

namespace NLib\Log;

use NLib\Utils\NDate;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique du journal JSONL des mutations (`create`, `update`, `delete`) pour la synchronisation.
 *
 * @example
 * NJournal::setDirectory(__DIR__ . '/logs');
 * $ev = NJournal::record('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
 *
 * @example
 * $events = NJournal::getAfter(0, 'users', 100);
 *
 * @example
 * $lastId = NJournal::getLatestId();
 */
class NJournal
{
    /**
     * Répertoire de stockage des fichiers JSONL du journal.
     *
     * @var string|null
     */
    private static ?string $directory = null;

    /**
     * Préfixe des fichiers JSONL générés pour le journal.
     *
     * @var string
     */
    private static string $journalPrefix = 'nlib_journal';

    /**
     * Taille maximale en octets avant rotation d'un fichier de journal (`5 Mo` par défaut).
     *
     * @var int
     */
    private static int $maxFileSizeBytes = 5242880;

    /**
     * Nombre maximal de fichiers de journal conservés lors de la rotation.
     *
     * @var int
     */
    private static int $maxFiles = 30;

    /**
     * Compteur séquentiel des entrées du journal JSONL.
     *
     * @var int
     */
    private static int $sequence = 0;

    /**
     * Définit le répertoire de stockage et les options de rotation du journal JSONL.
     *
     * @param string|null $dir Répertoire cible ou `null` pour revenir au répertoire temporaire / `NLog`.
     * @param array<string, mixed> $options Options (`prefix`, `journalPrefix`, `maxFileSize`, `maxFiles`).
     * @return void
     *
     * @example
     * NJournal::setDirectory(__DIR__ . '/logs');
     *
     * @example
     * NJournal::setDirectory(__DIR__ . '/logs', ['prefix' => 'sync_journal', 'maxFileSize' => 1048576, 'maxFiles' => 10]);
     */
    public static function setDirectory(?string $dir, array $options = []): void
    {
        if ($dir === null || NStr::trim($dir) === '') {
            self::$directory = null;
        } else {
            self::$directory = rtrim(NStr::trim($dir), '/\\');
        }

        $prefix = $options['journalPrefix'] ?? ($options['prefix'] ?? null);
        if (is_string($prefix) && NStr::trim($prefix) !== '') {
            self::$journalPrefix = NStr::trim($prefix);
        }
        if (isset($options['maxFileSize']) && is_numeric($options['maxFileSize'])) {
            self::$maxFileSizeBytes = max(1, (int) $options['maxFileSize']);
        }
        if (isset($options['maxFiles']) && is_numeric($options['maxFiles'])) {
            self::$maxFiles = max(1, (int) $options['maxFiles']);
        }
    }

    /**
     * Retourne le répertoire configuré pour le journal, ou `null`.
     *
     * @return string|null Chemin du répertoire ou `null`.
     *
     * @example
     * $dir = NJournal::getDirectory();
     *
     * @example
     * NJournal::setDirectory(__DIR__ . '/logs');
     * $dir = NJournal::getDirectory();
     */
    public static function getDirectory(): ?string
    {
        return self::$directory ?? NLog::getDirectory();
    }

    /**
     * Retourne le chemin complet du fichier JSONL actif du journal.
     *
     * @return string Chemin du fichier `.jsonl`.
     *
     * @example
     * NJournal::setDirectory(__DIR__ . '/logs');
     * $path = NJournal::getPath(); // .../logs/nlib_journal.jsonl
     *
     * @example
     * $exists = is_file(NJournal::getPath());
     */
    public static function getPath(): string
    {
        $baseDir = self::getDirectory() ?? sys_get_temp_dir();
        return $baseDir . DIRECTORY_SEPARATOR . self::$journalPrefix . '.jsonl';
    }

    /**
     * Enregistre un événement de mutation (`create`, `update`, `delete`) dans le journal JSONL avec rotation.
     *
     * @param string $table Nom de la table concernée.
     * @param string $recordId Identifiant de l'enregistrement.
     * @param string $action Action effectuée (`'create'`, `'update'`, `'delete'`).
     * @param array<string, mixed>|null $data Données actuelles.
     * @param array<string, mixed>|null $oldData Données précédentes éventuelles.
     * @return array<string, mixed> Événement enregistré (`id`, `table`, `recordId`, `action`, `data`, `oldData`, `createdAt`).
     *
     * @example
     * $ev = NJournal::record('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
     *
     * @example
     * $ev = NJournal::record('users', '1', 'delete', null, ['id' => 1, 'name' => 'Alice']);
     */
    public static function record(
        string $table,
        string $recordId,
        string $action,
        ?array $data = null,
        ?array $oldData = null
    ): array {
        if (self::$sequence === 0) {
            self::$sequence = self::getLatestId();
        }
        self::$sequence += 1;

        $event = [
            'id' => self::$sequence,
            'table' => NStr::trim($table),
            'recordId' => $recordId,
            'action' => NStr::toLower(NStr::trim($action)),
            'data' => $data,
            'oldData' => $oldData,
            'createdAt' => NDate::now(),
        ];

        $path = self::getPath();
        $dir = dirname($path);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        if (is_file($path) && @filesize($path) >= self::$maxFileSizeBytes) {
            $index = 1;
            do {
                $rotated = $dir . DIRECTORY_SEPARATOR . self::$journalPrefix . ".{$index}.jsonl";
                $index++;
            } while (is_file($rotated));
            @rename($path, $rotated);
        }
        self::pruneRotatedFiles($dir, self::$journalPrefix . '.', '.jsonl', self::$maxFiles, basename($path));
        @file_put_contents($path, NJson::stringify($event) . PHP_EOL, FILE_APPEND | LOCK_EX);

        return $event;
    }

    /**
     * Retourne les événements de synchronisation JSONL enregistrés après `$afterId`.
     *
     * @param int $afterId Identifiant du dernier événement déjà synchronisé.
     * @param string|null $table Filtre optionnel sur le nom de la table.
     * @param int $limit Nombre maximal d'événements retournés.
     * @return array<int, array<string, mixed>> Liste ordonnée des événements.
     *
     * @example
     * $events = NJournal::getAfter(0, 'users', 100);
     *
     * @example
     * $next = NJournal::getAfter($lastId);
     */
    public static function getAfter(int $afterId = 0, ?string $table = null, int $limit = 100): array
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $max = $limit > 0 ? $limit : 100;

        $filtered = array_values(array_filter(self::readAll(), static function (array $ev) use ($afterId, $cleanTable): bool {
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
     * Retourne le dernier identifiant d'événement de synchronisation JSONL enregistré.
     *
     * @return int Dernier identifiant (`0` si vide).
     *
     * @example
     * $lastId = NJournal::getLatestId();
     *
     * @example
     * if (NJournal::getLatestId() > $cursor) { $events = NJournal::getAfter($cursor); }
     */
    public static function getLatestId(): int
    {
        $events = self::readAll();
        if ($events === []) {
            return self::$sequence;
        }
        $last = end($events);
        return (int) ($last['id'] ?? self::$sequence);
    }

    /**
     * Compte le nombre d'événements présents dans le journal JSONL.
     *
     * @param string|null $table Filtre optionnel sur le nom de la table.
     * @return int Nombre d'événements.
     *
     * @example
     * $total = NJournal::count();
     *
     * @example
     * $userEvents = NJournal::count('users');
     */
    public static function count(?string $table = null): int
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $events = self::readAll();
        if ($cleanTable === null) {
            return count($events);
        }
        return count(array_filter($events, static fn (array $ev): bool => ($ev['table'] ?? '') === $cleanTable));
    }

    /**
     * Vide les événements du journal JSONL (globalement ou pour une table).
     *
     * @param string|null $table Table ciblée ou `null` pour tout vider.
     * @return void
     *
     * @example
     * NJournal::clear('users');
     *
     * @example
     * NJournal::clear();
     */
    public static function clear(?string $table = null): void
    {
        $path = self::getPath();
        $dir = dirname($path);
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $rotatedFiles = @glob($dir . DIRECTORY_SEPARATOR . self::$journalPrefix . '.*.jsonl') ?: [];

        if ($cleanTable === null) {
            foreach ($rotatedFiles as $rf) {
                if (is_file($rf)) {
                    @unlink($rf);
                }
            }
            if (is_file($path)) {
                @file_put_contents($path, '', LOCK_EX);
            }
            self::$sequence = 0;
            return;
        }

        $remaining = array_filter(
            self::readAll(),
            static fn (array $ev): bool => ($ev['table'] ?? '') !== $cleanTable
        );
        foreach ($rotatedFiles as $rf) {
            if (is_file($rf)) {
                @unlink($rf);
            }
        }
        $lines = array_map(static fn (array $ev): string => NJson::stringify($ev), $remaining);
        @file_put_contents($path, $lines !== [] ? implode(PHP_EOL, $lines) . PHP_EOL : '', LOCK_EX);
    }

    /**
     * Réinitialise la configuration du journal.
     *
     * @return void
     *
     * @example
     * NJournal::destroy();
     *
     * @example
     * NJournal::destroy();
     * $dir = NJournal::getDirectory(); // null
     */
    public static function destroy(): void
    {
        self::$directory = null;
        self::$journalPrefix = 'nlib_journal';
        self::$maxFileSizeBytes = 5242880;
        self::$maxFiles = 30;
        self::$sequence = 0;
    }

    /**
     * Lit tous les événements valides depuis les fichiers JSONL du journal (rotations incluses).
     *
     * @return array<int, array<string, mixed>> Liste des événements.
     *
     * @example
     * // Usage interne dans getAfter(), getLatestId() et count().
     *
     * @example
     * // Trie les événements par identifiant croissant.
     */
    private static function readAll(): array
    {
        $path = self::getPath();
        $dir = dirname($path);
        $files = @glob($dir . DIRECTORY_SEPARATOR . self::$journalPrefix . '*.jsonl');
        if (!is_array($files) || $files === []) {
            return [];
        }
        usort($files, static fn (string $a, string $b): int => (@filemtime($a) ?: 0) <=> (@filemtime($b) ?: 0));

        $events = [];
        foreach ($files as $file) {
            $lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            if (!is_array($lines)) {
                continue;
            }
            foreach ($lines as $line) {
                $decoded = NJson::parse($line, null);
                if (is_array($decoded)) {
                    $events[] = $decoded;
                }
            }
        }
        usort($events, static fn (array $a, array $b): int => ((int) ($a['id'] ?? 0)) <=> ((int) ($b['id'] ?? 0)));
        return $events;
    }

    /**
     * Supprime les anciens fichiers de rotation dépassant `$maxFiles`.
     *
     * @param string $dir Répertoire cible.
     * @param string $prefix Préfixe des fichiers.
     * @param string $suffix Suffixe des fichiers.
     * @param int $maxFiles Nombre maximal de fichiers à conserver.
     * @param string $activeFileName Nom du fichier actif à préserver.
     * @return void
     *
     * @example
     * // Usage interne lors de la rotation dans record().
     *
     * @example
     * // Conserve le fichier actif et les plus récents.
     */
    private static function pruneRotatedFiles(
        string $dir,
        string $prefix,
        string $suffix,
        int $maxFiles,
        string $activeFileName
    ): void {
        if ($maxFiles <= 0 || !is_dir($dir)) {
            return;
        }
        $files = @glob($dir . DIRECTORY_SEPARATOR . $prefix . '*' . $suffix) ?: [];
        $activePath = $dir . DIRECTORY_SEPARATOR . $activeFileName;
        if (is_file($activePath) && !in_array($activePath, $files, true)) {
            $files[] = $activePath;
        }
        if (count($files) <= $maxFiles) {
            return;
        }
        $deletable = array_values(array_filter(
            $files,
            static fn (string $f): bool => basename($f) !== $activeFileName
        ));
        usort($deletable, static function (string $a, string $b): int {
            $mtimeCmp = (@filemtime($a) ?: 0) <=> (@filemtime($b) ?: 0);
            return $mtimeCmp !== 0 ? $mtimeCmp : strnatcmp(basename($a), basename($b));
        });
        $excess = min(count($deletable), count($files) - $maxFiles);
        for ($i = 0; $i < $excess; $i++) {
            @unlink($deletable[$i]);
        }
    }
}
