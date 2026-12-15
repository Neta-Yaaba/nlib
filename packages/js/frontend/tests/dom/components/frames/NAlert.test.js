import { describe, it, assert } from '../../../index.js';
import { NAlert, NButton, NDialog, NTag } from '../../../../index.js';

describe('NAlert (dom/components/frames/NAlert.js)', () => {
    it('hérite de NDialog, gère les variantes, titres par défaut et boutons Oui/Non', async () => {
        let confirmed = false;
        let cancelled = false;

        const alert = NAlert.create();
        await Promise.resolve();
        alert.configureAlert({
            alertType: NAlert.TYPES.WARNING,
            message: 'Voulez-vous supprimer cet élément ?',
            yes: 'Supprimer',
            yesHandler: () => { confirmed = true; },
            no: 'Annuler',
            noHandler: () => { cancelled = true; },
            isModal: true
        });

        assert.equal(alert instanceof NDialog, true);
        assert.equal(NAlert.overlay, true);
        assert.equal(alert.hasClass('n-alert'), true);
        assert.equal(alert.hasClass('n-alert--warning'), true);
        assert.equal(alert.getAttr('data-alert-type'), 'warning');
        assert.equal(alert.isModal(), true);
        assert.equal(alert.getHeaderTitleTag().text, 'Avertissement');
        assert.equal(alert.getMessageTag() instanceof NTag, true);
        assert.equal(alert.getMessageTag().text, 'Voulez-vous supprimer cet élément ?');
        assert.equal(alert.getYesButtonTag() instanceof NButton, true);
        assert.equal(alert.getNoButtonTag() instanceof NButton, true);
        assert.equal(alert.getYesButtonTag().isShow(), true);
        assert.equal(alert.getNoButtonTag().isShow(), true);

        alert.getYesButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        alert.getNoButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(confirmed, true);
        assert.equal(cancelled, true);

        // Activation via onActivate avec alertType = error
        alert.onActivate({
            alertOptions: {
                alertType: NAlert.TYPES.ERROR,
                message: 'Accès refusé.'
            }
        });
        assert.equal(alert.getAlertType(), 'error');
        assert.equal(alert.getHeaderTitleTag().text, 'Alerte de sécurité');
        assert.equal(alert.getMessageTag().text, 'Accès refusé.');
        assert.equal(alert.getYesButtonTag().isShow(), false);
        assert.equal(alert.getNoButtonTag().isShow(), false);

        // Fabrique statique et canActivate
        assert.deepEqual(NAlert.canActivate(), { status: 'allow' });
        const created = NAlert.create({ alertType: 'success', message: 'OK' });
        await Promise.resolve();
        assert.equal(created instanceof NAlert, true);
        assert.equal(created.getHeaderTitleTag().text, 'Confirmation');

        alert.destroy();
        created.destroy();
    });
});
