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
     * @return array<string, mixed> Résultat normalisé (`ok`, `path`, `size`, `formattedSize`, `mimeType`, `createdAt`, `updatedAt`, etc.).
     *
     * @example
     * $info = NFile::stat(__FILE__);
     *
     * @example
     * $missing = NFile::stat('absent.txt'); // ['ok' => false, 'code' => 'ERR_FILE_NOT_FOUND', ...]
     */
    public static function stat(string $path): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }

        if (!file_exists($norm)) {
            return self::fail("Fichier introuvable : \"{$norm}\".", 'ERR_FILE_NOT_FOUND');
        }

        $parts = self::splitPath($norm);
        $isFile = is_file($norm);
        $isDir = is_dir($norm);
        $size = $isFile ? ((int) @filesize($norm)) : 0;
        $mtime = @filemtime($norm);
        $ctime = @filectime($norm);

        return self::ok([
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
        ]);
    }

    /**
     * Alias de `stat()`.
     *
     * @param string $path Chemin du fichier ou dossier.
     * @return array<string, mixed> Résultat normalisé des métadonnées.
     *
     * @example
     * $info = NFile::info(__FILE__);
     *
     * @example
     * $info = NFile::info('notes/absent.txt');
     */
    public static function info(string $path): array
    {
        return self::stat($path);
    }

    /**
     * Écrit des données dans un fichier en créant ses dossiers parents si nécessaire.
     *
     * @param string $path Chemin du fichier cible.
     * @param mixed $data Données à écrire.
     * @param array<string, mixed> $options Options (`createDirs` booléen, `lock` booléen).
     * @return array<string, mixed> Résultat normalisé (`ok`, `path`, `size`, `formattedSize`).
     *
     * @example
     * $res = NFile::write(__DIR__ . '/notes.txt', 'Bonjour NLib');
     *
     * @example
     * $res = NFile::write(__DIR__ . '/data.json', ['a' => 1]);
     */
    public static function write(string $path, mixed $data, array $options = []): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }

        $createDirs = ($options['createDirs'] ?? true) !== false;
        $dir = self::getDirName($norm);
        if ($createDirs && $dir !== '' && !is_dir($dir)) {
            if (!@mkdir($dir, 0775, true) && !is_dir($dir)) {
                return self::fail("Impossible de créer le dossier : \"{$dir}\".", 'ERR_FILE_MKDIR_FAILED');
            }
        }

        $bytes = self::toBytes($data);
        $flags = ($options['lock'] ?? true) !== false ? LOCK_EX : 0;
        $written = @file_put_contents($norm, $bytes, $flags);

        if ($written === false) {
            return self::fail("Impossible d'écrire dans le fichier : \"{$norm}\".", 'ERR_FILE_WRITE_FAILED');
        }

        return self::ok([
            'path' => $norm,
            'size' => $written,
            'formattedSize' => NNumber::formatBytes($written),
            'driver' => 'fs',
        ]);
    }

    /**
     * Écrit une chaîne de texte dans un fichier.
     *
     * @param string $path Chemin du fichier cible.
     * @param string $text Texte à écrire.
     * @param array<string, mixed> $options Options d'écriture.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::writeText(__DIR__ . '/hello.txt', 'Bonjour');
     *
     * @example
     * NFile::writeText(__DIR__ . '/sub/readme.md', '# Titre');
     */
    public static function writeText(string $path, string $text, array $options = []): array
    {
        return self::write($path, $text, $options);
    }

    /**
     * Sérialise une valeur en JSON et l'écrit dans un fichier.
     *
     * @param string $path Chemin du fichier JSON.
     * @param mixed $value Valeur à sérialiser.
     * @param array<string, mixed> $options Options (`pretty` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::writeJson(__DIR__ . '/cfg.json', ['theme' => 'dark']);
     *
     * @example
     * NFile::writeJson(__DIR__ . '/compact.json', ['a' => 1], ['pretty' => false]);
     */
    public static function writeJson(string $path, mixed $value, array $options = []): array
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
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::writeBase64(__DIR__ . '/out.txt', 'TkxpYg==');
     *
     * @example
     * NFile::writeBase64(__DIR__ . '/hello.txt', 'data:text/plain;base64,SGVsbG8=');
     */
    public static function writeBase64(string $path, string $base64OrDataUrl, array $options = []): array
    {
        return self::write($path, self::fromBase64($base64OrDataUrl), $options);
    }

    /**
     * Ajoute des données à la fin d'un fichier existant ou le crée s'il n'existe pas.
     *
     * @param string $path Chemin du fichier cible.
     * @param mixed $data Données à ajouter.
     * @param array<string, mixed> $options Options (`separator` chaîne insérée si le fichier est déjà non vide).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::append(__DIR__ . '/log.txt', 'ligne1');
     * NFile::append(__DIR__ . '/log.txt', 'ligne2', ['separator' => "\n"]);
     *
     * @example
     * NFile::append(__DIR__ . '/events.log', 'event', ['separator' => PHP_EOL]);
     */
    public static function append(string $path, mixed $data, array $options = []): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }

        $dir = self::getDirName($norm);
        if ($dir !== '' && !is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return self::fail("Impossible de créer le dossier : \"{$dir}\".", 'ERR_FILE_MKDIR_FAILED');
        }

        $payload = self::toBytes($data);
        $separator = isset($options['separator']) ? (string) $options['separator'] : '';
        if ($separator !== '' && is_file($norm) && ((int) @filesize($norm)) > 0) {
            $payload = $separator . $payload;
        }

        $written = @file_put_contents($norm, $payload, FILE_APPEND | LOCK_EX);
        if ($written === false) {
            return self::fail("Impossible d'ajouter dans le fichier : \"{$norm}\".", 'ERR_FILE_APPEND_FAILED');
        }

        $totalSize = is_file($norm) ? ((int) @filesize($norm)) : $written;
        return self::ok([
            'path' => $norm,
            'size' => $totalSize,
            'formattedSize' => NNumber::formatBytes($totalSize),
            'driver' => 'fs',
        ]);
    }

    /**
     * Lit un fichier et retourne un résultat structuré selon le format demandé.
     *
     * @param string $path Chemin du fichier.
     * @param array<string, mixed> $options Options (`format`: `'text'|'json'|'bytes'|'base64'|'dataUrl'`).
     * @return array<string, mixed> Résultat normalisé (`ok`, `data`, `size`, `mimeType`).
     *
     * @example
     * $res = NFile::read(__DIR__ . '/notes.txt', ['format' => 'text']);
     *
     * @example
     * $res = NFile::read(__DIR__ . '/cfg.json', ['format' => 'json']);
     */
    public static function read(string $path, array $options = []): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }
        if (!is_file($norm)) {
            return self::fail("Fichier introuvable : \"{$norm}\".", 'ERR_FILE_NOT_FOUND');
        }

        $raw = @file_get_contents($norm);
        if ($raw === false) {
            return self::fail("Impossible de lire le fichier : \"{$norm}\".", 'ERR_FILE_READ_FAILED');
        }

        $mimeType = self::getMimeType($norm);
        $format = NStr::toLower((string) ($options['format'] ?? 'text'));

        $formatted = match ($format) {
            'json' => NJson::parse($raw, null),
            'base64' => base64_encode($raw),
            'dataurl' => self::toDataUrl($raw, $mimeType),
            default => $raw,
        };

        return self::ok([
            'path' => $norm,
            'data' => $formatted,
            'size' => strlen($raw),
            'formattedSize' => NNumber::formatBytes(strlen($raw)),
            'mimeType' => $mimeType,
            'driver' => 'fs',
        ]);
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
        $res = self::read($path, ['format' => 'text']);
        return $res['ok'] ? (string) $res['data'] : $fallback;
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
        $res = self::read($path, ['format' => 'text']);
        if (!$res['ok']) {
            return $fallback;
        }
        return NJson::parse((string) $res['data'], $fallback);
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
        $res = self::read($path, ['format' => 'bytes']);
        return $res['ok'] ? (string) $res['data'] : $fallback;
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
        $res = self::read($path, ['format' => 'base64']);
        return $res['ok'] ? (string) $res['data'] : $fallback;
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
        $res = self::read($path, ['format' => 'dataUrl']);
        return $res['ok'] ? (string) $res['data'] : (is_string($fallback) ? $fallback : null);
    }

    /**
     * Supprime un fichier.
     *
     * @param string $path Chemin du fichier à supprimer.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NFile::delete(__DIR__ . '/temp.txt');
     *
     * @example
     * $res = NFile::delete('absent.txt');
     */
    public static function delete(string $path): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }
        if (!file_exists($norm)) {
            return self::fail("Fichier introuvable : \"{$norm}\".", 'ERR_FILE_NOT_FOUND');
        }
        if (!@unlink($norm)) {
            return self::fail("Impossible de supprimer le fichier : \"{$norm}\".", 'ERR_FILE_DELETE_FAILED');
        }

        return self::ok(['path' => $norm, 'driver' => 'fs']);
    }

    /**
     * Alias de `delete()`.
     *
     * @param string $path Chemin du fichier à supprimer.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NFile::remove(__DIR__ . '/temp.txt');
     *
     * @example
     * $res = NFile::remove('cache.tmp');
     */
    public static function remove(string $path): array
    {
        return self::delete($path);
    }

    /**
     * Copie un fichier vers une nouvelle destination.
     *
     * @param string $sourcePath Chemin du fichier source.
     * @param string $destinationPath Chemin de destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NFile::copy(__DIR__ . '/a.txt', __DIR__ . '/b.txt');
     *
     * @example
     * $res = NFile::copy('a.txt', 'backup/a.txt', ['overwrite' => false]);
     */
    public static function copy(string $sourcePath, string $destinationPath, array $options = []): array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '') {
            return self::fail('Chemin source ou destination invalide.', 'ERR_FILE_INVALID_PATH');
        }
        if (!is_file($src)) {
            return self::fail("Fichier source introuvable : \"{$src}\".", 'ERR_FILE_NOT_FOUND');
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (!$overwrite && file_exists($dst)) {
            return self::fail("Le fichier destination existe déjà : \"{$dst}\".", 'ERR_FILE_EXISTS');
        }

        $dstDir = self::getDirName($dst);
        if ($dstDir !== '' && !is_dir($dstDir) && !@mkdir($dstDir, 0775, true) && !is_dir($dstDir)) {
            return self::fail("Impossible de créer le dossier destination : \"{$dstDir}\".", 'ERR_FILE_MKDIR_FAILED');
        }

        if (!@copy($src, $dst)) {
            return self::fail("Échec de copie vers \"{$dst}\".", 'ERR_FILE_COPY_FAILED');
        }

        return self::ok([
            'source' => $src,
            'destination' => $dst,
            'driver' => 'fs',
        ]);
    }

    /**
     * Déplace un fichier vers une nouvelle destination.
     *
     * @param string $sourcePath Chemin du fichier source.
     * @param string $destinationPath Chemin de destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NFile::move(__DIR__ . '/draft.txt', __DIR__ . '/archive/draft.txt');
     *
     * @example
     * $res = NFile::move('tmp.log', 'logs/app.log', ['overwrite' => true]);
     */
    public static function move(string $sourcePath, string $destinationPath, array $options = []): array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '') {
            return self::fail('Chemin source ou destination invalide.', 'ERR_FILE_INVALID_PATH');
        }
        if (!is_file($src)) {
            return self::fail("Fichier source introuvable : \"{$src}\".", 'ERR_FILE_NOT_FOUND');
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (!$overwrite && file_exists($dst)) {
            return self::fail("Le fichier destination existe déjà : \"{$dst}\".", 'ERR_FILE_EXISTS');
        }

        $dstDir = self::getDirName($dst);
        if ($dstDir !== '' && !is_dir($dstDir) && !@mkdir($dstDir, 0775, true) && !is_dir($dstDir)) {
            return self::fail("Impossible de créer le dossier destination : \"{$dstDir}\".", 'ERR_FILE_MKDIR_FAILED');
        }

        if (!@rename($src, $dst)) {
            return self::fail("Échec de déplacement vers \"{$dst}\".", 'ERR_FILE_MOVE_FAILED');
        }

        return self::ok([
            'source' => $src,
            'destination' => $dst,
            'driver' => 'fs',
        ]);
    }

    /**
     * Renomme un fichier dans son répertoire courant.
     *
     * @param string $path Chemin du fichier existant.
     * @param string $newFileName Nouveau nom du fichier (sans changement de dossier).
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NFile::rename(__DIR__ . '/log_copy.txt', 'log_ren.txt');
     *
     * @example
     * $res = NFile::rename('docs/v1.pdf', 'v2.pdf', ['overwrite' => false]);
     */
    public static function rename(string $path, string $newFileName, array $options = []): array
    {
        $src = self::normalizePath($path);
        $cleanName = self::getFileName($newFileName);
        if ($src === '' || $cleanName === '') {
            return self::fail('Chemin ou nouveau nom invalide.', 'ERR_FILE_INVALID_PATH');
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
     * @return array<string, mixed> Résultat normalisé (`ok`, `algorithm`, `hash`).
     *
     * @example
     * $res = NFile::checksum(__FILE__);
     *
     * @example
     * $res = NFile::checksum(__DIR__ . '/archive.zip', 'md5');
     */
    public static function checksum(string $path, string $algorithm = 'sha256'): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de fichier invalide ou vide.', 'ERR_FILE_INVALID_PATH');
        }
        if (!is_file($norm)) {
            return self::fail("Fichier introuvable : \"{$norm}\".", 'ERR_FILE_NOT_FOUND');
        }

        $algo = NStr::toLower(NStr::trim($algorithm));
        $hash = @hash_file($algo, $norm);
        if ($hash === false) {
            return self::fail("Algorithme de hachage invalide ou lecture impossible : \"{$algo}\".", 'ERR_FILE_CHECKSUM_FAILED');
        }

        return self::ok([
            'path' => $norm,
            'algorithm' => $algo,
            'hash' => $hash,
        ]);
    }

    /**
     * Reçoit un fichier téléversé via HTTP (`FormData` / `$_FILES` ou flux `binary` brut)
     * en mode monobloc ou par tranches (*chunks*), compatible avec `NNetwork.uploadFile()`.
     *
     * @param string $destinationDir Répertoire de destination final.
     * @param array<string, mixed> $options Options (`fieldName`, `fileName`, `overwrite`, `uniqueName`, `maxSize`, `allowedExtensions`, `allowedMimeTypes`, `tempDir`, `files`, `post`, `server`, `rawBody`).
     * @return array<string, mixed> Résultat normalisé (`ok`, `completed`, `isChunked`, `uploadId`, `path`, `name`, `size`, `formattedSize`, `mimeType`).
     *
     * @example
     * $res = NFile::receiveUpload(__DIR__ . '/uploads', ['allowedExtensions' => ['png', 'jpg', 'pdf'], 'maxSize' => 5242880]);
     *
     * @example
     * $res = NFile::receiveUpload(__DIR__ . '/uploads', ['fieldName' => 'avatar', 'uniqueName' => true]);
     */
    public static function receiveUpload(string $destinationDir, array $options = []): array
    {
        $destDir = self::normalizePath($destinationDir);
        if ($destDir === '') {
            return self::fail('Répertoire de destination invalide ou vide.', 'ERR_UPLOAD_INVALID_DIR');
        }
        if (!self::ensureDir($destDir)) {
            return self::fail("Impossible de créer le répertoire : \"{$destDir}\".", 'ERR_FILE_MKDIR_FAILED');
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
                return self::fail("Erreur lors du téléversement PHP (code {$uploadErr}).", 'ERR_UPLOAD_FAILED');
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
                return self::fail('Aucun fichier ou flux téléversé détecté.', 'ERR_UPLOAD_EMPTY');
            }
        }

        if ($uploadId === '') {
            $uploadId = 'upl_' . bin2hex(random_bytes(6));
        }

        $safeName = self::sanitizeUploadFileName($rawFileName);
        if ($safeName === '') {
            return self::fail('Nom de fichier téléversé invalide.', 'ERR_UPLOAD_INVALID_NAME');
        }

        if ($allowedExtensions !== []) {
            $ext = self::getExtension($safeName);
            if ($ext === '' || !in_array($ext, $allowedExtensions, true)) {
                return self::fail("Extension non autorisée : \"{$ext}\".", 'ERR_UPLOAD_EXTENSION');
            }
        }

        if ($maxSize > 0 && $declaredTotalSize > $maxSize) {
            return self::fail("Taille maximale dépassée ({$declaredTotalSize} > {$maxSize}).", 'ERR_UPLOAD_TOO_LARGE');
        }

        $finalName = $uniqueName
            ? self::getBaseName($safeName) . '_' . bin2hex(random_bytes(4)) . self::getExtension($safeName, true)
            : $safeName;
        $targetPath = self::joinPath($destDir, $finalName);

        if (!$overwrite && !$uniqueName && file_exists($targetPath) && ($totalChunks <= 1 || $chunkIndex === 0)) {
            return self::fail("Le fichier existe déjà : \"{$targetPath}\".", 'ERR_FILE_EXISTS');
        }

        if ($totalChunks > 1) {
            $baseTemp = is_string($options['tempDir'] ?? null) && NStr::trim($options['tempDir']) !== ''
                ? self::normalizePath($options['tempDir'])
                : self::joinPath($destDir, '.chunks');
            $safeUploadId = preg_replace('/[^a-zA-Z0-9_-]/', '_', $uploadId) ?: 'upl';
            $chunkDir = self::joinPath($baseTemp, $safeUploadId);

            if (!self::ensureDir($chunkDir)) {
                return self::fail('Impossible de créer le dossier temporaire des chunks.', 'ERR_FILE_MKDIR_FAILED');
            }

            $chunkPath = self::joinPath($chunkDir, "chunk_{$chunkIndex}.part");
            if ($isFormData) {
                $tmpName = (string) ($files[$fieldName]['tmp_name'] ?? '');
                if ($tmpName === '' || !is_file($tmpName)) {
                    return self::fail('Fichier temporaire de chunk introuvable.', 'ERR_UPLOAD_FAILED');
                }
                $moved = is_uploaded_file($tmpName)
                    ? @move_uploaded_file($tmpName, $chunkPath)
                    : ($hasFilesOverride ? @copy($tmpName, $chunkPath) : false);
                if (!$moved) {
                    return self::fail('Impossible de stocker le chunk téléversé.', 'ERR_UPLOAD_FAILED');
                }
            } else {
                if (@file_put_contents($chunkPath, (string) $rawBody, LOCK_EX) === false) {
                    return self::fail('Impossible de stocker le chunk binaire.', 'ERR_UPLOAD_FAILED');
                }
            }

            $receivedCount = 0;
            for ($i = 0; $i < $totalChunks; $i++) {
                if (is_file(self::joinPath($chunkDir, "chunk_{$i}.part"))) {
                    $receivedCount += 1;
                }
            }

            if ($receivedCount < $totalChunks) {
                return self::ok([
                    'completed' => false,
                    'isChunked' => true,
                    'uploadId' => $uploadId,
                    'chunkIndex' => $chunkIndex,
                    'totalChunks' => $totalChunks,
                    'receivedChunks' => $receivedCount,
                ]);
            }

            $assembled = self::assembleUploadChunks($chunkDir, $totalChunks, $targetPath);
            self::cleanupChunkDir($chunkDir);
            if (!$assembled) {
                return self::fail('Échec de réassemblage des chunks.', 'ERR_UPLOAD_ASSEMBLE_FAILED');
            }
        } else {
            if ($isFormData) {
                $tmpName = (string) ($files[$fieldName]['tmp_name'] ?? '');
                if ($tmpName === '' || !is_file($tmpName)) {
                    return self::fail('Fichier temporaire introuvable.', 'ERR_UPLOAD_FAILED');
                }
                $moved = is_uploaded_file($tmpName)
                    ? @move_uploaded_file($tmpName, $targetPath)
                    : ($hasFilesOverride ? @copy($tmpName, $targetPath) : false);
                if (!$moved) {
                    return self::fail('Impossible de déplacer le fichier téléversé.', 'ERR_UPLOAD_FAILED');
                }
            } else {
                if (@file_put_contents($targetPath, (string) $rawBody, LOCK_EX) === false) {
                    return self::fail('Impossible d\'écrire le flux binaire.', 'ERR_UPLOAD_FAILED');
                }
            }
        }

        $actualSize = (int) @filesize($targetPath);
        if ($maxSize > 0 && $actualSize > $maxSize) {
            @unlink($targetPath);
            return self::fail("Taille maximale dépassée ({$actualSize} > {$maxSize}).", 'ERR_UPLOAD_TOO_LARGE');
        }

        $mimeType = self::getMimeType($targetPath);
        if ($allowedMimeTypes !== [] && !in_array(NStr::toLower($mimeType), $allowedMimeTypes, true)) {
            @unlink($targetPath);
            return self::fail("Type MIME non autorisé : \"{$mimeType}\".", 'ERR_UPLOAD_MIME');
        }

        return self::ok([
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
        ]);
    }

    /**
     * Alias de `receiveUpload()`.
     *
     * @param string $destinationDir Répertoire de destination final.
     * @param array<string, mixed> $options Options de téléversement.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NFile::upload(__DIR__ . '/uploads');
     *
     * @example
     * $res = NFile::upload(__DIR__ . '/avatars', ['fieldName' => 'avatar']);
     */
    public static function upload(string $destinationDir, array $options = []): array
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

    /**
     * Construit un objet de réponse normalisé en succès.
     *
     * @param array<string, mixed> $payload Données complémentaires.
     * @return array<string, mixed> Réponse avec `'ok' => true`.
     *
     * @example
     * // Retourne ['ok' => true, 'path' => 'a.txt'].
     *
     * @example
     * // Usage interne pour harmoniser les retours de NFile.
     */
    private static function ok(array $payload = []): array
    {
        return array_merge(['ok' => true], $payload);
    }

    /**
     * Construit un objet de réponse normalisé en échec.
     *
     * @param string $error Message d'erreur.
     * @param string $code Code d'erreur normalisé.
     * @return array<string, mixed> Réponse avec `'ok' => false`.
     *
     * @example
     * // Retourne ['ok' => false, 'code' => 'ERR_FILE_NOT_FOUND', 'error' => '...'].
     *
     * @example
     * // Usage interne pour harmoniser les erreurs de NFile.
     */
    private static function fail(string $error, string $code = 'ERR_FILE_OPERATION'): array
    {
        return [
            'ok' => false,
            'code' => $code,
            'error' => $error,
        ];
    }
}
