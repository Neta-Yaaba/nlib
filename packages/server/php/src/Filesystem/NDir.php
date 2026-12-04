<?php

namespace NLib\Filesystem;

use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique de répertoires sur le système de fichiers.
 *
 * Fournit la normalisation de chemins de dossiers, la création, l'inspection (`stat`),
 * le listage plat ou récursif (`list`, `tree`, `find`), le calcul de taille totale,
 * le vidage (`clear`), la copie, le déplacement, le renommage et la suppression.
 *
 * @example
 * NDir::create(__DIR__ . '/projets/2026');
 * $files = NDir::listFiles(__DIR__ . '/projets', ['recursive' => true]);
 *
 * @example
 * $found = NDir::find(__DIR__ . '/projets', ['query' => 'rapport', 'extension' => 'pdf']);
 * $bytes = NDir::size(__DIR__ . '/projets');
 */
class NDir
{
    /**
     * Retourne le nom du moteur de système de fichiers actif.
     *
     * @return string Toujours `'fs'`.
     *
     * @example
     * $driver = NDir::driver(); // 'fs'
     *
     * @example
     * if (NDir::driver() === 'fs') { NDir::exists(__DIR__); }
     */
    public static function driver(): string
    {
        return 'fs';
    }

    /**
     * Normalise un chemin de répertoire en supprimant les séparateurs superflus.
     *
     * @param string $path Chemin brut du répertoire.
     * @return string Chemin normalisé.
     *
     * @example
     * $norm = NDir::normalizePath('a//b/c/'); // 'a/b/c'
     *
     * @example
     * $norm = NDir::normalizePath('C:\\projets\\2026\\'); // 'C:/projets/2026'
     */
    public static function normalizePath(string $path = ''): string
    {
        $norm = NFile::normalizePath($path);
        if ($norm === '' || $norm === '/' || preg_match('/^[A-Za-z]:\/$/', $norm)) {
            return $norm;
        }
        return rtrim($norm, '/');
    }

    /**
     * Assemble plusieurs segments en un chemin de répertoire normalisé.
     *
     * @param string ...$segments Segments du chemin.
     * @return string Chemin assemblé.
     *
     * @example
     * $path = NDir::joinPath('projets', '2026', 'rapports'); // 'projets/2026/rapports'
     *
     * @example
     * $path = NDir::joinPath('/var/www/', 'storage', 'logs'); // '/var/www/storage/logs'
     */
    public static function joinPath(string ...$segments): string
    {
        return self::normalizePath(NFile::joinPath(...$segments));
    }

    /**
     * Retourne le nom du dernier répertoire d'un chemin.
     *
     * @param string $path Chemin du répertoire.
     * @return string Nom du répertoire.
     *
     * @example
     * $name = NDir::getName('projets/2026/rapports'); // 'rapports'
     *
     * @example
     * $name = NDir::getName('logs'); // 'logs'
     */
    public static function getName(string $path): string
    {
        return NFile::getFileName(self::normalizePath($path));
    }

    /**
     * Retourne le chemin du répertoire parent.
     *
     * @param string $path Chemin du répertoire.
     * @return string Chemin du parent.
     *
     * @example
     * $parent = NDir::getParent('projets/2026/rapports'); // 'projets/2026'
     *
     * @example
     * $parent = NDir::getParent('logs'); // ''
     */
    public static function getParent(string $path): string
    {
        return NFile::getDirName(self::normalizePath($path));
    }

    /**
     * Vérifie si un répertoire existe.
     *
     * @param string $path Chemin du répertoire.
     * @return bool `true` si le répertoire existe, sinon `false`.
     *
     * @example
     * $exists = NDir::exists(__DIR__); // true
     *
     * @example
     * $exists = NDir::exists('dossier_inexistant'); // false
     */
    public static function exists(string $path = ''): bool
    {
        $norm = self::normalizePath($path);
        return $norm !== '' && is_dir($norm);
    }

