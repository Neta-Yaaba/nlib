import { describe, it, assert } from '../../index.js';
import { NEditText, NTag } from '../../../index.js';
import { NLang } from '../../../../backend/index.js';

describe('NEditText (dom/elements/NEditText.js)', () => {
    it('hérite de NTag, gère les types textuels, pattern, longueur et validation', () => {
        const tb = NEditText.create({
            type: 'email',
            name: 'email',
            placeholder: 'nom@exemple.com',
            required: true,
            value: 'alice@example.com'
        });

        assert.equal(tb instanceof NTag, true);
        assert.equal(tb.hasClass('n-edittext'), true);
        assert.equal(tb.type, 'email');
        assert.equal(tb.getValue(), 'alice@example.com');
        assert.equal(tb.isValid(), true);

        tb.setValue('pas-un-email');
        assert.equal(tb.isValid(), false);

        tb.setCustomValidity('Erreur custom');
        assert.equal(tb.getValidationMessage(), 'Erreur custom');
        tb.setCustomValidity('');

        tb.setType('password').setMinLength(8).setMaxLength(32).clear();
        assert.equal(tb.type, 'password');
        assert.equal(tb.getValue(), '');

        tb.setText('Via setText');
        assert.equal(tb.getValue(), 'Via setText');

        tb.setDisabled(true).setReadOnly(true);
        assert.equal(tb.isDisabled(), true);
        assert.equal(tb.isReadOnly(), true);
        tb.setDisabled(false).setReadOnly(false);
        assert.equal(tb.isDisabled(), false);
        assert.equal(tb.isReadOnly(), false);

        tb.destroy();
    });

    it('gère la traduction du placeholder via setPlaceholderTextId()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { emailHint: 'Votre e-mail' },
                en: { emailHint: 'Your email' }
            }
        });

        const tb = NEditText.create().setPlaceholderTextId('emailHint');
        assert.equal(tb.getPlaceholderTextId(), 'emailHint');
        assert.equal(tb.getPlaceholder(), 'Votre e-mail');
        assert.equal(tb.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        tb.applyLanguage();
        assert.equal(tb.getPlaceholder(), 'Your email');

        tb.setPlaceholder('Fixe');
        assert.equal(tb.getPlaceholder(), 'Fixe');
        assert.equal(tb.getPlaceholderTextId(), null);
        assert.equal(tb.hasClass('n-lang'), false);

        tb.destroy();
    });
});
