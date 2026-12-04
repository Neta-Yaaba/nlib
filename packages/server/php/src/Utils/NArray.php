<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de gestion, transformation et filtrage de tableaux.
 *
 * @example <caption>Exemple 1 : Accès, dédoublonnage et nettoyage</caption>
 * var_dump(NArray::get(['a', 'b', 'c'], -1));          // 'c'
 * print_r(NArray::unique([1, 2, 2, 3, 1]));           // [1, 2, 3]
 * print_r(NArray::compact([0, 1, null, '', 'NLib'])); // [0, 1, 'NLib']
 *
 * @example <caption>Exemple 2 : Extraction, tri et pagination</caption>
 * $users = [['id' => 1, 'name' => 'Neta'], ['id' => 2, 'name' => 'Ali']];
 * print_r(NArray::pluck($users, 'name'));             // ['Neta', 'Ali']
 * print_r(NArray::paginate([10, 20, 30, 40, 50], 2, 2));
 */
class NArray
{
    /**
     * Vérifie si un élément (tableau associatif ou objet) possède une clé ou propriété.
     *
     * @param mixed $item Élément à inspecter.
     * @param string $key Nom de la clé ou propriété.
     * @return bool `true` si la clé/propriété existe.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::hasField(['id' => 1], 'id') -> true
     *
     * @example <caption>Exemple 2 : Objet stdClass</caption>
     * // Interne : self::hasField((object) ['id' => 1], 'id') -> true
     */
    private static function hasField(mixed $item, string $key): bool
    {
        if (is_array($item)) {
            return array_key_exists($key, $item);
        }
        if (is_object($item)) {
            return property_exists($item, $key);
        }
        return false;
    }

    /**
     * Lit une clé ou propriété sur un tableau associatif ou un objet.
     *
     * @param mixed $item Élément source.
     * @param string $key Nom de la clé ou propriété.
     * @param mixed $default Valeur par défaut si absente.
     * @return mixed Valeur lue ou `$default`.
     *
     * @example <caption>Exemple 1 : Lecture sur tableau associatif</caption>
     * // Interne : self::readField(['name' => 'Neta'], 'name') -> 'Neta'
     *
     * @example <caption>Exemple 2 : Valeur absente</caption>
     * // Interne : self::readField(['name' => 'Neta'], 'age', 0) -> 0
     */
    private static function readField(mixed $item, string $key, mixed $default = null): mixed
    {
        if (is_array($item) && array_key_exists($key, $item)) {
            return $item[$key];
        }
        if (is_object($item) && property_exists($item, $key)) {
            return $item->$key;
        }
        return $default;
    }

    /**
     * Sérialise une valeur pour comparaison ou dédoublonnage strict.
     *
     * @param mixed $item Valeur à sérialiser.
     * @return string Représentation unique typée.
     *
     * @example <caption>Exemple 1 : Valeur scalaire</caption>
     * // Interne : self::serializeItem(1) -> 'i:1'
     *
     * @example <caption>Exemple 2 : Tableau ou objet</caption>
     * // Interne : self::serializeItem(['a' => 1]) -> 'j:{"a":1}'
     */
    private static function serializeItem(mixed $item): string
    {
        if ($item === null) {
            return 'n:null';
        }
        if (is_bool($item)) {
            return 'b:' . ($item ? '1' : '0');
        }
        if (is_int($item)) {
            return 'i:' . $item;
        }
        if (is_float($item)) {
            return is_nan($item) ? 'f:NaN' : 'f:' . $item;
        }
        if (is_string($item)) {
            return 's:' . $item;
        }
        return 'j:' . json_encode($item);
    }

    /**
     * Vérifie si une valeur est un tableau.
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est un tableau, sinon `false`.
     *
     * @example <caption>Exemple 1 : Tableau valide</caption>
     * var_dump(NArray::isArray([1, 2, 3])); // true
     *
     * @example <caption>Exemple 2 : Chaîne ou null</caption>
     * var_dump(NArray::isArray('texte')); // false
     */
    public static function isArray(mixed $value): bool
    {
        return is_array($value);
    }

