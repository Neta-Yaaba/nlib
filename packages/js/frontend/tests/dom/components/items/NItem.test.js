import { describe, it, assert } from '../../../index.js';
import { NItem, NTag, NWindow } from '../../../../index.js';

describe('NItem (dom/components/items/NItem.js)', () => {
    it('hérite de NTag, gère itemId, primaryKey, data, updateData et matchesData', () => {
        const displayed = [];
        class ProductItem extends NItem {
            displayData(data) {
                displayed.push(data?.title || '');
                return super.displayData(data);
            }
        }

        const item = ProductItem.create({
            tagName: 'li',
            primaryKey: 'ID'
        }).setData({ ID: 129, title: 'Initial', stock: 5 });

        assert.equal(item instanceof NTag, true);
        assert.equal(item.tagName, 'li');
        assert.equal(item.hasClass('n-item'), true);
        assert.equal(item.getItemId(), 129);
        assert.equal(item.getPrimaryKey(), 'ID');
        assert.deepEqual(item.getData(), { ID: 129, title: 'Initial', stock: 5 });

        item.setData('custom', 'meta');
        assert.equal(item.getData('custom'), 'meta');

        item.updateData({ title: 'Modifié' });
        assert.deepEqual(item.getData(), { ID: 129, title: 'Modifié', stock: 5 });
        assert.deepEqual(displayed, ['Initial', 'Modifié']);

        assert.equal(item.matchesData({ ID: 129 }), true);
        assert.equal(item.matchesData({ ID: 999 }), false);

        // setPrimaryKey ignore les chaînes vides ou blanches
        item.setPrimaryKey('   ');
        assert.equal(item.getPrimaryKey(), 'ID');

        // setData ignore un tableau (non plain object) pour les données métier
        item.setData([]);
        assert.deepEqual(item.getData(), { ID: 129, title: 'Modifié', stock: 5 });

        item.destroy();
        assert.equal(item.displayData({ title: 'Ignoré' }), item);
    });

    it('gère les états visuels, requestData() et onNewJournal()', async () => {
        class AsyncItem extends NItem {
            async fetchData(params) {
                return { id: params[0].id, name: 'Chargé' };
            }
        }

        const item = AsyncItem.create()
            .setAutoUpdate(true)
            .setJournalFilters([{ table: 'users' }, { invalid: true }]);
        assert.deepEqual(item.getJournalFilters(), [{ table: 'users' }]);
        item.setJournalFilters([{ table: 'orders', id: 10 }, { table: '' }]);
        assert.deepEqual(item.getJournalFilters(), [{ table: 'orders', id: 10 }]);
        item.setJournalFilters('invalid');
        assert.deepEqual(item.getJournalFilters(), []);
        item.mount(document.body);

        const res = await item.requestData([{ id: 7 }]);
        assert.deepEqual(res, { id: 7, name: 'Chargé' });
        assert.equal(item.getItemId(), 7);
        assert.equal(item.isLoading(), false);

        const localRes = await item.requestData({ id: 9, name: 'Local' });
        assert.deepEqual(localRes, { id: 9, name: 'Local' });
        assert.equal(item.getItemId(), 9);

        item.setSelected(true).setDisabled(true);
        assert.equal(item.isSelected(), true);
        assert.equal(item.isDisabled(), true);
        assert.equal(item.hasClass('n-item--selected'), true);
        assert.equal(item.hasClass('n-item--disabled'), true);

        item.setJournalFilters([{ table: 'users' }]);
        item.onNewJournal({ id: 42, journal: [{ table: 'users', recordId: 1 }] });
        assert.equal(item.getJournalId(), 42);

        item.destroy();
    });

    it('gère les accesseurs itemId/primaryKey, init(), applyLanguage() et onNewJournal() différé', async () => {
        const events = [];
        class LifecycleItem extends NItem {
            init() {
                events.push('init');
            }
            displayData(data) {
                events.push(`display:${data?.title || ''}`);
                return super.displayData(data);
            }
        }

        const item = LifecycleItem.create().setData({ title: 'Sans ID', tag: 'alpha' });
        await Promise.resolve();

        assert.equal(events.includes('init'), true);
        assert.equal(item.matchesData({ tag: 'alpha' }), true);
        assert.equal(item.matchesData({ tag: 'beta' }), false);

        item.itemId = 99;
        item.primaryKey = 'code';
        assert.equal(item.itemId, 99);
        assert.equal(item.primaryKey, 'code');

        // applyLanguage() ré-appelle displayData() après la première initialisation
        item.applyLanguage();
        const beforeCount = events.length;
        item.applyLanguage();
        assert.equal(events.length > beforeCount, true);

        // onNewJournal différé lorsque l'élément est masqué
        item.hide();
        item.onNewJournal({ id: 101, journal: [{ table: 'users', recordId: 1 }] });
        assert.equal(item.getJournalId(), null);

        item.destroy();
    });

    it('écoute newJournal sur getWindow() et déclenche onNewJournal()', () => {
        const win = NWindow.create();
        const received = [];
        class WatchItem extends NItem {
            onNewJournal(data) {
                received.push(data);
                return super.onNewJournal(data);
            }
        }

        const item = WatchItem.create()
            .setAutoUpdate(true)
            .setJournalFilters([{ table: 'users', id: 5 }])
            .mount(win.container);

        win.emit('newJournal', { id: 12, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 1);
        assert.equal(received[0].id, 12);

        item.setAutoUpdate(false);
        win.emit('newJournal', { id: 13, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 1);

        item.setAutoUpdate(true);
        win.emit('newJournal', { id: 14, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 2);

        item.destroy();
        win.emit('newJournal', { id: 15, journal: [{ table: 'users', recordId: 5 }] });
        assert.equal(received.length, 2);

        win.destroy();
    });
});
