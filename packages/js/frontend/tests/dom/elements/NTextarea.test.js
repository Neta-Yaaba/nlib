import { describe, it, assert } from '../../index.js';
import { NTextarea, NTag } from '../../../index.js';
import { NLang } from '../../../../backend/index.js';

describe('NTextarea (dom/elements/NTextarea.js)', () => {
    it('hérite de NTag, crée une balise textarea et gère rows, cols, wrap, readonly et validation', () => {
        const ta = NTextarea.create({
            name: 'bio',
            placeholder: 'Bio...',
            rows: 5,
            cols: 40,
            wrap: 'soft',
            minLength: 3,
            maxLength: 200,
            value: 'Bonjour'
        });

        assert.equal(ta instanceof NTag, true);
        assert.equal(ta.tagName, 'textarea');
        assert.equal(ta.hasClass('n-textarea'), true);
        assert.equal(ta.name, 'bio');
        assert.equal(ta.placeholder, 'Bio...');
        assert.equal(ta.rows, 5);
        assert.equal(ta.cols, 40);
        assert.equal(ta.getValue(), 'Bonjour');
        assert.equal(ta.isValid(), true);

        ta.setReadOnly(true).setDisabled(true);
        assert.equal(ta.isReadOnly(), true);
        assert.equal(ta.isDisabled(), true);

        ta.setReadOnly(false).setDisabled(false).setRequired(true).clear();
        assert.equal(ta.getValue(), '');
        assert.equal(ta.isValid(), false);

        ta.setText('Via setText');
        assert.equal(ta.getValue(), 'Via setText');

        ta.destroy();
    });

    it('gère la traduction du placeholder via setPlaceholderTextId()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { bioHint: 'Votre biographie...' },
                en: { bioHint: 'Your biography...' }
            }
        });

        const ta = NTextarea.create().setPlaceholderTextId('bioHint');
        assert.equal(ta.getPlaceholderTextId(), 'bioHint');
        assert.equal(ta.getPlaceholder(), 'Votre biographie...');
        assert.equal(ta.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        ta.applyLanguage();
        assert.equal(ta.getPlaceholder(), 'Your biography...');

        ta.setPlaceholder('Fixe');
        assert.equal(ta.getPlaceholder(), 'Fixe');
        assert.equal(ta.getPlaceholderTextId(), null);
        assert.equal(ta.hasClass('n-lang'), false);

        ta.destroy();
    });
});
