<?php

namespace NLib\Cache;

use NLib\Config\NConfig;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique de cache multi-moteurs (`memory`, `file`, `apcu`).
 *
 * Prend en charge l'expiration TTL, l'isolation par espace de nommage (`namespace`),
 * l'invalidation par étiquettes (`tags`), le patron *read-through* (`remember` / `getOrSet`),
 * l'éviction LRU en mémoire, ainsi que la mise en cache d'URLs et de fichiers.
 *
 * @example
 * NCache::set('user:42', ['id' => 42, 'name' => 'Alice'], ['ttl' => 300, 'tags' => ['users']]);
 * $user = NCache::get('user:42');
 *
 * @example
 * $stats = NCache::remember('dashboard:stats', 60, static fn () => ['ventes' => 150]);
 * NCache::clearByTag('users');
 */
class NCache
{
    /**
     * Tampon en mémoire indexé par clé préfixée (`namespace:key`).
     *
     * @var array<string, array<string, mixed>>
     */
    private static array $memory = [];

    /**
     * Nombre maximal d'entrées conservées en mémoire (éviction LRU).
     *
     * @var int
     */
    private static int $maxMemoryEntries = 500;

    /**
     * Durée de vie par défaut en secondes (`0` = sans expiration).
     *
     * @var int
     */
    private static int $defaultTtl = 0;

    /**
     * Espace de nommage par défaut pour isoler les clés.
     *
     * @var string
     */
    private static string $defaultNamespace = 'default';

    /**
     * Moteur forcé (`'memory'`, `'file'`, `'apcu'`) ou `null` pour sélection automatique.
     *
     * @var string|null
     */
    private static ?string $preferredDriver = null;

    /**
     * Répertoire utilisé par le moteur `'file'`.
     *
     * @var string|null
     */
    private static ?string $cacheDir = null;

    /**
     * Préfixe de clé utilisé dans APCu.
     *
     * @var string
     */
    private static string $apcuPrefix = 'nlib_ncache:';

    /**
     * Compteur de lectures réussies en cache.
     *
     * @var int
     */
    private static int $hits = 0;

    /**
     * Compteur de lectures manquées en cache.
     *
     * @var int
     */
    private static int $misses = 0;

    /**
     * Retourne le moteur de cache actif (`'memory'`, `'file'` ou `'apcu'`).
     *
     * @return string Nom du moteur actif.
     *
     * @example
     * $driver = NCache::driver(); // 'memory'
     *
     * @example
     * NCache::configure(['driver' => 'file', 'cacheDir' => __DIR__ . '/cache']);
     * $driver = NCache::driver(); // 'file'
     */
    public static function driver(): string
    {
        if (self::$preferredDriver === 'file' && self::isFileAvailable()) {
            return 'file';
        }
        if (self::$preferredDriver === 'apcu' && self::isApcuAvailable()) {
            return 'apcu';
        }
        if (self::$preferredDriver === 'memory') {
            return 'memory';
        }
        if (self::$cacheDir !== null && self::isFileAvailable()) {
            return 'file';
        }
        return 'memory';
    }

    /**
     * Indique si le moteur fichier est disponible.
     *
     * @return bool `true` si un répertoire de cache valide est configuré ou accessible.
     *
     * @example
     * $available = NCache::isFileAvailable();
     *
     * @example
     * NCache::configure(['cacheDir' => __DIR__ . '/cache']);
     * $available = NCache::isFileAvailable(); // true
     */
    public static function isFileAvailable(): bool
    {
        $dir = self::resolveCacheDir();
        if ($dir === null || $dir === '') {
            return false;
        }
        if (is_dir($dir)) {
            return true;
        }
        return @mkdir($dir, 0775, true);
    }

    /**
     * Indique si l'extension APCu est chargée et activée.
     *
     * @return bool `true` si APCu est utilisable, sinon `false`.
     *
     * @example
     * $hasApcu = NCache::isApcuAvailable();
     *
     * @example
     * if (NCache::isApcuAvailable()) { NCache::configure(['driver' => 'apcu']); }
     */
    public static function isApcuAvailable(): bool
    {
        return extension_loaded('apcu') && function_exists('apcu_enabled') && apcu_enabled();
    }

