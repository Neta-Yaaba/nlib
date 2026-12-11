import { describe, it, assert } from '../index.js';
import { NArray } from '../../index.js';

describe('NArray (utils/NArray.js)', () => {
    it('valide, mesure et compare avec isArray, isEmpty, size, count, equals et contains', () => {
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

        assert.equal(NArray.equals([1, 2, 3], [1, 2, 3]), true);
        assert.equal(NArray.equals([1, 2, 3], [3, 1, 2]), false);
        assert.equal(NArray.equals([1, 2, 3], [3, 1, 2], true), true);
        assert.equal(NArray.equals([1], ['1']), false);
        assert.equal(NArray.equals([{ a: 1, b: 2 }], [{ b: 2, a: 1 }]), true);

        assert.equal(NArray.contains(['js', 'php', 'node'], 'php'), true);
        assert.equal(NArray.contains([{ id: 1 }, { id: 2 }], 2, 'id'), true);
        assert.equal(NArray.contains([{ id: 1 }], 9, 'id'), false);
    });

    it('lit et modifie de façon immuable avec get, first, last, insertAt, removeAt et removeValue', () => {
        const base = ['a', 'b', 'c', 'd'];
        assert.equal(NArray.get(base, 1), 'b');
        assert.equal(NArray.get(base, -1), 'd');
        assert.equal(NArray.get(base, 99, 'fallback'), 'fallback');

        assert.equal(NArray.first(base), 'a');
        assert.deepEqual(NArray.first(base, 2), ['a', 'b']);
        assert.equal(NArray.last(base), 'd');
        assert.deepEqual(NArray.last(base, 2), ['c', 'd']);

        const inserted = NArray.insertAt(['a', 'c'], 1, 'b');
        assert.deepEqual(inserted, ['a', 'b', 'c']);
        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
        assert.deepEqual(NArray.removeValue([1, 2, 2, 3], 2), [1, 3]);
        assert.deepEqual(NArray.removeValue([{ id: 1 }, { id: 2 }], 1, 'id'), [{ id: 2 }]);
        assert.deepEqual(base, ['a', 'b', 'c', 'd']);
    });

    it('trie, mélange, fusionne et parcourt avec sortBy, shuffle, union et forEach', () => {
        const nombres = [30, 10, 20];
        assert.deepEqual(NArray.sortBy(nombres), [10, 20, 30]);
        assert.deepEqual(NArray.sortBy(nombres, 'desc'), [30, 20, 10]);
        assert.deepEqual(NArray.sortBy(['b', 'a', 'c']), ['a', 'b', 'c']);
        assert.deepEqual(nombres, [30, 10, 20]);

        const shuffled = NArray.shuffle([1, 2, 3, 4]);
        assert.equal(shuffled.length, 4);
        assert.equal(NArray.equals(shuffled, [1, 2, 3, 4], true), true);

        assert.deepEqual(NArray.union([1, 2], [2, 3], [3, 4]), [1, 2, 3, 4]);

        const visited = [];
        NArray.forEach(['a', 'b', 'c'], (item, idx) => visited.push(`${idx}:${item}`));
        assert.deepEqual(visited, ['0:a', '1:b', '2:c']);

        const stopped = [];
        NArray.forEach([1, 2, 3, 4], (n) => {
            stopped.push(n);
            if (n === 2) return false;
        });
        assert.deepEqual(stopped, [1, 2]);

        NArray.forEach(null, () => {});
    });
});
