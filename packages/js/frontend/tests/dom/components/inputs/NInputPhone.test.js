import { describe, it, assert } from '../../../index.js';
import { NButton, NDataList, NInputPhone, NInputText } from '../../../../index.js';

describe('NInputPhone (dom/components/inputs/NInputPhone.js)', () => {
    it('hérite de NInputText, expose les 254 pays et gère le format du bouton', () => {
        assert.equal(NInputPhone.COUNTRIES.length, 254);

        const phone = new NInputPhone({
            label: 'Téléphone',
            codePhone: '+226',
            buttonDisplay: 'both',
            codePhoneDataList: true
        });

        assert.equal(phone instanceof NInputText, true);
        assert.equal(phone.hasClass('n-inputphone'), true);
        assert.equal(phone.getCodePhoneButtonTag() instanceof NButton, true);
        assert.equal(phone.getCodePhoneDataListTag() instanceof NDataList, true);
        assert.equal(phone.getCodePhoneDataList().length, 254);
        assert.equal(phone.getCodePhoneButtonTag().getText(), '🇧🇫 +226');

        // Saisie du numéro national
        phone.onInputValueChange('70123456');
        assert.equal(phone.getValue(), '+226 70123456');

        // Changement de mode d'affichage du bouton : flag seul
        phone.setButtonDisplay('flag');
        assert.equal(phone.getCodePhoneButtonTag().getText(), '🇧🇫');

        // Sélection d'un pays dans la datalist (France +33)
        const frIndex = NInputPhone.COUNTRIES.findIndex((c) => c.code === '+33');
        const frItem = phone.getCodePhoneDataListTag().getPanelTag().getItemAt(frIndex);
        phone.onCodePhoneItemSelect(frItem);
        assert.equal(phone.getCodePhone(), '+33');
        assert.equal(phone.getCodePhoneButtonTag().getText(), '🇫🇷');

        // Mode code seul + setValue
        phone.setButtonDisplay('code');
        phone.setValue('+225 0102030405');
        assert.equal(phone.getCodePhone(), '+225');
        assert.equal(phone.getInputValue(), '0102030405');
        assert.equal(phone.getCodePhoneButtonTag().getText(), '+225');

        // Sous-ensemble de pays
        const subset = NInputPhone.getDefaultDataList(['+226', '+33']);
        assert.equal(subset.length, 2);

        phone.reset();
        assert.equal(phone.getCodePhone(), '+226');
        assert.equal(phone.getValue(), null);

        phone.destroy();
        assert.equal(phone.isDestroyed, true);
    });
});
