/**
 * @file NInputSignature.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputSignature
 * @description Composant de capture et d'affichage de signature manuscrite héritant de `NInputImage`, basé sur `NSignatureDialog`.
 * @see NInputImage
 * @see NSignatureDialog
 */

import { NDate, NStr } from '../../../../backend/index.js';
import { NSignatureDialog } from '../frames/NSignatureDialog.js';
import { NInputImage } from './NInputImage.js';

/**
 * @class NInputSignature
 * @extends NInputImage
 * @classdesc Champ de signature manuscrite héritant de `NInputImage`, ouvrant `NSignatureDialog` lors de la sélection ou de la modification et désactivant la capture caméra.
 *
 * @see NInputImage
 * @see NSignatureDialog
 *
 * @example <caption>Exemple 1 : Champ signature avec zone d'indication</caption>
 * const sign = NInputSignature.create({
 *     label: 'Signature du client',
 *     imageHint: 'Cliquez pour signer',
 *     optionButton: true,
 *     popupOptions: true
 * });
 *
 * @example <caption>Exemple 2 : Champ signature initialisé avec une image</caption>
 * const sign = NInputSignature.create({
 *     label: 'Signature',
 *     value: '/uploads/signature.png'
 * });
 */
export class NInputSignature extends NInputImage {

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputSignature`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const signature = NInputSignature.create({ label: 'Signature' });
     *
     * @example <caption>Exemple 2 : Instanciation avec hint et menu contextuel</caption>
     * const signature = NInputSignature.create({
     *     label: 'Bon pour accord',
     *     imageHint: 'Signer ici',
     *     optionButton: true,
     *     popupOptions: true
     * });
     */
    /**
     * Crée une instance brute de `NInputSignature` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const signature = NInputSignature.create({ label: 'Signature' });
     *
     * @example <caption>Exemple 2 : Instanciation avec menu d'options</caption>
     * const signature = NInputSignature.create({ label: 'Validation', optionButton: true, popupOptions: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ de signature manuscrite.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const signature = NInputSignature.create({ label: 'Signature' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputSignature extends NInputSignature {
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
            ...opts,
            captureMode: false
        });

        this.addClass('n-inputsignature');
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #dataUrlToFile(dataUrl, fileName) {
        if (!NStr.isString(dataUrl) || typeof File === 'undefined' || typeof atob !== 'function') {
            return null;
        }
        const parts = NStr.split(dataUrl, ',');
        if (parts.length < 2) {
            return null;
        }
        const mimeMatch = /data:([^;]+);base64/i.exec(parts[0]);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        try {
            const binary = atob(parts[1]);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return new File([bytes], fileName, { type: mimeType });
        } catch {
            return null;
        }
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Active ou désactive le menu contextuel d'options tout en masquant le bouton « Choisir ».
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le menu d'options</caption>
     * signature.enableOptionButton(true).enablePopupOptions(true);
     *
     * @example <caption>Exemple 2 : Désactiver le menu d'options</caption>
     * signature.enablePopupOptions(false);
     */
    enablePopupOptions(enabled = true) {
        super.enablePopupOptions(enabled);
        this.getPopupOptionsChooseButtonTag()?.hide();
        return this;
    }

    /**
     * Ouvre le dialogue de signature `NSignatureDialog` lors du clic sur « Modifier ».
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {NSignatureDialog|any} Instance ou résultat de navigation retourné par `NSignatureDialog`.
     *
     * @example <caption>Exemple 1 : Déclencher la modification de signature</caption>
     * const dialog = signature.onModifyButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic sur Modifier</caption>
     * signature.onModifyButtonClick(new MouseEvent('click'));
     */
    onModifyButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Ouvre `NSignatureDialog` pour saisir ou modifier la signature et applique la Data URL confirmée.
     *
     * @returns {NSignatureDialog|any} Instance ou résultat de navigation retourné par `NSignatureDialog`.
     *
     * @example <caption>Exemple 1 : Ouvrir le panneau de signature</caption>
     * const dialog = signature.showChooser();
     *
     * @example <caption>Exemple 2 : Pré-remplir avec la signature existante</caption>
     * signature.setValue('/uploads/sign.png');
     * const dialog = signature.showChooser();
     */
    showChooser() {
        const current = this.getFile(0);
        const postData = {
            targetSize: 400,
            quality: 0.92
        };
        if (current) {
            postData.value = current.url;
            postData.mimeType = current.mimeType;
            postData.name = current.name;
        }

        const responseFunction = (dataUrl) => {
            if (!dataUrl) {
                return;
            }
            const fileName = `signature_${NDate.now()}.png`;
            const file = this.#dataUrlToFile(dataUrl, fileName);
            this.setValue([{
                file,
                url: dataUrl,
                name: fileName,
                size: file?.size ?? 0,
                mimeType: file?.type || 'image/png'
            }]);
        };

        const win = this.getWindow();
        if (win && typeof win.navigate === 'function') {
            return win.navigate({
                url: NSignatureDialog.DEFAULT_ROUTE,
                postData,
                responseFunction
            });
        }

        const dialog = NSignatureDialog.create();
        dialog.setResponseFunction(responseFunction);
        dialog.onActivate({ postData });
        dialog.show();
        return dialog;
    }

    /**
     * Force la désactivation du mode de capture caméra pour les signatures.
     *
     * @param {boolean|string} [captureMode=false] - Ignoré ; le mode capture reste désactivé (`false`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appeler setCaptureMode(true)</caption>
     * signature.setCaptureMode(true);
     * console.log(signature.getCaptureMode()); // false
     *
     * @example <caption>Exemple 2 : Appeler setCaptureMode('environment')</caption>
     * signature.setCaptureMode('environment');
     * console.log(signature.getCaptureMode()); // false
     */
    setCaptureMode(captureMode = false) {
        return super.setCaptureMode(false);
    }

    /**
     * Crée et initialise une nouvelle instance `NInputSignature`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputSignature} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const signature = NInputSignature.create({ label: 'Signature' });
     *
     * @example <caption>Exemple 2 : Création avec menu d'options</caption>
     * const signature = NInputSignature.create({ label: 'Accord', optionButton: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputSignature;
