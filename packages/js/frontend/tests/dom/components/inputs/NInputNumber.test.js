import { describe, it, assert } from '../../../index.js';
import { NButton, NInputNumber, NInputText } from '../../../../index.js';

describe('NInputNumber (dom/components/inputs/NInputNumber.js)', () => {
    it('hérite de NInputText, gère step/min/max et les boutons +/-', () => {
        const field = new NInputNumber({
            label: 'Quantité',
            min: 1,
            max: 5,
            step: 2,
            value: 2,
            lessButton: true,
            moreButton: true
        });

        assert.equal(field instanceof NInputText, true);
        assert.equal(field.hasClass('n-inputnumber'), true);
        assert.equal(field.getInputType(), 'number');
        assert.equal(field.getStep(), 2);
        assert.equal(field.getMin(), 1);
        assert.equal(field.getMax(), 5);
        assert.equal(field.getMoreButtonTag() instanceof NButton, true);
        assert.equal(field.getLessButtonTag() instanceof NButton, true);

        // Incrément borné à max (2 + 2 = 4, puis 4 + 2 -> 5)
        field.getMoreButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getNumberValue(), 4);
        field.getMoreButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getNumberValue(), 5);

        // Décrément borné à min (5 - 2 = 3, 3 - 2 = 1, 1 - 2 -> 1)
        field.getLessButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getNumberValue(), 3);
        field.getLessButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getNumberValue(), 1);
        field.getLessButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getNumberValue(), 1);

        field.destroy();
        assert.equal(field.isDestroyed, true);
    });
});
