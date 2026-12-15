/**
 * @file NInputImage.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputImage
 * @description Composant de sélection, prévisualisation et édition d'image héritant de `NInputFiles`.
 * @see NInputFiles
 * @see NImage
 * @see NPopup
 * @see NImageEditorDialog
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NImage } from '../../elements/NImage.js';
import { NButton } from '../../elements/NButton.js';
import { NPopup } from '../panels/NPopup.js';
import { NImageEditorDialog } from '../frames/NImageEditorDialog.js';
import { NInputFiles } from './NInputFiles.js';

/**
 * @class NInputImage
 * @extends NInputFiles
 * @classdesc Champ de sélection d'image unique affichant un aperçu `NImage`, une zone d'indication cliquable optionnelle, un bouton d'options avec menu contextuel `NPopup` (choisir, modifier, supprimer) et l'édition via `NImageEditorDialog`.
 *
 * @see NInputFiles
 * @see NImage
 * @see NPopup
 * @see NImageEditorDialog
 *
 * @example <caption>Exemple 1 : Champ image avec aperçu et zone d'indication</caption>
 * const avatar = NInputImage.create({
 *     label: 'Photo de profil',
 *     imageHint: 'Cliquez pour choisir une image',
 *     optionButton: true,
 *     popupOptions: true
 * });
 *
 * @example <caption>Exemple 2 : Champ image initialisé avec une URL</caption>
 * const cover = NInputImage.create({
 *     label: 'Couverture',
 *     value: '/images/cover.jpg'
 * });
 */
export class NInputImage extends NInputFiles {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #imageContainer = null;
    #imageTag = null;
    #imageHintTag = null;
    #optionButtonTag = null;
    #popupOptionsTag = null;
    #chooseButtonTag = null;
    #modifyButtonTag = null;
    #deleteButtonTag = null;
    #oldImageValue = null;

    #onHintClickHandler = null;
    #onOptionClickHandler = null;
    #onChooseClickHandler = null;
    #onModifyClickHandler = null;
    #onDeleteClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputImage` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const imgInput = NInputImage.create({ label: 'Logo' });
     *
     * @example <caption>Exemple 2 : Instanciation complète avec menu d'options</caption>
     * const imgInput = NInputImage.create({
     *     label: 'Avatar',
     *     imageHint: 'Ajouter une photo',
     *     optionButton: true,
     *     popupOptions: true
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ image, son aperçu et ses options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean|string} [options.imageHint=false] - Active la zone d'indication (ou définit directement son texte).
     * @param {boolean} [options.optionButton=false] - Active le bouton d'action sur l'aperçu.
     * @param {boolean} [options.popupOptions=false] - Active le menu contextuel `NPopup` (Choisir, Modifier, Supprimer).
     * @param {string} [options.typeFiles='image/*'] - Types MIME acceptés.
     * @param {number} [options.maxFile=1] - Nombre maximal d'images.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const imgInput = NInputImage.create({ label: 'Logo' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputImage extends NInputImage {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            imageHint = false,
            optionButton = false,
            popupOptions = false,
            typeFiles = 'image/*',
            maxFile = 1,
            filesContainer = false,
            chooserButton = false,
            value,
            ...inputOpts
        } = opts;

        super.init({
            typeFiles,
            maxFile,
            filesContainer,
            chooserButton,
            ...inputOpts
        });

        this.addClass('n-inputimage');
        this.enableStyleContainer(false);

