import { describe, it, assert } from '../index.js';
import {
    NTableRequest,
    NActionRequest,
    NNetwork,
    NJournal,
    NFile,
    NCache,
    NConfig
} from '../../index.js';

function createMockSql(initialRows = []) {
    const rows = new Map(initialRows.map((row) => [row.id, { ...row }]));
    let nextId = rows.size + 1;

    return {
        rows,
        async insert(table, data) {
            const id = data.id ?? nextId++;
            rows.set(id, { ...data, id });
            return id;
        },
        async update(table, data, where, params) {
            const id = params?.id;
            if (!rows.has(id)) {
                return 0;
            }
            rows.set(id, { ...rows.get(id), ...data });
            return 1;
        },
        async delete(table, where, params) {
            const id = params?.id;
            return rows.delete(id) ? 1 : 0;
        },
        async selectOne(sql, params) {
            if (sql.includes('COUNT(')) {
                return { cc: rows.size };
            }
            return rows.get(params?.id) || null;
        },
        async select(sql, params) {
            if (params?.id !== undefined) {
                return rows.has(params.id) ? [rows.get(params.id)] : [];
            }
            return Array.from(rows.values());
        },
        async selectAsList() {
            return Array.from(rows.values());
        },
        async countRows() {
            return rows.size;
        }
    };
}

function createManagerWithSql(mockSql, options = {}) {
    class TestTableRequest extends NTableRequest {
        sqlDb() {
            return mockSql;
        }
    }
    const tr = TestTableRequest.create({
        table: 'clients',
        primaryKey: 'id',
        ...options
    });
    return {
        manager: { destroy() {} },
        tr
    };
}

