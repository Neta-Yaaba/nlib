/**
 * @file NSignaturePad.js
 * @module @nlib/js-frontend/dom/components/panels/NSignaturePad
 * @description Panneau de création et d'édition de signature manuscrite (dessin sur canvas, saisie calligraphique ou import d'image).
 * @see NTag
 * @see NButton
 * @see NEditText
 * @see NImage
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NEditText } from '../../elements/NEditText.js';
import { NImage } from '../../elements/NImage.js';

/**
 * @class NSignaturePad
 * @extends NTag
 * @classdesc Panneau complet de capture de signature proposant trois modes : dessin libre sur canvas, saisie typographique calligraphique et téléversement d'image.
 *
 * @see NTag
 * @see NButton
 * @see NEditText
 * @see NImage
 *
 * @example <caption>Exemple 1 : Création d'un panneau de signature</caption>
 * const pad = NSignaturePad.create();
 * pad.on('confirm', (ev) => {
 *     console.log(ev.detail.mode, ev.detail.value);
 * });
 *
 * @example <caption>Exemple 2 : Initialisation en mode saisie avec couleur bleue</caption>
 * const pad = NSignaturePad.create({
 *     mode: NSignaturePad.MODES.TYPE,
 *     color: '#1d4ed8',
 *     font: 'Great Vibes'
 * });
 */
export class NSignaturePad extends NTag {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Modes disponibles pour la capture de signature.
     * @type {{ DRAW: 'draw', TYPE: 'type', UPLOAD: 'upload' }}
     */
    static MODES = Object.freeze({
        DRAW: 'draw',
        TYPE: 'type',
        UPLOAD: 'upload'
    });

    /**
     * Palette de couleurs proposée par défaut.
     * @type {ReadonlyArray<{ id: string, label: string, color: string }>}
     */
    static COLORS = Object.freeze([
        { id: 'black', label: 'Noir', color: '#111827' },
        { id: 'blue', label: 'Bleu', color: '#1d4ed8' },
        { id: 'red', label: 'Rouge', color: '#dc2626' }
    ]);