    /**
     * Vérifie si un tableau est vide ou invalide.
     *
     * @param mixed $list Tableau à vérifier.
     * @return bool `true` si le tableau est vide ou invalide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Tableau vide ou null</caption>
     * var_dump(NArray::isEmpty([])); // true
     * var_dump(NArray::isEmpty(null)); // true
     *
     * @example <caption>Exemple 2 : Tableau non vide</caption>
     * var_dump(NArray::isEmpty([1])); // false
     */
    public static function isEmpty(mixed $list): bool
    {
        return !is_array($list) || count($list) === 0;
    }

    /**
     * Retourne le nombre d'éléments d'un tableau, avec prédicat optionnel.
     *
     * @param mixed $list Tableau à mesurer.
     * @param callable|null $predicate Fonction de filtrage `fn($item, $index): bool`.
     * @return int Nombre d'éléments correspondants.
     *
     * @example <caption>Exemple 1 : Taille d'un tableau</caption>
     * echo NArray::size(['a', 'b', 'c']); // 3
     *
     * @example <caption>Exemple 2 : Compter avec une condition</caption>
     * echo NArray::size([10, 25, 30, 5], fn ($n) => $n >= 20); // 2
     */
    public static function size(mixed $list, ?callable $predicate = null): int
    {
        if (!is_array($list)) {
            return 0;
        }
        if ($predicate !== null) {
            $total = 0;
            foreach ($list as $index => $item) {
                if ($predicate($item, $index)) {
                    $total++;
                }
            }
            return $total;
        }
        return count($list);
    }

    /**
     * Alias de `size()` retournant le nombre d'éléments d'un tableau.
     *
     * @param mixed $list Tableau à compter.
     * @param callable|null $predicate Fonction de filtrage `fn($item, $index): bool`.
     * @return int Nombre d'éléments.
     *
     * @example <caption>Exemple 1 : Compter tous les éléments</caption>
     * echo NArray::count([1, 2, 3, 4]); // 4
     *
     * @example <caption>Exemple 2 : Compter les éléments actifs</caption>
     * $users = [['active' => true], ['active' => false], ['active' => true]];
     * echo NArray::count($users, fn ($u) => $u['active']); // 2
     */
    public static function count(mixed $list, ?callable $predicate = null): int
    {
        return self::size($list, $predicate);
    }

    /**
     * Convertit une valeur en tableau.
     *
     * @param mixed $value Valeur à convertir.
     * @return array Tableau résultant.
     *
     * @example <caption>Exemple 1 : Envelopper une valeur ou copier un tableau</caption>
     * print_r(NArray::toArray('NLib')); // ['NLib']
     * print_r(NArray::toArray([1, 2])); // [1, 2]
     *
     * @example <caption>Exemple 2 : Convertir null ou un Traversable</caption>
     * print_r(NArray::toArray(null)); // []
     * print_r(NArray::toArray(new ArrayObject(['a', 'b']))); // ['a', 'b']
     */
    public static function toArray(mixed $value): array
    {
        if ($value === null) {
            return [];
        }
        if (is_array($value)) {
            return $value;
        }
        if ($value instanceof \Traversable) {
            return iterator_to_array($value);
        }
        return [$value];
    }

    /**
     * Compare deux tableaux élément par élément.
     *
     * @param mixed $listA Premier tableau.
     * @param mixed $listB Second tableau.
     * @param bool $ignoreOrder Ignore l'ordre des éléments si `true`.
     * @return bool `true` si les deux tableaux sont égaux, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison dans l'ordre</caption>
     * var_dump(NArray::equals([1, 2, 3], [1, 2, 3])); // true
     * var_dump(NArray::equals([1, 2, 3], [3, 2, 1])); // false
     *
     * @example <caption>Exemple 2 : Comparaison sans tenir compte de l'ordre</caption>
     * var_dump(NArray::equals([1, 2, 3], [3, 2, 1], true)); // true
     */
    public static function equals(mixed $listA, mixed $listB, bool $ignoreOrder = false): bool
    {
        if (!is_array($listA) || !is_array($listB) || count($listA) !== count($listB)) {
            return false;
        }
        if ($ignoreOrder) {
            $sortedA = array_map([self::class, 'serializeItem'], array_values($listA));
            $sortedB = array_map([self::class, 'serializeItem'], array_values($listB));
            sort($sortedA, SORT_STRING);
            sort($sortedB, SORT_STRING);
            return $sortedA === $sortedB;
        }

        $valsA = array_values($listA);
        $valsB = array_values($listB);
        $len = count($valsA);
        for ($i = 0; $i < $len; $i++) {
            if ($valsA[$i] !== $valsB[$i] && self::serializeItem($valsA[$i]) !== self::serializeItem($valsB[$i])) {
                return false;
            }
        }
        return true;
    }

