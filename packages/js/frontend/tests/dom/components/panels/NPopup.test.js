import { describe, it, assert } from '../../../index.js';
import { NPopup, NTag } from '../../../../index.js';

describe('NPopup (dom/components/panels/NPopup.js)', () => {
    it('hérite de NTag, configure ancre, position, taille, marges et défilement', () => {
        const anchor = new NTag({ tagName: 'button', text: 'Ouvrir' }).mount(document.body);
        const trigger = new NTag({ tagName: 'span', text: 'Trigger' }).mount(document.body);
        const popup = new NPopup({
            indexedTag: anchor,
            actionTag: trigger,
            floatPositionX: 'right',
            floatPositionY: 'top',
            floatWidth: 220,
            floatHeight: 140
        });

        assert.equal(popup instanceof NTag, true);
        assert.equal(popup.hasClass('n-popup'), true);
        assert.equal(popup.hasClass('n-popup--visible'), false);
        assert.equal(popup.getIndexedTag(), anchor);
        assert.equal(popup.getActionTag(), trigger);
        assert.deepEqual(popup.getFloatPosition(), { x: 'right', y: 'top' });
        assert.deepEqual(popup.getFloatSize(), { width: 220, height: 140 });

        popup.setFloatMargin(4, 8, 4, 8);
        assert.deepEqual(popup.getFloatMargin(), { startX: 4, startY: 8, endX: 4, endY: 8 });

        popup.setScrollDirection('horizontal');
        assert.equal(popup.getStyle('overflow-x'), 'auto');

        let shown = false;
        let hidden = false;
        popup.on('popup-show', () => { shown = true; });
        popup.on('popup-hide', () => { hidden = true; });

        popup.show();
        assert.equal(shown, true);
        assert.equal(popup.hasClass('n-popup--visible'), true);
        assert.equal(popup.isShow(), true);

        // Clic sur actionTag ne ferme pas le popup ; clic extérieur le ferme
        trigger.element.click();
        assert.equal(popup.hasClass('n-popup--visible'), true);

        document.body.click();
        assert.equal(hidden, true);
        assert.equal(popup.hasClass('n-popup--visible'), false);

        popup.destroy();
        trigger.destroy();
        anchor.destroy();
        assert.equal(popup.isDestroyed, true);
    });
});
