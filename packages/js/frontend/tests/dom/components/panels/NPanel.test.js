import { describe, it, assert } from '../../../index.js';
import { NItem, NPanel, NTag, NWindow } from '../../../../index.js';
import { NWorker } from '../../../../../backend/index.js';

describe('NPanel (dom/components/panels/NPanel.js)', () => {
    it('hérite de NTag, gère setDataList, addDataList, recherche locale et suppression d\'items', async () => {
        const panel = NPanel.create({ limit: 5, primaryKey: 'ID' });

        assert.equal(panel instanceof NTag, true);
        assert.equal(panel.hasClass('n-panel'), true);
        assert.equal(panel.getLimit(), 5);
        assert.equal(panel.getPrimaryKey(), 'ID');

        panel.setDataList([
            { ID: 1, ITEM_TITLE: 'Alice', ITEM_TEXT: 'Admin' },
            { ID: 2, ITEM_TITLE: 'Bob', ITEM_TEXT: 'Client' }
        ]);

        assert.equal(panel.getItemCount(), 2);
        assert.equal(panel.getItemById(1) instanceof NItem, true);
        assert.equal(panel.getItemById(1).hasClass('n-panel__item'), true);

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
    });

    it('charge des données paginées via NWorker dans requestDataList()', async () => {
        NWorker.register('GET_USERS_TEST', ({ LIMITCHANGE }) => ({
            countAll: 3,
            dataList: LIMITCHANGE > 2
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

        const panel = NPanel.create({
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

    it('gère journalFilters et écoute newJournal sur getWindow() pour déclencher onNewJournal()', () => {
        const win = NWindow.create();
        const received = [];
        class WatchPanel extends NPanel {
            onNewJournal(data) {
                received.push(data);
                return super.onNewJournal(data);
            }
        }

        const panel = WatchPanel.create()
            .setAutoUpdate(true)
            .setJournalFilters([{ table: 'users', id: 5 }, { invalid: true }])
            .mount(win.container);

        assert.deepEqual(panel.getJournalFilters(), [{ table: 'users', id: 5 }]);
        panel.setJournalFilters('invalid');
        assert.deepEqual(panel.getJournalFilters(), []);
        panel.setJournalFilters([{ table: 'users', id: 5 }]);

        win.emit('newJournal', { id: 20, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 1);
        assert.equal(received[0].id, 20);

        panel.setAutoUpdate(false);
        win.emit('newJournal', { id: 21, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 1);

        panel.setAutoUpdate(true);
        win.emit('newJournal', { id: 22, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 2);

        panel.destroy();
        win.emit('newJournal', { id: 23, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 2);

        win.destroy();
    });
});
