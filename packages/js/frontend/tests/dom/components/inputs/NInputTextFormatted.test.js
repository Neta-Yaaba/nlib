import { describe, it, assert } from '../../../index.js';
import { NEditTag, NInput, NInputTextFormatted } from '../../../../index.js';

describe('NInputTextFormatted (dom/components/inputs/NInputTextFormatted.js)', () => {
    it('hérite de NInput, utilise NEditTag et gère la barre d outils de formatage', () => {
        const editor = new NInputTextFormatted({
            label: 'Contenu',
            placeholder: 'Rédigez...',
            value: '<p>Bonjour <b>NLib</b></p>'
        });

        assert.equal(editor instanceof NInput, true);
        assert.equal(editor.hasClass('n-inputtextformatted'), true);
        assert.equal(editor.getInputTag() instanceof NEditTag, true);
        assert.equal(editor.getInputTag().getAttr('contenteditable'), 'true');
        assert.equal(editor.getInputTag().getAttr('data-placeholder'), 'Rédigez...');
        assert.equal(editor.getValue(), '<p>Bonjour <b>NLib</b></p>');
        assert.equal(editor.getInputTag().element.innerHTML, '<p>Bonjour <b>NLib</b></p>');
        assert.equal(editor.getToolbarButtons().length, 7);

        // Normalisation de '<br>' en chaîne vide
        editor.getInputTag().element.innerHTML = '<br>';
        editor.onInputValueChange();
        assert.equal(editor.getValue(), '');

        // État actif des boutons
        const boldBtn = editor.getToolbarButtons()[0];
        editor.setButtonActive(boldBtn, true);
        assert.equal(boldBtn.hasClass('n-inputtextformatted__tool-btn--active'), true);
        editor.setButtonActive(boldBtn, false);
        assert.equal(boldBtn.hasClass('n-inputtextformatted__tool-btn--active'), false);

        // Désactivation
        editor.setDisabled(true);
        assert.equal(editor.getInputTag().getAttr('contenteditable'), 'false');
        assert.equal(boldBtn.isDisabled(), true);

        editor.destroy();
        assert.equal(editor.isDestroyed, true);
    });
});
