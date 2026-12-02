import { describe, it, assert } from '../../../index.js';
import { NCheckBox, NCheckOption, NOption } from '../../../../index.js';

describe('NCheckOption (dom/components/items/NCheckOption.js)', () => {
    it('hérite de NOption, gère la case à cocher et émet itemcheck', () => {
        const option = new NCheckOption({
            data: {
                id: 1,
                ITEM_TITLE: 'Notifications',
                ITEM_TEXT: 'Recevoir les alertes'
            },
            checked: true,
            checkName: 'prefs',
            checkValue: 'notif'
        });

        assert.equal(option instanceof NOption, true);
        assert.equal(option.hasClass('n-option'), true);
        assert.equal(option.hasClass('n-checkoption'), true);
        assert.equal(option.getCheckTag() instanceof NCheckBox, true);
        assert.equal(option.isChecked(), true);
        assert.equal(option.getCheckTag().name, 'prefs');
        assert.equal(option.getCheckTag().value, 'notif');

        const events = [];
        option.on('itemcheck', (ev) => {
            events.push((ev?.detail ?? ev).isChecked);
        });

        // Clic sur la ligne d'option : bascule l'état et émet itemcheck
        option.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), false);
        assert.deepEqual(events, [false]);

        // Clic direct sur la case à cocher : n'inverse pas deux fois dans clickItemHandler
        option.getCheckTag().element.checked = true;
        option.getCheckTag().element.dispatchEvent(new Event('change'));
        option.clickItemHandler({ target: option.getCheckTag().element, preventDefault() {}, stopPropagation() {} });
        assert.equal(option.isChecked(), true);
        assert.deepEqual(events, [false, true]);

        // setChecked / toggleChecked / setDisabled
        option.setChecked(false);
        assert.equal(option.isChecked(), false);
        option.toggleChecked();
        assert.equal(option.isChecked(), true);

        option.setDisabled(true);
        assert.equal(option.isDisabled(), true);
        assert.equal(option.getCheckTag().isDisabled(), true);
        option.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), true);

        option.destroy();
        assert.equal(option.isDestroyed, true);
    });
});
