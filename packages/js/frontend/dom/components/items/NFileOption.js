/**
 * @file NFileOption.js
 * @module @nlib/js-frontend/dom/components/items/NFileOption
 * @description Option de fichier structurée intégrant un menu d'actions flottant (monter, descendre, supprimer).
 * @see NOption
 * @see NButton
 * @see NPopup
 */

import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NPopup } from '../panels/NPopup.js';
import { NOption } from './NOption.js';

/**
 * @class NFileOption
 * @extends NOption
 * @classdesc Option de liste dédiée aux fichiers, combinant `NOption` avec un bouton d'options et un popup d'actions (réordonnancement et suppression).
 *
 * @see NOption
 * @see NButton
 * @see NPopup
 *
 * @example <caption>Exemple 1 : Création d'une option de fichier</caption>
 * const fileOption = new NFileOption({
 *     data: { ID: 1, ITEM_TITLE: 'contrat.pdf', ITEM_TEXT: '420 Ko' }
 * });
 *
 * @example <caption>Exemple 2 : Personnalisation des icônes du menu</caption>
 * const fileOption = new NFileOption({
 *     data: { ITEM_TITLE: 'rapport.docx' },
 *     icons: {
 *         menu: '/icons/dots.png',
 *         moveTop: '/icons/up.png',
 *         moveBottom: '/icons/down.png',
 *         delete: '/icons/trash.png'
 *     }
 * });
 */
export class NFileOption extends NOption {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Conteneur du bouton d'options (`div.n-fileoption__actions`).
     * @type {NTag|null}
     * @private
     */
    #actionsTag = null;

    /**
     * Bouton déclenchant l'ouverture du menu d'actions (`NButton.n-fileoption__menu-button`).
     * @type {NButton|null}
     * @private
     */
    #optionButtonTag = null;

    /**
     * Panneau flottant contenant les actions (`NPopup.n-fileoption__popup`).
     * @type {NPopup|null}
     * @private
     */
    #popupTag = null;

    /**
     * Bouton d'action pour monter l'option d'un rang.
     * @type {NButton|null}
     * @private
     */
    #moveToTopButton = null;

    /**
     * Bouton d'action pour descendre l'option d'un rang.
     * @type {NButton|null}
     * @private
     */
    #moveToBottomButton = null;

    /**
     * Bouton d'action pour supprimer l'option.
     * @type {NButton|null}
     * @private
     */
    #deleteButton = null;

    /**
     * Gestionnaire de clic sur le bouton d'options.
     * @type {Function|null}
     * @private
     */
    #onOptionClickHandler = null;

    /**
     * Gestionnaire de clic sur le bouton « monter ».
     * @type {Function|null}
     * @private
     */
    #onMoveTopClickHandler = null;

    /**
     * Gestionnaire de clic sur le bouton « descendre ».
     * @type {Function|null}
     * @private
     */
    #onMoveBottomClickHandler = null;

