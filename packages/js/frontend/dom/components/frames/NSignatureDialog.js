/**
 * @file NSignatureDialog.js
 * @module @nlib/js-frontend/dom/components/frames/NSignatureDialog
 * @description Dialogue plein écran de capture de signature encapsulant `NSignaturePad` dans `NDialog`.
 * @see NDialog
 * @see NSignaturePad
 */

import { NSignaturePad } from '../panels/NSignaturePad.js';
import { NDialog } from './NDialog.js';

/**
 * @class NSignatureDialog
 * @extends NDialog
 * @classdesc Fenêtre de dialogue flottante intégrant un `NSignaturePad`, un en-tête avec bouton retour et la restitution de la signature confirmée.
 *
 * @see NDialog
 * @see NSignaturePad
 *
 * @example <caption>Exemple 1 : Création directe avec callback</caption>
 * const dialog = new NSignatureDialog({
 *     responseFunction: (dataUrl) => console.log('Signature :', dataUrl)
 * });
 *
 * @example <caption>Exemple 2 : Ouverture via NWindow.navigate()</caption>
 * appWindow.navigate({
 *     url: NSignatureDialog.DEFAULT_ROUTE,
 *     responseFunction: (dataUrl) => console.log(dataUrl)
 * });
 */
export class NSignatureDialog extends NDialog {

    /**
     * Indique que les instances `NSignatureDialog` s'affichent en mode flottant (`overlay`).
     * @type {boolean}
     */
    static overlay = true;

