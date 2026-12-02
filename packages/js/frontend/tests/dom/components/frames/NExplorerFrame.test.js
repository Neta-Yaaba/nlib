import { describe, it, assert } from '../../../index.js';
import { NExplorerFrame, NExplorerItem, NFrame, NRequestPanel } from '../../../../index.js';

describe('NExplorerFrame (dom/components/frames/NExplorerFrame.js)', () => {
    it('hérite de NFrame, crée un NRequestPanel avec NExplorerItem et gère vues, sélection, tri, filtres et historique', () => {
        const explorer = new NExplorerFrame({
            title: 'Explorateur',
            viewMode: 'list',
            items: [
                { ID: 1, TITRE: 'Zèbre', category: 'animal' },
                { ID: 2, TITRE: 'Abeille', category: 'insecte' },
                { ID: 3, TITRE: 'Aigle', category: 'animal' }
            ]
        });

        assert.equal(explorer instanceof NFrame, true);
        assert.equal(explorer.hasClass('n-explorerframe'), true);
        assert.equal(explorer.getPanel() instanceof NRequestPanel, true);
        assert.equal(explorer.getPanel().getItemCount(), 3);
        assert.equal(explorer.getPanel().getItemAt(0) instanceof NExplorerItem, true);

        // Sélection multiple et conservation lors du changement de vue ou de remplacement de NRequestPanel
        explorer.selectItem(1, true);
        explorer.selectItem(3, true);
        assert.deepEqual(explorer.getSelectedIds(), [1, 3]);

        explorer.setViewMode('icons');
        assert.equal(explorer.getViewMode(), 'icons');
        assert.equal(explorer.getPanel().hasClass('n-explorerframe__panel--icons'), true);
        assert.deepEqual(explorer.getSelectedIds(), [1, 3]);

        const replacement = new NRequestPanel({ itemClass: NExplorerItem });
        explorer.setPanel(replacement);
        assert.equal(explorer.getPanel(), replacement);
        assert.equal(replacement.getItemCount(), 3);
        assert.deepEqual(explorer.getSelectedIds(), [1, 3]);

        // Filtrage, tri et recherche
        explorer.setFilters({ category: 'animal' });
        assert.equal(explorer.getPanel().getItemCount(), 2);

        explorer.setSort('TITRE', 'asc');
        assert.equal(explorer.getPanel().getItemAt(0).getItemId(), 3);
        assert.equal(explorer.getPanel().getItemAt(1).getItemId(), 1);

        explorer.search('Zèbre');
        assert.equal(explorer.getPanel().getItemCount(), 1);
        explorer.setFilters(null).search('');
        assert.equal(explorer.getPanel().getItemCount(), 3);

        // Navigation entre datasets
        explorer.navigateToDataset({ title: 'Racine', items: [{ ID: 10, TITRE: 'Dossier' }] });
        explorer.navigateToDataset({ title: 'Sous-dossier', items: [{ ID: 20, TITRE: 'Fichier' }] });
        assert.equal(explorer.canGoBackDataset(), true);
        assert.equal(explorer.getTitle(), 'Sous-dossier');
        assert.equal(explorer.goBackDataset(), true);
        assert.equal(explorer.getTitle(), 'Racine');

        explorer.destroy();
        assert.equal(explorer.isDestroyed, true);
    });
});
