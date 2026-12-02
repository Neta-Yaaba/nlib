import { describe, it, assert } from '../index.js';
import { NArray } from '../../index.js';

describe('NArray (utils/NArray.js)', () => {
    it('valide, mesure, convertit et compare avec isArray, isEmpty, size, count, toArray, equals et contains', () => {
        assert.equal(NArray.isArray([1, 2]), true);
        assert.equal(NArray.isArray('abc'), false);
        assert.equal(NArray.isEmpty([]), true);
        assert.equal(NArray.isEmpty(null), true);
        assert.equal(NArray.isEmpty([1]), false);

        assert.equal(NArray.size(['a', 'b', 'c']), 3);
        assert.equal(NArray.size(null), 0);
        assert.equal(NArray.size([10, 25, 30, 5], (n) => n >= 20), 2);
        assert.equal(NArray.count([1, 2, 3, 4]), 4);
        assert.equal(NArray.count([{ active: true }, { active: false }], (u) => u.active), 1);

        assert.deepEqual(NArray.toArray('NLib'), ['NLib']);
        assert.deepEqual(NArray.toArray(null), []);
        assert.deepEqual(NArray.toArray(new Set(['a', 'b'])), ['a', 'b']);

        assert.equal(NArray.equals([1, 2, 3], [1, 2, 3]), true);
        assert.equal(NArray.equals([1, 2, 3], [3, 1, 2]), false);
        assert.equal(NArray.equals([1, 2, 3], [3, 1, 2], true), true);

        assert.equal(NArray.contains(['js', 'php', 'node'], 'php'), true);
        assert.equal(NArray.contains([{ id: 1 }, { id: 2 }], 2, 'id'), true);
        assert.equal(NArray.contains([{ id: 1 }], 9, 'id'), false);
    });

    it('accède, insère et supprime des éléments sans mutation (get, first, last, insertAt, removeAt, removeValue)', () => {
        assert.equal(NArray.get(['a', 'b', 'c'], 0), 'a');
        assert.equal(NArray.get(['a', 'b', 'c'], -1), 'c');
        assert.equal(NArray.get(['a', 'b'], 10, 'aucun'), 'aucun');

        assert.equal(NArray.first([10, 20, 30]), 10);
        assert.deepEqual(NArray.first([10, 20, 30], 2), [10, 20]);
        assert.equal(NArray.last([10, 20, 30]), 30);
        assert.deepEqual(NArray.last([10, 20, 30], 2), [20, 30]);

        const base = [1, 3];
        assert.deepEqual(NArray.insertAt(base, 1, 2), [1, 2, 3]);
        assert.deepEqual(base, [1, 3]);

        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], -1), ['a', 'b']);
        assert.deepEqual(NArray.removeValue([1, 2, 3, 2], 2), [1, 3]);
        assert.deepEqual(NArray.removeValue([{ id: 1 }, { id: 2 }], 1, 'id'), [{ id: 2 }]);
    });

    it('nettoie, dédoublonne, aplatit, extrait, regroupe, indexe et trie', () => {
        assert.deepEqual(NArray.compact([0, false, null, undefined, '', NaN, 'NLib']), [0, false, 'NLib']);
        assert.deepEqual(NArray.compact([0, false, null, 'NLib'], true), ['NLib']);

        assert.deepEqual(NArray.unique([1, 2, 2, 3, 1]), [1, 2, 3]);
        assert.deepEqual(NArray.unique([{ id: 1, n: 'A' }, { id: 1, n: 'B' }, { id: 2, n: 'C' }], 'id'), [
            { id: 1, n: 'A' },
            { id: 2, n: 'C' }
        ]);
        assert.deepEqual(NArray.flatten([1, [2, [3, [4]]]]), [1, 2, 3, 4]);
        assert.deepEqual(NArray.flatten([1, [2, [3]]], 1), [1, 2, [3]]);

        const items = [
            { id: 1, group: 'A', price: 30 },
            { id: 2, group: 'B', price: 10 },
            { id: 3, group: 'A', price: 20 }
        ];
        assert.deepEqual(NArray.pluck(items, 'id'), [1, 2, 3]);

        const grouped = NArray.groupBy(items, 'group');
        assert.equal(grouped.A.length, 2);
        assert.equal(grouped.B.length, 1);

        const keyed = NArray.keyBy([{ id: 'x' }, { id: 'y' }], 'id');
        assert.deepEqual(keyed.x, { id: 'x' });

        const sortedAsc = NArray.sortBy(items, 'price', 'asc');
        const sortedDesc = NArray.sortBy(items, 'price', 'desc');
        assert.deepEqual(NArray.pluck(sortedAsc, 'price'), [10, 20, 30]);
        assert.deepEqual(NArray.pluck(sortedDesc, 'price'), [30, 20, 10]);
    });

    it('gère chunk, paginate, shuffle, sample, opérations ensemblistes et range', () => {
        assert.deepEqual(NArray.chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);

        const page = NArray.paginate([1, 2, 3, 4, 5], 2, 2);
        assert.deepEqual(page, {
            data: [3, 4],
            page: 2,
            perPage: 2,
            total: 5,
            totalPages: 3,
            hasNext: true,
            hasPrev: true
        });
        assert.equal(NArray.paginate([], 1, 10).totalPages, 0);

        const orig = [1, 2, 3, 4];
        const shuffled = NArray.shuffle(orig);
        assert.equal(shuffled.length, 4);
        assert.deepEqual(orig, [1, 2, 3, 4]);
        assert.equal(NArray.equals(orig, shuffled, true), true);

        assert.equal(orig.includes(NArray.sample(orig)), true);
        assert.equal(NArray.sample(orig, 2).length, 2);

        assert.deepEqual(NArray.intersection([1, 2, 3], [2, 3, 4]), [2, 3]);
        assert.deepEqual(NArray.difference([1, 2, 3], [2]), [1, 3]);
        assert.deepEqual(NArray.union([1, 2], [2, 3]), [1, 2, 3]);

        assert.deepEqual(NArray.range(1, 5, 2), [1, 3, 5]);
        assert.deepEqual(NArray.range(5, 1, -1), [5, 4, 3, 2, 1]);
        assert.deepEqual(NArray.range(1, 5, 0), []);
    });
});
