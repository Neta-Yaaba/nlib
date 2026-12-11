import { describe, it, assert } from '../index.js';
import { NRequest, NActionRequest, NNetwork, NLog, NFile, NDir } from '../../index.js';

describe('NRequest (requests/NRequest.js)', () => {
    it('appelle automatiquement init() via une microtask dans le constructeur', async () => {
        class CustomRequest extends NRequest {
            init() {
                this.registerAction('boot', NActionRequest, { action: 'boot' });
            }
        }

        const mgr = new CustomRequest();
        assert.equal(mgr.hasAction('boot'), false);
        await Promise.resolve();
        assert.equal(mgr.hasAction('boot'), true);
        mgr.destroy();
    });

    it('enregistre une classe et ses options, instancie paresseusement au premier appel et supprime proprement', async () => {
        const mgr = new NRequest();
        assert.equal(mgr.count, 0);
        assert.deepEqual(mgr.actionNames, []);

        let instantiations = 0;
        class PingAction extends NActionRequest {
            constructor(options = {}) {
                super(options);
                instantiations++;
                this.tag = options.tag ?? null;
            }
            async execute(req = {}) {
                return { pong: true, tag: this.tag, val: req.val ?? null };
            }
        }

        mgr.registerAction(['ping', 'ping_alias'], PingAction, { tag: 'v1' });
        assert.equal(mgr.hasAction('ping'), true);
        assert.equal(mgr.hasAction('ping_alias'), true);
        assert.equal(mgr.count, 2);
        assert.deepEqual(mgr.getActionClasses(), [PingAction]);
        assert.equal(instantiations, 0);

        const res = await mgr.execute({ action: 'ping', val: 42 });
        assert.deepEqual(res, { pong: true, tag: 'v1', val: 42 });
        assert.equal(instantiations, 1);

        const inst = mgr.getAction('ping');
        const aliasInst = mgr.getAction('ping_alias');
        assert.equal(inst instanceof PingAction, true);
        assert.equal(inst, aliasInst);
        assert.equal(instantiations, 1);

        assert.equal(mgr.getAction('auto_action'), null);
        assert.equal(await mgr.execute({}), null);
        assert.equal(await mgr.execute({ action: 'unknown' }), null);

        assert.equal(mgr.unregisterAction('ping'), true);
        assert.equal(mgr.hasAction('ping'), false);
        assert.equal(mgr.hasAction('ping_alias'), true);
        assert.equal(mgr.unregisterAction(PingAction), true);
        assert.equal(mgr.hasAction('ping_alias'), false);
        mgr.clear();
        assert.equal(mgr.count, 0);
        mgr.destroy();
    });

    it('délègue sync() aux instances enregistrées', async () => {
        const mgr = new NRequest();
        class SyncAction extends NActionRequest {
            async syncDatas() {
                return true;
            }
        }
        mgr.registerAction('items', SyncAction);

        const report = await mgr.sync('items');
        assert.equal(report.ok, true);
        assert.equal(report.results.items, true);

        const allReport = await mgr.sync();
        assert.equal(allReport.ok, true);
        assert.equal(allReport.results.items, true);

        mgr.destroy();
    });

    it('récupère le journal serveur via GET_JOURNAL et l\'enregistre dans NLog', async () => {
        const files = new Map();
        const orig = {
            request: NNetwork.request,
            ensure: NDir.ensure,
            listFiles: NDir.listFiles,
            exists: NFile.exists,
            stat: NFile.stat,
            append: NFile.append,
            readText: NFile.readText,
            delete: NFile.delete
        };

        const norm = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
        NDir.ensure = async () => ({ ok: true, data: '', error: null, code: null });
        NDir.listFiles = async (path) => {
            const prefix = norm(path);
            const list = [];
            for (const [p, entry] of files.entries()) {
                const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
                if (dir === prefix) {
                    const name = p.includes('/') ? p.slice(p.lastIndexOf('/') + 1) : p;
                    list.push({ path: p, name, parent: dir, isFile: true, isDirectory: false, size: entry.length, updatedAt: 1 });
                }
            }
            return { ok: true, data: list, error: null, code: null };
        };
        NFile.exists = async (p) => files.has(norm(p));
        NFile.stat = async (p) => files.has(norm(p))
            ? { ok: true, data: { path: norm(p), size: files.get(norm(p)).length, updatedAt: 1 }, error: null, code: null }
            : { ok: false, data: null, error: 'Not found', code: 'ERR_NOT_FOUND' };
        NFile.append = async (p, d) => {
            const k = norm(p);
            files.set(k, (files.get(k) ?? '') + String(d ?? ''));
            return { ok: true, data: k, error: null, code: null };
        };
        NFile.readText = async (p) => files.get(norm(p)) ?? null;
        NFile.delete = async (p) => { files.delete(norm(p)); return { ok: true, data: null, error: null, code: null }; };

        NNetwork.request = async (url, opts) => {
            assert.equal(url, '');
            assert.equal(opts.method, 'POST');
            assert.equal(opts.body.type, 'GET_JOURNAL');
            assert.equal(opts.body.table, 'users');
            return {
                status: true,
                httpStatus: 200,
                data: {
                    ok: true,
                    latestId: 2,
                    events: [
                        { id: 1, table: 'users', recordId: '1', action: 'create', data: { id: 1, name: 'Alice' }, oldData: null },
                        { id: 2, table: 'users', recordId: '1', action: 'update', data: { id: 1, name: 'Alice 2' }, oldData: { id: 1, name: 'Alice' } }
                    ]
                }
            };
        };

        try {
            NLog.destroy();
            NLog.setDirectory('tmp_req_journal');
            const mgr = new NRequest();
            const res = await mgr.execute({ type: 'GET_JOURNAL', table: 'users', afterId: 0 });
            assert.equal(res.ok, true);
            assert.equal(res.count, 2);
            assert.equal(res.latestId, 2);
            assert.equal(await NLog.countJournal('users'), 2);
            assert.equal(await NLog.getLatestJournalId(), 2);
            await NLog.clearJournal();
            mgr.destroy();
            NLog.destroy();
        } finally {
            NNetwork.request = orig.request;
            NDir.ensure = orig.ensure;
            NDir.listFiles = orig.listFiles;
            NFile.exists = orig.exists;
            NFile.stat = orig.stat;
            NFile.append = orig.append;
            NFile.readText = orig.readText;
            NFile.delete = orig.delete;
        }
    });
});
