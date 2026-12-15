import { describe, it, assert } from '../index.js';
import { NArray } from '../../utils/NArray.js';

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

    it('lit de façon immuable avec get, first et last', () => {
        const base = ['a', 'b', 'c', 'd'];
        assert.equal(NArray.get(base, 1), 'b');
        assert.equal(NArray.get(base, -1), 'd');
        assert.equal(NArray.get(base, 99, 'fallback'), 'fallback');

        assert.equal(NArray.first(base), 'a');
        assert.deepEqual(NArray.first(base, 2), ['a', 'b']);
        assert.equal(NArray.last(base), 'd');
        assert.deepEqual(NArray.last(base, 2), ['c', 'd']);
        assert.deepEqual(base, ['a', 'b', 'c', 'd']);
    });

    it('ne convertit pas les index non entiers dans get() et removeAt()', () => {
        const letters = ['a', 'b', 'c'];
        assert.equal(NArray.get(letters, null, 'fb'), 'fb');
        assert.equal(NArray.get(letters, '', 'fb'), 'fb');
        assert.equal(NArray.get(letters, '1', 'fb'), 'fb');
        assert.equal(NArray.get(letters, true, 'fb'), 'fb');
        assert.equal(NArray.get(letters, 1.5, 'fb'), 'fb');
        assert.equal(NArray.get(letters, NaN, 'fb'), 'fb');
        assert.equal(NArray.get(letters, undefined, 'fb'), 'fb');
        assert.equal(NArray.get([], 0, 'fb'), 'fb');
        assert.equal(NArray.get([null], 0, 'fb'), null);
        assert.equal(NArray.get([undefined, 1], 0, 'fb'), 'fb');

        assert.deepEqual(NArray.removeAt(letters, null), ['a', 'b', 'c']);
        assert.deepEqual(NArray.removeAt(letters, ''), ['a', 'b', 'c']);
        assert.deepEqual(NArray.removeAt(letters, '1'), ['a', 'b', 'c']);
        assert.deepEqual(NArray.removeAt(letters, 99), ['a', 'b', 'c']);
    });

    it('renvoie toujours un tableau dès que count est fourni à first() et last()', () => {
        const nums = [10, 20, 30];
        assert.equal(NArray.first(nums), 10);
        assert.deepEqual(NArray.first(nums, 1), [10]);
        assert.deepEqual(NArray.first(nums, 2), [10, 20]);
        assert.deepEqual(NArray.first(nums, 1.9), [10]);
        assert.deepEqual(NArray.first(nums, 0), []);
        assert.deepEqual(NArray.first(nums, NaN), []);
        assert.deepEqual(NArray.first(nums, null), []);
        assert.deepEqual(NArray.first(nums, 99), [10, 20, 30]);

        assert.equal(NArray.last(nums), 30);
        assert.deepEqual(NArray.last(nums, 1), [30]);
        assert.deepEqual(NArray.last(nums, 2), [20, 30]);
        assert.deepEqual(NArray.last(nums, 0), []);
        assert.deepEqual(NArray.last(nums, '2'), []);

        assert.equal(NArray.first([]), undefined);
        assert.equal(NArray.last([]), undefined);
        assert.deepEqual(NArray.first([], 2), []);
        assert.deepEqual(NArray.last(null, 2), []);
    });

    it('insère et supprime de façon immuable, avec index négatif comme splice', () => {
        const base = ['a', 'b', 'c', 'd'];
        assert.deepEqual(NArray.insertAt(['a', 'c'], 1, 'b'), ['a', 'b', 'c']);
        assert.deepEqual(NArray.insertAt(['a', 'b', 'c'], -1, 'x'), ['a', 'b', 'x', 'c']);
        assert.deepEqual(NArray.insertAt(['a', 'b'], -10, 'x'), ['x', 'a', 'b']);
        assert.deepEqual(NArray.insertAt(['a', 'b'], 99, 'x'), ['a', 'b', 'x']);
        assert.deepEqual(NArray.insertAt(['a', 'b'], '1', 'x'), ['a', 'b']);
        assert.deepEqual(NArray.insertAt(null, 0, 'x'), ['x']);
        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], -1), ['a', 'b']);
        assert.deepEqual(NArray.removeAt(['a', 'b', 'c'], 5), ['a', 'b', 'c']);
        assert.deepEqual(NArray.removeValue([1, 2, 2, 3], 2), [1, 3]);
        assert.deepEqual(NArray.removeValue([{ id: 1 }, { id: 2 }], 1, 'id'), [{ id: 2 }]);
        assert.deepEqual(base, ['a', 'b', 'c', 'd']);
    });

    it('insère dans une grande liste sans dépasser la pile d\'appels', () => {
        const big = Array.from({ length: 200000 }, (_, i) => i);
        const result = NArray.insertAt(big, 5, 'x');
        assert.equal(result.length, 200001);
        assert.equal(result[5], 'x');
        assert.equal(big.length, 200000);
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

    it('compare structurellement avec equals() sans sérialisation', () => {
        assert.equal(NArray.equals([new Date(1)], [new Date(2)]), false);
        assert.equal(NArray.equals([new Date(1)], [new Date(1)]), true);
        assert.equal(NArray.equals([new Set([1])], [new Set([2])]), false);
        assert.equal(NArray.equals([new Set([1, 2])], [new Set([2, 1])]), true);
        assert.equal(NArray.equals([new Map([[1, 2]])], [new Map()]), false);
        assert.equal(NArray.equals([new Map([['k', { v: 1 }]])], [new Map([['k', { v: 1 }]])]), true);
        const f = () => 1;
        assert.equal(NArray.equals([f], [f]), true);
        assert.equal(NArray.equals([() => 1], [() => 2]), false);
        assert.equal(NArray.equals([Symbol('a')], [Symbol('b')]), false);
        assert.equal(NArray.equals([Infinity], [null]), false);
        assert.equal(NArray.equals([-Infinity], [Infinity]), false);
        assert.equal(NArray.equals([NaN], [NaN]), true);
        assert.equal(NArray.equals([1n], [2n]), false);
        assert.equal(NArray.equals([1n], [1n]), true);
        assert.equal(NArray.equals([[1, [2]]], [[1, [2]]]), true);
        assert.equal(NArray.equals([/a/g], [/a/i]), false);
        assert.equal(NArray.equals([1, 1, 2], [1, 2, 2], true), false);
    });

    it('gère les cycles dans equals() sans lever d\'exception', () => {
        const a = {}; a.self = a;
        const b = {}; b.self = b;
        assert.equal(NArray.equals([a], [b]), true);
    });

    it('trie avec sortBy() de façon cohérente, avec clé et valeurs absentes en fin', () => {
        assert.deepEqual(NArray.sortBy([3, NaN, 1, 2]), [1, 2, 3, NaN]);
        assert.deepEqual(NArray.sortBy([3, null, 1, undefined, 2], 'desc'), [3, 2, 1, null, undefined]);
        assert.deepEqual(NArray.sortBy([10, '9', 2, 'a', 'B'])[0], 2);
        assert.deepEqual(NArray.sortBy([{ a: 2 }, { a: 1 }, { a: 3 }], 'asc', 'a').map((o) => o.a), [1, 2, 3]);
        assert.deepEqual(NArray.sortBy([{ a: 2 }, { b: 1 }, { a: 1 }], 'asc', 'a').map((o) => o.a), [1, 2, undefined]);
        assert.deepEqual(NArray.sortBy([new Date(3), new Date(1)]).map(Number), [1, 3]);
        assert.deepEqual(NArray.sortBy(['item10', 'item2', 'item1']), ['item1', 'item2', 'item10']);
        assert.deepEqual(NArray.sortBy(['b', 'a', 'c'], 'desc'), ['c', 'b', 'a']);
    });

    it('trie des objets sans clé en conservant leur ordre initial', () => {
        const objs = [{ n: 'x' }, { n: 'y' }];
        const sorted = NArray.sortBy(objs);
        assert.equal(sorted[0], objs[0]);
        assert.equal(sorted[1], objs[1]);
    });

    it('reconnaît NaN dans contains() et removeValue(), avec ou sans clé', () => {
        assert.equal(NArray.contains([NaN], NaN), true);
        assert.equal(NArray.contains([{ v: NaN }], NaN, 'v'), true);
        assert.deepEqual(NArray.removeValue([NaN, 1], NaN), [1]);
        assert.deepEqual(NArray.removeValue([{ v: NaN }, { v: 2 }], NaN, 'v'), [{ v: 2 }]);
    });

    it('ignore les arguments non tableaux dans union() et gère de grands tableaux', () => {
        assert.deepEqual(NArray.union(null, [1], 'x', [1, 2]), [1, 2]);
        const big = Array.from({ length: 200000 }, (_, i) => i);
        assert.equal(NArray.union(big, [1]).length, 200000);
    });

    it('fonctionne lorsque les méthodes sont détachées de la classe', () => {
        const { count, equals, forEach, size } = NArray;
        assert.equal(count([1, 2]), 2);
        assert.equal(equals([1], [1]), true);
        assert.equal(size([1, 2, 3], (n) => n > 1), 2);
        const seen = [];
        forEach([1], (n) => seen.push(n));
        assert.deepEqual(seen, [1]);
    });

    it('ne lève aucune exception sur des entrées invalides', () => {
        assert.equal(NArray.size(['a'], 'pas une fonction'), 1);
        NArray.forEach([1], null);
        assert.deepEqual(NArray.sortBy(undefined), []);
        assert.deepEqual(NArray.shuffle(null), []);
        assert.deepEqual(NArray.removeValue(null, 1), []);
        assert.equal(NArray.equals(null, [1]), false);
    });

    it('parcourt de façon asynchrone avec forEachAsync()', async () => {
        const visited = [];
        await NArray.forEachAsync(['a', 'b', 'c'], async (item, idx) => {
            await Promise.resolve();
            visited.push(`${idx}:${item}`);
        });
        assert.deepEqual(visited, ['0:a', '1:b', '2:c']);

        const stopped = [];
        await NArray.forEachAsync([1, 2, 3, 4], async (n) => {
            stopped.push(n);
            if (n === 2) return false;
        });
        assert.deepEqual(stopped, [1, 2]);

        await NArray.forEachAsync(null, async () => {});
        await NArray.forEachAsync([1], null);
    });
});