        this.#imageContainer = NTag.create({
            tagName: 'div',
            classes: ['n-inputimage__container']
        });

        const containerEl = this.getContainerTag()?.element;
        const styleBoxEl = this.getStyleContainerTag()?.element;
        if (containerEl && styleBoxEl && styleBoxEl.nextSibling) {
            containerEl.insertBefore(this.#imageContainer.element, styleBoxEl.nextSibling);
        } else {
            this.getContainerTag()?.append(this.#imageContainer);
        }

        this.#imageTag = NImage.create({
            classes: ['n-inputimage__image']
        });
        this.#imageContainer.append(this.#imageTag);

        if (imageHint) {
            this.enableImageHint(true);
            if (NStr.isString(imageHint)) {
                this.setImageHint(imageHint);
            }
        }

        if (optionButton) {
            this.enableOptionButton(true);
        }

        if (popupOptions) {
            this.enablePopupOptions(true);
        }

        if (this.isDisabled()) {
            this.#optionButtonTag?.setDisabled(true);
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs d'éléments
    // =========================================================================

    /**
     * Retourne l'élément `NImage` affichant l'aperçu.
     *
     * @returns {NImage|null}
     *
     * @example <caption>Exemple 1 : Accéder à la balise image</caption>
     * const imgTag = imgInput.getImageTag();
     *
     * @example <caption>Exemple 2 : Lire l'URL affichée</caption>
     * console.log(imgInput.getImageTag()?.getSrc());
     */
    getImageTag() {
        return this.#imageTag;
    }

    /**
     * Retourne le conteneur `NTag` de la zone image.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur image</caption>
     * const container = imgInput.getImageContainerTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * imgInput.getImageContainerTag()?.addClass('avatar-box');
     */
    getImageContainerTag() {
        return this.#imageContainer;
    }

    // =========================================================================
    // Méthodes publiques — Chargement d'image
    // =========================================================================

    /**
     * Enregistre le fichier image chargé et met à jour l'aperçu, le hint et le bouton d'option.
     *
     * @param {Object} data - Métadonnées du fichier chargé (`url`, `name`, `size`, `mimeType`, `file`).
     * @returns {boolean} `true` si l'ajout est accepté.
     *
     * @example <caption>Exemple 1 : Charger une image manuellement</caption>
     * imgInput.onResponseLoadFile({ url: '/uploads/photo.png', name: 'photo.png' });
     *
     * @example <caption>Exemple 2 : Vérifier l'affichage de l'image</caption>
     * imgInput.onResponseLoadFile({ url: '/uploads/logo.png' });
     * console.log(imgInput.getImageTag().isShow()); // true
     */
    onResponseLoadFile(data) {
        const accepted = super.onResponseLoadFile(data);
        if (accepted && data?.url) {
            this.#imageTag?.setSrc(data.url);
            this.#imageTag?.show();
            this.#imageHintTag?.hide();
            this.#optionButtonTag?.show();
        }
        return accepted;
    }

    // =========================================================================
    // Méthodes publiques — Indication visuelle (Hint)
    // =========================================================================

    /**
     * Active ou désactive l'élément texte d'indication affiché lorsque aucune image n'est chargée.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la zone d'indication</caption>
     * imgInput.enableImageHint(true).setImageHint('Sélectionner une image');
     *
     * @example <caption>Exemple 2 : Désactiver la zone d'indication</caption>
     * imgInput.enableImageHint(false);
     */
    enableImageHint(enabled = true) {
        if (enabled) {
            if (!this.#imageHintTag) {
                const hint = NTag.create({
                    tagName: 'div',
                    classes: ['n-inputimage__hint']
                });
                this.#onHintClickHandler = (e) => {
                    if (this.isEnabled()) {
                        this.onImageHintClick(e);
                    }
                };
                hint.on('click', this.#onHintClickHandler);
                this.#imageContainer?.append(hint);
                this.#imageHintTag = hint;
                this.#imageTag?.hide();
            }
        } else if (this.#imageHintTag) {
            if (this.#onHintClickHandler) {
                this.#imageHintTag.off('click', this.#onHintClickHandler);
                this.#onHintClickHandler = null;
            }
            this.#imageHintTag.destroy();
            this.#imageHintTag = null;
        }
        return this;
    }

    /**
     * Retourne l'élément `NTag` d'indication ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au hint</caption>
     * const hintTag = imgInput.getImageHintTag();
     *
     * @example <caption>Exemple 2 : Vérifier l'existence du hint</caption>
     * console.log(Boolean(imgInput.getImageHintTag()));
     */
    getImageHintTag() {
        return this.#imageHintTag;
    }

    /**
     * Définit le texte de la zone d'indication.
     *
     * @param {string} hint - Texte à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le texte du hint</caption>
     * imgInput.setImageHint('Déposer ou choisir une image');
     *
     * @example <caption>Exemple 2 : Mettre à jour le texte</caption>
     * imgInput.setImageHint('Format PNG ou JPG');
     */
    setImageHint(hint) {
        this.#imageHintTag?.setText(hint ?? '');
        return this;
    }

    /**
     * Retourne le texte actuel de la zone d'indication.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le hint</caption>
     * console.log(imgInput.getImageHint());
     *
     * @example <caption>Exemple 2 : Vérifier après setImageHint</caption>
     * imgInput.enableImageHint(true).setImageHint('Photo');
     * console.log(imgInput.getImageHint()); // 'Photo'
     */
    getImageHint() {
        return this.#imageHintTag?.text ?? '';
    }

    /**
     * Ouvre le sélecteur de fichiers lors d'un clic sur la zone d'indication.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler un clic sur le hint</caption>
     * imgInput.onImageHintClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action au clic</caption>
     * imgInput.onImageHintClick = () => console.log('Clic hint');
     */
    onImageHintClick(event) {
        return this.showChooser();
    }

    // =========================================================================
    // Méthodes publiques — Bouton d'option & Menu contextuel
    // =========================================================================

    /**
     * Active ou désactive le bouton d'option affiché sur l'image chargée.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton d'option</caption>
     * imgInput.enableOptionButton(true);
     *
     * @example <caption>Exemple 2 : Désactiver le bouton d'option</caption>
     * imgInput.enableOptionButton(false);
     */
    enableOptionButton(enabled = true) {
        if (enabled) {
            if (!this.#optionButtonTag) {
                const button = NButton.create({
                    classes: ['n-inputimage__option-btn'],
                    text: '⋯',
                    attrs: { 'aria-label': "Options de l'image" }
                });
                button.hide();
                this.#onOptionClickHandler = (e) => {
                    if (!this.isEnabled()) return;
                    if (this.#popupOptionsTag) {
                        this.#popupOptionsTag.show();
                    } else {
                        this.onOptionButtonClick(e);
                    }
                };
                button.on('click', this.#onOptionClickHandler);
                this.#imageContainer?.append(button);
                this.#optionButtonTag = button;
                if (this.#popupOptionsTag) {
                    this.#popupOptionsTag.setIndexedTag(button);
                }
            }
        } else if (this.#optionButtonTag) {
            if (this.#onOptionClickHandler) {
                this.#optionButtonTag.off('click', this.#onOptionClickHandler);
                this.#onOptionClickHandler = null;
            }
            this.#optionButtonTag.destroy();
            this.#optionButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton d'option (`NButton`) ou `null`.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton d'option</caption>
     * const optBtn = imgInput.getOptionButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son icône texte</caption>
     * imgInput.getOptionButtonTag()?.setText('+');
     */
    getOptionButtonTag() {
        return this.#optionButtonTag;
    }

    /**
     * Ouvre le sélecteur de fichiers lorsque le bouton d'option est cliqué sans menu popup associé.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher l'action du bouton d'option</caption>
     * imgInput.onOptionButtonClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action</caption>
     * imgInput.onOptionButtonClick = () => imgInput.showChooser();
     */
    onOptionButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Active ou désactive le menu contextuel `NPopup` proposant Choisir, Modifier et Supprimer.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le menu popup</caption>
     * imgInput.enableOptionButton(true).enablePopupOptions(true);
     *
     * @example <caption>Exemple 2 : Désactiver le menu popup</caption>
     * imgInput.enablePopupOptions(false);
     */
    enablePopupOptions(enabled = true) {
        if (enabled) {
            if (!this.#popupOptionsTag) {
                const popup = NPopup.create({
                    classes: ['n-inputimage__popup'],
                    floatPositionX: 'leftright',
                    floatPositionY: 'bottomtop',
                    floatWidth: 'resizable',
                    floatHeight: 'resizable',
                    indexedTag: this.#optionButtonTag
                });

                const chooseBtn = NButton.create({
                    classes: ['n-inputimage__popup-btn'],
                    text: 'Choisir'
                });
                const modifyBtn = NButton.create({
                    classes: ['n-inputimage__popup-btn'],
                    text: 'Modifier'
                });
                const deleteBtn = NButton.create({
                    classes: ['n-inputimage__popup-btn'],
                    text: 'Supprimer'
                });

                this.#onChooseClickHandler = (e) => {
                    popup.hide();
                    this.onChooseButtonClick(e);
                };
                this.#onModifyClickHandler = (e) => {
                    popup.hide();
                    this.onModifyButtonClick(e);
                };
                this.#onDeleteClickHandler = (e) => {
                    popup.hide();
                    this.onDeleteButtonClick(e);
                };

                chooseBtn.on('click', this.#onChooseClickHandler);
                modifyBtn.on('click', this.#onModifyClickHandler);
                deleteBtn.on('click', this.#onDeleteClickHandler);

                popup.append(chooseBtn, modifyBtn, deleteBtn);

                this.#popupOptionsTag = popup;
                this.#chooseButtonTag = chooseBtn;
                this.#modifyButtonTag = modifyBtn;
                this.#deleteButtonTag = deleteBtn;
            }
        } else if (this.#popupOptionsTag) {
            if (this.#onChooseClickHandler) {
                this.#chooseButtonTag?.off('click', this.#onChooseClickHandler);
            }
            if (this.#onModifyClickHandler) {
                this.#modifyButtonTag?.off('click', this.#onModifyClickHandler);
            }
            if (this.#onDeleteClickHandler) {
                this.#deleteButtonTag?.off('click', this.#onDeleteClickHandler);
            }
            this.#onChooseClickHandler = null;
            this.#onModifyClickHandler = null;
            this.#onDeleteClickHandler = null;

            this.#popupOptionsTag.destroy();
            this.#popupOptionsTag = null;
            this.#chooseButtonTag = null;
            this.#modifyButtonTag = null;
            this.#deleteButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le menu contextuel `NPopup` des options ou `null`.
     *
     * @returns {NPopup|null}
     *
     * @example <caption>Exemple 1 : Accéder au menu popup</caption>
     * const popup = imgInput.getPopupOptionsTag();
     *
     * @example <caption>Exemple 2 : Afficher le menu par code</caption>
     * imgInput.getPopupOptionsTag()?.show();
     */
    getPopupOptionsTag() {
        return this.#popupOptionsTag;
    }

    /**
     * Retourne le bouton « Choisir » du menu popup ou `null`.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Choisir</caption>
     * const btn = imgInput.getPopupOptionsChooseButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * imgInput.getPopupOptionsChooseButtonTag()?.setText('Parcourir');
     */
    getPopupOptionsChooseButtonTag() {
        return this.#chooseButtonTag;
    }

    /**
     * Retourne le bouton « Modifier » du menu popup ou `null`.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Modifier</caption>
     * const btn = imgInput.getPopupOptionsModifyButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * imgInput.getPopupOptionsModifyButtonTag()?.setText('Recadrer');
     */
    getPopupOptionsModifyButtonTag() {
        return this.#modifyButtonTag;
    }

    /**
     * Retourne le bouton « Supprimer » du menu popup ou `null`.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Supprimer</caption>
     * const btn = imgInput.getPopupOptionsDeleteButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * imgInput.getPopupOptionsDeleteButtonTag()?.setText('Retirer');
     */
    getPopupOptionsDeleteButtonTag() {
        return this.#deleteButtonTag;
    }

    /**
     * Ouvre le sélecteur de fichiers depuis l'action « Choisir ».
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher le choix</caption>
     * imgInput.onChooseButtonClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action</caption>
     * imgInput.onChooseButtonClick = () => imgInput.showChooser();
     */
    onChooseButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Ouvre `NImageEditorDialog` sur l'image courante et applique le fichier recadré retourné.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {NImageEditorDialog|any} Instance ou résultat de navigation retourné par `NImageEditorDialog`, ou `null` si aucune image n'est chargée.
     *
     * @example <caption>Exemple 1 : Ouvrir l'éditeur d'image</caption>
     * imgInput.setValue('/images/avatar.png');
     * const dialog = imgInput.onModifyButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic sur Modifier</caption>
     * imgInput.onModifyButtonClick(new MouseEvent('click'));
     */
    onModifyButtonClick(event) {
        const target = this.#oldImageValue ?? this.getFile(0);
        if (!target) {
            return null;
        }

        const postData = {
            value: target.url,
            mimeType: target.mimeType || 'image/png',
            name: target.name || 'image.png',
            captureMode: this.getCaptureMode(),
            targetSize: 400,
            quality: 0.92
        };

        const responseFunction = (data) => {
            if (!data) return;
            if (data.file) {
                this.setValue([data.file]);
            } else if (data.base64) {
                this.setValue([{
                    url: data.base64,
                    name: postData.name,
                    mimeType: postData.mimeType
                }]);
            }
            this.#oldImageValue = data.newValue ?? target;
        };

        const win = this.getWindow();
        if (win && typeof win.navigate === 'function') {
            return win.navigate({
                url: NImageEditorDialog.DEFAULT_ROUTE,
                postData,
                responseFunction
            });
        }

        const dialog = NImageEditorDialog.create();
        dialog.setResponseFunction(responseFunction);
        dialog.onActivate({ postData });
        dialog.show();
        return dialog;
    }

    /**
     * Efface l'image sélectionnée lors du clic sur « Supprimer ».
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer l'image</caption>
     * imgInput.onDeleteButtonClick();
     *
     * @example <caption>Exemple 2 : Vérifier la valeur après suppression</caption>
     * imgInput.onDeleteButtonClick();
     * console.log(imgInput.getValue()); // null
     */
    onDeleteButtonClick(event) {
        return this.setValue(null);
    }

    // =========================================================================
    // Méthodes publiques — Valeur & État
    // =========================================================================

    /**
     * Définit l'image du composant et met à jour l'aperçu, le bouton d'option et la zone d'indication.
     *
     * @param {Array|string|null} value - Fichier(s), URL(s) ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une image par URL</caption>
     * imgInput.setValue('/images/photo.jpg');
     *
     * @example <caption>Exemple 2 : Effacer l'image</caption>
     * imgInput.setValue(null);
     */
    setValue(value) {
        this.#imageTag?.setSrc('');
        this.#optionButtonTag?.hide();
        if (this.#imageHintTag) {
            this.#imageTag?.hide();
            this.#imageHintTag.show();
        }
        super.setValue(value);
        this.#oldImageValue = null;
        return this;
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton d'option.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * imgInput.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * imgInput.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#optionButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs et sous-composants puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ image</caption>
     * imgInput.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * imgInput.destroy();
     */
    destroy() {
        this.enablePopupOptions(false);
        this.enableOptionButton(false);
        this.enableImageHint(false);
        this.#imageTag?.destroy();
        this.#imageContainer?.destroy();
        this.#imageTag = null;
        this.#imageContainer = null;
        this.#oldImageValue = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputImage`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputImage} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const imgInput = NInputImage.create({ label: 'Logo' });
     *
     * @example <caption>Exemple 2 : Création avec aperçu et menu</caption>
     * const imgInput = NInputImage.create({ label: 'Avatar', optionButton: true, popupOptions: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputImage;
