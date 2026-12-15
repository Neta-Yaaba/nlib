<?php

namespace NLib\Filesystem;

use NLib\Utils\NJson;
use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique de manipulation de chemins, de conversions binaires et d'opérations sur fichiers.
 *
 * Fournit la normalisation de chemins, la détection de types MIME, les encodages Base64 / DataURL,
 * la lecture/écriture (texte, JSON, binaire, ajout), la copie, le déplacement, le renommage,
 * la suppression, les métadonnées (`stat`) et le calcul d'empreinte (`checksum`).
 *
 * @example
 * $norm = NFile::normalizePath('a//b/./c/../doc.txt'); // 'a/b/doc.txt'
 * $mime = NFile::getMimeType('report.pdf');             // 'application/pdf'
 *
 * @example
 * NFile::writeJson(__DIR__ . '/cfg.json', ['theme' => 'dark']);
 * $cfg = NFile::readJson(__DIR__ . '/cfg.json');
 */
class NFile
{
    /**
     * Table de correspondance extensions -> types MIME.
     *
     * @var array<string, string>
     */
    private const MIME_TYPES = [
        'txt' => 'text/plain',
        'log' => 'text/plain',
        'csv' => 'text/csv',
        'html' => 'text/html',
        'htm' => 'text/html',
        'css' => 'text/css',
        'js' => 'application/javascript',
        'mjs' => 'application/javascript',
        'json' => 'application/json',
        'xml' => 'application/xml',
        'yaml' => 'application/yaml',
        'yml' => 'application/yaml',
        'ini' => 'text/plain',
        'md' => 'text/markdown',
        'pdf' => 'application/pdf',
        'zip' => 'application/zip',
        'gz' => 'application/gzip',
        'tar' => 'application/x-tar',
        'png' => 'image/png',
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'gif' => 'image/gif',
        'webp' => 'image/webp',
        'svg' => 'image/svg+xml',
        'ico' => 'image/x-icon',
        'mp3' => 'audio/mpeg',
        'wav' => 'audio/wav',
        'mp4' => 'video/mp4',
        'webm' => 'video/webm',
        'woff' => 'font/woff',
        'woff2' => 'font/woff2',
        'ttf' => 'font/ttf',
        'sql' => 'application/sql',
        'php' => 'application/x-httpd-php',
    ];

    /**
     * Retourne le nom du moteur de système de fichiers actif.
     *
     * @return string Toujours `'fs'`.
     *
     * @example
     * $driver = NFile::driver(); // 'fs'
     *
     * @example
     * if (NFile::driver() === 'fs') { NFile::exists('app.log'); }
     */
    public static function driver(): string
    {
        return 'fs';
    }

    /**
     * Normalise un chemin de fichier en remplaçant les séparateurs et en résolvant `.` et `..`.
     *
     * @param string $path Chemin brut à normaliser.
     * @return string Chemin normalisé (ou `''` si vide).
     *
     * @example
     * $path = NFile::normalizePath('a//b/./c/../doc.txt'); // 'a/b/doc.txt'
     *
     * @example
     * $path = NFile::normalizePath('C:\\docs\\2026\\rapport.pdf'); // 'C:/docs/2026/rapport.pdf'
     */
    public static function normalizePath(string $path): string
    {
        $trimmed = NStr::trim($path);
        if ($trimmed === '') {
            return '';
        }

        $unified = str_replace('\\', '/', $trimmed);
        $prefix = '';

        if (preg_match('/^([A-Za-z]:)(\/.*)?$/', $unified, $match)) {
            $prefix = $match[1] . (isset($match[2]) && str_starts_with($match[2], '/') ? '/' : '');
            $rest = isset($match[2]) ? ltrim($match[2], '/') : '';
        } elseif (str_starts_with($unified, '/')) {
            $prefix = '/';
            $rest = ltrim($unified, '/');
        } else {
            $rest = $unified;
        }

        $segments = explode('/', $rest);
        $resolved = [];

        foreach ($segments as $seg) {
            if ($seg === '' || $seg === '.') {
                continue;
            }
            if ($seg === '..') {
                if ($resolved !== [] && end($resolved) !== '..') {
                    array_pop($resolved);
                } elseif ($prefix === '') {
                    $resolved[] = '..';
                }
                continue;
            }
            $resolved[] = $seg;
        }

        return $prefix . implode('/', $resolved);
    }

    /**
     * Assemble plusieurs segments en un chemin normalisé.
     *
     * @param string ...$segments Segments de chemin.
     * @return string Chemin assemblé et normalisé.
     *
     * @example
     * $path = NFile::joinPath('folder', 'sub', 'image.png'); // 'folder/sub/image.png'
     *
     * @example
     * $path = NFile::joinPath('/var/www/', '/html/', 'index.php'); // '/var/www/html/index.php'
     */
    public static function joinPath(string ...$segments): string
    {
        $nonEmpty = [];
        foreach ($segments as $index => $segment) {
            $s = str_replace('\\', '/', NStr::trim($segment));
            if ($s === '') {
                continue;
            }
            if ($index > 0) {
                $s = ltrim($s, '/');
            }
            $nonEmpty[] = rtrim($s, '/');
        }

        if ($nonEmpty === []) {
            return '';
        }

        return self::normalizePath(implode('/', $nonEmpty));
    }

