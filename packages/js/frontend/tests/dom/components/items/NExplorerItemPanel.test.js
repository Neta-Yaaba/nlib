import { describe, it, assert } from '../../../index.js';
import { NExplorerItemPanel, NRequestPanel } from '../../../../index.js';

describe('NExplorerItemPanel (dom/components/items/NExplorerItemPanel.js)', () => {
    it('hérite de NRequestPanel, gère les modes, la sélection, le tri et le filtrage', () => {
        const panel = new NExplorerItemPanel({
            items: [
                { ID: 1, TITRE: 'Zèbre', category: 'animal' },
                { ID: 2, TITRE: 'Abeille', category: 'insecte' },
                { ID: 3, TITRE: 'Aigle', category: 'animal' }
            ]
        });

        assert.equal(panel instanceof NRequestPanel, true);
        assert.equal(panel.hasClass('n-exploreritempanel'), true);
        assert.equal(panel.getViewMode(), 'list');
        assert.equal(panel.getItemCount(), 3);

        // Sélection multiple et conservation lors du changement de vue
        panel.selectItem(1, true);
        panel.selectItem(3, true);
        assert.deepEqual(panel.getSelectedIds(), [1, 3]);

        panel.setViewMode(NExplorerItemPanel.VIEW_MODES.GRID);
        assert.equal(panel.getViewMode(), 'grid');
        assert.equal(panel.hasClass('n-exploreritempanel--grid'), true);
        assert.deepEqual(panel.getSelectedIds(), [1, 3]);

        // Tri + Filtrage + Recherche
        panel.setFilters({ category: 'animal' });
        assert.equal(panel.getItemCount(), 2);

        panel.setSort('TITRE', 'asc');
        assert.equal(panel.getItemAt(0).getItemId(), 3);
        assert.equal(panel.getItemAt(1).getItemId(), 1);

        panel.setSearchQuery('Zèbre');
        assert.equal(panel.getItemCount(), 1);
        assert.equal(panel.getItemAt(0).getItemId(), 1);

        panel.clearSelection();
        assert.deepEqual(panel.getSelectedIds(), []);

        panel.destroy();
        assert.equal(panel.isDestroyed, true);

        // Mode sans éléments d'item par défaut (autoInit: false)
        const customPanel = new NExplorerItemPanel({ autoInit: false });
        const customItem = customPanel.addItem({ ID: 99, TITRE: 'Brut' });
        assert.equal(customItem.element.children.length, 0);
        customPanel.destroy();
    });
});
