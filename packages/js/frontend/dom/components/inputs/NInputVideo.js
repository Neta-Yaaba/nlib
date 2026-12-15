/**
 * @file NInputVideo.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputVideo
 * @description Composant de sélection et prévisualisation vidéo héritant de `NInputFiles`.
 * @see NInputFiles
 * @see NVideo
 * @see NPopup
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NVideo } from '../../elements/NVideo.js';
import { NButton } from '../../elements/NButton.js';
import { NPopup } from '../panels/NPopup.js';
import { NInputFiles } from './NInputFiles.js';

/**
 * @class NInputVideo
 * @extends NInputFiles
 * @classdesc Champ de sélection vidéo unique affichant un lecteur `NVideo` avec contrôles natifs, une zone d'indication cliquable optionnelle, un bouton d'options et un menu contextuel `NPopup` (Modifier, Supprimer).
 *
 * @see NInputFiles
 * @see NVideo
 * @see NPopup
 *
 * @example <caption>Exemple 1 : Champ vidéo avec indication et menu d'options</caption>
 * const clip = NInputVideo.create({
 *     label: 'Vidéo de présentation',
 *     videoHint: 'Cliquez pour choisir une vidéo',
 *     optionButton: true,
 *     popupOptions: true
 * });
 *
 * @example <caption>Exemple 2 : Champ vidéo initialisé avec une URL</caption>
 * const demo = NInputVideo.create({
 *     label: 'Démo',
 *     value: '/videos/demo.mp4'
 * });
 */
export class NInputVideo extends NInputFiles {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #videoContainer = null;
    #videoTag = null;
    #videoHintTag = null;
    #optionButtonTag = null;
    #popupOptionsTag = null;
    #modifyButtonTag = null;
    #deleteButtonTag = null;

