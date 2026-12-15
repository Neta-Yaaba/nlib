import { describe, it, assert } from '../index.js';
import { NEnv } from '../../index.js';

describe('NEnv (environment/NEnv.js)', () => {
    it('détecte correctement le contexte, le système et retourne un objet info complet', () => {
        assert.equal(typeof NEnv.type, 'string');
        assert.equal(typeof NEnv.os, 'string');
        assert.equal(typeof NEnv.browser, 'string');
        assert.equal(typeof NEnv.isNode, 'boolean');
        assert.equal(typeof NEnv.isBrowser, 'boolean');
        assert.equal(typeof NEnv.isWorker, 'boolean');
        assert.equal(typeof NEnv.isOnline, 'boolean');
        assert.equal(typeof NEnv.isOffline, 'boolean');
        assert.notEqual(NEnv.isOnline, NEnv.isOffline);
        assert.equal(typeof NEnv.language, 'string');
        assert.equal(typeof NEnv.timezone, 'string');

        const info = NEnv.info;
        assert.ok(info && typeof info === 'object');
        assert.equal(info.type, NEnv.type);
        assert.equal(info.os, NEnv.os);
        assert.equal(info.browser, NEnv.browser);
        assert.equal(info.isDesktop, !NEnv.isMobile && !NEnv.isTablet);
        assert.equal(NEnv.isMobile && NEnv.isTablet, false);
        assert.equal(typeof NEnv.isAndroid, 'boolean');
        assert.equal(typeof NEnv.isHarmonyOS, 'boolean');
        assert.equal(typeof NEnv.isIOS, 'boolean');
        assert.equal(typeof NEnv.isWindows, 'boolean');
        assert.equal(typeof NEnv.isMacOS, 'boolean');
        assert.equal(typeof NEnv.isLinux, 'boolean');
        assert.equal(typeof NEnv.isTouch, 'boolean');
        assert.equal(typeof NEnv.isWebView, 'boolean');
        assert.equal(typeof NEnv.isSecureContext, 'boolean');
        assert.equal(typeof NEnv.isDarkMode, 'boolean');
        assert.equal(typeof NEnv.userAgent, 'string');
    });

    it('garantit la cohérence entre les indicateurs OS, runtime et info', () => {
        const osFlags = [
            NEnv.isAndroid,
            NEnv.isHarmonyOS,
            NEnv.isIOS,
            NEnv.isWindows,
            NEnv.isMacOS,
            NEnv.isLinux
        ].filter(Boolean);
        assert.equal(osFlags.length <= 1, true);

        const runtimeFlags = [NEnv.isBrowser, NEnv.isNode, NEnv.isWorker].filter(Boolean);
        assert.equal(runtimeFlags.length <= 1, true);

        const info = NEnv.info;
        assert.deepEqual(Object.keys(info).sort(), [
            'browser',
            'isDarkMode',
            'isDesktop',
            'isMobile',
            'isOnline',
            'isSecureContext',
            'isTablet',
            'isTouch',
            'isWebView',
            'language',
            'os',
            'timezone',
            'type'
        ]);
    });

    it('détecte les serveurs locaux via isLocalServer()', () => {
        assert.equal(NEnv.isLocalServer('http://localhost:3000/api'), true);
        assert.equal(NEnv.isLocalServer('https://app.localhost/login'), true);
        assert.equal(NEnv.isLocalServer('127.0.0.1:8080'), true);
        assert.equal(NEnv.isLocalServer('http://[::1]:5173'), true);
        assert.equal(NEnv.isLocalServer('http://192.168.1.25'), true);
        assert.equal(NEnv.isLocalServer('http://10.0.0.5:8000'), true);
        assert.equal(NEnv.isLocalServer('http://172.16.0.10'), true);
        assert.equal(NEnv.isLocalServer('http://mon-serveur.local'), true);
        assert.equal(NEnv.isLocalServer('https://api.nlib.dev'), false);
        assert.equal(NEnv.isLocalServer('https://172.32.0.1'), false);
        assert.equal(NEnv.isLocalServer(''), false);

        const prevLocation = globalThis.location;
        try {
            globalThis.location = { hostname: 'localhost' };
            assert.equal(NEnv.isLocalServer(), true);
            globalThis.location = { hostname: 'nlib.dev' };
            assert.equal(NEnv.isLocalServer(), false);
        } finally {
            if (prevLocation === undefined) {
                delete globalThis.location;
            } else {
                globalThis.location = prevLocation;
            }
        }
    });
});
