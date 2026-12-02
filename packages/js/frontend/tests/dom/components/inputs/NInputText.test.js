import { describe, it, assert } from '../../../index.js';
import { NInput, NInputText, NOption } from '../../../../index.js';

describe('NInputText (dom/components/inputs/NInputText.js)', () => {
    it('hérite de NInput, synchronise saisie/valeur et valide min/max', () => {
        const field = new NInputText({
            label: 'Code',
            minLength: 3,
            maxLength: 5
        });

        assert.equal(field instanceof NInput, true);
        assert.equal(field.hasClass('n-input'), true);
        assert.equal(field.hasClass('n-inputtext'), true);
        assert.equal(field.getInputType(), 'text');

        // Synchronisation setValue -> inputValue
        field.setValue('AB');
        assert.equal(field.getInputValue(), 'AB');
        assert.equal(field.validate().code, 'minlength');

        field.setValue('ABCDEF');
        assert.equal(field.validate().code, 'maxlength');

        field.setValue('ABCD');
        assert.equal(field.validate().isValid, true);

        // Synchronisation saisie -> value
        field.getInputTag().setValue('XYZ');
        field.getInputTag().element.dispatchEvent(new Event('input', { bubbles: true }));
        assert.equal(field.getValue(), 'XYZ');

        // Sélection depuis NDataList
        const opt = new NOption({ data: { ID: 1, ITEM_TITLE: 'Paris', ITEM_VALUE: 'PAR' } });
        field.onItemSelect(opt);
        assert.equal(field.getValue(), 'PAR');
        assert.equal(field.getInputValue(), 'Paris');

        opt.destroy();
        field.destroy();
        assert.equal(field.isDestroyed, true);
    });
});