    /**
     * Retourne les statistiques d'utilisation du cache.
     *
     * @return array{driver: string, hits: int, misses: int, memoryCount: int} Statistiques du cache.
     *
     * @example
     * $stats = NCache::stats();
     *
     * @example
     * $hits = NCache::stats()['hits'];
     */
    public static function stats(): array
    {
        return [
            'driver' => self::driver(),
            'hits' => self::$hits,
            'misses' => self::$misses,
            'memoryCount' => count(self::$memory),
        ];
    }

    /**
     * Configure les paramètres globaux de `NCache`.
     *
     * @param array<string, mixed> $options Options (`defaultTtl`, `defaultNamespace`, `maxMemoryEntries`, `cacheDir`, `driver`).
     * @return void
     *
     * @example
     * NCache::configure(['defaultTtl' => 120, 'defaultNamespace' => 'app', 'maxMemoryEntries' => 200]);
     *
     * @example
     * NCache::configure(['driver' => 'file', 'cacheDir' => __DIR__ . '/var/cache']);
     */
    public static function configure(array $options = []): void
    {
        if (array_key_exists('defaultTtl', $options) && is_numeric($options['defaultTtl'])) {
            $ttl = (int) $options['defaultTtl'];
            self::$defaultTtl = $ttl >= 0 ? $ttl : 0;
        }

        if (array_key_exists('defaultNamespace', $options) && is_string($options['defaultNamespace'])) {
            $ns = NStr::trim($options['defaultNamespace']);
            if ($ns !== '') {
                self::$defaultNamespace = $ns;
            }
        }

        if (array_key_exists('maxMemoryEntries', $options) && is_numeric($options['maxMemoryEntries'])) {
            $max = (int) $options['maxMemoryEntries'];
            if ($max > 0) {
                self::$maxMemoryEntries = $max;
                while (count(self::$memory) > self::$maxMemoryEntries) {
                    array_shift(self::$memory);
                }
            }
        }

        if (array_key_exists('cacheDir', $options)) {
            if ($options['cacheDir'] === null) {
                self::$cacheDir = null;
            } elseif (is_string($options['cacheDir'])) {
                $dir = NStr::trim($options['cacheDir']);
                self::$cacheDir = $dir !== '' ? rtrim($dir, '/\\') : null;
            }
        }

        if (array_key_exists('driver', $options)) {
            if ($options['driver'] === null) {
                self::$preferredDriver = null;
            } elseif (is_string($options['driver'])) {
                $drv = NStr::toLower(NStr::trim($options['driver']));
                if (in_array($drv, ['memory', 'file', 'apcu'], true)) {
                    self::$preferredDriver = $drv;
                }
            }
        }
    }

    /**
     * Enregistre une valeur dans le cache.
     *
     * @param string|int $key Clé de l'entrée.
     * @param mixed $value Valeur à mettre en cache.
     * @param array<string, mixed> $options Options (`ttl`, `namespace`, `tags`, `driver`, `mimeType`, `status`, `headers`).
     * @return bool `true` si l'écriture a réussi, sinon `false`.
     *
     * @example
     * NCache::set('user_1', ['id' => 1, 'name' => 'Alice'], ['ttl' => 300, 'tags' => ['users']]);
     *
     * @example
     * NCache::set('counter', 42, ['namespace' => 'metrics']);
     */
    public static function set(string|int $key, mixed $value, array $options = []): bool
    {
        $cleanKey = self::normalizeKey($key);
        if ($cleanKey === '') {
            return false;
        }

        $namespace = self::resolveNamespace($options['namespace'] ?? null);
        $scopedKey = self::buildScopedKey($namespace, $cleanKey);
        $ttl = array_key_exists('ttl', $options) && is_numeric($options['ttl'])
            ? max(0, (int) $options['ttl'])
            : self::$defaultTtl;

        $nowMs = (int) round(microtime(true) * 1000);
        $expiresAt = $ttl > 0 ? $nowMs + ($ttl * 1000) : 0;

        $tags = [];
        if (isset($options['tags']) && is_array($options['tags'])) {
            foreach ($options['tags'] as $tag) {
                if (is_string($tag) && NStr::trim($tag) !== '') {
                    $tags[] = NStr::trim($tag);
                }
            }
            $tags = array_values(array_unique($tags));
        }

        $record = [
            'key' => $cleanKey,
            'scopedKey' => $scopedKey,
            'namespace' => $namespace,
            'value' => $value,
            'dataType' => self::detectValueType($value, $options['dataType'] ?? null),
            'mimeType' => is_string($options['mimeType'] ?? null) ? $options['mimeType'] : 'application/json',
            'status' => is_int($options['status'] ?? null) ? $options['status'] : 200,
            'headers' => is_array($options['headers'] ?? null) ? $options['headers'] : [],
            'createdAt' => $nowMs,
            'updatedAt' => $nowMs,
            'expiresAt' => $expiresAt,
            'tags' => $tags,
        ];

        $activeDriver = self::resolveDriver($options['driver'] ?? null);
        return self::writeRecord($activeDriver, $record);
    }

