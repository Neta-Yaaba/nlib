import { describe, it, assert } from '../index.js';
import { NLog, NFile, NDir } from '../../index.js';

function withVirtualFs(fn) {
    const files = new Map();
    const dirs = new Set(['']);
    let clock = 1000;

    const orig = {
        ensure: NDir.ensure,
        listFiles: NDir.listFiles,
        exists: NFile.exists,
        stat: NFile.stat,
        append: NFile.append,
        writeText: NFile.writeText,
        readText: NFile.readText,
        move: NFile.move,
        delete: NFile.delete
    };

    const norm = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');

    NDir.ensure = async (path) => {
        const clean = norm(path);
        dirs.add(clean);
        return { ok: true, data: clean, error: null, code: null };
    };

    NDir.listFiles = async (path) => {
        const prefix = norm(path);
        const list = [];
        for (const [p, entry] of files.entries()) {
            const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
            if (dir === prefix) {
                const name = p.includes('/') ? p.slice(p.lastIndexOf('/') + 1) : p;
                list.push({
                    path: p,
                    name,
                    parent: dir,
                    isFile: true,
                    isDirectory: false,
                    size: entry.content.length,
                    updatedAt: entry.updatedAt
                });
            }
        }
        return { ok: true, data: list, error: null, code: null };
    };

    NFile.exists = async (path) => files.has(norm(path));

    NFile.stat = async (path) => {
        const clean = norm(path);
        const entry = files.get(clean);
        if (!entry) {
            return { ok: false, data: null, error: 'Not found', code: 'ERR_NOT_FOUND' };
        }
        return {
            ok: true,
            data: { path: clean, size: entry.content.length, updatedAt: entry.updatedAt },
            error: null,
            code: null
        };
    };

    NFile.append = async (path, data) => {
        const clean = norm(path);
        const prev = files.get(clean)?.content ?? '';
        clock += 1;
        files.set(clean, { content: prev + String(data ?? ''), updatedAt: clock });
        return { ok: true, data: clean, error: null, code: null };
    };

    NFile.writeText = async (path, text) => {
        const clean = norm(path);
        clock += 1;
        files.set(clean, { content: String(text ?? ''), updatedAt: clock });
        return { ok: true, data: clean, error: null, code: null };
    };

    NFile.readText = async (path) => files.get(norm(path))?.content ?? null;

    NFile.move = async (src, dst) => {
        const s = norm(src);
        const d = norm(dst);
        const entry = files.get(s);
        if (!entry) {
            return { ok: false, data: null, error: 'Not found', code: 'ERR_NOT_FOUND' };
        }
        files.delete(s);
        clock += 1;
        files.set(d, { content: entry.content, updatedAt: clock });
        return { ok: true, data: d, error: null, code: null };
    };

    NFile.delete = async (path) => {
        files.delete(norm(path));
        return { ok: true, data: null, error: null, code: null };
    };

    return Promise.resolve()
        .then(() => fn({ files, dirs }))
        .finally(() => {
            NDir.ensure = orig.ensure;
            NDir.listFiles = orig.listFiles;
            NFile.exists = orig.exists;
            NFile.stat = orig.stat;
            NFile.append = orig.append;
            NFile.writeText = orig.writeText;
            NFile.readText = orig.readText;
            NFile.move = orig.move;
            NFile.delete = orig.delete;
        });
}

