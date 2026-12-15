import { describe, it, assert } from '../../../index.js';
import { NButton, NImage, NImageEditorDialog, NInputFiles, NInputImage, NPopup, NTag } from '../../../../index.js';
import { NWorker } from '../../../../../backend/index.js';

describe('NInputImage (dom/components/inputs/NInputImage.js)', () => {
    it('hérite de NInputFiles, gère l aperçu, le hint et le menu popup', async () => {
        const origRequestWorker = NWorker.requestWorker;
        NWorker.requestWorker = async (action, params) => {
            if (action === 'headFile') {
                return { ok: true, headers: { 'content-type': 'image/png', 'content-length': '1024' } };
            }
            return origRequestWorker.call(NWorker, action, params);
        };

        try {
            const imgInput = NInputImage.create({
                label: 'Avatar',
                imageHint: 'Ajouter une photo',
                optionButton: true,
                popupOptions: true
            });

            assert.equal(imgInput instanceof NInputFiles, true);
            assert.equal(imgInput.hasClass('n-inputimage'), true);
            assert.equal(imgInput.getTypeFiles(), 'image/*');
            assert.equal(imgInput.getMaxFile(), 1);
            assert.equal(imgInput.getImageTag() instanceof NImage, true);
            assert.equal(imgInput.getImageHintTag() instanceof NTag, true);
            assert.equal(imgInput.getImageHint(), 'Ajouter une photo');
            assert.equal(imgInput.getOptionButtonTag() instanceof NButton, true);
            assert.equal(imgInput.getPopupOptionsTag() instanceof NPopup, true);

            // Initialement sans image : hint visible, image et bouton option masqués
            assert.equal(imgInput.getImageTag().isShow(), false);
            assert.equal(imgInput.getImageHintTag().isShow(), true);
            assert.equal(imgInput.getOptionButtonTag().isShow(), false);

            // Chargement d'une image par URL
            imgInput.setValue('/images/avatar.png');
            await new Promise((r) => setTimeout(r, 20));
            assert.equal(imgInput.getImageTag().src, '/images/avatar.png');
            assert.equal(imgInput.getImageTag().isShow(), true);
            assert.equal(imgInput.getImageHintTag().isShow(), false);
            assert.equal(imgInput.getOptionButtonTag().isShow(), true);

            // Ouverture de l'éditeur NImageEditorDialog
            const dialog = imgInput.onModifyButtonClick();
            assert.equal(dialog instanceof NImageEditorDialog, true);
            dialog.destroy();

            // Suppression via le bouton Supprimer
            imgInput.onDeleteButtonClick();
            assert.equal(imgInput.getValue(), null);
            assert.equal(imgInput.getImageTag().isShow(), false);
            assert.equal(imgInput.getImageHintTag().isShow(), true);
            assert.equal(imgInput.getOptionButtonTag().isShow(), false);

            imgInput.destroy();
        } finally {
            NWorker.requestWorker = origRequestWorker;
        }
    });
});
