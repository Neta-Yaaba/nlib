import { describe, it, assert } from '../../../index.js';
import { NExplorerItemDetail, NItem } from '../../../../index.js';

describe('NExplorerItemDetail (dom/components/items/NExplorerItemDetail.js)', () => {
    it('hérite de NItem, gère les sections, lignes typées et le rendu générique', () => {
        const detail = new NExplorerItemDetail({
            fields: [
                { key: 'title', label: 'Titre', type: 'text' },
                { key: 'description', label: 'Description', type: 'textarea' },
                { key: 'url', label: 'Lien', type: 'link' },
                { key: 'preview', label: 'AperÃ§u', type: 'image' }
            ]
        });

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

        // Rendu personnalisÃ©
        detail.setRenderer((data, panel) => {
            const sec = panel.addSection('PersonnalisÃ©');
            panel.addLineText('Code', data.code, sec);
        });
        detail.setData({ id: 8, title: 'Custom', code: 'X-42' });
        assert.equal(detail.getSectionsContainerTag().children.length, 1);

        detail.destroy();
        assert.equal(detail.isDestroyed, true);

        // Mode sans Ã©lÃ©ments par dÃ©faut (autoInit: false)
        const customDetail = new NExplorerItemDetail({ autoInit: false });
        assert.equal(customDetail.getTitleTag(), null);
        assert.equal(customDetail.getSectionsContainerTag(), null);
        customDetail.destroy();
    });
});
