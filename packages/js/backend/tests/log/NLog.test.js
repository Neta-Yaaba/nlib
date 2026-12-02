import { describe, it, assert } from '../index.js';
import { NLog } from '../../index.js';

describe('NLog (log/NLog.js)', () => {
    it('gère LEVEL, setConsoleEnabled, setTraceEnabled et setMaxLogs', () => {
        NLog.destroy();
        NLog.setConsoleEnabled(false).setTraceEnabled(false).setMaxLogs(5);

        assert.equal(NLog.LEVEL.DEBUG, 0);
        assert.equal(NLog.LEVEL.INFO, 1);
        assert.equal(NLog.LEVEL.WARN, 2);
        assert.equal(NLog.LEVEL.ERROR, 3);
        assert.equal(NLog.LEVEL.NONE, 99);

        assert.equal(NLog.isConsoleEnabled, false);
        assert.equal(NLog.isTraceEnabled, false);
        assert.equal(NLog.maxLogs, 5);

        NLog.setConsoleEnabled(true).setConsoleEnabled(false);
        assert.equal(NLog.isConsoleEnabled, false);

        NLog.setTraceEnabled(true);
        assert.equal(NLog.isTraceEnabled, true);

        for (let i = 0; i < 6; i++) {
            NLog.write(NLog.LEVEL.INFO, `Opération ${i}`);
        }
        assert.equal(NLog.getLogs().length, 5);
        assert.equal(NLog.getLogs()[0].message, 'Opération 1');

        NLog.setMaxLogs(2);
        assert.equal(NLog.getLogs().length, 2);
        assert.equal(NLog.getLogs(null).length, 2);

        NLog.destroy();
    });

    it('enregistre les niveaux debug, info, warn, error et write()', () => {
        NLog.destroy();
        NLog.setConsoleEnabled(false).setTraceEnabled(false).setMaxLogs(100);

        NLog.debug('Debug msg', { step: 1 }, { app: 'TestApp' });
        NLog.info('Info msg');
        NLog.warn('Warn msg');
        NLog.error('Error msg', { code: 500 });
        NLog.write('warn', 'Write text level', null, 'Network');

        const logs = NLog.getLogs();
        assert.equal(logs.length, 5);
        assert.equal(NLog.getLogs({ level: 'error' }).length, 1);
        assert.equal(NLog.getLogs({ level: NLog.LEVEL.WARN }).length, 2);
        assert.equal(NLog.getLogs({ level: 'error' }).at(-1).message, 'Error msg');
        assert.equal(NLog.getLogs({ level: 'debug' })[0].context.app, 'TestApp');

        NLog.destroy();
        assert.equal(NLog.getLogs().length, 0);
    });

    it('capture les exceptions via captureException()', () => {
        NLog.destroy();
        NLog.setConsoleEnabled(false).setTraceEnabled(false).setMaxLogs(100);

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

        assert.equal(NLog.getLogs({ level: 'error', search: 'refusé' }).length, 1);
        NLog.destroy();
    });

    it('filtre avec getLogs(), vide avec clear() et exporte en json, text et raw', () => {
        NLog.destroy();
        NLog.setConsoleEnabled(false).setTraceEnabled(false).setMaxLogs(100);

        NLog.info('Msg 1', null, 'SQL');
        NLog.warn('Msg 2', { detail: 'timeout' }, { service: 'Network' });
        NLog.error('Msg 3', null, 'Auth');

        assert.equal(NLog.getLogs({ context: 'sql' }).length, 1);
        assert.equal(NLog.getLogs({ context: 'network' }).length, 1);
        assert.equal(NLog.getLogs('{"level":"warn"}').length, 1);
        assert.equal(NLog.getLogs({ limit: 2 }).length, 2);

        const jsonOut = NLog.export('json');
        assert.equal(typeof jsonOut, 'string');
        assert.ok(jsonOut.includes('Msg 1'));

        const textOut = NLog.export('text');
        assert.equal(typeof textOut, 'string');
        assert.ok(textOut.includes('[INFO]'));
        assert.ok(textOut.includes('[WARN]'));

        const rawOut = NLog.export('raw');
        assert.equal(Array.isArray(rawOut), true);
        assert.equal(rawOut.length, 3);
        rawOut[0].message = 'Modifié';
        assert.equal(NLog.getLogs()[0].message, 'Msg 1');

        NLog.clear().info('Après clear');
        assert.equal(NLog.getLogs().length, 1);
        assert.equal(NLog.getLogs()[0].message, 'Après clear');

        NLog.destroy();
        assert.equal(NLog.getLogs().length, 0);
    });

    it('capture les appels console via captureGlobal() et restaure proprement', () => {
        NLog.destroy();
        NLog.setConsoleEnabled(false).setTraceEnabled(false).setMaxLogs(100);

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

            const logs = NLog.getLogs();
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
        } finally {
            NLog.captureGlobal(false);
            NLog.destroy();
        }
    });
});
