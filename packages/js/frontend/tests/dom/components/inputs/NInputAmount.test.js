import { describe, it, assert } from '../../../index.js';
import { NInputAmount, NInputUnit } from '../../../../index.js';

describe('NInputAmount (dom/components/inputs/NInputAmount.js)', () => {
    it('hérite de NInputUnit, formate les montants et nettoie getValue()', () => {
        const amount = new NInputAmount({
            label: 'Montant',
            unit: '€',
            value: '12345.67',
            maxValue: 50000
        });

        assert.equal(amount instanceof NInputUnit, true);
        assert.equal(amount.hasClass('n-inputamount'), true);
        assert.equal(amount.getInputTag().getAttr('data-format'), 'number');
        assert.equal(amount.getUnit(), '€');
        assert.equal(amount.getInputValue(), '12 345.67');
        assert.equal(amount.getValue(), '12345.67');
        assert.equal(amount.getNumberValue(), 12345.67);

        // Plafond maxValue lors du formatage
        amount.setInputValue('99999');
        assert.equal(amount.getInputValue(), '50 000');

        // Saisie interactive
        amount.getInputTag().setValue('2500.5');
        amount.getInputTag().element.dispatchEvent(new Event('input', { bubbles: true }));
        assert.equal(amount.getInputValue(), '2 500.5');
        assert.equal(amount.getValue(), '2500.5');

        amount.destroy();
        assert.equal(amount.isDestroyed, true);
    });
});
