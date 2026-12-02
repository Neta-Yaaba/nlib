import { describe, it, assert } from '../../../index.js';
import { NDialog, NSignatureDialog, NSignaturePad } from '../../../../index.js';

describe('NSignatureDialog (dom/components/frames/NSignatureDialog.js)', () => {
    it('hérite de NDialog, embarque NSignaturePad et restitue la confirmation', () => {
        let received = null;
        const dialog = new NSignatureDialog({
            responseFunction: (url) => { received = url; }
        });

        assert.equal(dialog instanceof NDialog, true);
        assert.equal(NSignatureDialog.overlay, true);
        assert.equal(dialog.hasClass('n-signaturedialog'), true);
        assert.equal(dialog.isSizeMaxMode(), true);
        assert.equal(dialog.getHeaderTitleTag().text, 'Signature');
        assert.equal(dialog.getSignaturePadTag() instanceof NSignaturePad, true);

        let eventPayload = null;
        dialog.on('confirm', (ev) => { eventPayload = ev?.detail ?? ev; });

        dialog.getSignaturePadTag().onConfirm('data:image/png;base64,ZmFrZQ==');
        assert.equal(received, 'data:image/png;base64,ZmFrZQ==');
        assert.equal(eventPayload.value, 'data:image/png;base64,ZmFrZQ==');
        assert.equal(dialog.isVisible(), false);

        // Activation via onActivate avec postData
        dialog.show();
        dialog.onActivate({
            responseFunction: (url) => { received = `updated:${url}`; },
            postData: { value: 'data:image/png;base64,bmV3' }
        });
        assert.equal(dialog.getSignaturePadTag().getValue(), 'data:image/png;base64,bmV3');

        assert.deepEqual(NSignatureDialog.canActivate(), { status: 'allow' });
        const created = NSignatureDialog.create();
        assert.equal(created instanceof NSignatureDialog, true);

        dialog.destroy();
        created.destroy();
        assert.equal(dialog.isDestroyed, true);
    });
});