    #onHintClickHandler = null;
    #onOptionClickHandler = null;
    #onModifyClickHandler = null;
    #onDeleteClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputVideo` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const videoInput = NInputVideo.create({ label: 'Vidéo' });
     *
     * @example <caption>Exemple 2 : Instanciation avec hint et menu contextuel</caption>
     * const videoInput = NInputVideo.create({
     *     label: 'Tutoriel',
     *     videoHint: 'Ajouter une vidéo',
     *     optionButton: true,
     *     popupOptions: true
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ vidéo, son lecteur et ses options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean|string} [options.videoHint=false] - Active la zone d'indication (ou définit directement son texte).
     * @param {boolean} [options.optionButton=false] - Active le bouton d'action sur l'aperçu vidéo.
     * @param {boolean} [options.popupOptions=false] - Active le menu contextuel `NPopup` (Modifier, Supprimer).
     * @param {boolean} [options.controls=true] - Affiche les contrôles de lecture sur `NVideo`.
     * @param {string} [options.typeFiles='video/*'] - Types MIME acceptés.
     * @param {number} [options.maxFile=1] - Nombre maximal de vidéos.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const videoInput = NInputVideo.create({ label: 'Vidéo' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputVideo extends NInputVideo {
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
            videoHint = false,
            optionButton = false,
            popupOptions = false,
            controls = true,
            typeFiles = 'video/*',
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

        this.addClass('n-inputvideo');
        this.enableStyleContainer(false);

        this.#videoContainer = NTag.create({
            tagName: 'div',
            classes: ['n-inputvideo__container']
        });

        const containerEl = this.getContainerTag()?.element;
        const styleBoxEl = this.getStyleContainerTag()?.element;
        if (containerEl && styleBoxEl && styleBoxEl.nextSibling) {
            containerEl.insertBefore(this.#videoContainer.element, styleBoxEl.nextSibling);
        } else {
            this.getContainerTag()?.append(this.#videoContainer);
        }

        this.#videoTag = NVideo.create({
            classes: ['n-inputvideo__video'],
            controls: Boolean(controls)
        });
        this.#videoContainer.append(this.#videoTag);

        if (videoHint) {
            this.enableVideoHint(true);
            if (NStr.isString(videoHint)) {
                this.setVideoHint(videoHint);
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
     * Retourne l'élément `NVideo` affichant le lecteur vidéo.
     *
     * @returns {NVideo|null}
     *
     * @example <caption>Exemple 1 : Accéder au lecteur vidéo</caption>
     * const videoTag = videoInput.getVideoTag();
     *
     * @example <caption>Exemple 2 : Lire la source vidéo</caption>
     * console.log(videoInput.getVideoTag()?.src);
     */
    getVideoTag() {
        return this.#videoTag;
    }

    /**
     * Retourne le conteneur `NTag` de la zone vidéo.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur vidéo</caption>
     * const container = videoInput.getVideoContainerTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * videoInput.getVideoContainerTag()?.addClass('player-box');
     */
    getVideoContainerTag() {
        return this.#videoContainer;
    }

    // =========================================================================
    // Méthodes publiques — Chargement vidéo
    // =========================================================================

    /**
     * Enregistre le fichier vidéo chargé et met à jour le lecteur, le hint et le bouton d'option.
     *
     * @param {Object} data - Métadonnées du fichier chargé (`url`, `name`, `size`, `mimeType`, `file`).
     * @returns {boolean} `true` si l'ajout est accepté.
     *
     * @example <caption>Exemple 1 : Charger une vidéo manuellement</caption>
     * videoInput.onResponseLoadFile({ url: '/uploads/clip.mp4', name: 'clip.mp4' });
     *
     * @example <caption>Exemple 2 : Vérifier l'affichage du lecteur</caption>
     * videoInput.onResponseLoadFile({ url: '/uploads/intro.mp4' });
     * console.log(videoInput.getVideoTag().isShow()); // true
     */
    onResponseLoadFile(data) {
        const accepted = super.onResponseLoadFile(data);
        if (accepted && data?.url) {
            this.#videoTag?.setSrc(data.url);
            this.#videoTag?.show();
            this.#videoHintTag?.hide();
            this.#optionButtonTag?.show();
        }
        return accepted;
    }

    // =========================================================================
    // Méthodes publiques — Indication visuelle (Hint)
    // =========================================================================

    /**
     * Active ou désactive l'élément texte d'indication affiché lorsque aucune vidéo n'est chargée.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la zone d'indication</caption>
     * videoInput.enableVideoHint(true).setVideoHint('Sélectionner une vidéo');
     *
     * @example <caption>Exemple 2 : Désactiver la zone d'indication</caption>
     * videoInput.enableVideoHint(false);
     */
    enableVideoHint(enabled = true) {
        if (enabled) {
            if (!this.#videoHintTag) {
                const hint = NTag.create({
                    tagName: 'div',
                    classes: ['n-inputvideo__hint']
                });
                this.#onHintClickHandler = (e) => {
                    if (this.isEnabled()) {
                        this.onVideoHintClick(e);
                    }
                };
                hint.on('click', this.#onHintClickHandler);
                this.#videoContainer?.append(hint);
                this.#videoHintTag = hint;
                this.#videoTag?.hide();
            }
        } else if (this.#videoHintTag) {
            if (this.#onHintClickHandler) {
                this.#videoHintTag.off('click', this.#onHintClickHandler);
                this.#onHintClickHandler = null;
            }
            this.#videoHintTag.destroy();
            this.#videoHintTag = null;
        }
        return this;
    }

    /**
     * Retourne l'élément `NTag` d'indication ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au hint</caption>
     * const hintTag = videoInput.getVideoHintTag();
     *
     * @example <caption>Exemple 2 : Vérifier la présence du hint</caption>
     * console.log(Boolean(videoInput.getVideoHintTag()));
     */
    getVideoHintTag() {
        return this.#videoHintTag;
    }

    /**
     * Définit le texte de la zone d'indication.
     *
     * @param {string} hint - Texte à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le texte du hint</caption>
     * videoInput.setVideoHint('Déposer ou choisir une vidéo');
     *
     * @example <caption>Exemple 2 : Mettre à jour le texte</caption>
     * videoInput.setVideoHint('Format MP4 ou WebM');
     */
    setVideoHint(hint) {
        this.#videoHintTag?.setText(hint ?? '');
        return this;
    }

    /**
     * Retourne le texte actuel de la zone d'indication.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le hint</caption>
     * console.log(videoInput.getVideoHint());
     *
     * @example <caption>Exemple 2 : Vérifier après setVideoHint</caption>
     * videoInput.enableVideoHint(true).setVideoHint('Vidéo');
     * console.log(videoInput.getVideoHint()); // 'Vidéo'
     */
    getVideoHint() {
        return this.#videoHintTag?.text ?? '';
    }

    /**
     * Ouvre le sélecteur de fichiers lors d'un clic sur la zone d'indication.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler un clic sur le hint</caption>
     * videoInput.onVideoHintClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action au clic</caption>
     * videoInput.onVideoHintClick = () => console.log('Clic hint vidéo');
     */
    onVideoHintClick(event) {
        return this.showChooser();
    }

    // =========================================================================
    // Méthodes publiques — Bouton d'option & Menu contextuel
    // =========================================================================

    /**
     * Active ou désactive le bouton d'option affiché sur la vidéo chargée.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton d'option</caption>
     * videoInput.enableOptionButton(true);
     *
     * @example <caption>Exemple 2 : Désactiver le bouton d'option</caption>
     * videoInput.enableOptionButton(false);
     */
    enableOptionButton(enabled = true) {
        if (enabled) {
            if (!this.#optionButtonTag) {
                const button = NButton.create({
                    classes: ['n-inputvideo__option-btn'],
                    text: '⋯',
                    attrs: { 'aria-label': 'Options de la vidéo' }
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
                this.#videoContainer?.append(button);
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
     * const optBtn = videoInput.getOptionButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son icône texte</caption>
     * videoInput.getOptionButtonTag()?.setText('+');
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
     * videoInput.onOptionButtonClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action</caption>
     * videoInput.onOptionButtonClick = () => videoInput.showChooser();
     */
    onOptionButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Active ou désactive le menu contextuel `NPopup` proposant Modifier et Supprimer.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le menu popup</caption>
     * videoInput.enableOptionButton(true).enablePopupOptions(true);
     *
     * @example <caption>Exemple 2 : Désactiver le menu popup</caption>
     * videoInput.enablePopupOptions(false);
     */
    enablePopupOptions(enabled = true) {
        if (enabled) {
            if (!this.#popupOptionsTag) {
                const popup = NPopup.create({
                    classes: ['n-inputvideo__popup'],
                    floatPositionX: 'leftright',
                    floatPositionY: 'bottomtop',
                    floatWidth: 'resizable',
                    floatHeight: 'resizable',
                    indexedTag: this.#optionButtonTag
                });

                const modifyBtn = NButton.create({
                    classes: ['n-inputvideo__popup-btn'],
                    text: 'Modifier'
                });
                const deleteBtn = NButton.create({
                    classes: ['n-inputvideo__popup-btn'],
                    text: 'Supprimer'
                });

                this.#onModifyClickHandler = (e) => {
                    popup.hide();
                    this.onModifyButtonClick(e);
                };
                this.#onDeleteClickHandler = (e) => {
                    popup.hide();
                    this.onDeleteButtonClick(e);
                };

                modifyBtn.on('click', this.#onModifyClickHandler);
                deleteBtn.on('click', this.#onDeleteClickHandler);

                popup.append(modifyBtn, deleteBtn);

                this.#popupOptionsTag = popup;
                this.#modifyButtonTag = modifyBtn;
                this.#deleteButtonTag = deleteBtn;
            }
        } else if (this.#popupOptionsTag) {
            if (this.#onModifyClickHandler) {
                this.#modifyButtonTag?.off('click', this.#onModifyClickHandler);
            }
            if (this.#onDeleteClickHandler) {
                this.#deleteButtonTag?.off('click', this.#onDeleteClickHandler);
            }
            this.#onModifyClickHandler = null;
            this.#onDeleteClickHandler = null;

            this.#popupOptionsTag.destroy();
            this.#popupOptionsTag = null;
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
     * const popup = videoInput.getPopupOptionsTag();
     *
     * @example <caption>Exemple 2 : Afficher le menu par code</caption>
     * videoInput.getPopupOptionsTag()?.show();
     */
    getPopupOptionsTag() {
        return this.#popupOptionsTag;
    }

    /**
     * Retourne le bouton « Modifier » du menu popup ou `null`.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Modifier</caption>
     * const btn = videoInput.getPopupOptionsModifyButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * videoInput.getPopupOptionsModifyButtonTag()?.setText('Remplacer');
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
     * const btn = videoInput.getPopupOptionsDeleteButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * videoInput.getPopupOptionsDeleteButtonTag()?.setText('Retirer');
     */
    getPopupOptionsDeleteButtonTag() {
        return this.#deleteButtonTag;
    }

    /**
     * Ouvre le sélecteur de fichiers lors du clic sur « Modifier ».
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remplacer la vidéo</caption>
     * videoInput.onModifyButtonClick();
     *
     * @example <caption>Exemple 2 : Surcharger l'action</caption>
     * videoInput.onModifyButtonClick = () => videoInput.showChooser();
     */
    onModifyButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Efface la vidéo sélectionnée lors du clic sur « Supprimer ».
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer la vidéo</caption>
     * videoInput.onDeleteButtonClick();
     *
     * @example <caption>Exemple 2 : Vérifier la valeur après suppression</caption>
     * videoInput.onDeleteButtonClick();
     * console.log(videoInput.getValue()); // null
     */
    onDeleteButtonClick(event) {
        return this.setValue(null);
    }

    // =========================================================================
    // Méthodes publiques — Valeur & État
    // =========================================================================

    /**
     * Définit la vidéo du composant et met à jour le lecteur, le bouton d'option et la zone d'indication.
     *
     * @param {Array|string|null} value - Fichier(s), URL(s) ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une vidéo par URL</caption>
     * videoInput.setValue('/videos/clip.mp4');
     *
     * @example <caption>Exemple 2 : Effacer la vidéo</caption>
     * videoInput.setValue(null);
     */
    setValue(value) {
        this.#videoTag?.setSrc('');
        this.#optionButtonTag?.hide();
        if (this.#videoHintTag) {
            this.#videoTag?.hide();
            this.#videoHintTag.show();
        }
        super.setValue(value);
        return this;
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton d'option.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * videoInput.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * videoInput.setDisabled(false);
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
     * @example <caption>Exemple 1 : Détruire le champ vidéo</caption>
     * videoInput.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * videoInput.destroy();
     */
    destroy() {
        this.enablePopupOptions(false);
        this.enableOptionButton(false);
        this.enableVideoHint(false);
        this.#videoTag?.destroy();
        this.#videoContainer?.destroy();
        this.#videoTag = null;
        this.#videoContainer = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputVideo`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputVideo} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const videoInput = NInputVideo.create({ label: 'Vidéo' });
     *
     * @example <caption>Exemple 2 : Création avec contrôles masqués</caption>
     * const videoInput = NInputVideo.create({ label: 'Aperçu', controls: false });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputVideo;