    /**
     * Crée un répertoire (récursivement) s'il n'existe pas encore.
     *
     * @param string $path Chemin du répertoire à créer.
     * @param int $permissions Permissions UNIX (0775 par défaut).
     * @return array<string, mixed> Résultat normalisé (`ok`, `path`, `driver`).
     *
     * @example
     * $res = NDir::create(__DIR__ . '/uploads/2026');
     *
     * @example
     * $res = NDir::create('/tmp/nlib_cache', 0755);
     */
    public static function create(string $path, int $permissions = 0775): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de répertoire invalide ou vide.', 'ERR_DIR_INVALID_PATH');
        }

        if (is_dir($norm)) {
            return self::ok(['path' => $norm, 'driver' => 'fs']);
        }

        if (!@mkdir($norm, $permissions, true) && !is_dir($norm)) {
            return self::fail("Impossible de créer le répertoire : \"{$norm}\".", 'ERR_DIR_CREATE_FAILED');
        }

        return self::ok(['path' => $norm, 'driver' => 'fs']);
    }

    /**
     * Alias de `create()`.
     *
     * @param string $path Chemin du répertoire à créer.
     * @param int $permissions Permissions UNIX (0775 par défaut).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NDir::mkdir(__DIR__ . '/exports');
     *
     * @example
     * $res = NDir::mkdir('tmp/sub', 0755);
     */
    public static function mkdir(string $path, int $permissions = 0775): array
    {
        return self::create($path, $permissions);
    }

    /**
     * Alias de `create()` garantissant l'existence d'un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @param int $permissions Permissions UNIX (0775 par défaut).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NDir::ensure(__DIR__ . '/logs');
     *
     * @example
     * $res = NDir::ensure('cache/images');
     */
    public static function ensure(string $path, int $permissions = 0775): array
    {
        return self::create($path, $permissions);
    }

    /**
     * Retourne les statistiques et métadonnées d'un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @return array<string, mixed> Résultat normalisé (`ok`, `path`, `size`, `formattedSize`, `fileCount`, `directoryCount`).
     *
     * @example
     * $stat = NDir::stat(__DIR__);
     *
     * @example
     * $missing = NDir::stat('absent_dir'); // ['ok' => false, 'code' => 'ERR_DIR_NOT_FOUND']
     */
    public static function stat(string $path = ''): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '') {
            return self::fail('Chemin de répertoire invalide ou vide.', 'ERR_DIR_INVALID_PATH');
        }
        if (!is_dir($norm)) {
            return self::fail("Répertoire introuvable : \"{$norm}\".", 'ERR_DIR_NOT_FOUND');
        }

        $entries = self::list($norm, ['recursive' => true]);
        $fileCount = 0;
        $dirCount = 0;
        $totalSize = 0;

        foreach ($entries as $entry) {
            if ($entry['isFile']) {
                $fileCount += 1;
                $totalSize += (int) $entry['size'];
            } else {
                $dirCount += 1;
            }
        }

        return self::ok([
            'path' => $norm,
            'name' => self::getName($norm),
            'parent' => self::getParent($norm),
            'size' => $totalSize,
            'formattedSize' => NNumber::formatBytes($totalSize),
            'fileCount' => $fileCount,
            'directoryCount' => $dirCount,
            'totalEntries' => $fileCount + $dirCount,
            'isDirectory' => true,
            'driver' => 'fs',
        ]);
    }

    /**
     * Alias de `stat()`.
     *
     * @param string $path Chemin du répertoire.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $info = NDir::info(__DIR__);
     *
     * @example
     * $info = NDir::info('storage');
     */
    public static function info(string $path = ''): array
    {
        return self::stat($path);
    }

    /**
     * Liste les entrées (fichiers et/ou sous-répertoires) d'un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @param array<string, mixed> $options Options (`recursive` booléen, `type`: `'all'|'file'|'directory'`).
     * @return array<int, array<string, mixed>> Liste des entrées trouvées.
     *
     * @example
     * $entries = NDir::list(__DIR__);
     *
     * @example
     * $allFiles = NDir::list(__DIR__, ['recursive' => true, 'type' => 'file']);
     */
    public static function list(string $path = '', array $options = []): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '' || !is_dir($norm)) {
            return [];
        }

        $recursive = ($options['recursive'] ?? false) === true;
        $typeFilter = NStr::toLower((string) ($options['type'] ?? 'all'));
        $results = [];

        self::scanDirectory($norm, $recursive, $typeFilter, $results);
        return $results;
    }

    /**
     * Liste uniquement les fichiers d'un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @param array<string, mixed> $options Options (`recursive` booléen).
     * @return array<int, array<string, mixed>> Liste des fichiers.
     *
     * @example
     * $files = NDir::listFiles(__DIR__);
     *
     * @example
     * $deepFiles = NDir::listFiles(__DIR__, ['recursive' => true]);
     */
    public static function listFiles(string $path = '', array $options = []): array
    {
        $opts = $options;
        $opts['type'] = 'file';
        return self::list($path, $opts);
    }

    /**
     * Liste uniquement les sous-répertoires d'un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @param array<string, mixed> $options Options (`recursive` booléen).
     * @return array<int, array<string, mixed>> Liste des sous-répertoires.
     *
     * @example
     * $dirs = NDir::listDirectories(__DIR__);
     *
     * @example
     * $deepDirs = NDir::listDirectories(__DIR__, ['recursive' => true]);
     */
    public static function listDirectories(string $path = '', array $options = []): array
    {
        $opts = $options;
        $opts['type'] = 'directory';
        return self::list($path, $opts);
    }

    /**
     * Construit l'arborescence hiérarchique complète d'un répertoire.
     *
     * @param string $path Chemin du répertoire racine.
     * @param array<string, mixed> $options Options (`maxDepth` entier optionnel).
     * @return array<string, mixed> Noeud racine avec sa liste `'children'`.
     *
     * @example
     * $tree = NDir::tree(__DIR__);
     *
     * @example
     * $tree = NDir::tree(__DIR__, ['maxDepth' => 2]);
     */
    public static function tree(string $path = '', array $options = []): array
    {
        $norm = self::normalizePath($path);
        if ($norm === '' || !is_dir($norm)) {
            return [];
        }

        $maxDepth = isset($options['maxDepth']) && is_int($options['maxDepth']) ? $options['maxDepth'] : null;
        return self::buildTreeNode($norm, 0, $maxDepth);
    }

    /**
     * Recherche récursivement des entrées dans un répertoire selon des critères.
     *
     * @param string $path Chemin du répertoire de départ.
     * @param array<string, mixed> $criteria Critères (`query`, `extension`, `type`, `minSize`, `maxSize`).
     * @return array<int, array<string, mixed>> Entrées correspondantes.
     *
     * @example
     * $found = NDir::find(__DIR__, ['query' => 'NDir', 'extension' => 'php']);
     *
     * @example
     * $large = NDir::find(__DIR__, ['type' => 'file', 'minSize' => 1024]);
     */
    public static function find(string $path = '', array $criteria = []): array
    {
        $entries = self::list($path, ['recursive' => true]);
        $query = NStr::toLower(NStr::trim((string) ($criteria['query'] ?? '')));
        $extension = ltrim(NStr::toLower(NStr::trim((string) ($criteria['extension'] ?? ''))), '.');
        $type = NStr::toLower(NStr::trim((string) ($criteria['type'] ?? 'all')));
        $minSize = isset($criteria['minSize']) && is_numeric($criteria['minSize']) ? (int) $criteria['minSize'] : null;
        $maxSize = isset($criteria['maxSize']) && is_numeric($criteria['maxSize']) ? (int) $criteria['maxSize'] : null;

        return array_values(array_filter($entries, static function (array $entry) use ($query, $extension, $type, $minSize, $maxSize): bool {
            if ($type !== '' && $type !== 'all' && $entry['type'] !== $type) {
                return false;
            }
            if ($query !== '' && !str_contains(NStr::toLower((string) $entry['name']), $query)) {
                return false;
            }
            if ($extension !== '' && NStr::toLower((string) ($entry['extension'] ?? '')) !== $extension) {
                return false;
            }
            if ($minSize !== null && (int) $entry['size'] < $minSize) {
                return false;
            }
            if ($maxSize !== null && (int) $entry['size'] > $maxSize) {
                return false;
            }
            return true;
        }));
    }

    /**
     * Calcule la taille totale en octets de tous les fichiers contenus dans un répertoire.
     *
     * @param string $path Chemin du répertoire.
     * @return int Taille cumulée en octets.
     *
     * @example
     * $bytes = NDir::size(__DIR__);
     *
     * @example
     * $bytes = NDir::size('dossier_absent'); // 0
     */
    public static function size(string $path = ''): int
    {
        $files = self::listFiles($path, ['recursive' => true]);
        $total = 0;
        foreach ($files as $file) {
            $total += (int) ($file['size'] ?? 0);
        }
        return $total;
    }

    /**
     * Vide tout le contenu d'un répertoire sans supprimer le répertoire lui-même.
     *
     * @param string $path Chemin du répertoire à vider.
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NDir::clear(__DIR__ . '/tmp_work');
     *
     * @example
     * $res = NDir::clear('cache/items');
     */
    public static function clear(string $path): array
    {
        $norm = self::normalizePath($path);
        if (self::isRootPath($norm)) {
            return self::fail('Impossible de vider le répertoire racine.', 'ERR_DIR_ROOT_DELETE');
        }
        if (!is_dir($norm)) {
            return self::fail("Répertoire introuvable : \"{$norm}\".", 'ERR_DIR_NOT_FOUND');
        }

        $items = @scandir($norm);
        if ($items === false) {
            return self::fail("Impossible de lire le répertoire : \"{$norm}\".", 'ERR_DIR_READ_FAILED');
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $childPath = $norm . '/' . $item;
            if (is_dir($childPath)) {
                $del = self::delete($childPath, ['recursive' => true]);
                if (!$del['ok']) {
                    return $del;
                }
            } elseif (!@unlink($childPath)) {
                return self::fail("Impossible de supprimer le fichier : \"{$childPath}\".", 'ERR_DIR_CLEAR_FAILED');
            }
        }

        return self::ok(['path' => $norm, 'driver' => 'fs']);
    }

    /**
     * Supprime un répertoire (récursivement par défaut) en refusant la suppression de la racine.
     *
     * @param string $path Chemin du répertoire à supprimer.
     * @param array<string, mixed> $options Options (`recursive` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NDir::delete(__DIR__ . '/tmp_dir');
     *
     * @example
     * $res = NDir::delete(''); // ['ok' => false, 'code' => 'ERR_DIR_ROOT_DELETE']
     */
    public static function delete(string $path, array $options = []): array
    {
        $norm = self::normalizePath($path);
        if (self::isRootPath($norm)) {
            return self::fail('Impossible de supprimer la racine.', 'ERR_DIR_ROOT_DELETE');
        }
        if (!is_dir($norm)) {
            return self::fail("Répertoire introuvable : \"{$norm}\".", 'ERR_DIR_NOT_FOUND');
        }

        $recursive = ($options['recursive'] ?? true) !== false;
        if ($recursive) {
            $cleared = self::clear($norm);
            if (!$cleared['ok']) {
                return $cleared;
            }
        }

        if (!@rmdir($norm)) {
            return self::fail("Impossible de supprimer le répertoire : \"{$norm}\".", 'ERR_DIR_DELETE_FAILED');
        }

        return self::ok(['path' => $norm, 'driver' => 'fs']);
    }

    /**
     * Alias de `delete()`.
     *
     * @param string $path Chemin du répertoire à supprimer.
     * @param array<string, mixed> $options Options (`recursive` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * NDir::rmdir(__DIR__ . '/tmp_dir');
     *
     * @example
     * $res = NDir::rmdir('empty_dir', ['recursive' => false]);
     */
    public static function rmdir(string $path, array $options = []): array
    {
        return self::delete($path, $options);
    }

    /**
     * Copie récursivement un répertoire et son contenu vers une destination.
     *
     * @param string $sourcePath Chemin du répertoire source.
     * @param string $destinationPath Chemin du répertoire destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NDir::copy(__DIR__ . '/src_dir', __DIR__ . '/dst_dir');
     *
     * @example
     * $res = NDir::copy('templates', 'build/templates', ['overwrite' => false]);
     */
    public static function copy(string $sourcePath, string $destinationPath, array $options = []): array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '') {
            return self::fail('Chemin source ou destination invalide.', 'ERR_DIR_INVALID_PATH');
        }
        if (!is_dir($src)) {
            return self::fail("Répertoire source introuvable : \"{$src}\".", 'ERR_DIR_NOT_FOUND');
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (!$overwrite && is_dir($dst)) {
            return self::fail("Le répertoire destination existe déjà : \"{$dst}\".", 'ERR_DIR_EXISTS');
        }

        $created = self::create($dst);
        if (!$created['ok']) {
            return $created;
        }

        $items = @scandir($src);
        if ($items === false) {
            return self::fail("Impossible de lire le répertoire source : \"{$src}\".", 'ERR_DIR_READ_FAILED');
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $srcChild = $src . '/' . $item;
            $dstChild = $dst . '/' . $item;
            if (is_dir($srcChild)) {
                $res = self::copy($srcChild, $dstChild, $options);
                if (!$res['ok']) {
                    return $res;
                }
            } else {
                $res = NFile::copy($srcChild, $dstChild, ['overwrite' => $overwrite]);
                if (!$res['ok']) {
                    return $res;
                }
            }
        }

        return self::ok([
            'source' => $src,
            'destination' => $dst,
            'driver' => 'fs',
        ]);
    }

    /**
     * Déplace un répertoire vers une nouvelle destination.
     *
     * @param string $sourcePath Chemin du répertoire source.
     * @param string $destinationPath Chemin du répertoire destination.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NDir::move(__DIR__ . '/drafts', __DIR__ . '/archive/drafts');
     *
     * @example
     * $res = NDir::move('tmp_a', 'tmp_b', ['overwrite' => true]);
     */
    public static function move(string $sourcePath, string $destinationPath, array $options = []): array
    {
        $src = self::normalizePath($sourcePath);
        $dst = self::normalizePath($destinationPath);
        if ($src === '' || $dst === '' || self::isRootPath($src)) {
            return self::fail('Chemin source ou destination invalide.', 'ERR_DIR_INVALID_PATH');
        }
        if (!is_dir($src)) {
            return self::fail("Répertoire source introuvable : \"{$src}\".", 'ERR_DIR_NOT_FOUND');
        }

        $overwrite = ($options['overwrite'] ?? true) !== false;
        if (is_dir($dst)) {
            if (!$overwrite) {
                return self::fail("Le répertoire destination existe déjà : \"{$dst}\".", 'ERR_DIR_EXISTS');
            }
            $del = self::delete($dst, ['recursive' => true]);
            if (!$del['ok']) {
                return $del;
            }
        }

        $parent = self::getParent($dst);
        if ($parent !== '' && !is_dir($parent)) {
            self::create($parent);
        }

        if (@rename($src, $dst)) {
            return self::ok([
                'source' => $src,
                'destination' => $dst,
                'driver' => 'fs',
            ]);
        }

        $copied = self::copy($src, $dst, $options);
        if (!$copied['ok']) {
            return $copied;
        }
        return self::delete($src, ['recursive' => true]);
    }

    /**
     * Renomme un répertoire dans son répertoire parent.
     *
     * @param string $path Chemin du répertoire existant.
     * @param string $newDirectoryName Nouveau nom du répertoire.
     * @param array<string, mixed> $options Options (`overwrite` booléen par défaut `true`).
     * @return array<string, mixed> Résultat normalisé.
     *
     * @example
     * $res = NDir::rename(__DIR__ . '/test_ndir_copy', 'test_ndir_ren');
     *
     * @example
     * $res = NDir::rename('docs/v1', 'v2', ['overwrite' => false]);
     */
    public static function rename(string $path, string $newDirectoryName, array $options = []): array
    {
        $src = self::normalizePath($path);
        $cleanName = self::getName($newDirectoryName);
        if ($src === '' || $cleanName === '' || self::isRootPath($src)) {
            return self::fail('Chemin ou nouveau nom invalide.', 'ERR_DIR_INVALID_PATH');
        }

        $parent = self::getParent($src);
        $dst = $parent !== '' ? self::joinPath($parent, $cleanName) : $cleanName;
        return self::move($src, $dst, $options);
    }

    /**
     * Parcourt un répertoire et alimente le tableau de résultats.
     *
     * @param string $dirPath Répertoire à analyser.
     * @param bool $recursive Inclut les sous-répertoires récursivement.
     * @param string $typeFilter Filtre de type (`'all'`, `'file'`, `'directory'`).
     * @param array<int, array<string, mixed>> $results Tableau collecteur passé par référence.
     * @return void
     *
     * @example
     * // Usage interne appelé par list().
     *
     * @example
     * // Collecte les métadonnées de chaque fichier et dossier rencontré.
     */
    private static function scanDirectory(string $dirPath, bool $recursive, string $typeFilter, array &$results): void
    {
        $items = @scandir($dirPath);
        if ($items === false) {
            return;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $fullPath = self::joinPath($dirPath, $item);
            $isDir = is_dir($fullPath);
            $isFile = !$isDir && is_file($fullPath);
            $entryType = $isDir ? 'directory' : 'file';

            if ($typeFilter === 'all' || $typeFilter === $entryType) {
                $size = $isFile ? ((int) @filesize($fullPath)) : 0;
                $mtime = @filemtime($fullPath);
                $results[] = [
                    'name' => $item,
                    'path' => $fullPath,
                    'type' => $entryType,
                    'isFile' => $isFile,
                    'isDirectory' => $isDir,
                    'size' => $size,
                    'formattedSize' => NNumber::formatBytes($size),
                    'extension' => $isFile ? NFile::getExtension($fullPath) : '',
                    'mimeType' => $isDir ? 'inode/directory' : NFile::getMimeType($fullPath),
                    'updatedAt' => $mtime !== false ? $mtime * 1000 : 0,
                ];
            }

            if ($recursive && $isDir) {
                self::scanDirectory($fullPath, true, $typeFilter, $results);
            }
        }
    }

    /**
     * Construit récursivement un noeud d'arborescence pour `tree()`.
     *
     * @param string $dirPath Répertoire courant.
     * @param int $depth Profondeur courante.
     * @param int|null $maxDepth Profondeur maximale autorisée.
     * @return array<string, mixed> Noeud représentant le répertoire et ses enfants.
     *
     * @example
     * // Retourne ['name' => 'docs', 'path' => '...', 'type' => 'directory', 'children' => [...]].
     *
     * @example
     * // S'arrête lorsque $depth >= $maxDepth.
     */
    private static function buildTreeNode(string $dirPath, int $depth, ?int $maxDepth): array
    {
        $node = [
            'name' => self::getName($dirPath),
            'path' => $dirPath,
            'type' => 'directory',
            'isDirectory' => true,
            'children' => [],
        ];

        if ($maxDepth !== null && $depth >= $maxDepth) {
            return $node;
        }

        $items = @scandir($dirPath);
        if ($items === false) {
            return $node;
        }

        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $childPath = self::joinPath($dirPath, $item);
            if (is_dir($childPath)) {
                $node['children'][] = self::buildTreeNode($childPath, $depth + 1, $maxDepth);
            } elseif (is_file($childPath)) {
                $size = (int) @filesize($childPath);
                $node['children'][] = [
                    'name' => $item,
                    'path' => $childPath,
                    'type' => 'file',
                    'isDirectory' => false,
                    'size' => $size,
                    'formattedSize' => NNumber::formatBytes($size),
                    'extension' => NFile::getExtension($childPath),
                ];
            }
        }

        return $node;
    }

    /**
     * Indique si un chemin normalisé désigne une racine système ou est vide.
     *
     * @param string $normPath Chemin normalisé.
     * @return bool `true` si racine ou vide, sinon `false`.
     *
     * @example
     * // '' ou '/' ou 'C:/' -> true
     *
     * @example
     * // 'tmp/test' -> false
     */
    private static function isRootPath(string $normPath): bool
    {
        return $normPath === '' || $normPath === '/' || (bool) preg_match('/^[A-Za-z]:\/?$/', $normPath);
    }

    /**
     * Construit un objet de réponse normalisé en succès.
     *
     * @param array<string, mixed> $payload Données complémentaires.
     * @return array<string, mixed> Réponse avec `'ok' => true`.
     *
     * @example
     * // Retourne ['ok' => true, 'path' => '...'].
     *
     * @example
     * // Usage interne pour harmoniser les retours de NDir.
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
     * // Retourne ['ok' => false, 'code' => 'ERR_DIR_NOT_FOUND', 'error' => '...'].
     *
     * @example
     * // Usage interne pour harmoniser les erreurs de NDir.
     */
    private static function fail(string $error, string $code = 'ERR_DIR_OPERATION'): array
    {
        return [
            'ok' => false,
            'code' => $code,
            'error' => $error,
        ];
    }
}
