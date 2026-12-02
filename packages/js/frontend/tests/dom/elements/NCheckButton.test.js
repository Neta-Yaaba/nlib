import { describe, it, assert } from '../../index.js';
import { NButton, NCheckBox, NCheckButton } from '../../../index.js';

describe('NCheckButton (dom/elements/NCheckButton.js)', () => {
    it('hérite de NButton, intègre une NCheckBox et gère checked/indeterminate/disabled', () => {
        const btn = new NCheckButton({
            text: 'Accepter',
            name: 'terms',
            value: 'yes',
            checked: true
        });

        assert.equal(btn instanceof NButton, true);
        assert.equal(btn.hasClass('n-button'), true);
        assert.equal(btn.hasClass('n-checkbutton'), true);
        assert.equal(btn.checkbox instanceof NCheckBox, true);
        assert.equal(btn.checkbox.hasClass('n-checkbutton__checkbox'), true);
        assert.equal(btn.isChecked(), true);
        assert.equal(btn.hasClass('n-checkbutton--checked'), true);
        assert.equal(btn.getAttr('aria-pressed'), 'true');
        assert.equal(btn.name, 'terms');
        assert.equal(btn.value, 'yes');

        btn.toggleChecked();
        assert.equal(btn.isChecked(), false);
        assert.equal(btn.hasClass('n-checkbutton--checked'), false);
        assert.equal(btn.getAttr('aria-pressed'), 'false');

        // Clic sur le bouton bascule la case ; clic direct sur la case ne double-bascule pas
        btn.element.click();
        assert.equal(btn.isChecked(), true);

        btn.setIndeterminate(true);
        assert.equal(btn.isIndeterminate(), true);

        btn.setDisabled(true);
        assert.equal(btn.isDisabled(), true);
        assert.equal(btn.checkbox.isDisabled(), true);

        btn.setDisabled(false);
        assert.equal(btn.isDisabled(), false);
        assert.equal(btn.checkbox.isDisabled(), false);

        btn.destroy();
        assert.equal(btn.isDestroyed, true);
    });

    it('positionne la NCheckBox (left, right, top, bottom) même après mise à jour du bouton', () => {
        const btn = new NCheckButton({
            text: 'Option',
            checkboxPosition: 'left'
        });

        assert.equal(btn.getCheckboxPosition(), 'left');
        assert.equal(btn.hasClass('n-checkbutton--checkbox-left'), true);
        assert.equal(btn.children[0], btn.checkbox);

        btn.setCheckboxPosition('right');
        assert.equal(btn.getCheckboxPosition(), 'right');
        assert.equal(btn.hasClass('n-checkbutton--checkbox-right'), true);
        assert.equal(btn.hasClass('n-checkbutton--checkbox-left'), false);
        assert.equal(btn.children[btn.children.length - 1], btn.checkbox);

        // setText() et setIcon() conservent la case à droite
        btn.setIcon('/icons/star.svg').setText('Favori');
        assert.equal(btn.children[btn.children.length - 1], btn.checkbox);

        btn.setCheckboxPosition('top');
        assert.equal(btn.hasClass('n-checkbutton--checkbox-top'), true);
        assert.equal(btn.children[0], btn.checkbox);

        btn.setCheckboxPosition('bottom');
        assert.equal(btn.hasClass('n-checkbutton--checkbox-bottom'), true);
        assert.equal(btn.children[btn.children.length - 1], btn.checkbox);

        btn.destroy();
    });
});
