/**
 * @file NDialog.js
 * @module @nlib/js-frontend/dom/components/frames/NDialog
 * @description Fenêtre de dialogue flottante de NLib étendant `NFrame` avec en-tête, corps et pied de page configurables.
 * @see NFrame
 * @see NButton
 * @see NTag
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NFrame } from './NFrame.js';

/**
 * @class NDialog
 * @extends NFrame
 * @classdesc Vue flottante (`overlay = true`) structurée en boîte de dialogue avec mode plein écran optionnel, en-tête et pied de page activables à la demande.
 *
 * @see NFrame
 * @see NButton
 * @see NTag
 *
 * @example <caption>Exemple 1 : Dialogue simple avec titre et contenu</caption>
 * const dialog = new NDialog({
 *     headerTitle: 'Confirmation',
 *     headerBackButton: true,
 *     modal: true
 * });
 * dialog.getBodyTag()?.append(new NTag({ tagName: 'p', text: 'Voulez-vous continuer ?' }));
 *
 * @example <caption>Exemple 2 : Dialogue en mode plein écran</caption>
 * const dialog = new NDialog({ sizeMax: true, headerTitle: 'Édition' });
 * dialog.on('headerback', () => dialog.destroy());
 */
export class NDialog extends NFrame {

    /**
     * Indique que les instances `NDialog` s'affichent par défaut en mode flottant (`overlay`).
     * @type {boolean}
     */
    static overlay = true;

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #panelTag = null;
    #bodyTag = null;

    #headerTag = null;
    #headerBackButtonTag = null;
    #headerTitleTag = null;

    #footerTag = null;
    #footerBackButtonTag = null;
    #footerTitleTag = null;

    #modal = false;
    #sizeMax = false;

