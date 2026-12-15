import { describe, it, assert } from '../../../index.js';
import { NButton, NInputFiles, NInputVideo, NPopup, NTag, NVideo } from '../../../../index.js';
import { NWorker } from '../../../../../backend/index.js';

describe('NInputVideo (dom/components/inputs/NInputVideo.js)', () => {
    it('hérite de NInputFiles, gère le lecteur NVideo, le hint et le menu popup', async () => {
        const origRequestWorker = NWorker.requestWorker;
        NWorker.requestWorker = async (action, params) => {
            if (action === 'headFile') {
                return { ok: true, headers: { 'content-type': 'video/mp4', 'content-length': '2048' } };
            }
            return origRequestWorker.call(NWorker, action, params);
        };

        try {
            const videoInput = NInputVideo.create({
                label: 'Vidéo',
                videoHint: 'Ajouter une vidéo',
                optionButton: true,
                popupOptions: true
            });

            assert.equal(videoInput instanceof NInputFiles, true);
            assert.equal(videoInput.hasClass('n-inputvideo'), true);
            assert.equal(videoInput.getTypeFiles(), 'video/*');
            assert.equal(videoInput.getMaxFile(), 1);
            assert.equal(videoInput.getVideoTag() instanceof NVideo, true);
            assert.equal(videoInput.getVideoTag().element.controls, true);
            assert.equal(videoInput.getVideoHintTag() instanceof NTag, true);
            assert.equal(videoInput.getVideoHint(), 'Ajouter une vidéo');
            assert.equal(videoInput.getOptionButtonTag() instanceof NButton, true);
            assert.equal(videoInput.getPopupOptionsTag() instanceof NPopup, true);

            // Initialement sans vidéo : hint visible, lecteur et bouton option masqués
            assert.equal(videoInput.getVideoTag().isShow(), false);
            assert.equal(videoInput.getVideoHintTag().isShow(), true);
            assert.equal(videoInput.getOptionButtonTag().isShow(), false);

            // Chargement d'une vidéo par URL
            videoInput.setValue('/videos/demo.mp4');
            await new Promise((r) => setTimeout(r, 20));
            assert.equal(videoInput.getVideoTag().getAttr('src'), '/videos/demo.mp4');
            assert.equal(videoInput.getVideoTag().isShow(), true);
            assert.equal(videoInput.getVideoHintTag().isShow(), false);
            assert.equal(videoInput.getOptionButtonTag().isShow(), true);

            // Suppression via le bouton Supprimer
            videoInput.onDeleteButtonClick();
            assert.equal(videoInput.getValue(), null);
            assert.equal(videoInput.getVideoTag().isShow(), false);
            assert.equal(videoInput.getVideoHintTag().isShow(), true);
            assert.equal(videoInput.getOptionButtonTag().isShow(), false);

            videoInput.destroy();
        } finally {
            NWorker.requestWorker = origRequestWorker;
        }
    });
});
