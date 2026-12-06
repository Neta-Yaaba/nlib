import { NWorker, NLang, NJson } from '@nlib/js-backend';
import { NFrame, NTag, NButton, NDataList, NToast } from '@nlib/js-frontend';

/**
 * Tableau de bord par défaut de `NAdminWindow` passant par `NWorker.request('request', ...)`.
 *
 * @example
 * const dash = new NAdminDashboardFrame();
 *
 * @example
 * class CustomDashboardFrame extends NAdminDashboardFrame {}
 */
export class NAdminDashboardFrame extends NFrame {
    #listContainer = null;
    #statusBanner = null;

    /**
     * Initialise la frame tableau de bord NAdmin.
     *
     * @param {Object} [params={}] - Paramètres (`title`).
     *
     * @example
     * const dash = new NAdminDashboardFrame();
     *
     * @example
     * const dash = new NAdminDashboardFrame({ title: 'Administration' });
     */
    constructor(params = {}) {
        super({
            title: params.title || NLang.get('dashboard.window_title'),
            ...params
        });
    }

    /**
     * Charge les tables et métriques serveur à chaque activation de la frame.
     *
     * @returns {Promise<void>}
     *
     * @example
     * await dash.onActivate();
     *
     * @example
     * // Appelé automatiquement par NWindow.bringToFront().
     */
    async onActivate() {
        await this.refresh();
    }

    /**
     * Construit la structure de base du tableau de bord.
     *
     * @protected
     * @returns {void}
     *
     * @example
     * // Appelé automatiquement par NFrame après la construction.
     *
     * @example
     * // Monte la barre d'actions et le conteneur de liste des tables.
     */
    init() {
        super.init();

        const header = new NTag('div', {
            classes: ['nadmin-header'],
            style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }
        });

        header.append(new NTag('h2', { textId: 'dashboard.heading' }));

        const actions = new NTag('div', { style: { display: 'flex', gap: '8px' } });
        actions.append(
            new NButton({ textId: 'common.refresh', onClick: () => this.refresh() }),
            new NButton({
                textId: 'dashboard.logout',
                onClick: async () => {
                    await NWorker.request('request', { type: 'LOGOUT' });
                    this.getWindow().navigate('/login');
                }
            })
        );
        header.append(actions);

        this.#statusBanner = new NTag('div', { style: { marginBottom: '12px' } });
        this.#listContainer = new NTag('div');

        this.append(header, this.#statusBanner, this.#listContainer);
    }

    /**
     * Recharge la liste des tables via `NWorker.request('request', ...)`.
     *
     * @returns {Promise<void>}
     *
     * @example
     * await dash.refresh();
     *
     * @example
     * // Met à jour le bandeau système et la liste des tables.
     */
    async refresh() {
        const [sysRes, tablesRes] = await Promise.all([
            NWorker.request('request', { type: 'SYSTEM' }),
            NWorker.request('request', { type: 'TABLES' })
        ]);

        if (NJson.getBoolean(sysRes, ['result', 'ok']) && this.#statusBanner) {
            this.#statusBanner.setText(
                NLang.get('dashboard.status', {
                    driver: NJson.getString(sysRes, ['result', 'database', 'driver'], '-'),
                    name: NJson.getString(sysRes, ['result', 'database', 'name'], '-'),
                    phpVersion: NJson.getString(sysRes, ['result', 'system', 'phpVersion'], '')
                })
            );
        }

        if (!NJson.getBoolean(tablesRes, ['result', 'ok'])) {
            NToast.show(NJson.getString(tablesRes, ['result', 'error'], NLang.get('dashboard.load_error')), { type: 'error' });
            return;
        }

        if (this.#listContainer) {
            this.#listContainer.clear();
            const win = this.getWindow();
            const list = new NDataList({
                items: NJson.getArray(tablesRes, ['result', 'tables'], []).map((t) => ({
                    title: t.label || t.name,
                    subtitle: NLang.get('dashboard.table_subtitle', {
                        name: t.name,
                        rowCount: t.rowCount,
                        columnCount: t.columnCount
                    }),
                    onClick: () => win.navigate({ link: '/table', table: t.name })
                }))
            });
            this.#listContainer.append(list);
        }
    }
}

export default NAdminDashboardFrame;
