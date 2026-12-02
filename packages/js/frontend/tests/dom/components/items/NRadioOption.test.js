import { describe, it, assert } from '../../../index.js';
import { NOption, NRadioBox, NRadioOption } from '../../../../index.js';

describe('NRadioOption (dom/components/items/NRadioOption.js)', () => {
    it('hérite de NOption, gère le bouton radio et émet itemradio', () => {
        const option = new NRadioOption({
            data: {
                id: 1,
                ITEM_TITLE: 'Livraison express',
                ITEM_TEXT: '24h ouvrées'
            },
            checked: false,
            radioName: 'shipping',
            radioValue: 'express'
        });

        assert.equal(option instanceof NOption, true);
        assert.equal(option.hasClass('n-option'), true);
        assert.equal(option.hasClass('n-radiooption'), true);
        assert.equal(option.getRadioTag() instanceof NRadioBox, true);
        assert.equal(option.isChecked(), false);
        assert.equal(option.getRadioTag().name, 'shipping');
        assert.equal(option.getRadioTag().value, 'express');

        const events = [];
        option.on('itemradio', (ev) => {
            events.push((ev?.detail ?? ev).isChecked);
        });

        // Clic sur la ligne d'option : sélectionne et émet itemradio
        option.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), true);
        assert.deepEqual(events, [true]);

        // Un second clic alors qu'il est déjà sélectionné ne ré-émet pas itemradio
        option.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), true);
        assert.deepEqual(events, [true]);

        // Changement natif sur l'input radio
        option.setChecked(false);
        assert.equal(option.isChecked(), false);
        option.getRadioTag().element.checked = true;
        option.getRadioTag().element.dispatchEvent(new Event('change'));
        option.getRadioTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), true);
        assert.deepEqual(events, [true, true]);

        // setDisabled synchronise le bouton radio interne
        option.setDisabled(true);
        assert.equal(option.isDisabled(), true);
        assert.equal(option.getRadioTag().isDisabled(), true);
        option.setChecked(false);
        option.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(option.isChecked(), false);

        option.destroy();
        assert.equal(option.isDestroyed, true);
    });
});
