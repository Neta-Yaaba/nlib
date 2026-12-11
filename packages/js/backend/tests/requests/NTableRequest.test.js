import { describe, it, assert } from '../index.js';
import {
    NTableRequest,
    NTableSyncEngine,
    NTableOperation,
    NDataSource,
    NSyncState,
    NJournalEventType,
    NJournalStatus,
    NTableLocalKey,
    NFileLinks,
    NActionRequest,
    NRequest,
    NNetwork
} from '../../index.js';

describe('NTableRequest (requests/NTableRequest.js)', () => {
    it('initialise la table avec sa clé primaire et son action', () => {
        const tableReq = new NTableRequest({ table: 'clients', primaryKey: 'client_id' });
        assert.equal(tableReq instanceof NActionRequest, true);
        assert.equal(tableReq.action, 'clients');
        assert.equal(tableReq.table, 'clients');
        assert.equal(tableReq.primaryKey, 'client_id');
        tableReq.destroy();
    });

    it('exécute insert, update, delete, get et gets en local (dataSource) et via réseau', async () => {
        const rows = new Map();
        const mockSql = {
            async insert(table, data) {
                const id = data.id ?? rows.size + 1;
                rows.set(id, { ...data, id });
                return id;
            },
            async update(table, data, where, params) {
                const id = params?.id;
                if (!rows.has(id)) return 0;
                rows.set(id, { ...rows.get(id), ...data });
                return 1;
            },
            async delete(table, where, params) {
                const id = params?.id;
                return rows.delete(id) ? 1 : 0;
            },
            async selectOne(sql, params) {
                return rows.get(params?.id) || null;
            },
            async select(sql, params) {
                if (params?.id !== undefined) {
                    return rows.has(params.id) ? [rows.get(params.id)] : [];
                }
                return Array.from(rows.values());
            },
            async selectAsList(sql, params) {
                return Array.from(rows.values());
            },
            async countRows() {
                return rows.size;
            }
        };

        const manager = new NRequest();
        manager.registerAction('clients', NTableRequest, {
            table: 'clients',
            primaryKey: 'id'
        });
        const tr = manager.getAction('clients');
        Object.defineProperty(tr, 'sql', { get: () => mockSql });

        // 1. Opérations locales (dataSource: NDataSource.LOCAL)
        const created = await tr.insert({ data: { id: 1, nom: 'Alice' }, dataSource: NDataSource.LOCAL });
        assert.equal(created.nom, 'Alice');

        const updated = await tr.update({ data: { nom: 'Alice Mod' }, where: 'id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
        assert.equal(updated.nom, 'Alice Mod');

        const fetched = await tr.execute({ type: 'GET', sql: 'SELECT * FROM clients WHERE id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
        assert.equal(fetched.nom, 'Alice Mod');

        const page = await tr.findMany({
            sql: 'SELECT * FROM clients',
            countSql: 'SELECT COUNT(id) AS total FROM clients WHERE id > :min',
            countParams: { min: 0 },
            dataSource: NDataSource.LOCAL
        });
        assert.equal(page.items.length, 1);
        assert.equal(page.origin, NDataSource.LOCAL);

        const deleted = await tr.delete({ where: 'id = :id', params: { id: 1 }, dataSource: NDataSource.LOCAL });
        assert.deepEqual(deleted.id, [1]);
        assert.equal(rows.has(1), false);

        // 2. Opérations réseau (insert / update / delete via NNetwork.post)
        const origPost = NNetwork.post;
        try {
            NNetwork.post = async ({ body }) => {
                for (const localKey of Object.values(NTableLocalKey)) {
                    assert.equal(localKey in body, false);
                }
                assert.equal('Typeg' in body, false);
                assert.equal('TYPEG' in body, false);
                const op = Array.isArray(body.type) ? body.type[0] : body.type;
                if (op === 'INSERT') {
                    return { status: true, httpStatus: 200, data: { id: 2, nom: body.data.nom } };
                }
                if (op === 'UPDATE') {
                    return { status: true, httpStatus: 200, data: { id: 2, nom: body.data.nom } };
                }
                if (op === 'DELETE') {
                    return { status: true, httpStatus: 200, data: { id: [2] } };
                }
                return { status: false, httpStatus: 404, data: null };
            };

            const netCreated = await tr.execute({ type: ['INSERT', 'clients'], data: { nom: 'Bob' } });
            assert.equal(netCreated.id, 2);
            assert.equal(rows.get(2).nom, 'Bob');

            const netUpdated = await tr.execute({ type: 'UPDATE', data: { nom: 'Bob 2' }, where: 'id = :id', params: { id: 2 } });
            assert.equal(netUpdated.nom, 'Bob 2');
            assert.equal(rows.get(2).nom, 'Bob 2');

            const netDeleted = await tr.execute({ type: 'DELETE', where: 'id = :id', params: { id: 2 }, id: 2 });
            assert.deepEqual(netDeleted.id, [2]);
            assert.equal(rows.has(2), false);
        } finally {
            NNetwork.post = origPost;
        }

        tr.destroy();
        manager.destroy();
    });

    it('valide les identifiants sans lever d\'exception et protège contre les tables vides', async () => {
        const invalidReq = new NTableRequest({ table: 'users; DROP TABLE x', primaryKey: 'bad key' });
        assert.equal(invalidReq.table, '');
        assert.equal(invalidReq.primaryKey, 'id');

        invalidReq.table = '123_invalid';
        assert.equal(invalidReq.table, '');
        invalidReq.table = 'valid_users';
        assert.equal(invalidReq.table, 'valid_users');

        assert.equal(await new NTableRequest().findByPrimaryKey(1), null);

        const emptyEngine = new NTableSyncEngine();
        assert.equal(await emptyEngine.run(), false);
        emptyEngine.dispose();
        invalidReq.destroy();
    });

    it('manipule NFileLinks et insère hors-ligne avec clé primaire personnalisée et fichiers', async () => {
        assert.deepEqual(NFileLinks.split(' a.png , , b.jpg '), ['a.png', 'b.jpg']);
        assert.deepEqual(NFileLinks.split([' x.png ', '', null, 'y.pdf']), ['x.png', 'y.pdf']);
        assert.equal(NFileLinks.join(['a.png', ' ', 'b.jpg']), 'a.png,b.jpg');

        const rows = new Map();
        const savedFiles = new Map();
        const journalRecords = [];

        const mockSql = {
            async insert(table, data) {
                rows.set(data.code_prd, { ...data });
                return 999; // rowid simulé différent de la clé primaire chaîne
            },
            async selectOne(sql, params) {
                return rows.get(params?.id) ?? null;
            },
            async select() { return []; },
            async selectAsList() { return []; },
            async countRows() { return rows.size; }
        };
        const mockJournal = {
            lastId: 10,
            previousLastId: 9,
            async record(entry) { journalRecords.push(entry); },
            async findLastEntry() { return null; },
            async setStatus() {},
            async getCheckpoint() { return -1; },
            async setCheckpoint() {},
            async listSince() { return []; }
        };
        const mockFileStore = {
            async save(name, file) {
                savedFiles.set(name, file);
                return `stored_${name}`;
            },
            async has(name) { return savedFiles.has(name); },
            async retain() { return 1; },
            async release() { return 0; }
        };

        const tr = new NTableRequest({
            table: 'products',
            primaryKey: 'code_prd',
            dependencies: { sql: mockSql, journal: mockJournal, fileStore: mockFileStore }
        });

        const created = await tr.insert({
            dataSource: NDataSource.LOCAL,
            data: { code_prd: 'PRD-998', photo: 'blob://temp1' },
            fileFields: ['photo'],
            files: [{ url: 'blob://temp1', file: { name: 'img.png', size: 120 } }]
        });

        assert.equal(created.code_prd, 'PRD-998');
        assert.equal(created.photo, 'stored_img.png');
        assert.equal(created.n_local, NSyncState.PENDING_INSERT);
        assert.equal(journalRecords[0].recordId, 'PRD-998');
        assert.equal(journalRecords[0].type, NJournalEventType.INSERT);
        tr.destroy();
    });

    it('synchronise les suppressions partielles, le pull incrémental uniquement-DELETE et délègue NRequest.sync()', async () => {
        const rows = new Map([[1, { id: 1, photo: 'pic1.png', n_local: NSyncState.SYNCED }]]);
        let pendingDeletes = [10, 11];
        let checkpoint = 5;
        const checkpointsCommitted = [];
        const releasedFiles = [];
        const statusUpdates = [];
        const events = [];

        const mockSql = {
            async select(sql) {
                if (sql.includes('n_local')) return [];
                return Array.from(rows.values());
            },
            async selectOne(sql, params) {
                return rows.get(params?.id) ?? null;
            },
            async insert(table, data) {
                rows.set(data.id, { ...data });
                return data.id;
            },
            async update(table, data, where, params) {
                const id = params?.id;
                if (!rows.has(id)) return 0;
                rows.set(id, { ...rows.get(id), ...data });
                return 1;
            },
            async delete(table, where, params) {
                return rows.delete(params?.id) ? 1 : 0;
            }
        };
        const mockSyncStore = {
            async getPendingDeletes() { return [...pendingDeletes]; },
            async removePendingDeletes(table, ids) {
                pendingDeletes = pendingDeletes.filter((id) => !ids.includes(id));
            }
        };
        const mockFileStore = {
            async release(name) {
                releasedFiles.push(name);
                return 0;
            }
        };
        const mockJournal = {
            lastId: 8,
            previousLastId: 5,
            async getCheckpoint() { return checkpoint; },
            async setCheckpoint(table, id) {
                checkpoint = id;
                checkpointsCommitted.push(id);
            },
            async listSince() {
                return [{ id: 8, type: NJournalEventType.DELETE, status: NJournalStatus.PENDING, recordId: 1 }];
            },
            async findLastEntry() { return null; },
            async setStatus(id, status) { statusUpdates.push({ id, status }); },
            async record() {}
        };
        const mockRemote = {
            isOnlineMode: () => true,
            notifyTableSynced: (t) => events.push(`synced:${t}`),
            async fetchRemote(payload) {
                assert.equal('Typeg' in payload, false);
                assert.equal('TYPEG' in payload, false);
                if (payload.type === NTableOperation.SYNC_DELETE) {
                    // Seul l'ID 10 est confirmé supprimé par le serveur ; 11 doit rester en attente
                    return { id: [10] };
                }
                return null;
            }
        };

        const tr = new NTableRequest({
            table: 'photos',
            primaryKey: 'id',
            sync: { fileFields: ['photo'], throttleMs: 0, prefetchDelayMs: 0 },
            dependencies: {
                sql: mockSql,
                syncStore: mockSyncStore,
                fileStore: mockFileStore,
                journal: mockJournal,
                remote: mockRemote
            }
        });

        const mgr = new NRequest();
        class WiredTableRequest extends NTableRequest {
            constructor() {
                super({
                    table: 'photos',
                    primaryKey: 'id',
                    sync: { fileFields: ['photo'], throttleMs: 0, prefetchDelayMs: 0 },
                    dependencies: {
                        sql: mockSql,
                        syncStore: mockSyncStore,
                        fileStore: mockFileStore,
                        journal: mockJournal,
                        remote: mockRemote
                    }
                });
            }
        }
        mgr.registerAction('photos', WiredTableRequest);

        const report = await mgr.sync('photos');
        assert.equal(report.ok, true);
        assert.deepEqual(pendingDeletes, [11]);
        assert.equal(rows.has(1), false);
        assert.deepEqual(releasedFiles, ['pic1.png']);
        assert.deepEqual(statusUpdates, [{ id: 8, status: NJournalStatus.DONE }]);
        assert.deepEqual(checkpointsCommitted, [8]);
        assert.deepEqual(events, ['synced:photos']);

        tr.destroy();
        mgr.destroy();
    });

    it('ignore les suppressions PENDING_INSERT dans syncStore, tolère int/string sur #isPendingDelete et libère via release()', async () => {
        const rows = new Map([
            [1, { id: 1, photo: 'local_pic.png', n_local: NSyncState.PENDING_INSERT }],
            [2, { id: 2, photo: 'synced_pic.png', n_local: NSyncState.SYNCED }]
        ]);
        const pendingDeletesAdded = [];
        const releasedFiles = [];
        const removedFiles = [];
        let pullCalls = 0;

        const mockSql = {
            async select(sql, params) {
                if (sql.includes('n_local')) {
                    return Array.from(rows.values()).filter((r) => r.n_local > NSyncState.SYNCED);
                }
                if (params?.id !== undefined) {
                    return rows.has(params.id) ? [rows.get(params.id)] : [];
                }
                return Array.from(rows.values());
            },
            async selectOne(sql, params) {
                return rows.get(params?.id) ?? null;
            },
            async insert(table, data) {
                rows.set(data.id, { ...data });
                return data.id;
            },
            async update(table, data, where, params) {
                const id = params?.id;
                if (!rows.has(id)) return 0;
                rows.set(id, { ...rows.get(id), ...data });
                return 1;
            },
            async delete(table, where, params) {
                return rows.delete(params?.id) ? 1 : 0;
            }
        };
        const mockSyncStore = {
            async getPendingDeletes() { return ['42']; },
            async addPendingDeletes(table, ids) { pendingDeletesAdded.push(...ids); },
            async removePendingDeletes() {}
        };
        const mockFileStore = {
            async read(name) { return name === 'local_pic.png' ? { name } : null; },
            toUrl(file) { return `local://${file.name}`; },
            async release(name) { releasedFiles.push(name); return 0; },
            async remove(name) { removedFiles.push(name); }
        };
        const mockJournal = {
            lastId: 1,
            previousLastId: 0,
            async getCheckpoint() { return 0; }, // checkpoint initial à 0 doit déclencher un pull complet
            async setCheckpoint() {},
            async listSince() { return []; },
            async findLastEntry() { return null; },
            async setStatus() {},
            async record() {}
        };
        const mockRemote = {
            isOnlineMode: () => true,
            async fetchRemote(payload) {
                assert.equal('Typeg' in payload, false);
                assert.equal('TYPEG' in payload, false);
                if (payload.type === NTableOperation.FIND_ONE) {
                    return { id: 42, photo: 'remote.png' }; // 42 vs '42' dans syncStore
                }
                if (payload.type === NTableOperation.SYNC_INSERT) {
                    return { id: 1, photo: 'server_pic.png' };
                }
                if (payload.type === NTableOperation.SYNC_PULL) {
                    pullCalls++;
                    return [];
                }
                return null;
            }
        };

        const tr = new NTableRequest({
            table: 'photos',
            primaryKey: 'id',
            sync: { fileFields: ['photo'], throttleMs: 0, prefetchDelayMs: 0 },
            dependencies: {
                sql: mockSql,
                syncStore: mockSyncStore,
                fileStore: mockFileStore,
                journal: mockJournal,
                remote: mockRemote
            }
        });

        // 1. findOne avec id=42 doit détecter le pendingDelete '42' et retourner null
        assert.equal(await tr.findOne({ requestKey: 'photo_42' }), null);

        // 2. sync() : pushrow doit appeler release() (et non remove()), et checkpoint=0 doit appeler #pullPages
        assert.equal(await tr.sync(), true);
        assert.deepEqual(releasedFiles, ['local_pic.png']);
        assert.deepEqual(removedFiles, []);
        assert.equal(pullCalls, 1);

        // 3. delete local d'une ligne PENDING_INSERT (non synchronisée) vs SYNCED
        rows.set(3, { id: 3, photo: 'unsynced.png', n_local: NSyncState.PENDING_INSERT });
        await tr.delete({ where: 'id = :id', params: { id: 3 }, dataSource: NDataSource.LOCAL });
        assert.deepEqual(pendingDeletesAdded, []);
        await tr.delete({ where: 'id = :id', params: { id: 2 }, dataSource: NDataSource.LOCAL });
        assert.deepEqual(pendingDeletesAdded, [2]);

        tr.destroy();
    });
});
