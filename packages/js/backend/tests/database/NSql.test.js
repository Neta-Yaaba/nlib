import { describe, it, assert } from '../index.js';
import { NConfig, NSql, NEvent } from '../../index.js';

describe('NSql (database/NSql.js)', () => {
    it('expose ses propriétés statiques, son bus d\'événements et gère les opérations', async () => {
        assert.equal(NSql.name, 'sqldb');
        assert.equal(NSql.event instanceof NEvent, true);
        assert.equal(typeof NSql.isNative, 'boolean');

        NConfig.configure({ sql: { wasmPath: 123 } });
        assert.equal(await NSql.init(), false);

        NConfig.clear();
        const initialized = await NSql.init();
        if (initialized && NSql.isOpen) {
            await NSql.createTable('items', 'CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY, label TEXT)');
            await NSql.insert('items', { id: 1, label: 'Test' });
            const rows = await NSql.selectAll('items');
            assert.equal(rows.length, 1);
        } else {
            const rows = await NSql.select('SELECT 1');
            assert.deepEqual(rows, []);
        }

        NSql.close();
        NSql.destroy();
        NConfig.clear();
    });

    it('construit les clauses SQL de recherche paramétrée et de pagination', () => {
        const search = NSql.buildSearchClause('alice paris', ['nom', 'ville']);
        assert.equal(search.where.includes('LIKE'), true);
        assert.equal(search.order.includes('CASE WHEN'), true);
        assert.equal(Object.keys(search.params).length, 4);

        const limited = NSql.buildLimitClause(25, 50);
        assert.equal(limited.trim(), 'LIMIT 50, 25');
        assert.equal(NSql.buildLimitClause(10).trim(), 'LIMIT 10');
        assert.equal(NSql.buildLimitClause(0), '');

        NSql.destroy();
    });

    it('gère saveToIndexedDB / loadFromIndexedDB / scheduleAutoSave / cancelAutoSave / flushAutoSave', async () => {
        NSql.scheduleAutoSave(100);
        assert.equal(NSql.cancelAutoSave(), true);
        assert.equal(NSql.cancelAutoSave(), false);
        assert.equal(await NSql.flushAutoSave(), null);

        const saveClosed = await NSql.saveToIndexedDB();
        assert.equal(saveClosed.ok, false);
        const loaded = await NSql.loadFromIndexedDB();
        assert.equal(loaded === null || loaded instanceof Uint8Array, true);

        NSql.destroy();
    });

    it('accepte dbStructureUrl et dbBaseDataUrl dans init() via NNetwork', async () => {
        NConfig.configure({
            sql: {
                wasmPath: 123,
                dbStructureUrl: '/db/structure.json',
                dbBaseDataUrl: '/db/seed.sql'
            }
        });
        assert.equal(await NSql.init({ dbStructureUrl: '/db/structure.json', dbBaseDataUrl: '/db/seed.sql' }), false);

        NSql.destroy();
        NConfig.clear();
    });
});
