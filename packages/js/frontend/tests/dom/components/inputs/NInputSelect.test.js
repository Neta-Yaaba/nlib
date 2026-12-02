import { describe, it, assert } from '../../../index.js';
import { NButton, NDataList, NInput, NInputSelect } from '../../../../index.js';

describe('NInputSelect (dom/components/inputs/NInputSelect.js)', () => {
    it('hérite de NInput, gère options, flèche, sélection et validation', () => {
        const select = new NInputSelect({
            label: 'Pays',
            options: [
                { value: 'FR', title: 'France' },
                { value: 'BE', title: 'Belgique' }
            ]
        });

        assert.equal(select instanceof NInput, true);
        assert.equal(select.hasClass('n-input'), true);
        assert.equal(select.hasClass('n-inputselect'), true);
        assert.equal(select.isEditable(), false);
        assert.equal(select.getArrowButtonTag() instanceof NButton, true);
        assert.equal(select.getInputDataListTag() instanceof NDataList, true);
        assert.equal(select.getInputDataListTag().getItemCount(), 2);

        // Sélection par valeur
        select.setValue('FR');
        assert.equal(select.getValue(), 'FR');
        assert.equal(select.getInputValue(), 'France');
        assert.equal(select.validate().isValid, true);

        // Valeur inconnue en mode non éditable -> réinitialisation
        select.setValue('UNKNOWN');
        assert.equal(select.getValue(), null);
        assert.equal(select.getInputValue(), '');

        // Validation échoue si saisie texte sans valeur associée
        select.setInputValue('Texte libre');
        assert.equal(select.validate().code, 'select');

        // Ouverture/fermeture via le bouton flèche
        select.getArrowButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(select.getInputDataListTag().isShow(), true);
        assert.equal(select.getArrowButtonTag().hasClass('n-inputselect__arrow--active'), true);

        // Sélection d'une option
        const second = select.getInputDataListTag().getItemAt(1);
        select.onItemSelect(second);
        assert.equal(select.getValue(), 'BE');
        assert.equal(select.getInputValue(), 'Belgique');

        select.destroy();
        assert.equal(select.isDestroyed, true);
    });
});
