<?php

namespace NLib\System;

use NLib\Environment\NEnv;
use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Utilitaire statique d'inspection système et de mesure de performances côté serveur PHP.
 *
 * Fournit les informations matérielles et processus (`arch`, `hostname`, `pid`, `cpuCores`,
 * `loadAverage`), l'état de la mémoire PHP (`memory`), l'espace disque (`diskUsage`),
 * la disponibilité des extensions PHP (`extensions`, `hasExtension`, `isExecAvailable`),
 * le chronométrage haute précision (`hrtime`, `uptime`, `measure`) et un instantané global (`toJSON`).
 *
 * @example
 * $mem = NSys::memory();
 * $disk = NSys::diskUsage(__DIR__);
 *
 * @example
 * $bench = NSys::measure('calcul', static fn () => array_sum(range(1, 1000)));
 * $snap = NSys::toJSON();
 */
class NSys
{
    /**
     * Horodatage haute résolution du démarrage interne si `REQUEST_TIME_FLOAT` est absent.
     *
     * @var float|null
     */
    private static ?float $startTimeMs = null;

    /**
     * Retourne l'architecture processeur normalisée (`'x64'`, `'arm64'`, `'x86'`, etc.).
     *
     * @return string Architecture matérielle du serveur.
     *
     * @example
     * $arch = NSys::arch(); // 'x64'
     *
     * @example
     * if (NSys::arch() === 'arm64') { $suffix = 'aarch64'; }
     */
    public static function arch(): string
    {
        $raw = NStr::toLower(php_uname('m'));
        return match (true) {
            str_contains($raw, 'x86_64') || str_contains($raw, 'amd64') => 'x64',
            str_contains($raw, 'arm64') || str_contains($raw, 'aarch64') => 'arm64',
            str_contains($raw, '86') => 'x86',
            $raw !== '' => $raw,
            default => 'unknown',
        };
    }

    /**
     * Retourne le nom d'hôte de la machine serveur.
     *
     * @return string Nom d'hôte.
     *
     * @example
     * $host = NSys::hostname();
     *
     * @example
     * $tag = NSys::hostname() . ':' . NSys::pid();
     */
    public static function hostname(): string
    {
        $host = gethostname();
        if (is_string($host) && $host !== '') {
            return $host;
        }
        $uname = php_uname('n');
        return $uname !== '' ? $uname : 'localhost';
    }

    /**
     * Retourne l'identifiant du processus PHP courant (PID).
     *
     * @return int|null PID du processus ou `null` si indisponible.
     *
     * @example
     * $pid = NSys::pid();
     *
     * @example
     * $lockName = 'worker_' . (NSys::pid() ?? 0) . '.pid';
     */
    public static function pid(): ?int
    {
        $pid = getmypid();
        return $pid !== false ? $pid : null;
    }

    /**
     * Estime le nombre de cœurs CPU disponibles sur le serveur.
     *
     * @return int Nombre de cœurs détectés (au minimum `1`).
     *
     * @example
     * $cores = NSys::cpuCores();
     *
     * @example
     * $workers = max(1, NSys::cpuCores() - 1);
     */
    public static function cpuCores(): int
    {
        if (NEnv::isWindows()) {
            $envCores = getenv('NUMBER_OF_PROCESSORS');
            if ($envCores !== false && is_numeric($envCores) && (int) $envCores > 0) {
                return (int) $envCores;
            }
        }

        if (is_file('/proc/cpuinfo')) {
            $cpuinfo = @file_get_contents('/proc/cpuinfo');
            if (is_string($cpuinfo)) {
                $matches = [];
                preg_match_all('/^processor\s*:/m', $cpuinfo, $matches);
                if (count($matches[0]) > 0) {
                    return count($matches[0]);
                }
            }
        }

        return 1;
    }

    /**
     * Retourne la charge moyenne système (1 min, 5 min, 15 min) sur systèmes Unix.
     *
     * @return array<int, float>|null Tableau `[1m, 5m, 15m]` ou `null` si non supporté.
     *
     * @example
     * $load = NSys::loadAverage();
     *
     * @example
     * $load1m = NSys::loadAverage()[0] ?? 0.0;
     */
    public static function loadAverage(): ?array
    {
        if (!function_exists('sys_getloadavg')) {
            return null;
        }
        $avg = @sys_getloadavg();
        return is_array($avg) ? array_map('floatval', $avg) : null;
    }