    /**
     * Vérifie si un tableau contient une valeur ou un élément correspondant à une clé.
     *
     * @param mixed $list Tableau dans lequel chercher.
     * @param mixed $target Valeur recherchée.
     * @param string|null $key Clé/propriété d'élément optionnelle.
     * @return bool `true` si l'élément est présent, sinon `false`.
     *
     * @example <caption>Exemple 1 : Rechercher une valeur</caption>
     * var_dump(NArray::contains(['js', 'php', 'node'], 'php')); // true
     *
     * @example <caption>Exemple 2 : Rechercher par clé</caption>
     * $users = [['id' => 1, 'name' => 'Neta'], ['id' => 2, 'name' => 'Ali']];
     * var_dump(NArray::contains($users, 'Neta', 'name')); // true
     */
    public static function contains(mixed $list, mixed $target, ?string $key = null): bool
    {
        if (!is_array($list)) {
            return false;
        }
        if ($key !== null && $key !== '') {
            foreach ($list as $item) {
                if (self::hasField($item, $key) && self::readField($item, $key) === $target) {
                    return true;
                }
            }
            return false;
        }
        return in_array($target, $list, true);
    }

    /**
     * Retourne l'élément situé à l'index spécifié, ou `$fallback` s'il est hors limites.
     *
     * @param mixed $list Tableau source.
     * @param int|float|string $index Index positif ou négatif.
     * @param mixed $fallback Valeur par défaut si l'index est hors limites.
     * @return mixed Élément trouvé ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Index positif et négatif</caption>
     * echo NArray::get(['a', 'b', 'c'], 0);  // 'a'
     * echo NArray::get(['a', 'b', 'c'], -1); // 'c'
     *
     * @example <caption>Exemple 2 : Index hors limites avec repli</caption>
     * echo NArray::get(['a', 'b'], 10, 'aucun'); // 'aucun'
     */
    public static function get(mixed $list, int|float|string $index, mixed $fallback = null): mixed
    {
        if (!is_array($list) || count($list) === 0) {
            return $fallback;
        }
        if (!is_int($index) && !(is_numeric($index) && (float) $index == (int) $index)) {
            return $fallback;
        }
        $values = array_values($list);
        $len = count($values);
        $idx = (int) $index;
        $resolved = $idx < 0 ? $len + $idx : $idx;

        if ($resolved < 0 || $resolved >= $len) {
            return $fallback;
        }
        return $values[$resolved];
    }

    /**
     * Retourne le premier élément ou les `$count` premiers éléments d'un tableau.
     *
     * @param mixed $list Tableau source.
     * @param int $count Nombre d'éléments à récupérer.
     * @return mixed Premier élément ou tableau des premiers éléments.
     *
     * @example <caption>Exemple 1 : Premier élément</caption>
     * echo NArray::first([10, 20, 30]); // 10
     *
     * @example <caption>Exemple 2 : Plusieurs éléments</caption>
     * print_r(NArray::first([10, 20, 30], 2)); // [10, 20]
     */
    public static function first(mixed $list, int $count = 1): mixed
    {
        if (!is_array($list) || count($list) === 0) {
            return $count === 1 ? null : [];
        }
        $values = array_values($list);
        if ($count === 1) {
            return $values[0];
        }
        return array_slice($values, 0, max(0, $count));
    }

