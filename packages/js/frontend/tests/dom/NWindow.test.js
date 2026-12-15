import { describe, it, assert } from '../index.js';
import { NWindow, NFrame, NTag } from '../../index.js';
import { NObject, NConfig, NLang, NStorage, NWorker } from '../../../backend/index.js';

describe('NWindow (dom/NWindow.js)', () => {
    it('hérite de NObject, s\'attache en singleton à document.body et lit config.baseUrl', async () => {
        NConfig.configure({ baseUrl: 'https://app.example.com' });

        const win1 = NWindow.create();
        const win2 = NWindow.create();

        await win1.ready();
        assert.equal(win1 instanceof NObject, true);
        assert.equal(win1.container instanceof NTag, true);
        assert.equal(document.body.classList.contains('n-window'), true);
        assert.equal(win1.container.hasClass('n-window__container'), true);
        assert.equal(win1.element?.tagName, 'DIV');
        assert.equal(win1, win2);
        assert.equal(NWindow.instance(), win1);
        assert.equal(win1.getBaseUrl(), 'https://app.example.com');
        assert.equal(win1.getHomeUrl(), null);
        assert.equal(win1.getWelcomeUrl(), null);
        assert.equal(typeof win1.getInitialUrl(), 'string');
        assert.equal(win1.setInitialUrl('https://app.example.com/start'), win1);
        assert.equal(win1.getInitialUrl(), 'https://app.example.com/start');

        NConfig.remove('baseUrl');
        win1.destroy();
        assert.equal(NWindow.instance(), null);
    });

    it('analyse les liens, enregistre les frames et gère navigation + retour arrière', async () => {
        const win = NWindow.create();
        const lifecycle = [];

        class HomeFrame extends NFrame {
            init(options = {}) {
                super.init(options);
                this.setTitle('Accueil');
            }
            onActivate(params) {
                lifecycle.push(`home:activate:${params.tab || ''}`);
                return super.onActivate(params);
            }
            onDeactivate(params) {
                lifecycle.push('home:deactivate');
                return super.onDeactivate(params);
            }
        }

        class ProfileFrame extends NFrame {
            init(options = {}) {
                super.init(options);
                this.setTitle('Profil');
            }
            onActivate(params) {
                lifecycle.push(`profile:activate:${params.id || ''}`);
                return super.onActivate(params);
            }
        }

        class ProductFrame extends NFrame {}

        const base = win.getBaseUrl();
        win.registerFrame([`${base}/home?tab=feed`, `${base}/accueil`], HomeFrame)
            .registerFrame(`${base}/profile?id=42`, ProfileFrame)
            .registerFrame([`${base}/produit/`, `${base}/?produit=`], ProductFrame, { includes: true });

        const parsed = win.linkToParams(`${base}/profile?id=42`);
        assert.equal(parsed.path, '/profile');
        assert.equal(parsed.id, '42');
        assert.equal(parsed.link, `${base}/profile?id=42`);

        const resolved = win.resolveFrame(`${base}/profile?id=42`);
        assert.equal(resolved.FrameClass, ProfileFrame);
        assert.equal(win.resolveFrame(`${base}/accueil`).FrameClass, HomeFrame);
        assert.equal(win.resolveFrame(`${base}/produit/99`).FrameClass, ProductFrame);
        assert.equal(win.resolveFrame(`${base}/?produit=99`).FrameClass, ProductFrame);

        const home = win.navigate(`${base}/home?tab=feed`);
        assert.equal(win.getCurrentFrame(), home);
        assert.equal(home.getWindow(), win);
        assert.deepEqual(win.getHistory(), [`${base}/home?tab=feed`]);

        const profile = win.navigate(`${base}/profile?id=42`);
        assert.equal(win.getCurrentFrame(), profile);
        assert.deepEqual(win.getHistory(), [`${base}/home?tab=feed`, `${base}/profile?id=42`]);
        assert.equal(home.isVisible(), false);
        assert.equal(profile.isVisible(), true);

        assert.equal(win.back(), true);
        assert.equal(win.getCurrentFrame(), home);
        assert.equal(home.isVisible(), true);
        assert.equal(profile.isVisible(), false);
        assert.deepEqual(win.getHistory(), [`${base}/home?tab=feed`]);

        assert.deepEqual(lifecycle, [
            'home:activate:feed',
            'home:deactivate',
            'profile:activate:42',
            'home:activate:feed'
        ]);

        const initial = win.openInitialLink(`${base}/accueil`);
        assert.equal(initial instanceof NFrame, true);

        win.destroy();
    });

    it('gère les frames flottantes avec z-index croissant sans masquer la frame de fond', async () => {
        const win = NWindow.create();

        class BaseFrame extends NFrame {}
        class ModalFrame extends NFrame {}

        const base = win.getBaseUrl();
        win.registerFrame(`${base}/base`, BaseFrame, false)
            .registerFrame(`${base}/modal`, ModalFrame, true);

        const baseFrame = win.navigate(`${base}/base`);
        const modal = win.navigate(`${base}/modal`);

        assert.equal(win.getCurrentFrame(), modal);
        assert.equal(baseFrame.isVisible(), true);
        assert.equal(modal.isVisible(), true);
        assert.equal(Number(modal.getStyle('z-index')) > 1000, true);

        assert.equal(win.back(), true);
        assert.equal(win.getCurrentFrame(), baseFrame);

        win.destroy();
    });

    it('relaye et émet resume, pause, focus, blur et gère les ponts globaux scroll/resize', async () => {
        const win = NWindow.create();
        const events = [];

        class LifeFrame extends NFrame {
            onResume() { events.push('frame:resume'); return super.onResume(); }
            onPause() { events.push('frame:pause'); return super.onPause(); }
            onFocus() { events.push('frame:focus'); return super.onFocus(); }
            onBlur() { events.push('frame:blur'); return super.onBlur(); }
        }

        const base = win.getBaseUrl();
        win.registerFrame(`${base}/life`, LifeFrame);
        win.navigate(`${base}/life`);

        win.on('resume', () => events.push('win:resume'));
        win.on('pause', () => events.push('win:pause'));
        win.on('focus', () => events.push('win:focus'));
        win.on('blur', () => events.push('win:blur'));

        win.onResume().onFocus().onBlur().onPause();
        assert.deepEqual(events, [
            'frame:resume', 'win:resume',
            'frame:focus', 'win:focus',
            'frame:blur', 'win:blur',
            'frame:pause', 'win:pause'
        ]);

        let resizeCount = 0;
        const onResize = () => { resizeCount += 1; };
        assert.equal(win.on('resize', onResize), win);
        window.dispatchEvent(new Event('resize'));
        assert.equal(resizeCount >= 1, true);
        win.off('resize', onResize);

        assert.equal(win.scrollTo(0, 0), win);
        assert.equal(win.scrollTo({ top: 100, behavior: 'auto' }), win);

        win.destroy();
    });

    it('gère les décisions canActivate (allow, deny, redirect)', async () => {
        const win = NWindow.create();
        const events = [];

        const base = win.getBaseUrl();
        class LoginFrame extends NFrame {}
        class SecretFrame extends NFrame {
            static canActivate(params) {
                if (!params.isAuthenticated) {
                    return { status: 'redirect', url: `${base}/login` };
                }
                return params.isAdmin
                    ? { status: 'allow' }
                    : { status: 'deny', reason: 'forbidden' };
            }
        }

        win.registerFrame(`${base}/login`, LoginFrame)
            .registerFrame(`${base}/secret`, SecretFrame);
        win.on('navigation:redirect', (e) => events.push(`redirect:${e.url}`));
        win.on('navigation:denied', (e) => events.push(`denied:${e.reason}`));

        const redirected = win.navigate(`${base}/secret`);
        assert.equal(redirected instanceof LoginFrame, true);
        assert.equal(win.getCurrentFrame(), redirected);

        const denied = win.navigate({ link: `${base}/secret`, isAuthenticated: true, isAdmin: false });
        assert.equal(denied, null);

        const allowed = win.navigate({ link: `${base}/secret`, isAuthenticated: true, isAdmin: true });
        assert.equal(allowed instanceof SecretFrame, true);

        assert.deepEqual(events, [`redirect:${base}/login`, 'denied:forbidden']);

        win.destroy();
    });

    it('peut être instanciée avec NConfig, NLang et une option theme', async () => {
        NConfig.configure({ winTestUrl: 'https://nlib.test' });
        await NLang.init({
            language: 'fr',
            fallback: null,
            persist: false,
            languages: { fr: { hello: 'Bonjour' } }
        });

        const win = NWindow.create({ theme: 'dark' });
        try {
            await win.ready();
            assert.equal(win instanceof NWindow, true);
            assert.equal(NConfig.getString('winTestUrl'), 'https://nlib.test');
            assert.equal(NLang.get('hello'), 'Bonjour');
        } finally {
            NConfig.remove('winTestUrl');
            win.destroy();
        }
    });

    it('gère le thème et le style globaux via setGlobalTheme / setGlobalStyle', () => {
        NWindow.setGlobalTheme('dark').setGlobalStyle('outline');
        assert.equal(NWindow.getGlobalTheme(), 'dark');
        assert.equal(NWindow.getGlobalStyle(), 'outline');

        NWindow.setGlobalTheme('system');
        assert.equal(['light', 'dark'].includes(NWindow.getGlobalTheme()), true);

        NWindow.setGlobalTheme(null).setGlobalStyle(null);
        assert.equal(NWindow.getGlobalTheme(), null);
        assert.equal(NWindow.getGlobalStyle(), null);
    });

    it('propage applyLanguage() aux éléments .n-lang du DOM', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { greeting: 'Bonjour' },
                en: { greeting: 'Hello' }
            }
        });

        const win = NWindow.create();
        const label = NTag.create('p').setTextId('greeting').mount(win.container);
        assert.equal(label.text, 'Bonjour');

        NLang.setLanguage('en');
        const ret = win.applyLanguage();
        assert.equal(ret, win);
        assert.equal(label.text, 'Hello');

        win.destroy();
    });

    it('charge une langue via NWorker (loadFile sur baseUrl/lang/code.json) dans setLanguage() et applique les traductions', async () => {
        NConfig.configure({ baseUrl: 'https://app.example.com' });
        await NLang.init({
            language: 'fr',
            languages: { fr: { greeting: 'Bonjour' } }
        });

        const OriginalFetch = globalThis.fetch;
        try {
            globalThis.fetch = async (url) => {
                if (url === 'https://app.example.com/lang/es.json') {
                    return {
                        ok: true,
                        status: 200,
                        statusText: 'OK',
                        headers: new Headers({ 'content-type': 'application/json' }),
                        text: async () => JSON.stringify({ greeting: 'Hola' }),
                        json: async () => ({ greeting: 'Hola' })
                    };
                }
                return { ok: false, status: 404, statusText: 'Not Found', headers: new Headers(), text: async () => '' };
            };

            const win = NWindow.create();
            const label = NTag.create('p').setTextId('greeting').mount(win.container);
            let changedTo = null;
            win.on('language:change', ({ language }) => {
                changedTo = language;
            });

            const ok = await win.setLanguage('es');
            assert.equal(ok, true);
            assert.equal(NLang.getLanguage(), 'es');
            assert.equal(NStorage.getString('language'), 'es');
            assert.equal(document.documentElement.getAttribute('lang'), 'es');
            assert.equal(label.text, 'Hola');
            assert.equal(changedTo, 'es');

            const unknownOk = await win.setLanguage('zz');
            assert.equal(unknownOk, false);

            NStorage.remove('language');
            win.destroy();
        } finally {
            globalThis.fetch = OriginalFetch;
        }
    });

    it('résout language.language = auto selon la langue système disponible et bloque les langues non disponibles', async () => {
        NLang.destroy();
        NStorage.remove('language');
        const langConfig = {
            language: 'auto',
            availableLanguages: ['fr', 'en'],
            languages: {
                fr: { greeting: 'Bonjour' },
                en: { greeting: 'Hello' }
            }
        };

        const win = NWindow.create({ language: langConfig });
        await win.ready();

        assert.equal(NLang.hasAvailableLanguages(), true);
        assert.equal(['fr', 'en'].includes(NLang.getLanguage()), true);

        const blocked = await win.setLanguage('de');
        assert.equal(blocked, false);

        NStorage.remove('language');
        NLang.destroy();
        NConfig.configure({ language: null });
        win.destroy();
    });

    it('charge un dictionnaire JSON via loadFile si url est fourni et le synchronise via addLanguage', async () => {
        NLang.destroy();
        NStorage.remove('language');
        await NLang.init({
            language: 'fr',
            languages: { fr: { greeting: 'Bonjour' } }
        });

        let fetchCalls = 0;
        const OriginalFetch = globalThis.fetch;
        let win = null;
        try {
            globalThis.fetch = async (url) => {
                fetchCalls += 1;
                if (String(url).endsWith('/locales/it.json')) {
                    return {
                        ok: true,
                        status: 200,
                        statusText: 'OK',
                        headers: new Headers({ 'content-type': 'application/json' }),
                        text: async () => JSON.stringify({ greeting: 'Ciao' }),
                        json: async () => ({ greeting: 'Ciao' })
                    };
                }
                return { ok: false, status: 404, statusText: 'Not Found', headers: new Headers(), text: async () => '' };
            };

            win = NWindow.create();
            const label = NTag.create('p').setTextId('greeting').mount(win.container);

            const ok = await win.setLanguage('it', '/locales/it.json');
            assert.equal(ok, true);
            assert.equal(fetchCalls, 1);
            assert.equal(NLang.getLanguage(), 'it');
            assert.equal(label.text, 'Ciao');

            // Si la langue existe déjà dans NLang, aucun nouveau chargement réseau n'est effectué
            const okCached = await win.setLanguage('it', '/locales/it.json');
            assert.equal(okCached, true);
            assert.equal(fetchCalls, 1);
        } finally {
            globalThis.fetch = OriginalFetch;
            NStorage.remove('language');
            NLang.destroy();
            win?.destroy();
        }
    });

    it('synchronise journalId via onRequest("recordJournal") et émet newJournal', async () => {
        const origRequestWorker = NWorker.requestWorker;
        NWorker.requestWorker = async (action, params) => {
            if (action === 'request' && params?.type === 'getJournal') {
                return {
                    id: 'req_1',
                    action,
                    params,
                    result: {
                        data: [{ id: 5, table: 'users', type: 'insert' }],
                        latestId: 5
                    }
                };
            }
            return { result: null };
        };

        try {
            const win = NWindow.create();
            await win.ready();

            let received = null;
            win.on('newJournal', (payload) => {
                received = payload;
            });

            const handled = await win.onRequest('recordJournal');
            assert.equal(handled, true);
            await new Promise((resolve) => setTimeout(resolve, 0));

            assert.equal(win.journalId, 5);
            assert.equal(received?.id, 5);
            assert.equal(received?.journal?.length, 1);

            const unknown = await win.onRequest('unknownAction');
            assert.equal(unknown.success, false);
            assert.equal(unknown.code, 'MAIN_ACTION_NOT_HANDLED');

            win.destroy();
        } finally {
            NWorker.requestWorker = origRequestWorker;
        }
    });

    it('ne re-navigue pas dans back() si defaultLink correspond à la frame courante', async () => {
        const win = NWindow.create();
        class HomeFrame extends NFrame {}
        const base = win.getBaseUrl();
        const homeUrl = `${base}/home`;
        win.registerFrame(homeUrl, HomeFrame);

        let activateCount = 0;
        const origBringToFront = win.bringToFront.bind(win);
        win.bringToFront = (frame, params) => {
            activateCount += 1;
            return origBringToFront(frame, params);
        };

        win.navigate(homeUrl);
        assert.equal(activateCount, 1);

        win.back(homeUrl);
        assert.equal(activateCount, 1);

        win.destroy();
    });

    it('parcourt les frames via forEach() et forEachAsync()', async () => {
        const win = NWindow.create();
        class PageA extends NFrame {}
        class PageB extends NFrame {}
        class PageC extends NFrame {}
        const base = win.getBaseUrl();
        win.registerFrame(`${base}/a`, PageA);
        win.registerFrame(`${base}/b`, PageB);
        win.registerFrame(`${base}/c`, PageC);

        win.navigate(`${base}/a`);
        win.navigate(`${base}/b`);
        win.navigate(`${base}/c`);

        const syncVisited = [];
        const ret = win.forEach((frame, index) => {
            syncVisited.push(`${index}:${frame.getUrl()}`);
        });
        assert.equal(ret, win);
        assert.deepEqual(syncVisited, [`0:${base}/a`, `1:${base}/b`, `2:${base}/c`]);

        const syncStopped = [];
        win.forEach((frame) => {
            syncStopped.push(frame.getUrl());
            if (frame.getUrl() === `${base}/b`) return false;
        });
        assert.deepEqual(syncStopped, [`${base}/a`, `${base}/b`]);

        const asyncVisited = [];
        const asyncRet = await win.forEachAsync(async (frame, index) => {
            await Promise.resolve();
            asyncVisited.push(`${index}:${frame.getUrl()}`);
            if (frame.getUrl() === `${base}/b`) return false;
        });
        assert.equal(asyncRet, win);
        assert.deepEqual(asyncVisited, [`0:${base}/a`, `1:${base}/b`]);

        win.destroy();
    });

    it('exécute fetchData() séquentiellement avec validation et NWorker.requestWorker()', async () => {
        const origRequestWorker = NWorker.requestWorker;
        const calls = [];
        NWorker.requestWorker = async (action, params) => {
            calls.push({ action, params });
            if (params?.type === 'getUser') {
                return { success: true, id: 7, name: 'Madi' };
            }
            if (params?.type === 'getOrders') {
                return { success: true, items: ['A', 'B'] };
            }
            throw new Error('Erreur simulée');
        };

        try {
            const win = NWindow.create();
            const results = await win.fetchData([
                { resultKey: '', params: { type: 'ignored' } },
                { resultKey: 'user', params: { type: 'getUser' } },
                {
                    resultKey: 'orders',
                    validate: (acc) => (acc.user?.id === 7 ? { type: 'getOrders', userId: acc.user.id } : null)
                },
                {
                    resultKey: 'skipped',
                    validate: () => null
                },
                {
                    resultKey: 'failed',
                    params: { type: 'boom' }
                }
            ]);

            assert.equal(calls.length, 3);
            assert.equal(calls[0].action, 'request');
            assert.equal(results.user.id, 7);
            assert.deepEqual(results.orders.items, ['A', 'B']);
            assert.equal('skipped' in results, false);
            assert.equal('failed' in results, false);

            win.destroy();
        } finally {
            NWorker.requestWorker = origRequestWorker;
        }
    });
});
