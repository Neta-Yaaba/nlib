import { describe, it, assert } from '../../../index.js';
import { NInput, NInputRadio, NRadioOption, NRequestPanel } from '../../../../index.js';

describe('NInputRadio (dom/components/inputs/NInputRadio.js)', () => {
    it('hérite de NInput, gère les NRadioOption et la sélection unique', () => {
        const group = new NInputRadio({
            label: 'Livraison',
            dataList: [
                { id: 1, ITEM_TITLE: 'Standard', ITEM_VALUE: 'standard' },
                { id: 2, ITEM_TITLE: 'Express', ITEM_VALUE: 'express' }
            ],
            value: 'standard'
        });

        assert.equal(group instanceof NInput, true);
        assert.equal(group.hasClass('n-inputradio'), true);
        assert.equal(group.getRadioDataListTag() instanceof NRequestPanel, true);
        assert.equal(group.getRadioDataListTag().getItemCount(), 2);
        assert.equal(group.getRadioDataListTag().getItemAt(0) instanceof NRadioOption, true);
        assert.equal(group.getValue(), 'standard');
        assert.equal(group.getRadioDataListTag().getItemAt(0).isChecked(), true);
        assert.equal(group.getRadioDataListTag().getItemAt(1).isChecked(), false);

        // Clic sur la deuxième option
        group.getRadioDataListTag().getItemAt(1).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(group.getValue(), 'express');
        assert.equal(group.getRadioDataListTag().getItemAt(0).isChecked(), false);
        assert.equal(group.getRadioDataListTag().getItemAt(1).isChecked(), true);

        // Désélection via setValue(null)
        group.setValue(null);
        assert.equal(group.getValue(), null);
        assert.equal(group.getRadioDataListTag().getItemAt(1).isChecked(), false);

        group.destroy();
        assert.equal(group.isDestroyed, true);
    });
});
