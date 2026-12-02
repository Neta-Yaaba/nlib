import { describe, it, assert } from '../../../index.js';
import { NDialog, NImageEditor, NImageEditorDialog } from '../../../../index.js';

describe('NImageEditorDialog (dom/components/frames/NImageEditorDialog.js)', () => {
    it('hérite de NDialog, embarque NImageEditor et restitue la confirmation', () => {
        let received = null;
        const dialog = new NImageEditorDialog({
            responseFunction: (res) => { received = res; }
        });

        assert.equal(dialog instanceof NDialog, true);
        assert.equal(NImageEditorDialog.overlay, true);
        assert.equal(dialog.hasClass('n-imageeditordialog'), true);
        assert.equal(dialog.isSizeMaxMode(), true);
        assert.equal(dialog.getHeaderTitleTag().text, "Modifier l'image");
        assert.equal(dialog.getImageEditorTag() instanceof NImageEditor, true);

        let eventPayload = null;
        dialog.on('confirm', (ev) => { eventPayload = ev?.detail ?? ev; });

        dialog.getImageEditorTag().onConfirm({ base64: 'data:image/jpeg;base64,abc', file: null });
        assert.equal(received.base64, 'data:image/jpeg;base64,abc');
        assert.equal(eventPayload.base64, 'data:image/jpeg;base64,abc');
        assert.equal(dialog.isVisible(), false);

        // Activation via onActivate avec postData
        dialog.show();
        dialog.onActivate({
            postData: {
                value: '/images/test.png',
                targetSize: 512,
                mimeType: 'image/png',
                quality: 0.8
            }
        });
        assert.equal(dialog.getImageEditorTag().getImageSrc(), '/images/test.png');
        assert.equal(dialog.getImageEditorTag().getImageWidth(), 512);
        assert.equal(dialog.getImageEditorTag().getImageHeight(), 512);
        assert.equal(dialog.getImageEditorTag().getMimeType(), 'image/png');
        assert.equal(dialog.getImageEditorTag().getQuality(), 0.8);

        assert.deepEqual(NImageEditorDialog.canActivate(), { status: 'allow' });
        const created = NImageEditorDialog.create();
        assert.equal(created instanceof NImageEditorDialog, true);

        dialog.destroy();
        created.destroy();
        assert.equal(dialog.isDestroyed, true);
    });
});
