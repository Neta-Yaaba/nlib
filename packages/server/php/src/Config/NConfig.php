<?php

namespace NLib\Config;

use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique de configuration hiérarchique (tableaux, JSON et fichiers `.ini`).
 *
 * Centralise la configuration applicative en mémoire avec lecture par clé ou chemin
 * imbriqué, accesseurs typés, fusion récursive, chargement de fichiers `.ini`/`.json`,
 * validation des clés requises et verrouillage en lecture seule.
 *
 * @example
 * NConfig::configure([
 *     'app' => ['name' => 'NLib', 'debug' => true],
 *     'server' => ['host' => '127.0.0.1', 'port' => '8080'],
 * ]);
 * $name = NConfig::getString(['app', 'name']); // 'NLib'
 * $port = NConfig::getInt(['server', 'port']);   // 8080
 *
 * @example
 * NConfig::loadIni(__DIR__ . '/config.ini');
 * NConfig::require(['DB_HOST', 'DB_NAME']);
 * NConfig::freeze();
 */
class NConfig
{
    /**
     * Arbre principal des données de configuration.
     *
     * @var array<string|int, mixed>|null
     */
    private static ?array $data = null;

    /**
     * Indique si la configuration est verrouillée en lecture seule.
     *
     * @var bool
     */
    private static bool $frozen = false;

    /**
     * Vérifie si la configuration autorise les opérations d'écriture.
     *
     * @return bool `true` si la configuration est modifiable, `false` si elle est verrouillée.
     *
     * @example
     * // Configuration active : retourne true avant freeze().
     *
     * @example
     * // Après NConfig::freeze() : retourne false.
     */
    private static function ensureNotFrozen(): bool
    {
        return !self::$frozen;
    }

    /**
     * Configure `NConfig` à partir d'un tableau associatif, d'une chaîne JSON
     * ou d'un chemin vers un fichier `.ini` ou `.json`.
     *
     * @param array<string|int, mixed>|string $config Tableau, chaîne JSON ou chemin de fichier `.ini`/`.json`.
     * @return bool `true` si la configuration a été appliquée, `false` si verrouillée ou invalide.
     *
     * @example
     * NConfig::configure(['app' => ['locale' => 'fr', 'timeout' => 3000]]);
     * $locale = NConfig::getString(['app', 'locale']); // 'fr'
     *
     * @example
     * NConfig::configure('{"env":"production","port":8080}');
     * $env = NConfig::getString('env'); // 'production'
     */
    public static function configure(array|string $config = []): bool
    {
        if (!self::ensureNotFrozen()) {
            return false;
        }

        if (is_string($config)) {
            $trimmed = NStr::trim($config);
            if ($trimmed === '') {
                return false;
            }

            if (is_file($trimmed)) {
                $lower = NStr::toLower($trimmed);
                if (NStr::endsWith($lower, '.ini')) {
                    return self::loadIni($trimmed);
                }
                if (NStr::endsWith($lower, '.json')) {
                    $content = @file_get_contents($trimmed);
                    if ($content === false) {
                        return false;
                    }
                    return self::merge($content);
                }
            }
        }

        return self::merge($config);
    }

    /**
     * Charge un fichier `.ini` et fusionne ses entrées dans la configuration.
     *
     * @param string $path Chemin vers le fichier `.ini`.
     * @param bool $processSections Indique s'il faut conserver les sections `[section]` comme sous-tableaux.
     * @param int $scannerMode Mode d'analyse passé à `parse_ini_file` (`INI_SCANNER_TYPED` par défaut).
     * @return bool `true` si le fichier a été chargé et fusionné, sinon `false`.
     *
     * @example
     * NConfig::loadIni(__DIR__ . '/config.ini');
     * $host = NConfig::getString('DB_HOST', 'localhost');
     *
     * @example
     * NConfig::loadIni(__DIR__ . '/app.ini', true);
     * $port = NConfig::getInt(['database', 'port'], 3306);
     */
    public static function loadIni(
        string $path,
        bool $processSections = true,
        int $scannerMode = INI_SCANNER_TYPED
    ): bool {
        if (!self::ensureNotFrozen()) {
            return false;
        }

        $trimmedPath = NStr::trim($path);
        if ($trimmedPath === '' || !is_file($trimmedPath)) {
            return false;
        }

        $parsed = @parse_ini_file($trimmedPath, $processSections, $scannerMode);
        if (!is_array($parsed)) {
            return false;
        }

        return self::merge($parsed);
    }

