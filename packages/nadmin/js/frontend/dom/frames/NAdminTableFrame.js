import { NWorker, NLang, NJson } from '@nlib/js-backend';
import {
    NFrame,
    NTag,
    NButton,
    NDataList,
    NDialog,
    NInputText,
    NInputNumber,
    NInputSelect,
    NInputDateTime,
    NCheckBox,
    NToast
} from '@nlib/js-frontend';

/**
 * Frame générique CRUD de `NAdminWindow` passant par `NWorker.request('request', ...)`.
 *
 * @example
 * const tableFrame = new NAdminTableFrame({ table: 'users' });
 *
 * @example
 * class CustomUsersFrame extends NAdminTableFrame {}
 */
export class NAdminTableFrame extends NFrame {
    #table = '';
    #schema = null;
    #resource = null;
    #primaryKey = 'id';
    #listHost = null;
    #searchInput = null;

    /**
     * Initialise la frame de gestion d'une table.
     *
     * @param {Object} [params={}] - Paramètres (`table`).
     *
     * @example
     * const f = new NAdminTableFrame({ table: 'users' });
     *
     * @example
     * const f = new NAdminTableFrame({ table: 'orders' });
     */
    constructor(params = {}) {
        super({
            title: params.table
                ? NLang.get('table.window_title_named', { table: params.table })
                : NLang.get('table.window_title'),
            ...params
        });
        this.#table = String(params.table || '');
    }

