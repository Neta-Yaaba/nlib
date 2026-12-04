<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de validation, sérialisation et manipulation de structures JSON.
 *
 * @example <caption>Exemple 1 : Validation, parsing et sérialisation</caption>
 * var_dump(NJson::isValid('{"id":1,"name":"NLib"}')); // true
 * print_r(NJson::parse('invalide', ['default' => true]));
 * echo NJson::stringify(['b' => 2, 'a' => 1], ['sortKeys' => true]); // '{"a":1,"b":2}'
 *
 * @example <caption>Exemple 2 : Accès, écriture et fusion</caption>
 * $data = ['cle.cle.cle' => 'valeurSimple', 'user' => ['profile' => ['name' => 'Neta']]];
 * echo NJson::get($data, 'cle.cle.cle'); // 'valeurSimple'
 * echo NJson::get($data, ['user', 'profile', 'name']); // 'Neta'
 */
class NJson
{
    /**
     * Trie récursivement les clés d'un tableau associatif ou objet par ordre alphabétique.
     *
     * @param mixed $value Valeur à trier.
     * @return mixed Valeur avec clés triées.
     *
     * @example <caption>Exemple 1 : Trier un tableau associatif</caption>
     * // Interne : self::sortObjectKeys(['b' => 1, 'a' => 2]) -> ['a' => 2, 'b' => 1]
     *
     * @example <caption>Exemple 2 : Liste de tableaux associatifs</caption>
     * // Interne : self::sortObjectKeys([['z' => 1, 'a' => 2]])
     */
    private static function sortObjectKeys(mixed $value): mixed
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format(\DateTimeInterface::ATOM);
        }
        if (is_object($value)) {
            $value = get_object_vars($value);
        }
        if (!is_array($value)) {
            return $value;
        }
        if ($value === []) {
            return [];
        }
        if (array_is_list($value)) {
            return array_map([self::class, 'sortObjectKeys'], $value);
        }

        $sorted = [];
        $keys = array_keys($value);
        sort($keys, SORT_STRING);
        foreach ($keys as $k) {
            $sorted[$k] = self::sortObjectKeys($value[$k]);
        }
        return $sorted;
    }

    /**
     * Normalise une clé ou un chemin en tableau de segments.
     *
     * @param string|int|float|array $path Clé littérale ou tableau de segments.
     * @return string[] Tableau de segments.
     *
     * @example <caption>Exemple 1 : Clé littérale ou entier</caption>
     * // Interne : self::normalizePath('cle.cle.cle') -> ['cle.cle.cle']
     *
     * @example <caption>Exemple 2 : Chemin imbriqué</caption>
     * // Interne : self::normalizePath(['user', 'profile', 'name']) -> ['user', 'profile', 'name']
     */
    private static function normalizePath(string|int|float|array $path): array
    {
        if (is_string($path)) {
            return $path !== '' ? [$path] : [];
        }
        if (is_int($path) || (is_float($path) && is_finite($path))) {
            return [(string) (int) $path];
        }
        $result = [];
        foreach ($path as $item) {
            if (is_int($item) || (is_float($item) && is_finite($item))) {
                $result[] = (string) (int) $item;
            } elseif (is_string($item) && $item !== '') {
                $result[] = $item;
            }
        }
        return $result;
    }

    /**
     * Vérifie si une chaîne de caractères est un JSON valide.
     *
     * @param mixed $str Chaîne à tester.
     * @param array $options Options (`requireObjectOrArray`).
     * @return bool `true` si la chaîne est un JSON valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes JSON valides</caption>
     * var_dump(NJson::isValid('{"nom":"NLib","version":1}')); // true
     *
     * @example <caption>Exemple 2 : Exiger un objet ou tableau</caption>
     * var_dump(NJson::isValid('42', ['requireObjectOrArray' => true])); // false
     */
    public static function isValid(mixed $str, array $options = []): bool
    {
        if (!is_string($str) || trim($str) === '') {
            return false;
        }
        try {
            $parsed = json_decode($str, true, 512, JSON_THROW_ON_ERROR);
            if (($options['requireObjectOrArray'] ?? false) === true) {
                return is_array($parsed);
            }
            return true;
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Vérifie si une valeur correspond à un objet JSON simple (tableau associatif, tableau vide ou `stdClass`).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est un objet simple, sinon `false`.
     *
     * @example <caption>Exemple 1 : Objet simple valide</caption>
     * var_dump(NJson::isPlainObject(['id' => 1])); // true
     *
     * @example <caption>Exemple 2 : Liste indexée ou null</caption>
     * var_dump(NJson::isPlainObject([1, 2])); // false
     * var_dump(NJson::isPlainObject(null));   // false
     */
    public static function isPlainObject(mixed $value): bool
    {
        if ($value instanceof \stdClass) {
            return true;
        }
        if (!is_array($value)) {
            return false;
        }
        return $value === [] || !array_is_list($value);
    }

    /**
     * Vérifie si un objet, un tableau ou une chaîne JSON est vide.
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si la structure est vide ou nulle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Structures vides</caption>
     * var_dump(NJson::isEmpty([]));   // true
     * var_dump(NJson::isEmpty('{}')); // true
     *
     * @example <caption>Exemple 2 : Structures non vides</caption>
     * var_dump(NJson::isEmpty(['a' => 1])); // false
     */
    public static function isEmpty(mixed $value): bool
    {
        if ($value === null) {
            return true;
        }
        $target = is_string($value) ? self::parse($value, null) : $value;
        if ($target === null) {
            return true;
        }
        if (is_array($target)) {
            return count($target) === 0;
        }
        if ($target instanceof \Countable) {
            return count($target) === 0;
        }
        if (is_object($target)) {
            return count(get_object_vars($target)) === 0;
        }
        return false;
    }

    /**
     * Retourne le nombre de clés ou d'éléments d'une structure JSON, éventuellement à un chemin donné.
     *
     * @param mixed $value Tableau, objet ou chaîne JSON.
     * @param string|int|float|array|null $path Chemin optionnel vers la cible.
     * @return int Nombre d'entrées ou d'éléments.
     *
     * @example <caption>Exemple 1 : Taille directe</caption>
     * echo NJson::size(['a' => 1, 'b' => 2, 'c' => 3]); // 3
     *
     * @example <caption>Exemple 2 : Taille d'un sous-chemin</caption>
     * echo NJson::size(['user' => ['roles' => ['admin', 'editor']]], ['user', 'roles']); // 2
     */
    public static function size(mixed $value, string|int|float|array|null $path = null): int
    {
        $root = is_string($value) ? self::parse($value, null) : $value;
        $target = $path !== null ? self::get($root, $path, null) : $root;

        if (is_array($target)) {
            return count($target);
        }
        if ($target instanceof \Countable) {
            return count($target);
        }
        if (is_object($target)) {
            return count(get_object_vars($target));
        }
        return 0;
    }

    /**
     * Alias de `size()` retournant le nombre de clés ou d'éléments d'une structure JSON.
     *
     * @param mixed $value Tableau, objet ou chaîne JSON.
     * @param string|int|float|array|null $path Chemin optionnel vers la cible.
     * @return int Nombre de clés ou d'éléments.
     *
     * @example <caption>Exemple 1 : Compter les clés</caption>
     * echo NJson::count(['id' => 1, 'name' => 'NLib']); // 2
     *
     * @example <caption>Exemple 2 : Compter un sous-tableau</caption>
     * echo NJson::count(['items' => [1, 2, 3, 4]], 'items'); // 4
     */
    public static function count(mixed $value, string|int|float|array|null $path = null): int
    {
        return self::size($value, $path);
    }

    /**
     * Décode une chaîne JSON, ou retourne la valeur directement si elle est déjà un tableau ou objet.
     *
     * @param mixed $value Chaîne JSON ou structure à analyser.
     * @param mixed $fallback Valeur retournée en cas d'échec.
     * @param callable|null $reviver Fonction de transformation optionnelle `fn($decoded): mixed`.
     * @return mixed Donnée décodée ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Décoder un JSON valide</caption>
     * print_r(NJson::parse('{"status":"ok","count":5}'));
     *
     * @example <caption>Exemple 2 : JSON invalide avec valeur par défaut</caption>
     * print_r(NJson::parse('non-json', [])); // []
     */
    public static function parse(mixed $value, mixed $fallback = null, ?callable $reviver = null): mixed
    {
        if ($value === null) {
            return $fallback;
        }
        if (is_array($value) || is_object($value)) {
            return $value;
        }
        if (!is_string($value)) {
            return $fallback;
        }
        $trimmed = trim($value);
        if ($trimmed === '') {
            return $fallback;
        }
        try {
            $decoded = json_decode($trimmed, true, 512, JSON_THROW_ON_ERROR);
            return $reviver !== null ? $reviver($decoded) : $decoded;
        } catch (\Throwable) {
            return $fallback;
        }
    }

    /**
     * Sérialise une valeur PHP en chaîne JSON.
     *
     * @param mixed $value Donnée à sérialiser.
     * @param array $options Options (`pretty`, `sortKeys`, `fallback`).
     * @return string Chaîne JSON sérialisée.
     *
     * @example <caption>Exemple 1 : Sérialisation avec tri des clés</caption>
     * echo NJson::stringify(['z' => 1, 'a' => 2], ['sortKeys' => true]); // '{"a":2,"z":1}'
     *
     * @example <caption>Exemple 2 : Sérialisation indentée</caption>
     * echo NJson::stringify(['name' => 'NLib'], ['pretty' => true]);
     */
    public static function stringify(mixed $value, array $options = []): string
    {
        $fallback = isset($options['fallback']) && is_string($options['fallback']) ? $options['fallback'] : '';
        if ($value instanceof \Closure) {
            return $fallback;
        }

        $pretty = ($options['pretty'] ?? false) === true;
        $sortKeys = ($options['sortKeys'] ?? false) === true;
        $target = $sortKeys ? self::sortObjectKeys($value) : $value;

        $flags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;
        if ($pretty) {
            $flags |= JSON_PRETTY_PRINT;
        }

        try {
            $encoded = json_encode($target, $flags | JSON_THROW_ON_ERROR);
            return is_string($encoded) ? $encoded : $fallback;
        } catch (\Throwable) {
            return $fallback;
        }
    }

    /**
     * Formate une valeur ou chaîne JSON avec indentation.
     *
     * @param mixed $value Structure ou chaîne JSON à formater.
     * @return string JSON indenté.
     *
     * @example <caption>Exemple 1 : Indenter une chaîne JSON</caption>
     * echo NJson::prettify('{"id":1,"name":"NLib"}');
     *
     * @example <caption>Exemple 2 : Indenter un tableau</caption>
     * echo NJson::prettify(['a' => 1]);
     */
    public static function prettify(mixed $value): string
    {
        $parsed = is_string($value) ? self::parse($value, null) : $value;
        if ($parsed === null) {
            return '';
        }
        return self::stringify($parsed, ['pretty' => true]);
    }

    /**
     * Minifie une valeur ou chaîne JSON sur une seule ligne.
     *
     * @param mixed $value Chaîne JSON ou structure à compacter.
     * @return string Chaîne JSON compacte.
     *
     * @example <caption>Exemple 1 : Minifier une chaîne JSON</caption>
     * echo NJson::minify("{\n  \"a\": 1,\n  \"b\": 2\n}"); // '{"a":1,"b":2}'
     *
     * @example <caption>Exemple 2 : Minifier un tableau</caption>
     * echo NJson::minify(['x' => 10, 'y' => 20]); // '{"x":10,"y":20}'
     */
    public static function minify(mixed $value): string
    {
        $parsed = is_string($value) ? self::parse($value, null) : $value;
        if ($parsed === null) {
            return '';
        }
        return self::stringify($parsed, ['pretty' => false]);
    }

    /**
     * Crée une copie profonde d'une valeur JSON.
     *
     * @param mixed $value Donnée à cloner.
     * @return mixed Copie profonde.
     *
     * @example <caption>Exemple 1 : Cloner un tableau imbriqué</caption>
     * $copy = NJson::clone(['user' => ['name' => 'Neta']]);
     *
     * @example <caption>Exemple 2 : Cloner un objet stdClass</caption>
     * $copy = NJson::clone((object) ['id' => 1]);
     */
    public static function clone(mixed $value): mixed
    {
        if (!is_array($value) && !is_object($value)) {
            return $value;
        }
        if (is_object($value)) {
            $json = self::stringify($value);
            return $json !== '' ? self::parse($json) : clone $value;
        }
        return self::parse(self::stringify($value));
    }

    /**
     * Compare deux structures ou chaînes JSON en profondeur.
     *
     * @param mixed $a Première structure ou chaîne JSON.
     * @param mixed $b Seconde structure ou chaîne JSON.
     * @return bool `true` si les deux structures sont identiques, sinon `false`.
     *
     * @example <caption>Exemple 1 : Ordre des clés différent</caption>
     * var_dump(NJson::equals(['a' => 1, 'b' => ['x' => 2, 'y' => 3]], ['b' => ['y' => 3, 'x' => 2], 'a' => 1])); // true
     *
     * @example <caption>Exemple 2 : Chaîne JSON et tableau</caption>
     * var_dump(NJson::equals('{"id":10}', ['id' => 10])); // true
     */
    public static function equals(mixed $a, mixed $b): bool
    {
        $objA = is_string($a) ? self::parse($a, $a) : $a;
        $objB = is_string($b) ? self::parse($b, $b) : $b;
        $strA = self::stringify($objA, ['sortKeys' => true]);
        $strB = self::stringify($objB, ['sortKeys' => true]);
        return $strA !== '' && $strA === $strB;
    }

    /**
     * Fusionne profondément plusieurs tableaux associatifs dans un nouveau tableau.
     *
     * @param mixed ...$objects Tableaux associatifs à fusionner de gauche à droite.
     * @return array Nouveau tableau fusionné.
     *
     * @example <caption>Exemple 1 : Fusionner des configurations</caption>
     * $defaults = ['db' => ['host' => 'localhost', 'port' => 3306], 'debug' => false];
     * $custom = ['db' => ['port' => 5432], 'debug' => true];
     * print_r(NJson::merge($defaults, $custom));
     *
     * @example <caption>Exemple 2 : Fusionner trois tableaux</caption>
     * print_r(NJson::merge(['a' => 1], ['b' => 2], ['c' => 3])); // ['a' => 1, 'b' => 2, 'c' => 3]
     */
    public static function merge(mixed ...$objects): array
    {
        $result = [];
        foreach ($objects as $source) {
            if ($source instanceof \stdClass) {
                $source = get_object_vars($source);
            }
            if (!self::isPlainObject($source)) {
                continue;
            }
            foreach ($source as $key => $srcVal) {
                $dstVal = $result[$key] ?? null;
                if (self::isPlainObject($srcVal) && self::isPlainObject($dstVal)) {
                    $result[$key] = self::merge($dstVal, $srcVal);
                } else {
                    $result[$key] = self::clone($srcVal);
                }
            }
        }
        return $result;
    }

    /**
     * Lit une valeur dans un tableau, un objet ou une chaîne JSON par clé ou chemin.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou tableau de segments.
     * @param mixed $fallback Valeur retournée si le chemin est introuvable.
     * @return mixed Valeur trouvée ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Lecture dans un tableau</caption>
     * echo NJson::get(['a', 'b', 'c'], 1); // 'b'
     *
     * @example <caption>Exemple 2 : Clé littérale ou chemin imbriqué</caption>
     * $data = ['cle.cle.cle' => 'NLib', 'users' => [['name' => 'Ali'], ['name' => 'Neta']]];
     * echo NJson::get($data, ['users', 1, 'name']); // 'Neta'
     */
    public static function get(mixed $data, string|int|float|array $path, mixed $fallback = null): mixed
    {
        $root = is_string($data) ? self::parse($data, null) : $data;
        if (!is_array($root) && !is_object($root)) {
            return $fallback;
        }
        $keys = self::normalizePath($path);
        if ($keys === []) {
            return $fallback;
        }

        $current = $root;
        foreach ($keys as $k) {
            if (is_array($current)) {
                if (array_is_list($current)) {
                    if (preg_match('/^-?\d+$/', $k) !== 1) {
                        return $fallback;
                    }
                    $idx = (int) $k;
                    $resolvedIdx = $idx < 0 ? count($current) + $idx : $idx;
                    if ($resolvedIdx < 0 || $resolvedIdx >= count($current)) {
                        return $fallback;
                    }
                    $current = $current[$resolvedIdx];
                } else {
                    if (!array_key_exists($k, $current)) {
                        return $fallback;
                    }
                    $current = $current[$k];
                }
            } elseif (is_object($current)) {
                if (!property_exists($current, $k)) {
                    return $fallback;
                }
                $current = $current->$k;
            } else {
                return $fallback;
            }
        }

        return $current;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en nombre fini.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param int|float|null $fallback Valeur retournée si non numérique.
     * @return int|float|null Nombre valide ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un nombre</caption>
     * echo NJson::getNumber(['price' => '150.5'], 'price'); // 150.5
     *
     * @example <caption>Exemple 2 : Valeur non numérique</caption>
     * echo NJson::getNumber(['price' => 'abc'], 'price', 0); // 0
     */
    public static function getNumber(mixed $data, string|int|float|array $path, int|float|null $fallback = 0): int|float|null
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (is_int($val) || is_float($val)) {
            return is_finite((float) $val) ? $val : $fallback;
        }
        if (is_string($val) && trim($val) !== '' && is_numeric(trim($val))) {
            $num = (float) trim($val);
            return is_finite($num) ? $num : $fallback;
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en entier.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param int|null $fallback Valeur retournée si invalide.
     * @return int|null Nombre entier ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un entier</caption>
     * echo NJson::getInt(['user' => ['age' => '28']], ['user', 'age']); // 28
     *
     * @example <caption>Exemple 2 : Valeur par défaut</caption>
     * echo NJson::getInt([], 'inexistant', -1); // -1
     */
    public static function getInt(mixed $data, string|int|float|array $path, ?int $fallback = 0): ?int
    {
        $num = self::getNumber($data, $path, null);
        return $num === null ? $fallback : (int) $num;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en nombre décimal.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param float|null $fallback Valeur retournée si invalide.
     * @return float|null Nombre flottant ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Virgule décimale</caption>
     * echo NJson::getFloat(['item' => ['weight' => '12,75']], ['item', 'weight']); // 12.75
     *
     * @example <caption>Exemple 2 : Depuis un tableau</caption>
     * echo NJson::getFloat(['rates' => [1.5, 2.75]], ['rates', 1]); // 2.75
     */
    public static function getFloat(mixed $data, string|int|float|array $path, ?float $fallback = 0.0): ?float
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (is_int($val) || is_float($val)) {
            return is_finite((float) $val) ? (float) $val : $fallback;
        }
        if (is_string($val)) {
            $normalized = str_replace(',', '.', trim($val));
            if ($normalized !== '' && is_numeric($normalized)) {
                $parsed = (float) $normalized;
                return is_finite($parsed) ? $parsed : $fallback;
            }
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la retourne sous forme de chaîne.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param string $fallback Chaîne retournée par défaut.
     * @return string Chaîne obtenue ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer une chaîne</caption>
     * echo NJson::getString(['users' => ['Ali', 'Neta']], ['users', 1]); // 'Neta'
     *
     * @example <caption>Exemple 2 : Conversion ou valeur par défaut</caption>
     * echo NJson::getString(['code' => 226], 'code'); // '226'
     */
    public static function getString(mixed $data, string|int|float|array $path, string $fallback = ''): string
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (is_string($val)) {
            return $val;
        }
        if (is_int($val) || is_float($val)) {
            return (string) $val;
        }
        if (is_bool($val)) {
            return $val ? 'true' : 'false';
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en booléen.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param bool $fallback Booléen retourné par défaut.
     * @return bool Booléen obtenu ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Lire un booléen ou une chaîne reconnue</caption>
     * var_dump(NJson::getBoolean('{"debug":"oui"}', 'debug')); // true
     *
     * @example <caption>Exemple 2 : Valeur absente</caption>
     * var_dump(NJson::getBoolean([], 'absent', true)); // true
     */
    public static function getBoolean(mixed $data, string|int|float|array $path, bool $fallback = false): bool
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (is_bool($val)) {
            return $val;
        }
        if (is_int($val) || is_float($val)) {
            return $val == 1 ? true : ($val == 0 ? false : $fallback);
        }
        if (is_string($val)) {
            $norm = strtolower(trim($val));
            if (in_array($norm, ['true', '1', 'yes', 'oui', 'on', 'vrai'], true)) {
                return true;
            }
            if (in_array($norm, ['false', '0', 'no', 'non', 'off', 'faux'], true)) {
                return false;
            }
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la retourne si c'est un callable.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param callable|null $fallback Valeur retournée si la cible n'est pas callable.
     * @return callable|null Callable trouvé ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer une closure</caption>
     * $fn = NJson::getFunction(['onReady' => fn () => 'ok'], 'onReady');
     *
     * @example <caption>Exemple 2 : Valeur non callable</caption>
     * var_dump(NJson::getFunction(['onReady' => 'invalid'], 'onReady')); // null
     */
    public static function getFunction(mixed $data, string|int|float|array $path, ?callable $fallback = null): ?callable
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (!is_string($val) && is_callable($val)) {
            return $val;
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et retourne un tableau.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param array $fallback Tableau retourné par défaut.
     * @return array Tableau trouvé ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un tableau</caption>
     * print_r(NJson::getArray(['group' => ['roles' => ['admin', 'user']]], ['group', 'roles']));
     *
     * @example <caption>Exemple 2 : Valeur non-tableau</caption>
     * print_r(NJson::getArray(['group' => ['roles' => 'admin']], ['group', 'roles'])); // []
     */
    public static function getArray(mixed $data, string|int|float|array $path, array $fallback = []): array
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if (is_array($val)) {
            return $val;
        }
        if (is_string($val)) {
            $parsed = self::parse($val, null);
            if (is_array($parsed)) {
                return $parsed;
            }
        }
        return $fallback;
    }

    /**
     * Lit une valeur à un chemin donné et retourne un objet simple (tableau associatif).
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param array|null $fallback Tableau associatif retourné par défaut.
     * @return array|null Tableau trouvé ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un sous-objet</caption>
     * print_r(NJson::getObject(['users' => [['id' => 1, 'name' => 'Neta']]], ['users', 0]));
     *
     * @example <caption>Exemple 2 : Chemin invalide</caption>
     * print_r(NJson::getObject(['users' => []], ['users', 5])); // []
     */
    public static function getObject(mixed $data, string|int|float|array $path, ?array $fallback = []): ?array
    {
        $sentinel = new \stdClass();
        $val = self::get($data, $path, $sentinel);
        if ($val === $sentinel) {
            return $fallback;
        }
        if ($val instanceof \stdClass) {
            return get_object_vars($val);
        }
        if (self::isPlainObject($val)) {
            return $val;
        }
        if (is_string($val)) {
            $parsed = self::parse($val, null);
            if (self::isPlainObject($parsed)) {
                return $parsed;
            }
        }
        return $fallback;
    }

    /**
     * Vérifie si une clé, un index ou un chemin existe dans une structure JSON.
     *
     * @param mixed $data Source de données.
     * @param string|int|float|array $path Clé, index ou chemin à vérifier.
     * @return bool `true` si la cible existe, sinon `false`.
     *
     * @example <caption>Exemple 1 : Clé ou chemin existant</caption>
     * var_dump(NJson::has(['cle.cle.cle' => 42], 'cle.cle.cle')); // true
     *
     * @example <caption>Exemple 2 : Index hors limites</caption>
     * var_dump(NJson::has(['a', 'b'], 5)); // false
     */
    public static function has(mixed $data, string|int|float|array $path): bool
    {
        $sentinel = new \stdClass();
        return self::get($data, $path, $sentinel) !== $sentinel;
    }

    /**
     * Définit une valeur à une clé, un index ou un chemin dans un tableau ou objet.
     *
     * @param array|object $data Tableau ou objet cible (modifié par référence).
     * @param string|int|float|array $path Clé, index ou chemin.
     * @param mixed $value Valeur à assigner.
     * @return array|object Structure `$data` mise à jour.
     *
     * @example <caption>Exemple 1 : Modifier un tableau</caption>
     * $arr = ['a', 'b'];
     * NJson::set($arr, 1, 'B');
     *
     * @example <caption>Exemple 2 : Chemin imbriqué</caption>
     * $obj = [];
     * NJson::set($obj, ['user', 'settings', 'theme'], 'dark');
     */
    public static function set(array|object &$data, string|int|float|array $path, mixed $value): array|object
    {
        $keys = self::normalizePath($path);
        if ($keys === []) {
            return $data;
        }

        $current = &$data;
        $lastIdx = count($keys) - 1;
        for ($i = 0; $i < $lastIdx; $i++) {
            $key = $keys[$i];
            if (is_array($current)) {
                $targetKey = (preg_match('/^\d+$/', $key) === 1 && ($current === [] || array_is_list($current)))
                    ? (int) $key
                    : $key;
                if (!isset($current[$targetKey]) || (!is_array($current[$targetKey]) && !is_object($current[$targetKey]))) {
                    $current[$targetKey] = [];
                }
                $current = &$current[$targetKey];
            } elseif (is_object($current)) {
                if (!isset($current->$key) || (!is_array($current->$key) && !is_object($current->$key))) {
                    $current->$key = [];
                }
                $current = &$current->$key;
            }
        }

        $lastKey = $keys[$lastIdx];
        if (is_array($current)) {
            $targetLastKey = (preg_match('/^\d+$/', $lastKey) === 1 && ($current === [] || array_is_list($current)))
                ? (int) $lastKey
                : $lastKey;
            $current[$targetLastKey] = $value;
        } elseif (is_object($current)) {
            $current->$lastKey = $value;
        }

        return $data;
    }

    /**
     * Supprime une propriété ou un élément à une clé, un index ou un chemin.
     *
     * @param array|object $data Tableau ou objet cible (modifié par référence).
     * @param string|int|float|array $path Clé, index ou chemin.
     * @return bool `true` si la suppression a réussi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Supprimer un index dans un tableau</caption>
     * $list = ['a', 'b', 'c'];
     * var_dump(NJson::remove($list, 1)); // true
     *
     * @example <caption>Exemple 2 : Supprimer une clé imbriquée</caption>
     * $data = ['user' => ['Ali', 'Neta', 'Marc']];
     * var_dump(NJson::remove($data, ['user', 1])); // true
     */
    public static function remove(array|object &$data, string|int|float|array $path): bool
    {
        $keys = self::normalizePath($path);
        if ($keys === []) {
            return false;
        }

        $current = &$data;
        $lastIdx = count($keys) - 1;
        for ($i = 0; $i < $lastIdx; $i++) {
            $k = $keys[$i];
            if (is_array($current)) {
                $targetKey = (preg_match('/^\d+$/', $k) === 1 && array_is_list($current)) ? (int) $k : $k;
                if (!array_key_exists($targetKey, $current)) {
                    return false;
                }
                $current = &$current[$targetKey];
            } elseif (is_object($current)) {
                if (!property_exists($current, $k)) {
                    return false;
                }
                $current = &$current->$k;
            } else {
                return false;
            }
        }

        $lastKey = $keys[$lastIdx];
        if (is_array($current)) {
            if (array_is_list($current) && preg_match('/^-?\d+$/', $lastKey) === 1) {
                $idx = (int) $lastKey;
                $resolvedIdx = $idx < 0 ? count($current) + $idx : $idx;
                if ($resolvedIdx >= 0 && $resolvedIdx < count($current)) {
                    array_splice($current, $resolvedIdx, 1);
                    return true;
                }
                return false;
            }
            if (array_key_exists($lastKey, $current)) {
                unset($current[$lastKey]);
                return true;
            }
            return false;
        }
        if (is_object($current) && property_exists($current, $lastKey)) {
            unset($current->$lastKey);
            return true;
        }
        return false;
    }

    /**
     * Extrait un nouveau tableau associatif ne contenant que les clés spécifiées.
     *
     * @param mixed $obj Tableau associatif ou objet source.
     * @param string[] $keys Clés à conserver.
     * @return array Nouveau tableau filtré.
     *
     * @example <caption>Exemple 1 : Conserver id et name</caption>
     * $user = ['id' => 1, 'name' => 'Neta', 'password' => '123'];
     * print_r(NJson::pick($user, ['id', 'name'])); // ['id' => 1, 'name' => 'Neta']
     *
     * @example <caption>Exemple 2 : Source invalide</caption>
     * print_r(NJson::pick(null, ['id'])); // []
     */
    public static function pick(mixed $obj, array $keys = []): array
    {
        if ($obj instanceof \stdClass) {
            $obj = get_object_vars($obj);
        }
        if (!self::isPlainObject($obj)) {
            return [];
        }
        $out = [];
        foreach ($keys as $k) {
            if ((is_string($k) || is_int($k)) && array_key_exists($k, $obj)) {
                $out[$k] = $obj[$k];
            }
        }
        return $out;
    }

    /**
     * Retourne une copie du tableau associatif sans les clés spécifiées.
     *
     * @param mixed $obj Tableau associatif ou objet source.
     * @param string[]|string $keysToOmit Clés à exclure.
     * @return array Nouveau tableau sans les clés exclues.
     *
     * @example <caption>Exemple 1 : Exclure des champs sensibles</caption>
     * $user = ['id' => 1, 'name' => 'Neta', 'password' => 'secret'];
     * print_r(NJson::omit($user, ['password'])); // ['id' => 1, 'name' => 'Neta']
     *
     * @example <caption>Exemple 2 : Aucune clé exclue</caption>
     * print_r(NJson::omit(['a' => 1], [])); // ['a' => 1]
     */
    public static function omit(mixed $obj, array|string $keysToOmit = []): array
    {
        if ($obj instanceof \stdClass) {
            $obj = get_object_vars($obj);
        }
        if (!self::isPlainObject($obj)) {
            return [];
        }
        $excluded = is_array($keysToOmit) ? $keysToOmit : [$keysToOmit];
        $out = [];
        foreach ($obj as $k => $v) {
            if (!in_array($k, $excluded, true)) {
                $out[$k] = $v;
            }
        }
        return $out;
    }

    /**
     * Aplatit un tableau associatif imbriqué en un tableau à un seul niveau.
     *
     * @param mixed $obj Tableau associatif à aplatir.
     * @param string $separator Séparateur de clés.
     * @param string $prefix Préfixe initial.
     * @return array<string, mixed> Tableau aplati.
     *
     * @example <caption>Exemple 1 : Aplatir une configuration</caption>
     * print_r(NJson::flatten(['db' => ['host' => 'localhost', 'port' => 3306]]));
     *
     * @example <caption>Exemple 2 : Séparateur personnalisé</caption>
     * print_r(NJson::flatten(['app' => ['env' => 'prod']], '_'));
     */
    public static function flatten(mixed $obj, string $separator = '.', string $prefix = ''): array
    {
        if ($obj instanceof \stdClass) {
            $obj = get_object_vars($obj);
        }
        if (!self::isPlainObject($obj)) {
            return [];
        }
        $result = [];
        foreach ($obj as $key => $val) {
            $newKey = $prefix !== '' ? $prefix . $separator . $key : (string) $key;
            if (self::isPlainObject($val) && count($val) > 0) {
                foreach (self::flatten($val, $separator, $newKey) as $flatK => $flatV) {
                    $result[$flatK] = $flatV;
                }
            } else {
                $result[$newKey] = $val;
            }
        }
        return $result;
    }

    /**
     * Reconstruit un tableau associatif imbriqué à partir d'un tableau aplati.
     *
     * @param mixed $flatObj Tableau aplati.
     * @param string $separator Séparateur utilisé dans les clés.
     * @return array Tableau imbriqué reconstruit.
     *
     * @example <caption>Exemple 1 : Reconstruire une configuration</caption>
     * print_r(NJson::unflatten(['db.host' => 'localhost', 'db.port' => 3306]));
     *
     * @example <caption>Exemple 2 : Séparateur personnalisé</caption>
     * print_r(NJson::unflatten(['app_env' => 'prod'], '_'));
     */
    public static function unflatten(mixed $flatObj, string $separator = '.'): array
    {
        if ($flatObj instanceof \stdClass) {
            $flatObj = get_object_vars($flatObj);
        }
        if (!self::isPlainObject($flatObj)) {
            return [];
        }
        $result = [];
        foreach ($flatObj as $flatKey => $val) {
            $parts = $separator !== '' ? explode($separator, (string) $flatKey) : [(string) $flatKey];
            self::set($result, $parts, $val);
        }
        return $result;
    }

    /**
     * Parcourt les entrées d'un tableau, d'un objet ou d'une chaîne JSON.
     *
     * @param mixed $data Structure à parcourir.
     * @param callable $callback Fonction `fn($value, $keyOrIndex, $source): mixed` (arrête si `false`).
     * @return bool `true` si le parcours a été exécuté, sinon `false`.
     *
     * @example <caption>Exemple 1 : Parcourir un tableau</caption>
     * NJson::forEach(['a', 'b', 'c'], static function ($val, $idx): void { echo "$idx:$val "; });
     *
     * @example <caption>Exemple 2 : Arrêt anticipé sur un objet</caption>
     * NJson::forEach(['host' => 'localhost', 'port' => 3306], static fn ($v, $k) => $k !== 'port');
     */
    public static function forEach(mixed $data, callable $callback): bool
    {
        if ($data === null) {
            return false;
        }
        $target = is_string($data) ? self::parse($data, null) : $data;
        if (!is_array($target) && !is_object($target)) {
            return false;
        }
        $iterable = is_object($target) ? get_object_vars($target) : $target;
        foreach ($iterable as $key => $val) {
            if ($callback($val, $key, $target) === false) {
                break;
            }
        }
        return true;
    }
}