describe('NTableRequest (requests/NTableRequest.js)', () => {
    it('initialise table, primaryKey, isSync et action par défaut', () => {
        const req = NTableRequest.create({ table: 'clients', primaryKey: 'client_id', isSync: true });
        assert.equal(req instanceof NActionRequest, true);
        assert.equal(req.action, 'clients');
        assert.equal(req.table, 'clients');
        assert.equal(req.primaryKey, 'client_id');
        assert.equal(req.isSync, true);

        req.destroy();
        assert.equal(req.table, null);
        assert.equal(req.primaryKey, null);
        assert.equal(req.isSync, false);
    });

    it('exécute insertRow, updateRow, getRow, getRows et deleteRow en local (isLocal: true)', async () => {
        const mockSql = createMockSql();
        const { manager, tr } = createManagerWithSql(mockSql);

        const origRecord = NJournal.record;
        const recorded = [];
        NJournal.record = async (entry) => {
            recorded.push(entry);
            return entry;
        };

        try {
            const inserted = await tr.execute({
                type: 'insertRow',
                data: { id: 1, nom: 'Alice' },
                isLocal: true
            });
            assert.equal(inserted.id, 1);
            assert.equal(inserted.nom, 'Alice');

            const updated = await tr.execute({
                type: 'updateRow',
                data: { nom: 'Alice Mod' },
                where: 'id = :id',
                params: { id: 1 },
                isLocal: true
            });
            assert.equal(updated.nom, 'Alice Mod');

            const row = await tr.execute({
                type: 'getRow',
                sql: 'SELECT * FROM clients WHERE id = :id',
                params: { id: 1 },
                isLocal: true
            });
            assert.equal(row.nom, 'Alice Mod');

            const list = await tr.execute({
                type: 'getRows',
                sql: 'SELECT * FROM clients',
                isLocal: true
            });
            assert.equal(list.dataList.length, 1);
            assert.equal(list.isUpdated, true);
            assert.equal(list.count, 1);
            assert.equal(list.countTotalRows, 1);

            const deleted = await tr.execute({
                type: 'deleteRow',
                where: 'id = :id',
                params: { id: 1 },
                isLocal: true
            });
            assert.deepEqual(deleted.id, [1]);
            assert.equal(mockSql.rows.has(1), false);
            assert.equal(recorded.length, 3);
        } finally {
            NJournal.record = origRecord;
            tr.destroy();
            manager.destroy();
        }
    });

    it('exécute les opérations réseau (getRowByPrimaryKey, gets, insert, update, delete) et ne mute pas request', async () => {
        const mockSql = createMockSql();
        const { manager, tr } = createManagerWithSql(mockSql);

        const origPost = NNetwork.post;
        const origPostWithFiles = NNetwork.postWithFiles;
        const origRecord = NJournal.record;
        const origUpdate = NJournal.update;
        const origGet = NJournal.get;

        const journalMap = new Map();
        NJournal.get = async (table, recordId = null) => journalMap.get(`${table}:${recordId}`) || null;
        NJournal.record = async (entry) => {
            journalMap.set(`${entry.table}:${entry.recordId ?? null}`, entry);
            return entry;
        };
        NJournal.update = async (entry) => {
            journalMap.set(`${entry.table}:${entry.recordId ?? null}`, entry);
            return entry;
        };

        NNetwork.post = async ({ body }) => {
            assert.equal('sql' in body, false);
            assert.equal('params' in body, false);
            assert.equal('isLocal' in body, false);
            assert.equal('requestCode' in body, false);

            const op = typeof body.type === 'object' ? body.type.type : body.type;
            if (op === 'getRow') {
                return { status: true, data: { id: body.id, nom: 'Serveur' } };
            }
            if (op === 'getRows') {
                return { status: true, data: { dataList: [{ id: 10, nom: 'Serveur' }] } };
            }
            if (op === 'deleteRow') {
                return { status: true, data: { id: [10] } };
            }
            return { status: false, data: null };
        };

        NNetwork.postWithFiles = async ({ body }) => {
            assert.equal('files' in body, false);
            assert.equal('isLocal' in body, false);
            return { status: true, data: { id: 10, nom: body.data.nom } };
        };

        try {
            const insertInput = { type: 'insertRow', data: { nom: 'Bob' }, files: [], isLocal: false };
            const created = await tr.insert(insertInput);
            assert.equal(created.id, 10);
            assert.equal(mockSql.rows.get(10).nom, 'Bob');
            assert.equal(insertInput.isLocal, false);
            assert.equal(Array.isArray(insertInput.files), true);

            const updated = await tr.update({ type: 'updateRow', data: { id: 10, nom: 'Bob 2' }, where: 'id = :id', params: { id: 10 } });
            assert.equal(updated.nom, 'Bob 2');
            assert.equal(mockSql.rows.get(10).nom, 'Bob 2');

            const fetched = await tr.getRowByPrimaryKey(10);
            assert.equal(fetched.id, 10);

            const list = await tr.getRows({ type: 'getRows' });
            assert.equal(list.dataList.length, 1);
            assert.equal(list.isUpdated, true);

            const deleted = await tr.delete({ type: 'deleteRow', where: 'id = :id', params: { id: 10 } });
            assert.deepEqual(deleted.id, [10]);
            assert.equal(mockSql.rows.has(10), false);
        } finally {
            NNetwork.post = origPost;
            NNetwork.postWithFiles = origPostWithFiles;
            NJournal.record = origRecord;
            NJournal.update = origUpdate;
            NJournal.get = origGet;
            tr.destroy();
            manager.destroy();
        }
    });

    it('synchronise les données distantes avec sync() et télécharge les fichiers manquants avec downloadRowFiles()', async () => {
        const mockSql = createMockSql();
        const { manager, tr } = createManagerWithSql(mockSql, { isSync: true });

        const origPost = NNetwork.post;
        const origDownload = NNetwork.downloadFile;
        const origGet = NJournal.get;
        const origGetAll = NJournal.getAll;
        const origRecord = NJournal.record;
        const origUpdate = NJournal.update;
        const origGetLatestId = NJournal.getLatestId;
        const origExists = NFile.exists;
        const origWrite = NFile.write;
        const origConfigGet = NConfig.getString;

        const writtenFiles = [];
        let pageCalls = 0;

        NConfig.getString = (key, defVal) => {
            if (key === 'uploadDir') return 'uploads';
            if (key === 'uploadUrl') return 'https://cdn.example.com/uploads';
            return defVal;
        };
        NFile.exists = async () => false;
        NFile.write = async (path, blob) => {
            writtenFiles.push({ path, blob });
            return { name: path };
        };
        NNetwork.downloadFile = async ({ url }) => ({ status: true, blob: `blob:${url}` });
        NNetwork.post = async ({ body }) => {
            if (body?.type?.type === 'syncDatas') {
                pageCalls++;
                if (pageCalls === 1) {
                    return { status: true, data: [{ id: 5, nom: 'Synced', avatar: 'a.png' }] };
                }
                return { status: true, data: [] };
            }
            return { status: false };
        };
        NJournal.get = async () => null;
        NJournal.getAll = async () => [];
        NJournal.record = async (entry) => entry;
        NJournal.update = async (entry) => entry;
        NJournal.getLatestId = async () => 1;

        try {
            const ok = await tr.sync({ fileFields: ['avatar'] });
            assert.equal(ok, true);
            assert.equal(mockSql.rows.get(5).nom, 'Synced');
            assert.equal(writtenFiles.length, 1);
            assert.equal(writtenFiles[0].path, 'uploads/a.png');

            await tr.downloadRowFiles({ avatar: 'b.png' }, ['avatar']);
            assert.equal(writtenFiles.length, 2);
            assert.equal(writtenFiles[1].path, 'uploads/b.png');
        } finally {
            NNetwork.post = origPost;
            NNetwork.downloadFile = origDownload;
            NJournal.get = origGet;
            NJournal.getAll = origGetAll;
            NJournal.record = origRecord;
            NJournal.update = origUpdate;
            NJournal.getLatestId = origGetLatestId;
            NFile.exists = origExists;
            NFile.write = origWrite;
            NConfig.getString = origConfigGet;
            NCache.delete;
            tr.destroy();
            manager.destroy();
        }
    });
});