    /**
     * Récupère une valeur depuis le cache.
     *
     * @param string|int $key Clé de l'entrée.
     * @param array<string, mixed> $options Options (`fallback`, `default`, `namespace`, `driver`).
     * @return mixed Valeur mise en cache ou valeur de repli (`null` par défaut).
     *
     * @example
     * $user = NCache::get('user_1');
     *
     * @example
     * $theme = NCache::get('ui_theme', ['fallback' => 'light']);
     */
    public static function get(string|int $key, array $options = []): mixed
    {
        $fallback = array_key_exists('fallback', $options)
            ? $options['fallback']
            : ($options['default'] ?? null);

        $cleanKey = self::normalizeKey($key);
        if ($cleanKey === '') {
            self::$misses += 1;
            return $fallback;
        }

        $namespace = self::resolveNamespace($options['namespace'] ?? null);
        $scopedKey = self::buildScopedKey($namespace, $cleanKey);
        $activeDriver = self::resolveDriver($options['driver'] ?? null);

        $record = self::readRecord($activeDriver, $scopedKey);
        if ($record === null || self::isExpired($record)) {
            if ($record !== null && self::isExpired($record)) {
                self::deleteRecord($activeDriver, $scopedKey);
            }
            self::$misses += 1;
            return $fallback;
        }

        self::$hits += 1;
        return $record['value'];
    }

    /**
     * Vérifie si une clé existe et n'est pas expirée dans le cache.
     *
     * @param string|int $key Clé de l'entrée.
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return bool `true` si présente et valide, sinon `false`.
     *
     * @example
     * $exists = NCache::has('user_1');
     *
     * @example
     * $exists = NCache::has('session_token', ['namespace' => 'auth']);
     */
    public static function has(string|int $key, array $options = []): bool
    {
        $sentinel = new \stdClass();
        $opts = $options;
        $opts['fallback'] = $sentinel;
        return self::get($key, $opts) !== $sentinel;
    }

    /**
     * Retourne la valeur en cache si présente, sinon exécute `$factoryFn`, stocke son résultat et le retourne.
     *
     * @param string|int $key Clé de l'entrée.
     * @param int|array<string, mixed> $ttlOrOptions Durée de vie en secondes ou tableau d'options.
     * @param callable $factoryFn Fonction génératrice exécutée en cas de défaut de cache.
     * @return mixed Valeur issue du cache ou générée.
     *
     * @example
     * $stats = NCache::remember('dashboard:stats', 60, static fn () => ['ventes' => 150]);
     *
     * @example
     * $cfg = NCache::remember('app:cfg', ['ttl' => 300, 'tags' => ['config']], static fn () => ['v' => 1]);
     */
    public static function remember(string|int $key, int|array $ttlOrOptions, callable $factoryFn): mixed
    {
        $options = is_array($ttlOrOptions) ? $ttlOrOptions : ['ttl' => $ttlOrOptions];
        $sentinel = new \stdClass();

        $checkOpts = $options;
        $checkOpts['fallback'] = $sentinel;
        $existing = self::get($key, $checkOpts);
        if ($existing !== $sentinel) {
            return $existing;
        }

        $computed = $factoryFn();
        if ($computed !== null) {
            self::set($key, $computed, $options);
        }

        return $computed;
    }

    /**
     * Alias de `remember()`.
     *
     * @param string|int $key Clé de l'entrée.
     * @param int|array<string, mixed> $ttlOrOptions Durée de vie en secondes ou tableau d'options.
     * @param callable $factoryFn Fonction génératrice exécutée en cas de défaut de cache.
     * @return mixed Valeur issue du cache ou générée.
     *
     * @example
     * $val = NCache::getOrSet('k_or_set', 60, static fn () => 99);
     *
     * @example
     * $items = NCache::getOrSet('items', ['ttl' => 120], static fn () => ['a', 'b']);
     */
    public static function getOrSet(string|int $key, int|array $ttlOrOptions, callable $factoryFn): mixed
    {
        return self::remember($key, $ttlOrOptions, $factoryFn);
    }