    /**
     * Gestionnaire de clic sur le bouton « supprimer ».
     * @type {Function|null}
     * @private
     */
    #onDeleteClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NFileOption`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {Object} [options.icons] - Icônes personnalisées (`menu`, `moveTop`, `moveBottom`, `delete`).
     * @param {boolean} [options.autoMountPopup=true] - Monte automatiquement le `NPopup` interne dans le DOM.
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const option = new NFileOption({
     *     data: { ITEM_TITLE: 'facture.pdf', ITEM_TEXT: '1.1 Mo' }
     * });
     *
     * @example <caption>Exemple 2 : Instanciation avec popup non monté automatiquement</caption>
     * const option = new NFileOption({
     *     data: { ITEM_TITLE: 'archive.zip' },
     *     autoMountPopup: false
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            icons = {},
            autoMountPopup = true,
            ...optionOpts
        } = opts;

        super(optionOpts);

        this.addClass('n-fileoption');

        const menuIcon = icons?.menu ?? { type: 'emoji', value: '⋮', alt: 'Options' };
        const moveTopIcon = icons?.moveTop ?? { type: 'emoji', value: '▲', alt: 'Monter' };
        const moveBottomIcon = icons?.moveBottom ?? { type: 'emoji', value: '▼', alt: 'Descendre' };
        const deleteIcon = icons?.delete ?? { type: 'emoji', value: '✕', alt: 'Supprimer' };

        this.#actionsTag = new NTag({
            tagName: 'div',
            classes: ['n-fileoption__actions']
        });

        this.#optionButtonTag = new NButton({
            classes: ['n-fileoption__menu-button'],
            icon: menuIcon,
            disabled: this.isDisabled()
        });
        this.#actionsTag.append(this.#optionButtonTag);
        this.append(this.#actionsTag);

        this.#popupTag = new NPopup({
            classes: ['n-fileoption__popup'],
            indexedTag: this.#optionButtonTag,
            actionTag: this.#optionButtonTag,
            floatPositionX: 'leftright',
            floatPositionY: 'bottomtop',
            floatWidth: 50,
            floatHeight: 'auto',
            autoMount: autoMountPopup
        });
        this.#popupTag.setFloatMargin(-10, -10, 10, 10);

        this.#moveToTopButton = new NButton({
            classes: ['n-fileoption__popup-button'],
            icon: moveTopIcon
        });
        this.#moveToBottomButton = new NButton({
            classes: ['n-fileoption__popup-button'],
            icon: moveBottomIcon
        });
        this.#deleteButton = new NButton({
            classes: ['n-fileoption__popup-button', 'n-fileoption__popup-button--danger'],
            icon: deleteIcon
        });

        this.#popupTag.append(this.#moveToTopButton, this.#moveToBottomButton, this.#deleteButton);

        this.#onOptionClickHandler = (event) => {
            if (typeof event?.stopPropagation === 'function') {
                event.stopPropagation();
            }
            if (this.isDestroyed || this.isDisabled() || !this.#popupTag) {
                return;
            }
            if (this.#popupTag.isShow()) {
                this.#popupTag.hide();
            } else {
                this.#popupTag.show();
            }
        };
        this.#optionButtonTag.on('click', this.#onOptionClickHandler);

        this.#onMoveTopClickHandler = () => {
            this.moveToTop();
        };
        this.#moveToTopButton.on('click', this.#onMoveTopClickHandler);

        this.#onMoveBottomClickHandler = () => {
            this.moveToBottom();
        };
        this.#moveToBottomButton.on('click', this.#onMoveBottomClickHandler);

        this.#onDeleteClickHandler = () => {
            this.deleteItem();
        };
        this.#deleteButton.on('click', this.#onDeleteClickHandler);
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne le conteneur du bouton d'actions (`div.n-fileoption__actions`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur d'actions</caption>
     * const actions = fileOption.getActionsTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe au conteneur</caption>
     * fileOption.getActionsTag()?.addClass('custom-actions');
     */
    getActionsTag() {
        return this.#actionsTag;
    }

    /**
     * Retourne le bouton d'ouverture du menu d'options (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton d'options</caption>
     * const btn = fileOption.getOptionButtonTag();
     *
     * @example <caption>Exemple 2 : Définir un attribut ARIA sur le bouton</caption>
     * fileOption.getOptionButtonTag()?.setAttr('aria-label', 'Actions du fichier');
     */
    getOptionButtonTag() {
        return this.#optionButtonTag;
    }

    /**
     * Retourne le panneau flottant d'actions (`NPopup`).
     *
     * @returns {NPopup|null}
     *
     * @example <caption>Exemple 1 : Accéder au popup</caption>
     * const popup = fileOption.getPopupTag();
     *
     * @example <caption>Exemple 2 : Ouvrir le popup par code</caption>
     * fileOption.getPopupTag()?.show();
     */
    getPopupTag() {
        return this.#popupTag;
    }

    /**
     * Retourne le bouton « monter » du popup.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton monter</caption>
     * const upBtn = fileOption.getMoveToTopButtonTag();
     *
     * @example <caption>Exemple 2 : Masquer le bouton monter</caption>
     * fileOption.getMoveToTopButtonTag()?.hide();
     */
    getMoveToTopButtonTag() {
        return this.#moveToTopButton;
    }

    /**
     * Retourne le bouton « descendre » du popup.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton descendre</caption>
     * const downBtn = fileOption.getMoveToBottomButtonTag();
     *
     * @example <caption>Exemple 2 : Masquer le bouton descendre</caption>
     * fileOption.getMoveToBottomButtonTag()?.hide();
     */
    getMoveToBottomButtonTag() {
        return this.#moveToBottomButton;
    }

    /**
     * Retourne le bouton « supprimer » du popup.
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton supprimer</caption>
     * const delBtn = fileOption.getDeleteButtonTag();
     *
     * @example <caption>Exemple 2 : Désactiver la suppression</caption>
     * fileOption.getDeleteButtonTag()?.setDisabled(true);
     */
    getDeleteButtonTag() {
        return this.#deleteButton;
    }

    // =========================================================================
    // Méthodes publiques — Actions sur l'élément
    // =========================================================================

    /**
     * Déplace l'option d'un cran vers le haut dans son conteneur parent et émet `move`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remonter l'option</caption>
     * fileOption.moveToTop();
     *
     * @example <caption>Exemple 2 : Écouter le déplacement</caption>
     * fileOption.on('move', (ev) => console.log(ev.detail.direction));
     * fileOption.moveToTop();
     */
    moveToTop() {
        const parentEl = this.element?.parentElement;
        const prevEl = this.element?.previousElementSibling;
        if (parentEl && prevEl) {
            parentEl.insertBefore(this.element, prevEl);
            if (this.#popupTag?.isShow()) {
                this.#popupTag.applyFloatPosition();
            }
            this.emit('move', { item: this, direction: 'up' });
        }
        return this;
    }

    /**
     * Déplace l'option d'un cran vers le bas dans son conteneur parent et émet `move`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Descendre l'option</caption>
     * fileOption.moveToBottom();
     *
     * @example <caption>Exemple 2 : Écouter le déplacement</caption>
     * fileOption.on('move', (ev) => console.log(ev.detail.direction));
     * fileOption.moveToBottom();
     */
    moveToBottom() {
        const parentEl = this.element?.parentElement;
        const nextEl = this.element?.nextElementSibling;
        if (parentEl && nextEl) {
            parentEl.insertBefore(nextEl, this.element);
            if (this.#popupTag?.isShow()) {
                this.#popupTag.applyFloatPosition();
            }
            this.emit('move', { item: this, direction: 'down' });
        }
        return this;
    }

    /**
     * Ferme le popup d'actions, émet `delete` puis détache l'option du DOM.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer l'option de la liste</caption>
     * fileOption.deleteItem();
     *
     * @example <caption>Exemple 2 : Réagir à la suppression</caption>
     * fileOption.on('delete', (ev) => console.log('Supprimé :', ev.detail.item));
     * fileOption.deleteItem();
     */
    deleteItem() {
        this.#popupTag?.hide();
        this.emit('delete', { item: this });
        this.unmount();
        return this;
    }

    /**
     * Active ou désactive l'option ainsi que son bouton d'actions.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver l'option</caption>
     * fileOption.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver l'option</caption>
     * fileOption.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        const isDisabled = this.isDisabled();
        this.#optionButtonTag?.setDisabled(isDisabled);
        if (isDisabled) {
            this.#popupTag?.hide();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs, détruit le popup interne puis détruit l'option.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'option</caption>
     * fileOption.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * fileOption.destroy();
     * console.log(fileOption.isDestroyed); // true
     */
    destroy() {
        if (this.#optionButtonTag && this.#onOptionClickHandler) {
            this.#optionButtonTag.off('click', this.#onOptionClickHandler);
        }
        if (this.#moveToTopButton && this.#onMoveTopClickHandler) {
            this.#moveToTopButton.off('click', this.#onMoveTopClickHandler);
        }
        if (this.#moveToBottomButton && this.#onMoveBottomClickHandler) {
            this.#moveToBottomButton.off('click', this.#onMoveBottomClickHandler);
        }
        if (this.#deleteButton && this.#onDeleteClickHandler) {
            this.#deleteButton.off('click', this.#onDeleteClickHandler);
        }

        this.#onOptionClickHandler = null;
        this.#onMoveTopClickHandler = null;
        this.#onMoveBottomClickHandler = null;
        this.#onDeleteClickHandler = null;

        this.#popupTag?.destroy();
        this.#popupTag = null;
        this.#moveToTopButton = null;
        this.#moveToBottomButton = null;
        this.#deleteButton = null;
        this.#optionButtonTag = null;
        this.#actionsTag = null;

        super.destroy();
    }
}

export default NFileOption;