    /**
     * Retourne les statistiques d'utilisation de la mémoire PHP courante.
     *
     * @return array<string, mixed> Détails mémoire (`used`, `allocated`, `peak`, `limit`, `formattedUsed`, `formattedPeak`).
     *
     * @example
     * $mem = NSys::memory();
     *
     * @example
     * $used = NSys::memory()['formattedUsed'];
     */
    public static function memory(): array
    {
        $used = memory_get_usage(false);
        $allocated = memory_get_usage(true);
        $peak = memory_get_peak_usage(true);
        $limit = (string) ini_get('memory_limit');

        return [
            'used' => $used,
            'allocated' => $allocated,
            'peak' => $peak,
            'limit' => $limit,
            'formattedUsed' => NNumber::formatBytes($used),
            'formattedAllocated' => NNumber::formatBytes($allocated),
            'formattedPeak' => NNumber::formatBytes($peak),
        ];
    }

    /**
     * Retourne les informations d'espace disque pour un chemin donné.
     *
     * @param string|null $path Chemin cible (répertoire courant par défaut).
     * @return array<string, mixed> Statistiques disque (`path`, `total`, `free`, `used`, `percentUsed`, `formattedTotal`, `formattedFree`).
     *
     * @example
     * $disk = NSys::diskUsage(__DIR__);
     *
     * @example
     * $free = NSys::diskUsage()['formattedFree'];
     */
    public static function diskUsage(?string $path = null): array
    {
        $target = $path !== null && NStr::trim($path) !== '' ? NStr::trim($path) : __DIR__;
        $total = @disk_total_space($target);
        $free = @disk_free_space($target);

        $totalBytes = is_float($total) || is_int($total) ? (float) $total : 0.0;
        $freeBytes = is_float($free) || is_int($free) ? (float) $free : 0.0;
        $usedBytes = max(0.0, $totalBytes - $freeBytes);
        $percentUsed = $totalBytes > 0.0 ? round(($usedBytes / $totalBytes) * 100, 2) : 0.0;

        return [
            'path' => $target,
            'total' => $totalBytes,
            'free' => $freeBytes,
            'used' => $usedBytes,
            'percentUsed' => $percentUsed,
            'formattedTotal' => NNumber::formatBytes($totalBytes),
            'formattedFree' => NNumber::formatBytes($freeBytes),
            'formattedUsed' => NNumber::formatBytes($usedBytes),
        ];
    }

    /**
     * Retourne le temps écoulé depuis le début de la requête ou du processus PHP.
     *
     * @param bool $inSeconds Retourne en secondes si `true`, sinon en millisecondes.
     * @return float Durée écoulée.
     *
     * @example
     * $ms = NSys::uptime();
     *
     * @example
     * $sec = NSys::uptime(true);
     */
    public static function uptime(bool $inSeconds = false): float
    {
        $startSec = isset($_SERVER['REQUEST_TIME_FLOAT']) && is_numeric($_SERVER['REQUEST_TIME_FLOAT'])
            ? (float) $_SERVER['REQUEST_TIME_FLOAT']
            : null;

        if ($startSec !== null) {
            $elapsedSec = max(0.0, microtime(true) - $startSec);
            return $inSeconds ? round($elapsedSec, 4) : round($elapsedSec * 1000, 3);
        }

        if (self::$startTimeMs === null) {
            self::$startTimeMs = self::hrtime();
        }
        $elapsedMs = max(0.0, self::hrtime() - self::$startTimeMs);
        return $inSeconds ? round($elapsedMs / 1000, 4) : round($elapsedMs, 3);
    }

    /**
     * Retourne un horodatage monotone haute précision en millisecondes.
     *
     * @return float Temps monotone en millisecondes.
     *
     * @example
     * $t0 = NSys::hrtime();
     *
     * @example
     * $elapsed = NSys::hrtime() - $t0;
     */
    public static function hrtime(): float
    {
        return round(hrtime(true) / 1_000_000, 4);
    }

