import { describe, it, assert } from '../../../index.js';
import { NInput, NInputTextArea, NTextarea } from '../../../../index.js';

describe('NInputTextArea (dom/components/inputs/NInputTextArea.js)', () => {
    it('hérite de NInput, utilise NTextarea et synchronise les valeurs', () => {
        const area = new NInputTextArea({
            label: 'Description',
            rows: 5,
            value: 'Texte initial'
        });

        assert.equal(area instanceof NInput, true);
        assert.equal(area.hasClass('n-inputtextarea'), true);
        assert.equal(area.getInputTag() instanceof NTextarea, true);
        assert.equal(area.getInputTag().rows, 5);
        assert.equal(area.getValue(), 'Texte initial');
        assert.equal(area.getInputValue(), 'Texte initial');

        // Modification via setValue => met à jour le textarea
        area.setValue('Ligne 1\nLigne 2');
        assert.equal(area.getInputValue(), 'Ligne 1\nLigne 2');

        // Modification via saisie => met à jour value
        area.onInputValueChange('Modifié par saisie');
        assert.equal(area.getValue(), 'Modifié par saisie');

        area.destroy();
        assert.equal(area.isDestroyed, true);
    });
});
