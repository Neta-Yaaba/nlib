import { describe, it, assert } from '../index.js';
import { NRequest, NActionRequest, NNetwork, NJournal } from '../../index.js';

describe('NRequest (requests/NRequest.js)', () => {
    it('appelle automatiquement init() lors de create()', () => {
        class CustomRequest extends NRequest {
            init() {
                this.registerAction('boot', NActionRequest, { action: 'boot' });
            }
        }

        const mgr = CustomRequest.create();
        assert.equal(mgr.hasAction('boot'), true);
        mgr.destroy();
    });

    it('retourne null par défaut depuis sqlDb()', () => {
        const mgr = NRequest.create();
        assert.equal(mgr.sqlDb(), null);
        mgr.destroy();
    });

    it('enregistre une action, instancie paresseusement avec liaison request() et supprime proprement', async () => {
        const mgr = NRequest.create();
        assert.equal(mgr.count, 0);
        assert.deepEqual(mgr.actionNames, []);

        let instantiations = 0;
        class PingAction extends NActionRequest {
            init(options = {}) {
                super.init(options);
                instantiations++;
                this.tag = options.tag ?? null;
            }
            async execute(req = {}) {
                return { pong: true, tag: this.tag, val: req.val ?? null };
            }
        }

        mgr.registerAction('ping', PingAction, { tag: 'v1' });
        assert.equal(mgr.hasAction('ping'), true);
        assert.equal(mgr.count, 1);
        assert.deepEqual(mgr.actionNames, ['ping']);
        assert.equal(instantiations, 0);

        const reg = mgr.getActionRegistry('ping');
        assert.equal(reg.action, 'ping');
        assert.equal(reg.ActionClass, PingAction);
        assert.equal(reg.instance, null);

        const res = await mgr.execute({ type: { action: 'ping', type: 'ping' }, val: 42 });
        assert.deepEqual(res, { pong: true, tag: 'v1', val: 42 });
        assert.equal(instantiations, 1);

        const inst = mgr.getAction('ping');
        assert.equal(inst instanceof PingAction, true);
        assert.equal(inst.request(), mgr);
        assert.equal(instantiations, 1);

        assert.equal(mgr.getAction('unknown'), null);
        assert.equal(await mgr.execute({}), null);
        assert.equal(await mgr.execute({ type: { action: 'unknown' } }), null);

        assert.equal(mgr.unregisterAction('ping'), true);
        assert.equal(mgr.hasAction('ping'), false);
        assert.equal(mgr.count, 0);
        mgr.destroy();
    });

    it('délègue sync() aux instances ayant isSync: true', async () => {
        const mgr = NRequest.create();
        const syncedArgs = [];
        class SyncAction extends NActionRequest {
            async sync(params) {
                syncedArgs.push(params);
                return true;
            }
        }
        mgr.registerAction('items', SyncAction, { isSync: true, fileFields: ['avatar'] });
        mgr.registerAction('logs', SyncAction, { isSync: false });

        const report = await mgr.sync('items');
        assert.deepEqual(report, { status: true });
        assert.deepEqual(syncedArgs, [{ fileFields: ['avatar'] }]);

        const allReport = await mgr.sync();
        assert.deepEqual(allReport, { status: true });
        assert.equal(syncedArgs.length, 2);

        mgr.destroy();
    });

    it('récupère le journal serveur via getJournal et l\'enregistre dans NJournal', async () => {
        const orig = {
            post: NNetwork.post,
            recordMany: NJournal.recordMany,
            getLatestId: NJournal.getLatestId,
            getOnlineLastId: NJournal.getOnlineLastId,
            setOnlineLastId: NJournal.setOnlineLastId,
            getAll: NJournal.getAll
        };
        let latestId = 0;
        let savedOnlineId = null;
        let journalEntries = [];
        NJournal.recordMany = async (entries) => {
            journalEntries = entries;
            latestId = entries.length;
            return entries.map((entry, index) => ({
                ...entry,
                id: index + 1,
                timestamp: '2026-12-11 00:00:00'
            }));
        };
        NJournal.getLatestId = async () => latestId;
        NJournal.getOnlineLastId = async () => 0;
        NJournal.setOnlineLastId = async (id) => {
            savedOnlineId = id;
            return true;
        };
        NJournal.getAll = async () => journalEntries;

        NNetwork.post = async (opts) => {
            assert.equal(opts.body.type, 'getJournal');
            assert.equal(opts.body.id, 0);
            return {
                status: true,
                httpStatus: 200,
                data: [
                    { id: 1, table: 'users', recordId: '1', action: 'create', data: { id: 1, name: 'Alice' }, oldData: null },
                    { id: 2, table: 'users', recordId: '1', action: 'update', data: { id: 1, name: 'Alice 2' }, oldData: { id: 1, name: 'Alice' } }
                ]
            };
        };

        try {
            const mgr = NRequest.create();
            const res = await mgr.execute({ type: 'getJournal' });
            assert.equal(res.status, true);
            assert.equal(res.count, 2);
            assert.equal(res.latestId, 2);
            assert.equal(journalEntries.length, 2);
            assert.equal(journalEntries[1].action, 'update');
            assert.equal(res.data[0].action, 'create');
            assert.equal(res.onlineLatestId, 2);
            assert.equal(savedOnlineId, 2);
            mgr.destroy();
        } finally {
            NNetwork.post = orig.post;
            NJournal.recordMany = orig.recordMany;
            NJournal.getLatestId = orig.getLatestId;
            NJournal.getOnlineLastId = orig.getOnlineLastId;
            NJournal.setOnlineLastId = orig.setOnlineLastId;
            NJournal.getAll = orig.getAll;
        }
    });

    it('retourne les curseurs résolus lorsque le journal serveur est vide', async () => {
        const orig = {
            post: NNetwork.post,
            getLatestId: NJournal.getLatestId,
            getOnlineLastId: NJournal.getOnlineLastId,
            getAll: NJournal.getAll
        };
        NNetwork.post = async () => ({ status: true, data: [] });
        NJournal.getLatestId = async () => 7;
        NJournal.getOnlineLastId = async () => 5;
        NJournal.getAll = async () => [];

        try {
            const mgr = NRequest.create();
            const result = await mgr.getJournal();
            assert.deepEqual(result, {
                status: false,
                latestId: 7,
                onlineLatestId: 5
            });
            mgr.destroy();
        } finally {
            NNetwork.post = orig.post;
            NJournal.getLatestId = orig.getLatestId;
            NJournal.getOnlineLastId = orig.getOnlineLastId;
            NJournal.getAll = orig.getAll;
        }
    });
});
