import { describe, it, assert } from '../../../index.js';
import { NImage, NItem, NOption } from '../../../../index.js';

describe('NOption (dom/components/items/NOption.js)', () => {
    it('hérite de NItem, affiche image/titre/texte et gère enter', () => {
        const option = new NOption({
            data: {
                id: 1,
                ITEM_IMAGE: '/img/avatar.png',
                ITEM_TITLE: 'Alice',
                ITEM_VALUE: 'alice',
                ITEM_TEXT: 'Administrateur'
            }
        });

        assert.equal(option instanceof NItem, true);
        assert.equal(option.hasClass('n-option'), true);
        assert.equal(option.getImageTag() instanceof NImage, true);
        assert.equal(option.getImageTag().src, '/img/avatar.png');
        assert.equal(option.getTitleTag().text, 'Alice');
        assert.equal(option.getTextTag().text, 'Administrateur');
        assert.equal(option.getItemTitle(), 'Alice');
        assert.equal(option.getItemValue(), 'alice');
        assert.equal(option.getItemText(), 'Administrateur');
        assert.equal(option.getTextTag().isShow(), true);

        // Sans image ni texte secondaire, media et text sont masqués
        option.displayData({ ITEM_TITLE: 'Sans image' });
        assert.equal(option.getTitleTag().text, 'Sans image');
        assert.equal(option.getTextTag().isShow(), false);
        assert.equal(option.getImageTag().parent.isShow(), false);

        let enterFired = false;
        option.on('enter', () => { enterFired = true; });
        option.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        assert.equal(enterFired, true);

        option.destroy();
        assert.equal(option.isDestroyed, true);
    });
});