    /**
     * Retourne le dernier élément ou les `$count` derniers éléments d'un tableau.
     *
     * @param mixed $list Tableau source.
     * @param int $count Nombre d'éléments à récupérer.
     * @return mixed Dernier élément ou tableau des derniers éléments.
     *
     * @example <caption>Exemple 1 : Dernier élément</caption>
     * echo NArray::last([10, 20, 30]); // 30
     *
     * @example <caption>Exemple 2 : Plusieurs éléments</caption>
     * print_r(NArray::last([10, 20, 30], 2)); // [20, 30]
     */
    public static function last(mixed $list, int $count = 1): mixed
    {
        if (!is_array($list) || count($list) === 0) {
            return $count === 1 ? null : [];
        }
        $values = array_values($list);
        if ($count === 1) {
            return $values[count($values) - 1];
        }
        $n = max(0, $count);
        return $n === 0 ? [] : array_slice($values, -$n);
    }

    /**
     * Insère un ou plusieurs éléments à l'index spécifié dans une copie du tableau.
     *
     * @param mixed $list Tableau original.
     * @param int|float $index Position d'insertion.
     * @param mixed ...$items Éléments à insérer.
     * @return array Nouveau tableau avec les éléments insérés.
     *
     * @example <caption>Exemple 1 : Insérer au milieu d'un tableau</caption>
     * print_r(NArray::insertAt(['a', 'c'], 1, 'b')); // ['a', 'b', 'c']
     *
     * @example <caption>Exemple 2 : Insérer plusieurs éléments</caption>
     * print_r(NArray::insertAt([1, 4], 1, 2, 3)); // [1, 2, 3, 4]
     */
    public static function insertAt(mixed $list, int|float $index, mixed ...$items): array
    {
        if (!is_array($list)) {
            return $items;
        }
        $copy = array_values($list);
        $idx = max(0, min(count($copy), (int) $index));
        array_splice($copy, $idx, 0, $items);
        return $copy;
    }

    /**
     * Supprime l'élément situé à l'index spécifié dans une copie du tableau.
     *
     * @param mixed $list Tableau original.
     * @param int|float $index Index positif ou négatif à supprimer.
     * @return array Nouveau tableau sans l'élément.
     *
     * @example <caption>Exemple 1 : Supprimer à l'index 1</caption>
     * print_r(NArray::removeAt(['a', 'b', 'c'], 1)); // ['a', 'c']
     *
     * @example <caption>Exemple 2 : Supprimer le dernier élément</caption>
     * print_r(NArray::removeAt(['a', 'b', 'c'], -1)); // ['a', 'b']
     */
    public static function removeAt(mixed $list, int|float $index): array
    {
        if (!is_array($list) || count($list) === 0) {
            return [];
        }
        $copy = array_values($list);
        if ((float) $index != (int) $index) {
            return $copy;
        }
        $idx = (int) $index;
        $resolved = $idx < 0 ? count($copy) + $idx : $idx;
        if ($resolved >= 0 && $resolved < count($copy)) {
            array_splice($copy, $resolved, 1);
        }
        return $copy;
    }

    /**
     * Supprime toutes les occurrences d'une valeur ou d'un élément correspondant à une clé.
     *
     * @param mixed $list Tableau original.
     * @param mixed $valueToRemove Valeur à supprimer.
     * @param string|null $key Clé/propriété optionnelle.
     * @return array Nouveau tableau filtré.
     *
     * @example <caption>Exemple 1 : Supprimer une valeur</caption>
     * print_r(NArray::removeValue([1, 2, 3, 2], 2)); // [1, 3]
     *
     * @example <caption>Exemple 2 : Supprimer par clé</caption>
     * $items = [['id' => 1], ['id' => 2], ['id' => 3]];
     * print_r(NArray::removeValue($items, 2, 'id')); // [['id' => 1], ['id' => 3]]
     */
    public static function removeValue(mixed $list, mixed $valueToRemove, ?string $key = null): array
    {
        if (!is_array($list)) {
            return [];
        }
        if ($key !== null && $key !== '') {
            return array_values(array_filter(
                $list,
                static fn (mixed $item): bool => !(self::hasField($item, $key) && self::readField($item, $key) === $valueToRemove)
            ));
        }
        return array_values(array_filter(
            $list,
            static fn (mixed $item): bool => $item !== $valueToRemove
        ));
    }

