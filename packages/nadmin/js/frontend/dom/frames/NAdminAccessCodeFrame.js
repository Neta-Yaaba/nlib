import { NWorker, NLang, NJson } from '@nlib/js-backend';
import {
    NFrame,
    NTag,
    NInputPassword,
    NButton,
    NToast,
    NProgress
} from '@nlib/js-frontend';

/**
 * Deuxième frame d'authentification de `NAdminWindow` dédiée à la vérification du code d'accès.
 * Envoie les requêtes via `NWorker.requestWorker('request', { type: 'VERIFY_ACCESS_CODE', code })`.
 *
 * @example
 * const frame = new NAdminAccessCodeFrame();
 *
 * @example
 * class CustomAccessCodeFrame extends NAdminAccessCodeFrame {}
 */
export class NAdminAccessCodeFrame extends NFrame {
    #codeInput = null;

    /**
     * Initialise la frame de saisie du code d'accès NAdmin.
     *
     * @param {Object} [params={}] - Paramètres (`title`).
     *
     * @example
     * const frame = new NAdminAccessCodeFrame();
     *
     * @example
     * const frame = new NAdminAccessCodeFrame({ title: "Code d'accès requis" });
     */
    constructor(params = {}) {
        super({
            title: params.title || NLang.get('access_code.window_title'),
            ...params
        });
    }

    /**
     * Construit le formulaire de saisie du code d'accès et les actions de validation ou retour.
     *
     * @protected
     * @returns {void}
     *
     * @example
     * // Appelé automatiquement par NFrame après la construction.
     *
     * @example
     * // Monte le champ code d'accès et les boutons Valider / Retour.
     */
    init() {
        super.init();

        const card = new NTag('div', {
            classes: ['n-card', 'nadmin-access-code-card'],
            style: { maxWidth: '400px', margin: '48px auto', padding: '24px' }
        });

        card.append(new NTag('h2', { textId: 'access_code.heading' }));
        card.append(new NTag('p', {
            textId: 'access_code.description'
        }));

        this.#codeInput = new NInputPassword({
            label: NLang.get('access_code.label'),
            placeholder: '••••••••'
        });

        const submitBtn = new NButton({
            textId: 'access_code.submit'
        }).on('click', () => this.submit());

        const backBtn = new NButton({
            textId: 'common.back'
        }).on('click', () => this.cancel());

        const actions = new NTag('div', {
            classes: ['nadmin-access-code-actions'],
            style: { display: 'flex', gap: '8px', marginTop: '16px' }
        });
        actions.append(submitBtn, backBtn);

        card.append(this.#codeInput, actions);
        this.append(card);
    }

    /**
     * Soumet le code d'accès via `NWorker.requestWorker('request', { type: 'VERIFY_ACCESS_CODE', code })`.
     *
     * @returns {Promise<boolean>} `true` si le code d'accès est validé, sinon `false`.
     *
     * @example
     * await accessCodeFrame.submit();
     *
     * @example
     * if (await accessCodeFrame.submit()) { console.log('Accès autorisé'); }
     */
    async submit() {
        if (NProgress.isShow()) {
            return;
        }
        const code = this.#codeInput.getStringValue();

        NProgress.show(NLang.get('access_code.progress'));
        const res = await NWorker.requestWorker('request', {
            type: 'VERIFY_ACCESS_CODE',
            code
        });
        NProgress.hide();

        if (NJson.getBoolean(res, ['result', 'ok'])) {
            NToast.show(NLang.get('access_code.success'), { type: 'success' });
            this.getWindow().navigate('/dashboard');
            return true;
        }

        NToast.show(NJson.getString(res, ['result', 'error'], NLang.get('access_code.invalid')), { type: 'error' });
        return false;
    }

    /**
     * Annule la vérification en cours, réinitialise la session et retourne vers `/login`.
     *
     * @returns {Promise<void>}
     *
     * @example
     * await accessCodeFrame.cancel();
     *
     * @example
     * // Retourne à l'écran de connexion principal.
     */
    async cancel() {
        await NWorker.requestWorker('request', { type: 'LOGOUT' });
        this.getWindow().navigate('/login');
    }
}

export default NAdminAccessCodeFrame;
