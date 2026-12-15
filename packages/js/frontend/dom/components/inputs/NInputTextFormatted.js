/**
 * @file NInputTextFormatted.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputTextFormatted
 * @description Composant éditeur de texte riche (`contenteditable`) avec barre d'outils de formatage héritant de `NInput`.
 * @see NInput
 * @see NEditTag
 * @see NButton
 * @see NPopup
 * @see NDialog
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NPopup } from '../panels/NPopup.js';
import { NDialog } from '../frames/NDialog.js';
import { NInput } from './NInput.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputTextFormatted
 * @extends NInput
 * @classdesc Éditeur de texte enrichi basé sur un `NEditTag` (`contenteditable="true"`), doté d'une barre d'outils de formatage (gras, italique, souligné, lien, listes à puces/numérotées et alignement via `NPopup`).
 *
 * @see NInput
 * @see NEditTag
 * @see NPopup
 * @see NDialog
 *
 * @example <caption>Exemple 1 : Éditeur de texte riche simple</caption>
 * const editor = NInputTextFormatted.create({
 *     label: 'Contenu',
 *     placeholder: 'Rédigez votre texte...'
 * });
 *
 * @example <caption>Exemple 2 : Éditeur initialisé avec du HTML</caption>
 * const article = NInputTextFormatted.create({
 *     label: 'Description',
 *     value: '<p><strong>Bonjour</strong> NLib</p>'
 * });
 */
