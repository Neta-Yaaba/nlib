import { describe, it, assert } from '../../../index.js';
import { NSignaturePad, NTag } from '../../../../index.js';

describe('NSignaturePad (dom/components/panels/NSignaturePad.js)', () => {
    it('gère les modes draw/type/upload, couleur, police, valeur et confirm', () => {
        const pad = new NSignaturePad();

        assert.equal(pad instanceof NTag, true);
        assert.equal(pad.hasClass('n-signaturepad'), true);
        assert.equal(pad.getMode(), NSignaturePad.MODES.DRAW);
        assert.equal(pad.getColor(), NSignaturePad.COLORS[0].color);
        assert.equal(pad.getFont(), NSignaturePad.FONTS[0].font);
        assert.equal(pad.hasContent(), false);

        // Changement de couleur et police
        pad.setColor('#1d4ed8');
        assert.equal(pad.getColor(), '#1d4ed8');
        pad.setFont('Great Vibes');
        assert.equal(pad.getFont(), 'Great Vibes');

        // Passage en mode type
        pad.setMode(NSignaturePad.MODES.TYPE);
        assert.equal(pad.getMode(), 'type');

        // Chargement d'une signature existante via setValue
        pad.setValue('data:image/png;base64,ZmFrZQ==');
        assert.equal(pad.getMode(), 'upload');
        assert.equal(pad.hasContent(), true);
        assert.equal(pad.getValue(), 'data:image/png;base64,ZmFrZQ==');

        let confirmed = null;
        pad.on('confirm', (ev) => {
            confirmed = ev?.detail ?? ev;
        });
        pad.onConfirm(pad.getValue());
        assert.equal(confirmed.value, 'data:image/png;base64,ZmFrZQ==');
        assert.equal(confirmed.mode, 'upload');

        // Réinitialisation complète
        pad.reset();
        assert.equal(pad.getMode(), 'draw');
        assert.equal(pad.hasContent(), false);
        assert.equal(pad.getValue(), null);

        pad.destroy();
        assert.equal(pad.isDestroyed, true);
    });
});
