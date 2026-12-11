<?php

namespace NLib\Log;

use NLib\Utils\NDate;
use NLib\Utils\NJson;
use NLib\Utils\NStr;
use Throwable;

/**
 * Gestionnaire statique de journalisation, de capture d'erreurs PHP et de consultation des journaux.
 *
 * Fournit un tampon circulaire en mémoire, l'affichage console optionnel, l'écriture
 * optionnelle dans un fichier, le filtrage, l'exportation (`json`, `text`, `raw`) et
 * l'interception centralisée des erreurs, exceptions et arrêts fatals PHP.
 *
 * @example
 * NLog::setConsoleEnabled(true);
 * NLog::info('Système prêt', ['version' => '1.0.0']);
 * NLog::warn('Latence élevée', ['pingMs' => 350]);
 * NLog::error('Échec de lecture', ['fichier' => 'user.json']);
 *
 * @example
 * NLog::captureGlobal(true);
 * try {
 *     throw new \RuntimeException('Erreur critique');
 * } catch (\Throwable $e) {
 *     NLog::captureException($e, ['source' => 'bootstrap']);
 * }
 */
class NLog
{
    public const LEVEL_DEBUG = 0;
    public const LEVEL_INFO = 1;
    public const LEVEL_WARN = 2;
    public const LEVEL_ERROR = 3;
    public const LEVEL_NONE = 99;

    /**
     * Niveaux de sévérité des logs.
     *
     * @var array<string, int>
     */
    public const LEVEL = [
        'DEBUG' => self::LEVEL_DEBUG,
        'INFO' => self::LEVEL_INFO,
        'WARN' => self::LEVEL_WARN,
        'ERROR' => self::LEVEL_ERROR,
        'NONE' => self::LEVEL_NONE,
    ];

    /**
     * Table de correspondance entre noms de niveaux et codes numériques.
     *
     * @var array<string, int>
     */
    private const LEVEL_NAMES = [
        'debug' => self::LEVEL_DEBUG,
        'info' => self::LEVEL_INFO,
        'warn' => self::LEVEL_WARN,
        'warning' => self::LEVEL_WARN,
        'error' => self::LEVEL_ERROR,
        'none' => self::LEVEL_NONE,
    ];

    /**
     * Indique si l'affichage sur la sortie d'erreur standard est actif.
     *
     * @var bool
     */
    private static bool $consoleEnabled = false;

    /**
     * Indique si la capture des traces d'appel est active.
     *
     * @var bool
     */
    private static bool $traceEnabled = true;

    /**
     * Chemin optionnel vers un fichier journal sur disque.
     *
     * @var string|null
     */
    private static ?string $filePath = null;

    /**
     * Répertoire de stockage et de rotation automatique des fichiers de log et du journal.
     *
     * @var string|null
     */
    private static ?string $directory = null;

    /**
     * Préfixe des fichiers de log générés dans `$directory`.
     *
     * @var string
     */
    private static string $logFilePrefix = 'nlib';

    /**
     * Préfixe des fichiers JSONL générés pour le journal dans `$directory`.
     *
     * @var string
     */
    private static string $journalPrefix = 'nlib_journal';

    /**
     * Taille maximale en octets avant rotation d'un fichier de log ou de journal (`5 Mo` par défaut).
     *
     * @var int
     */
    private static int $maxFileSizeBytes = 5242880;

    /**
     * Nombre maximal de fichiers conservés lors de la rotation (`30` par défaut).
     *
     * @var int
     */
    private static int $maxFiles = 30;

    /**
     * Compteur séquentiel des entrées du journal JSONL.
     *
     * @var int
     */
    private static int $journalSequence = 0;

    /**
     * Tampon circulaire contenant les entrées de log.
     *
     * @var array<int, array<string, mixed>>
     */
    private static array $buffer = [];

    /**
     * Compteur séquentiel d'identifiant local des logs.
     *
     * @var int
     */
    private static int $sequenceId = 0;

    /**
     * Indique si la capture globale des erreurs PHP est active.
     *
     * @var bool
     */
    private static bool $globalCaptureActive = false;

    /**
     * Verrou anti-réentrance lors de la capture globale.
     *
     * @var bool
     */
    private static bool $isCapturing = false;

    /**
     * Indique si un gestionnaire d'erreurs PHP a été enregistré.
     *
     * @var bool
     */
    private static bool $errorHandlerRegistered = false;

    /**
     * Indique si un gestionnaire d'exceptions PHP a été enregistré.
     *
     * @var bool
     */
    private static bool $exceptionHandlerRegistered = false;

    /**
     * Indique si la fonction de shutdown PHP a déjà été enregistrée.
     *
     * @var bool
     */
    private static bool $shutdownRegistered = false;