    /**
     * Charge le schéma et les lignes à l'activation de la frame.
     *
     * @param {Object} [params={}] - Paramètres de navigation (`table`).
     * @returns {Promise<void>}
     *
     * @example
     * await tableFrame.onActivate({ table: 'users' });
     *
     * @example
     * // Appelé automatiquement par NWindow.bringToFront().
     */
    async onActivate(params = {}) {
        if (params.table) {
            this.#table = String(params.table);
            this.setTitle(NLang.get('table.window_title_named', { table: this.#table }));
        }
        await this.refresh();
    }

    /**
     * Construit la barre d'outils et la zone de liste.
     *
     * @protected
     * @returns {void}
     *
     * @example
     * // Appelé automatiquement par NFrame après la construction.
     *
     * @example
     * // Monte la recherche, le bouton Ajouter et la liste.
     */
    init() {
        super.init();

        const toolbar = new NTag('div', {
            style: { display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '12px' }
        });

        this.#searchInput = new NInputText({ placeholder: NLang.get('table.search_placeholder') });
        toolbar.append(
            new NButton({ textId: 'common.back', onClick: () => this.getWindow().back('/dashboard') }),
            this.#searchInput,
            new NButton({ textId: 'table.filter', onClick: () => this.loadRows() }),
            new NButton({ textId: 'table.new', variant: 'primary', onClick: () => this.openFormDialog(null) })
        );

        this.#listHost = new NTag('div');
        this.append(toolbar, this.#listHost);
    }

    /**
     * Recharge le schéma et les lignes de la table active via `NWorker`.
     *
     * @returns {Promise<void>}
     *
     * @example
     * await tableFrame.refresh();
     *
     * @example
     * // Met à jour le schéma puis appelle loadRows().
     */
    async refresh() {
        if (!this.#table) {
            return;
        }

        const schemaRes = await NWorker.request('request', {
            table: this.#table,
            type: 'SCHEMA'
        });
        if (NJson.getBoolean(schemaRes, ['result', 'ok'])) {
            this.#schema = NJson.getObject(schemaRes, ['result', 'schema'], null);
            this.#resource = NJson.getObject(schemaRes, ['result', 'resource'], null);
        }
        await this.loadRows();
    }

    /**
     * Charge les lignes paginées de la table via `NWorker`.
     *
     * @param {number} [page=1] - Numéro de page.
     * @returns {Promise<void>}
     *
     * @example
     * await tableFrame.loadRows(1);
     *
     * @example
     * await tableFrame.loadRows(2);
     */
    async loadRows(page = 1) {
        if (!this.#table || !this.#listHost) {
            return;
        }

        const search = this.#searchInput.value || '';
        const res = await NWorker.request('request', {
            table: this.#table,
            type: 'GETS',
            page,
            limit: 25,
            search
        });

        if (!NJson.getBoolean(res, ['result', 'ok'])) {
            NToast.show(NJson.getString(res, ['result', 'error'], NLang.get('table.load_error')), { type: 'error' });
            return;
        }

        this.#primaryKey = NJson.getString(res, ['result', 'primaryKey'], 'id');
        this.#listHost.clear();

        const list = new NDataList({
            items: NJson.getArray(res, ['result', 'rows'], []).map((row) => ({
                title: `${this.#primaryKey}: ${row[this.#primaryKey] ?? '-'}`,
                subtitle: JSON.stringify(row),
                onClick: () => this.openFormDialog(row)
            }))
        });
        this.#listHost.append(list);
    }

    /**
     * Ouvre un dialogue généré dynamiquement à partir du schéma de la table pour créer ou éditer une ligne.
     *
     * @param {Object|null} [row=null] - Ligne existante à éditer, ou `null` pour création.
     * @returns {void}
     *
     * @example
     * tableFrame.openFormDialog(null);
     *
     * @example
     * tableFrame.openFormDialog({ id: 1, name: 'Alice' });
     */
    openFormDialog(row = null) {
        const columns = (this.#schema && this.#schema.columns) || {};
        const hiddenFields = new Set((this.#resource && this.#resource.hiddenFields) || []);
        const isEdit = row !== null;
        const inputs = {};

        const formWrap = new NTag('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });

        for (const [colName, colDef] of Object.entries(columns)) {
            if (hiddenFields.has(colName)) {
                continue;
            }
            if (!isEdit && colDef.autoIncrement) {
                continue;
            }

            const currentVal = isEdit ? row[colName] : (colDef.default ?? '');
            const input = this.createInputForColumn(colName, colDef, currentVal, isEdit && colDef.primaryKey);
            inputs[colName] = input;
            formWrap.append(input);
        }

        const dlg = new NDialog({
            title: isEdit
                ? NLang.get('table.edit_title', { pk: row[this.#primaryKey] })
                : NLang.get('table.create_title', { table: this.#table }),
            content: formWrap,
            buttons: [
                ...(isEdit && !(this.#resource && this.#resource.readOnly)
                    ? [{
                        text: NLang.get('common.delete'),
                        onClick: async () => {
                            const delRes = await NWorker.request('request', {
                                table: this.#table,
                                type: 'DELETE',
                                id: row[this.#primaryKey]
                            });
                            const delOk = NJson.getBoolean(delRes, ['result', 'ok']);
                            NToast.show(
                                delOk ? NLang.get('table.deleted') : NJson.getString(delRes, ['result', 'error'], NLang.get('common.error')),
                                { type: delOk ? 'success' : 'error' }
                            );
                            dlg.close();
                            await this.loadRows();
                        }
                    }]
                    : []),
                {
                    text: NLang.get('common.save'),
                    variant: 'primary',
                    onClick: async () => {
                        const payload = {};
                        for (const [colName, ctrl] of Object.entries(inputs)) {
                            if (NJson.getBoolean(columns, [colName, 'primaryKey']) && isEdit) {
                                continue;
                            }
                            payload[colName] = ctrl.value;
                        }
                        const saveRes = await NWorker.request('request', isEdit
                            ? { table: this.#table, type: 'UPDATE', id: row[this.#primaryKey], data: payload }
                            : { table: this.#table, type: 'INSERT', data: payload });

                        const saveOk = NJson.getBoolean(saveRes, ['result', 'ok']);
                        NToast.show(
                            saveOk ? NLang.get('table.saved') : NJson.getString(saveRes, ['result', 'error'], NLang.get('common.error')),
                            { type: saveOk ? 'success' : 'error' }
                        );
                        if (saveOk) {
                            dlg.close();
                            await this.loadRows();
                        }
                    }
                }
            ]
        });

        dlg.open();
    }

    /**
     * Instancie le composant `NInput*` adapté au type d'une colonne du schéma `NAdminServer`.
     *
     * @param {string} colName - Nom de la colonne.
     * @param {Object} colDef - Définition de colonne (`type`, `input`, `options`, `label`).
     * @param {any} value - Valeur initiale.
     * @param {boolean} [readOnly=false] - Champ en lecture seule.
     * @returns {Object} Composant `NInput*` ou `NCheckBox`.
     *
     * @example
     * const ctrl = tableFrame.createInputForColumn('age', { type: 'INTEGER' }, 25);
     *
     * @example
     * const ctrl = tableFrame.createInputForColumn('role', { input: 'select', options: ['admin', 'user'] }, 'user');
     */
    createInputForColumn(colName, colDef, value, readOnly = false) {
        const label = colDef.label || colName;
        const inputHint = colDef.input || '';

        if (inputHint === 'select' && Array.isArray(colDef.options)) {
            return new NInputSelect({
                label,
                value,
                disabled: readOnly,
                options: colDef.options.map((opt) => (typeof opt === 'object' ? opt : { label: String(opt), value: opt }))
            });
        }
        if (colDef.type === 'BOOLEAN') {
            return new NCheckBox({ label, checked: Boolean(value), disabled: readOnly });
        }
        if (colDef.type === 'INTEGER' || colDef.type === 'FLOAT') {
            return new NInputNumber({ label, value: value ?? '', disabled: readOnly });
        }
        if (colDef.type === 'DATE') {
            return new NInputDateTime({ label, value: value ?? '', disabled: readOnly });
        }
        return new NInputText({ label, value: value ?? '', disabled: readOnly });
    }
}

export default NAdminTableFrame;
