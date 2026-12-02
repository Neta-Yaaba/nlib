/**
 * @file NAlert.js
 * @module @nlib/js-frontend/dom/components/frames/NAlert
 * @description Dialogue d'alerte et de confirmation de NLib étendant `NDialog` avec variantes (`info`, `warning`, `error`, `success`).
 * @see NDialog
 * @see NButton
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NDialog } from './NDialog.js';

/**
 * @class NAlert
 * @extends NDialog
 * @classdesc Fenêtre d'alerte modale ou flottante proposant un message, un titre automatique selon le type et des boutons d'action Oui/Non configurables.
 *
 * @see NDialog
 * @see NButton
 *
 * @example <caption>Exemple 1 : Alerte directe avec boutons de confirmation</caption>
 * const alert = new NAlert({
 *     alertType: NAlert.TYPES.WARNING,
 *     message: 'Supprimer cet élément ?',
 *     yes: 'Supprimer',
 *     yesHandler: () => console.log('Confirmé'),
 *     no: 'Annuler'
 * });
 *
 * @example <caption>Exemple 2 : Ouverture via l'API statique sur une NWindow</caption>
 * NAlert.error(appWindow, {
 *     message: 'La session a expiré.',
 *     yes: 'OK',
 *     yesHandler: () => appWindow.back()
 * });
 */
export class NAlert extends NDialog {

    /**
     * Indique que les instances `NAlert` s'affichent en mode flottant (`overlay`).
     * @type {boolean}
     */
    static overlay = true;

    /**
     * Types d'alerte pris en charge.
     * @type {{ INFO: 'info', WARNING: 'warning', ERROR: 'error', SUCCESS: 'success' }}
     */
    static TYPES = Object.freeze({
        INFO: 'info',
        WARNING: 'warning',
        ERROR: 'error',
        SUCCESS: 'success'
    });

    /**
     * Route par défaut utilisée lors de l'ouverture via `NWindow.navigate()`.
     * @type {string}
     */
    static DEFAULT_ROUTE = '/nalert';

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #alertType = NAlert.TYPES.INFO;
    #messageTag = null;
    #yesButtonTag = null;
    #noButtonTag = null;

