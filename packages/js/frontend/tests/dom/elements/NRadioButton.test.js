import { describe, it, assert } from '../../index.js';
import { NButton, NRadioBox, NRadioButton, NTag } from '../../../index.js';

describe('NRadioButton (dom/elements/NRadioButton.js)', () => {
    it('hérite de NButton, intègre une NRadioBox et gère la sélection de groupe', () => {
        const container = NTag.create('div').mount(document.body);
        const r1 = NRadioButton.create({
            text: 'Gratuit',
            name: 'plan',
            value: 'free',
            checked: true
        }).mount(container);
        const r2 = NRadioButton.create({
            text: 'Pro',
            name: 'plan',
            value: 'pro'
        }).mount(container);

        assert.equal(r1 instanceof NButton, true);
        assert.equal(r1.hasClass('n-button'), true);
        assert.equal(r1.hasClass('n-radiobutton'), true);
        assert.equal(r1.radio instanceof NRadioBox, true);
        assert.equal(r1.radio.hasClass('n-radiobutton__radio'), true);
        assert.equal(r1.isChecked(), true);
        assert.equal(r1.hasClass('n-radiobutton--checked'), true);
        assert.equal(r1.getAttr('aria-pressed'), 'true');
        assert.equal(r2.isChecked(), false);

        // Cliquer sur r2 sélectionne r2 et désélectionne r1 dans le même groupe
        r2.element.click();
        assert.equal(r2.isChecked(), true);
        assert.equal(r2.hasClass('n-radiobutton--checked'), true);
        assert.equal(r1.isChecked(), false);
        assert.equal(r1.hasClass('n-radiobutton--checked'), false);
        assert.equal(r1.getAttr('aria-pressed'), 'false');

        // Cliquer à nouveau sur r2 conserve r2 sélectionné
        r2.element.click();
        assert.equal(r2.isChecked(), true);

        r2.setDisabled(true);
        assert.equal(r2.isDisabled(), true);
        assert.equal(r2.radio.isDisabled(), true);

        container.destroy();
    });

    it('positionne la NRadioBox (left, right, top, bottom) même après mise à jour du bouton', () => {
        const btn = NRadioButton.create({
            text: 'Option',
            radioPosition: 'left'
        });

        assert.equal(btn.getRadioPosition(), 'left');
        assert.equal(btn.hasClass('n-radiobutton--radio-left'), true);
        assert.equal(btn.children[0], btn.radio);

        btn.setRadioPosition('right');
        assert.equal(btn.getRadioPosition(), 'right');
        assert.equal(btn.hasClass('n-radiobutton--radio-right'), true);
        assert.equal(btn.hasClass('n-radiobutton--radio-left'), false);
        assert.equal(btn.children[btn.children.length - 1], btn.radio);

        btn.setIcon('/icons/card.svg').setText('Carte');
        assert.equal(btn.children[btn.children.length - 1], btn.radio);

        btn.setRadioPosition('top');
        assert.equal(btn.hasClass('n-radiobutton--radio-top'), true);
        assert.equal(btn.children[0], btn.radio);

        btn.setRadioPosition('bottom');
        assert.equal(btn.hasClass('n-radiobutton--radio-bottom'), true);
        assert.equal(btn.children[btn.children.length - 1], btn.radio);

        btn.destroy();
    });
});