    /**
     * Mesure la durée d'exécution d'une fonction et retourne son résultat avec la durée.
     *
     * @param string $label Nom de la mesure.
     * @param callable $fn Fonction à exécuter et chronométrer.
     * @return array{label: string, durationMs: float, result: mixed} Résultat de la mesure.
     *
     * @example
     * $res = NSys::measure('somme', static fn () => array_sum([1, 2, 3]));
     *
     * @example
     * $duration = NSys::measure('tri', static fn () => sort($items))['durationMs'];
     */
    public static function measure(string $label, callable $fn): array
    {
        $start = hrtime(true);
        $result = $fn();
        $durationMs = round((hrtime(true) - $start) / 1_000_000, 4);

        return [
            'label' => $label,
            'durationMs' => $durationMs,
            'result' => $result,
        ];
    }

    /**
     * Retourne le chemin du répertoire temporaire système.
     *
     * @return string Chemin du répertoire temporaire.
     *
     * @example
     * $tmp = NSys::tempDir();
     *
     * @example
     * $file = NSys::tempDir() . DIRECTORY_SEPARATOR . 'export.tmp';
     */
    public static function tempDir(): string
    {
        return sys_get_temp_dir();
    }

    /**
     * Retourne la liste des extensions PHP chargées.
     *
     * @return array<int, string> Noms des extensions chargées.
     *
     * @example
     * $exts = NSys::extensions();
     *
     * @example
     * $hasPdo = in_array('PDO', NSys::extensions(), true);
     */
    public static function extensions(): array
    {
        return get_loaded_extensions();
    }

    /**
     * Vérifie si une extension PHP donnée est chargée.
     *
     * @param string $name Nom de l'extension (ex. `'pdo'`, `'json'`, `'openssl'`).
     * @return bool `true` si l'extension est active, sinon `false`.
     *
     * @example
     * $ok = NSys::hasExtension('json'); // true
     *
     * @example
     * $hasCurl = NSys::hasExtension('curl');
     */
    public static function hasExtension(string $name): bool
    {
        $clean = NStr::trim($name);
        return $clean !== '' && extension_loaded($clean);
    }

    /**
     * Indique si l'appel système `exec()` est disponible et non désactivé dans `php.ini`.
     *
     * @return bool `true` si `exec()` est utilisable, sinon `false`.
     *
     * @example
     * $canExec = NSys::isExecAvailable();
     *
     * @example
     * $canExec = NSys::isExecAvailable();
     */
    public static function isExecAvailable(): bool
    {
        if (!function_exists('exec')) {
            return false;
        }
        $disabled = (string) ini_get('disable_functions');
        if ($disabled === '') {
            return true;
        }
        $list = array_map(static fn (string $fn): string => NStr::toLower(NStr::trim($fn)), explode(',', $disabled));
        return !in_array('exec', $list, true);
    }

    /**
     * Retourne un instantané complet des métriques système du serveur.
     *
     * @return array<string, mixed> Instantané système.
     *
     * @example
     * $snap = NSys::getSnapshot();
     *
     * @example
     * $cores = NSys::getSnapshot()['cpuCores'];
     */
    public static function getSnapshot(): array
    {
        return self::toJSON();
    }

    /**
     * Sérialise l'état système courant sous forme de tableau associatif JSON-compatible.
     *
     * @return array<string, mixed> Résumé complet des ressources serveur.
     *
     * @example
     * $json = NSys::toJSON();
     *
     * @example
     * $hostname = NSys::toJSON()['hostname'];
     */
    public static function toJSON(): array
    {
        return [
            'hostname' => self::hostname(),
            'os' => NEnv::os(),
            'arch' => self::arch(),
            'phpVersion' => PHP_VERSION,
            'sapi' => PHP_SAPI,
            'pid' => self::pid(),
            'cpuCores' => self::cpuCores(),
            'loadAverage' => self::loadAverage(),
            'memory' => self::memory(),
            'disk' => self::diskUsage(),
            'uptimeMs' => self::uptime(false),
            'tempDir' => self::tempDir(),
            'execAvailable' => self::isExecAvailable(),
        ];
    }
}