    /**
     * Indique si la configuration est verrouillée en lecture seule.
     *
     * @return bool `true` après appel à `freeze()`, sinon `false`.
     *
     * @example
     * $locked = NConfig::isFrozen(); // false
     *
     * @example
     * NConfig::freeze();
     * $locked = NConfig::isFrozen(); // true
     */
    public static function isFrozen(): bool
    {
        return self::$frozen;
    }

    /**
     * Indique si la configuration est vide.
     *
     * @return bool `true` si aucune donnée n'est enregistrée, sinon `false`.
     *
     * @example
     * NConfig::clear();
     * $empty = NConfig::isEmpty(); // true
     *
     * @example
     * NConfig::set('port', 8080);
     * $empty = NConfig::isEmpty(); // false
     */
    public static function isEmpty(): bool
    {
        return self::$data === null || NJson::isEmpty(self::$data);
    }

    /**
     * Vérifie si une clé ou un chemin imbriqué existe dans la configuration.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @return bool `true` si le chemin existe, sinon `false`.
     *
     * @example
     * NConfig::set(['db', 'host'], 'localhost');
     * $exists = NConfig::has(['db', 'host']); // true
     *
     * @example
     * $exists = NConfig::has(['db', 'password']); // false
     */
    public static function has(string|int|float|array $path): bool
    {
        if (self::$data === null) {
            return false;
        }

        return NJson::has(self::$data, $path);
    }

