import { describe, it, assert } from '../../../index.js';
import { NButton, NInputPassword, NInputText } from '../../../../index.js';

describe('NInputPassword (dom/components/inputs/NInputPassword.js)', () => {
    it('hérite de NInputText, bascule la visibilité et calcule la robustesse', () => {
        const pwd = new NInputPassword({
            label: 'Mot de passe',
            securityIndicator: true,
            strengthDelay: 0
        });

        assert.equal(pwd instanceof NInputText, true);
        assert.equal(pwd.hasClass('n-inputpassword'), true);
        assert.equal(pwd.getInputType(), 'password');
        assert.equal(pwd.getEyeButtonTag() instanceof NButton, true);

        // Bascule œil -> text puis password
        pwd.getEyeButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(pwd.getInputType(), 'text');
        assert.equal(pwd.getEyeButtonTag().getAttr('aria-pressed'), 'true');
        pwd.getEyeButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(pwd.getInputType(), 'password');
        assert.equal(pwd.getEyeButtonTag().getAttr('aria-pressed'), 'false');

        // Calcul de robustesse
        pwd.setValue('1234');
        assert.equal(pwd.calculatePasswordStrength(), 0);
        pwd.setValue('abcdef');
        assert.equal(pwd.calculatePasswordStrength(), 2);
        pwd.setValue('Abc123!@');
        assert.equal(pwd.calculatePasswordStrength(), 5);

        pwd.reset();
        assert.equal(pwd.getValue(), null);

        pwd.destroy();
        assert.equal(pwd.isDestroyed, true);
    });
});
