<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NArray.php';

use NLib\Utils\NArray;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NArray::isArray([1, 2, 3]), true, 'isArray true');
assertEqual(NArray::isArray('texte'), false, 'isArray false');
assertEqual(NArray::isEmpty([]), true, 'isEmpty empty');
assertEqual(NArray::isEmpty([1]), false, 'isEmpty non-empty');
assertEqual(NArray::size([10, 25, 30, 5], static fn (int $n): bool => $n >= 20), 2, 'size predicate');
assertEqual(NArray::count([1, 2, 3, 4]), 4, 'count');
assertEqual(NArray::toArray('NLib'), ['NLib'], 'toArray scalar');
assertEqual(NArray::toArray(null), [], 'toArray null');

assertEqual(NArray::equals([1, 2, 3], [1, 2, 3]), true, 'equals ordered');
assertEqual(NArray::equals([1, 2, 3], [3, 2, 1]), false, 'equals ordered mismatch');
assertEqual(NArray::equals([1, 2, 3], [3, 2, 1], true), true, 'equals ignoreOrder');
assertEqual(NArray::contains(['js', 'php', 'node'], 'php'), true, 'contains value');
assertEqual(NArray::contains([['id' => 1, 'name' => 'Neta']], 'Neta', 'name'), true, 'contains key');

assertEqual(NArray::get(['a', 'b', 'c'], -1), 'c', 'get negative index');
assertEqual(NArray::get(['a', 'b'], 10, 'aucun'), 'aucun', 'get fallback');
assertEqual(NArray::first([10, 20, 30]), 10, 'first single');
assertEqual(NArray::first([10, 20, 30], 2), [10, 20], 'first multiple');
assertEqual(NArray::last([10, 20, 30]), 30, 'last single');
assertEqual(NArray::last([10, 20, 30], 2), [20, 30], 'last multiple');

assertEqual(NArray::insertAt(['a', 'c'], 1, 'b'), ['a', 'b', 'c'], 'insertAt');
assertEqual(NArray::removeAt(['a', 'b', 'c'], -1), ['a', 'b'], 'removeAt');
assertEqual(NArray::removeValue([1, 2, 3, 2], 2), [1, 3], 'removeValue');
assertEqual(NArray::removeValue([['id' => 1], ['id' => 2]], 2, 'id'), [['id' => 1]], 'removeValue key');

assertEqual(NArray::compact([0, false, null, '', 'NLib']), [0, false, 'NLib'], 'compact standard');
assertEqual(NArray::compact([0, false, null, 'NLib'], true), ['NLib'], 'compact falsy');
assertEqual(NArray::unique([1, 2, 2, 3, 1, 4]), [1, 2, 3, 4], 'unique');
assertEqual(NArray::unique([['id' => 1, 'name' => 'A'], ['id' => 1, 'name' => 'B'], ['id' => 2, 'name' => 'C']], 'id'), [['id' => 1, 'name' => 'A'], ['id' => 2, 'name' => 'C']], 'unique key');
assertEqual(NArray::flatten([1, [2, [3, [4]]]]), [1, 2, 3, 4], 'flatten full');
assertEqual(NArray::flatten([1, [2, [3]]], 1), [1, 2, [3]], 'flatten depth 1');

$users = [
    ['id' => 1, 'name' => 'Neta', 'role' => 'admin'],
    ['id' => 2, 'name' => 'Ali', 'role' => 'user'],
    ['id' => 3, 'name' => 'Sara', 'role' => 'admin'],
];
assertEqual(NArray::pluck($users, 'name'), ['Neta', 'Ali', 'Sara'], 'pluck');
assertEqual(array_keys(NArray::groupBy($users, 'role')), ['admin', 'user'], 'groupBy');
assertEqual(NArray::keyBy($users, 'id')['2']['name'], 'Ali', 'keyBy');
assertEqual(NArray::sortBy([30, 10, 20]), [10, 20, 30], 'sortBy asc');
assertEqual(NArray::sortBy($users, 'name', 'desc')[0]['name'], 'Sara', 'sortBy key desc');

assertEqual(NArray::chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]], 'chunk');
$page = NArray::paginate([10, 20, 30, 40, 50], 2, 2);
assertEqual($page['data'], [30, 40], 'paginate data');
assertEqual($page['totalPages'], 3, 'paginate totalPages');
assertEqual($page['hasNext'], true, 'paginate hasNext');
assertEqual($page['hasPrev'], true, 'paginate hasPrev');

assertEqual(count(NArray::shuffle([1, 2, 3, 4, 5])), 5, 'shuffle');
assertEqual(in_array(NArray::sample(['pile', 'face']), ['pile', 'face'], true), true, 'sample');
assertEqual(count(NArray::sample([10, 20, 30, 40], 2)), 2, 'sample multiple');

assertEqual(NArray::intersection([1, 2, 3, 4], [3, 4, 5, 6]), [3, 4], 'intersection');
assertEqual(NArray::difference([1, 2, 3, 4], [2, 4]), [1, 3], 'difference');
assertEqual(NArray::union([1, 2], [2, 3], [3, 4]), [1, 2, 3, 4], 'union');
assertEqual(NArray::range(1, 5), [1, 2, 3, 4, 5], 'range asc');
assertEqual(NArray::range(5, 1, -1), [5, 4, 3, 2, 1], 'range desc');

echo "[OK] NArrayTest (toutes les assertions passent)\n";
