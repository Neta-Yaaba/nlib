import { describe, it, assert } from '../../../index.js';
import { NFilePicker, NImageEditor, NTag } from '../../../../index.js';

describe('NImageEditor (dom/components/panels/NImageEditor.js)', () => {
    it('gère les transformations, paramètres d\'exportation et confirm', () => {
        const editor = new NImageEditor({
            src: '/images/sample.jpg',
            minZoom: 1,
            maxZoom: 3,
            quality: 0.85,
            mimeType: 'image/png',
            imageWidth: 512,
            imageHeight: 256
        });

        assert.equal(editor instanceof NTag, true);
        assert.equal(editor.hasClass('n-imageeditor'), true);
        assert.equal(editor.getFilePickerTag() instanceof NFilePicker, true);
        assert.equal(editor.getImageSrc(), '/images/sample.jpg');
        assert.equal(editor.getMimeType(), 'image/png');
        assert.equal(editor.getQuality(), 0.85);
        assert.equal(editor.getImageWidth(), 512);
        assert.equal(editor.getImageHeight(), 256);

        // Rotation et bornage du zoom
        editor.rotate(90);
        assert.equal(editor.getRotation(), 90);
        editor.rotate(270);
        assert.equal(editor.getRotation(), 0);

        editor.setZoom(5);
        assert.equal(editor.getZoom(), 3);
        editor.setZoom(0.2);
        assert.equal(editor.getZoom(), 1);
        editor.setZoom(2);
        assert.equal(editor.getZoom(), 2);

        // Sans image chargée, getCroppedDataUrl retourne null
        assert.equal(editor.getCroppedDataUrl(), null);

        // Événement confirm
        let confirmed = null;
        editor.on('confirm', (ev) => { confirmed = ev?.detail ?? ev; });
        editor.onConfirm({ base64: 'data:image/png;base64,abc', file: null });
        assert.equal(confirmed.base64, 'data:image/png;base64,abc');

        editor.destroy();
        assert.equal(editor.isDestroyed, true);
    });
});
