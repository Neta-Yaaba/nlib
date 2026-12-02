import { describe, it, assert } from '../../../index.js';
import { NDataList, NEditText, NInput, NTag } from '../../../../index.js';

describe('NInput (dom/components/inputs/NInput.js)', () => {
    it('hérite de NTag, gère label/requis/icône/validation/erreur et datalist', () => {
        const field = new NInput({
            label: 'Code postal',
            required: true,
            placeholder: '75001',
            example: '5 chiffres',
            clearable: true,
            validationRegex: /^\d{5}$/,
            autoValidate: true
        });

        assert.equal(field instanceof NTag, true);
        assert.equal(field.hasClass('n-input'), true);
        assert.equal(field.getInputTag() instanceof NEditText, true);
        assert.equal(field.getTextDisplay(), 'Code postal');
        assert.equal(field.isRequired(), true);
        assert.equal(field.getPlaceholder(), '75001');
        assert.equal(field.getExample(), '5 chiffres');

        // Validation invalide puis valide
        field.setValue('12');
        assert.equal(field.isValid(), false);
        assert.equal(field.getState(), NInput.STATE.ERROR);
        assert.equal(field.hasClass('n-input--invalid'), true);

        field.setValue('75001').setInputValue('75001');
        assert.equal(field.isValid(), true);
        assert.equal(field.getState(), NInput.STATE.NORMAL);
        assert.equal(field.getNumberValue(), 75001);

        // DataList intégrée
        field.addInputDataListItem('75001', 'Paris 1er');
        assert.equal(field.getInputDataListTag() instanceof NDataList, true);
        assert.equal(field.getInputDataListTag().getItemCount(), 1);

        // Réinitialisation
        field.reset();
        assert.equal(field.getValue(), null);
        assert.equal(field.getInputValue(), '');
        assert.equal(field.getState(), NInput.STATE.NORMAL);

        field.destroy();
        assert.equal(field.isDestroyed, true);
    });
});
