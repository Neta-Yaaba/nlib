/**
 * @file NImageEditorDialog.js
 * @module @nlib/js-frontend/dom/components/frames/NImageEditorDialog
 * @description Dialogue plein écran d'édition et de recadrage d'image encapsulant `NImageEditor` dans `NDialog`.
 * @see NDialog
 * @see NImageEditor
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NImageEditor } from '../panels/NImageEditor.js';
import { NDialog } from './NDialog.js';

/**
 * @class NImageEditorDialog
 * @extends NDialog
 * @classdesc Fenêtre de dialogue flottante intégrant un `NImageEditor`, un en-tête avec bouton retour et la restitution de l'image recadrée.
 *
 * @see NDialog
 * @see NImageEditor
 *
 * @example <caption>Exemple 1 : Création directe avec callback</caption>
 * const dialog = new NImageEditorDialog({
 *     src: '/images/avatar.jpg',
 *     responseFunction: (result) => console.log(result.base64)
 * });
 *
 * @example <caption>Exemple 2 : Ouverture via NWindow.navigate()</caption>
 * appWindow.navigate({
 *     url: NImageEditorDialog.DEFAULT_ROUTE,
 *     postData: { value: '/images/photo.png', targetSize: 512, mimeType: 'image/png' },
 *     responseFunction: (result) => console.log(result.base64)
 * });
 */
export class NImageEditorDialog extends NDialog {

    /**
     * Indique que les instances `NImageEditorDialog` s'affichent en mode flottant (`overlay`).
     * @type {boolean}
     */
    static overlay = true;

