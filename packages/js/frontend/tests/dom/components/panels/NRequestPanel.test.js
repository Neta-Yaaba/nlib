import { describe, it, assert } from '../../../index.js';
import { NItem, NRequestPanel, NTag } from '../../../../index.js';
import { NWorker } from '../../../../../backend/index.js';

describe('NRequestPanel (dom/components/panels/NRequestPanel.js)', () => {
    it('hérite de NTag, gère setDataList, addDataList, recherche locale et suppression d\'items', async () => {
        const panel = new NRequestPanel({ limit: 5, primaryKey: 'ID' });

        assert.equal(panel instanceof NTag, true);
        assert.equal(panel.hasClass('n-requestpanel'), true);
        assert.equal(panel.getLimit(), 5);
        assert.equal(panel.getPrimaryKey(), 'ID');

        panel.setDataList([
            { ID: 1, ITEM_TITLE: 'Alice', ITEM_TEXT: 'Admin' },
            { ID: 2, ITEM_TITLE: 'Bob', ITEM_TEXT: 'Client' }
        ]);

        assert.equal(panel.getItemCount(), 2);
        assert.equal(panel.getItemById(1) instanceof NItem, true);
        assert.equal(panel.getItemById(1).hasClass('n-requestpanel__item'), true);

        const matches = await panel.search('alice', true);
        assert.equal(matches.length, 1);
        assert.equal(matches[0].getItemId(), 1);
        assert.equal(panel.getItemById(2).isShow(), false);

        await panel.search('', true);
        assert.equal(panel.getItemById(2).isShow(), true);

        panel.addDataList([{ ID: 3, ITEM_TITLE: 'Claire' }]);
        assert.equal(panel.getItemCount(), 3);

        panel.removeItemById(2);
        assert.equal(panel.getItemCount(), 2);

        panel.restorePanel();
        assert.equal(panel.getItemCount(), 0);
        assert.equal(panel.getCountAll(), 0);

        panel.destroy();
        assert.equal(panel.isDestroyed, true);
    });

    it('charge des données paginées via NWorker dans requestDataList()', async () => {
        NWorker.register('GET_USERS_TEST', ({ LIMITCHANGE }) => ({
            COUNTALL: 3,
            DATALIST: LIMITCHANGE > 2
                ? [
                    { ID: 1, ITEM_TITLE: 'U1' },
                    { ID: 2, ITEM_TITLE: 'U2' },
                    { ID: 3, ITEM_TITLE: 'U3' }
                ]
                : [
                    { ID: 1, ITEM_TITLE: 'U1' },
                    { ID: 2, ITEM_TITLE: 'U2' }
                ]
        }));

        const panel = new NRequestPanel({
            limit: 2,
            primaryKey: 'ID',
            defaultRequestParams: { Type: 'GET_USERS_TEST' }
        });

        await panel.requestDataList();
        assert.equal(panel.getCountAll(), 3);
        assert.equal(panel.getItemCount(), 2);

        await panel.requestDataList({ Type: 'GET_USERS_TEST', action: 'more' });
        assert.equal(panel.getItemCount(), 3);

        NWorker.unregister('GET_USERS_TEST');
        panel.destroy();
    });
});
