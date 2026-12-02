import { describe, it, assert } from '../../../index.js';
import { NToast, NTag } from '../../../../index.js';

describe('NToast (dom/components/panels/NToast.js)', () => {
    it('hérite de NTag, crée une instance statique avec show() et masque avec hide()', () => {
        const toast = NToast.show('Sauvegardé', { type: 'success', duration: 0, position: 'top' });

        assert.equal(toast instanceof NTag, true);
        assert.equal(toast.hasClass('n-toast'), true);
        assert.equal(toast.hasClass('n-toast--success'), true);
        assert.equal(toast.hasClass('n-toast--top'), true);
        assert.equal(toast.text, 'Sauvegardé');
        assert.equal(toast.isVisible(), true);
        assert.equal(toast.getAttr('role'), 'status');
        assert.equal(toast.getAttr('aria-live'), 'polite');

        // Variante error -> role="alert" et aria-live="assertive"
        toast.showMessage('Erreur critique', { type: 'error', duration: 0 });
        assert.equal(toast.hasClass('n-toast--error'), true);
        assert.equal(toast.getAttr('role'), 'alert');
        assert.equal(toast.getAttr('aria-live'), 'assertive');

        // Type invalide -> repli sur info
        toast.showMessage('Info', { type: 'unknown', duration: 0 });
        assert.equal(toast.hasClass('n-toast--info'), true);

        NToast.hide();
        assert.equal(toast.isVisible(), false);

        toast.destroy();
        assert.equal(toast.showMessage('Ignoré'), toast);
        assert.equal(toast.isDestroyed, true);
    });
});