    /**
     * Active ou désactive l'affichage sur la console (`STDERR`).
     *
     * @param bool $enabled `true` pour activer l'affichage console, `false` pour le désactiver.
     * @return void
     *
     * @example
     * NLog::setConsoleEnabled(true);
     * NLog::info('Ce log apparaît sur STDERR');
     *
     * @example
     * NLog::setConsoleEnabled(false);
     * NLog::warn('Ce log reste enregistré dans le tampon');
     */
    public static function setConsoleEnabled(bool $enabled = true): void
    {
        self::$consoleEnabled = $enabled;
    }

    /**
     * Indique si l'affichage dans la console est activé.
     *
     * @return bool `true` si la console est active, sinon `false`.
     *
     * @example
     * NLog::setConsoleEnabled(true);
     * $active = NLog::isConsoleEnabled(); // true
     *
     * @example
     * NLog::setConsoleEnabled(false);
     * $active = NLog::isConsoleEnabled(); // false
     */
    public static function isConsoleEnabled(): bool
    {
        return self::$consoleEnabled;
    }

    /**
     * Active ou désactive la capture des traces d'appel.
     *
     * @param bool $enabled `true` pour capturer les traces, `false` pour les désactiver.
     * @return void
     *
     * @example
     * NLog::setTraceEnabled(false);
     * NLog::info('Log sans trace');
     *
     * @example
     * NLog::setTraceEnabled(true);
     * NLog::warn('Avertissement avec trace');
     */
    public static function setTraceEnabled(bool $enabled = true): void
    {
        self::$traceEnabled = $enabled;
    }

    /**
     * Indique si la capture des traces d'appel est activée.
     *
     * @return bool `true` si les traces sont capturées, sinon `false`.
     *
     * @example
     * $enabled = NLog::isTraceEnabled(); // true
     *
     * @example
     * NLog::setTraceEnabled(false);
     * $enabled = NLog::isTraceEnabled(); // false
     */
    public static function isTraceEnabled(): bool
    {
        return self::$traceEnabled;
    }

    /**
     * Définit ou supprime le chemin du fichier de log sur disque.
     *
     * @param string|null $path Chemin du fichier de log ou `null` pour désactiver l'écriture disque.
     * @return void
     *
     * @example
     * NLog::setFilePath(__DIR__ . '/app.log');
     * NLog::info('Entrée persistée sur disque');
     *
     * @example
     * NLog::setFilePath(null);
     * $path = NLog::getFilePath(); // null
     */
    public static function setFilePath(?string $path): void
    {
        if ($path === null) {
            self::$filePath = null;
            return;
        }
        $trimmed = NStr::trim($path);
        self::$filePath = $trimmed !== '' ? $trimmed : null;
    }

    /**
     * Retourne le chemin du fichier journal configuré, ou `null`.
     *
     * @return string|null Chemin du fichier journal ou `null`.
     *
     * @example
     * $path = NLog::getFilePath(); // null
     *
     * @example
     * NLog::setFilePath('/var/log/nlib.log');
     * $path = NLog::getFilePath(); // '/var/log/nlib.log'
     */
    public static function getFilePath(): ?string
    {
        return self::$filePath;
    }

    /**
     * Définit le répertoire de stockage et de rotation automatique des fichiers de logs et du journal JSONL.
     *
     * @param string|null $directory Chemin du répertoire ou `null` pour désactiver.
     * @param array<string, mixed> $options Options (`prefix`, `journalPrefix`, `maxFileSize`, `maxFiles`).
     * @return void
     *
     * @example
     * NLog::setDirectory(__DIR__ . '/logs');
     *
     * @example
     * NLog::setDirectory(__DIR__ . '/logs', ['prefix' => 'app', 'journalPrefix' => 'app_journal', 'maxFileSize' => 1048576, 'maxFiles' => 14]);
     */
    public static function setDirectory(?string $directory, array $options = []): void
    {
        if ($directory === null) {
            self::$directory = null;
            return;
        }
        $trimmed = rtrim(NStr::trim($directory), '/\\');
        self::$directory = $trimmed !== '' ? $trimmed : null;

        if (isset($options['prefix']) && is_string($options['prefix']) && NStr::trim($options['prefix']) !== '') {
            self::$logFilePrefix = NStr::trim($options['prefix']);
        }
        if (isset($options['journalPrefix']) && is_string($options['journalPrefix']) && NStr::trim($options['journalPrefix']) !== '') {
            self::$journalPrefix = NStr::trim($options['journalPrefix']);
        }
        if (isset($options['maxFileSize']) && is_numeric($options['maxFileSize'])) {
            self::$maxFileSizeBytes = max(1, (int) $options['maxFileSize']);
        }
        if (isset($options['maxFiles']) && is_numeric($options['maxFiles'])) {
            self::$maxFiles = max(1, (int) $options['maxFiles']);
        }
    }

