import { describe, it, assert } from '../../../index.js';
import { NButton, NColorPanel, NInputColor, NInputText, NPopup } from '../../../../index.js';

describe('NInputColor (dom/components/inputs/NInputColor.js)', () => {
    it('hérite de NInputText, embarque NColorPanel dans un NPopup et synchronise la couleur', () => {
        const colorInput = new NInputColor({
            label: 'Couleur',
            value: '#395a86'
        });

        assert.equal(colorInput instanceof NInputText, true);
        assert.equal(colorInput.hasClass('n-inputcolor'), true);
        assert.equal(colorInput.getSwatchButtonTag() instanceof NButton, true);
        assert.equal(colorInput.getColorPopupTag() instanceof NPopup, true);
        assert.equal(colorInput.getColorPanelTag() instanceof NColorPanel, true);
        assert.equal(colorInput.getValue(), '#395a86');
        assert.equal(colorInput.getInputValue(), '#395a86');
        assert.equal(colorInput.getColorPanelTag().getValue(), '#395a86');

        // Ouverture du popup via toggleColorPopup()
        assert.equal(colorInput.getColorPopupTag().isShow(), false);
        colorInput.toggleColorPopup();
        assert.equal(colorInput.getColorPopupTag().isShow(), true);

        // Changement depuis NColorPanel => met à jour NInputColor
        colorInput.getColorPanelTag().selectPreset(123, 45, 63);
        assert.equal(colorInput.getValue(), '#7b2d3f');
        assert.equal(colorInput.getInputValue(), '#7b2d3f');

        // Fermeture du popup
        colorInput.toggleColorPopup();
        assert.equal(colorInput.getColorPopupTag().isShow(), false);

        // Réinitialisation
        colorInput.reset();
        assert.equal(colorInput.getValue(), null);
        assert.equal(colorInput.getInputValue(), '');

        colorInput.destroy();
        assert.equal(colorInput.isDestroyed, true);
    });
});
