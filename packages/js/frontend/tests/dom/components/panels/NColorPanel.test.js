import { describe, it, assert } from '../../../index.js';
import { NColorPanel, NEditText, NTag } from '../../../../index.js';

describe('NColorPanel (dom/components/panels/NColorPanel.js)', () => {
    it('gère les conversions HSV/RGB/HEX, les préréglages, la saisie HEX et valuechange', () => {
        const panel = new NColorPanel({ value: '#395a86' });

        assert.equal(panel instanceof NTag, true);
        assert.equal(panel.hasClass('n-colorpanel'), true);
        assert.equal(panel.getHexInputTag() instanceof NEditText, true);
        assert.equal(panel.getValue(), '#395a86');
        assert.equal(panel.getPresetButtonTags().length, 6);

        const changes = [];
        panel.on('valuechange', (ev) => changes.push((ev?.detail ?? ev).value));

        // Sélection par preset RGB
        panel.selectPreset(123, 45, 63);
        assert.equal(panel.getValue(), '#7b2d3f');
        assert.equal(panel.getHexInputTag().getValue(), '#7b2d3f');
        assert.equal(changes.at(-1), '#7b2d3f');

        // Saisie directe dans le champ HEX
        panel.getHexInputTag().setValue('#cf9e5e');
        panel.getHexInputTag().element.dispatchEvent(new Event('input', { bubbles: true }));
        assert.equal(panel.getValue(), '#cf9e5e');

        // Saisie RGB via setValue
        panel.setValue('rgb(63, 93, 76)');
        assert.equal(panel.getValue(), '#3f5d4c');

        // Conversions et contraste
        assert.deepEqual(panel.hexToRgb('#fff'), { r: 255, g: 255, b: 255 });
        assert.equal(panel.hexToRgb('#zz'), null);
        assert.equal(panel.rgbToHex(57, 90, 134), '#395a86');
        assert.equal(panel.getContrastColor(255, 255, 255), '#000000');
        assert.equal(panel.getContrastColor(20, 30, 40), '#ffffff');

        panel.destroy();
        assert.equal(panel.isDestroyed, true);
    });
});
