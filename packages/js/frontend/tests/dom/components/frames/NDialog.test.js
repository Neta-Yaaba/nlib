import { describe, it, assert } from '../../../index.js';
import { NButton, NDialog, NFrame, NTag } from '../../../../index.js';

describe('NDialog (dom/components/frames/NDialog.js)', () => {
    it('hérite de NFrame en mode overlay et gère header, footer, modal et sizeMax', async () => {
        const dialog = NDialog.create();
        await Promise.resolve();
        dialog.setSizeMaxMode(true)
            .setModal(true)
            .enableHeader(true)
            .enableHeaderBackButton(true)
            .enableHeaderTitle(true)
            .setHeaderTitle('Confirmation')
            .enableFooter(true)
            .enableFooterBackButton(true)
            .enableFooterTitle(true)
            .setFooterTitle('Étape 1');

        assert.equal(dialog instanceof NFrame, true);
        assert.equal(NDialog.overlay, true);
        assert.equal(dialog.isOverlay(), true);
        assert.equal(dialog.hasClass('n-dialog'), true);
        assert.equal(dialog.hasClass('n-dialog--modal'), true);
        assert.equal(dialog.hasClass('n-dialog--size-max'), true);
        assert.equal(dialog.isModal(), true);
        assert.equal(dialog.isSizeMaxMode(), true);
        assert.equal(dialog.getBodyTag() instanceof NTag, true);
        assert.equal(dialog.getHeaderTitleTag().text, 'Confirmation');
        assert.equal(dialog.getFooterTitleTag().text, 'Étape 1');
        assert.equal(dialog.getHeaderBackButtonTag() instanceof NButton, true);
        assert.equal(dialog.getFooterBackButtonTag() instanceof NButton, true);

        let headerBackCount = 0;
        let footerBackCount = 0;
        dialog.on('headerback', () => { headerBackCount++; });
        dialog.on('footerback', () => { footerBackCount++; });

        dialog.getHeaderBackButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        dialog.getFooterBackButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(headerBackCount, 1);
        assert.equal(footerBackCount, 1);

        dialog.enableHeader(false);
        assert.equal(dialog.getHeaderTag().isShow(), false);
        dialog.enableFooter(false);
        assert.equal(dialog.getFooterTag().isShow(), false);

        dialog.setSizeMaxMode(false);
        dialog.setModal(false);
        assert.equal(dialog.isSizeMaxMode(), false);
        assert.equal(dialog.isModal(), false);

        dialog.destroy();
    });
});
