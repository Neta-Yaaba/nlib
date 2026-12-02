import { describe, it, assert } from '../../../index.js';
import { NButton, NDataList, NInputText, NInputUnit } from '../../../../index.js';

describe('NInputUnit (dom/components/inputs/NInputUnit.js)', () => {
    it('hérite de NInputText, gère le bouton unité et la liste d\'unités', () => {
        const field = new NInputUnit({
            label: 'Longueur',
            unit: 'm',
            value: '12',
            unitDataList: [
                { ID: 1, ITEM_TITLE: 'cm', ITEM_VALUE: 'cm' },
                { ID: 2, ITEM_TITLE: 'm', ITEM_VALUE: 'm' }
            ]
        });

        assert.equal(field instanceof NInputText, true);
        assert.equal(field.hasClass('n-inputunit'), true);
        assert.equal(field.getUnit(), 'm');
        assert.equal(field.getUnitButtonTag() instanceof NButton, true);
        assert.equal(field.getUnitButtonTag().text, 'm');
        assert.equal(field.getUnitDataListTag() instanceof NDataList, true);
        assert.equal(field.getUnitDataListTag().getItemCount(), 2);

        // Changement d'unité via setUnit
        field.setUnit('km');
        assert.equal(field.getUnit(), 'km');
        assert.equal(field.getUnitButtonTag().text, 'km');

        // Ouverture de la liste d'unités au clic et sélection
        field.getUnitButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(field.getUnitDataListTag().isShow(), true);

        let unitEvent = null;
        field.on('unititemselect', (ev) => { unitEvent = ev?.detail ?? ev; });
        field.onUnitItemSelect(field.getUnitDataListTag().getItemAt(0));
        assert.equal(field.getUnit(), 'cm');
        assert.equal(field.getUnitButtonTag().text, 'cm');
        assert.equal(unitEvent.unit, 'cm');

        field.destroy();
        assert.equal(field.isDestroyed, true);
    });
});
