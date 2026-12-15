import { describe, it, assert } from '../index.js';
import { NIDB, NJournal } from '../../index.js';

async function withMockNIDB(fn) {
    const records = new Map();
    const methods = {
        get: NIDB.get,
        getAllKeys: NIDB.getAllKeys,
        putMany: NIDB.putMany,
        delete: NIDB.delete
    };
    const availableDescriptor = Object.getOwnPropertyDescriptor(NIDB, 'isAvailable');

    Object.defineProperty(NIDB, 'isAvailable', { configurable: true, value: true });
    NIDB.get = async (key) => records.get(key) ?? null;
    NIDB.getAllKeys = async () => [...records.keys()];
    NIDB.putMany = async (items) => {
        for (const item of items) {
            records.set(item.key, item.data);
        }
        return items.length;
    };
    NIDB.delete = async (key) => records.delete(key);

    try {
        await fn(records);
    } finally {
        NIDB.get = methods.get;
        NIDB.getAllKeys = methods.getAllKeys;
        NIDB.putMany = methods.putMany;
        NIDB.delete = methods.delete;
        Object.defineProperty(NIDB, 'isAvailable', availableDescriptor);
    }
}

describe('NJournal (log/NJournal.js)', () => {
    it('retourne les entrées enregistrées et le dernier identifiant', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            const saved = await NJournal.record({
                table: 'users',
                recordId: 7,
                type: 'update'
            });

            assert.ok(saved);
            assert.equal(saved.table, 'users');
            assert.equal(saved.recordId, '7');
            assert.equal(await NJournal.getLatestId(), saved.id);
            assert.deepEqual(await NJournal.recordMany([]), []);
            assert.equal(await NJournal.record({ table: '' }), null);
        });
    });

    it('définit et récupère le dernier identifiant en ligne', async () => {
        await withMockNIDB(async (records) => {
            const onlineLastIdKey = 'nlib_journal:meta:onlineLastId';
            assert.equal(await NJournal.getOnlineLastId(), null);
            assert.equal(await NJournal.setOnlineLastId(123), true);
            assert.equal(records.get(onlineLastIdKey), 123);
            records.set(onlineLastIdKey, 456);
            assert.equal(await NJournal.getOnlineLastId(), 456);
            assert.equal(await NJournal.setOnlineLastId(-1), false);
            assert.equal(await NJournal.getOnlineLastId(), 456);
            assert.equal(await NJournal.setOnlineLastId(null), true);
            assert.equal(records.get(onlineLastIdKey), null);
            assert.equal(await NJournal.getOnlineLastId(), null);
        });
    });

    it('conserve uniquement la mutation la plus récente pour chaque ligne', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
            await NJournal.record({ table: 'users', recordId: 2, type: 'insert' });
            await NJournal.record({ table: 'users', recordId: 1, type: 'update', after: { name: 'Ada' } });
            await NJournal.record({ table: 'users', recordId: 1, type: 'delete' });

            const events = await NJournal.getAll(0, 'users');
            assert.equal(events.length, 2);
            assert.equal(events[0].recordId, '2');
            assert.equal(events[0].type, 'insert');
            assert.equal(events[1].recordId, '1');
            assert.equal(events[1].type, 'delete');
            assert.deepEqual(await NJournal.getAll(0, 'users', 1), [events[1]]);
            assert.deepEqual(await NJournal.getAll(0, 'users', 3), []);
            assert.deepEqual(await NJournal.get('users', 1), events[1]);
            assert.equal(await NJournal.get('users', 3), null);
            assert.equal(await NJournal.get(''), null);
        });
    });

    it('enregistre plusieurs entrées en lot et ne conserve que la dernière par clé', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            const saved = await NJournal.recordMany([
                { table: 'users', recordId: 1, type: 'insert' },
                { table: 'users', recordId: 2, type: 'insert' },
                { table: 'users', recordId: 1, type: 'update', after: { name: 'Ada' } },
                { table: 'users', type: 'refresh', state: 1 },
                { table: 'users', type: 'refresh', state: 2 }
            ]);

            assert.equal(saved.length, 3);
            const events = await NJournal.getAll(0, 'users');
            assert.equal(events.length, 3);
            assert.equal(events.find((entry) => entry.recordId === '1').type, 'update');
            assert.equal(events.find((entry) => entry.recordId === '2').type, 'insert');
            assert.equal(events.find((entry) => entry.recordId === null).state, 2);

            const count = await NJournal.count('users');
            assert.equal(await NJournal.recordMany([
                { table: 'users', recordId: 3, type: 'insert' },
                { table: '', recordId: 4, type: 'insert' }
            ]), null);
            assert.equal(await NJournal.count('users'), count);
        });
    });

    it('remplace les événements table seule sans supprimer ceux des lignes', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            await NJournal.record({ table: 'users', type: 'refresh', state: 1 });
            await NJournal.record({ table: 'users', recordId: 1, type: 'update' });
            await NJournal.record({ table: 'users', type: 'refresh', state: 2 });

            const events = await NJournal.getAll(0, 'users');
            assert.equal(events.length, 2);
            assert.equal(events[0].recordId, '1');
            assert.equal(events[0].type, 'update');
            assert.equal(events[1].recordId, null);
            assert.equal(events[1].state, 2);
            assert.deepEqual(await NJournal.getAll(0, 'users', 1), [events[0]]);
            assert.deepEqual(await NJournal.get('users'), events[1]);
            assert.deepEqual(await NJournal.get('users', 1), events[0]);
        });
    });

    it('récupère les événements après un curseur et vide une table sans toucher aux autres', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            const first = await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
            await NJournal.record({ table: 'groups', recordId: 1, type: 'insert' });
            const latest = await NJournal.record({ table: 'users', recordId: 1, type: 'update' });

            const afterFirst = await NJournal.getAll(first.id, 'users');
            assert.equal(afterFirst.length, 1);
            assert.equal(afterFirst[0].id, latest.id);

            assert.equal(await NJournal.clear('users'), true);
            assert.equal(await NJournal.count('users'), 0);
            assert.equal(await NJournal.count('groups'), 1);
        });
    });

    it('met à jour une entrée existante sans créer de nouvelle ligne ni modifier lastId', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            const created = await NJournal.record({ table: 'users', recordId: 10, type: 'insert', status: 0 });
            const latestIdBefore = await NJournal.getLatestId();

            const updated = await NJournal.update({ table: 'users', recordId: 10, status: 2, note: 'ok' });
            assert.ok(updated);
            assert.equal(updated.id, created.id);
            assert.equal(updated.type, 'insert');
            assert.equal(updated.status, 2);
            assert.equal(updated.note, 'ok');
            assert.equal(await NJournal.getLatestId(), latestIdBefore);
            assert.equal(await NJournal.count('users'), 1);

            const missing = await NJournal.update({ table: 'users', recordId: 999, status: 2 });
            assert.equal(missing, null);
            assert.equal(await NJournal.count('users'), 1);
            assert.equal(await NJournal.getLatestId(), latestIdBefore);
        });
    });

    it('fusionne une entrée avec l\'existant via buildJournal()', async () => {
        await withMockNIDB(async () => {
            await NJournal.clear();

            await NJournal.record({ table: 'users', recordId: 5, type: 'insert', status: 0, note: 'init' });
            const merged = await NJournal.buildJournal({ type: 'update', status: 2 }, 'users', 5);
            assert.equal(merged.table, 'users');
            assert.equal(merged.recordId, '5');
            assert.equal(merged.type, 'update');
            assert.equal(merged.status, 2);
            assert.equal(merged.note, 'init');

            const fresh = { table: 'users', recordId: 99, type: 'insert' };
            assert.deepEqual(await NJournal.buildJournal(fresh, 'users', 99), fresh);
        });
    });
});