    /**
     * Supprime les valeurs vides d'un tableau (`null`, `NAN`, `''`).
     *
     * @param mixed $list Tableau à nettoyer.
     * @param bool $removeFalsy Retire également `0` et `false` si `true`.
     * @return array Tableau nettoyé.
     *
     * @example <caption>Exemple 1 : Nettoyage standard</caption>
     * print_r(NArray::compact([0, false, null, '', 'NLib'])); // [0, false, 'NLib']
     *
     * @example <caption>Exemple 2 : Retirer toutes les valeurs falsy</caption>
     * print_r(NArray::compact([0, false, null, 'NLib'], true)); // ['NLib']
     */
    public static function compact(mixed $list, bool $removeFalsy = false): array
    {
        if (!is_array($list)) {
            return [];
        }
        if ($removeFalsy) {
            return array_values(array_filter($list, static fn (mixed $item): bool => (bool) $item));
        }
        return array_values(array_filter(
            $list,
            static fn (mixed $item): bool => $item !== null && $item !== '' && !(is_float($item) && is_nan($item))
        ));
    }

    /**
     * Élimine les doublons d'un tableau, éventuellement selon une clé ou une fonction.
     *
     * @param mixed $list Tableau à dédoublonner.
     * @param string|callable|null $key Propriété ou fonction de sélection de clé unique.
     * @return array Nouveau tableau sans doublons.
     *
     * @example <caption>Exemple 1 : Valeurs primitives</caption>
     * print_r(NArray::unique([1, 2, 2, 3, 1, 4])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Éléments par clé</caption>
     * $users = [['id' => 1, 'name' => 'A'], ['id' => 1, 'name' => 'A bis'], ['id' => 2, 'name' => 'B']];
     * print_r(NArray::unique($users, 'id'));
     */
    public static function unique(mixed $list, string|callable|null $key = null): array
    {
        if (!is_array($list)) {
            return [];
        }
        $seen = [];
        $result = [];
        $isCallback = $key !== null && !is_string($key) && is_callable($key);

        foreach ($list as $item) {
            if ($key === null || $key === '') {
                $identifier = self::serializeItem($item);
            } elseif ($isCallback) {
                $identifier = self::serializeItem($key($item));
            } else {
                $identifier = self::serializeItem(self::hasField($item, (string) $key) ? self::readField($item, (string) $key) : $item);
            }

            if (!isset($seen[$identifier])) {
                $seen[$identifier] = true;
                $result[] = $item;
            }
        }
        return $result;
    }

    /**
     * Aplatit un tableau imbriqué jusqu'à la profondeur spécifiée.
     *
     * @param mixed $list Tableau à aplatir.
     * @param int|float $depth Profondeur d'aplatissement (`INF` par défaut).
     * @return array Tableau aplati.
     *
     * @example <caption>Exemple 1 : Aplatissement complet</caption>
     * print_r(NArray::flatten([1, [2, [3, [4]]]])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Aplatissement sur un niveau</caption>
     * print_r(NArray::flatten([1, [2, [3]]], 1)); // [1, 2, [3]]
     */
    public static function flatten(mixed $list, int|float $depth = INF): array
    {
        if (!is_array($list)) {
            return [];
        }
        $result = [];
        foreach ($list as $item) {
            if (is_array($item) && $depth > 0) {
                $nextDepth = is_infinite((float) $depth) ? INF : ($depth - 1);
                foreach (self::flatten($item, $nextDepth) as $sub) {
                    $result[] = $sub;
                }
            } else {
                $result[] = $item;
            }
        }
        return $result;
    }

    /**
     * Extrait les valeurs d'une propriété donnée sur chaque élément d'un tableau.
     *
     * @param mixed $list Tableau d'éléments.
     * @param string $key Nom de la propriété à extraire.
     * @return array Tableau des valeurs extraites.
     *
     * @example <caption>Exemple 1 : Extraire des identifiants</caption>
     * $rows = [['id' => 10, 'code' => 'A'], ['id' => 20, 'code' => 'B']];
     * print_r(NArray::pluck($rows, 'id')); // [10, 20]
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * print_r(NArray::pluck([], 'id')); // []
     */
    public static function pluck(mixed $list, string $key): array
    {
        if (!is_array($list) || $key === '') {
            return [];
        }
        $out = [];
        foreach ($list as $item) {
            if (self::hasField($item, $key)) {
                $out[] = self::readField($item, $key);
            }
        }
        return $out;
    }