    /**
     * Supprime une entrée du cache.
     *
     * @param string|int $key Clé de l'entrée.
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return bool `true` si l'entrée a été supprimée, sinon `false`.
     *
     * @example
     * NCache::delete('user_1');
     *
     * @example
     * NCache::delete('session', ['namespace' => 'auth']);
     */
    public static function delete(string|int $key, array $options = []): bool
    {
        $cleanKey = self::normalizeKey($key);
        if ($cleanKey === '') {
            return false;
        }

        $namespace = self::resolveNamespace($options['namespace'] ?? null);
        $scopedKey = self::buildScopedKey($namespace, $cleanKey);
        $activeDriver = self::resolveDriver($options['driver'] ?? null);

        return self::deleteRecord($activeDriver, $scopedKey);
    }

    /**
     * Alias de `delete()`.
     *
     * @param string|int $key Clé de l'entrée.
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return bool `true` si l'entrée a été supprimée, sinon `false`.
     *
     * @example
     * NCache::remove('user_1');
     *
     * @example
     * NCache::remove('temp_key', ['driver' => 'memory']);
     */
    public static function remove(string|int $key, array $options = []): bool
    {
        return self::delete($key, $options);
    }

    /**
     * Invalide toutes les entrées associées à une étiquette (`tag`).
     *
     * @param string $tag Étiquette à invalider.
     * @param array<string, mixed> $options Options (`driver`).
     * @return int Nombre d'entrées supprimées.
     *
     * @example
     * $removed = NCache::clearByTag('users');
     *
     * @example
     * $removed = NCache::clearByTag('admins', ['driver' => 'memory']);
     */
    public static function clearByTag(string $tag, array $options = []): int
    {
        $targetTag = NStr::trim($tag);
        if ($targetTag === '') {
            return 0;
        }

        $activeDriver = self::resolveDriver($options['driver'] ?? null);
        $records = self::listAllRecords($activeDriver);
        $removed = 0;

        foreach ($records as $rec) {
            if (is_array($rec['tags'] ?? null) && in_array($targetTag, $rec['tags'], true) && !empty($rec['scopedKey'])) {
                if (self::deleteRecord($activeDriver, (string) $rec['scopedKey'])) {
                    $removed += 1;
                }
            }
        }

        return $removed;
    }

    /**
     * Supprime toutes les entrées expirées du moteur actif.
     *
     * @param array<string, mixed> $options Options (`driver`).
     * @return int Nombre d'entrées expirées supprimées.
     *
     * @example
     * $pruned = NCache::prune();
     *
     * @example
     * $pruned = NCache::prune(['driver' => 'file']);
     */
    public static function prune(array $options = []): int
    {
        $activeDriver = self::resolveDriver($options['driver'] ?? null);
        $records = self::listAllRecords($activeDriver);
        $removed = 0;

        foreach ($records as $rec) {
            if (self::isExpired($rec) && !empty($rec['scopedKey'])) {
                if (self::deleteRecord($activeDriver, (string) $rec['scopedKey'])) {
                    $removed += 1;
                }
            }
        }

        return $removed;
    }

    /**
     * Liste les clés valides (non expirées) présentes dans le cache.
     *
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return array<int, string> Liste des clés normalisées.
     *
     * @example
     * $keys = NCache::keys();
     *
     * @example
     * $authKeys = NCache::keys(['namespace' => 'auth']);
     */
    public static function keys(array $options = []): array
    {
        $activeDriver = self::resolveDriver($options['driver'] ?? null);
        $targetNs = isset($options['namespace']) && is_string($options['namespace']) && NStr::trim($options['namespace']) !== ''
            ? NStr::trim($options['namespace'])
            : null;

        $records = self::listAllRecords($activeDriver);
        $keys = [];

        foreach ($records as $rec) {
            if (self::isExpired($rec)) {
                if (!empty($rec['scopedKey'])) {
                    self::deleteRecord($activeDriver, (string) $rec['scopedKey']);
                }
                continue;
            }
            if ($targetNs === null || ($rec['namespace'] ?? null) === $targetNs) {
                $keys[] = (string) $rec['key'];
            }
        }

        return array_values($keys);
    }

