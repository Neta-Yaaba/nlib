import { describe, it, assert } from '../index.js';
import { NJson } from '../../index.js';

describe('NJson (utils/NJson.js)', () => {
    it('valide, parse, sérialise, formate, clone, compare et fusionne', () => {
        const raw = '{"user":{"name":"Alice","scores":[10,20]}}';
        assert.equal(NJson.isValid(raw), true);
        assert.equal(NJson.isValid('42', { requireObjectOrArray: true }), false);
        assert.equal(NJson.isValid('{"a":1}', { requireObjectOrArray: true }), true);
        assert.equal(NJson.isNJson({ a: 1 }), true);
        assert.equal(NJson.isNJson([]), true);
        assert.equal(NJson.isNJson(new Date()), false);
        assert.equal(NJson.isNJson(null), false);
        assert.equal(NJson.isEmpty({}), true);
        assert.equal(NJson.isEmpty([]), true);
        assert.equal(NJson.isEmpty('{}'), false);

        const parsed = NJson.parse(raw);
        assert.deepEqual(NJson.parse('invalide', { default: true }), { default: true });

        const circular = { name: 'NLib', tags: new Set(['js', 'sql']), meta: new Map([['v', 1]]), big: 42n };
        circular.self = circular;
        const jsonStr = NJson.stringify(circular, { sortKeys: true });
        assert.ok(jsonStr.includes('"[Circular]"'));
        assert.ok(jsonStr.includes('"big":"42"'));
        assert.ok(jsonStr.includes('"tags":["js","sql"]'));

        const shared = { ok: true };
        assert.equal(NJson.stringify({ b: shared, a: shared }, { sortKeys: true }), '{"a":{"ok":true},"b":{"ok":true}}');
        assert.ok(NJson.prettify({ a: 1 }, 4).includes('    "a": 1'));
        assert.equal(NJson.minify({ a: 1, b: 2 }), '{"a":1,"b":2}');
        assert.equal(NJson.minify('{"a":1}'), '');

        const cloned = NJson.clone(parsed);
        cloned.user.name = 'Autre';
        assert.equal(parsed.user.name, 'Alice');

        assert.equal(NJson.equals({ a: 1, b: { x: 2, y: 3 } }, { b: { y: 3, x: 2 }, a: 1 }), true);
        assert.equal(NJson.equals(NJson.parse('{"id":10}'), { id: 10 }), true);
        assert.equal(NJson.equals('{"id":10}', { id: 10 }), false);

        const merged = NJson.merge({ a: 1, nested: { x: 1 } }, { b: 2, nested: { y: 2 } });
        assert.deepEqual(merged, { a: 1, b: 2, nested: { x: 1, y: 2 } });
    });

    it('lit et convertit avec get, getNumber, getInt, getFloat, getString, getArray, getObject, size, count et has', () => {
        const doc = {
            'cle.cle.cle': 'NLib',
            items: [10, 25, 40],
            meta: { ok: true, enabled: 'oui', disabled: '0', price: '150.5', weight: '12,75', age: '28', code: 226, roles: ['admin', 'user'] },
            hooks: { load: () => 'loaded', invalid: 'nope' },
            users: [{ id: 1, name: 'Bob' }]
        };

        assert.equal(NJson.size(doc, 'items'), 3);
        assert.equal(NJson.count(doc, 'meta'), 8);
        assert.equal(NJson.get(doc, 'cle.cle.cle'), 'NLib');
        assert.equal(NJson.get(doc, ['items', -1]), 40);
        assert.equal(NJson.getNumber(doc, ['meta', 'price']), 150.5);
        assert.equal(NJson.getInt(doc, ['meta', 'age']), 28);
        assert.equal(NJson.getFloat(doc, ['meta', 'weight']), 12.75);
        assert.equal(NJson.getString(doc, ['meta', 'code']), '226');
        assert.equal(NJson.getBoolean(doc, ['meta', 'ok']), true);
        assert.equal(NJson.getBoolean(doc, ['meta', 'enabled']), true);
        assert.equal(NJson.getBoolean(doc, ['meta', 'disabled'], true), false);
        assert.equal(NJson.getBoolean(doc, ['meta', 'absent'], true), true);
        assert.equal(NJson.getFunction(doc, ['hooks', 'load'])(), 'loaded');
        assert.equal(NJson.getFunction(doc, ['hooks', 'invalid']), null);
        assert.deepEqual(NJson.getArray(doc, ['meta', 'roles']), ['admin', 'user']);
        assert.deepEqual(NJson.getObject(doc, ['users', 0]), { id: 1, name: 'Bob' });
        assert.equal(NJson.has(doc, ['meta', 'ok']), true);
        assert.equal(NJson.has(doc, ['meta', 'inexistant']), false);
        assert.equal(NJson.has({}, 'toString'), false);
        assert.equal(NJson.get({}, 'toString'), undefined);
    });

    it('modifie, supprime, filtre, aplatit et parcourt (set, remove, pick, omit, flatten, unflatten, forEach)', () => {
        const data = { users: [{ id: 1, name: 'Bob', secret: 'xxx' }] };
        NJson.set(data, 'cle.cle.cle', 1);
        NJson.set(data, ['users', 0, 'active'], true);
        assert.equal(data['cle.cle.cle'], 1);
        assert.equal(NJson.get(data, ['users', 0, 'active']), true);

        const arrEdit = ['a', 'b'];
        NJson.set(arrEdit, -1, 'Z');
        assert.deepEqual(arrEdit, ['a', 'Z']);

        assert.equal(NJson.remove(data, 'cle.cle.cle'), true);
        assert.equal(NJson.has(data, 'cle.cle.cle'), false);
        assert.equal(NJson.remove({}, 'toString'), false);
        assert.equal(NJson.remove({}, '__proto__'), false);

        assert.deepEqual(NJson.pick(data.users[0], ['id', 'name']), { id: 1, name: 'Bob' });
        assert.deepEqual(NJson.omit(data.users[0], ['secret']), { id: 1, name: 'Bob', active: true });

        const flat = NJson.flatten({ db: { host: 'localhost', port: 3306 } });
        assert.deepEqual(flat, { 'db.host': 'localhost', 'db.port': 3306 });
        assert.deepEqual(NJson.unflatten(flat), { db: { host: 'localhost', port: 3306 } });

        const arrOut = [];
        assert.equal(NJson.forEach(['a', 'b', 'c'], (val, idx) => arrOut.push(`${idx}:${val}`)), true);
        assert.deepEqual(arrOut, ['0:a', '1:b', '2:c']);

        const objOut = [];
        NJson.forEach({ x: 1, y: 2, z: 3 }, (val, key) => {
            objOut.push(`${key}=${val}`);
            if (key === 'y') return false;
        });
        assert.deepEqual(objOut, ['x=1', 'y=2']);
        assert.equal(NJson.forEach('{"x":1}', () => {}), false);
        assert.equal(NJson.forEach(null, () => {}), false);
    });
});