    /**
     * Regroupe les éléments d'un tableau selon une clé ou une fonction.
     *
     * @param mixed $list Tableau à regrouper.
     * @param string|callable $keyOrFn Nom de propriété ou fonction de regroupement.
     * @return array<string, array> Dictionnaire des groupes.
     *
     * @example <caption>Exemple 1 : Regrouper par rôle</caption>
     * $users = [['name' => 'Neta', 'role' => 'admin'], ['name' => 'Ali', 'role' => 'user']];
     * print_r(NArray::groupBy($users, 'role'));
     *
     * @example <caption>Exemple 2 : Regrouper avec une fonction</caption>
     * print_r(NArray::groupBy([1, 2, 3, 4], fn ($n) => $n % 2 === 0 ? 'even' : 'odd'));
     */
    public static function groupBy(mixed $list, string|callable $keyOrFn): array
    {
        if (!is_array($list)) {
            return [];
        }
        $groups = [];
        $isCallback = !is_string($keyOrFn) && is_callable($keyOrFn);

        foreach ($list as $index => $item) {
            if ($isCallback) {
                $rawKey = $keyOrFn($item, $index);
            } elseif (is_array($item) || is_object($item)) {
                $rawKey = self::readField($item, (string) $keyOrFn, 'undefined');
            } else {
                $rawKey = $item;
            }
            $groupKey = $rawKey === null ? 'undefined' : (string) $rawKey;
            $groups[$groupKey][] = $item;
        }
        return $groups;
    }

    /**
     * Indexe un tableau d'éléments dans un dictionnaire selon une clé.
     *
     * @param mixed $list Tableau d'éléments.
     * @param string $key Propriété servant de clé.
     * @return array<string, mixed> Dictionnaire indexé par `$key`.
     *
     * @example <caption>Exemple 1 : Indexer par ID</caption>
     * $users = [['id' => 10, 'name' => 'Neta'], ['id' => 20, 'name' => 'Ali']];
     * print_r(NArray::keyBy($users, 'id'));
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * print_r(NArray::keyBy([], 'id')); // []
     */
    public static function keyBy(mixed $list, string $key): array
    {
        if (!is_array($list) || $key === '') {
            return [];
        }
        $map = [];
        foreach ($list as $item) {
            if (self::hasField($item, $key)) {
                $map[(string) self::readField($item, $key)] = $item;
            }
        }
        return $map;
    }

    /**
     * Retourne une copie triée d'un tableau selon une clé ou une fonction.
     *
     * @param mixed $list Tableau à trier.
     * @param string|callable|null $keyOrFn Clé ou fonction de tri.
     * @param string $order Ordre de tri (`'asc'` ou `'desc'`).
     * @return array Nouveau tableau trié.
     *
     * @example <caption>Exemple 1 : Trier des nombres</caption>
     * print_r(NArray::sortBy([30, 10, 20])); // [10, 20, 30]
     *
     * @example <caption>Exemple 2 : Trier des éléments par propriété</caption>
     * $items = [['price' => 50], ['price' => 10], ['price' => 30]];
     * print_r(NArray::sortBy($items, 'price', 'desc'));
     */
    public static function sortBy(mixed $list, string|callable|null $keyOrFn = null, string $order = 'asc'): array
    {
        if (!is_array($list)) {
            return [];
        }
        $direction = strtolower($order) === 'desc' ? -1 : 1;
        $copy = array_values($list);
        $isCallback = $keyOrFn !== null && !is_string($keyOrFn) && is_callable($keyOrFn);

        usort($copy, static function (mixed $a, mixed $b) use ($keyOrFn, $isCallback, $direction): int {
            $valA = $isCallback
                ? $keyOrFn($a)
                : (is_string($keyOrFn) && (is_array($a) || is_object($a)) ? self::readField($a, $keyOrFn) : $a);
            $valB = $isCallback
                ? $keyOrFn($b)
                : (is_string($keyOrFn) && (is_array($b) || is_object($b)) ? self::readField($b, $keyOrFn) : $b);

            if ($valA === $valB) {
                return 0;
            }
            if ($valA === null) {
                return 1;
            }
            if ($valB === null) {
                return -1;
            }
            if (is_string($valA) && is_string($valB)) {
                $cmp = strnatcasecmp($valA, $valB);
                return ($cmp < 0 ? -1 : ($cmp > 0 ? 1 : 0)) * $direction;
            }
            return ($valA < $valB ? -1 : 1) * $direction;
        });

        return $copy;
    }