    /**
     * Vide le cache (globalement ou pour un `namespace` donné).
     *
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return bool `true` si le vidage a réussi.
     *
     * @example
     * NCache::clear();
     *
     * @example
     * NCache::clear(['namespace' => 'sessions']);
     */
    public static function clear(array $options = []): bool
    {
        $activeDriver = self::resolveDriver($options['driver'] ?? null);
        $targetNs = isset($options['namespace']) && is_string($options['namespace']) && NStr::trim($options['namespace']) !== ''
            ? NStr::trim($options['namespace'])
            : null;

        if ($targetNs === null && $activeDriver === 'memory') {
            self::$memory = [];
            return true;
        }

        if ($targetNs === null && $activeDriver === 'apcu' && self::isApcuAvailable()) {
            apcu_clear_cache();
            return true;
        }

        $records = self::listAllRecords($activeDriver);
        foreach ($records as $rec) {
            if (($targetNs === null || ($rec['namespace'] ?? null) === $targetNs) && !empty($rec['scopedKey'])) {
                self::deleteRecord($activeDriver, (string) $rec['scopedKey']);
            }
        }

        return true;
    }

    /**
     * Met en cache la réponse ou les données associées à une URL.
     *
     * @param string $url URL cible.
     * @param mixed $responseOrData Données ou réponse à associer.
     * @param array<string, mixed> $options Options (`ttl`, `namespace`, `tags`, `driver`, `mimeType`, `status`, `headers`).
     * @return bool `true` si l'enregistrement a réussi, sinon `false`.
     *
     * @example
     * NCache::putResponse('https://nlib.dev/api/ping', ['ok' => true], ['ttl' => 600]);
     *
     * @example
     * NCache::putResponse('https://nlib.dev/hello.txt', 'Bonjour', ['mimeType' => 'text/plain']);
     */
    public static function putResponse(string $url, mixed $responseOrData, array $options = []): bool
    {
        $cleanUrl = NStr::trim($url);
        if ($cleanUrl === '' || $responseOrData === null) {
            return false;
        }

        $opts = $options;
        if (!isset($opts['namespace'])) {
            $opts['namespace'] = 'http';
        }
        $opts['dataType'] = 'response';

        return self::set('url:' . $cleanUrl, $responseOrData, $opts);
    }

    /**
     * Récupère une réponse mise en cache pour une URL donnée.
     *
     * @param string $url URL cible.
     * @param array<string, mixed> $options Options (`format`: `'auto'|'json'|'text'|'raw'|'response'`, `fallback`, `namespace`, `driver`).
     * @return mixed Données formatées ou valeur de repli.
     *
     * @example
     * $data = NCache::matchUrl('https://nlib.dev/api/ping');
     *
     * @example
     * $resp = NCache::matchUrl('https://nlib.dev/api/ping', ['format' => 'response']);
     */
    public static function matchUrl(string $url, array $options = []): mixed
    {
        $cleanUrl = NStr::trim($url);
        $fallback = $options['fallback'] ?? null;
        if ($cleanUrl === '') {
            return $fallback;
        }

        $namespace = self::resolveNamespace($options['namespace'] ?? 'http');
        $scopedKey = self::buildScopedKey($namespace, 'url:' . $cleanUrl);
        $activeDriver = self::resolveDriver($options['driver'] ?? null);

        $record = self::readRecord($activeDriver, $scopedKey);
        if ($record === null || self::isExpired($record)) {
            if ($record !== null && self::isExpired($record)) {
                self::deleteRecord($activeDriver, $scopedKey);
            }
            self::$misses += 1;
            return $fallback;
        }

        self::$hits += 1;
        $format = NStr::toLower((string) ($options['format'] ?? 'auto'));
        $value = $record['value'];

        if ($format === 'response') {
            return [
                'status' => $record['status'] ?? 200,
                'headers' => $record['headers'] ?? [],
                'mimeType' => $record['mimeType'] ?? 'application/json',
                'body' => $value,
            ];
        }

        if ($format === 'text') {
            return is_string($value) ? $value : NJson::stringify($value, ['fallback' => '']);
        }

        if ($format === 'json') {
            return is_string($value) ? NJson::parse($value, $value) : $value;
        }

        return $value;
    }