export class NInputTextFormatted extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #toolbarTag = null;
    #toolbarLeftTag = null;
    #dividerTag = null;
    #btnBold = null;
    #btnItalic = null;
    #btnUnderline = null;
    #btnLink = null;
    #btnBulletList = null;
    #btnOrderedList = null;
    #btnAlign = null;
    #alignPopup = null;
    #linkDialog = null;
    #savedRange = null;
    #isSyncing = false;
    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputTextFormatted` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const editor = NInputTextFormatted.create({ label: 'Message' });
     *
     * @example <caption>Exemple 2 : Instanciation avec valeur HTML initiale</caption>
     * const editor = NInputTextFormatted.create({ label: 'Note', value: '<b>Important</b>' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise l'éditeur de texte enrichi et sa barre d'outils.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const editor = NInputTextFormatted.create({ label: 'Message' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomFormattedInput extends NInputTextFormatted {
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
            placeholder,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: true,
            inputTagName: 'div',
            ...inputOpts
        });

        this.addClass('n-inputtextformatted');

        const editor = this.getInputTag();
        if (editor) {
            editor.addClass('n-inputtextformatted__editor');
            editor.setAttr('contenteditable', 'true');
            editor.setAttr('spellcheck', 'true');
            editor.setAttr('role', 'textbox');
            editor.setAttr('aria-multiline', 'true');

            const onKeyUp = () => this.updateToolbarState();
            const onMouseUp = () => this.updateToolbarState();
            editor.on('keyup', onKeyUp);
            editor.on('mouseup', onMouseUp);
            this.#cleanupFns.push(
                () => editor.off('keyup', onKeyUp),
                () => editor.off('mouseup', onMouseUp)
            );
        }

        this.#initToolbar();

        if (placeholder !== undefined) {
            this.setPlaceholder(placeholder);
        }
        if (this.isDisabled()) {
            this.setDisabled(true);
        }
        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #initToolbar() {
        const styleBox = this.getStyleContainerTag();
        if (!styleBox) return;

        this.#dividerTag = NTag.create({
            tagName: 'div',
            classes: ['n-inputtextformatted__divider']
        });
        styleBox.append(this.#dividerTag);

        this.#toolbarTag = NTag.create({
            tagName: 'div',
            classes: ['n-inputtextformatted__toolbar']
        });
        styleBox.append(this.#toolbarTag);

        this.#toolbarLeftTag = NTag.create({
            tagName: 'div',
            classes: ['n-inputtextformatted__toolbar-left']
        });
        this.#toolbarTag.append(this.#toolbarLeftTag);

        this.#btnBold = this.createToolButton('B', 'Gras (Ctrl+B)', () => this.execFormat('bold'));
        this.#btnBold.addClass('n-inputtextformatted__btn-bold');
        this.#toolbarLeftTag.append(this.#btnBold);

        this.#btnItalic = this.createToolButton('I', 'Italique (Ctrl+I)', () => this.execFormat('italic'));
        this.#btnItalic.addClass('n-inputtextformatted__btn-italic');
        this.#toolbarLeftTag.append(this.#btnItalic);

        this.#btnUnderline = this.createToolButton('U', 'Souligné (Ctrl+U)', () => this.execFormat('underline'));
        this.#btnUnderline.addClass('n-inputtextformatted__btn-underline');
        this.#toolbarLeftTag.append(this.#btnUnderline);

        this.#toolbarLeftTag.append(this.createSeparator());

        this.#btnLink = this.createToolButton('', 'Insérer un lien', () => this.promptLink());
        this.#btnLink.addClass('n-inputtextformatted__btn-link');
        if (this.#btnLink.element) {
            this.#btnLink.element.innerHTML = `
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                </svg>
            `;
        }
        this.#toolbarLeftTag.append(this.#btnLink);

        this.#toolbarLeftTag.append(this.createSeparator());

        this.#btnBulletList = this.createToolButton('', 'Liste à puces', () => this.execFormat('insertUnorderedList'));
        this.#btnBulletList.addClass('n-inputtextformatted__btn-bullet');
        if (this.#btnBulletList.element) {
            this.#btnBulletList.element.innerHTML = `
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="8" y1="6" x2="21" y2="6"></line>
                    <line x1="8" y1="12" x2="21" y2="12"></line>
                    <line x1="8" y1="18" x2="21" y2="18"></line>
                    <circle cx="3.5" cy="6" r="1.5" fill="currentColor"></circle>
                    <circle cx="3.5" cy="12" r="1.5" fill="currentColor"></circle>
                    <circle cx="3.5" cy="18" r="1.5" fill="currentColor"></circle>
                </svg>
            `;
        }
        this.#toolbarLeftTag.append(this.#btnBulletList);

        this.#btnOrderedList = this.createToolButton('', 'Liste numérotée', () => this.execFormat('insertOrderedList'));
        this.#btnOrderedList.addClass('n-inputtextformatted__btn-ordered');
        if (this.#btnOrderedList.element) {
            this.#btnOrderedList.element.innerHTML = `
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="10" y1="6" x2="21" y2="6"></line>
                    <line x1="10" y1="12" x2="21" y2="12"></line>
                    <line x1="10" y1="18" x2="21" y2="18"></line>
                    <text x="1" y="8" font-size="7" font-weight="bold" fill="currentColor">1</text>
                    <text x="1" y="14" font-size="7" font-weight="bold" fill="currentColor">2</text>
                    <text x="1" y="20" font-size="7" font-weight="bold" fill="currentColor">3</text>
                </svg>
            `;
        }
        this.#toolbarLeftTag.append(this.#btnOrderedList);

        this.#btnAlign = this.createToolButton('', 'Alignement du texte', () => this.toggleAlignPopup());
        this.#btnAlign.addClass('n-inputtextformatted__btn-align');
        if (this.#btnAlign.element) {
            this.#btnAlign.element.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="3" y1="6" x2="21" y2="6"></line>
                    <line x1="3" y1="12" x2="15" y2="12"></line>
                    <line x1="3" y1="18" x2="18" y2="18"></line>
                </svg>
                <svg class="n-inputtextformatted__align-arrow" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
            `;
        }
        this.#toolbarLeftTag.append(this.#btnAlign);
    }

    #getToolbarButtons() {
        return [
            this.#btnBold,
            this.#btnItalic,
            this.#btnUnderline,
            this.#btnLink,
            this.#btnBulletList,
            this.#btnOrderedList,
            this.#btnAlign
        ];
    }

    // =========================================================================
    // Méthodes publiques — Synchronisation & Valeurs
    // =========================================================================

    /**
     * Synchronise la valeur métier avec le contenu HTML de l'éditeur lors d'une saisie.
     *
     * @param {*} value - Valeur HTML brute.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour depuis le DOM</caption>
     * editor.onInputValueChange();
     *
     * @example <caption>Exemple 2 : Normaliser un saut de ligne vide</caption>
     * editor.getInputTag().element.innerHTML = '<br>';
     * editor.onInputValueChange();
     * console.log(editor.getValue()); // ''
     */
    onInputValueChange(value) {
        const editorEl = this.getInputTag()?.element;
        let html = editorEl ? editorEl.innerHTML : (value ?? '');
        if (NStr.equals(html, '<br>')) {
            html = '';
            if (editorEl) editorEl.innerHTML = '';
        }
        super.onInputValueChange(html);
        if (!this.#isSyncing) {
            const current = this.getValue();
            if ((html || current) && html !== current) {
                this.#isSyncing = true;
                this.setValue(html);
                this.#isSyncing = false;
            }
        }
        this.updateToolbarState();
        return this;
    }

    /**
     * Synchronise le contenu HTML de l'éditeur lorsqu'une modification provient de `setValue()`.
     *
     * @param {*} value - Nouvelle valeur HTML.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer du HTML via setValue</caption>
     * editor.setValue('<p>Texte en <b>gras</b></p>');
     *
     * @example <caption>Exemple 2 : Appeler onValueChange directement</caption>
     * editor.onValueChange('<i>Italique</i>');
     */
    onValueChange(value) {
        super.onValueChange(value);
        if (this.#isSyncing) {
            this.updateToolbarState();
            return this;
        }
        let nextHtml = value === null || value === undefined ? '' : String(value);
        if (NStr.equals(nextHtml, '<br>')) {
            nextHtml = '';
        }
        const editorEl = this.getInputTag()?.element;
        const currentHtml = editorEl ? editorEl.innerHTML : '';
        if ((nextHtml || currentHtml) && nextHtml !== currentHtml) {
            this.#isSyncing = true;
            if (editorEl) {
                editorEl.innerHTML = nextHtml;
            }
            this.onInputValueChange(nextHtml);
            this.#isSyncing = false;
        }
        this.updateToolbarState();
        return this;
    }

    /**
     * Retourne le texte brut sans balises HTML contenu dans l'éditeur.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Extraire le texte brut</caption>
     * editor.setValue('<p>Bonjour <b>NLib</b></p>');
     * console.log(editor.getTextValue());
     *
     * @example <caption>Exemple 2 : Éditeur vide</caption>
     * editor.setValue('');
     * console.log(editor.getTextValue()); // ''
     */
    getTextValue() {
        const el = this.getInputTag()?.element;
        return el?.innerText ?? el?.textContent ?? '';
    }

    /**
     * Définit le texte indicatif (`data-placeholder`) sur la zone d'édition.
     *
     * @param {string} hint - Texte indicatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le placeholder</caption>
     * editor.setPlaceholder('Saisissez votre texte...');
     *
     * @example <caption>Exemple 2 : Modifier le placeholder</caption>
     * editor.setPlaceholder('Commentaire détaillé');
     */
    setPlaceholder(hint) {
        this.getInputTag()?.setAttr('data-placeholder', hint ?? '');
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Barre d'outils & Formatage
    // =========================================================================

    /**
     * Crée un bouton d'outil de la barre de formatage.
     *
     * @param {string} text - Texte affiché dans le bouton.
     * @param {string} title - Info-bulle et libellé d'accessibilité (`title`, `aria-label`).
     * @param {Function} [onClick] - Callback exécuté lors du clic.
     * @returns {NButton}
     *
     * @example <caption>Exemple 1 : Créer un bouton personnalisé</caption>
     * const btn = editor.createToolButton('H1', 'Titre 1', () => editor.execFormat('formatBlock', 'H1'));
     *
     * @example <caption>Exemple 2 : Créer un bouton avec info-bulle</caption>
     * const clearBtn = editor.createToolButton('Tx', 'Effacer le format', () => editor.execFormat('removeFormat'));
     */
    createToolButton(text, title, onClick) {
        const btn = NButton.create({
            classes: ['n-inputtextformatted__tool-btn'],
            text: text || ''
        });
        if (title) {
            btn.setAttr('title', title);
            btn.setAttr('aria-label', title);
        }

        const onMouseDown = (e) => {
            e.preventDefault();
        };
        const onClickHandler = (e) => {
            if (!this.isEnabled()) return;
            if (typeof onClick === 'function') {
                onClick(e);
            }
            this.updateToolbarState();
        };

        btn.on('mousedown', onMouseDown);
        btn.on('click', onClickHandler);
        this.#cleanupFns.push(
            () => btn.off('mousedown', onMouseDown),
            () => btn.off('click', onClickHandler)
        );

        return btn;
    }

    /**
     * Crée un séparateur vertical pour la barre d'outils.
     *
     * @returns {NTag}
     *
     * @example <caption>Exemple 1 : Ajouter un séparateur</caption>
     * const sep = editor.createSeparator();
     *
     * @example <caption>Exemple 2 : Inspecter la classe CSS</caption>
     * console.log(editor.createSeparator().hasClass('n-inputtextformatted__separator')); // true
     */
    createSeparator() {
        return NTag.create({
            tagName: 'div',
            classes: ['n-inputtextformatted__separator']
        });
    }

    /**
     * Exécute une commande de formatage sur la sélection courante puis synchronise la valeur.
     *
     * @param {string} command - Nom de la commande (`bold`, `italic`, `createLink`, etc.).
     * @param {string|null} [value=null] - Argument optionnel de la commande.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre en gras</caption>
     * editor.execFormat('bold');
     *
     * @example <caption>Exemple 2 : Insérer un lien</caption>
     * editor.execFormat('createLink', 'https://example.com');
     */
    execFormat(command, value = null) {
        const editorEl = this.getInputTag()?.element;
        editorEl?.focus?.();
        if (typeof document.execCommand === 'function') {
            document.execCommand(command, false, value);
        }
        const html = editorEl ? editorEl.innerHTML : '';
        this.setValue(html);
        this.updateToolbarState();
        return this;
    }

    /**
     * Met à jour l'état visuel actif des boutons de formatage selon la sélection courante.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir l'état de la barre</caption>
     * editor.updateToolbarState();
     *
     * @example <caption>Exemple 2 : Chaîner après formatage</caption>
     * editor.execFormat('italic').updateToolbarState();
     */
    updateToolbarState() {
        try {
            if (typeof document.queryCommandState === 'function') {
                this.setButtonActive(this.#btnBold, document.queryCommandState('bold'));
                this.setButtonActive(this.#btnItalic, document.queryCommandState('italic'));
                this.setButtonActive(this.#btnUnderline, document.queryCommandState('underline'));
                this.setButtonActive(this.#btnBulletList, document.queryCommandState('insertUnorderedList'));
                this.setButtonActive(this.#btnOrderedList, document.queryCommandState('insertOrderedList'));
            }
        } catch {
            // queryCommandState peut échouer si l'élément est hors document
        }
        return this;
    }

    /**
     * Active ou désactive l'état visuel d'un bouton de la barre d'outils.
     *
     * @param {NButton|null} btnTag - Bouton cible.
     * @param {boolean} active - `true` pour marquer comme actif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer un bouton</caption>
     * editor.setButtonActive(editor.getToolbarButtons()[0], true);
     *
     * @example <caption>Exemple 2 : Désactiver un bouton</caption>
     * editor.setButtonActive(editor.getToolbarButtons()[0], false);
     */
    setButtonActive(btnTag, active) {
        if (!btnTag) return this;
        btnTag.toggleClass('n-inputtextformatted__tool-btn--active', Boolean(active));
        return this;
    }

    /**
     * Retourne la liste des boutons de la barre d'outils.
     *
     * @returns {NButton[]}
     *
     * @example <caption>Exemple 1 : Lister les boutons</caption>
     * console.log(editor.getToolbarButtons().length); // 7
     *
     * @example <caption>Exemple 2 : Accéder au bouton Gras</caption>
     * const boldBtn = editor.getToolbarButtons()[0];
     */
    getToolbarButtons() {
        return this.#getToolbarButtons().filter(Boolean);
    }

    /**
     * Ouvre un dialogue `NDialog` permettant de saisir l'URL d'un lien et de l'appliquer à la sélection sauvegardée.
     *
     * @returns {NDialog|null} Dialogue créé ou `null` si aucune sélection n'est active.
     *
     * @example <caption>Exemple 1 : Ouvrir le dialogue de lien</caption>
     * const dialog = editor.promptLink();
     *
     * @example <caption>Exemple 2 : Fermer un dialogue ouvert</caption>
     * const dialog = editor.promptLink();
     * dialog?.destroy();
     */
    promptLink() {
        const selection = typeof window !== 'undefined' ? window.getSelection?.() : null;
        this.#savedRange = (selection && selection.rangeCount > 0) ? selection.getRangeAt(0) : null;
        if (!this.#savedRange) {
            return null;
        }

        if (this.#linkDialog) {
            this.#linkDialog.show();
            return this.#linkDialog;
        }

        const dialog = NDialog.create({
            classes: ['n-inputtextformatted__link-dialog']
        });
        dialog.init();
        dialog.enableHeader(true)
            .enableHeaderTitle(true)
            .setHeaderTitle('Lien')
            .enableHeaderBackButton(true)
            .setModal(true);

        const inpUrl = NInputText.create({
            classes: ['n-inputtextformatted__link-input'],
            inputType: 'url',
            value: 'https://'
        });
        dialog.getBodyTag()?.append(inpUrl);

        const actions = NTag.create({
            tagName: 'div',
            classes: ['n-inputtextformatted__link-actions']
        });
        dialog.getBodyTag()?.append(actions);

        const btnCancel = NButton.create({
            classes: ['n-inputtextformatted__link-cancel'],
            text: 'Annuler'
        });
        const btnConfirm = NButton.create({
            classes: ['n-inputtextformatted__link-confirm'],
            text: 'Valider'
        });
        actions.append(btnCancel, btnConfirm);

        const closeDialog = () => {
            dialog.hide();
        };

        const applyLink = () => {
            let url = NStr.trim(String(inpUrl.getValue() ?? ''));
            if (url && !NStr.equals(url, 'https://')) {
                if (
                    !NStr.startsWith(url, 'http://')
                    && !NStr.startsWith(url, 'https://')
                    && !NStr.startsWith(url, 'mailto:')
                ) {
                    url = `https://${url}`;
                }

                if (this.#savedRange && typeof window !== 'undefined') {
                    const sel = window.getSelection?.();
                    if (sel) {
                        sel.removeAllRanges();
                        sel.addRange(this.#savedRange);
                    }
                }
                this.execFormat('createLink', url);
            }
            closeDialog();
        };

        dialog.on('headerback', closeDialog);
        btnCancel.on('click', closeDialog);
        btnConfirm.on('click', applyLink);
        this.#cleanupFns.push(
            () => dialog.off('headerback', closeDialog),
            () => btnCancel.off('click', closeDialog),
            () => btnConfirm.off('click', applyLink)
        );

        this.#linkDialog = dialog;
        dialog.show();
        inpUrl.requestFocus();
        return dialog;
    }

    /**
     * Ouvre ou ferme le menu contextuel `NPopup` d'alignement du texte.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher ou masquer le menu d'alignement</caption>
     * editor.toggleAlignPopup();
     *
     * @example <caption>Exemple 2 : Basculer deux fois</caption>
     * editor.toggleAlignPopup().toggleAlignPopup();
     */
    toggleAlignPopup() {
        if (!this.#alignPopup) {
            const popup = NPopup.create({
                classes: ['n-inputtextformatted__align-popup'],
                indexedTag: this.#btnAlign,
                floatPositionX: 'leftright',
                floatPositionY: 'topbottom',
                floatWidth: 'auto',
                floatHeight: 'auto'
            });

            const alignments = [
                { cmd: 'justifyLeft', label: 'Aligner à gauche' },
                { cmd: 'justifyCenter', label: 'Centrer' },
                { cmd: 'justifyRight', label: 'Aligner à droite' },
                { cmd: 'justifyFull', label: 'Justifier' }
            ];

            for (const item of alignments) {
                const btn = NButton.create({
                    classes: ['n-inputtextformatted__align-item'],
                    text: item.label
                });
                const onAlignClick = () => {
                    popup.hide();
                    this.execFormat(item.cmd);
                };
                btn.on('click', onAlignClick);
                this.#cleanupFns.push(() => btn.off('click', onAlignClick));
                popup.append(btn);
            }

            this.#alignPopup = popup;
        }

        if (this.#alignPopup.isShow()) {
            this.#alignPopup.hide();
        } else {
            this.#alignPopup.show();
        }
        return this;
    }

    /**
     * Désactive ou réactive la zone d'édition et les boutons de la barre d'outils.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver l'éditeur</caption>
     * editor.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver l'éditeur</caption>
     * editor.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        const flag = this.isDisabled();
        const editor = this.getInputTag();
        if (editor) {
            editor.setAttr('contenteditable', flag ? 'false' : 'true');
        }
        for (const btn of this.#getToolbarButtons()) {
            btn?.setDisabled(flag);
        }
        return this;
    }

    /**
     * Nettoie les écouteurs, popups et dialogues puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'éditeur</caption>
     * editor.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * editor.destroy();
     */
    destroy() {
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        this.#alignPopup?.destroy();
        this.#linkDialog?.destroy();
        this.#alignPopup = null;
        this.#linkDialog = null;
        this.#savedRange = null;
        for (const btn of this.#getToolbarButtons()) {
            btn?.destroy();
        }
        this.#btnBold = null;
        this.#btnItalic = null;
        this.#btnUnderline = null;
        this.#btnLink = null;
        this.#btnBulletList = null;
        this.#btnOrderedList = null;
        this.#btnAlign = null;
        this.#toolbarLeftTag = null;
        this.#toolbarTag = null;
        this.#dividerTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputTextFormatted`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputTextFormatted} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const editor = NInputTextFormatted.create({ label: 'Message' });
     *
     * @example <caption>Exemple 2 : Création avec contenu initial</caption>
     * const editor = NInputTextFormatted.create({ label: 'Note', value: '<p>Texte</p>' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputTextFormatted;
