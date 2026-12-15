import { describe, it, assert } from '../index.js';
import { NConfig } from '../../index.js';

describe('NConfig (config/NConfig.js)', () => {
    it('lit et écrit des valeurs typées avec chemins hiérarchiques via configure()', () => {
        NConfig.clear().configure({
            api: { host: 'localhost', port: '8080', timeout: 5000 },
            debug: 'true',
            list: ['a', 'b', 'c']
        });

        assert.equal(NConfig.has(['api', 'host']), true);
        assert.equal(NConfig.getString(['api', 'host']), 'localhost');
        assert.equal(NConfig.getInt(['api', 'port']), 8080);
        assert.equal(NConfig.getNumber(['api', 'timeout']), 5000);
        assert.equal(NConfig.getBoolean('debug'), true);
        assert.deepEqual(NConfig.getArray('list'), ['a', 'b', 'c']);

        NConfig.set(['api', 'port'], 9090);
        assert.equal(NConfig.getInt(['api', 'port']), 9090);
        NConfig.clear();
    });

    it('vérifie require et verrouille avec freeze', () => {
        NConfig.clear().configure({
            APP_NAME: 'NLib Backend',
            PORT: 3000,
            ENABLED: 'yes'
        });

        assert.equal(NConfig.getString('APP_NAME'), 'NLib Backend');
        assert.equal(NConfig.getInt('PORT'), 3000);
        assert.equal(NConfig.getBoolean('ENABLED'), true);

        assert.equal(NConfig.require(['APP_NAME', 'PORT']), true);
        assert.equal(NConfig.require('["APP_NAME","PORT"]'), true);
        assert.equal(NConfig.require('APP_NAME'), true);
        assert.equal(NConfig.require('SECRET_KEY'), false);
        assert.equal(NConfig.require(['APP_NAME', 'SECRET_KEY']), false);

        const nested = { port: 8080 };
        const date = new Date(0);
        NConfig.set('nested', nested);
        NConfig.set('date', date);
        NConfig.freeze();
        nested.port = 9999;
        date.setTime(1);
        assert.equal(NConfig.isFrozen, true);
        assert.equal(NConfig.getInt(['nested', 'port']), 8080);
        assert.equal(NConfig.get('date').getTime(), 0);
        const dateCopy = NConfig.get('date');
        dateCopy.setTime(2);
        assert.equal(NConfig.get('date').getTime(), 0);
        NConfig.set('PORT', 4000);
        assert.equal(NConfig.getInt('PORT'), 3000);
        assert.equal(NConfig.require(42), false);
        NConfig.clear();
    });

    it('retourne les fallbacks sans les cloner lorsque la valeur est absente', () => {
        const objectFallback = { enabled: false };
        const arrayFallback = ['default'];

        NConfig.clear();
        assert.equal(NConfig.get('missing', objectFallback), objectFallback);
        assert.equal(NConfig.getArray('missing', arrayFallback), arrayFallback);
        assert.equal(NConfig.getObject('missing', objectFallback), objectFallback);

        NConfig.set('present', true);
        assert.equal(NConfig.get('missing', objectFallback), objectFallback);
        assert.equal(NConfig.getArray('missing', arrayFallback), arrayFallback);
        assert.equal(NConfig.getObject('missing', objectFallback), objectFallback);
        NConfig.clear();
    });

    it('gère getFloat, getObject, merge, remove, clear, all, toJSON et JSON', () => {
        NConfig.clear().configure('{"db":{"host":"127.0.0.1","port":3306},"ratio":"1,75"}');
        NConfig.merge('{"db":{"port":5432,"name":"nlib"}}');

        assert.equal(NConfig.getFloat('ratio'), 1.75);
        assert.deepEqual(NConfig.getObject('db'), { host: '127.0.0.1', port: 5432, name: 'nlib' });
        assert.deepEqual(NConfig.all('db'), { host: '127.0.0.1', port: 5432, name: 'nlib' });
        assert.deepEqual(NConfig.all(['db']), { host: '127.0.0.1', port: 5432, name: 'nlib' });
        NConfig.set(0, { env: 'prod' });
        assert.deepEqual(NConfig.all(0), { env: 'prod' });
        assert.equal(NConfig.remove(0), true);
        assert.equal(NConfig.require([['db', 'host'], ['db', 'port']]), true);

        NConfig.merge(['ignore', 'array']);
        assert.deepEqual(NConfig.getObject('db'), { host: '127.0.0.1', port: 5432, name: 'nlib' });

        const dbCopy = NConfig.getObject('db');
        dbCopy.host = 'mutated';
        assert.equal(NConfig.getString(['db', 'host']), '127.0.0.1');

        assert.equal(NConfig.remove(['db', 'name']), true);
        assert.equal(NConfig.has(['db', 'name']), false);
        assert.equal(NConfig.remove('inexistant'), false);

        const json = NConfig.toJSON();
        assert.equal(json.frozen, false);
        assert.equal(json.data.db.port, 5432);

        NConfig.freeze().clear();
        assert.equal(NConfig.isFrozen, false);
        assert.equal(NConfig.isEmpty, true);
    });
});