    /**
     * Retourne le répertoire configuré pour les fichiers de logs et du journal, ou `null`.
     *
     * @return string|null Chemin du répertoire ou `null`.
     *
     * @example
     * $dir = NLog::getDirectory();
     *
     * @example
     * NLog::setDirectory(__DIR__ . '/logs');
     * $dir = NLog::getDirectory();
     */
    public static function getDirectory(): ?string
    {
        return self::$directory;
    }

    /**
     * Retourne le chemin complet du fichier JSONL actif du journal dans le répertoire configuré.
     *
     * @return string Chemin du fichier `.jsonl`.
     *
     * @example
     * NLog::setDirectory(__DIR__ . '/logs');
     * $path = NLog::getJournalPath(); // .../logs/nlib_journal.jsonl
     *
     * @example
     * $exists = is_file(NLog::getJournalPath());
     */
    public static function getJournalPath(): string
    {
        $baseDir = self::$directory ?? sys_get_temp_dir();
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
     * $ev = NLog::recordJournal('users', '1', 'create', ['id' => 1, 'name' => 'Alice']);
     *
     * @example
     * $ev = NLog::recordJournal('users', '1', 'delete', null, ['id' => 1, 'name' => 'Alice']);
     */
    public static function recordJournal(
        string $table,
        string $recordId,
        string $action,
        ?array $data = null,
        ?array $oldData = null
    ): array {
        if (self::$journalSequence === 0) {
            self::$journalSequence = self::getLatestJournalId();
        }
        self::$journalSequence += 1;

        $event = [
            'id' => self::$journalSequence,
            'table' => NStr::trim($table),
            'recordId' => $recordId,
            'action' => NStr::toLower(NStr::trim($action)),
            'data' => $data,
            'oldData' => $oldData,
            'createdAt' => NDate::now(),
        ];

        $path = self::getJournalPath();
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
     * $events = NLog::getJournalAfter(0, 'users', 100);
     *
     * @example
     * $next = NLog::getJournalAfter($lastId);
     */
    public static function getJournalAfter(int $afterId = 0, ?string $table = null, int $limit = 100): array
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $max = $limit > 0 ? $limit : 100;

        $filtered = array_values(array_filter(self::readJournal(), static function (array $ev) use ($afterId, $cleanTable): bool {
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
     * $lastId = NLog::getLatestJournalId();
     *
     * @example
     * if (NLog::getLatestJournalId() > $cursor) { $events = NLog::getJournalAfter($cursor); }
     */
    public static function getLatestJournalId(): int
    {
        $events = self::readJournal();
        if ($events === []) {
            return self::$journalSequence;
        }
        $last = end($events);
        return (int) ($last['id'] ?? self::$journalSequence);
    }

    /**
     * Compte le nombre d'événements présents dans le journal JSONL de synchronisation.
     *
     * @param string|null $table Filtre optionnel sur le nom de la table.
     * @return int Nombre d'événements.
     *
     * @example
     * $total = NLog::countJournal();
     *
     * @example
     * $userEvents = NLog::countJournal('users');
     */
    public static function countJournal(?string $table = null): int
    {
        $cleanTable = $table !== null && NStr::trim($table) !== '' ? NStr::trim($table) : null;
        $events = self::readJournal();
        if ($cleanTable === null) {
            return count($events);
        }
        return count(array_filter($events, static fn (array $ev): bool => ($ev['table'] ?? '') === $cleanTable));
    }

    /**
     * Vide les événements du journal JSONL de synchronisation (globalement ou pour une table).
     *
     * @param string|null $table Table ciblée ou `null` pour tout vider.
     * @return void
     *
     * @example
     * NLog::clearJournal('users');
     *
     * @example
     * NLog::clearJournal();
     */
    public static function clearJournal(?string $table = null): void
    {
        $path = self::getJournalPath();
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
            self::$journalSequence = 0;
            return;
        }

        $remaining = array_filter(
            self::readJournal(),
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
     * Lit tous les événements valides depuis les fichiers JSONL du journal (rotations incluses).
     *
     * @return array<int, array<string, mixed>> Liste des événements.
     */
    private static function readJournal(): array
    {
        $path = self::getJournalPath();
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
     * Enregistre un message de niveau `DEBUG`.
     *
     * @param string $message Message de débogage.
     * @param mixed $details Données associées.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::debug('Valeur reçue', ['champ' => 'email']);
     *
     * @example
     * $entry = NLog::debug('Requête SQL', ['sql' => 'SELECT 1'], 'SQLDriver');
     */
    public static function debug(string $message, mixed $details = null, string|array|null $context = null): array
    {
        return self::write(self::LEVEL_DEBUG, $message, $details, $context);
    }

    /**
     * Enregistre un message de niveau `INFO`.
     *
     * @param string $message Message informatif.
     * @param mixed $details Données associées.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::info('Initialisation terminée');
     *
     * @example
     * $entry = NLog::info('Utilisateur connecté', ['id' => 42], 'Auth');
     */
    public static function info(string $message, mixed $details = null, string|array|null $context = null): array
    {
        return self::write(self::LEVEL_INFO, $message, $details, $context);
    }

    /**
     * Enregistre un avertissement de niveau `WARN`.
     *
     * @param string $message Message d'avertissement.
     * @param mixed $details Données associées.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::warn('Espace disque faible', ['disponibleMo' => 450]);
     *
     * @example
     * $entry = NLog::warn('Méthode dépréciée', ['alternative' => 'getData()'], 'API');
     */
    public static function warn(string $message, mixed $details = null, string|array|null $context = null): array
    {
        return self::write(self::LEVEL_WARN, $message, $details, $context);
    }

    /**
     * Alias de `warn()` enregistrant un avertissement de niveau `WARN`.
     *
     * @param string $message Message d'avertissement.
     * @param mixed $details Données associées.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::warning('Paramètre manquant');
     *
     * @example
     * $entry = NLog::warning('Dépassement de délai', ['ms' => 1200], 'HTTP');
     */
    public static function warning(string $message, mixed $details = null, string|array|null $context = null): array
    {
        return self::warn($message, $details, $context);
    }

    /**
     * Enregistre une erreur de niveau `ERROR`.
     *
     * @param string $message Description de l'erreur.
     * @param mixed $errorOrDetails Instance `Throwable` ou données complémentaires.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::error('Échec de validation', ['champ' => 'motDePasse']);
     *
     * @example
     * $ex = new \RuntimeException('Connexion interrompue');
     * $entry = NLog::error('Serveur inaccessible', $ex, 'Reseau');
     */
    public static function error(string $message, mixed $errorOrDetails = null, string|array|null $context = null): array
    {
        return self::write(self::LEVEL_ERROR, $message, $errorOrDetails, $context);
    }

    /**
     * Capture une exception ou valeur d'erreur et l'enregistre au niveau `ERROR`.
     *
     * @param mixed $error Exception (`Throwable`) ou valeur d'erreur interceptée.
     * @param array<string, mixed> $additionalContext Métadonnées contextuelles associées.
     * @return array{success: bool, message: string, code: mixed, log: array<string, mixed>} Rapport normalisé.
     *
     * @example
     * try {
     *     throw new \InvalidArgumentException('JSON invalide', 400);
     * } catch (\Throwable $e) {
     *     $res = NLog::captureException($e, ['source' => 'config']);
     * }
     *
     * @example
     * $res = NLog::captureException('Erreur inattendue', ['module' => 'auth']);
     */
    public static function captureException(mixed $error, array $additionalContext = []): array
    {
        $message = 'Une erreur est survenue';
        $stack = null;
        $code = null;
        $details = null;

        if ($error instanceof Throwable) {
            $message = $error->getMessage() !== '' ? $error->getMessage() : get_class($error);
            $stack = $error->getTraceAsString();
            $code = $error->getCode();
            $details = array_merge([
                'name' => get_class($error),
                'file' => $error->getFile(),
                'line' => $error->getLine(),
                'previous' => $error->getPrevious()?->getMessage(),
            ], $additionalContext);
        } elseif (is_string($error)) {
            $message = $error;
            $details = $additionalContext;
        } elseif (is_array($error)) {
            $message = (string) ($error['message'] ?? $error['msg'] ?? $message);
            $code = $error['code'] ?? null;
            $stack = isset($error['stack']) && is_string($error['stack']) ? $error['stack'] : null;
            $details = array_merge($error, $additionalContext);
        } else {
            $message = is_scalar($error) ? (string) $error : $message;
            $details = $additionalContext;
        }

        $entry = self::write(
            self::LEVEL_ERROR,
            $message,
            $details,
            $additionalContext !== [] ? $additionalContext : null,
            ['stack' => $stack, 'code' => $code]
        );

        return [
            'success' => false,
            'message' => $message,
            'code' => $code,
            'log' => $entry,
        ];
    }

    /**
     * Enregistre une entrée de log avec le niveau spécifié.
     *
     * @param int|string $level Niveau de sévérité (`NLog::LEVEL_INFO` ou `'info'`).
     * @param string $message Message du log.
     * @param mixed $details Données associées.
     * @param string|array<string, mixed>|null $context Contexte spécifique.
     * @param array<string, mixed> $extra Métadonnées facultatives (`stack`, `code`, `caller`, `skipConsole`).
     * @return array<string, mixed> Entrée de log créée.
     *
     * @example
     * $entry = NLog::write(NLog::LEVEL_INFO, 'Sauvegarde achevée', ['dureeMs' => 120]);
     *
     * @example
     * $entry = NLog::write('warn', 'Fichier temporaire non purgé');
     */
    public static function write(
        int|string $level,
        string $message,
        mixed $details = null,
        string|array|null $context = null,
        array $extra = []
    ): array {
        $levelNum = is_int($level)
            ? $level
            : (self::LEVEL_NAMES[NStr::toLower((string) $level)] ?? self::LEVEL_INFO);
        $levelLabel = self::getLevelLabel($levelNum);

        $stack = isset($extra['stack']) && is_string($extra['stack']) ? $extra['stack'] : null;
        $code = $extra['code'] ?? null;
        $caller = isset($extra['caller']) && is_string($extra['caller']) ? $extra['caller'] : null;
        $skipConsole = !empty($extra['skipConsole']);
        $payloadDetails = $details;

        if ($details instanceof Throwable) {
            $stack = $stack ?: $details->getTraceAsString();
            $code = $code ?? $details->getCode();
            $payloadDetails = [
                'name' => get_class($details),
                'message' => $details->getMessage(),
                'file' => $details->getFile(),
                'line' => $details->getLine(),
                'previous' => $details->getPrevious()?->getMessage(),
            ];
        }

        if (self::$traceEnabled) {
            $traceInfo = self::captureTrace($stack);
            if ($stack === null) {
                $stack = $traceInfo['stack'];
            }
            if ($caller === null) {
                $caller = $traceInfo['caller'];
            }
        }

        self::$sequenceId += 1;

        $entry = [
            'id' => self::$sequenceId,
            'timestamp' => gmdate('Y-m-d\TH:i:s\Z'),
            'level' => $levelLabel,
            'levelNum' => $levelNum,
            'message' => $message,
            'context' => $context,
            'caller' => $caller,
            'details' => $payloadDetails,
            'code' => $code,
            'stack' => $stack,
        ];

        if (self::$consoleEnabled && !$skipConsole) {
            self::printToConsole($entry);
        }

        if (self::$filePath !== null || self::$directory !== null) {
            self::appendToFile($entry);
        }

        self::$buffer[] = $entry;

        return $entry;
    }

    /**
     * Retourne la liste des logs enregistrés avec filtrage optionnel.
     *
     * @param array<string, mixed>|string $filter Critères de filtrage (`level`, `context`, `search`, `limit`).
     * @return array<int, array<string, mixed>> Entrées correspondantes.
     *
     * @example
     * NLog::info('Message 1');
     * NLog::warn('Message 2');
     * $all = NLog::getLogs();
     *
     * @example
     * $errors = NLog::getLogs(['level' => 'error', 'limit' => 5]);
     */
    public static function getLogs(array|string $filter = []): array
    {
        $f = is_array($filter) ? $filter : NJson::parse($filter, []);
        if (!is_array($f)) {
            $f = [];
        }

        $result = self::$buffer;

        if (array_key_exists('level', $f) && $f['level'] !== null) {
            $levelFilter = $f['level'];
            $targetLevel = is_int($levelFilter)
                ? $levelFilter
                : (self::LEVEL_NAMES[NStr::toLower((string) $levelFilter)] ?? null);
            if ($targetLevel !== null) {
                $result = array_values(array_filter(
                    $result,
                    static fn (array $item): bool => $item['levelNum'] === $targetLevel
                ));
            }
        }

        $contextFilter = NStr::trim((string) ($f['context'] ?? ''));
        if ($contextFilter !== '') {
            $needle = NStr::toLower($contextFilter);
            $result = array_values(array_filter($result, static function (array $item) use ($needle): bool {
                $ctx = $item['context'] ?? null;
                if (is_string($ctx)) {
                    return str_contains(NStr::toLower($ctx), $needle);
                }
                if (is_array($ctx)) {
                    return str_contains(NStr::toLower(NJson::stringify($ctx, ['fallback' => ''])), $needle);
                }
                return false;
            }));
        }

        $searchFilter = NStr::trim((string) ($f['search'] ?? ''));
        if ($searchFilter !== '') {
            $needle = NStr::toLower($searchFilter);
            $result = array_values(array_filter(
                $result,
                static fn (array $item): bool => str_contains(NStr::toLower((string) $item['message']), $needle)
            ));
        }

        $limit = isset($f['limit']) && is_numeric($f['limit']) ? (int) $f['limit'] : 0;
        if ($limit > 0) {
            $result = array_slice($result, -$limit);
        }

        return $result;
    }

    /**
     * Vide les logs enregistrés dans le tampon mémoire.
     *
     * @return void
     *
     * @example
     * NLog::info('Donnée temporaire');
     * NLog::clear();
     *
     * @example
     * NLog::clear();
     * NLog::info('Nouveau log');
     */
    public static function clear(): void
    {
        self::$buffer = [];
    }

    /**
     * Exporte les logs enregistrés au format `'json'`, `'text'` ou `'raw'`.
     *
     * @param string $format Format de sortie souhaité (`'json'`, `'text'` ou `'raw'`).
     * @return string|array<int, array<string, mixed>> Données exportées selon le format choisi.
     *
     * @example
     * NLog::info('Connexion réussie', ['id' => 10]);
     * $json = NLog::export('json');
     *
     * @example
     * $text = NLog::export('text');
     * $raw = NLog::export('raw');
     */
    public static function export(string $format = 'json'): string|array
    {
        if ($format === 'raw') {
            return NJson::clone(self::$buffer);
        }

        if ($format === 'text') {
            $lines = array_map(static function (array $entry): string {
                return self::formatEntryLine($entry, true);
            }, self::$buffer);
            return implode("\n", $lines);
        }

        return NJson::stringify(self::$buffer, ['pretty' => true, 'fallback' => '[]']);
    }

    /**
     * Indique si la capture globale des erreurs et exceptions PHP est active.
     *
     * @return bool `true` si la capture globale est active, sinon `false`.
     *
     * @example
     * $active = NLog::isGlobalCaptureEnabled(); // false
     *
     * @example
     * NLog::captureGlobal(true);
     * $active = NLog::isGlobalCaptureEnabled(); // true
     */
    public static function isGlobalCaptureEnabled(): bool
    {
        return self::$globalCaptureActive;
    }

    /**
     * Active ou désactive l'interception centralisée des erreurs, warnings, exceptions et arrêts fatals PHP.
     *
     * @param bool $enabled `true` pour activer la capture globale, `false` pour restaurer les gestionnaires d'origine.
     * @param array<string, mixed> $options Options (`errors`, `exceptions`, `shutdown`, `passthrough`, `exitOnException`, `httpCode`, `onException`).
     * @return void
     *
     * @example
     * NLog::captureGlobal(true);
     * trigger_error('Avertissement capturé', E_USER_WARNING);
     *
     * @example
     * NLog::captureGlobal(true, ['passthrough' => false, 'exitOnException' => false]);
     * NLog::captureGlobal(false);
     */
    public static function captureGlobal(bool $enabled = true, array $options = []): void
    {
        if (!$enabled) {
            if (self::$errorHandlerRegistered) {
                restore_error_handler();
                self::$errorHandlerRegistered = false;
            }
            if (self::$exceptionHandlerRegistered) {
                restore_exception_handler();
                self::$exceptionHandlerRegistered = false;
            }
            self::$globalCaptureActive = false;
            return;
        }

        if (self::$globalCaptureActive) {
            self::captureGlobal(false);
        }

        $captureErrors = ($options['errors'] ?? true) !== false;
        $captureExceptions = ($options['exceptions'] ?? true) !== false;
        $captureShutdown = ($options['shutdown'] ?? true) !== false;
        $passthrough = ($options['passthrough'] ?? true) !== false;
        $exitOnException = ($options['exitOnException'] ?? false) === true;
        $httpCode = isset($options['httpCode']) && is_int($options['httpCode']) ? $options['httpCode'] : 500;
        $onException = isset($options['onException']) && is_callable($options['onException']) ? $options['onException'] : null;

        if ($captureErrors) {
            set_error_handler(static function (int $errno, string $errstr, string $errfile, int $errline) use ($passthrough): bool {
                if (!(error_reporting() & $errno)) {
                    return false;
                }
                if (self::$isCapturing) {
                    return !$passthrough;
                }

                self::$isCapturing = true;
                try {
                    $msg = "Erreur PHP ($errno) : $errstr dans $errfile à la ligne $errline";
                    $level = match ($errno) {
                        E_ERROR, E_USER_ERROR, E_RECOVERABLE_ERROR => self::LEVEL_ERROR,
                        E_WARNING, E_USER_WARNING, E_CORE_WARNING, E_COMPILE_WARNING, E_DEPRECATED, E_USER_DEPRECATED => self::LEVEL_WARN,
                        default => self::LEVEL_INFO,
                    };
                    self::write(
                        $level,
                        $msg,
                        ['errno' => $errno, 'file' => $errfile, 'line' => $errline],
                        'phpError',
                        ['code' => $errno]
                    );
                } finally {
                    self::$isCapturing = false;
                }

                return !$passthrough;
            });
            self::$errorHandlerRegistered = true;
        }

        if ($captureExceptions) {
            set_exception_handler(static function (Throwable $ex) use ($exitOnException, $httpCode, $onException): void {
                if (!self::$isCapturing) {
                    self::$isCapturing = true;
                    try {
                        $msg = 'Exception non capturée : ' . $ex->getMessage()
                            . ' [' . get_class($ex) . '] dans ' . $ex->getFile()
                            . ' à la ligne ' . $ex->getLine();
                        self::write(
                            self::LEVEL_ERROR,
                            $msg,
                            [
                                'name' => get_class($ex),
                                'file' => $ex->getFile(),
                                'line' => $ex->getLine(),
                            ],
                            'uncaughtException',
                            [
                                'stack' => $ex->getTraceAsString(),
                                'code' => $ex->getCode(),
                            ]
                        );
                    } finally {
                        self::$isCapturing = false;
                    }
                }

                if ($onException !== null) {
                    $onException($ex);
                }

                if ($exitOnException) {
                    if (!headers_sent()) {
                        http_response_code($httpCode);
                    }
                    exit(1);
                }
            });
            self::$exceptionHandlerRegistered = true;
        }

        if ($captureShutdown && !self::$shutdownRegistered) {
            register_shutdown_function(static function (): void {
                if (!self::$globalCaptureActive || self::$isCapturing) {
                    return;
                }
                $error = error_get_last();
                if ($error !== null && in_array($error['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
                    self::$isCapturing = true;
                    try {
                        $msg = "Erreur fatale : {$error['message']} dans {$error['file']} à la ligne {$error['line']}";
                        self::write(
                            self::LEVEL_ERROR,
                            $msg,
                            $error,
                            'phpFatal',
                            ['code' => $error['type']]
                        );
                    } finally {
                        self::$isCapturing = false;
                    }
                }
            });
            self::$shutdownRegistered = true;
        }

        self::$globalCaptureActive = true;
    }

    /**
     * Réinitialise les logs enregistrés et désactive la capture globale si active.
     *
     * @return void
     *
     * @example
     * NLog::info('Données à supprimer');
     * NLog::destroy();
     *
     * @example
     * $dump = NLog::export('json');
     * NLog::destroy();
     */
    public static function destroy(): void
    {
        if (self::$globalCaptureActive) {
            self::captureGlobal(false);
        }
        self::$buffer = [];
        self::$sequenceId = 0;
        self::$filePath = null;
        self::$directory = null;
        self::$logFilePrefix = 'nlib';
        self::$journalPrefix = 'nlib_journal';
        self::$maxFileSizeBytes = 5242880;
        self::$maxFiles = 30;
        self::$journalSequence = 0;
    }

    /**
     * Formate une entrée de log sous forme de ligne textuelle lisible.
     *
     * @param array<string, mixed> $entry Entrée de log à formater.
     * @param bool $includeTrace Inclut la pile d'exécution si présente.
     * @return string Ligne formatée.
     *
     * @example
     * // Usage interne pour l'export texte et l'écriture console/fichier.
     *
     * @example
     * // Produit : [2026-12-03T12:00:00Z] [INFO] [Auth] Connexion | {"id":1}
     */
    private static function formatEntryLine(array $entry, bool $includeTrace = false): string
    {
        $ctx = '';
        if (isset($entry['context']) && $entry['context'] !== null) {
            $ctxVal = is_array($entry['context']) ? NJson::stringify($entry['context']) : (string) $entry['context'];
            $ctx = " [{$ctxVal}]";
        }
        $caller = !empty($entry['caller']) ? " [{$entry['caller']}]" : '';
        $det = isset($entry['details']) && $entry['details'] !== null
            ? ' | ' . NJson::stringify($entry['details'], ['fallback' => ''])
            : '';
        $line = "[{$entry['timestamp']}] [{$entry['level']}]{$ctx}{$caller} {$entry['message']}{$det}";

        if ($includeTrace && !empty($entry['stack'])) {
            $indented = str_replace("\n", "\n  ", (string) $entry['stack']);
            $line .= "\n  Trace:\n  {$indented}";
        }

        return $line;
    }

    /**
     * Affiche une entrée formatée sur `STDERR`.
     *
     * @param array<string, mixed> $entry Entrée de log à afficher.
     * @return void
     *
     * @example
     * // Usage interne lorsque setConsoleEnabled(true) est actif.
     *
     * @example
     * // Écrit la ligne formatée sur STDERR.
     */
    private static function printToConsole(array $entry): void
    {
        $line = self::formatEntryLine($entry, self::$traceEnabled);
        @fwrite(STDERR, $line . PHP_EOL);
    }

    /**
     * Ajoute une entrée formatée dans le fichier journal configuré.
     *
     * @param array<string, mixed> $entry Entrée de log à écrire sur disque.
     * @return void
     *
     * @example
     * // Usage interne lorsque setFilePath() est défini.
     *
     * @example
     * // Ajoute une ligne horodatée au fichier journal.
     */
    private static function appendToFile(array $entry): void
    {
        $targetPath = self::$filePath;
        if (self::$directory !== null) {
            if (!is_dir(self::$directory)) {
                @mkdir(self::$directory, 0775, true);
            }
            $date = NDate::nowDate();
            $targetPath = self::$directory . DIRECTORY_SEPARATOR . self::$logFilePrefix . "-{$date}.log";
            if (is_file($targetPath) && @filesize($targetPath) >= self::$maxFileSizeBytes) {
                $index = 1;
                do {
                    $rotated = self::$directory . DIRECTORY_SEPARATOR . self::$logFilePrefix . "-{$date}.{$index}.log";
                    $index++;
                } while (is_file($rotated));
                @rename($targetPath, $rotated);
            }
            self::pruneRotatedFiles(self::$directory, self::$logFilePrefix . '-', '.log', self::$maxFiles, basename($targetPath));
        }

        if ($targetPath === null) {
            return;
        }
        $dir = dirname($targetPath);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $line = self::formatEntryLine($entry, self::$traceEnabled);
        @file_put_contents($targetPath, $line . PHP_EOL, FILE_APPEND | LOCK_EX);
    }

    /**
     * Supprime les fichiers journaux les plus anciens lorsque le total dépasse `$maxFiles`.
     *
     * @param string $directory Répertoire des logs.
     * @param string $prefix Préfixe des fichiers.
     * @param int $maxFiles Nombre maximal de fichiers à conserver.
     * @return void
     */
    private static function pruneRotatedFiles(
        string $directory,
        string $prefix,
        string $extension,
        int $maxFiles,
        string $activeFile = ''
    ): void {
        $pattern = $directory . DIRECTORY_SEPARATOR . $prefix . '*' . $extension;
        $files = @glob($pattern);
        if (!is_array($files) || count($files) <= $maxFiles) {
            return;
        }

        $deletable = array_values(array_filter(
            $files,
            static fn (string $file): bool => $activeFile === '' || basename($file) !== $activeFile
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

    /**
     * Capture la pile d'exécution courante ou analyse une trace existante pour extraire l'appelant.
     *
     * @param string|null $existingStack Pile préexistante (issue d'une exception).
     * @return array{stack: string|null, caller: string|null} Trace nettoyée et appelant.
     *
     * @example
     * // Usage interne pour renseigner 'caller' et 'stack' sur chaque entrée.
     *
     * @example
     * // Filtre les appels internes de NLog afin de cibler le code appelant.
     */
    private static function captureTrace(?string $existingStack = null): array
    {
        if ($existingStack !== null && $existingStack !== '') {
            $firstLine = strtok($existingStack, "\n");
            return [
                'stack' => $existingStack,
                'caller' => is_string($firstLine) && $firstLine !== '' ? NStr::trim($firstLine) : null,
            ];
        }

        $frames = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 12);
        $filtered = [];
        $caller = null;

        foreach ($frames as $frame) {
            $class = $frame['class'] ?? '';
            if ($class === self::class) {
                continue;
            }
            $file = isset($frame['file']) ? basename((string) $frame['file']) : '';
            $line = $frame['line'] ?? '';
            $fn = ($class !== '' ? $class . ($frame['type'] ?? '::') : '') . ($frame['function'] ?? '');
            $location = $file !== '' ? "{$file}:{$line}" : '';
            $entryStr = $fn !== '' && $location !== ''
                ? "{$fn} ({$location})"
                : ($fn !== '' ? $fn : $location);

            if ($entryStr !== '') {
                $filtered[] = $entryStr;
                if ($caller === null) {
                    $caller = $entryStr;
                }
            }
        }

        return [
            'stack' => $filtered !== [] ? implode("\n", $filtered) : null,
            'caller' => $caller,
        ];
    }

    /**
     * Convertit un code de sévérité numérique en libellé majuscule.
     *
     * @param int $num Code numérique du niveau.
     * @return string Libellé du niveau (`'DEBUG'`, `'INFO'`, `'WARN'`, `'ERROR'`, `'NONE'`).
     *
     * @example
     * // Usage interne : 2 -> 'WARN'.
     *
     * @example
     * // Usage interne : 3 -> 'ERROR'.
     */
    private static function getLevelLabel(int $num): string
    {
        return match ($num) {
            self::LEVEL_DEBUG => 'DEBUG',
            self::LEVEL_INFO => 'INFO',
            self::LEVEL_WARN => 'WARN',
            self::LEVEL_ERROR => 'ERROR',
            self::LEVEL_NONE => 'NONE',
            default => 'INFO',
        };
    }
}
