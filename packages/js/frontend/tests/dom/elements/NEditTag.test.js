import { describe, it, assert } from '../../index.js';
import { NEditTag, NTag } from '../../../index.js';
import { NLang } from '../../../../backend/index.js';

describe('NEditTag (dom/elements/NEditTag.js)', () => {
    it('hérite de NTag, configure contenteditable, data-placeholder et value', () => {
        const ed = NEditTag.create({
            tagName: 'span',
            placeholder: 'Saisir...',
            spellcheck: false,
            value: 'Initial'
        });

        assert.equal(ed instanceof NTag, true);
        assert.equal(ed.tagName, 'span');
        assert.equal(ed.hasClass('n-edittag'), true);
        assert.equal(ed.isEditable(), true);
        assert.equal(ed.placeholder, 'Saisir...');
        assert.equal(ed.getAttr('spellcheck'), 'false');
        assert.equal(ed.getValue(), 'Initial');

        ed.setEditable('plaintext-only');
        assert.equal(ed.editable, 'plaintext-only');
        assert.equal(ed.isEditable(), true);

        ed.setEditable(false);
        assert.equal(ed.isEditable(), false);

        ed.setPlaceholder(null);
        assert.equal(ed.placeholder, '');

        ed.clear();
        assert.equal(ed.getValue(), '');

        ed.setText('Via setText');
        assert.equal(ed.getValue(), 'Via setText');

        // Mode disabled préservant editable ('plaintext-only')
        ed.setEditable('plaintext-only').setDisabled(true);
        assert.equal(ed.isDisabled(), true);
        assert.equal(ed.disabled, true);
        assert.equal(ed.hasClass('n-edittag--disabled'), true);
        assert.equal(ed.getAttr('aria-disabled'), 'true');
        assert.equal(ed.getAttr('tabindex'), '-1');
        assert.equal(ed.isEditable(), false);

        ed.setDisabled(false);
        assert.equal(ed.isDisabled(), false);
        assert.equal(ed.hasClass('n-edittag--disabled'), false);
        assert.equal(ed.hasAttr('aria-disabled'), false);
        assert.equal(ed.hasAttr('tabindex'), false);
        assert.equal(ed.editable, 'plaintext-only');
        assert.equal(ed.isEditable(), true);

        ed.destroy();
    });

    it('gère la traduction de data-placeholder via setPlaceholderTextId()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { editorHint: 'Écrire un message...' },
                en: { editorHint: 'Write a message...' }
            }
        });

        const ed = NEditTag.create().setPlaceholderTextId('editorHint');
        assert.equal(ed.getPlaceholderTextId(), 'editorHint');
        assert.equal(ed.getPlaceholder(), 'Écrire un message...');
        assert.equal(ed.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        ed.applyLanguage();
        assert.equal(ed.getPlaceholder(), 'Write a message...');

        ed.setPlaceholder('Placeholder fixe');
        assert.equal(ed.getPlaceholder(), 'Placeholder fixe');
        assert.equal(ed.getPlaceholderTextId(), null);
        assert.equal(ed.hasClass('n-lang'), false);

        ed.destroy();
    });
});