    /**
     * Découpe un tableau en lots de taille `$size`.
     *
     * @param mixed $list Tableau à découper.
     * @param int $size Taille maximale de chaque lot.
     * @return array<int, array> Tableau de lots.
     *
     * @example <caption>Exemple 1 : Lots de 2 éléments</caption>
     * print_r(NArray::chunk([1, 2, 3, 4, 5], 2)); // [[1, 2], [3, 4], [5]]
     *
     * @example <caption>Exemple 2 : Lots de 3 éléments</caption>
     * print_r(NArray::chunk(['a', 'b', 'c', 'd'], 3)); // [['a', 'b', 'c'], ['d']]
     */
    public static function chunk(mixed $list, int $size = 2): array
    {
        if (!is_array($list) || count($list) === 0) {
            return [];
        }
        return array_chunk(array_values($list), max(1, $size));
    }

    /**
     * Pagine un tableau et retourne les données de la page avec les métadonnées associées.
     *
     * @param mixed $list Tableau complet des données.
     * @param int $page Numéro de page (à partir de `1`).
     * @param int $perPage Nombre d'éléments par page.
     * @return array{data: array, page: int, perPage: int, total: int, totalPages: int, hasNext: bool, hasPrev: bool} Résultat paginé.
     *
     * @example <caption>Exemple 1 : Paginer une liste</caption>
     * print_r(NArray::paginate([1, 2, 3, 4, 5], 2, 2));
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * echo NArray::paginate([], 1, 10)['totalPages']; // 0
     */
    public static function paginate(mixed $list, int $page = 1, int $perPage = 10): array
    {
        $items = is_array($list) ? array_values($list) : [];
        $limit = max(1, $perPage);
        $total = count($items);
        $totalPages = $total === 0 ? 0 : (int) ceil($total / $limit);
        $currentPage = max(1, $page);
        $offset = ($currentPage - 1) * $limit;
        $data = array_slice($items, $offset, $limit);

        return [
            'data' => $data,
            'page' => $currentPage,
            'perPage' => $limit,
            'total' => $total,
            'totalPages' => $totalPages,
            'hasNext' => $currentPage < $totalPages,
            'hasPrev' => $currentPage > 1 && $total > 0,
        ];
    }

    /**
     * Retourne une copie mélangée aléatoirement d'un tableau.
     *
     * @param mixed $list Tableau à mélanger.
     * @return array Nouveau tableau mélangé.
     *
     * @example <caption>Exemple 1 : Mélanger une liste</caption>
     * $shuffled = NArray::shuffle([1, 2, 3, 4, 5]);
     * echo count($shuffled); // 5
     *
     * @example <caption>Exemple 2 : Conserver l'original intact</caption>
     * $orig = [1, 2, 3];
     * NArray::shuffle($orig);
     * print_r($orig); // [1, 2, 3]
     */
    public static function shuffle(mixed $list): array
    {
        if (!is_array($list)) {
            return [];
        }
        $copy = array_values($list);
        shuffle($copy);
        return $copy;
    }

    /**
     * Tire aléatoirement un ou plusieurs éléments d'un tableau.
     *
     * @param mixed $list Tableau source.
     * @param int $count Nombre d'éléments à tirer.
     * @return mixed Élément tiré ou tableau d'éléments tirés.
     *
     * @example <caption>Exemple 1 : Tirer un élément</caption>
     * var_dump(in_array(NArray::sample(['pile', 'face']), ['pile', 'face'], true)); // true
     *
     * @example <caption>Exemple 2 : Tirer plusieurs éléments</caption>
     * echo count(NArray::sample([10, 20, 30, 40], 2)); // 2
     */
    public static function sample(mixed $list, int $count = 1): mixed
    {
        if (!is_array($list) || count($list) === 0) {
            return $count === 1 ? null : [];
        }
        $values = array_values($list);
        if ($count === 1) {
            return $values[array_rand($values)];
        }
        return array_slice(self::shuffle($values), 0, max(0, $count));
    }

