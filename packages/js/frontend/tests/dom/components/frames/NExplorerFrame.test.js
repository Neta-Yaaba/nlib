import { describe, it, assert } from '../../../index.js';
import { NExplorerFrame, NExplorerItemPanel, NFrame } from '../../../../index.js';

describe('NExplorerFrame (dom/components/frames/NExplorerFrame.js)', () => {
    it('hérite de NFrame, orchestre NExplorerItemPanel, vues, recherche et historique de datasets', () => {
        const explorer = new NExplorerFrame({
            title: 'Explorateur',
            viewMode: 'list',
            items: [
                { ID: 1, TITRE: 'Contrat.pdf' },
                { ID: 2, TITRE: 'Facture.pdf' }
            ]
        });

        assert.equal(explorer instanceof NFrame, true);
        assert.equal(explorer.hasClass('n-explorerframe'), true);
        assert.equal(explorer.getPanel() instanceof NExplorerItemPanel, true);
        assert.equal(explorer.getPanel().getItemCount(), 2);

        // Changement de vue et remplacement du panneau en conservant données + sélection
        explorer.getPanel().selectItem(2);
        explorer.setViewMode('icons');
        assert.equal(explorer.getViewMode(), 'icons');
        assert.deepEqual(explorer.getPanel().getSelectedIds(), [2]);

        const replacement = new NExplorerItemPanel({ viewMode: 'details' });
        explorer.setItemPanel(replacement);
        assert.equal(explorer.getPanel(), replacement);
        assert.equal(replacement.getItemCount(), 2);
        assert.deepEqual(replacement.getSelectedIds(), [2]);

        // Recherche
        explorer.search('Contrat');
        assert.equal(explorer.getPanel().getItemCount(), 1);
        explorer.search('');
        assert.equal(explorer.getPanel().getItemCount(), 2);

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
