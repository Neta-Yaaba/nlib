import { NStorage, NLang } from '@nlib/js-backend';
import { NFrame, NTag, NButton } from '@nlib/js-frontend';

/**
 * Frame d'accueil par défaut de `NAdminWindow` (`/welcome`).
 *
 * @example
 * const welcome = new NAdminWelcomeFrame();
 *
 * @example
 * class CustomWelcomeFrame extends NAdminWelcomeFrame {}
 */
export class NAdminWelcomeFrame extends NFrame {
    /**
     * Initialise la frame d'accueil NAdmin.
     *
     * @param {Object} [params={}] - Paramètres (`title`).
     *
     * @example
     * const frame = new NAdminWelcomeFrame();
     *
     * @example
     * const frame = new NAdminWelcomeFrame({ title: 'Bienvenue' });
     */
    constructor(params = {}) {
        super({
            title: params.title || NLang.get('welcome.window_title'),
            ...params
        });
    }

    /**
     * Construit l'interface d'accueil de NAdmin.
     *
     * @protected
     * @returns {void}
     *
     * @example
     * // Appelé automatiquement par NFrame après la construction.
     *
     * @example
     * // Monte le titre, le sous-titre et le bouton d'accès.
     */
    init() {
        super.init();

        const card = new NTag('div', {
            classes: ['n-card', 'nadmin-welcome-card'],
            style: { maxWidth: '460px', margin: '64px auto', padding: '32px', textAlign: 'center' }
        });

        card.append(
            new NTag('h1', { textId: 'welcome.heading' }),
            new NTag('p', {
                textId: 'welcome.subtitle',
                style: { margin: '12px 0 24px' }
            }),
            new NButton({
                textId: 'welcome.continue',
                variant: 'primary',
                onClick: () => this.proceed()
            })
        );

        this.append(card);
    }

    /**
     * Vérifie la session à l'activation et redirige vers `/dashboard` ou `/login`.
     *
     * @returns {void}
     *
     * @example
     * welcomeFrame.onActivate();
     *
     * @example
     * // Appelé automatiquement par NWindow.bringToFront().
     */
    onActivate() {
        this.proceed();
    }

    /**
     * Redirige vers `/dashboard` si un jeton est présent dans `NStorage`, sinon vers `/login`.
     *
     * @returns {void}
     *
     * @example
     * welcomeFrame.proceed();
     *
     * @example
     * // Appelé lors du clic sur le bouton Continuer.
     */
    proceed() {
        const hasToken = Boolean(NStorage.getString('nadmin_token', ''));
        this.getWindow().navigate(hasToken ? '/dashboard' : '/login');
    }
}

export default NAdminWelcomeFrame;
