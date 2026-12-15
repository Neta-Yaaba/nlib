import { describe, it, assert } from '../../../index.js';
import { NFrame, NTag } from '../../../../index.js';
import { NLang } from '../../../../../backend/index.js';

describe('NFrame (dom/components/frames/NFrame.js)', () => {
    it('hérite de NTag, configure titre, lien, mode flottant et appelle init() + applyLanguage()', async () => {
        const calls = [];
        class CustomFrame extends NFrame {
            init(options = {}) {
                super.init(options);
                calls.push('init');
                this.setTitle('Accueil');
            }
            applyLanguage() {
                calls.push('applyLanguage');
                return this;
            }
        }

        const frame = CustomFrame.create({
            url: 'https://app.example.com/home',
            backUrl: 'https://app.example.com/start',
            overlay: true,
            pullToRefresh: true
        });

        await Promise.resolve();

        assert.equal(frame instanceof NTag, true);
        assert.equal(frame.hasClass('n-frame'), true);
        assert.equal(frame.hasClass('n-frame--overlay'), true);
        assert.deepEqual(calls, ['init']);
        assert.equal(frame.applyLanguage(), frame);
        assert.deepEqual(calls, ['init', 'applyLanguage']);
        assert.equal(frame.getTitle(), 'Accueil');
        assert.equal(frame.getUrl(), 'https://app.example.com/home');
        assert.equal(frame.matchesUrl('https://app.example.com/home'), true);
        assert.equal(frame.matchesUrl('https://app.example.com/other'), false);
        assert.equal(frame.getBackUrl(), 'https://app.example.com/start');
        assert.equal(frame.canGoBack(), true);
        assert.equal(frame.isOverlay(), true);
        assert.equal(frame.isPullToRefresh(), true);

        frame.setOverlay(false);
        assert.equal(frame.hasClass('n-frame--overlay'), false);

        frame.destroy();
    });

    it('gère les zones d\'alerte, les événements de cycle de vie et la fabrique statique', () => {
        const frame = NFrame.create({ title: 'Liste', url: 'https://app.example.com/list' });
        assert.equal(frame instanceof NFrame, true);
        assert.equal(frame.getWindow(), document.body?._nwindow ?? null);

        assert.deepEqual(NFrame.canActivate({}), { status: 'allow' });

        assert.equal(frame.verifyAlert([]), true);
        assert.equal(frame.verifyAlert([{ id: 1 }]), false);
        assert.equal(frame.verifyAlert({ error: 'ERR', message: 'Accès refusé' }), true);
        frame.hideAlert();

        const events = [];
        frame.on('activate', () => events.push('activate'));
        frame.on('deactivate', () => events.push('deactivate'));
        frame.on('pullToRefresh', () => events.push('ptr'));

        assert.equal(frame.onActivate().onDeactivate().onResume().onPause().onFocus().onBlur().onPullToRefresh(), frame);
        assert.deepEqual(events, ['activate', 'deactivate', 'ptr']);

        frame.destroy();
    });

    it('redirige setTitleTextId() vers #title et nettoie n-lang sur setTitle()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { pageTitle: 'Profil de {user}' },
                en: { pageTitle: "{user}'s profile" }
            }
        });

        const frame = NFrame.create({
            titleTextId: 'pageTitle',
            titleTextParams: { user: 'Madi' }
        });

        assert.equal(frame.getTitle(), 'Profil de Madi');
        assert.equal(frame.getTitleTextId(), 'pageTitle');
        assert.deepEqual(frame.getTitleTextParams(), { user: 'Madi' });
        assert.equal(frame.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        frame.applyLanguage();
        assert.equal(frame.getTitle(), "Madi's profile");

        frame.setTitle('Titre fixe');
        assert.equal(frame.getTitle(), 'Titre fixe');
        assert.equal(frame.getTitleTextId(), null);
        assert.equal(frame.getTitleTextParams(), null);
        assert.equal(frame.hasClass('n-lang'), false);

        frame.destroy();
    });
});
