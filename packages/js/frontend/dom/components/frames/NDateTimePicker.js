/**
 * @file NDateTimePicker.js
 * @module @nlib/js-frontend/dom/components/frames/NDateTimePicker
 * @description Dialogue modal de sélection de date et/ou d'heure encapsulant `NDateTimePanel` dans `NDialog`.
 * @see NDialog
 * @see NDateTimePanel
 * @see NButton
 * @see NDate
 */

import { NDate, NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NDateTimePanel } from '../panels/NDateTimePanel.js';
import { NDialog } from './NDialog.js';

/**
 * @class NDateTimePicker
 * @extends NDialog
 * @classdesc Fenêtre de dialogue flottante intégrant un `NDateTimePanel` et des boutons Définir / Annuler pour sélectionner une date, une heure ou les deux.
 *
 * @see NDialog
 * @see NDateTimePanel
 * @see NButton
 *
 * @example <caption>Exemple 1 : Sélecteur date + heure avec callback</caption>
 * const picker = NDateTimePicker.create({
 *     type: 'datetime',
 *     value: '2026-06-15 14:30:00',
 *     responseFunction: (val) => console.log('Choisi :', val)
 * });
 *
 * @example <caption>Exemple 2 : Ouverture via la méthode statique chooser()</caption>
 * NDateTimePicker.chooser(appWindow, {
 *     postData: { type: 'date', value: '2026-12-31' },
 *     responseFunction: (val) => console.log(val)
 * });
 */
export class NDateTimePicker extends NDialog {

    /**
     * Indique que les instances `NDateTimePicker` s'affichent en mode flottant (`overlay`).
     * @type {boolean}
     */
    static overlay = true;

    /**
     * Route par défaut utilisée lors de la navigation via `NWindow`.
     * @type {string}
     */
    static DEFAULT_ROUTE = '/ndatetimepicker';

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #rawType = 'datetime';
    #panelTag = null;
    #defineButtonTag = null;
    #cancelButtonTag = null;
    #responseFunction = null;

    #onDefineHandler = null;
    #onCancelHandler = null;
    #initOptions = null;
    #onHeaderBackHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NDateTimePicker` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Sélecteur de date seule</caption>
     * const picker = NDateTimePicker.create();
     * picker.setPickerType('date').parseAndSetValue('2026-05-15');
     *
     * @example <caption>Exemple 2 : Sélecteur d'heure seule</caption>
     * const picker = NDateTimePicker.create();
     * picker.setPickerType('time').parseAndSetValue('09:30:00');
     */
    constructor() {
        super();
    }

    /**
     * Initialise le panneau `NDateTimePanel`, les boutons d'action et les options du sélecteur.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const picker = NDateTimePicker.create();
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomDateTimePicker extends NDateTimePicker {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        super.init({
            url: NDateTimePicker.DEFAULT_ROUTE,
            ...opts
        });

        this.addClass('n-datetimepicker');

        if (!this.#panelTag) {
            const title = this.getTitle() || 'Choisir une date et heure';
            this.enableHeader(true);
            this.enableHeaderBackButton(true);
            this.enableHeaderTitle(true);
            this.setTitle(title);
            this.setHeaderTitle(title);
            this.#buildDom();
            this.setPickerType('datetime');
        }

        const postData = opts.postData && typeof opts.postData === 'object' ? opts.postData : opts;
        if (postData.type || postData.value !== undefined || opts.responseFunction) {
            this.onActivate({
                postData,
                responseFunction: opts.responseFunction ?? null
            });
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit le panneau `NDateTimePanel` et les boutons d'action dans le corps du dialogue.
     * @param {{ define?: string, cancel?: string }} labels
     * @private
     */
    #buildDom(labels = {}) {
        const body = this.getBodyTag();
        if (!body) return;