    /**
     * Supprime une URL mise en cache.
     *
     * @param string $url URL cible.
     * @param array<string, mixed> $options Options (`namespace`, `driver`).
     * @return bool `true` si supprimée, sinon `false`.
     *
     * @example
     * NCache::deleteUrl('https://nlib.dev/api/ping');
     *
     * @example
     * NCache::deleteUrl('https://nlib.dev/data.json', ['driver' => 'file']);
     */
    public static function deleteUrl(string $url, array $options = []): bool
    {
        $cleanUrl = NStr::trim($url);
        if ($cleanUrl === '') {
            return false;
        }
        $opts = $options;
        if (!isset($opts['namespace'])) {
            $opts['namespace'] = 'http';
        }
        return self::delete('url:' . $cleanUrl, $opts);
    }

    /**
     * Met en cache le contenu d'un fichier sous une clé dédiée.
     *
     * @param string $fileKey Identifiant ou nom logique du fichier.
     * @param string $content Contenu du fichier.
     * @param array<string, mixed> $options Options (`ttl`, `namespace`, `tags`, `driver`, `mimeType`).
     * @return bool `true` si l'enregistrement a réussi, sinon `false`.
     *
     * @example
     * NCache::cacheFile('notes.txt', 'Contenu test', ['mimeType' => 'text/plain']);
     *
     * @example
     * NCache::cacheFile('report.json', '{"ok":true}', ['ttl' => 300]);
     */
    public static function cacheFile(string $fileKey, string $content, array $options = []): bool
    {
        $cleanKey = NStr::trim($fileKey);
        if ($cleanKey === '') {
            return false;
        }
        $opts = $options;
        if (!isset($opts['namespace'])) {
            $opts['namespace'] = 'files';
        }
        return self::set('file:' . $cleanKey, $content, $opts);
    }

    /**
     * Récupère le contenu d'un fichier mis en cache.
     *
     * @param string $fileKey Identifiant ou nom logique du fichier.
     * @param array<string, mixed> $options Options (`format`: `'text'|'json'|'raw'`, `fallback`, `namespace`, `driver`).
     * @return mixed Contenu du fichier ou valeur de repli.
     *
     * @example
     * $text = NCache::getFile('notes.txt', ['format' => 'text']);
     *
     * @example
     * $data = NCache::getFile('report.json', ['format' => 'json']);
     */
    public static function getFile(string $fileKey, array $options = []): mixed
    {
        $cleanKey = NStr::trim($fileKey);
        $fallback = $options['fallback'] ?? null;
        if ($cleanKey === '') {
            return $fallback;
        }

        $opts = $options;
        if (!isset($opts['namespace'])) {
            $opts['namespace'] = 'files';
        }
        $opts['fallback'] = $fallback;

        $content = self::get('file:' . $cleanKey, $opts);
        if ($content === $fallback) {
            return $fallback;
        }

        $format = NStr::toLower((string) ($options['format'] ?? 'text'));
        if ($format === 'json' && is_string($content)) {
            return NJson::parse($content, $content);
        }

        return $content;
    }

    /**
     * Résout le moteur à utiliser pour une opération donnée.
     *
     * @param mixed $requested Moteur demandé explicitement ou `null`.
     * @return string Nom du moteur (`'memory'`, `'file'`, `'apcu'`).
     *
     * @example
     * // Retourne 'memory' par défaut.
     *
     * @example
     * // Retourne 'file' si demandé et disponible.
     */
    private static function resolveDriver(mixed $requested): string
    {
        if (is_string($requested) && NStr::trim($requested) !== '') {
            $drv = NStr::toLower(NStr::trim($requested));
            if ($drv === 'file' && self::isFileAvailable()) {
                return 'file';
            }
            if ($drv === 'apcu' && self::isApcuAvailable()) {
                return 'apcu';
            }
            if ($drv === 'memory') {
                return 'memory';
            }
        }
        return self::driver();
    }

    /**
     * Résout le répertoire de cache disque.
     *
     * @return string|null Chemin du répertoire de cache.
     *
     * @example
     * // Utilise $cacheDir ou NConfig::getString('CACHE_DIRECTORY') ou sys_get_temp_dir().
     *
     * @example
     * // Retourne un chemin sans slash final.
     */
    private static function resolveCacheDir(): ?string
    {
        if (self::$cacheDir !== null) {
            return self::$cacheDir;
        }
        $fromCfg = NConfig::getString('CACHE_DIRECTORY', '');
        if ($fromCfg !== '') {
            return rtrim($fromCfg, '/\\');
        }
        return rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'nlib_cache';
    }

