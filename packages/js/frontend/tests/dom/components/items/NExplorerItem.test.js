import { describe, it, assert } from '../../../index.js';
import { NCheckBox, NExplorerItem, NImage, NItem } from '../../../../index.js';

describe('NExplorerItem (dom/components/items/NExplorerItem.js)', () => {
    it('hérite de NItem, gère init(), checkable et displayData()', async () => {
        const item = NExplorerItem.create();
        item.setData({ id: 1, title: 'Contrat.pdf', resume: '240 Ko', image: '/doc.png' });

        assert.equal(item instanceof NItem, true);
        assert.equal(item.hasClass('n-exploreritem'), true);
        assert.equal(item.getCheckTag() instanceof NCheckBox, true);
        assert.equal(item.getImageTag() instanceof NImage, true);
        assert.equal(item.getTitleTag().text, 'Contrat.pdf');
        assert.equal(item.getSummaryTag().text, '240 Ko');
        assert.equal(item.isChecked(), false);

        item.setChecked(true);
        assert.equal(item.isChecked(), true);
        assert.equal(item.isSelected(), true);
        assert.equal(item.hasClass('n-exploreritem--selected'), true);

        item.setCheckable(false);
        assert.equal(item.isCheckable(), false);

        item.destroy();

        // Mode sans éléments par défaut via surcharge de init()
        class CustomExplorerItem extends NExplorerItem {
            init(options = {}) {
                NItem.prototype.init.call(this, options);
            }
        }
        const customItem = CustomExplorerItem.create();
        customItem.setData({ id: 2, title: 'Brut' });
        assert.equal(customItem.getCheckTag(), null);
        assert.equal(customItem.getTitleTag(), null);
        assert.equal(customItem.element.children.length, 0);
        customItem.destroy();
    });
});