        const container = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepicker__container']
        });
        body.append(container);

        this.#panelTag = NDateTimePanel.create({
            classes: ['n-datetimepicker__panel']
        });
        container.append(this.#panelTag);

        const actions = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepicker__actions']
        });
        container.append(actions);

        this.#defineButtonTag = NButton.create({
            classes: ['n-datetimepicker__btn', 'n-datetimepicker__btn--define'],
            text: NStr.isString(labels.define) ? labels.define : 'Définir'
        });
        this.#cancelButtonTag = NButton.create({
            classes: ['n-datetimepicker__btn', 'n-datetimepicker__btn--cancel'],
            text: NStr.isString(labels.cancel) ? labels.cancel : 'Annuler'
        });

        actions.append(this.#defineButtonTag, this.#cancelButtonTag);

        this.#onDefineHandler = (e) => this.onDefineClick(e);
        this.#defineButtonTag.on('click', this.#onDefineHandler);

        this.#onCancelHandler = (e) => this.onCancelClick(e);
        this.#cancelButtonTag.on('click', this.#onCancelHandler);

        this.#onHeaderBackHandler = (e) => this.onCancelClick(e);
        this.on('headerback', this.#onHeaderBackHandler);
    }

    /**
     * Ferme le dialogue via `NWindow.back()` ou le masque en mode autonome.
     * @private
     */
    #dismiss() {
        const win = this.getWindow();
        if (win && typeof win.back === 'function') {
            win.back();
        } else {
            this.hide();
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs & Configuration
    // =========================================================================

    /**
     * Retourne le composant `NDateTimePanel` interne.
     *
     * @returns {NDateTimePanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau interne</caption>
     * const panel = picker.getPanelTag();
     *
     * @example <caption>Exemple 2 : Lire la date brute</caption>
     * console.log(picker.getPanelTag()?.getDateValue());
     */
    getPanelTag() {
        return this.#panelTag;
    }

    /**
     * Retourne le bouton de validation (`Définir`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Définir</caption>
     * const btn = picker.getDefineButtonTag();
     *
     * @example <caption>Exemple 2 : Modifier le texte du bouton</caption>
     * picker.getDefineButtonTag()?.setText('Appliquer');
     */
    getDefineButtonTag() {
        return this.#defineButtonTag;
    }

    /**
     * Retourne le bouton d'annulation (`Annuler`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Annuler</caption>
     * const btn = picker.getCancelButtonTag();
     *
     * @example <caption>Exemple 2 : Modifier le texte du bouton</caption>
     * picker.getCancelButtonTag()?.setText('Fermer');
     */
    getCancelButtonTag() {
        return this.#cancelButtonTag;
    }

    /**
     * Définit le type d'affichage (`'date'`, `'time'`, `'datetime'` ou `'datetime-local'`).
     *
     * @param {'date'|'time'|'datetime'|'datetime-local'} [type='datetime'] - Type cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher uniquement la date</caption>
     * picker.setPickerType('date');
     *
     * @example <caption>Exemple 2 : Mode datetime-local</caption>
     * picker.setPickerType('datetime-local');
     */
    setPickerType(type = 'datetime') {
        const normalized = NStr.isString(type) && !NStr.isEmpty(NStr.trim(type))
            ? NStr.trim(type).toLowerCase()
            : 'datetime';
        this.#rawType = normalized;

        if (NStr.contains(normalized, 'datetime')) {
            this.#panelTag?.setType(NDateTimePanel.TYPES.DATETIME);
        } else if (NStr.contains(normalized, 'date')) {
            this.#panelTag?.setType(NDateTimePanel.TYPES.DATE);
        } else if (NStr.contains(normalized, 'time')) {
            this.#panelTag?.setType(NDateTimePanel.TYPES.TIME);
        } else {
            this.#panelTag?.setType(NDateTimePanel.TYPES.DATETIME);
        }
        return this;
    }

    /**
     * Définit la fonction de rappel appelée lors du clic sur `Définir`.
     *
     * @param {Function|null} fn - Callback recevant la valeur formatée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le callback</caption>
     * picker.setResponseFunction((val) => console.log(val));
     *
     * @example <caption>Exemple 2 : Retirer le callback</caption>
     * picker.setResponseFunction(null);
     */
    setResponseFunction(fn) {
        this.#responseFunction = typeof fn === 'function' ? fn : null;
        return this;
    }

    /**
     * Analyse une valeur (`Date`, `'YYYY-MM-DD'`, `'HH:mm:ss'`, `'YYYY-MM-DDTHH:mm:ss'`, `'YYYY-MM-DD HH:mm:ss'` ou `null`) et met à jour le panneau interne.
     *
     * @param {Date|string|null} [value=null] - Valeur à appliquer (date/heure courante si vide).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer une valeur ISO datetime-local</caption>
     * picker.setPickerType('datetime-local').parseAndSetValue('2026-08-15T18:45:00');
     *
     * @example <caption>Exemple 2 : Initialiser à la date/heure courante</caption>
     * picker.parseAndSetValue(null);
     */
    parseAndSetValue(value = null) {
        if (!this.#panelTag) return this;

        if (value !== null && value !== undefined && !(NStr.isString(value) && NStr.isEmpty(NStr.trim(value)))) {
            this.#panelTag.setValue(value);
            return this;
        }

        const now = new Date();
        const panelType = this.#panelTag.getType();
        if (panelType === NDateTimePanel.TYPES.DATE) {
            this.#panelTag.setValue(NDate.format(now, 'YYYY-MM-DD'));
        } else if (panelType === NDateTimePanel.TYPES.TIME) {
            this.#panelTag.setValue(NDate.format(now, 'HH:mm:ss'));
        } else {
            this.#panelTag.setValue(NDate.format(now, 'YYYY-MM-DD HH:mm:ss'));
        }
        return this;
    }

    /**
     * Retourne la valeur formatée courante (`YYYY-MM-DD`, `HH:mm:ss`, `YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DDTHH:mm:ss` pour `datetime-local`).
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire la valeur formatée</caption>
     * console.log(picker.getValue());
     *
     * @example <caption>Exemple 2 : Lire en format datetime-local</caption>
     * picker.setPickerType('datetime-local').parseAndSetValue('2026-08-15T18:45:00');
     * console.log(picker.getValue()); // '2026-08-15T18:45:00'
     */
    getValue() {
        if (!this.#panelTag) return null;
        if (NStr.equals(this.#rawType, 'datetime-local')) {
            const d = this.#panelTag.getDateValue() || NDate.format(new Date(), 'YYYY-MM-DD');
            const t = this.#panelTag.getTimeValue() || '00:00:00';
            return `${d}T${t}`;
        }
        return this.#panelTag.getValue();
    }

    // =========================================================================
    // Méthodes publiques — Actions & Navigation
    // =========================================================================

    /**
     * Valide la sélection, ferme le dialogue, émet `define` et invoque `responseFunction`.
     *
     * @param {Event} [event] - Événement DOM d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter la validation</caption>
     * picker.on('define', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Valider par code</caption>
     * picker.onDefineClick();
     */
    onDefineClick(event) {
        const finalValue = this.getValue();
        this.#dismiss();
        this.emit('define', { picker: this, value: finalValue, event: event ?? null });
        if (typeof this.#responseFunction === 'function') {
            this.#responseFunction(finalValue);
        }
        return this;
    }

    /**
     * Annule la sélection, ferme le dialogue et émet `cancel`.
     *
     * @param {Event} [event] - Événement DOM d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter l'annulation</caption>
     * picker.on('cancel', () => console.log('Annulé'));
     *
     * @example <caption>Exemple 2 : Annuler par code</caption>
     * picker.onCancelClick();
     */
    onCancelClick(event) {
        this.#dismiss();
        this.emit('cancel', { picker: this, event: event ?? null });
        return this;
    }

    /**
     * Hook d'activation appelé lors d'une navigation `NWindow` ; applique `postData` (`type`, `value`) et `responseFunction`.
     *
     * @param {Object} [params={}] - Paramètres de transition.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activation avec type date</caption>
     * picker.onActivate({ postData: { type: 'date', value: '2026-09-01' } });
     *
     * @example <caption>Exemple 2 : Activation avec callback</caption>
     * picker.onActivate({ responseFunction: (val) => console.log(val) });
     */
    onActivate(params = {}) {
        super.onActivate(params);
        if (NJson.isPlainObject(params)) {
            const postData = NJson.isPlainObject(params.postData) ? params.postData : null;
            if (postData) {
                this.setPickerType(NJson.getString(postData, 'type', 'datetime'));
                this.parseAndSetValue(postData.value ?? null);
            }
            if (typeof params.responseFunction === 'function') {
                this.setResponseFunction(params.responseFunction);
            }
        }
        return this;
    }

    /**
     * Nettoie les écouteurs et références internes puis détruit le dialogue.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le sélecteur</caption>
     * picker.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * picker.destroy();
     */
    destroy() {
        if (this.#defineButtonTag && this.#onDefineHandler) {
            this.#defineButtonTag.off('click', this.#onDefineHandler);
        }
        if (this.#cancelButtonTag && this.#onCancelHandler) {
            this.#cancelButtonTag.off('click', this.#onCancelHandler);
        }
        if (this.#onHeaderBackHandler) {
            this.off('headerback', this.#onHeaderBackHandler);
        }
        this.#onDefineHandler = null;
        this.#onCancelHandler = null;
        this.#onHeaderBackHandler = null;
        this.#responseFunction = null;
        this.#panelTag = null;
        this.#defineButtonTag = null;
        this.#cancelButtonTag = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes statiques — Navigation & Fabrique
    // =========================================================================

    /**
     * Autorise systématiquement l'activation de la frame de sélection.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {{ status: 'allow' }}
     *
     * @example <caption>Exemple 1 : Vérifier l'autorisation</caption>
     * console.log(NDateTimePicker.canActivate()); // { status: 'allow' }
     *
     * @example <caption>Exemple 2 : Avec paramètres</caption>
     * console.log(NDateTimePicker.canActivate({ isNew: true }));
     */
    static canActivate(params = {}) {
        return { status: 'allow' };
    }

    /**
     * Fabrique statique créant une instance `NDateTimePicker`.
     *
     * @param {Object|string} [params={}] - Paramètres transmis à `init()`.
     * @returns {NDateTimePicker|null}
     *
     * @example <caption>Exemple 1 : Création via fabrique</caption>
     * const picker = NDateTimePicker.create({ type: 'date' });
     *
     * @example <caption>Exemple 2 : Création avec postData</caption>
     * const picker = NDateTimePicker.create({ postData: { type: 'time', value: '12:00:00' } });
     */
    static create(params = {}) {
        return super.create(params);
    }

    /**
     * Ouvre le sélecteur via `ctx.navigate()` (si `ctx` est une `NWindow`) ou crée une instance autonome.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [params={}] - Paramètres (`postData`, `responseFunction`, `url`).
     * @returns {NDateTimePicker|any}
     *
     * @example <caption>Exemple 1 : Ouvrir via NWindow</caption>
     * NDateTimePicker.chooser(appWindow, {
     *     postData: { type: 'date', value: '2026-10-10' },
     *     responseFunction: (v) => console.log(v)
     * });
     *
     * @example <caption>Exemple 2 : Ouvrir en mode autonome</caption>
     * const picker = NDateTimePicker.chooser(null, { postData: { type: 'time' } });
     */
    static chooser(ctx, params = {}) {
        const opts = params && typeof params === 'object' ? { ...params } : {};
        if (ctx && typeof ctx.navigate === 'function') {
            return ctx.navigate({
                ...opts,
                url: opts.url || NDateTimePicker.DEFAULT_ROUTE
            });
        }
        const instance = NDateTimePicker.create();
        if (opts && typeof opts === 'object') {
            instance.onActivate({
                postData: opts.postData ?? opts,
                responseFunction: opts.responseFunction ?? null
            });
        }
        if (typeof document !== 'undefined' && document.body && instance.element) {
            document.body.appendChild(instance.element);
        }
        return instance;
    }

    /**
     * Ferme le sélecteur courant sur `ctx` (`NWindow`) si la frame active est un `NDateTimePicker`.
     *
     * @param {Object|null} ctx - Contexte `NWindow`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Fermer le sélecteur actif</caption>
     * NDateTimePicker.hide(appWindow);
     *
     * @example <caption>Exemple 2 : Fermer après délai</caption>
     * setTimeout(() => NDateTimePicker.hide(appWindow), 1000);
     */
    static hide(ctx) {
        if (!ctx || typeof ctx.getCurrentFrame !== 'function') return;
        const current = ctx.getCurrentFrame();
        if (current instanceof NDateTimePicker && typeof ctx.back === 'function') {
            ctx.back();
        }
    }
}

export default NDateTimePicker;
