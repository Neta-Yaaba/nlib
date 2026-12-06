import { NWorker, NLang, NJson } from '@nlib/js-backend';
import {
    NFrame,
    NTag,
    NInputText,
    NInputPassword,
    NButton,
    NToast,
    NProgress
} from '@nlib/js-frontend';

/**
 * Frame de connexion par défaut de `NAdminWindow`.
 * Envoie les requêtes via `NWorker.request('request', { type: 'LOGIN', ... })`.
 *
 * @example
 * const login = new NAdminLoginFrame();
 *
 * @example
 * class CustomLoginFrame extends NAdminLoginFrame {}
 */
export class NAdminLoginFrame extends NFrame {
    #usernameInput = null;
    #passwordInput = null;

    /**
     * Initialise la frame de connexion NAdmin.
     *
     * @param {Object} [params={}] - Paramètres (`title`).
     *
     * @example
     * const frame = new NAdminLoginFrame();
     *
     * @example
     * const frame = new NAdminLoginFrame({ title: 'Connexion NAdmin' });
     */
    constructor(params = {}) {
        super({
            title: params.title || NLang.get('login.window_title'),
            ...params
        });
    }

    /**
     * Construit le formulaire de connexion par défaut.
     *
     * @protected
     * @returns {void}
     *
     * @example
     * // Appelé automatiquement par NFrame après la construction.
     *
     * @example
     * // Monte les champs utilisateur, mot de passe et bouton de connexion.
     */
    init() {
        super.init();

        const card = new NTag('div', {
            classes: ['n-card', 'nadmin-login-card'],
            style: { maxWidth: '400px', margin: '48px auto', padding: '24px' }
        });

        card.append(new NTag('h2', { textId: 'login.heading' }));

        this.#usernameInput = new NInputText({
            label: NLang.get('login.username_label'),
            placeholder: NLang.get('login.username_placeholder')
        });
        this.#passwordInput = new NInputPassword({
            label: NLang.get('login.password_label'),
            placeholder: '••••••••'
        });

        const submitBtn = new NButton({
            textId: 'login.submit',
            variant: 'primary',
            onClick: () => this.submit()
        });

        card.append(this.#usernameInput, this.#passwordInput, submitBtn);
        this.append(card);
    }

    /**
     * Soumet les identifiants via `NWorker.request('request', { type: 'LOGIN', ... })`.
     *
     * @returns {Promise<boolean>} `true` si connecté, sinon `false`.
     *
     * @example
     * await loginFrame.submit();
     *
     * @example
     * if (await loginFrame.submit()) { console.log('Connecté'); }
     */
    async submit() {
        if (NProgress.isShow()) {
            return;
        }
        const username = this.#usernameInput.value || '';
        const password = this.#passwordInput.value || '';

        NProgress.show(NLang.get('login.progress'));
        const res = await NWorker.request('request', {
            type: 'LOGIN',
            username,
            password
        });
        NProgress.hide();

        if (NJson.getBoolean(res, ['result', 'ok'])) {
            if (NJson.getBoolean(res, ['result', 'accessCodeRequired'])) {
                NToast.show(NLang.get('login.credentials_ok'), { type: 'info' });
                this.getWindow().navigate('/access-code');
                return true;
            }
            NToast.show(NLang.get('login.success'), { type: 'success' });
            this.getWindow().navigate('/dashboard');
            return true;
        }

        NToast.show(NJson.getString(res, ['result', 'error'], NLang.get('login.invalid_credentials')), { type: 'error' });
        return false;
    }
}

export default NAdminLoginFrame;