    #onHeaderBackHandler = null;
    #onFooterBackHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NDialog`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {boolean} [options.sizeMax=false] - Étend le dialogue en mode taille maximale.
     * @param {boolean} [options.modal=false] - Active le comportement modal.
     * @param {boolean} [options.header=false] - Affiche l'en-tête.
     * @param {string} [options.headerTitle] - Texte du titre d'en-tête (active automatiquement l'en-tête).
     * @param {boolean} [options.headerBackButton=false] - Affiche le bouton retour d'en-tête.
     * @param {boolean} [options.footer=false] - Affiche le pied de page.
     * @param {string} [options.footerTitle] - Texte du titre de pied de page (active automatiquement le pied de page).
     * @param {boolean} [options.footerBackButton=false] - Affiche le bouton retour de pied de page.
     *
     * @example <caption>Exemple 1 : Instanciation avec en-tête et pied de page</caption>
     * const dialog = new NDialog({
     *     headerTitle: 'Paramètres',
     *     footerTitle: 'v1.0',
     *     modal: true
     * });
     *
     * @example <caption>Exemple 2 : Instanciation minimale</caption>
     * const dialog = new NDialog();
     * dialog.getBodyTag()?.setText('Contenu du dialogue');
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            sizeMax = false,
            modal = false,
            header = false,
            headerTitle,
            headerBackButton = false,
            footer = false,
            footerTitle,
            footerBackButton = false,
            ...frameOpts
        } = opts;

        super({ overlay: true, ...frameOpts });

        this.addClass('n-dialog');
        this.#buildDom();

        if (sizeMax) {
            this.setSizeMaxMode(true);
        }
        if (modal) {
            this.setModal(true);
        }
        if (header || headerBackButton || (NStr.isString(headerTitle) && !NStr.isEmpty(headerTitle))) {
            this.enableHeader(true);
        }
        if (headerBackButton) {
            this.enableHeaderBackButton(true);
        }
        if (NStr.isString(headerTitle) && !NStr.isEmpty(headerTitle)) {
            this.enableHeaderTitle(true);
            this.setHeaderTitle(headerTitle);
        }
        if (footer || footerBackButton || (NStr.isString(footerTitle) && !NStr.isEmpty(footerTitle))) {
            this.enableFooter(true);
        }
        if (footerBackButton) {
            this.enableFooterBackButton(true);
        }
        if (NStr.isString(footerTitle) && !NStr.isEmpty(footerTitle)) {
            this.enableFooterTitle(true);
            this.setFooterTitle(footerTitle);
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit le conteneur principal (`n-dialog__panel`) et la zone de corps (`n-dialog__body`).
     * @private
     */
    #buildDom() {
        this.#panelTag = new NTag({
            tagName: 'div',
            classes: ['n-dialog__panel']
        });

        this.#bodyTag = new NTag({
            tagName: 'div',
            classes: ['n-dialog__body']
        });

        this.#panelTag.append(this.#bodyTag);
        this.append(this.#panelTag);
    }

    // =========================================================================
    // Méthodes publiques — Structure & Modes
    // =========================================================================

    /**
     * Retourne le conteneur interne du dialogue (`div.n-dialog__panel`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau</caption>
     * const panel = dialog.getPanelTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * dialog.getPanelTag()?.addClass('custom-dialog');
     */
    getPanelTag() {
        return this.#panelTag;
    }

    /**
     * Retourne le conteneur du corps principal (`div.n-dialog__body`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Ajouter du contenu dans le corps</caption>
     * dialog.getBodyTag()?.append(new NTag({ tagName: 'p', text: 'Bonjour' }));
     *
     * @example <caption>Exemple 2 : Vider le corps</caption>
     * dialog.getBodyTag()?.empty();
     */
    getBodyTag() {
        return this.#bodyTag;
    }

    /**
     * Active ou désactive le mode taille maximale (`n-dialog--size-max`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer le mode maximal.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en plein écran</caption>
     * dialog.setSizeMaxMode(true);
     *
     * @example <caption>Exemple 2 : Revenir à la taille standard</caption>
     * dialog.setSizeMaxMode(false);
     */
    setSizeMaxMode(enabled = true) {
        this.#sizeMax = Boolean(enabled);
        if (this.#sizeMax) {
            this.addClass('n-dialog--size-max');
        } else {
            this.removeClass('n-dialog--size-max');
        }
        return this;
    }

    /**
     * Indique si le mode taille maximale est actif.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le mode</caption>
     * console.log(dialog.isSizeMaxMode());
     *
     * @example <caption>Exemple 2 : Vérifier après setSizeMaxMode</caption>
     * dialog.setSizeMaxMode(true);
     * console.log(dialog.isSizeMaxMode()); // true
     */
    isSizeMaxMode() {
        return this.#sizeMax;
    }

    /**
     * Active ou désactive le mode modal (`n-dialog--modal`).
     *
     * @param {boolean} [isModal=true] - `true` pour activer le mode modal.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rendre le dialogue modal</caption>
     * dialog.setModal(true);
     *
     * @example <caption>Exemple 2 : Désactiver le mode modal</caption>
     * dialog.setModal(false);
     */
    setModal(isModal = true) {
        this.#modal = Boolean(isModal);
        if (this.#modal) {
            this.addClass('n-dialog--modal');
            this.setAttr('aria-modal', 'true');
        } else {
            this.removeClass('n-dialog--modal');
            this.removeAttr('aria-modal');
        }
        return this;
    }

    /**
     * Indique si le dialogue est en mode modal.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état modal</caption>
     * console.log(dialog.isModal());
     *
     * @example <caption>Exemple 2 : Vérifier après setModal</caption>
     * dialog.setModal(true);
     * console.log(dialog.isModal()); // true
     */
    isModal() {
        return this.#modal;
    }

    // =========================================================================
    // Méthodes publiques — En-tête
    // =========================================================================

    /**
     * Crée ou affiche/masque l'en-tête du dialogue (`div.n-dialog__header`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher l'en-tête, `false` pour le masquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'en-tête</caption>
     * dialog.enableHeader(true);
     *
     * @example <caption>Exemple 2 : Masquer l'en-tête</caption>
     * dialog.enableHeader(false);
     */
    enableHeader(enabled = true) {
        if (enabled) {
            if (!this.#headerTag && this.#panelTag) {
                this.#headerTag = new NTag({
                    tagName: 'div',
                    classes: ['n-dialog__header']
                });
                this.#panelTag.prepend(this.#headerTag);
            } else {
                this.#headerTag?.show();
            }
        } else {
            this.#headerTag?.hide();
        }
        return this;
    }

    /**
     * Retourne le conteneur de l'en-tête (`div.n-dialog__header`), ou `null` s'il n'a pas été activé.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'en-tête</caption>
     * const header = dialog.enableHeader(true).getHeaderTag();
     *
     * @example <caption>Exemple 2 : Ajouter un bouton à droite de l'en-tête</caption>
     * dialog.getHeaderTag()?.append(closeBtn);
     */
    getHeaderTag() {
        return this.#headerTag;
    }

    /**
     * Crée ou affiche/masque le bouton retour de l'en-tête.
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher le bouton retour</caption>
     * dialog.enableHeaderBackButton(true);
     *
     * @example <caption>Exemple 2 : Masquer le bouton retour</caption>
     * dialog.enableHeaderBackButton(false);
     */
    enableHeaderBackButton(enabled = true) {
        if (enabled) {
            if (!this.#headerBackButtonTag) {
                this.enableHeader(true);
                const btn = new NButton({
                    classes: ['n-dialog__header-back'],
                    text: '←',
                    attrs: { 'aria-label': 'Retour' }
                });
                this.#onHeaderBackHandler = (e) => this.onHeaderBackButton(e);
                btn.on('click', this.#onHeaderBackHandler);
                this.#headerTag?.prepend(btn);
                this.#headerBackButtonTag = btn;
            } else {
                this.#headerBackButtonTag.show();
            }
        } else {
            this.#headerBackButtonTag?.hide();
        }
        return this;
    }

    /**
     * Retourne le bouton retour de l'en-tête (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton retour</caption>
     * const btn = dialog.enableHeaderBackButton(true).getHeaderBackButtonTag();
     *
     * @example <caption>Exemple 2 : Modifier son libellé</caption>
     * dialog.getHeaderBackButtonTag()?.setText('Fermer');
     */
    getHeaderBackButtonTag() {
        return this.#headerBackButtonTag;
    }

    /**
     * Gestionnaire appelé lors du clic sur le bouton retour d'en-tête ; émet `headerback`.
     *
     * @param {Event} [event] - Événement DOM d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter headerback</caption>
     * dialog.on('headerback', () => console.log('Retour en-tête'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * dialog.onHeaderBackButton();
     */
    onHeaderBackButton(event) {
        this.emit('headerback', { dialog: this, event: event ?? null });
        return this;
    }

    /**
     * Crée ou affiche/masque le titre de l'en-tête (`span.n-dialog__header-title`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer puis définir le titre</caption>
     * dialog.enableHeaderTitle(true).setHeaderTitle('Détails');
     *
     * @example <caption>Exemple 2 : Masquer le titre</caption>
     * dialog.enableHeaderTitle(false);
     */
    enableHeaderTitle(enabled = true) {
        if (enabled) {
            if (!this.#headerTitleTag) {
                this.enableHeader(true);
                this.#headerTitleTag = new NTag({
                    tagName: 'span',
                    classes: ['n-dialog__header-title']
                });
                this.#headerTag?.append(this.#headerTitleTag);
            } else {
                this.#headerTitleTag.show();
            }
        } else {
            this.#headerTitleTag?.hide();
        }
        return this;
    }

    /**
     * Retourne la balise du titre d'en-tête (`span.n-dialog__header-title`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au titre d'en-tête</caption>
     * const titleTag = dialog.enableHeaderTitle(true).getHeaderTitleTag();
     *
     * @example <caption>Exemple 2 : Traduire le titre</caption>
     * dialog.getHeaderTitleTag()?.setTextId('dialog.title');
     */
    getHeaderTitleTag() {
        return this.#headerTitleTag;
    }

    /**
     * Définit le texte du titre d'en-tête.
     *
     * @param {string} text - Texte du titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un titre</caption>
     * dialog.enableHeaderTitle(true).setHeaderTitle('Mon dialogue');
     *
     * @example <caption>Exemple 2 : Mettre à jour le titre</caption>
     * dialog.setHeaderTitle('Nouveau titre');
     */
    setHeaderTitle(text) {
        this.#headerTitleTag?.setText(text);
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Pied de page
    // =========================================================================

    /**
     * Crée ou affiche/masque le pied de page du dialogue (`div.n-dialog__footer`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le pied de page.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le pied de page</caption>
     * dialog.enableFooter(true);
     *
     * @example <caption>Exemple 2 : Masquer le pied de page</caption>
     * dialog.enableFooter(false);
     */
    enableFooter(enabled = true) {
        if (enabled) {
            if (!this.#footerTag && this.#panelTag) {
                this.#footerTag = new NTag({
                    tagName: 'div',
                    classes: ['n-dialog__footer']
                });
                this.#panelTag.append(this.#footerTag);
            } else {
                this.#footerTag?.show();
            }
        } else {
            this.#footerTag?.hide();
        }
        return this;
    }

    /**
     * Retourne le conteneur du pied de page (`div.n-dialog__footer`), ou `null` s'il n'a pas été activé.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au pied de page</caption>
     * const footer = dialog.enableFooter(true).getFooterTag();
     *
     * @example <caption>Exemple 2 : Ajouter un bouton d'action</caption>
     * dialog.getFooterTag()?.append(okBtn);
     */
    getFooterTag() {
        return this.#footerTag;
    }

    /**
     * Crée ou affiche/masque le bouton retour du pied de page.
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher le bouton retour en pied</caption>
     * dialog.enableFooterBackButton(true);
     *
     * @example <caption>Exemple 2 : Masquer le bouton retour en pied</caption>
     * dialog.enableFooterBackButton(false);
     */
    enableFooterBackButton(enabled = true) {
        if (enabled) {
            if (!this.#footerBackButtonTag) {
                this.enableFooter(true);
                const btn = new NButton({
                    classes: ['n-dialog__footer-back'],
                    text: '←',
                    attrs: { 'aria-label': 'Retour' }
                });
                this.#onFooterBackHandler = (e) => this.onFooterBackButton(e);
                btn.on('click', this.#onFooterBackHandler);
                this.#footerTag?.prepend(btn);
                this.#footerBackButtonTag = btn;
            } else {
                this.#footerBackButtonTag.show();
            }
        } else {
            this.#footerBackButtonTag?.hide();
        }
        return this;
    }

    /**
     * Retourne le bouton retour du pied de page (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Récupérer le bouton retour du pied</caption>
     * const btn = dialog.enableFooterBackButton(true).getFooterBackButtonTag();
     *
     * @example <caption>Exemple 2 : Modifier son libellé</caption>
     * dialog.getFooterBackButtonTag()?.setText('Annuler');
     */
    getFooterBackButtonTag() {
        return this.#footerBackButtonTag;
    }

    /**
     * Gestionnaire appelé lors du clic sur le bouton retour du pied de page ; émet `footerback`.
     *
     * @param {Event} [event] - Événement DOM d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter footerback</caption>
     * dialog.on('footerback', () => console.log('Retour pied de page'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * dialog.onFooterBackButton();
     */
    onFooterBackButton(event) {
        this.emit('footerback', { dialog: this, event: event ?? null });
        return this;
    }

    /**
     * Crée ou affiche/masque le titre du pied de page (`span.n-dialog__footer-title`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer puis définir le titre de pied</caption>
     * dialog.enableFooterTitle(true).setFooterTitle('Étape 1/3');
     *
     * @example <caption>Exemple 2 : Masquer le titre de pied</caption>
     * dialog.enableFooterTitle(false);
     */
    enableFooterTitle(enabled = true) {
        if (enabled) {
            if (!this.#footerTitleTag) {
                this.enableFooter(true);
                this.#footerTitleTag = new NTag({
                    tagName: 'span',
                    classes: ['n-dialog__footer-title']
                });
                this.#footerTag?.append(this.#footerTitleTag);
            } else {
                this.#footerTitleTag.show();
            }
        } else {
            this.#footerTitleTag?.hide();
        }
        return this;
    }

    /**
     * Retourne la balise du titre de pied de page (`span.n-dialog__footer-title`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au titre de pied</caption>
     * const titleTag = dialog.enableFooterTitle(true).getFooterTitleTag();
     *
     * @example <caption>Exemple 2 : Lire son texte</caption>
     * console.log(dialog.getFooterTitleTag()?.text);
     */
    getFooterTitleTag() {
        return this.#footerTitleTag;
    }

    /**
     * Définit le texte du titre de pied de page.
     *
     * @param {string} text - Texte du pied de page.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte de pied</caption>
     * dialog.enableFooterTitle(true).setFooterTitle('Prêt');
     *
     * @example <caption>Exemple 2 : Mettre à jour le texte</caption>
     * dialog.setFooterTitle('Enregistré');
     */
    setFooterTitle(text) {
        this.#footerTitleTag?.setText(text);
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs internes et références puis détruit le dialogue.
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
        if (this.#headerBackButtonTag && this.#onHeaderBackHandler) {
            this.#headerBackButtonTag.off('click', this.#onHeaderBackHandler);
        }
        if (this.#footerBackButtonTag && this.#onFooterBackHandler) {
            this.#footerBackButtonTag.off('click', this.#onFooterBackHandler);
        }
        this.#onHeaderBackHandler = null;
        this.#onFooterBackHandler = null;

        this.#panelTag = null;
        this.#bodyTag = null;
        this.#headerTag = null;
        this.#headerBackButtonTag = null;
        this.#headerTitleTag = null;
        this.#footerTag = null;
        this.#footerBackButtonTag = null;
        this.#footerTitleTag = null;

        super.destroy();
    }
}

export default NDialog;
