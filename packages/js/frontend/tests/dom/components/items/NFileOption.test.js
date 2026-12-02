import { describe, it, assert } from '../../../index.js';
import { NButton, NFileOption, NOption, NPopup, NTag } from '../../../../index.js';

describe('NFileOption (dom/components/items/NFileOption.js)', () => {
    it('hérite de NOption, gère le popup d\'actions, le réordonnancement et la suppression', () => {
        const list = new NTag({ tagName: 'div' });
        const first = new NFileOption({
            data: { id: 1, ITEM_TITLE: 'fichier-1.pdf', ITEM_TEXT: '120 Ko' },
            autoMountPopup: false
        });
        const second = new NFileOption({
            data: { id: 2, ITEM_TITLE: 'fichier-2.pdf', ITEM_TEXT: '340 Ko' },
            autoMountPopup: false
        });
        list.append(first, second);

        assert.equal(first instanceof NOption, true);
        assert.equal(first.hasClass('n-option'), true);
        assert.equal(first.hasClass('n-fileoption'), true);
        assert.equal(first.getOptionButtonTag() instanceof NButton, true);
        assert.equal(first.getPopupTag() instanceof NPopup, true);

        const moves = [];
        second.on('move', (ev) => moves.push((ev?.detail ?? ev).direction));

        // Monter le deuxième élément en première position
        second.moveToTop();
        assert.equal(list.element.children[0], second.element);
        assert.equal(list.element.children[1], first.element);
        assert.deepEqual(moves, ['up']);

        // Redescendre le deuxième élément en deuxième position
        second.moveToBottom();
        assert.equal(list.element.children[0], first.element);
        assert.equal(list.element.children[1], second.element);
        assert.deepEqual(moves, ['up', 'down']);

        // Ouverture du popup via le bouton d'options
        first.getOptionButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(first.getPopupTag().isShow(), true);

        // Suppression via deleteItem()
        let deleted = false;
        first.on('delete', () => { deleted = true; });
        first.deleteItem();
        assert.equal(deleted, true);
        assert.equal(first.getPopupTag().isShow(), false);
        assert.equal(list.element.children.length, 1);

        first.destroy();
        second.destroy();
        list.destroy();
        assert.equal(first.isDestroyed, true);
    });
});