    /**
     * Décompose un chemin en répertoire, nom complet, nom de base et extension.
     *
     * @param string $path Chemin du fichier.
     * @return array{path: string, directory: string, name: string, baseName: string, extension: string} Composants du chemin.
     *
     * @example
     * $parts = NFile::splitPath('docs/2026/rapport.pdf');
     * // ['path' => 'docs/2026/rapport.pdf', 'directory' => 'docs/2026', 'name' => 'rapport.pdf', 'baseName' => 'rapport', 'extension' => 'pdf']
     *
     * @example
     * $parts = NFile::splitPath('README');
     * // ['path' => 'README', 'directory' => '', 'name' => 'README', 'baseName' => 'README', 'extension' => '']
     */
    public static function splitPath(string $path): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return [
                'path' => '',
                'directory' => '',
                'name' => '',
                'baseName' => '',
                'extension' => '',
            ];
        }

        $lastSlash = strrpos($norm, '/');
        $directory = $lastSlash === false ? '' : substr($norm, 0, $lastSlash);
        $name = $lastSlash === false ? $norm : substr($norm, $lastSlash + 1);

        $lastDot = strrpos($name, '.');
        if ($lastDot !== false && $lastDot > 0) {
            $baseName = substr($name, 0, $lastDot);
            $extension = substr($name, $lastDot + 1);
        } else {
            $baseName = $name;
            $extension = '';
        }

        return [
            'path' => $norm,
            'directory' => $directory,
            'name' => $name,
            'baseName' => $baseName,
            'extension' => $extension,
        ];
    }

    /**
     * Retourne le répertoire parent d'un chemin.
     *
     * @param string $path Chemin du fichier.
     * @return string Répertoire parent.
     *
     * @example
     * $dir = NFile::getDirName('docs/2026/rapport.pdf'); // 'docs/2026'
     *
     * @example
     * $dir = NFile::getDirName('rapport.pdf'); // ''
     */
    public static function getDirName(string $path): string
    {
        return self::splitPath($path)['directory'];
    }

    /**
     * Retourne le nom du fichier avec son extension.
     *
     * @param string $path Chemin du fichier.
     * @return string Nom du fichier.
     *
     * @example
     * $name = NFile::getFileName('folder/sub/image.png'); // 'image.png'
     *
     * @example
     * $name = NFile::getFileName('notes.txt'); // 'notes.txt'
     */
    public static function getFileName(string $path): string
    {
        return self::splitPath($path)['name'];
    }

    /**
     * Retourne le nom du fichier sans son extension.
     *
     * @param string $path Chemin du fichier.
     * @return string Nom de base sans extension.
     *
     * @example
     * $base = NFile::getBaseName('folder/sub/image.png'); // 'image'
     *
     * @example
     * $base = NFile::getBaseName('archive.tar.gz'); // 'archive.tar'
     */
    public static function getBaseName(string $path): string
    {
        return self::splitPath($path)['baseName'];
    }

    /**
     * Retourne l'extension d'un fichier (en minuscules), avec ou sans point initial.
     *
     * @param string $path Chemin du fichier.
     * @param bool $includeDot Inclut le point initial (ex. `'.pdf'`).
     * @return string Extension du fichier.
     *
     * @example
     * $ext = NFile::getExtension('folder/sub/image.png'); // 'png'
     *
     * @example
     * $ext = NFile::getExtension('rapport.pdf', true); // '.pdf'
     */
    public static function getExtension(string $path, bool $includeDot = false): string
    {
        $ext = NStr::toLower(self::splitPath($path)['extension']);
        if ($ext === '') {
            return '';
        }
        return $includeDot ? '.' . $ext : $ext;
    }

    /**
     * Détermine le type MIME à partir d'un chemin de fichier ou d'une extension.
     *
     * @param string $pathOrExt Chemin de fichier ou extension (ex. `'pdf'` ou `'.pdf'`).
     * @param string $fallback Type MIME par défaut si inconnu.
     * @return string Type MIME résolu.
     *
     * @example
     * $mime = NFile::getMimeType('report.pdf'); // 'application/pdf'
     *
     * @example
     * $mime = NFile::getMimeType('unknown.xyz', 'text/plain'); // 'text/plain'
     */
    public static function getMimeType(string $pathOrExt, string $fallback = 'application/octet-stream'): string
    {
        $trimmed = NStr::trim($pathOrExt);
        if ($trimmed === '') {
            return $fallback;
        }

        $ext = '';
        if (!str_contains($trimmed, '/') && !str_contains($trimmed, '\\') && !str_contains($trimmed, '.')) {
            $ext = NStr::toLower($trimmed);
        } elseif (str_starts_with($trimmed, '.') && !str_contains(substr($trimmed, 1), '.')) {
            $ext = NStr::toLower(substr($trimmed, 1));
        } else {
            $ext = self::getExtension($trimmed);
        }

        if ($ext !== '' && isset(self::MIME_TYPES[$ext])) {
            return self::MIME_TYPES[$ext];
        }

        if (is_file($trimmed) && function_exists('mime_content_type')) {
            $detected = @mime_content_type($trimmed);
            if (is_string($detected) && $detected !== '') {
                return $detected;
            }
        }

        return $fallback;
    }

    /**
     * Convertit une donnée quelconque en chaîne binaire brute.
     *
     * @param mixed $data Donnée source (chaîne, tableau, objet, scalaire).
     * @return string Chaîne d'octets.
     *
     * @example
     * $bytes = NFile::toBytes('Bonjour'); // 'Bonjour'
     *
     * @example
     * $bytes = NFile::toBytes(['ok' => true]); // '{"ok":true}'
     */
    public static function toBytes(mixed $data): string
    {
        if (is_string($data)) {
            return $data;
        }
        if (is_array($data) || is_object($data)) {
            return NJson::stringify($data, ['fallback' => '']);
        }
        if (is_bool($data)) {
            return $data ? 'true' : 'false';
        }
        if ($data === null) {
            return '';
        }
        return (string) $data;
    }

    /**
     * Convertit une donnée en texte UTF-8.
     *
     * @param mixed $data Donnée source.
     * @return string Chaîne de texte.
     *
     * @example
     * $text = NFile::toText('Bonjour'); // 'Bonjour'
     *
     * @example
     * $text = NFile::toText(['a' => 1]); // '{"a":1}'
     */
    public static function toText(mixed $data): string
    {
        return self::toBytes($data);
    }

    /**
     * Encode une donnée en chaîne Base64.
     *
     * @param mixed $data Donnée source.
     * @return string Chaîne encodée en Base64.
     *
     * @example
     * $b64 = NFile::toBase64('NLib'); // 'TkxpYg=='
     *
     * @example
     * $b64 = NFile::toBase64(['id' => 1]);
     */
    public static function toBase64(mixed $data): string
    {
        return base64_encode(self::toBytes($data));
    }

    /**
     * Décode une chaîne Base64 ou DataURL en octets bruts.
     *
     * @param string $base64OrDataUrl Chaîne Base64 ou URL `data:...;base64,...`.
     * @return string Octets décodés (ou `''` si invalide).
     *
     * @example
     * $raw = NFile::fromBase64('TkxpYg=='); // 'NLib'
     *
     * @example
     * $raw = NFile::fromBase64('data:text/plain;base64,SGVsbG8='); // 'Hello'
     */
    public static function fromBase64(string $base64OrDataUrl): string
    {
        $trimmed = NStr::trim($base64OrDataUrl);
        if ($trimmed === '') {
            return '';
        }
        if (str_contains($trimmed, ';base64,')) {
            $parts = explode(';base64,', $trimmed, 2);
            $trimmed = $parts[1] ?? '';
        }
        $decoded = base64_decode($trimmed, true);
        return $decoded !== false ? $decoded : '';
    }

    /**
     * Encode une donnée en URL `data:<mimeType>;base64,...`.
     *
     * @param mixed $data Donnée source.
     * @param string $mimeType Type MIME associé.
     * @return string Chaîne DataURL.
     *
     * @example
     * $url = NFile::toDataUrl('Hello', 'text/plain'); // 'data:text/plain;base64,SGVsbG8='
     *
     * @example
     * $url = NFile::toDataUrl('{"ok":true}', 'application/json');
     */
    public static function toDataUrl(mixed $data, string $mimeType = 'application/octet-stream'): string
    {
        $mime = NStr::trim($mimeType) !== '' ? NStr::trim($mimeType) : 'application/octet-stream';
        return 'data:' . $mime . ';base64,' . self::toBase64($data);
    }

    /**
     * Vérifie si un chemin existe sur le système de fichiers.
     *
     * @param string $path Chemin du fichier ou dossier.
     * @return bool `true` s'il existe, sinon `false`.
     *
     * @example
     * $exists = NFile::exists(__FILE__); // true
     *
     * @example
     * $exists = NFile::exists(''); // false
     */
    public static function exists(string $path): bool
    {
        $norm = self::normalizePath($path);
        return $norm !== '' && file_exists($norm);
    }

    /**
     * Vérifie si un chemin correspond à un fichier régulier.
     *
     * @param string $path Chemin du fichier.
     * @return bool `true` si c'est un fichier, sinon `false`.
     *
     * @example
     * $isFile = NFile::isFile(__FILE__); // true
     *
     * @example
     * $isFile = NFile::isFile(__DIR__); // false
     */
    public static function isFile(string $path): bool
    {
        $norm = self::normalizePath($path);
        return $norm !== '' && is_file($norm);
    }

    /**
     * Vérifie si un chemin correspond à un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @return bool `true` si c'est un répertoire, sinon `false`.
     *
     * @example
     * $isDir = NFile::isDir(__DIR__); // true
     *
     * @example
     * $isDir = NFile::isDir(__FILE__); // false
     */
    public static function isDir(string $path): bool
    {
        $norm = self::normalizePath($path);
        return $norm !== '' && is_dir($norm);
    }

    /**
     * Crée un répertoire (récursivement par défaut) s'il n'existe pas.
     *
     * @param string $dirPath Chemin du répertoire.
     * @param int $permissions Permissions UNIX (0775 par défaut).
     * @return bool `true` si le répertoire existe ou a été créé, sinon `false`.
     *
     * @example
     * NFile::ensureDir(__DIR__ . '/uploads/2026');
     *
     * @example
     * NFile::ensureDir('/tmp/nlib_exports', 0755);
     */
    public static function ensureDir(string $dirPath, int $permissions = 0775): bool
    {
        $norm = self::normalizePath($dirPath);
        if ($norm === '') {
            return false;
        }
        if (is_dir($norm)) {
            return true;
        }
        return @mkdir($norm, $permissions, true);
    }

    /**
     * Retourne les métadonnées détaillées d'un fichier ou répertoire.
     *
     * @param string $path Chemin du fichier ou dossier.
     * @return array<string, mixed>|null Métadonnées du fichier ou `null` si absent.
     *
     * @example
     * $info = NFile::stat(__FILE__);
     *
     * @example
     * $missing = NFile::stat('absent.txt'); // null
     */
    public static function stat(string $path): ?array
    {
        $norm = self::normalizePath($path);
        if ($norm === '' || !file_exists($norm)) {
            return null;
        }

        $parts = self::splitPath($norm);
        $isFile = is_file($norm);
        $isDir = is_dir($norm);
        $size = $isFile ? ((int) @filesize($norm)) : 0;
        $mtime = @filemtime($norm);
        $ctime = @filectime($norm);

        return [
            'path' => $norm,
            'name' => $parts['name'],
            'baseName' => $parts['baseName'],
            'extension' => $parts['extension'],
            'directory' => $parts['directory'],
            'size' => $size,
            'formattedSize' => NNumber::formatBytes($size),
            'mimeType' => $isDir ? 'inode/directory' : self::getMimeType($norm),
            'createdAt' => $ctime !== false ? $ctime * 1000 : 0,
            'updatedAt' => $mtime !== false ? $mtime * 1000 : 0,
            'isFile' => $isFile,
            'isDirectory' => $isDir,
            'driver' => 'fs',
        ];
    }

    /**
     * Alias de `stat()`.
     *
     * @param string $path Chemin du fichier ou dossier.
     * @return array<string, mixed>|null Métadonnées du fichier ou `null`.
     *
     * @example
     * $info = NFile::info(__FILE__);
     *
     * @example
     * $info = NFile::info('notes/absent.txt'); // null
     */
    public static function info(string $path): ?array
    {
        return self::stat($path);
    }

    /**
     * Écrit des données dans un fichier en créant ses dossiers parents si nécessaire.
     *
     * @param string $path Chemin du fichier cible.
     * @param mixed $data Données à écrire.
     * @param array<string, mixed> $options Options (`createDirs` booléen, `lock` booléen, `overwrite` booléen, `autoRename` booléen).
     * @return array<string, mixed>|null Métadonnées du fichier écrit (`path`, `name`, `size`, `formattedSize`) ou `null`.
     *
     * @example
     * $res = NFile::write(__DIR__ . '/notes.txt', 'Bonjour NLib');
     *
     * @example
     * $res = NFile::write(__DIR__ . '/data.json', ['a' => 1], ['autoRename' => true]);
     */
    public static function write(string $path, mixed $data, array $options = []): ?array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return null;
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        $autoRename = (bool) ($options['autoRename'] ?? false);
        $targetPath = $norm;

        if ($autoRename) {
            if (self::exists($targetPath)) {
                $parts = self::splitPath($norm);
                $ext = $parts['extension'] !== '' ? '.' . $parts['extension'] : '';
                $counter = 1;
                $candidate = self::joinPath($parts['directory'], "{$parts['baseName']}_{$counter}{$ext}");
                while (self::exists($candidate)) {
                    $counter += 1;
                    $candidate = self::joinPath($parts['directory'], "{$parts['baseName']}_{$counter}{$ext}");
                }
                $targetPath = $candidate;
            }
        } elseif (!$overwrite && self::exists($targetPath)) {
            return null;
        }

        $createDirs = ($options['createDirs'] ?? true) !== false;
        $dir = self::getDirName($targetPath);
        if ($createDirs && $dir !== '' && !is_dir($dir)) {
            if (!@mkdir($dir, 0775, true) && !is_dir($dir)) {
                return null;
            }
        }

        $bytes = self::toBytes($data);
        $flags = ($options['lock'] ?? true) !== false ? LOCK_EX : 0;
        $written = @file_put_contents($targetPath, $bytes, $flags);

        if ($written === false) {
            return null;
        }

        return [
            'path' => $targetPath,
            'name' => self::getFileName($targetPath),
            'size' => $written,
            'formattedSize' => NNumber::formatBytes($written),
            'driver' => 'fs',
        ];
    }

    /**
     * Écrit une chaîne de texte dans un fichier.
     *
     * @param string $path Chemin du fichier cible.
     * @param string $text Texte à écrire.
     * @param array<string, mixed> $options Options d'écriture.
     * @return array<string, mixed>|null Métadonnées du fichier écrit ou `null`.
     *
     * @example
     * NFile::writeText(__DIR__ . '/hello.txt', 'Bonjour');
     *
     * @example
     * NFile::writeText(__DIR__ . '/sub/readme.md', '# Titre');
     */
    public static function writeText(string $path, string $text, array $options = []): ?array
    {
        return self::write($path, $text, $options);
    }

    /**
     * Sérialise une valeur en JSON et l'écrit dans un fichier.
     *
     * @param string $path Chemin du fichier JSON.
     * @param mixed $value Valeur à sérialiser.
     * @param array<string, mixed> $options Options (`pretty` booléen par défaut `true`).
     * @return array<string, mixed>|null Métadonnées du fichier écrit ou `null`.
     *
     * @example
     * NFile::writeJson(__DIR__ . '/cfg.json', ['theme' => 'dark']);
     *
     * @example
     * NFile::writeJson(__DIR__ . '/compact.json', ['a' => 1], ['pretty' => false]);
     */
    public static function writeJson(string $path, mixed $value, array $options = []): ?array
    {
        $pretty = ($options['pretty'] ?? true) !== false;
        $json = NJson::stringify($value, ['pretty' => $pretty, 'fallback' => 'null']);
        return self::write($path, $json, $options);
    }

    /**
     * Écrit des octets bruts dans un fichier.
     *
     * @param string $path Chemin du fichier cible.
     * @param string $bytes Données binaires.
     * @param array<string, mixed> $options Options d'écriture.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::writeBytes(__DIR__ . '/bin.dat', "\x00\x01\x02");
     *
     * @example
     * NFile::writeBytes(__DIR__ . '/raw.txt', 'ABC');
     */
    public static function writeBytes(string $path, string $bytes, array $options = []): array
    {
        return self::write($path, $bytes, $options);
    }

    /**
     * Décode une chaîne Base64 ou DataURL et l'écrit dans un fichier.
     *
     * @param string $path Chemin du fichier cible.
     * @param string $base64OrDataUrl Contenu Base64 ou DataURL.
     * @param array<string, mixed> $options Options d'écriture.
     * @return array<string, mixed>|null Métadonnées du fichier écrit ou `null`.
     *
     * @example
     * NFile::writeBase64(__DIR__ . '/out.txt', 'TkxpYg==');
     *
     * @example
     * NFile::writeBase64(__DIR__ . '/hello.txt', 'data:text/plain;base64,SGVsbG8=');
     */
    public static function writeBase64(string $path, string $base64OrDataUrl, array $options = []): ?array
    {
        return self::write($path, self::fromBase64($base64OrDataUrl), $options);
    }

    /**
     * Ajoute des données à la fin d'un fichier existant ou le crée s'il n'existe pas.
     *
     * @param string $path Chemin du fichier cible.
     * @param mixed $data Données à ajouter.
     * @param array<string, mixed> $options Options (`separator` chaîne insérée si le fichier est déjà non vide).
     * @return array<string, mixed>|null Métadonnées du fichier mis à jour ou `null`.
     *
     * @example
     * NFile::append(__DIR__ . '/log.txt', 'ligne1');
     * NFile::append(__DIR__ . '/log.txt', 'ligne2', ['separator' => "\n"]);
     *
     * @example
     * NFile::append(__DIR__ . '/events.log', 'event', ['separator' => PHP_EOL]);
     */
    public static function append(string $path, mixed $data, array $options = []): ?array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return null;
        }

        $dir = self::getDirName($norm);
        if ($dir !== '' && !is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return null;
        }

        $payload = self::toBytes($data);
        $separator = isset($options['separator']) ? (string) $options['separator'] : '';
        if ($separator !== '' && is_file($norm) && ((int) @filesize($norm)) > 0) {
            $payload = $separator . $payload;
        }

        $written = @file_put_contents($norm, $payload, FILE_APPEND | LOCK_EX);
        if ($written === false) {
            return null;
        }

        $totalSize = is_file($norm) ? ((int) @filesize($norm)) : $written;
        return [
            'path' => $norm,
            'name' => self::getFileName($norm),
            'size' => $totalSize,
            'formattedSize' => NNumber::formatBytes($totalSize),
            'driver' => 'fs',
        ];
    }

    /**
     * Lit un fichier et retourne directement son contenu selon le format demandé.
     *
     * @param string $path Chemin du fichier.
     * @param array<string, mixed> $options Options (`format`: `'text'|'json'|'bytes'|'base64'|'dataUrl'`, `fallback`).
     * @return mixed Contenu formaté ou valeur de repli (`null` par défaut).
     *
     * @example
     * $text = NFile::read(__DIR__ . '/notes.txt', ['format' => 'text']);
     *
     * @example
     * $json = NFile::read(__DIR__ . '/cfg.json', ['format' => 'json']);
     */
    public static function read(string $path, array $options = []): mixed
    {
        $fallback = $options['fallback'] ?? null;
        $norm = self::normalizePath($path);
        if ($norm === '' || !is_file($norm)) {
            return $fallback;
        }

        $raw = @file_get_contents($norm);
        if ($raw === false) {
            return $fallback;
        }

        $mimeType = self::getMimeType($norm);
        $format = NStr::toLower((string) ($options['format'] ?? 'text'));

        return match ($format) {
            'json' => NJson::parse($raw, $fallback),
            'base64' => base64_encode($raw),
            'dataurl' => self::toDataUrl($raw, $mimeType),
            default => $raw,
        };
    }

    /**
     * Lit le contenu texte d'un fichier.
     *
     * @param string $path Chemin du fichier.
     * @param string|null $fallback Valeur retournée si la lecture échoue.
     * @return string|null Contenu du fichier ou `$fallback`.
     *
     * @example
     * $text = NFile::readText(__DIR__ . '/notes.txt');
     *
     * @example
     * $text = NFile::readText('absent.txt', '');
     */
    public static function readText(string $path, ?string $fallback = null): ?string
    {
        $res = self::read($path, ['format' => 'text', 'fallback' => $fallback]);
        return is_string($res) ? $res : $fallback;
    }

    /**
     * Lit et décode un fichier JSON.
     *
     * @param string $path Chemin du fichier JSON.
     * @param mixed $fallback Valeur retournée si absent ou invalide.
     * @return mixed Données JSON décodées ou `$fallback`.
     *
     * @example
     * $cfg = NFile::readJson(__DIR__ . '/cfg.json', []);
     *
     * @example
     * $data = NFile::readJson('missing.json', ['default' => true]);
     */
    public static function readJson(string $path, mixed $fallback = null): mixed
    {
        return self::read($path, ['format' => 'json', 'fallback' => $fallback]);
    }

    /**
     * Lit les octets bruts d'un fichier.
     *
     * @param string $path Chemin du fichier.
     * @param string|null $fallback Valeur retournée si la lecture échoue.
     * @return string|null Contenu binaire ou `$fallback`.
     *
     * @example
     * $bytes = NFile::readBytes(__DIR__ . '/bin.dat');
     *
     * @example
     * $bytes = NFile::readBytes('absent.dat', '');
     */
    public static function readBytes(string $path, ?string $fallback = null): ?string
    {
        $res = self::read($path, ['format' => 'bytes', 'fallback' => $fallback]);
        return is_string($res) ? $res : $fallback;
    }

    /**
     * Lit un fichier et retourne son contenu encodé en Base64.
     *
     * @param string $path Chemin du fichier.
     * @param string|null $fallback Valeur retournée si la lecture échoue.
     * @return string|null Chaîne Base64 ou `$fallback`.
     *
     * @example
     * $b64 = NFile::readBase64(__DIR__ . '/logo.png');
     *
     * @example
     * $b64 = NFile::readBase64('absent.png', '');
     */
    public static function readBase64(string $path, ?string $fallback = null): ?string
    {
        $res = self::read($path, ['format' => 'base64', 'fallback' => $fallback]);
        return is_string($res) ? $res : $fallback;
    }

    /**
     * Lit un fichier et retourne son contenu sous forme de DataURL.
     *
     * @param string $path Chemin du fichier.
     * @param array<string, mixed> $options Options (ex. `fallback`).
     * @return string|null DataURL ou valeur de repli.
     *
     * @example
     * $url = NFile::readDataUrl(__DIR__ . '/logo.png');
     *
     * @example
     * $url = NFile::readDataUrl('absent.png', ['fallback' => '']);
     */
    public static function readDataUrl(string $path, array $options = []): ?string
    {
        $fallback = $options['fallback'] ?? null;
        $res = self::read($path, ['format' => 'dataUrl', 'fallback' => $fallback]);
        return is_string($res) ? $res : (is_string($fallback) ? $fallback : null);
    }

    /**
     * Supprime un fichier.
     *
     * @param string $path Chemin du fichier à supprimer.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * $ok = NFile::delete(__DIR__ . '/temp.txt');
     *
     * @example
     * $ok = NFile::delete('absent.txt'); // false
     */
    public static function delete(string $path): bool
    {
        $norm = self::normalizePath($path);
        if ($norm === '' || !file_exists($norm)) {
            return false;
        }
        return @unlink($norm);
    }

    /**
     * Alias de `delete()`.
     *
     * @param string $path Chemin du fichier à supprimer.
     * @return bool `true` si supprimé, sinon `false`.
     *
     * @example
     * NFile::remove(__DIR__ . '/temp.txt');
     *
     * @example
     * $ok = NFile::remove('cache.tmp');
     */
    public static function remove(string $path): bool
    {
        return self::delete($path);
    }

    /**
     * Copie un fichier vers une nouvelle destination.
     *
     * @param string $sourcePath Chemin du fichier source.
     * @param string $destinationPath Chemin de destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed>|null Métadonnées du fichier copié ou `null`.
     *
     * @example
     * $res = NFile::copy(__DIR__ . '/a.txt', __DIR__ . '/b.txt');
     *
     * @example
     * $res = NFile::copy('a.txt', 'backup/a.txt', ['overwrite' => false]);
     */
    public static function copy(string $sourcePath, string $destinationPath, array $options = []): ?array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '' || !is_file($src)) {
            return null;
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (!$overwrite && file_exists($dst)) {
            return null;
        }

        $dstDir = self::getDirName($dst);
        if ($dstDir !== '' && !is_dir($dstDir) && !@mkdir($dstDir, 0775, true) && !is_dir($dstDir)) {
            return null;
        }

        if (!@copy($src, $dst)) {
            return null;
        }

        return [
            'source' => $src,
            'destination' => $dst,
            'path' => $dst,
            'name' => self::getFileName($dst),
            'driver' => 'fs',
        ];
    }

    /**
     * Déplace un fichier vers une nouvelle destination.
     *
     * @param string $sourcePath Chemin du fichier source.
     * @param string $destinationPath Chemin de destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed>|null Métadonnées du fichier déplacé ou `null`.
     *
     * @example
     * $res = NFile::move(__DIR__ . '/draft.txt', __DIR__ . '/archive/draft.txt');
     *
     * @example
     * $res = NFile::move('tmp.log', 'logs/app.log', ['overwrite' => true]);
     */
    public static function move(string $sourcePath, string $destinationPath, array $options = []): ?array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '' || !is_file($src)) {
            return null;
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (!$overwrite && file_exists($dst)) {
            return null;
        }

        $dstDir = self::getDirName($dst);
        if ($dstDir !== '' && !is_dir($dstDir) && !@mkdir($dstDir, 0775, true) && !is_dir($dstDir)) {
            return null;
        }

        if (!@rename($src, $dst)) {
            return null;
        }

        return [
            'source' => $src,
            'destination' => $dst,
            'path' => $dst,
            'name' => self::getFileName($dst),
            'driver' => 'fs',
        ];
    }

    /**
     * Renomme un fichier dans son répertoire courant.
     *
     * @param string $path Chemin du fichier existant.
     * @param string $newFileName Nouveau nom du fichier (sans changement de dossier).
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed>|null Métadonnées du fichier renommé ou `null`.
     *
     * @example
     * $res = NFile::rename(__DIR__ . '/log_copy.txt', 'log_ren.txt');
     *
     * @example
     * $res = NFile::rename('docs/v1.pdf', 'v2.pdf', ['overwrite' => false]);
     */
    public static function rename(string $path, string $newFileName, array $options = []): ?array
    {
        $src = self::normalizePath($path);
        $cleanName = self::getFileName($newFileName);
        if ($src === '' || $cleanName === '') {
            return null;
        }

        $dir = self::getDirName($src);
        $dst = $dir !== '' ? self::joinPath($dir, $cleanName) : $cleanName;
        return self::move($src, $dst, $options);
    }

    /**
     * Calcule l'empreinte de hachage d'un fichier (`sha256` par défaut).
     *
     * @param string $path Chemin du fichier.
     * @param string $algorithm Algorithme de hachage (`sha256`, `md5`, `sha1`, etc.).
     * @return string|null Empreinte hexadécimale ou `null`.
     *
     * @example
     * $hash = NFile::checksum(__FILE__);
     *
     * @example
     * $hash = NFile::checksum(__DIR__ . '/archive.zip', 'md5');
     */
    public static function checksum(string $path, string $algorithm = 'sha256'): ?string
    {
        $norm = self::normalizePath($path);
        if ($norm === '' || !is_file($norm)) {
            return null;
        }

        $algo = NStr::toLower(NStr::trim($algorithm));
        $hash = @hash_file($algo, $norm);
        return $hash !== false ? $hash : null;
    }

    /**
     * Vérifie la présence d'une requête de pré-validation (`isValidation`) et retourne un jeton de téléversement.
     *
     * @param array<string, mixed> $options Options (`post`, `uploadToken`).
     * @return array<string, mixed>|null Réponse `['status' => true, 'data' => ['uploadToken' => string]]` ou `null`.
     *
     * @example
     * $validation = NFile::validateUpload();
     *
     * @example
     * $validation = NFile::validateUpload(['post' => ['isValidation' => true]]);
     */
    public static function validateUpload(array $options = []): ?array
    {
        $post = is_array($options['post'] ?? null) ? $options['post'] : NNetwork::post();
        if (!NJson::has($post, 'isValidation') || !NJson::getBoolean($post, 'isValidation', false)) {
            return null;
        }

        $customToken = NJson::getString($options, 'uploadToken', '');
        $token = NStr::trim($customToken) !== '' ? NStr::trim($customToken) : NStr::random(32);

        return [
            'status' => true,
            'data' => [
                'uploadToken' => $token,
            ],
        ];
    }

    /**
     * Reçoit un fichier téléversé via HTTP (`FormData` / `$_FILES` ou flux `binary` brut)
     * en mode monobloc ou par tranches (*chunks*), compatible avec `NNetwork.uploadFile()`.
     *
     * @param string $destinationDir Répertoire de destination final.
     * @param array<string, mixed> $options Options (`fieldName`, `fileName`, `overwrite`, `uniqueName`, `maxSize`, `allowedExtensions`, `allowedMimeTypes`, `tempDir`, `files`, `post`, `server`, `rawBody`).
     * @return array<string, mixed>|null Informations du fichier téléversé (`completed`, `isChunked`, `uploadId`, `path`, `name`, `size`, `formattedSize`, `mimeType`) ou `null`.
     *
     * @example
     * $res = NFile::receiveUpload(__DIR__ . '/uploads', ['allowedExtensions' => ['png', 'jpg', 'pdf'], 'maxSize' => 5242880]);
     *
     * @example
     * $res = NFile::receiveUpload(__DIR__ . '/uploads', ['fieldName' => 'avatar', 'uniqueName' => true]);
     */
    public static function receiveUpload(string $destinationDir, array $options = []): ?array
    {
        $destDir = self::normalizePath($destinationDir);
        if ($destDir === '' || !self::ensureDir($destDir)) {
            return null;
        }

        $files = is_array($options['files'] ?? null) ? $options['files'] : $_FILES;
        $post = is_array($options['post'] ?? null) ? $options['post'] : $_POST;
        $server = is_array($options['server'] ?? null) ? $options['server'] : $_SERVER;
        $rawBody = is_string($options['rawBody'] ?? null) ? $options['rawBody'] : null;
        $hasFilesOverride = array_key_exists('files', $options);

        $fieldName = is_string($options['fieldName'] ?? null) && NStr::trim($options['fieldName']) !== ''
            ? NStr::trim($options['fieldName'])
            : 'file';
        $overwrite = ($options['overwrite'] ?? true) !== false;
        $uniqueName = ($options['uniqueName'] ?? false) === true;
        $maxSize = isset($options['maxSize']) && is_numeric($options['maxSize']) ? max(0, (int) $options['maxSize']) : 0;

        $allowedExtensions = [];
        if (isset($options['allowedExtensions']) && is_array($options['allowedExtensions'])) {
            foreach ($options['allowedExtensions'] as $ext) {
                $cleanExt = ltrim(NStr::toLower(NStr::trim((string) $ext)), '.');
                if ($cleanExt !== '') {
                    $allowedExtensions[] = $cleanExt;
                }
            }
        }

        $allowedMimeTypes = [];
        if (isset($options['allowedMimeTypes']) && is_array($options['allowedMimeTypes'])) {
            foreach ($options['allowedMimeTypes'] as $mime) {
                $cleanMime = NStr::toLower(NStr::trim((string) $mime));
                if ($cleanMime !== '') {
                    $allowedMimeTypes[] = $cleanMime;
                }
            }
        }

        $isFormData = isset($files[$fieldName]) && is_array($files[$fieldName]);
        $uploadId = '';
        $chunkIndex = 0;
        $totalChunks = 1;
        $rawFileName = '';
        $declaredTotalSize = 0;

        if ($isFormData) {
            $fileEntry = $files[$fieldName];
            $uploadErr = (int) ($fileEntry['error'] ?? UPLOAD_ERR_OK);
            if ($uploadErr !== UPLOAD_ERR_OK) {
                return null;
            }

            $uploadId = NStr::trim((string) ($post['uploadId'] ?? ''));
            $chunkIndex = isset($post['chunkIndex']) && is_numeric($post['chunkIndex']) ? max(0, (int) $post['chunkIndex']) : 0;
            $totalChunks = isset($post['totalChunks']) && is_numeric($post['totalChunks']) ? max(1, (int) $post['totalChunks']) : 1;
            $rawFileName = NStr::trim((string) ($options['fileName'] ?? ($post['fileName'] ?? ($fileEntry['name'] ?? 'uploaded_file.bin'))));
            $declaredTotalSize = isset($post['fileSize']) && is_numeric($post['fileSize'])
                ? max(0, (int) $post['fileSize'])
                : max(0, (int) ($fileEntry['size'] ?? 0));
        } else {
            $uploadId = self::resolveUploadHeader($server, 'X-Upload-Id');
            $chunkIndexStr = self::resolveUploadHeader($server, 'X-Chunk-Index');
            $totalChunksStr = self::resolveUploadHeader($server, 'X-Total-Chunks');
            $headerFileName = rawurldecode(self::resolveUploadHeader($server, 'X-File-Name'));
            $headerFileSize = self::resolveUploadHeader($server, 'X-File-Size');

            $chunkIndex = $chunkIndexStr !== '' && is_numeric($chunkIndexStr) ? max(0, (int) $chunkIndexStr) : 0;
            $totalChunks = $totalChunksStr !== '' && is_numeric($totalChunksStr) ? max(1, (int) $totalChunksStr) : 1;
            $rawFileName = NStr::trim((string) ($options['fileName'] ?? $headerFileName));
            if ($rawFileName === '') {
                $rawFileName = 'uploaded_file.bin';
            }
            $declaredTotalSize = $headerFileSize !== '' && is_numeric($headerFileSize) ? max(0, (int) $headerFileSize) : 0;

            if ($rawBody === null) {
                $rawBody = @file_get_contents('php://input');
                if ($rawBody === false) {
                    $rawBody = '';
                }
            }

            if ($rawBody === '' && $uploadId === '') {
                return null;
            }
        }

        if ($uploadId === '') {
            $uploadId = 'upl_' . bin2hex(random_bytes(6));
        }

        $safeName = self::sanitizeUploadFileName($rawFileName);
        if ($safeName === '') {
            return null;
        }

        if ($allowedExtensions !== []) {
            $ext = self::getExtension($safeName);
            if ($ext === '' || !in_array($ext, $allowedExtensions, true)) {
                return null;
            }
        }

        if ($maxSize > 0 && $declaredTotalSize > $maxSize) {
            return null;
        }

        $finalName = $uniqueName
            ? self::getBaseName($safeName) . '_' . bin2hex(random_bytes(4)) . self::getExtension($safeName, true)
            : $safeName;
        $targetPath = self::joinPath($destDir, $finalName);

        if (!$overwrite && !$uniqueName && file_exists($targetPath) && ($totalChunks <= 1 || $chunkIndex === 0)) {
            return null;
        }

        if ($totalChunks > 1) {
            $baseTemp = is_string($options['tempDir'] ?? null) && NStr::trim($options['tempDir']) !== ''
                ? self::normalizePath($options['tempDir'])
                : self::joinPath($destDir, '.chunks');
            $safeUploadId = preg_replace('/[^a-zA-Z0-9_-]/', '_', $uploadId) ?: 'upl';
            $chunkDir = self::joinPath($baseTemp, $safeUploadId);

            if (!self::ensureDir($chunkDir)) {
                return null;
            }

            $chunkPath = self::joinPath($chunkDir, "chunk_{$chunkIndex}.part");
            if ($isFormData) {
                $tmpName = (string) ($files[$fieldName]['tmp_name'] ?? '');
                if ($tmpName === '' || !is_file($tmpName)) {
                    return null;
                }
                $moved = is_uploaded_file($tmpName)
                    ? @move_uploaded_file($tmpName, $chunkPath)
                    : ($hasFilesOverride ? @copy($tmpName, $chunkPath) : false);
                if (!$moved) {
                    return null;
                }
            } else {
                if (@file_put_contents($chunkPath, (string) $rawBody, LOCK_EX) === false) {
                    return null;
                }
            }

            $receivedCount = 0;
            for ($i = 0; $i < $totalChunks; $i++) {
                if (is_file(self::joinPath($chunkDir, "chunk_{$i}.part"))) {
                    $receivedCount += 1;
                }
            }

            if ($receivedCount < $totalChunks) {
                return [
                    'completed' => false,
                    'isChunked' => true,
                    'uploadId' => $uploadId,
                    'chunkIndex' => $chunkIndex,
                    'totalChunks' => $totalChunks,
                    'receivedChunks' => $receivedCount,
                ];
            }

            $assembled = self::assembleUploadChunks($chunkDir, $totalChunks, $targetPath);
            self::cleanupChunkDir($chunkDir);
            if (!$assembled) {
                return null;
            }
        } else {
            if ($isFormData) {
                $tmpName = (string) ($files[$fieldName]['tmp_name'] ?? '');
                if ($tmpName === '' || !is_file($tmpName)) {
                    return null;
                }
                $moved = is_uploaded_file($tmpName)
                    ? @move_uploaded_file($tmpName, $targetPath)
                    : ($hasFilesOverride ? @copy($tmpName, $targetPath) : false);
                if (!$moved) {
                    return null;
                }
            } else {
                if (@file_put_contents($targetPath, (string) $rawBody, LOCK_EX) === false) {
                    return null;
                }
            }
        }

        $actualSize = (int) @filesize($targetPath);
        if ($maxSize > 0 && $actualSize > $maxSize) {
            @unlink($targetPath);
            return null;
        }

        $mimeType = self::getMimeType($targetPath);
        if ($allowedMimeTypes !== [] && !in_array(NStr::toLower($mimeType), $allowedMimeTypes, true)) {
            @unlink($targetPath);
            return null;
        }

        return [
            'completed' => true,
            'isChunked' => $totalChunks > 1,
            'uploadId' => $uploadId,
            'chunkIndex' => $chunkIndex,
            'totalChunks' => $totalChunks,
            'path' => $targetPath,
            'name' => $finalName,
            'size' => $actualSize,
            'formattedSize' => NNumber::formatBytes($actualSize),
            'mimeType' => $mimeType,
            'driver' => 'fs',
        ];
    }

    /**
     * Alias de `receiveUpload()`.
     *
     * @param string $destinationDir Répertoire de destination final.
     * @param array<string, mixed> $options Options de téléversement.
     * @return array<string, mixed>|null Informations du fichier téléversé ou `null`.
     *
     * @example
     * $res = NFile::upload(__DIR__ . '/uploads');
     *
     * @example
     * $res = NFile::upload(__DIR__ . '/avatars', ['fieldName' => 'avatar']);
     */
    public static function upload(string $destinationDir, array $options = []): ?array
    {
        return self::receiveUpload($destinationDir, $options);
    }

    /**
     * Lit un en-tête HTTP depuis un tableau `$_SERVER`.
     *
     * @param array<string, mixed> $server Tableau serveur.
     * @param string $headerName Nom de l'en-tête (`X-Upload-Id`, etc.).
     * @return string Valeur de l'en-tête ou `''`.
     *
     * @example
     * // 'X-Upload-Id' -> cherche 'X-Upload-Id' puis 'HTTP_X_UPLOAD_ID' dans $server.
     *
     * @example
     * // Retourne '' si l'en-tête est absent.
     */
    private static function resolveUploadHeader(array $server, string $headerName): string
    {
        if (isset($server[$headerName]) && is_string($server[$headerName])) {
            return NStr::trim($server[$headerName]);
        }
        $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $headerName));
        if (isset($server[$serverKey]) && is_string($server[$serverKey])) {
            return NStr::trim($server[$serverKey]);
        }
        return '';
    }

    /**
     * Nettoie un nom de fichier téléversé pour prévenir les traversées de répertoire.
     *
     * @param string $rawName Nom de fichier brut.
     * @return string Nom de fichier sécurisé.
     *
     * @example
     * // '../../etc/passwd' -> 'passwd'
     *
     * @example
     * // 'mon rapport (1).pdf' -> 'mon_rapport__1_.pdf'
     */
    private static function sanitizeUploadFileName(string $rawName): string
    {
        $base = basename(str_replace('\\', '/', NStr::trim($rawName)));
        $clean = (string) preg_replace('/[^a-zA-Z0-9._-]/', '_', $base);
        $clean = ltrim($clean, '.');
        return $clean;
    }

    /**
     * Assemble les tranches numérotées dans le fichier de destination final.
     *
     * @param string $chunkDir Répertoire contenant les fichiers `chunk_<i>.part`.
     * @param int $totalChunks Nombre total de tranches.
     * @param string $targetPath Chemin final du fichier assemblé.
     * @return bool `true` si l'assemblage a réussi.
     *
     * @example
     * // Concatène chunk_0.part, chunk_1.part, ... dans $targetPath.
     *
     * @example
     * // Retourne false si un chunk manque ou si l'écriture échoue.
     */
    private static function assembleUploadChunks(string $chunkDir, int $totalChunks, string $targetPath): bool
    {
        $out = @fopen($targetPath, 'wb');
        if ($out === false) {
            return false;
        }

        for ($i = 0; $i < $totalChunks; $i++) {
            $partPath = self::joinPath($chunkDir, "chunk_{$i}.part");
            $in = @fopen($partPath, 'rb');
            if ($in === false) {
                fclose($out);
                @unlink($targetPath);
                return false;
            }
            stream_copy_to_stream($in, $out);
            fclose($in);
        }

        fclose($out);
        return true;
    }

    /**
     * Supprime le répertoire temporaire d'une session d'upload par chunks.
     *
     * @param string $chunkDir Répertoire temporaire à nettoyer.
     * @return void
     *
     * @example
     * // Supprime tous les fichiers .part puis le dossier temporaire.
     *
     * @example
     * // Appelé après assemblage complet des tranches.
     */
    private static function cleanupChunkDir(string $chunkDir): void
    {
        if (!is_dir($chunkDir)) {
            return;
        }
        $items = @scandir($chunkDir) ?: [];
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            @unlink(self::joinPath($chunkDir, $item));
        }
        @rmdir($chunkDir);
    }
}
