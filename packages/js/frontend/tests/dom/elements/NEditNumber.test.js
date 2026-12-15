import { describe, it, assert } from '../../index.js';
import { NEditNumber, NTag } from '../../../index.js';
import { NLang } from '../../../../backend/index.js';

describe('NEditNumber (dom/elements/NEditNumber.js)', () => {
    it('hérite de NTag, gère number/range, min/max/step et getValueAsNumber', () => {
        const nb = NEditNumber.create({
            name: 'qty',
            min: 1,
            max: 10,
            step: 0.5,
            value: 4.5
        });

        assert.equal(nb instanceof NTag, true);
        assert.equal(nb.hasClass('n-editnumber'), true);
        assert.equal(nb.type, 'number');
        assert.equal(nb.getValueAsNumber(), 4.5);
        assert.equal(nb.isValid(), true);

        nb.setValue(20);
        assert.equal(nb.isValid(), false);

        nb.setType('range');
        assert.equal(nb.type, 'range');

        nb.setType('number').clear();
        assert.equal(nb.getValueAsNumber(), null);

        nb.setText('7.5');
        assert.equal(nb.getValueAsNumber(), 7.5);

        nb.setDisabled(true).setReadOnly(true);
        assert.equal(nb.isDisabled(), true);
        assert.equal(nb.isReadOnly(), true);
        nb.setDisabled(false).setReadOnly(false);
        assert.equal(nb.isDisabled(), false);
        assert.equal(nb.isReadOnly(), false);

        nb.destroy();
    });

    it('gère la traduction du placeholder via setPlaceholderTextId()', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { qtyHint: 'Quantité' },
                en: { qtyHint: 'Quantity' }
            }
        });

        const nb = NEditNumber.create().setPlaceholderTextId('qtyHint');
        assert.equal(nb.getPlaceholderTextId(), 'qtyHint');
        assert.equal(nb.getPlaceholder(), 'Quantité');
        assert.equal(nb.hasClass('n-lang'), true);

        NLang.setLanguage('en');
        nb.applyLanguage();
        assert.equal(nb.getPlaceholder(), 'Quantity');

        nb.setPlaceholder('0');
        assert.equal(nb.getPlaceholder(), '0');
        assert.equal(nb.getPlaceholderTextId(), null);
        assert.equal(nb.hasClass('n-lang'), false);

        nb.destroy();
    });
});
