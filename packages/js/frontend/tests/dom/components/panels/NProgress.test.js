import { describe, it, assert } from '../../../index.js';
import { NProgress, NTag } from '../../../../index.js';

describe('NProgress (dom/components/panels/NProgress.js)', () => {
    it('peut être monté dans un conteneur et utilisé en mode global statique', () => {
        const container = new NTag({ tagName: 'div' });
        const localProgress = new NProgress();
        container.append(localProgress);

        assert.equal(localProgress instanceof NTag, true);
        assert.equal(localProgress.hasClass('n-progress'), true);
        assert.equal(localProgress.hasClass('n-progress--fixed'), false);
        assert.equal(localProgress.isVisible(), false);
        assert.equal(localProgress.getAttr('aria-busy'), 'false');
        assert.equal(localProgress.getTextTag() instanceof NTag, true);
        assert.equal(localProgress.getBarTag() instanceof NTag, true);

        localProgress.showProgress('Importation', 45);
        assert.equal(localProgress.isVisible(), true);
        assert.equal(localProgress.getAttr('aria-busy'), 'true');
        assert.equal(localProgress.getAttr('aria-valuenow'), '45');

        localProgress.setProgress(100, 'Terminé');
        assert.equal(localProgress.getAttr('aria-valuenow'), '100');
        assert.equal(localProgress.getBarTag().hasClass('n-progress__bar--indeterminate'), false);

        localProgress.setProgress(null, 'En attente');
        assert.equal(localProgress.getAttr('aria-valuenow'), null);
        assert.equal(localProgress.getBarTag().hasClass('n-progress__bar--indeterminate'), true);

        localProgress.hideProgress();
        assert.equal(localProgress.isVisible(), false);
        assert.equal(localProgress.getAttr('aria-busy'), 'false');

        localProgress.destroy();
        assert.equal(localProgress.showProgress('Ignoré'), localProgress);
        assert.equal(localProgress.isDestroyed, true);

        assert.equal(NProgress.isShow(), false);
        const globalProgress = NProgress.show('Chargement...', 25);
        assert.equal(globalProgress.hasClass('n-progress--fixed'), true);
        assert.equal(globalProgress.isVisible(), true);
        assert.equal(NProgress.isShow(), true);
        NProgress.set(80);
        assert.equal(globalProgress.getAttr('aria-valuenow'), '80');
        NProgress.hide();
        assert.equal(globalProgress.isVisible(), false);
        assert.equal(NProgress.isShow(), false);

        globalProgress.destroy();
        assert.equal(NProgress.isShow(), false);
        container.destroy();
    });
});