    /**
     * Route par défaut utilisée lors de la navigation via `NWindow`.
     * @type {string}
     */
    static DEFAULT_ROUTE = '/nimageeditordialog';

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #editorTag = null;
    #responseFunction = null;
    #onEditorConfirmHandler = null;
    #onHeaderBackHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NImageEditorDialog`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {Function|null} [options.responseFunction=null] - Callback appelé avec `{ base64, file }`.
     * @param {Object} [options.editorOptions] - Options transmises à `NImageEditor`.
     * @param {string|null} [options.src] - Image initiale transmise à `NImageEditor`.
     * @param {string} [options.mimeType] - Type MIME d'exportation.
     * @param {number} [options.quality] - Qualité d'exportation (`0..1`).
     * @param {number} [options.imageWidth] - Largeur d'exportation en pixels.
     * @param {number} [options.imageHeight] - Hauteur d'exportation en pixels.
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const dialog = new NImageEditorDialog();
     *
     * @example <caption>Exemple 2 : Instanciation avec dimensions PNG</caption>
     * const dialog = new NImageEditorDialog({
     *     mimeType: 'image/png',
     *     imageWidth: 512,
     *     imageHeight: 512
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            responseFunction = null,
            editorOptions = {},
            src,
            mimeType,
            quality,
            imageWidth,
            imageHeight,
            ...dialogOpts
        } = opts;

        super({
            url: NImageEditorDialog.DEFAULT_ROUTE,
            sizeMax: true,
            headerTitle: "Modifier l'image",
            headerBackButton: true,
            ...dialogOpts
        });

        this.addClass('n-imageeditordialog');
        this.setTitle(dialogOpts.title || dialogOpts.headerTitle || "Modifier l'image");
        this.setResponseFunction(responseFunction);

        this.#editorTag = new NImageEditor({
            ...editorOptions,
            ...(src !== undefined ? { src } : {}),
            ...(mimeType !== undefined ? { mimeType } : {}),
            ...(quality !== undefined ? { quality } : {}),
            ...(imageWidth !== undefined ? { imageWidth } : {}),
            ...(imageHeight !== undefined ? { imageHeight } : {})
        });
        this.getBodyTag()?.append(this.#editorTag);

        this.#onEditorConfirmHandler = (ev) => {
            const detail = ev?.detail ?? ev;
            const payload = detail?.value ?? {
                base64: detail?.base64 ?? null,
                file: detail?.file ?? null
            };
            if (typeof this.#responseFunction === 'function') {
                this.#responseFunction(payload);
            }
            this.emit('confirm', {
                dialog: this,
                value: payload,
                base64: payload?.base64 ?? null,
                file: payload?.file ?? null
            });
            this.#dismiss();
        };
        this.#editorTag.on('confirm', this.#onEditorConfirmHandler);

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
     * Retourne le composant `NImageEditor` intégré dans le corps du dialogue.
     *
     * @returns {NImageEditor|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'éditeur interne</caption>
     * const editor = dialog.getImageEditorTag();
     *
     * @example <caption>Exemple 2 : Pivoter l'image</caption>
     * dialog.getImageEditorTag()?.rotate(90);
     */
    getImageEditorTag() {
        return this.#editorTag;
    }

    /**
     * Définit la fonction de rappel invoquée lors de la validation du recadrage.
     *
     * @param {Function|null} fn - Fonction recevant `{ base64, file }`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le callback</caption>
     * dialog.setResponseFunction((res) => console.log(res.base64));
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
     * Hook d'activation appelé lors d'une navigation `NWindow` ; applique `responseFunction` et `postData`.
     *
     * @param {Object} [params={}] - Paramètres de transition.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activation avec image et taille cible</caption>
     * dialog.onActivate({
     *     postData: { value: '/img/photo.jpg', targetSize: 400, mimeType: 'image/jpeg' }
     * });
     *
     * @example <caption>Exemple 2 : Activation avec callback</caption>
     * dialog.onActivate({ responseFunction: (res) => console.log(res) });
     */
    onActivate(params = {}) {
        super.onActivate(params);
        if (NJson.isPlainObject(params) && !params.isBack) {
            if (typeof params.responseFunction === 'function') {
                this.setResponseFunction(params.responseFunction);
            }
            const postData = NJson.isPlainObject(params.postData) ? params.postData : null;
            if (postData && this.#editorTag) {
                const filePicker = this.#editorTag.getFilePickerTag();
                const initialSrc = postData.value ?? postData.src ?? null;
                if (NStr.isString(initialSrc) && !NStr.isEmpty(NStr.trim(initialSrc))) {
                    this.#editorTag.open(initialSrc);
                }

                if (filePicker) {
                    if (postData.captureMode) {
                        filePicker.setAttr('capture', postData.captureMode === true ? 'environment' : String(postData.captureMode));
                    } else {
                        filePicker.removeAttr('capture');
                    }
                    filePicker.setAccept(NStr.isString(postData.mimeType) && !NStr.isEmpty(NStr.trim(postData.mimeType)) ? postData.mimeType : 'image/*');
                    filePicker.clear();
                }

                if (postData.mimeType !== undefined) {
                    this.#editorTag.setMimeType(postData.mimeType);
                }
                if (postData.targetSize !== undefined) {
                    this.#editorTag.setImageWidth(postData.targetSize);
                    this.#editorTag.setImageHeight(postData.targetSize);
                } else {
                    if (postData.imageWidth !== undefined) {
                        this.#editorTag.setImageWidth(postData.imageWidth);
                    }
                    if (postData.imageHeight !== undefined) {
                        this.#editorTag.setImageHeight(postData.imageHeight);
                    }
                }
                const quality = postData.quality ?? postData.qualite;
                if (quality !== undefined) {
                    this.#editorTag.setQuality(quality);
                }
            }
        }
        return this;
    }

    /**
     * Réapplique les traductions sur le dialogue et le `NImageEditor` interne.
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
        this.#editorTag?.applyLanguage();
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
        if (this.#editorTag && this.#onEditorConfirmHandler) {
            this.#editorTag.off('confirm', this.#onEditorConfirmHandler);
        }
        if (this.#onHeaderBackHandler) {
            this.off('headerback', this.#onHeaderBackHandler);
        }
        this.#onEditorConfirmHandler = null;
        this.#onHeaderBackHandler = null;
        this.#responseFunction = null;
        this.#editorTag = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes statiques — Navigation & Fabrique
    // =========================================================================

    /**
     * Autorise systématiquement l'activation de la frame d'édition d'image.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {{ status: 'allow' }}
     *
     * @example <caption>Exemple 1 : Vérifier l'autorisation</caption>
     * console.log(NImageEditorDialog.canActivate()); // { status: 'allow' }
     *
     * @example <caption>Exemple 2 : Avec paramètres</caption>
     * console.log(NImageEditorDialog.canActivate({ isNew: true }));
     */
    static canActivate(params = {}) {
        return { status: 'allow' };
    }

    /**
     * Fabrique statique créant une instance `NImageEditorDialog`.
     *
     * @param {Object} [params={}] - Paramètres transmis au constructeur.
     * @returns {NImageEditorDialog}
     *
     * @example <caption>Exemple 1 : Création via fabrique</caption>
     * const dialog = NImageEditorDialog.create();
     *
     * @example <caption>Exemple 2 : Création avec callback</caption>
     * const dialog = NImageEditorDialog.create({ responseFunction: (res) => console.log(res) });
     */
    static create(params = {}) {
        const opts = params && typeof params === 'object' ? { ...params } : {};
        opts.isNew = true;
        return new this(opts);
    }
}

export default NImageEditorDialog;
