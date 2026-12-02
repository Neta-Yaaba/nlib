import { describe, it, assert } from '../../../index.js';
import { NDataList, NOption, NPopup, NRequestPanel } from '../../../../index.js';

describe('NDataList (dom/components/panels/NDataList.js)', () => {
    it('hérite de NPopup, encapsule NRequestPanel et émet itemselect', async () => {
        const list = new NDataList({
            autoMount: false,
            dataList: [
                { id: 1, ITEM_TITLE: 'Alice', ITEM_VALUE: 'alice' },
                { id: 2, ITEM_TITLE: 'Bob', ITEM_VALUE: 'bob' }
            ]
        });

        assert.equal(list instanceof NPopup, true);
        assert.equal(list.hasClass('n-datalist'), true);
        assert.equal(list.getPanelTag() instanceof NRequestPanel, true);
        assert.equal(list.getDefaultItemClass(), NOption);
        assert.equal(list.getItemCount(), 2);
        assert.equal(list.getItemAt(0).getItemTitle(), 'Alice');

        // Recherche locale
        const matches = await list.search('bob', true);
        assert.equal(matches.length, 1);

        // Sélection d'un élément
        let selectedItem = null;
        list.on('itemselect', (ev) => { selectedItem = (ev?.detail ?? ev).item; });
        list.show(false);
        assert.equal(list.isShow(), true);
        list.getItemAt(1).element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(selectedItem, list.getItemAt(1));
        assert.equal(list.isShow(), false);

        // Nettoyage des éléments
        list.clearItems();
        assert.equal(list.getItemCount(), 0);

        list.destroy();
        assert.equal(list.isDestroyed, true);
    });
});