    /**
     * Récupère une valeur de configuration à partir de sa clé ou de son chemin.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param mixed $fallback Valeur retournée si le chemin est introuvable.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example
     * NConfig::set(['api', 'url'], 'https://api.nlib.dev');
     * $url = NConfig::get(['api', 'url']); // 'https://api.nlib.dev'
     *
     * @example
     * $timeout = NConfig::get(['api', 'timeout'], 5000); // 5000
     */
    public static function get(string|int|float|array $path, mixed $fallback = null): mixed
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::get(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration sous forme de chaîne de caractères.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param string $fallback Chaîne par défaut si la clé est absente ou non convertible.
     * @return string Chaîne trouvée ou `$fallback`.
     *
     * @example
     * NConfig::set(['app', 'title'], 'NLib App');
     * $title = NConfig::getString(['app', 'title']); // 'NLib App'
     *
     * @example
     * $locale = NConfig::getString(['app', 'locale'], 'fr'); // 'fr'
     */
    public static function getString(string|int|float|array $path, string $fallback = ''): string
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getString(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en nombre fini.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param int|float|null $fallback Valeur par défaut si la clé est absente ou invalide.
     * @return int|float|null Nombre converti ou `$fallback`.
     *
     * @example
     * NConfig::set('tax', '18.5');
     * $tax = NConfig::getNumber('tax'); // 18.5
     *
     * @example
     * $tax = NConfig::getNumber('missingTax', 20); // 20
     */
    public static function getNumber(string|int|float|array $path, int|float|null $fallback = 0): int|float|null
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getNumber(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en entier.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param int|null $fallback Entier par défaut si la clé est absente ou invalide.
     * @return int|null Entier converti ou `$fallback`.
     *
     * @example
     * NConfig::set(['server', 'port'], '8080');
     * $port = NConfig::getInt(['server', 'port']); // 8080
     *
     * @example
     * $port = NConfig::getInt(['server', 'missingPort'], 3000); // 3000
     */
    public static function getInt(string|int|float|array $path, ?int $fallback = 0): ?int
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getInt(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en nombre flottant.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param float|null $fallback Flottant par défaut si la clé est absente ou invalide.
     * @return float|null Flottant converti ou `$fallback`.
     *
     * @example
     * NConfig::set('ratio', '1,75');
     * $ratio = NConfig::getFloat('ratio'); // 1.75
     *
     * @example
     * $ratio = NConfig::getFloat('missingRatio', 1.0); // 1.0
     */
    public static function getFloat(string|int|float|array $path, ?float $fallback = 0.0): ?float
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getFloat(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration et la convertit en booléen.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param bool $fallback Booléen par défaut si la clé est absente ou invalide.
     * @return bool Booléen converti ou `$fallback`.
     *
     * @example
     * NConfig::set(['app', 'debug'], 'true');
     * $debug = NConfig::getBoolean(['app', 'debug']); // true
     *
     * @example
     * $flag = NConfig::getBoolean(['app', 'missingFlag'], false); // false
     */
    public static function getBoolean(string|int|float|array $path, bool $fallback = false): bool
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getBoolean(self::$data, $path, $fallback);
    }

    /**
     * Récupère une valeur de configuration sous forme de tableau.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param array<int|string, mixed> $fallback Tableau par défaut si la clé est absente.
     * @return array<int|string, mixed> Tableau trouvé ou `$fallback`.
     *
     * @example
     * NConfig::set(['cors', 'origins'], ['https://a.com']);
     * $origins = NConfig::getArray(['cors', 'origins']); // ['https://a.com']
     *
     * @example
     * $missing = NConfig::getArray(['cors', 'missing']); // []
     */
    public static function getArray(string|int|float|array $path, array $fallback = []): array
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getArray(self::$data, $path, $fallback);
    }

    /**
     * Récupère une sous-section de configuration sous forme de tableau associatif.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué.
     * @param array<string, mixed>|null $fallback Tableau associatif par défaut si la section est absente.
     * @return array<string, mixed>|null Sous-section trouvée ou `$fallback`.
     *
     * @example
     * NConfig::merge(['db' => ['host' => 'localhost', 'port' => 3306]]);
     * $db = NConfig::getObject('db'); // ['host' => 'localhost', 'port' => 3306]
     *
     * @example
     * $missing = NConfig::getObject('missingSection'); // []
     */
    public static function getObject(string|int|float|array $path, ?array $fallback = []): ?array
    {
        if (self::$data === null) {
            return $fallback;
        }

        return NJson::getObject(self::$data, $path, $fallback);
    }

    /**
     * Définit ou met à jour une valeur de configuration au chemin indiqué.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin hiérarchique.
     * @param mixed $value Valeur à enregistrer.
     * @return bool `true` si la valeur a été enregistrée, `false` si la configuration est verrouillée.
     *
     * @example
     * NConfig::set(['server', 'port'], 8080);
     * $port = NConfig::getInt(['server', 'port']); // 8080
     *
     * @example
     * NConfig::set('app_debug', true);
     * $debug = NConfig::getBoolean('app_debug'); // true
     */
    public static function set(string|int|float|array $path, mixed $value): bool
    {
        if (!self::ensureNotFrozen()) {
            return false;
        }

        if (self::$data === null) {
            self::$data = [];
        }

        NJson::set(self::$data, $path, $value);
        return true;
    }

    /**
     * Fusionne récursivement un tableau associatif ou une chaîne JSON dans la configuration.
     *
     * @param array<string|int, mixed>|string $configObject Tableau associatif ou chaîne JSON à fusionner.
     * @return bool `true` si la fusion a réussi, `false` si verrouillée ou invalide.
     *
     * @example
     * NConfig::merge(['db' => ['host' => 'localhost', 'port' => 3306]]);
     * NConfig::merge(['db' => ['port' => 5432, 'name' => 'nlib']]);
     * $db = NConfig::getObject('db'); // ['host' => 'localhost', 'port' => 5432, 'name' => 'nlib']
     *
     * @example
     * NConfig::merge('{"env":"production"}');
     * $env = NConfig::getString('env'); // 'production'
     */
    public static function merge(array|string $configObject): bool
    {
        if (!self::ensureNotFrozen()) {
            return false;
        }

        $parsed = is_array($configObject) ? $configObject : NJson::parse($configObject, null);
        if (!is_array($parsed)) {
            return false;
        }

        self::$data = self::$data !== null
            ? NJson::merge(self::$data, $parsed)
            : NJson::clone($parsed);

        return true;
    }

    /**
     * Supprime une entrée ou sous-section de la configuration au chemin indiqué.
     *
     * @param string|int|float|array<int, string|int> $path Clé littérale ou chemin imbriqué à supprimer.
     * @return bool `true` si la clé existait et a été supprimée, sinon `false`.
     *
     * @example
     * NConfig::merge(['db' => ['host' => 'localhost', 'password' => '123']]);
     * $removed = NConfig::remove(['db', 'password']); // true
     *
     * @example
     * $removed = NConfig::remove('inconnu'); // false
     */
    public static function remove(string|int|float|array $path): bool
    {
        if (!self::ensureNotFrozen() || self::$data === null) {
            return false;
        }

        $removed = NJson::remove(self::$data, $path);
        if (NJson::isEmpty(self::$data)) {
            self::$data = null;
        }

        return $removed;
    }

    /**
     * Vide complètement la configuration et réinitialise le verrouillage.
     *
     * @return void
     *
     * @example
     * NConfig::set('a', 1);
     * NConfig::clear();
     * $empty = NConfig::isEmpty(); // true
     *
     * @example
     * NConfig::freeze();
     * NConfig::clear();
     * $frozen = NConfig::isFrozen(); // false
     */
    public static function clear(): void
    {
        self::$data = null;
        self::$frozen = false;
    }

    /**
     * Verrouille la configuration en lecture seule.
     *
     * @return void
     *
     * @example
     * NConfig::set('env', 'production');
     * NConfig::freeze();
     * $frozen = NConfig::isFrozen(); // true
     *
     * @example
     * NConfig::freeze();
     * $updated = NConfig::set('a', 1); // false
     */
    public static function freeze(): void
    {
        self::$frozen = true;
    }

    /**
     * Retourne une copie complète des données de configuration ou d'une sous-section.
     *
     * @param string|int|float|array<int, string|int> $sectionPath Chemin optionnel vers une sous-section.
     * @return array<string|int, mixed> Copie des données de configuration.
     *
     * @example
     * NConfig::merge(['a' => 1, 'b' => 2]);
     * $all = NConfig::all(); // ['a' => 1, 'b' => 2]
     *
     * @example
     * NConfig::merge(['server' => ['port' => 8080]]);
     * $server = NConfig::all('server'); // ['port' => 8080]
     */
    public static function all(string|int|float|array $sectionPath = ''): array
    {
        if (self::$data === null) {
            return [];
        }

        if (is_array($sectionPath) && count($sectionPath) > 0) {
            return NJson::clone(self::getObject($sectionPath, []) ?? []);
        }

        if (is_string($sectionPath)) {
            $trimmed = NStr::trim($sectionPath);
            if ($trimmed !== '') {
                return NJson::clone(self::getObject($trimmed, []) ?? []);
            }
        } elseif (is_int($sectionPath) || is_float($sectionPath)) {
            return NJson::clone(self::getObject($sectionPath, []) ?? []);
        }

        return NJson::clone(self::$data);
    }

    /**
     * Vérifie que toutes les clés ou chemins listés sont présents dans la configuration.
     *
     * @param array<int, string|int|array<int, string|int>>|string $requiredPaths Liste des chemins obligatoires (tableau ou chaîne JSON).
     * @return bool `true` si tous les chemins sont présents, sinon `false`.
     *
     * @example
     * NConfig::merge(['db' => ['host' => 'localhost', 'name' => 'nlib']]);
     * $ok = NConfig::require(['db', ['db', 'host']]); // true
     *
     * @example
     * NConfig::clear();
     * $ok = NConfig::require([['db', 'password']]); // false
     */
    public static function require(array|string $requiredPaths = []): bool
    {
        $paths = is_array($requiredPaths) ? $requiredPaths : NJson::parse($requiredPaths, []);
        if (!is_array($paths) || count($paths) === 0) {
            return true;
        }

        foreach ($paths as $path) {
            if (!self::has($path)) {
                return false;
            }
        }

        return true;
    }

    /**
     * Sérialise la configuration en structure exportable JSON (`frozen` et `data`).
     *
     * @return array{frozen: bool, data: array<string|int, mixed>} Représentation structurée de la configuration.
     *
     * @example
     * NConfig::clear();
     * NConfig::set('port', 8080);
     * $json = NConfig::toJSON(); // ['frozen' => false, 'data' => ['port' => 8080]]
     *
     * @example
     * NConfig::freeze();
     * $isFrozen = NConfig::toJSON()['frozen']; // true
     */
    public static function toJSON(): array
    {
        return [
            'frozen' => self::$frozen,
            'data' => self::all(),
        ];
    }
}
