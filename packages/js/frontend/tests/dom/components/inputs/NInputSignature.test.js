import { describe, it, assert } from '../../../index.js';
import { NInputImage, NInputSignature, NSignatureDialog } from '../../../../index.js';

describe('NInputSignature (dom/components/inputs/NInputSignature.js)', () => {
    it('hérite de NInputImage, masque Choisir et ouvre NSignatureDialog', () => {
        const signature = new NInputSignature({
            label: 'Signature',
            imageHint: 'Cliquez pour signer',
            optionButton: true,
            popupOptions: true
        });

        assert.equal(signature instanceof NInputImage, true);
        assert.equal(signature.hasClass('n-inputsignature'), true);
        assert.equal(signature.getCaptureMode(), false);

        // setCaptureMode reste forcé à false
        signature.setCaptureMode('environment');
        assert.equal(signature.getCaptureMode(), false);

        // Le bouton Choisir du menu popup est masqué
        assert.equal(signature.getPopupOptionsChooseButtonTag().isShow(), false);

        // Ouverture de NSignatureDialog via showChooser()
        const dialog = signature.showChooser();
        assert.equal(dialog instanceof NSignatureDialog, true);

        // Simulation d'une confirmation de signature
        const sampleDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
        dialog.getResponseFunction()(sampleDataUrl);
        assert.equal(signature.getImageTag().src, sampleDataUrl);
        assert.equal(signature.getImageTag().isShow(), true);

        dialog.destroy();
        signature.destroy();
        assert.equal(signature.isDestroyed, true);
    });
});