    /**
     * Retourne les éléments communs à `$listA` et `$listB`.
     *
     * @param mixed $listA Premier tableau.
     * @param mixed $listB Second tableau.
     * @return array Éléments communs sans doublons.
     *
     * @example <caption>Exemple 1 : Intersection de deux tableaux</caption>
     * print_r(NArray::intersection([1, 2, 3, 4], [3, 4, 5, 6])); // [3, 4]
     *
     * @example <caption>Exemple 2 : Aucun élément commun</caption>
     * print_r(NArray::intersection([1, 2], [3, 4])); // []
     */
    public static function intersection(mixed $listA, mixed $listB): array
    {
        if (!is_array($listA) || !is_array($listB)) {
            return [];
        }
        $common = array_values(array_filter(
            $listA,
            static fn (mixed $item): bool => in_array($item, $listB, true)
        ));
        return self::unique($common);
    }

    /**
     * Retourne les éléments présents dans `$listA` et absents de `$listB`.
     *
     * @param mixed $listA Tableau de base.
     * @param mixed $listB Éléments à exclure.
     * @return array Éléments filtrés.
     *
     * @example <caption>Exemple 1 : Différence numérique</caption>
     * print_r(NArray::difference([1, 2, 3, 4], [2, 4])); // [1, 3]
     *
     * @example <caption>Exemple 2 : Différence de chaînes</caption>
     * print_r(NArray::difference(['read', 'write', 'delete'], ['delete'])); // ['read', 'write']
     */
    public static function difference(mixed $listA, mixed $listB): array
    {
        if (!is_array($listA)) {
            return [];
        }
        if (!is_array($listB) || count($listB) === 0) {
            return array_values($listA);
        }
        return array_values(array_filter(
            $listA,
            static fn (mixed $item): bool => !in_array($item, $listB, true)
        ));
    }

    /**
     * Fusionne plusieurs tableaux en supprimant les doublons.
     *
     * @param mixed ...$lists Tableaux à fusionner.
     * @return array Tableau résultant sans doublons.
     *
     * @example <caption>Exemple 1 : Union de tableaux numériques</caption>
     * print_r(NArray::union([1, 2], [2, 3], [3, 4])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Union de rôles</caption>
     * print_r(NArray::union(['user'], ['editor', 'user'])); // ['user', 'editor']
     */
    public static function union(mixed ...$lists): array
    {
        $merged = [];
        foreach ($lists as $list) {
            if (is_array($list)) {
                foreach ($list as $item) {
                    $merged[] = $item;
                }
            }
        }
        return self::unique($merged);
    }

    /**
     * Génère une séquence de nombres de `$start` à `$end` selon un pas `$step`.
     *
     * @param int|float $start Valeur de départ.
     * @param int|float $end Valeur de fin.
     * @param int|float $step Pas d'incrémentation.
     * @return array<int, int|float> Séquence générée.
     *
     * @example <caption>Exemple 1 : Séquence croissante</caption>
     * print_r(NArray::range(1, 5)); // [1, 2, 3, 4, 5]
     *
     * @example <caption>Exemple 2 : Séquence avec pas ou décroissante</caption>
     * print_r(NArray::range(0, 10, 2)); // [0, 2, 4, 6, 8, 10]
     * print_r(NArray::range(5, 1, -1)); // [5, 4, 3, 2, 1]
     */
    public static function range(int|float $start, int|float $end, int|float $step = 1): array
    {
        $s = (float) $start;
        $e = (float) $end;
        $st = (float) $step;

        if (!is_finite($s) || !is_finite($e) || !is_finite($st) || $st == 0.0) {
            return [];
        }
        if ($s > $e && $st > 0) {
            $st = -$st;
        }
        $count = (int) floor(abs($e - $s) / abs($st)) + 1;
        if ($count > 100000) {
            return [];
        }

        $isIntRange = is_int($start) && is_int($end) && is_int($step);
        $out = [];
        if ($st > 0) {
            for ($i = $s; $i <= $e + 1e-12; $i += $st) {
                $out[] = $isIntRange ? (int) $i : $i;
            }
        } else {
            for ($i = $s; $i >= $e - 1e-12; $i += $st) {
                $out[] = $isIntRange ? (int) $i : $i;
            }
        }
        return $out;
    }
}