    /**
     * Liste des polices calligraphiques proposées pour le mode saisie.
     * @type {ReadonlyArray<{ id: string, label: string, font: string }>}
     */
    static FONTS = Object.freeze([
        { id: 'default', label: 'Cursive', font: 'Cursive' },
        { id: 'dancing', label: 'Dancing Script', font: 'Dancing Script' },
        { id: 'caveat', label: 'Caveat', font: 'Caveat' },
        { id: 'greatvibes', label: 'Great Vibes', font: 'Great Vibes' },
        { id: 'alexbrush', label: 'Alex Brush', font: 'Alex Brush' },
        { id: 'pacifico', label: 'Pacifico', font: 'Pacifico' },
        { id: 'satisfy', label: 'Satisfy', font: 'Satisfy' },
        { id: 'parisienne', label: 'Parisienne', font: 'Parisienne' }
    ]);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #mode = NSignaturePad.MODES.DRAW;
    #currentColor = NSignaturePad.COLORS[0].color;
    #currentFont = NSignaturePad.FONTS[0].font;
    #colors = NSignaturePad.COLORS;
    #fonts = NSignaturePad.FONTS;
    #labels = {
        draw: 'Dessiner',
        type: 'Taper',
        upload: 'Télécharger',
        clear: 'Effacer',
        font: 'Aa Police de caractères',
        confirm: 'Valider',
        uploadDesc: 'Faites glisser et déposez votre image ici ou cliquez pour la télécharger.',
        uploadBtn: "Télécharger l'image",
        placeholder: 'Votre signature',
        removeImage: "Supprimer l'image"
    };

    #isDrawing = false;
    #paths = [];
    #currentPath = null;
    #uploadedImageUrl = null;

    #tabDraw = null;
    #tabType = null;
    #tabUpload = null;
    #viewDraw = null;
    #viewType = null;
    #viewUpload = null;
    #canvasTag = null;
    #ctx = null;
    #typeInput = null;
    #uploadText = null;
    #btnUpload = null;
    #fileInput = null;
    #previewContainer = null;
    #previewImg = null;
    #btnRemovePreview = null;
    #colorsTag = null;
    #colorButtons = [];
    #btnClear = null;
    #fontContainer = null;
    #btnFont = null;
    #fontDropdown = null;
    #btnConfirm = null;

    #resizeObserver = null;
    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NSignaturePad`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création standard</caption>
     * const pad = NSignaturePad.create();
     *
     * @example <caption>Exemple 2 : Création avec valeur initiale</caption>
     * const pad = NSignaturePad.create({ value: 'data:image/png;base64,...' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le panneau de signature, construit ses vues et applique les options.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {'draw'|'type'|'upload'} [options.mode='draw'] - Mode initial actif.
     * @param {string} [options.color] - Couleur initiale du tracé ou du texte.
     * @param {string} [options.font] - Police calligraphique initiale du mode saisie.
     * @param {Array<{ id?: string, label: string, color: string }>} [options.colors] - Palette de couleurs personnalisée.
     * @param {Array<{ id?: string, label: string, font: string }>} [options.fonts] - Liste de polices personnalisée.
     * @param {string|null} [options.value] - Image de signature initiale (URL ou Data URL).
     * @param {Object<string, string>} [options.labels] - Libellés personnalisés pour l'interface.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomSignaturePad extends NSignaturePad {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-signaturepad');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const pad = NSignaturePad.create({ mode: 'type', color: '#1d4ed8' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            mode = NSignaturePad.MODES.DRAW,
            color,
            font,
            colors,
            fonts,
            value = null,
            labels,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        if (Array.isArray(colors) && colors.length > 0) {
            this.#colors = colors;
        }
        if (Array.isArray(fonts) && fonts.length > 0) {
            this.#fonts = fonts;
        }
        if (labels && typeof labels === 'object') {
            this.#labels = { ...this.#labels, ...labels };
        }

        this.#currentColor = NStr.isString(color) && !NStr.isEmpty(NStr.trim(color))
            ? NStr.trim(color)
            : this.#colors[0].color;
        this.#currentFont = NStr.isString(font) && !NStr.isEmpty(NStr.trim(font))
            ? NStr.trim(font)
            : this.#fonts[0].font;

        this.addClass('n-signaturepad');
        this.#buildDom();
        this.setMode(mode);
        this.updateValidationState();

        if (value) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit les onglets, les trois vues et la barre d'outils inférieure.
     * @private
     */
    #buildDom() {
        // 1. Onglets
        const tabs = NTag.create({ tagName: 'div', classes: ['n-signaturepad__tabs'] });
        this.append(tabs);

        this.#tabDraw = this.#createTabButton(tabs, NSignaturePad.MODES.DRAW, this.#labels.draw);
        this.#tabType = this.#createTabButton(tabs, NSignaturePad.MODES.TYPE, this.#labels.type);
        this.#tabUpload = this.#createTabButton(tabs, NSignaturePad.MODES.UPLOAD, this.#labels.upload);

        // 2. Corps et vues
        const body = NTag.create({ tagName: 'div', classes: ['n-signaturepad__body'] });
        this.append(body);

        this.#initDrawView(body);
        this.#initTypeView(body);
        this.#initUploadView(body);

        // 3. Pied de page
        const footer = NTag.create({ tagName: 'div', classes: ['n-signaturepad__footer'] });
        this.append(footer);

        const footerLeft = NTag.create({ tagName: 'div', classes: ['n-signaturepad__footer-left'] });
        footer.append(footerLeft);

        this.#initColorPalette(footerLeft);

        this.#btnClear = NButton.create({
            classes: ['n-signaturepad__btn-clear'],
            text: this.#labels.clear
        });
        footerLeft.append(this.#btnClear);
        const onClear = () => {
            this.clearCanvas();
            this.updateValidationState();
        };
        this.#btnClear.on('click', onClear);
        this.#cleanupFns.push(() => this.#btnClear?.off('click', onClear));

        this.#initFontSelector(footerLeft);

        this.#btnConfirm = NButton.create({
            classes: ['n-signaturepad__btn-confirm'],
            text: this.#labels.confirm
        });
        footer.append(this.#btnConfirm);
        const onConfirmClick = () => {
            const dataUrl = this.getSignatureDataUrl();
            if (dataUrl) {
                this.onConfirm(dataUrl);
            }
        };
        this.#btnConfirm.on('click', onConfirmClick);
        this.#cleanupFns.push(() => this.#btnConfirm?.off('click', onConfirmClick));
    }

    /**
     * Crée un bouton d'onglet dans la barre supérieure.
     * @param {NTag} parent
     * @param {string} mode
     * @param {string} text
     * @returns {NButton}
     * @private
     */
    #createTabButton(parent, mode, text) {
        const tab = NButton.create({
            classes: ['n-signaturepad__tab'],
            text
        });
        parent.append(tab);
        const handler = () => this.setMode(mode);
        tab.on('click', handler);
        this.#cleanupFns.push(() => tab.off('click', handler));
        return tab;
    }

    /**
     * Initialise la vue de dessin libre sur `<canvas>`.
     * @param {NTag} parent
     * @private
     */
    #initDrawView(parent) {
        this.#viewDraw = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__view', 'n-signaturepad__view--draw']
        });
        parent.append(this.#viewDraw);

        this.#canvasTag = NTag.create({
            tagName: 'canvas',
            classes: ['n-signaturepad__canvas']
        });
        this.#viewDraw.append(this.#canvasTag);

        const canvas = this.#canvasTag.element;
        this.#ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
        this.#initCanvasEvents();
    }

    /**
     * Attache les écouteurs souris/tactile et l'observateur de redimensionnement du canvas.
     * @private
     */
    #initCanvasEvents() {
        const canvas = this.#canvasTag?.element;
        if (!canvas) return;

        const getPos = (e) => {
            const rect = canvas.getBoundingClientRect();
            const width = rect.width || 1;
            const height = rect.height || 1;
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            return {
                x: (clientX - rect.left) * (canvas.width / width),
                y: (clientY - rect.top) * (canvas.height / height)
            };
        };

        const startDraw = (e) => {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this.#isDrawing = true;
            const pos = getPos(e);
            this.#currentPath = { color: this.#currentColor, points: [pos] };
            this.#paths.push(this.#currentPath);
            this.renderCanvas();
        };

        const moveDraw = (e) => {
            if (!this.#isDrawing || !this.#currentPath) return;
            if (typeof e.preventDefault === 'function') e.preventDefault();
            this.#currentPath.points.push(getPos(e));
            this.renderCanvas();
        };

        const endDraw = () => {
            if (this.#isDrawing) {
                this.#isDrawing = false;
                this.#currentPath = null;
                this.updateValidationState();
            }
        };

        canvas.addEventListener('mousedown', startDraw);
        canvas.addEventListener('touchstart', startDraw, { passive: false });

        if (typeof window !== 'undefined') {
            window.addEventListener('mousemove', moveDraw);
            window.addEventListener('mouseup', endDraw);
            window.addEventListener('touchmove', moveDraw, { passive: false });
            window.addEventListener('touchend', endDraw);
        }

        this.#cleanupFns.push(() => {
            canvas.removeEventListener('mousedown', startDraw);
            canvas.removeEventListener('touchstart', startDraw);
            if (typeof window !== 'undefined') {
                window.removeEventListener('mousemove', moveDraw);
                window.removeEventListener('mouseup', endDraw);
                window.removeEventListener('touchmove', moveDraw);
                window.removeEventListener('touchend', endDraw);
            }
        });

        if (typeof window !== 'undefined' && typeof window.ResizeObserver === 'function' && this.#viewDraw?.element) {
            this.#resizeObserver = new window.ResizeObserver(() => {
                this.updateCanvasResolution();
                this.renderCanvas();
            });
            this.#resizeObserver.observe(this.#viewDraw.element);
        }
    }

    /**
     * Initialise la vue de saisie typographique.
     * @param {NTag} parent
     * @private
     */
    #initTypeView(parent) {
        this.#viewType = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__view', 'n-signaturepad__view--type']
        });
        parent.append(this.#viewType);

        this.#typeInput = NEditText.create({
            type: 'text',
            classes: ['n-signaturepad__type-input'],
            placeholder: this.#labels.placeholder
        });
        this.#typeInput.setStyle({
            fontFamily: this.#currentFont,
            color: this.#currentColor
        });
        this.#viewType.append(this.#typeInput);

        const onTypeInput = () => this.updateValidationState();
        this.#typeInput.on('input', onTypeInput);
        this.#cleanupFns.push(() => this.#typeInput?.off('input', onTypeInput));
    }

    /**
     * Initialise la vue d'importation d'image par clic ou glisser-déposer.
     * @param {NTag} parent
     * @private
     */
    #initUploadView(parent) {
        this.#viewUpload = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__view', 'n-signaturepad__view--upload']
        });
        parent.append(this.#viewUpload);

        const icon = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__upload-icon'],
            html: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20c4-4 8-4 12 0s8 4 12 0"></path><path d="M14 26c6-4 10-4 14 0s6 4 10 0"></path><path d="M10 32c10-4 18-4 28 0"></path><line x1="34" y1="12" x2="16" y2="38"></line></svg>'
        });
        this.#viewUpload.append(icon);

        this.#uploadText = NTag.create({
            tagName: 'p',
            classes: ['n-signaturepad__upload-text'],
            text: this.#labels.uploadDesc
        });
        this.#viewUpload.append(this.#uploadText);

        this.#btnUpload = NButton.create({
            classes: ['n-signaturepad__btn-upload'],
            text: this.#labels.uploadBtn
        });
        this.#viewUpload.append(this.#btnUpload);

        this.#fileInput = NTag.create({
            tagName: 'input',
            classes: ['n-signaturepad__file-input'],
            attrs: { type: 'file', accept: 'image/*' }
        });
        this.#fileInput.hide();
        this.#viewUpload.append(this.#fileInput);

        const onUploadClick = () => this.#fileInput?.element?.click();
        this.#btnUpload.on('click', onUploadClick);
        this.#cleanupFns.push(() => this.#btnUpload?.off('click', onUploadClick));

        const onFileChange = (e) => {
            const file = e?.target?.files?.[0];
            if (file) this.handleFile(file);
        };
        this.#fileInput.on('change', onFileChange);
        this.#cleanupFns.push(() => this.#fileInput?.off('change', onFileChange));

        this.#previewContainer = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__upload-preview']
        });
        this.#previewContainer.hide();
        this.#viewUpload.append(this.#previewContainer);

        this.#previewImg = NImage.create({
            classes: ['n-signaturepad__preview-image'],
            alt: 'Signature'
        });
        this.#previewContainer.append(this.#previewImg);

        this.#btnRemovePreview = NButton.create({
            classes: ['n-signaturepad__upload-remove'],
            text: '×',
            attrs: { title: this.#labels.removeImage }
        });
        this.#previewContainer.append(this.#btnRemovePreview);

        const onRemoveClick = (e) => {
            if (typeof e?.stopPropagation === 'function') e.stopPropagation();
            this.clearUpload();
        };
        this.#btnRemovePreview.on('click', onRemoveClick);
        this.#cleanupFns.push(() => this.#btnRemovePreview?.off('click', onRemoveClick));

        const vuEl = this.#viewUpload.element;
        if (vuEl) {
            const onDragOver = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.#viewUpload?.addClass('n-signaturepad__view--dragover');
            };
            const onDragLeave = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.#viewUpload?.removeClass('n-signaturepad__view--dragover');
            };
            const onDrop = (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.#viewUpload?.removeClass('n-signaturepad__view--dragover');
                const file = e.dataTransfer?.files?.[0];
                if (file) this.handleFile(file);
            };
            vuEl.addEventListener('dragenter', onDragOver);
            vuEl.addEventListener('dragover', onDragOver);
            vuEl.addEventListener('dragleave', onDragLeave);
            vuEl.addEventListener('drop', onDrop);
            this.#cleanupFns.push(() => {
                vuEl.removeEventListener('dragenter', onDragOver);
                vuEl.removeEventListener('dragover', onDragOver);
                vuEl.removeEventListener('dragleave', onDragLeave);
                vuEl.removeEventListener('drop', onDrop);
            });
        }
    }

    /**
     * Initialise la palette de sélection de couleurs.
     * @param {NTag} parent
     * @private
     */
    #initColorPalette(parent) {
        this.#colorsTag = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__colors']
        });
        parent.append(this.#colorsTag);
        this.#colorButtons = [];

        this.#colors.forEach((c) => {
            const btn = NButton.create({
                classes: ['n-signaturepad__color'],
                attrs: { title: c.label, 'aria-label': c.label }
            });
            btn.setStyle('backgroundColor', c.color);
            this.#colorsTag.append(btn);
            this.#colorButtons.push({ btn, color: c.color });

            const handler = () => this.setColor(c.color);
            btn.on('click', handler);
            this.#cleanupFns.push(() => btn.off('click', handler));
        });

        this.updateColorPaletteUI();
    }

    /**
     * Initialise le menu déroulant de sélection de police.
     * @param {NTag} parent
     * @private
     */
    #initFontSelector(parent) {
        this.#fontContainer = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__font-container']
        });
        parent.append(this.#fontContainer);

        this.#btnFont = NButton.create({
            classes: ['n-signaturepad__btn-font'],
            text: this.#labels.font
        });
        this.#fontContainer.append(this.#btnFont);

        this.#fontDropdown = NTag.create({
            tagName: 'div',
            classes: ['n-signaturepad__font-dropdown']
        });
        this.#fontContainer.append(this.#fontDropdown);

        this.#fonts.forEach((f) => {
            const item = NButton.create({
                classes: ['n-signaturepad__font-item'],
                text: f.label
            });
            item.setStyle('fontFamily', f.font);
            this.#fontDropdown.append(item);

            const onItemClick = () => {
                this.setFont(f.font);
                this.toggleFontDropdown(false);
            };
            item.on('click', onItemClick);
            this.#cleanupFns.push(() => item.off('click', onItemClick));
        });

        const onBtnFontClick = (e) => {
            if (typeof e?.stopPropagation === 'function') e.stopPropagation();
            this.toggleFontDropdown();
        };
        this.#btnFont.on('click', onBtnFontClick);
        this.#cleanupFns.push(() => this.#btnFont?.off('click', onBtnFontClick));

        if (typeof window !== 'undefined') {
            const onOutsideClick = (e) => {
                if (this.#fontContainer?.element && e?.target && !this.#fontContainer.element.contains(e.target)) {
                    this.toggleFontDropdown(false);
                }
            };
            window.addEventListener('click', onOutsideClick);
            this.#cleanupFns.push(() => window.removeEventListener('click', onOutsideClick));
        }
    }

    // =========================================================================
    // Méthodes publiques — Modes, Couleur & Police
    // =========================================================================

    /**
     * Définit le mode actif (`draw`, `type` ou `upload`) et met à jour les onglets et contrôles.
     *
     * @param {'draw'|'type'|'upload'} mode - Mode cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode saisie</caption>
     * pad.setMode(NSignaturePad.MODES.TYPE);
     *
     * @example <caption>Exemple 2 : Passer en mode import d'image</caption>
     * pad.setMode('upload');
     */
    setMode(mode) {
        const valid = Object.values(NSignaturePad.MODES).includes(mode) ? mode : NSignaturePad.MODES.DRAW;
        this.#mode = valid;

        this.#tabDraw?.removeClass('n-signaturepad__tab--active');
        this.#tabType?.removeClass('n-signaturepad__tab--active');
        this.#tabUpload?.removeClass('n-signaturepad__tab--active');

        this.#viewDraw?.removeClass('n-signaturepad__view--active');
        this.#viewType?.removeClass('n-signaturepad__view--active');
        this.#viewUpload?.removeClass('n-signaturepad__view--active');

        if (valid === NSignaturePad.MODES.DRAW) {
            this.#tabDraw?.addClass('n-signaturepad__tab--active');
            this.#viewDraw?.addClass('n-signaturepad__view--active');
            this.#colorsTag?.show();
            this.#btnClear?.show();
            this.#fontContainer?.hide();
            this.updateCanvasResolution();
            this.renderCanvas();
        } else if (valid === NSignaturePad.MODES.TYPE) {
            this.#tabType?.addClass('n-signaturepad__tab--active');
            this.#viewType?.addClass('n-signaturepad__view--active');
            this.#colorsTag?.show();
            this.#btnClear?.hide();
            this.#fontContainer?.show();
            this.#typeInput?.element?.focus?.();
        } else {
            this.#tabUpload?.addClass('n-signaturepad__tab--active');
            this.#viewUpload?.addClass('n-signaturepad__view--active');
            this.#colorsTag?.hide();
            this.#btnClear?.hide();
            this.#fontContainer?.hide();
        }

        this.updateValidationState();
        return this;
    }

    /**
     * Retourne le mode actif (`'draw'`, `'type'` ou `'upload'`).
     *
     * @returns {'draw'|'type'|'upload'}
     *
     * @example <caption>Exemple 1 : Lire le mode courant</caption>
     * console.log(pad.getMode());
     *
     * @example <caption>Exemple 2 : Vérifier après setMode</caption>
     * pad.setMode('type');
     * console.log(pad.getMode()); // 'type'
     */
    getMode() {
        return this.#mode;
    }

    /**
     * Ouvre ou ferme le menu déroulant des polices calligraphiques.
     *
     * @param {boolean} [open] - État cible (`undefined` pour basculer).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir le menu des polices</caption>
     * pad.toggleFontDropdown(true);
     *
     * @example <caption>Exemple 2 : Basculer l'ouverture</caption>
     * pad.toggleFontDropdown();
     */
    toggleFontDropdown(open) {
        const shouldOpen = open === undefined
            ? !this.#fontDropdown?.hasClass('n-signaturepad__font-dropdown--open')
            : Boolean(open);

        if (shouldOpen) {
            this.#fontDropdown?.addClass('n-signaturepad__font-dropdown--open');
            this.#btnFont?.addClass('n-signaturepad__btn-font--open');
        } else {
            this.#fontDropdown?.removeClass('n-signaturepad__font-dropdown--open');
            this.#btnFont?.removeClass('n-signaturepad__btn-font--open');
        }
        return this;
    }

    /**
     * Définit la couleur active pour le tracé et le texte saisi.
     *
     * @param {string} color - Couleur CSS (ex. `'#1d4ed8'`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en bleu</caption>
     * pad.setColor('#1d4ed8');
     *
     * @example <caption>Exemple 2 : Passer en rouge</caption>
     * pad.setColor('#dc2626');
     */
    setColor(color) {
        this.#currentColor = color;
        this.updateColorPaletteUI();

        if (this.#paths.length > 0) {
            for (const path of this.#paths) {
                path.color = color;
            }
            this.renderCanvas();
        }

        this.#typeInput?.setStyle('color', color);
        return this;
    }

    /**
     * Retourne la couleur active.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la couleur courante</caption>
     * console.log(pad.getColor());
     *
     * @example <caption>Exemple 2 : Vérifier après setColor</caption>
     * pad.setColor('#dc2626');
     * console.log(pad.getColor()); // '#dc2626'
     */
    getColor() {
        return this.#currentColor;
    }

    /**
     * Met à jour l'état visuel actif des pastilles de couleur.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Synchroniser la palette</caption>
     * pad.updateColorPaletteUI();
     *
     * @example <caption>Exemple 2 : Chaîner après modification</caption>
     * pad.setColor('#1d4ed8').updateColorPaletteUI();
     */
    updateColorPaletteUI() {
        for (const item of this.#colorButtons) {
            if (NStr.equals(item.color, this.#currentColor, { caseInsensitive: true })) {
                item.btn.addClass('n-signaturepad__color--active');
            } else {
                item.btn.removeClass('n-signaturepad__color--active');
            }
        }
        return this;
    }

    /**
     * Définit la police calligraphique active pour le mode saisie.
     *
     * @param {string} font - Nom de la police CSS.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer Caveat</caption>
     * pad.setFont('Caveat');
     *
     * @example <caption>Exemple 2 : Appliquer Pacifico</caption>
     * pad.setFont('Pacifico');
     */
    setFont(font) {
        this.#currentFont = font;
        this.#typeInput?.setStyle('fontFamily', font);
        return this;
    }

    /**
     * Retourne la police calligraphique active.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la police active</caption>
     * console.log(pad.getFont());
     *
     * @example <caption>Exemple 2 : Vérifier après setFont</caption>
     * pad.setFont('Great Vibes');
     * console.log(pad.getFont()); // 'Great Vibes'
     */
    getFont() {
        return this.#currentFont;
    }

    // =========================================================================
    // Méthodes publiques — Dessin, Import & Réinitialisation
    // =========================================================================

    /**
     * Ajuste la résolution du canvas selon le ratio de pixels de l'écran.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Recalculer la résolution</caption>
     * pad.updateCanvasResolution();
     *
     * @example <caption>Exemple 2 : Recalculer puis redessiner</caption>
     * pad.updateCanvasResolution().renderCanvas();
     */
    updateCanvasResolution() {
        const canvas = this.#canvasTag?.element;
        if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return this;
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 2;
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
        }
        return this;
    }

    /**
     * Redessine l'ensemble des tracés enregistrés sur le canvas.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Redessiner le canvas</caption>
     * pad.renderCanvas();
     *
     * @example <caption>Exemple 2 : Effacer puis redessiner</caption>
     * pad.clearCanvas().renderCanvas();
     */
    renderCanvas() {
        const ctx = this.#ctx;
        const canvas = this.#canvasTag?.element;
        if (!ctx || !canvas) return this;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 2;

        for (const path of this.#paths) {
            if (!path.points || path.points.length === 0) continue;

            ctx.strokeStyle = path.color || this.#currentColor;
            ctx.lineWidth = 3.5 * dpr;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            ctx.beginPath();
            if (path.points.length === 1) {
                ctx.arc(path.points[0].x, path.points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
                ctx.fillStyle = path.color || this.#currentColor;
                ctx.fill();
            } else {
                ctx.moveTo(path.points[0].x, path.points[0].y);
                for (let j = 1; j < path.points.length; j++) {
                    const p1 = path.points[j - 1];
                    const p2 = path.points[j];
                    ctx.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
                }
                const last = path.points[path.points.length - 1];
                ctx.lineTo(last.x, last.y);
                ctx.stroke();
            }
        }
        return this;
    }

    /**
     * Traite un fichier image sélectionné ou déposé et affiche son aperçu.
     *
     * @param {File} file - Fichier image à charger.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger un fichier depuis un input</caption>
     * pad.handleFile(fileInput.files[0]);
     *
     * @example <caption>Exemple 2 : Charger depuis un événement drop</caption>
     * pad.handleFile(dropEvent.dataTransfer.files[0]);
     */
    handleFile(file) {
        if (!file || !NStr.startsWith(String(file.type || ''), 'image/') || typeof FileReader === 'undefined') {
            return this;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            this.#uploadedImageUrl = e?.target?.result || null;
            if (this.#uploadedImageUrl) {
                this.#previewImg?.setSrc(this.#uploadedImageUrl);
                this.#previewContainer?.show();
            }
            this.updateValidationState();
        };
        reader.readAsDataURL(file);
        return this;
    }

    /**
     * Efface tous les tracés du canvas.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Effacer le dessin</caption>
     * pad.clearCanvas();
     *
     * @example <caption>Exemple 2 : Effacer puis mettre à jour la validation</caption>
     * pad.clearCanvas().updateValidationState();
     */
    clearCanvas() {
        this.#paths = [];
        this.#currentPath = null;
        if (this.#ctx && this.#canvasTag?.element) {
            this.#ctx.clearRect(0, 0, this.#canvasTag.element.width, this.#canvasTag.element.height);
        }
        return this;
    }

    /**
     * Supprime l'image importée et masque la zone d'aperçu.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer l'image importée</caption>
     * pad.clearUpload();
     *
     * @example <caption>Exemple 2 : Vérifier l'absence de contenu après suppression</caption>
     * pad.clearUpload();
     * console.log(pad.hasContent()); // false
     */
    clearUpload() {
        this.#uploadedImageUrl = null;
        this.#previewImg?.setSrc(null);
        if (this.#fileInput?.element) {
            this.#fileInput.element.value = '';
        }
        this.#previewContainer?.hide();
        this.updateValidationState();
        return this;
    }

    /**
     * Réinitialise complètement le panneau (tracés, texte, image, mode, couleur et police).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser le panneau</caption>
     * pad.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis passer en mode saisie</caption>
     * pad.reset().setMode('type');
     */
    reset() {
        this.clearCanvas();
        this.#typeInput?.setValue('');
        this.clearUpload();
        this.setColor(this.#colors[0].color);
        this.setFont(this.#fonts[0].font);
        this.setMode(NSignaturePad.MODES.DRAW);
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Export
    // =========================================================================

    /**
     * Indique si le mode actif contient une signature exploitable.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier avant validation</caption>
     * if (pad.hasContent()) console.log('Signature prête');
     *
     * @example <caption>Exemple 2 : Après saisie de texte</caption>
     * pad.setMode('type');
     * console.log(pad.hasContent());
     */
    hasContent() {
        if (this.#mode === NSignaturePad.MODES.DRAW) {
            return this.#paths.length > 0;
        }
        if (this.#mode === NSignaturePad.MODES.TYPE) {
            return !NStr.isEmpty(NStr.trim(this.#typeInput?.getValue() ?? ''));
        }
        if (this.#mode === NSignaturePad.MODES.UPLOAD) {
            return Boolean(this.#uploadedImageUrl);
        }
        return false;
    }

    /**
     * Met à jour l'état activé/désactivé du bouton de validation selon `hasContent()`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Actualiser l'état du bouton Valider</caption>
     * pad.updateValidationState();
     *
     * @example <caption>Exemple 2 : Chaîner après saisie</caption>
     * pad.setMode('type').updateValidationState();
     */
    updateValidationState() {
        const valid = this.hasContent();
        this.#btnConfirm?.setDisabled(!valid);
        return this;
    }

    /**
     * Exporte la signature courante sous forme de Data URL PNG transparent (ou URL d'image importée).
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Exporter la signature courante</caption>
     * const dataUrl = pad.getSignatureDataUrl();
     *
     * @example <caption>Exemple 2 : Exporter après import</caption>
     * pad.setValue('data:image/png;base64,abc');
     * console.log(pad.getSignatureDataUrl());
     */
    getSignatureDataUrl() {
        if (!this.hasContent()) return null;

        if (this.#mode === NSignaturePad.MODES.DRAW) {
            return this.getTrimmedCanvasDataUrl(this.#canvasTag?.element);
        }
        if (this.#mode === NSignaturePad.MODES.TYPE) {
            const text = NStr.trim(this.#typeInput?.getValue() ?? '');
            return this.renderTextToDataUrl(text, this.#currentFont, this.#currentColor);
        }
        if (this.#mode === NSignaturePad.MODES.UPLOAD) {
            return this.#uploadedImageUrl;
        }
        return null;
    }

    /**
     * Recadre un `<canvas>` sur la zone non transparente de son contenu et retourne un PNG Data URL.
     *
     * @param {HTMLCanvasElement|null} canvas - Canvas source.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Recadrer un canvas dessiné</caption>
     * const trimmed = pad.getTrimmedCanvasDataUrl(canvasEl);
     *
     * @example <caption>Exemple 2 : Chaîner avec une image</caption>
     * const url = pad.getTrimmedCanvasDataUrl(myCanvas);
     */
    getTrimmedCanvasDataUrl(canvas) {
        if (!canvas || typeof canvas.getContext !== 'function' || typeof document === 'undefined') {
            return null;
        }
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        if (!ctx || w <= 0 || h <= 0) return null;

        const data = ctx.getImageData(0, 0, w, h).data;
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let hasPixels = false;

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const alpha = data[(y * w + x) * 4 + 3];
                if (alpha > 0) {
                    hasPixels = true;
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        if (!hasPixels) return null;

        const padding = 20;
        minX = Math.max(0, minX - padding);
        minY = Math.max(0, minY - padding);
        maxX = Math.min(w, maxX + padding);
        maxY = Math.min(h, maxY + padding);

        const cropW = maxX - minX;
        const cropH = maxY - minY;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext('2d');
        outCtx?.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        return outCanvas.toDataURL('image/png');
    }

    /**
     * Effectue le rendu d'un texte en PNG transparent avec la police et la couleur spécifiées.
     *
     * @param {string} text - Texte de signature.
     * @param {string} font - Police CSS.
     * @param {string} color - Couleur CSS.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Générer une signature typographique</caption>
     * const url = pad.renderTextToDataUrl('Jean Dupont', 'Dancing Script', '#111827');
     *
     * @example <caption>Exemple 2 : Générer en bleu</caption>
     * const url = pad.renderTextToDataUrl('Alice', 'Pacifico', '#1d4ed8');
     */
    renderTextToDataUrl(text, font, color) {
        if (typeof document === 'undefined') return null;
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        ctx.font = `64px ${font}`;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);

        return this.getTrimmedCanvasDataUrl(canvas) || canvas.toDataURL('image/png');
    }

    /**
     * Retourne la valeur courante de la signature (`getSignatureDataUrl()`).
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire la signature</caption>
     * const sig = pad.getValue();
     *
     * @example <caption>Exemple 2 : Lire après setValue</caption>
     * pad.setValue('data:image/png;base64,xyz');
     * console.log(pad.getValue());
     */
    getValue() {
        return this.getSignatureDataUrl();
    }

    /**
     * Définit la valeur de la signature à partir d'une URL ou Data URL d'image.
     *
     * @param {string|null} value - URL ou Data URL de signature, ou `null` pour réinitialiser.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une signature existante</caption>
     * pad.setValue('data:image/png;base64,abc');
     *
     * @example <caption>Exemple 2 : Réinitialiser via null</caption>
     * pad.setValue(null);
     */
    setValue(value) {
        if (!value) {
            return this.reset();
        }
        this.setMode(NSignaturePad.MODES.UPLOAD);
        this.#uploadedImageUrl = String(value);
        this.#previewImg?.setSrc(this.#uploadedImageUrl);
        this.#previewContainer?.show();
        this.updateValidationState();
        return this;
    }

    /**
     * Émet l'événement `confirm` avec la signature exportée et le mode actif.
     *
     * @param {string} signatureData - Data URL ou URL de la signature.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter confirm</caption>
     * pad.on('confirm', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Déclencher la confirmation</caption>
     * pad.onConfirm('data:image/png;base64,abc');
     */
    onConfirm(signatureData) {
        this.emit('confirm', { pad: this, value: signatureData, mode: this.getMode() });
        return this;
    }

    /**
     * Émet l'événement `close` lors de la fermeture du panneau.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter close</caption>
     * pad.on('close', () => console.log('Fermé'));
     *
     * @example <caption>Exemple 2 : Déclencher la fermeture</caption>
     * pad.onClose();
     */
    onClose() {
        this.emit('close', { pad: this });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs d'événements, l'observateur de taille et les références internes puis détruit le panneau.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le panneau</caption>
     * pad.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * pad.destroy();
     */
    destroy() {
        for (const cleanup of this.#cleanupFns) {
            cleanup();
        }
        this.#cleanupFns = [];

        if (this.#resizeObserver) {
            this.#resizeObserver.disconnect();
            this.#resizeObserver = null;
        }

        this.#paths = [];
        this.#currentPath = null;
        this.#colorButtons = [];
        this.#ctx = null;
        this.#tabDraw = null;
        this.#tabType = null;
        this.#tabUpload = null;
        this.#viewDraw = null;
        this.#viewType = null;
        this.#viewUpload = null;
        this.#canvasTag = null;
        this.#typeInput = null;
        this.#uploadText = null;
        this.#btnUpload = null;
        this.#fileInput = null;
        this.#previewContainer = null;
        this.#previewImg = null;
        this.#btnRemovePreview = null;
        this.#colorsTag = null;
        this.#btnClear = null;
        this.#fontContainer = null;
        this.#btnFont = null;
        this.#fontDropdown = null;
        this.#btnConfirm = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NSignaturePad`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NSignaturePad} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const pad = NSignaturePad.create();
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const pad = NSignaturePad.create({ mode: 'draw', color: '#1d4ed8' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NSignaturePad;
