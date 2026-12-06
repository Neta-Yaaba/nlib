import { NWindow } from '@nlib/js-frontend';
import { NJson } from '@nlib/js-backend';
import { NAdminLang } from '../../backend/language/NAdminLang.js';
import { NAdminWelcomeFrame } from './frames/NAdminWelcomeFrame.js';
import { NAdminLoginFrame } from './frames/NAdminLoginFrame.js';
import { NAdminAccessCodeFrame } from './frames/NAdminAccessCodeFrame.js';
import { NAdminDashboardFrame } from './frames/NAdminDashboardFrame.js';
import { NAdminTableFrame } from './frames/NAdminTableFrame.js';

/**
 * Fenêtre principale extensible de NAdmin basée sur `NWindow`.
 *
 * Transmet l'URL du Web Worker NAdmin (`nadmin.worker.js`) à `NWindow` pour que toutes
 * les requêtes s'exécutent dans le Worker via `NAdminRequestManager`, et enregistre
 * les frames par défaut (`/login`, `/dashboard`, `/table`).
 *
 * @example
 * class MonAdminWindow extends NAdminWindow {
 *     init() {
 *         super.init();
 *         this.registerFrame('/custom', CustomFrame);
 *     }
 * }
 * new MonAdminWindow({ apiUrl: '/admin/api' });
 *
 * @example
 * new NAdminWindow({
 *     apiUrl: '/admin/api',
 *     worker: { url: './mon-admin.worker.js' }
 * });
 */
export class NAdminWindow extends NWindow {
    /**
     * Initialise `NAdminWindow`, configure le worker NAdmin et enregistre les frames par défaut.
     *
     * @param {Object} [options={}] - Options (`config`, `worker`, `theme`, `styleName`, `frames`).
     *
     * @example
     * const admin = new NAdminWindow({ config: { baseUrl: 'https://example.com' }, theme: 'auto' });
     *
     * @example
     * const admin = new NAdminWindow({ frames: { '/dashboard': CustomDashboardFrame } });
     */
    constructor(options = {}) {
        if (!NJson.has(options, 'theme')) {
            NJson.set(options, 'theme', 'auto');
        }
        if (!NJson.has(options, 'styleName')) {
            NJson.set(options, 'styleName', 'default');
        }
        if (!NJson.has(options, 'config')) {
            NJson.set(options, 'config', {});
        }
        if (!NJson.has(options, ['config', 'language'])) {
            NJson.set(options, ['config', 'language'], {});
        }
        if (!NJson.has(options, ['config', 'language', 'defaults'])) {
            NJson.set(options, ['config', 'language', 'defaults'], NAdminLang);
        }
        if (!NJson.has(options, 'worker')) {
            NJson.set(options, 'worker', {});
        }
        if (!NJson.has(options, ['worker', 'url'])) {
            NJson.set(options, ['worker', 'url'], new URL('../../backend/worker/nadmin.worker.js', import.meta.url).href);
        }
        if (!NJson.has(options, ['worker', 'type'])) {
            NJson.set(options, ['worker', 'type'], 'module');
        }

        super(options);
    }

    /**
     * Retourne la route d'accueil affichée au démarrage de `NAdminWindow`.
     *
     * @returns {string|null} Route d'accueil (`'/welcome'`).
     *
     * @example
     * console.log(admin.getWelcomeUrl()); // '/welcome'
     *
     * @example
     * // Redéfinir dans une sous-classe pour retourner null et ouvrir directement /login ou /dashboard.
     */
    getWelcomeUrl() {
        return '/welcome';
    }

    /**
     * Point d'extension appelé au démarrage de l'interface NAdmin.
     *
     * @returns {void}
     *
     * @example
     * class CustomAdmin extends NAdminWindow {
     *     init() {
     *         super.init();
     *         this.registerFrame('/reports', ReportsFrame);
     *     }
     * }
     *
     * @example
     * // Surcharger pour personnaliser les routes par défaut.
     */
    init() {
        super.init();
        this.registerFrame('/welcome', NAdminWelcomeFrame);
        this.registerFrame('/login', NAdminLoginFrame);
        this.registerFrame('/access-code', NAdminAccessCodeFrame);
        this.registerFrame('/dashboard', NAdminDashboardFrame);
        this.registerFrame('/table', NAdminTableFrame);
    }
}

export default NAdminWindow;
