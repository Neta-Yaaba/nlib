import { describe, it, assert } from '../../index.js';
import { NImage, NTag } from '../../../index.js';
import { NLang } from '../../../../backend/index.js';

describe('NImage (dom/elements/NImage.js)', () => {
    it('hérite de NTag, crée une balise img et gère src, alt, loading, decoding et crossOrigin', () => {
        const img = new NImage({
            src: '/logo.png',
            alt: 'Logo NLib',
            loading: 'lazy',
            decoding: 'async',
            crossOrigin: 'anonymous',
            width: 120,
            height: 60
        });

        assert.equal(img instanceof NTag, true);
        assert.equal(img.tagName, 'img');
        assert.equal(img.src, '/logo.png');
        assert.equal(img.alt, 'Logo NLib');
        assert.equal(img.text, 'Logo NLib');

        img.setText('Nouveau texte');
        assert.equal(img.alt, 'Nouveau texte');
        img.text = 'Via setter';
        assert.equal(img.alt, 'Via setter');
        assert.equal(img.getAttr('loading'), 'lazy');
        assert.equal(img.getAttr('decoding'), 'async');
        assert.equal(img.getAttr('crossorigin'), 'anonymous');
        assert.equal(img.getAttr('width'), '120');
        assert.equal(img.getAttr('height'), '60');
        assert.equal(img.isLoaded(), false);
        assert.deepEqual(img.getNaturalSize(), { width: 0, height: 0 });

        img.setSrc(null).setCrossOrigin(null);
        assert.equal(img.src, '');
        assert.equal(img.hasAttr('crossorigin'), false);

        img.destroy();
    });

    it('applique fallbackSrc une seule fois en cas d\'erreur et se nettoie à la destruction', () => {
        const img = new NImage({
            src: '/broken.png',
            fallbackSrc: '/fallback.png'
        });

        img.element.dispatchEvent(new Event('error'));
        assert.equal(img.src, '/fallback.png');

        // Réinitialisation lors d'un nouveau setSrc()
        img.setSrc('/other-broken.png');
        img.element.dispatchEvent(new Event('error'));
        assert.equal(img.src, '/fallback.png');

        img.setFallbackSrc(null);
        img.setSrc('/third-broken.png');
        img.element.dispatchEvent(new Event('error'));
        assert.equal(img.src, '/third-broken.png');

        img.destroy();
        assert.equal(img.isDestroyed, true);
    });

    it('redirige setTextId/getTextId/getTextParams vers alt et nettoie n-lang sur setText()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { avatarAlt: 'Avatar de {name}' },
                en: { avatarAlt: "{name}'s avatar" }
            }
        });

        const img = new NImage({
            src: '/avatar.png',
            textId: 'avatarAlt',
            textParams: { name: 'Madi' }
        });

        assert.equal(img.alt, 'Avatar de Madi');
        assert.equal(img.getTextId(), 'avatarAlt');
        assert.equal(img.getAltTextId(), 'avatarAlt');
        assert.deepEqual(img.getTextParams(), { name: 'Madi' });
        assert.equal(img.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        img.applyLanguage();
        assert.equal(img.alt, "Madi's avatar");

        img.setText('Texte fixe');
        assert.equal(img.alt, 'Texte fixe');
        assert.equal(img.getTextId(), null);
        assert.equal(img.getAltTextId(), null);
        assert.equal(img.getTextParams(), null);
        assert.equal(img.hasClass('n-lang'), false);

        img.destroy();
    });
});
