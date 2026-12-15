import { describe, it, assert } from '../../../index.js';
import { NExplorerItemDetail, NItem } from '../../../../index.js';

describe('NExplorerItemDetail (dom/components/items/NExplorerItemDetail.js)', () => {
    it('hérite de NItem, gère les sections, lignes typées et le rendu générique', async () => {
        const detail = NExplorerItemDetail.create();

        assert.equal(detail instanceof NItem, true);
        assert.equal(detail.hasClass('n-exploreritemdetail'), true);

        detail.setData({
            id: 7,
            title: 'Fiche produit',
            description: 'Description dÃ©taillÃ©e',
            url: 'https://nlib.dev',
            preview: '/images/logo.png'
        });

        assert.equal(detail.getTitleTag().text, 'Fiche produit');
        assert.equal(detail.getTitleTag().isShow(), true);
        assert.equal(detail.getSectionsContainerTag().children.length, 1);

        // Ajout manuel de section et ligne typée
        detail.clearSections();
        const sec = detail.addSection('Personnalisé');
        detail.addLineText('Code', 'X-42', sec);
        assert.equal(detail.getSectionsContainerTag().children.length, 1);

        detail.destroy();

        // Mode sans éléments par défaut via surcharge de init()
        class CustomExplorerItemDetail extends NExplorerItemDetail {
            init(options = {}) {
                NItem.prototype.init.call(this, options);
            }
        }
        const customDetail = CustomExplorerItemDetail.create();
        assert.equal(customDetail.getTitleTag(), null);
        assert.equal(customDetail.getSectionsContainerTag(), null);
        customDetail.destroy();
    });
});