describe('NLog (log/NLog.js)', () => {
    it('gère LEVEL, setConsoleEnabled, setTraceEnabled et fichiers sans limite', async () => {
        await withVirtualFs(async () => {
            NLog.destroy();
            NLog.setDirectory('logs', { prefix: 'app', maxFileSize: 100000, maxFiles: 10 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            assert.equal(NLog.LEVEL.DEBUG, 0);
            assert.equal(NLog.LEVEL.INFO, 1);
            assert.equal(NLog.LEVEL.WARN, 2);
            assert.equal(NLog.LEVEL.ERROR, 3);
            assert.equal(NLog.LEVEL.NONE, 99);

            assert.equal(NLog.isConsoleEnabled, false);
            assert.equal(NLog.isTraceEnabled, false);
            assert.equal(NLog.getDirectory(), 'logs');

            for (let i = 0; i < 6; i++) {
                NLog.write(NLog.LEVEL.INFO, `Opération ${i}`);
            }
            const logs = await NLog.getLogs();
            assert.equal(logs.length, 6);
            assert.equal(logs[0].message, 'Opération 0');
            assert.equal(logs[5].message, 'Opération 5');

            await NLog.clear();
            NLog.destroy();
        });
    });

    it('enregistre les niveaux debug, info, warn, error et write() dans les fichiers', async () => {
        await withVirtualFs(async () => {
            NLog.destroy();
            NLog.setDirectory('logs', { prefix: 'app', maxFileSize: 100000, maxFiles: 10 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            NLog.debug('Debug msg', { step: 1 }, { app: 'TestApp' });
            NLog.info('Info msg');
            NLog.warn('Warn msg');
            NLog.error('Error msg', { code: 500 });
            NLog.write('warn', 'Write text level', null, 'Network');

            const logs = await NLog.getLogs();
            assert.equal(logs.length, 5);
            assert.equal((await NLog.getLogs({ level: 'error' })).length, 1);
            assert.equal((await NLog.getLogs({ level: NLog.LEVEL.WARN })).length, 2);
            assert.equal((await NLog.getLogs({ level: 'error' })).at(-1).message, 'Error msg');
            assert.equal((await NLog.getLogs({ level: 'debug' }))[0].context.app, 'TestApp');

            await NLog.clear();
            assert.equal((await NLog.getLogs()).length, 0);
            NLog.destroy();
        });
    });

    it('effectue la rotation automatique des fichiers de logs et la purge maxFiles', async () => {
        await withVirtualFs(async ({ files }) => {
            NLog.destroy();
            NLog.setDirectory('logs_rot', { prefix: 'rot', maxFileSize: 220, maxFiles: 2 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            for (let i = 0; i < 6; i++) {
                NLog.info(`Message rotation numéro ${i} avec du contenu supplémentaire`);
                await NLog.flush();
            }

            const logFiles = [...files.keys()].filter((p) => p.startsWith('logs_rot/rot-') && p.endsWith('.log'));
            assert.equal(logFiles.length <= 2, true);
            assert.equal(logFiles.length >= 1, true);

            const logs = await NLog.getLogs();
            assert.equal(logs.length >= 1, true);
            await NLog.clear();
            NLog.destroy();
        });
    });

    it('capture les exceptions via captureException()', async () => {
        await withVirtualFs(async () => {
            NLog.destroy();
            NLog.setDirectory('logs', { prefix: 'app', maxFileSize: 100000, maxFiles: 10 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            const err = new Error('Accès refusé');
            err.code = 403;
            const capErr = NLog.captureException(err, { module: 'Auth' });
            assert.equal(capErr.success, false);
            assert.equal(capErr.code, 403);
            assert.equal(capErr.message, 'Accès refusé');
            assert.equal(capErr.log.level, 'ERROR');

            const capStr = NLog.captureException('Erreur simple', { source: 'test' });
            assert.equal(capStr.success, false);
            assert.equal(capStr.message, 'Erreur simple');

            const capObj = NLog.captureException({ message: 'Objet erreur', code: 'E_OBJ' });
            assert.equal(capObj.success, false);
            assert.equal(capObj.code, 'E_OBJ');

            assert.equal((await NLog.getLogs({ level: 'error', search: 'refusé' })).length, 1);
            await NLog.clear();
            NLog.destroy();
        });
    });

    it('filtre avec getLogs(), vide avec clear() et exporte en json, text et raw', async () => {
        await withVirtualFs(async () => {
            NLog.destroy();
            NLog.setDirectory('logs', { prefix: 'app', maxFileSize: 100000, maxFiles: 10 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            NLog.info('Msg 1', null, 'SQL');
            NLog.warn('Msg 2', { detail: 'timeout' }, { service: 'Network' });
            NLog.error('Msg 3', null, 'Auth');

            assert.equal((await NLog.getLogs({ context: 'sql' })).length, 1);
            assert.equal((await NLog.getLogs({ context: 'network' })).length, 1);
            assert.equal((await NLog.getLogs('{"level":"warn"}')).length, 1);
            assert.equal((await NLog.getLogs({ limit: 2 })).length, 2);

            const jsonOut = await NLog.export('json');
            assert.equal(typeof jsonOut, 'string');
            assert.ok(jsonOut.includes('Msg 1'));

            const textOut = await NLog.export('text');
            assert.equal(typeof textOut, 'string');
            assert.ok(textOut.includes('[INFO]'));
            assert.ok(textOut.includes('[WARN]'));

            const rawOut = await NLog.export('raw');
            assert.equal(Array.isArray(rawOut), true);
            assert.equal(rawOut.length, 3);
            rawOut[0].message = 'Modifié';
            assert.equal((await NLog.getLogs())[0].message, 'Msg 1');

            await NLog.clear();
            NLog.info('Après clear');
            assert.equal((await NLog.getLogs()).length, 1);
            assert.equal((await NLog.getLogs())[0].message, 'Après clear');

            await NLog.clear();
            assert.equal((await NLog.getLogs()).length, 0);
            NLog.destroy();
        });
    });

    it('capture les appels console via captureGlobal() et restaure proprement', async () => {
        await withVirtualFs(async () => {
            NLog.destroy();
            NLog.setDirectory('logs', { prefix: 'app', maxFileSize: 100000, maxFiles: 10 });
            NLog.setConsoleEnabled(false).setTraceEnabled(false);

            const origLog = console.log;
            const origWarn = console.warn;

            try {
                assert.equal(NLog.isGlobalCaptureEnabled, false);

                NLog.captureGlobal(true, {
                    console: true,
                    errors: false,
                    rejections: false,
                    reporting: false,
                    passthrough: false
                });
                assert.equal(NLog.isGlobalCaptureEnabled, true);

                console.debug('Debug console');
                console.log('Log console', { ok: true });
                console.info('Info console');
                console.warn('Warn console');
                console.error('Error console');

                const logs = await NLog.getLogs();
                assert.equal(logs.length, 5);
                assert.equal(logs[0].level, 'DEBUG');
                assert.equal(logs[1].context, 'console.log');
                assert.equal(logs[3].level, 'WARN');
                assert.equal(logs[4].level, 'ERROR');

                NLog.captureGlobal(false);
                assert.equal(NLog.isGlobalCaptureEnabled, false);
                assert.equal(console.log, origLog);
                assert.equal(console.warn, origWarn);

                NLog.captureGlobal(true, {
                    console: true,
                    errors: false,
                    rejections: false,
                    reporting: false,
                    passthrough: false
                });
                assert.equal(NLog.isGlobalCaptureEnabled, true);
                NLog.destroy();
                assert.equal(NLog.isGlobalCaptureEnabled, false);
                assert.equal(console.log, origLog);
                await NLog.clear();
            } finally {
                NLog.captureGlobal(false);
                NLog.destroy();
            }
        });
    });

    it('gère le journal JSONL dans les fichiers avec rotation automatique', async () => {
        await withVirtualFs(async ({ files }) => {
            NLog.destroy();
            NLog.setDirectory('logs_j', { journalPrefix: 'sync_journal', maxFileSize: 180, maxFiles: 3 });
            assert.equal(NLog.getJournalPath(), 'logs_j/sync_journal.jsonl');

            const ev1 = await NLog.recordJournal('users', '1', 'create', { id: 1, name: 'Alice' });
            const ev2 = await NLog.recordJournal('users', '1', 'update', { id: 1, name: 'Alice 2' }, { id: 1, name: 'Alice' });
            const ev3 = await NLog.recordJournal('posts', '10', 'create', { id: 10, title: 'Hello world' });
            assert.equal(ev1.id, 1);
            assert.equal(ev2.id, 2);
            assert.equal(ev3.id, 3);
            assert.equal(await NLog.getLatestJournalId(), 3);
            assert.equal(await NLog.countJournal('users'), 2);
            assert.equal((await NLog.getJournalAfter(1, 'users')).length, 1);

            const journalFiles = [...files.keys()].filter((p) => p.startsWith('logs_j/sync_journal.') && p.endsWith('.jsonl'));
            assert.equal(journalFiles.length <= 3, true);
            assert.equal(journalFiles.length >= 2, true);

            const jsonl = await NLog.exportJournal();
            assert.equal(jsonl.split('\n').length >= 2, true);

            await NLog.clearJournal('users');
            assert.equal(await NLog.countJournal('users'), 0);

            await NLog.clearJournal();
            assert.equal(await NLog.countJournal(), 0);
            assert.equal(await NLog.exportJournal(), '');
            NLog.destroy();
        });
    });
});
