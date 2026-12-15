import { describe, it, assert } from '../../../index.js';
import { NExplorerItemDetail, NExplorerItemFrame, NFrame } from '../../../../index.js';

describe('NExplorerItemFrame (dom/components/frames/NExplorerItemFrame.js)', () => {
    it('hérite de NFrame, contient NExplorerItemDetail et gère précédent/suivant', async () => {
        const itemFrame = NExplorerItemFrame.create();
        await Promise.resolve();
        itemFrame.setItems([
            { id: 1, title: 'Élément 1', status: 'Nouveau' },
            { id: 2, title: 'Élément 2', status: 'Validé' }
        ], 0);

        assert.equal(itemFrame instanceof NFrame, true);
        assert.equal(itemFrame.hasClass('n-exploreritemframe'), true);
        assert.equal(itemFrame.getItem() instanceof NExplorerItemDetail, true);
        assert.equal(itemFrame.getTitle(), 'Élément 1');
        assert.equal(itemFrame.hasPrevious(), false);
        assert.equal(itemFrame.hasNext(), true);

        assert.equal(itemFrame.nextItem(), true);
        assert.equal(itemFrame.getTitle(), 'Élément 2');
        assert.equal(itemFrame.hasPrevious(), true);
        assert.equal(itemFrame.hasNext(), false);

        assert.equal(itemFrame.previousItem(), true);
        assert.equal(itemFrame.getTitle(), 'Élément 1');

        let closed = false;
        itemFrame.on('close', () => { closed = true; });
        itemFrame.close();
        assert.equal(closed, true);

        itemFrame.destroy();
    });
});