    /**
     * Normalise une clé de cache en chaîne nettoyée.
     *
     * @param string|int $key Clé brute.
     * @return string Clé normalisée.
     *
     * @example
     * // '  user_1  ' -> 'user_1'
     *
     * @example
     * // 42 -> '42'
     */
    private static function normalizeKey(string|int $key): string
    {
        return NStr::trim((string) $key);
    }

    /**
     * Résout l'espace de nommage à utiliser.
     *
     * @param mixed $namespace Espace de nommage demandé.
     * @return string Espace de nommage résolu.
     *
     * @example
     * // null -> 'default'
     *
     * @example
     * // 'auth' -> 'auth'
     */
    private static function resolveNamespace(mixed $namespace): string
    {
        if (is_string($namespace)) {
            $trimmed = NStr::trim($namespace);
            if ($trimmed !== '') {
                return $trimmed;
            }
        }
        return self::$defaultNamespace;
    }

    /**
     * Construit la clé complète préfixée par l'espace de nommage.
     *
     * @param string $namespace Espace de nommage.
     * @param string $cleanKey Clé normalisée.
     * @return string Clé préfixée (`namespace:key`).
     *
     * @example
     * // ('default', 'user_1') -> 'default:user_1'
     *
     * @example
     * // ('http', 'url:https://a.b') -> 'http:url:https://a.b'
     */
    private static function buildScopedKey(string $namespace, string $cleanKey): string
    {
        return "{$namespace}:{$cleanKey}";
    }

    /**
     * Indique si une entrée de cache est expirée.
     *
     * @param array<string, mixed> $record Enregistrement de cache.
     * @return bool `true` si expirée, sinon `false`.
     *
     * @example
     * // expiresAt === 0 -> false
     *
     * @example
     * // expiresAt < horodatage courant -> true
     */
    private static function isExpired(array $record): bool
    {
        $expiresAt = (int) ($record['expiresAt'] ?? 0);
        if ($expiresAt <= 0) {
            return false;
        }
        $nowMs = (int) round(microtime(true) * 1000);
        return $nowMs >= $expiresAt;
    }

    /**
     * Détecte le type de donnée stocké dans l'enregistrement.
     *
     * @param mixed $value Valeur stockée.
     * @param mixed $explicitType Type explicite optionnel.
     * @return string Type détecté (`'json'`, `'string'`, `'number'`, `'boolean'`, `'response'`).
     *
     * @example
     * // ['a' => 1] -> 'json'
     *
     * @example
     * // 'hello' -> 'string'
     */
    private static function detectValueType(mixed $value, mixed $explicitType = null): string
    {
        if (is_string($explicitType) && $explicitType !== '') {
            return $explicitType;
        }
        if (is_string($value)) {
            return 'string';
        }
        if (is_int($value) || is_float($value)) {
            return 'number';
        }
        if (is_bool($value)) {
            return 'boolean';
        }
        return 'json';
    }

    /**
     * Écrit un enregistrement dans le moteur spécifié.
     *
     * @param string $driver Nom du moteur.
     * @param array<string, mixed> $record Enregistrement complet.
     * @return bool `true` si écrit avec succès.
     *
     * @example
     * // Écrit en mémoire avec éviction LRU si driver === 'memory'.
     *
     * @example
     * // Écrit un fichier JSON sérialisé si driver === 'file'.
     */
    private static function writeRecord(string $driver, array $record): bool
    {
        $scopedKey = (string) $record['scopedKey'];

        if ($driver === 'file') {
            $dir = self::resolveCacheDir();
            if ($dir === null || (!is_dir($dir) && !@mkdir($dir, 0775, true))) {
                return false;
            }
            $filePath = $dir . DIRECTORY_SEPARATOR . hash('sha256', $scopedKey) . '.cache.json';
            $json = NJson::stringify($record);
            return @file_put_contents($filePath, $json, LOCK_EX) !== false;
        }

        if ($driver === 'apcu' && self::isApcuAvailable()) {
            $ttl = 0;
            if ($record['expiresAt'] > 0) {
                $ttl = max(1, (int) ceil(($record['expiresAt'] - (microtime(true) * 1000)) / 1000));
            }
            return apcu_store(self::$apcuPrefix . $scopedKey, $record, $ttl);
        }

        if (isset(self::$memory[$scopedKey])) {
            unset(self::$memory[$scopedKey]);
        }
        self::$memory[$scopedKey] = $record;
        while (count(self::$memory) > self::$maxMemoryEntries) {
            array_shift(self::$memory);
        }

        return true;
    }