    /**
     * Route par défaut utilisée lors de la navigation via `NWindow`.
     * @type {string}
     */
    static DEFAULT_ROUTE = '/nsignaturedialog';

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #signaturePad = null;
    #responseFunction = null;
    #onPadConfirmHandler = null;
    #onHeaderBackHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NSignatureDialog`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {Function|null} [options.responseFunction=null] - Callback appelé avec la Data URL confirmée.
     * @param {Object} [options.padOptions] - Options transmises à `NSignaturePad`.
     * @param {string|null} [options.value] - Signature initiale transmise à `NSignaturePad`.
     * @param {'draw'|'type'|'upload'} [options.mode] - Mode initial du `NSignaturePad`.
     * @param {string} [options.color] - Couleur initiale du `NSignaturePad`.
     * @param {string} [options.font] - Police calligraphique initiale du `NSignaturePad`.
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const dialog = new NSignatureDialog();
     *
     * @example <caption>Exemple 2 : Instanciation en mode saisie</caption>
     * const dialog = new NSignatureDialog({
     *     mode: NSignaturePad.MODES.TYPE,
     *     color: '#1d4ed8'
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            responseFunction = null,
            padOptions = {},
            value,
            mode,
            color,
            font,
            ...dialogOpts
        } = opts;

        super({
            url: NSignatureDialog.DEFAULT_ROUTE,
            sizeMax: true,
            headerTitle: 'Signature',
            headerBackButton: true,
            ...dialogOpts
        });

        this.addClass('n-signaturedialog');
        this.setTitle(dialogOpts.title || dialogOpts.headerTitle || 'Signature');
        this.setResponseFunction(responseFunction);

        this.#signaturePad = new NSignaturePad({
            ...padOptions,
            ...(value !== undefined ? { value } : {}),
            ...(mode !== undefined ? { mode } : {}),
            ...(color !== undefined ? { color } : {}),
            ...(font !== undefined ? { font } : {})
        });
        this.getBodyTag()?.append(this.#signaturePad);

        this.#onPadConfirmHandler = (ev) => {
            const detail = ev?.detail ?? ev;
            const signatureData = detail?.value ?? null;
            if (typeof this.#responseFunction === 'function') {
                this.#responseFunction(signatureData);
            }
            this.emit('confirm', {
                dialog: this,
                value: signatureData,
                mode: detail?.mode ?? this.#signaturePad?.getMode() ?? null
            });
            this.#dismiss();
        };
        this.#signaturePad.on('confirm', this.#onPadConfirmHandler);

        this.#onHeaderBackHandler = () => {
            this.#dismiss();
        };
        this.on('headerback', this.#onHeaderBackHandler);
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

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
    // Méthodes publiques
    // =========================================================================

    /**
     * Retourne le composant `NSignaturePad` intégré dans le corps du dialogue.
     *
     * @returns {NSignaturePad|null}
     *
     * @example <caption>Exemple 1 : Accéder au pad de signature</caption>
     * const pad = dialog.getSignaturePadTag();
     *
     * @example <caption>Exemple 2 : Réinitialiser la signature</caption>
     * dialog.getSignaturePadTag()?.reset();
     */
    getSignaturePadTag() {
        return this.#signaturePad;
    }

    /**
     * Définit la fonction de rappel invoquée lors de la validation de la signature.
     *
     * @param {Function|null} fn - Fonction recevant la Data URL de signature.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le callback</caption>
     * dialog.setResponseFunction((url) => console.log(url));
     *
     * @example <caption>Exemple 2 : Supprimer le callback</caption>
     * dialog.setResponseFunction(null);
     */
    setResponseFunction(fn) {
        this.#responseFunction = typeof fn === 'function' ? fn : null;
        return this;
    }

    /**
     * Retourne la fonction de rappel configurée.
     *
     * @returns {Function|null}
     *
     * @example <caption>Exemple 1 : Lire le callback</caption>
     * const cb = dialog.getResponseFunction();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'un callback</caption>
     * console.log(typeof dialog.getResponseFunction() === 'function');
     */
    getResponseFunction() {
        return this.#responseFunction;
    }

    /**
     * Hook d'activation appelé lors d'une navigation `NWindow` ; enregistre `params.responseFunction` et `params.postData`.
     *
     * @param {Object} [params={}] - Paramètres de transition.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activation avec callback</caption>
     * dialog.onActivate({ responseFunction: (url) => console.log(url) });
     *
     * @example <caption>Exemple 2 : Activation avec valeur initiale</caption>
     * dialog.onActivate({ postData: { value: 'data:image/png;base64,abc' } });
     */
    onActivate(params = {}) {
        super.onActivate(params);
        if (params && typeof params === 'object' && !params.isBack) {
            if (typeof params.responseFunction === 'function') {
                this.setResponseFunction(params.responseFunction);
            }
            const postData = params.postData;
            if (postData && typeof postData === 'object' && this.#signaturePad) {
                if (postData.value !== undefined) {
                    this.#signaturePad.setValue(postData.value);
                }
                if (postData.color !== undefined) {
                    this.#signaturePad.setColor(postData.color);
                }
                if (postData.font !== undefined) {
                    this.#signaturePad.setFont(postData.font);
                }
                if (postData.mode !== undefined) {
                    this.#signaturePad.setMode(postData.mode);
                }
            }
        }
        return this;
    }

    /**
     * Réapplique les traductions sur le dialogue et le `NSignaturePad` interne.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réappliquer la langue</caption>
     * dialog.applyLanguage();
     *
     * @example <caption>Exemple 2 : Après changement de langue</caption>
     * NLang.setLanguage('en');
     * dialog.applyLanguage();
     */
    applyLanguage() {
        super.applyLanguage();
        this.#signaturePad?.applyLanguage();
        return this;
    }

    /**
     * Nettoie les écouteurs et références internes puis détruit le dialogue.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le dialogue</caption>
     * dialog.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * dialog.destroy();
     * console.log(dialog.isDestroyed); // true
     */
    destroy() {
        if (this.#signaturePad && this.#onPadConfirmHandler) {
            this.#signaturePad.off('confirm', this.#onPadConfirmHandler);
        }
        if (this.#onHeaderBackHandler) {
            this.off('headerback', this.#onHeaderBackHandler);
        }
        this.#onPadConfirmHandler = null;
        this.#onHeaderBackHandler = null;
        this.#responseFunction = null;
        this.#signaturePad = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes statiques — Navigation & Fabrique
    // =========================================================================

    /**
     * Autorise systématiquement l'activation de la frame de signature.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {{ status: 'allow' }}
     *
     * @example <caption>Exemple 1 : Vérifier l'autorisation</caption>
     * console.log(NSignatureDialog.canActivate()); // { status: 'allow' }
     *
     * @example <caption>Exemple 2 : Avec paramètres</caption>
     * console.log(NSignatureDialog.canActivate({ isNew: true }));
     */
    static canActivate(params = {}) {
        return { status: 'allow' };
    }

    /**
     * Fabrique statique créant une instance `NSignatureDialog`.
     *
     * @param {Object} [params={}] - Paramètres transmis au constructeur.
     * @returns {NSignatureDialog}
     *
     * @example <caption>Exemple 1 : Création via fabrique</caption>
     * const dialog = NSignatureDialog.create();
     *
     * @example <caption>Exemple 2 : Création avec callback</caption>
     * const dialog = NSignatureDialog.create({ responseFunction: (url) => console.log(url) });
     */
    static create(params = {}) {
        const opts = params && typeof params === 'object' ? { ...params } : {};
        opts.isNew = true;
        return new this(opts);
    }
}

export default NSignatureDialog;