    #yesClickHandler = null;
    #noClickHandler = null;
    #backClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NAlert`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {'info'|'warning'|'error'|'success'} [options.alertType='info'] - Variante visuelle de l'alerte.
     * @param {string} [options.title] - Titre affiché dans l'en-tête et le document.
     * @param {string} [options.message=''] - Message principal de l'alerte.
     * @param {string} [options.yes] - Libellé du bouton de confirmation.
     * @param {Function} [options.yesHandler] - Callback exécuté au clic sur le bouton de confirmation.
     * @param {string} [options.no] - Libellé du bouton d'annulation.
     * @param {Function} [options.noHandler] - Callback exécuté au clic sur le bouton d'annulation.
     * @param {boolean} [options.isBack] - Affiche ou masque le bouton retour d'en-tête.
     * @param {Function} [options.backHandler] - Callback exécuté sur le bouton retour d'en-tête.
     * @param {boolean} [options.isModal] - Active le mode modal.
     * @param {Object} [options.alertOptions] - Objet d'options imbriqué transmis lors d'une navigation.
     *
     * @example <caption>Exemple 1 : Instanciation d'une alerte d'information</caption>
     * const alert = new NAlert({
     *     alertType: 'info',
     *     message: 'Mise à jour disponible.'
     * });
     *
     * @example <caption>Exemple 2 : Instanciation d'une alerte de confirmation</caption>
     * const alert = new NAlert({
     *     alertType: 'success',
     *     title: 'Succès',
     *     message: 'Opération terminée.',
     *     yes: 'Fermer',
     *     yesHandler: () => alert.destroy()
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            alertOptions,
            alertType,
            title,
            message,
            yes,
            yesHandler,
            no,
            noHandler,
            isBack,
            backHandler,
            isModal,
            ...dialogOpts
        } = opts;

        super({
            url: NAlert.DEFAULT_ROUTE,
            headerBackButton: true,
            headerTitle: true,
            ...dialogOpts
        });

        this.addClass('n-alert');
        this.#buildDom();

        const initialAlertOpts = alertOptions && typeof alertOptions === 'object'
            ? alertOptions
            : {
                alertType,
                title,
                message,
                yes,
                yesHandler,
                no,
                noHandler,
                isBack,
                backHandler,
                isModal: isModal ?? opts.modal
            };

        const hasInitialConfig = Object.values(initialAlertOpts).some((v) => v !== undefined);
        if (hasInitialConfig) {
            this.configureAlert(initialAlertOpts);
        } else {
            this.setAlertType(NAlert.TYPES.INFO);
            this.#yesButtonTag?.hide();
            this.#noButtonTag?.hide();
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit le conteneur de message et les boutons Oui / Non dans le corps du dialogue.
     * @private
     */
    #buildDom() {
        const body = this.getBodyTag();
        if (!body) return;

        this.#messageTag = new NTag({
            tagName: 'div',
            classes: ['n-alert__message']
        });
        body.append(this.#messageTag);

        const buttons = new NTag({
            tagName: 'div',
            classes: ['n-alert__actions']
        });
        body.append(buttons);

        this.#yesButtonTag = new NButton({
            classes: ['n-alert__btn', 'n-alert__btn--yes']
        });
        this.#noButtonTag = new NButton({
            classes: ['n-alert__btn', 'n-alert__btn--no']
        });

        buttons.append(this.#yesButtonTag, this.#noButtonTag);
    }

    /**
     * Ferme l'alerte via `NWindow.back()` ou la détache/masque en mode autonome.
     * @private
     */
    #defaultDismiss() {
        const win = this.getWindow();
        if (win && typeof win.back === 'function') {
            win.back();
        } else {
            this.hide();
        }
    }

    /**
     * Détache les gestionnaires dynamiques précédents des boutons.
     * @private
     */
    #clearActionHandlers() {
        if (this.#yesButtonTag && this.#yesClickHandler) {
            this.#yesButtonTag.off('click', this.#yesClickHandler);
        }
        if (this.#noButtonTag && this.#noClickHandler) {
            this.#noButtonTag.off('click', this.#noClickHandler);
        }
        const backBtn = this.getHeaderBackButtonTag();
        if (backBtn && this.#backClickHandler) {
            backBtn.off('click', this.#backClickHandler);
        }
        this.#yesClickHandler = null;
        this.#noClickHandler = null;
        this.#backClickHandler = null;
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne la balise affichant le message de l'alerte (`div.n-alert__message`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire le message</caption>
     * console.log(alert.getMessageTag()?.text);
     *
     * @example <caption>Exemple 2 : Modifier le message</caption>
     * alert.getMessageTag()?.setText('Nouveau message');
     */
    getMessageTag() {
        return this.#messageTag;
    }

    /**
     * Retourne le bouton de confirmation (`NButton.n-alert__btn--yes`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Oui</caption>
     * const yesBtn = alert.getYesButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son texte</caption>
     * alert.getYesButtonTag()?.setText('Valider');
     */
    getYesButtonTag() {
        return this.#yesButtonTag;
    }

    /**
     * Retourne le bouton d'annulation (`NButton.n-alert__btn--no`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Non</caption>
     * const noBtn = alert.getNoButtonTag();
     *
     * @example 2 : Personnaliser son texte</caption>
     * alert.getNoButtonTag()?.setText('Annuler');
     */
    getNoButtonTag() {
        return this.#noButtonTag;
    }

    // =========================================================================
    // Méthodes publiques — Configuration & Cycle de vie
    // =========================================================================

    /**
     * Définit la variante visuelle de l'alerte (`info`, `warning`, `error`, `success`).
     *
     * @param {'info'|'warning'|'error'|'success'} [type='info'] - Type d'alerte.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en alerte d'erreur</caption>
     * alert.setAlertType(NAlert.TYPES.ERROR);
     *
     * @example <caption>Exemple 2 : Passer en alerte de succès</caption>
     * alert.setAlertType('success');
     */
    setAlertType(type = NAlert.TYPES.INFO) {
        const normalized = NStr.isString(type) ? NStr.trim(type).toLowerCase() : NAlert.TYPES.INFO;
        const valid = Object.values(NAlert.TYPES).includes(normalized) ? normalized : NAlert.TYPES.INFO;
        this.#alertType = valid;

        this.removeClass('n-alert--info', 'n-alert--warning', 'n-alert--error', 'n-alert--success')
            .addClass(`n-alert--${valid}`)
            .setAttr('data-alert-type', valid);

        return this;
    }

    /**
     * Retourne le type d'alerte actif (`'info'`, `'warning'`, `'error'` ou `'success'`).
     *
     * @returns {'info'|'warning'|'error'|'success'}
     *
     * @example <caption>Exemple 1 : Lire le type actif</caption>
     * console.log(alert.getAlertType());
     *
     * @example <caption>Exemple 2 : Vérifier après setAlertType</caption>
     * alert.setAlertType('warning');
     * console.log(alert.getAlertType()); // 'warning'
     */
    getAlertType() {
        return this.#alertType;
    }

    /**
     * Configure le titre, le message, les boutons et les gestionnaires à partir d'un objet d'options.
     *
     * @param {Object} [alertOptions={}] - Options d'alerte à appliquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer une confirmation</caption>
     * alert.configureAlert({
     *     alertType: 'warning',
     *     message: 'Confirmer la suppression ?',
     *     yes: 'Oui',
     *     yesHandler: () => console.log('OK'),
     *     no: 'Non'
     * });
     *
     * @example <caption>Exemple 2 : Configurer une simple information</caption>
     * alert.configureAlert({ alertType: 'info', message: 'Sauvegarde terminée.' });
     */
    configureAlert(alertOptions = {}) {
        const opts = alertOptions && typeof alertOptions === 'object' ? { ...alertOptions } : {};
        this.#clearActionHandlers();

        if (opts.isModal !== undefined) {
            this.setModal(Boolean(opts.isModal));
        }

        if (opts.no && !opts.noHandler) {
            opts.noHandler = () => this.#defaultDismiss();
        }
        if (!opts.isBack && opts.no) {
            opts.isBack = true;
            opts.backHandler = opts.noHandler;
        }
        if (opts.isBack && !opts.backHandler) {
            opts.backHandler = () => this.#defaultDismiss();
        }

        this.enableHeaderBackButton(Boolean(opts.isBack));
        if (opts.backHandler && this.getHeaderBackButtonTag()) {
            this.#backClickHandler = (e) => opts.backHandler(e);
            this.getHeaderBackButtonTag().on('click', this.#backClickHandler);
        }

        if (opts.noHandler && !opts.no) {
            opts.no = 'Non';
        }
        if (opts.no && opts.noHandler && this.#noButtonTag) {
            this.#noButtonTag.setText(opts.no);
            this.#noClickHandler = (e) => opts.noHandler(e);
            this.#noButtonTag.on('click', this.#noClickHandler);
            this.#noButtonTag.show();
        } else {
            this.#noButtonTag?.hide();
        }

        if (opts.yesHandler && !opts.yes) {
            opts.yes = 'Oui';
        }
        if (opts.yes && opts.yesHandler && this.#yesButtonTag) {
            this.#yesButtonTag.setText(opts.yes);
            this.#yesClickHandler = (e) => opts.yesHandler(e);
            this.#yesButtonTag.on('click', this.#yesClickHandler);
            this.#yesButtonTag.show();
        } else {
            this.#yesButtonTag?.hide();
        }

        const alertType = opts.alertType || NAlert.TYPES.INFO;
        this.setAlertType(alertType);

        let title = opts.title;
        if (!NStr.isString(title) || NStr.isEmpty(NStr.trim(title))) {
            if (NStr.equals(alertType, NAlert.TYPES.WARNING, { caseInsensitive: true })) {
                title = 'Avertissement';
            } else if (NStr.equals(alertType, NAlert.TYPES.ERROR, { caseInsensitive: true })) {
                title = 'Alerte de sécurité';
            } else if (NStr.equals(alertType, NAlert.TYPES.SUCCESS, { caseInsensitive: true })) {
                title = 'Confirmation';
            } else {
                title = 'Information';
            }
        }

        this.enableHeaderTitle(true);
        this.setHeaderTitle(title);
        this.setTitle(title);
        this.#messageTag?.setText(opts.message ? String(opts.message) : '');

        return this;
    }

    /**
     * Hook d'activation appelé par `NWindow` lors du passage au premier plan ; applique `params.alertOptions` s'il est fourni.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activation avec alertOptions</caption>
     * alert.onActivate({ alertOptions: { alertType: 'info', message: 'Prêt' } });
     *
     * @example <caption>Exemple 2 : Activation standard sans options</caption>
     * alert.onActivate();
     */
    onActivate(params = {}) {
        super.onActivate(params);
        if (params && typeof params === 'object' && params.alertOptions) {
            this.configureAlert(params.alertOptions);
        }
        return this;
    }

    /**
     * Nettoie les écouteurs des boutons et références internes puis détruit l'alerte.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'alerte</caption>
     * alert.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * alert.destroy();
     * console.log(alert.isDestroyed); // true
     */
    destroy() {
        this.#clearActionHandlers();
        this.#messageTag = null;
        this.#yesButtonTag = null;
        this.#noButtonTag = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes statiques — Navigation & Raccourcis
    // =========================================================================

    /**
     * Autorise systématiquement l'activation de la frame d'alerte lors d'une navigation.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {{ status: 'allow' }}
     *
     * @example <caption>Exemple 1 : Vérifier l'autorisation</caption>
     * console.log(NAlert.canActivate()); // { status: 'allow' }
     *
     * @example <caption>Exemple 2 : Avec paramètres</caption>
     * console.log(NAlert.canActivate({ alertOptions: { message: 'Test' } }));
     */
    static canActivate(params = {}) {
        return { status: 'allow' };
    }

    /**
     * Fabrique statique créant une instance `NAlert`.
     *
     * @param {Object} [params={}] - Paramètres transmis au constructeur.
     * @returns {NAlert}
     *
     * @example <caption>Exemple 1 : Création via fabrique</caption>
     * const alert = NAlert.create({ alertType: 'info', message: 'Bonjour' });
     *
     * @example <caption>Exemple 2 : Création avec alertOptions</caption>
     * const alert = NAlert.create({ alertOptions: { alertType: 'error', message: 'Échec' } });
     */
    static create(params = {}) {
        const opts = params && typeof params === 'object' ? { ...params } : {};
        opts.isNew = true;
        return new this(opts);
    }

    /**
     * Ouvre une alerte via `ctx.navigate()` (si `ctx` est une `NWindow`) ou crée une instance autonome.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [options={}] - Options de l'alerte.
     * @returns {NAlert|any}
     *
     * @example <caption>Exemple 1 : Ouvrir dans une NWindow</caption>
     * NAlert.alert(appWindow, { alertType: 'info', message: 'Sauvegardé' });
     *
     * @example <caption>Exemple 2 : Ouvrir en mode autonome</caption>
     * const alert = NAlert.alert(null, { message: 'Message autonome' });
     */
    static alert(ctx, options = {}) {
        const opts = options && typeof options === 'object'
            ? { alertType: NAlert.TYPES.INFO, ...options }
            : { alertType: NAlert.TYPES.INFO };

        if (ctx && typeof ctx.navigate === 'function') {
            return ctx.navigate({
                url: opts.url || NAlert.DEFAULT_ROUTE,
                alertOptions: opts
            });
        }

        const instance = new NAlert({ alertOptions: opts });
        if (typeof document !== 'undefined' && document.body && instance.element) {
            document.body.appendChild(instance.element);
        }
        return instance;
    }

    /**
     * Raccourci ouvrant une alerte de type `info`.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [options={}] - Options de l'alerte.
     * @returns {NAlert|any}
     *
     * @example <caption>Exemple 1 : Alerte info</caption>
     * NAlert.info(appWindow, { message: 'Importation terminée.' });
     *
     * @example <caption>Exemple 2 : Alerte info autonome</caption>
     * const alert = NAlert.info(null, { message: 'Information' });
     */
    static info(ctx, options = {}) {
        return NAlert.alert(ctx, { ...(options || {}), alertType: NAlert.TYPES.INFO });
    }

    /**
     * Raccourci ouvrant une alerte de type `warning`.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [options={}] - Options de l'alerte.
     * @returns {NAlert|any}
     *
     * @example <caption>Exemple 1 : Alerte warning</caption>
     * NAlert.warning(appWindow, { message: 'Action irréversible.', yes: 'Continuer', yesHandler: () => {} });
     *
     * @example <caption>Exemple 2 : Alerte warning autonome</caption>
     * const alert = NAlert.warning(null, { message: 'Attention' });
     */
    static warning(ctx, options = {}) {
        return NAlert.alert(ctx, { ...(options || {}), alertType: NAlert.TYPES.WARNING });
    }

    /**
     * Raccourci ouvrant une alerte de type `error`.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [options={}] - Options de l'alerte.
     * @returns {NAlert|any}
     *
     * @example <caption>Exemple 1 : Alerte error</caption>
     * NAlert.error(appWindow, { message: 'Connexion perdue.' });
     *
     * @example <caption>Exemple 2 : Alerte error autonome</caption>
     * const alert = NAlert.error(null, { message: 'Erreur fatale' });
     */
    static error(ctx, options = {}) {
        return NAlert.alert(ctx, { ...(options || {}), alertType: NAlert.TYPES.ERROR });
    }

    /**
     * Raccourci ouvrant une alerte de type `success`.
     *
     * @param {Object|null} ctx - Contexte `NWindow` ou `null`.
     * @param {Object} [options={}] - Options de l'alerte.
     * @returns {NAlert|any}
     *
     * @example <caption>Exemple 1 : Alerte success</caption>
     * NAlert.success(appWindow, { message: 'Compte créé avec succès.' });
     *
     * @example <caption>Exemple 2 : Alerte success autonome</caption>
     * const alert = NAlert.success(null, { message: 'Succès' });
     */
    static success(ctx, options = {}) {
        return NAlert.alert(ctx, { ...(options || {}), alertType: NAlert.TYPES.SUCCESS });
    }

    /**
     * Ferme l'alerte courante sur `ctx` (`NWindow`) si la frame active est une `NAlert`.
     *
     * @param {Object|null} ctx - Contexte `NWindow`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Fermer l'alerte active</caption>
     * NAlert.hide(appWindow);
     *
     * @example <caption>Exemple 2 : Fermer après un délai</caption>
     * setTimeout(() => NAlert.hide(appWindow), 2000);
     */
    static hide(ctx) {
        if (!ctx || typeof ctx.getCurrentFrame !== 'function') return;
        const current = ctx.getCurrentFrame();
        if (current instanceof NAlert && typeof ctx.back === 'function') {
            ctx.back();
        }
    }
}

export default NAlert;