    /**
     * Lit un enregistrement depuis le moteur spécifié.
     *
     * @param string $driver Nom du moteur.
     * @param string $scopedKey Clé préfixée.
     * @return array<string, mixed>|null Enregistrement ou `null` si absent.
     *
     * @example
     * // Lit depuis $memory et met à jour l'ordre LRU.
     *
     * @example
     * // Lit et décode le fichier JSON si driver === 'file'.
     */
    private static function readRecord(string $driver, string $scopedKey): ?array
    {
        if ($driver === 'file') {
            $dir = self::resolveCacheDir();
            if ($dir === null) {
                return null;
            }
            $filePath = $dir . DIRECTORY_SEPARATOR . hash('sha256', $scopedKey) . '.cache.json';
            if (!is_file($filePath)) {
                return null;
            }
            $raw = @file_get_contents($filePath);
            if ($raw === false) {
                return null;
            }
            $parsed = NJson::parse($raw, null);
            return is_array($parsed) ? $parsed : null;
        }

        if ($driver === 'apcu' && self::isApcuAvailable()) {
            $success = false;
            $val = apcu_fetch(self::$apcuPrefix . $scopedKey, $success);
            return $success && is_array($val) ? $val : null;
        }

        if (!isset(self::$memory[$scopedKey])) {
            return null;
        }
        $record = self::$memory[$scopedKey];
        unset(self::$memory[$scopedKey]);
        self::$memory[$scopedKey] = $record;
        return $record;
    }

    /**
     * Supprime un enregistrement depuis le moteur spécifié.
     *
     * @param string $driver Nom du moteur.
     * @param string $scopedKey Clé préfixée.
     * @return bool `true` si l'entrée existait et a été supprimée.
     *
     * @example
     * // Supprime l'entrée du tableau $memory.
     *
     * @example
     * // Supprime le fichier .cache.json sur disque.
     */
    private static function deleteRecord(string $driver, string $scopedKey): bool
    {
        if ($driver === 'file') {
            $dir = self::resolveCacheDir();
            if ($dir === null) {
                return false;
            }
            $filePath = $dir . DIRECTORY_SEPARATOR . hash('sha256', $scopedKey) . '.cache.json';
            return is_file($filePath) ? @unlink($filePath) : false;
        }

        if ($driver === 'apcu' && self::isApcuAvailable()) {
            return apcu_delete(self::$apcuPrefix . $scopedKey);
        }

        if (!isset(self::$memory[$scopedKey])) {
            return false;
        }
        unset(self::$memory[$scopedKey]);
        return true;
    }

    /**
     * Retourne tous les enregistrements présents dans le moteur spécifié.
     *
     * @param string $driver Nom du moteur.
     * @return array<int, array<string, mixed>> Liste des enregistrements.
     *
     * @example
     * // Liste les entrées en mémoire pour keys(), prune() et clearByTag().
     *
     * @example
     * // Parcourt les fichiers *.cache.json du répertoire configuré.
     */
    private static function listAllRecords(string $driver): array
    {
        if ($driver === 'file') {
            $dir = self::resolveCacheDir();
            if ($dir === null || !is_dir($dir)) {
                return [];
            }
            $files = glob($dir . DIRECTORY_SEPARATOR . '*.cache.json') ?: [];
            $records = [];
            foreach ($files as $file) {
                $raw = @file_get_contents($file);
                if ($raw === false) {
                    continue;
                }
                $parsed = NJson::parse($raw, null);
                if (is_array($parsed)) {
                    $records[] = $parsed;
                }
            }
            return $records;
        }

        if ($driver === 'apcu' && self::isApcuAvailable() && class_exists(\APCUIterator::class)) {
            $records = [];
            $pattern = '/^' . preg_quote(self::$apcuPrefix, '/') . '/';
            foreach (new \APCUIterator($pattern) as $item) {
                if (is_array($item['value'] ?? null)) {
                    $records[] = $item['value'];
                }
            }
            return $records;
        }

        return array_values(self::$memory);
    }
}
