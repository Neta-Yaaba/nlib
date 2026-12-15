/**
 * @file NImageEditor.js
 * @module @nlib/js-frontend/dom/components/panels/NImageEditor
 * @description Panneau d'édition d'image interactif permettant le recadrage par déplacement, le zoom, la rotation et l'exportation.
 * @see NTag
 * @see NButton
 * @see NFilePicker
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NFilePicker } from '../../elements/NFilePicker.js';

/**
 * @class NImageEditor
 * @extends NTag
 * @classdesc Éditeur visuel d'image avec zone de recadrage (règle des tiers), déplacement à la souris/tactile, zoom par curseur ou molette, rotation par pas de 90° et exportation Data URL.
 *
 * @see NTag
 * @see NButton
 * @see NFilePicker
 *
 * @example <caption>Exemple 1 : Création d'un éditeur avec image initiale</caption>
 * const editor = NImageEditor.create({
 *     src: '/images/avatar.jpg',
 *     imageWidth: 300,
 *     imageHeight: 300
 * });
 * editor.on('confirm', (ev) => console.log(ev.detail.base64));
 *
 * @example <caption>Exemple 2 : Rotation et zoom par code</caption>
 * const editor = NImageEditor.create();
 * editor.open('/images/photo.png');
 * editor.rotate(90).setZoom(1.5);
 */
export class NImageEditor extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #imageSrc = null;
    #imageElement = typeof Image !== 'undefined' ? new Image() : null;
    #imageLoaded = false;
    #selectedFile = null;

    #zoom = 1;
    #minZoom = 1;
    #maxZoom = 3;
    #rotation = 0;

    #panX = 0;
    #panY = 0;
    #isDragging = false;
    #dragStartX = 0;
    #dragStartY = 0;
    #initialPanX = 0;
    #initialPanY = 0;

    #quality = 0.92;
    #mimeType = 'image/jpeg';
    #imageWidth = 400;
    #imageHeight = 400;

    #labels = {
        rotate: 'Pivoter',
        zoom: 'Zoom',
        upload: "Télécharger l'image",
        confirm: 'Confirmer'
    };

    #cardTag = null;
    #viewportTag = null;
    #canvasTag = null;
    #ctx = null;
    #cropBoxTag = null;
    #labelRotateTag = null;
    #labelZoomTag = null;
    #btnRotateTag = null;
    #sliderZoomTag = null;
    #filePickerTag = null;
    #btnUploadTag = null;
    #btnConfirmTag = null;

    #resizeObserver = null;
    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NImageEditor`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Éditeur carré PNG</caption>
     * const editor = NImageEditor.create({
     *     mimeType: 'image/png',
     *     imageWidth: 512,
     *     imageHeight: 512
     * });
     *
     * @example <caption>Exemple 2 : Éditeur avec limites de zoom</caption>
     * const editor = NImageEditor.create({ minZoom: 1, maxZoom: 4, quality: 0.85 });
     */
    constructor() {
        super();
    }

    /**
     * Initialise l'éditeur d'image, construit sa grille et configure ses paramètres d'exportation.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {string|null} [options.src=null] - URL ou Data URL de l'image initiale.
     * @param {number} [options.minZoom=1] - Facteur de zoom minimal.
     * @param {number} [options.maxZoom=3] - Facteur de zoom maximal.
     * @param {number} [options.quality=0.92] - Qualité d'exportation (`0..1`).
     * @param {string} [options.mimeType='image/jpeg'] - Type MIME d'exportation.
     * @param {number} [options.imageWidth=400] - Largeur de sortie en pixels.
     * @param {number} [options.imageHeight=400] - Hauteur de sortie en pixels.
     * @param {Object<string, string>} [options.labels] - Libellés personnalisés.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class AvatarEditor extends NImageEditor {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('avatar-editor');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const editor = NImageEditor.create({ src: '/images/sample.jpg', quality: 0.9 });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            src = null,
            minZoom = 1,
            maxZoom = 3,
            quality = 0.92,
            mimeType = 'image/jpeg',
            imageWidth = 400,
            imageHeight = 400,
            labels,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.#minZoom = Number.isFinite(Number(minZoom)) ? Number(minZoom) : 1;
        this.#maxZoom = Number.isFinite(Number(maxZoom)) ? Number(maxZoom) : 3;
        this.#zoom = this.#minZoom;
        this.setQuality(quality);
        this.setMimeType(mimeType);
        this.setImageWidth(imageWidth);
        this.setImageHeight(imageHeight);

        if (labels && typeof labels === 'object') {
            this.#labels = { ...this.#labels, ...labels };
        }

        this.addClass('n-imageeditor');
        this.#buildDom();
        this.#bindViewportEvents();

        if (this.#imageElement) {
            this.#imageElement.onload = () => {
                this.#imageLoaded = true;
                this.resetTransform();
                this.render();
            };
        }

        if (NStr.isString(src) && !NStr.isEmpty(NStr.trim(src))) {
            this.setImageSrc(src);
        }
    }

    // =========================================================================
    // Construction interne & Événements
    // =========================================================================

    /**
     * Construit la carte, le viewport avec grille 3x3, les contrôles et le pied de page.
     * @private
     */
    #buildDom() {
        this.#cardTag = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__card']
        });
        this.append(this.#cardTag);

        const viewportContainer = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__viewport-container']
        });
        this.#cardTag.append(viewportContainer);

        this.#viewportTag = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__viewport']
        });
        viewportContainer.append(this.#viewportTag);

        this.#canvasTag = NTag.create({
            tagName: 'canvas',
            classes: ['n-imageeditor__canvas']
        });
        this.#viewportTag.append(this.#canvasTag);

        const canvasEl = this.#canvasTag.element;
        this.#ctx = canvasEl && typeof canvasEl.getContext === 'function' ? canvasEl.getContext('2d') : null;

        this.#viewportTag.append(
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__mask', 'n-imageeditor__mask--left'] }),
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__mask', 'n-imageeditor__mask--right'] })
        );

        this.#cropBoxTag = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__crop-box']
        });
        this.#viewportTag.append(this.#cropBoxTag);

        const grid = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__grid']
        });
        grid.append(
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__grid-line-h', 'n-imageeditor__grid-h1'] }),
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__grid-line-h', 'n-imageeditor__grid-h2'] }),
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__grid-line-v', 'n-imageeditor__grid-v1'] }),
            NTag.create({ tagName: 'div', classes: ['n-imageeditor__grid-line-v', 'n-imageeditor__grid-v2'] })
        );
        this.#cropBoxTag.append(grid);

        // Contrôles
        const controls = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__controls']
        });
        this.#cardTag.append(controls);

        const labelsRow = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__labels-row']
        });
        controls.append(labelsRow);

        this.#labelRotateTag = NTag.create({
            tagName: 'span',
            classes: ['n-imageeditor__label', 'n-imageeditor__label--rotate'],
            text: this.#labels.rotate
        });
        this.#labelZoomTag = NTag.create({
            tagName: 'span',
            classes: ['n-imageeditor__label', 'n-imageeditor__label--zoom'],
            text: this.#labels.zoom
        });
        labelsRow.append(this.#labelRotateTag, this.#labelZoomTag);

        const inputsRow = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__inputs-row']
        });
        controls.append(inputsRow);

        this.#btnRotateTag = NButton.create({
            classes: ['n-imageeditor__btn-rotate'],
            attrs: { title: 'Pivoter de 90°', 'aria-label': 'Pivoter de 90°' },
            html: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"></path><path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.19"></path></svg>'
        });
        inputsRow.append(this.#btnRotateTag);

        const onRotateClick = () => this.rotate(90);
        this.#btnRotateTag.on('click', onRotateClick);
        this.#cleanupFns.push(() => this.#btnRotateTag?.off('click', onRotateClick));

        this.#sliderZoomTag = NTag.create({
            tagName: 'input',
            classes: ['n-imageeditor__slider-zoom'],
            attrs: {
                type: 'range',
                min: String(this.#minZoom),
                max: String(this.#maxZoom),
                step: '0.01',
                value: String(this.#zoom),
                'aria-label': this.#labels.zoom
            }
        });
        inputsRow.append(this.#sliderZoomTag);

        const onSliderInput = () => {
            const val = parseFloat(this.#sliderZoomTag?.element?.value);
            if (Number.isFinite(val)) {
                this.setZoom(val);
            }
        };
        this.#sliderZoomTag.on('input', onSliderInput);
        this.#cleanupFns.push(() => this.#sliderZoomTag?.off('input', onSliderInput));

        // Pied de page
        const footer = NTag.create({
            tagName: 'div',
            classes: ['n-imageeditor__footer']
        });
        this.#cardTag.append(footer);

        this.#filePickerTag = NFilePicker.create({
            accept: 'image/*',
            classes: ['n-imageeditor__file-picker']
        });
        this.#filePickerTag.hide();
        this.append(this.#filePickerTag);

        const onFileChange = (e) => {
            const file = e?.target?.files?.[0];
            if (!file) return;
            this.#selectedFile = file;
            if (typeof FileReader !== 'undefined') {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const url = ev?.target?.result;
                    if (url) {
                        this.setImageSrc(String(url));
                    }
                };
                reader.readAsDataURL(file);
            }
        };
        this.#filePickerTag.on('change', onFileChange);
        this.#cleanupFns.push(() => this.#filePickerTag?.off('change', onFileChange));

        this.#btnUploadTag = NButton.create({
            classes: ['n-imageeditor__btn-upload'],
            text: this.#labels.upload
        });
        footer.append(this.#btnUploadTag);
        const onUploadClick = () => this.chooseImage();
        this.#btnUploadTag.on('click', onUploadClick);
        this.#cleanupFns.push(() => this.#btnUploadTag?.off('click', onUploadClick));

        this.#btnConfirmTag = NButton.create({
            classes: ['n-imageeditor__btn-confirm'],
            text: this.#labels.confirm
        });
        footer.append(this.#btnConfirmTag);
        const onConfirmClick = () => {
            const croppedUrl = this.getCroppedDataUrl(this.getMimeType(), this.getQuality());
            this.onConfirm({
                base64: croppedUrl,
                file: this.#selectedFile
            });
        };
        this.#btnConfirmTag.on('click', onConfirmClick);
        this.#cleanupFns.push(() => this.#btnConfirmTag?.off('click', onConfirmClick));
    }

    /**
     * Attache les écouteurs de déplacement (souris/tactile), zoom molette et redimensionnement.
     * @private
     */
    #bindViewportEvents() {
        const vp = this.#viewportTag?.element;
        if (!vp) return;

        const onPointerDown = (clientX, clientY) => {
            if (!this.#imageLoaded) return;
            this.#isDragging = true;
            this.#dragStartX = clientX;
            this.#dragStartY = clientY;
            this.#initialPanX = this.#panX;
            this.#initialPanY = this.#panY;
            this.#viewportTag?.addClass('n-imageeditor__viewport--dragging');
        };

        const onPointerMove = (clientX, clientY) => {
            if (!this.#isDragging) return;
            this.#panX = this.#initialPanX + (clientX - this.#dragStartX);
            this.#panY = this.#initialPanY + (clientY - this.#dragStartY);
            this.render();
        };

        const onPointerUp = () => {
            if (this.#isDragging) {
                this.#isDragging = false;
                this.#viewportTag?.removeClass('n-imageeditor__viewport--dragging');
            }
        };

        const onMouseDown = (e) => {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            onPointerDown(e.clientX, e.clientY);
        };
        const onMouseMove = (e) => onPointerMove(e.clientX, e.clientY);

        const onTouchStart = (e) => {
            if (e.touches && e.touches.length === 1) {
                onPointerDown(e.touches[0].clientX, e.touches[0].clientY);
            }
        };
        const onTouchMove = (e) => {
            if (e.touches && e.touches.length === 1) {
                onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
            }
        };

        const onWheel = (e) => {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            this.setZoom(this.#zoom + delta);
        };

        vp.addEventListener('mousedown', onMouseDown);
        vp.addEventListener('touchstart', onTouchStart, { passive: false });
        vp.addEventListener('wheel', onWheel, { passive: false });

        if (typeof window !== 'undefined') {
            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onPointerUp);
            window.addEventListener('touchmove', onTouchMove, { passive: false });
            window.addEventListener('touchend', onPointerUp);
        }

        this.#cleanupFns.push(() => {
            vp.removeEventListener('mousedown', onMouseDown);
            vp.removeEventListener('touchstart', onTouchStart);
            vp.removeEventListener('wheel', onWheel);
            if (typeof window !== 'undefined') {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onPointerUp);
                window.removeEventListener('touchmove', onTouchMove);
                window.removeEventListener('touchend', onPointerUp);
            }
        });

        if (typeof window !== 'undefined' && typeof window.ResizeObserver === 'function') {
            this.#resizeObserver = new window.ResizeObserver(() => {
                this.updateCanvasSize();
                this.render();
            });
            this.#resizeObserver.observe(vp);
        }
    }

    // =========================================================================
    // Méthodes publiques — Fichier & Source
    // =========================================================================

    /**
     * Ouvre le sélecteur de fichier natif pour charger une nouvelle image.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher la sélection de fichier</caption>
     * editor.chooseImage();
     *
     * @example <caption>Exemple 2 : Associer à un bouton externe</caption>
     * openBtn.on('click', () => editor.chooseImage());
     */
    chooseImage() {
        this.#filePickerTag?.element?.click?.();
        return this;
    }

    /**
     * Retourne le sélecteur de fichier interne (`NFilePicker`).
     *
     * @returns {NFilePicker|null}
     *
     * @example <caption>Exemple 1 : Accéder au NFilePicker</caption>
     * const picker = editor.getFilePickerTag();
     *
     * @example <caption>Exemple 2 : Restreindre les formats acceptés</caption>
     * editor.getFilePickerTag()?.setAccept('image/png,image/jpeg');
     */
    getFilePickerTag() {
        return this.#filePickerTag;
    }

    /**
     * Définit la source de l'image à éditer.
     *
     * @param {string|null} src - URL ou Data URL de l'image.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une image distante</caption>
     * editor.setImageSrc('/uploads/photo.jpg');
     *
     * @example <caption>Exemple 2 : Charger une image Data URL</caption>
     * editor.setImageSrc('data:image/png;base64,...');
     */
    setImageSrc(src) {
        this.#imageSrc = src ?? null;
        this.#imageLoaded = false;
        if (this.#imageElement && src) {
            this.#imageElement.src = src;
        }
        return this;
    }

    /**
     * Retourne l'URL ou Data URL source actuelle.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire la source</caption>
     * console.log(editor.getImageSrc());
     *
     * @example <caption>Exemple 2 : Vérifier après setImageSrc</caption>
     * editor.setImageSrc('/img/a.png');
     * console.log(editor.getImageSrc()); // '/img/a.png'
     */
    getImageSrc() {
        return this.#imageSrc;
    }

    // =========================================================================
    // Méthodes publiques — Transformations & Rendu
    // =========================================================================

    /**
     * Met à jour les dimensions du `<canvas>` selon la taille du viewport.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Synchroniser la taille du canvas</caption>
     * editor.updateCanvasSize();
     *
     * @example <caption>Exemple 2 : Redimensionner puis redessiner</caption>
     * editor.updateCanvasSize().render();
     */
    updateCanvasSize() {
        const vp = this.#viewportTag?.element;
        const canvas = this.#canvasTag?.element;
        if (!vp || !canvas || typeof vp.getBoundingClientRect !== 'function') return this;

        const rect = vp.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            canvas.width = rect.width;
            canvas.height = rect.height;
        }
        return this;
    }

    /**
     * Réinitialise la rotation, le déplacement et le zoom initial adapté au cadre de recadrage.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser les transformations</caption>
     * editor.resetTransform();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redessiner</caption>
     * editor.resetTransform().render();
     */
    resetTransform() {
        this.#rotation = 0;
        this.#panX = 0;
        this.#panY = 0;

        const img = this.#imageElement;
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            const vp = this.#viewportTag?.element;
            const cb = this.#cropBoxTag?.element;
            const canvas = this.#canvasTag?.element;
            if (vp && cb && typeof vp.getBoundingClientRect === 'function') {
                const vpRect = vp.getBoundingClientRect();
                const cbRect = cb.getBoundingClientRect();
                const cw = vpRect.width || canvas?.width || 400;
                const ch = vpRect.height || canvas?.height || 400;
                const cbW = cbRect.width || cw;
                const cbH = cbRect.height || ch;
                const renderBaseScale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
                const initialZoom = Math.min(cbW / img.naturalWidth, cbH / img.naturalHeight) / renderBaseScale;
                this.#minZoom = Math.max(0.01, initialZoom);
                this.#zoom = Math.min(this.#maxZoom, Math.max(this.#minZoom, initialZoom));
            } else {
                this.#minZoom = 1;
                this.#zoom = 1;
            }
        } else {
            this.#minZoom = 1;
            this.#zoom = 1;
        }

        if (this.#sliderZoomTag?.element) {
            this.#sliderZoomTag.setAttr('min', String(this.#minZoom));
            this.#sliderZoomTag.element.value = String(this.#zoom);
        }
        return this;
    }

    /**
     * Fait pivoter l'image de `deltaDeg` degrés et rafraîchit le rendu.
     *
     * @param {number} [deltaDeg=90] - Angle de rotation en degrés.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Pivoter de 90°</caption>
     * editor.rotate(90);
     *
     * @example <caption>Exemple 2 : Pivoter à 180°</caption>
     * editor.rotate(90).rotate(90);
     */
    rotate(deltaDeg = 90) {
        this.#rotation = (((this.#rotation + Number(deltaDeg)) % 360) + 360) % 360;
        return this.render();
    }

    /**
     * Retourne l'angle de rotation courant en degrés.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la rotation courante</caption>
     * console.log(editor.getRotation());
     *
     * @example <caption>Exemple 2 : Vérifier après rotate</caption>
     * editor.rotate(90);
     * console.log(editor.getRotation()); // 90
     */
    getRotation() {
        return this.#rotation;
    }

    /**
     * Définit le niveau de zoom borné entre `minZoom` et `maxZoom` puis redessine.
     *
     * @param {number} zoom - Facteur de zoom cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Zoomer à 1.5x</caption>
     * editor.setZoom(1.5);
     *
     * @example <caption>Exemple 2 : Réinitialiser au zoom minimal</caption>
     * editor.setZoom(1);
     */
    setZoom(zoom) {
        const numeric = Number(zoom);
        if (!Number.isFinite(numeric)) return this;
        this.#zoom = Math.min(this.#maxZoom, Math.max(this.#minZoom, numeric));
        if (this.#sliderZoomTag?.element && parseFloat(this.#sliderZoomTag.element.value) !== this.#zoom) {
            this.#sliderZoomTag.element.value = String(this.#zoom);
        }
        return this.render();
    }

    /**
     * Retourne le facteur de zoom courant.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire le zoom</caption>
     * console.log(editor.getZoom());
     *
     * @example <caption>Exemple 2 : Vérifier après setZoom</caption>
     * editor.setZoom(2);
     * console.log(editor.getZoom()); // 2
     */
    getZoom() {
        return this.#zoom;
    }

    /**
     * Redessine l'image sur le canvas avec les transformations courantes (pan, rotation, zoom).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Forcer un rendu</caption>
     * editor.render();
     *
     * @example <caption>Exemple 2 : Modifier le zoom et rendre</caption>
     * editor.setZoom(1.25).render();
     */
    render() {
        const ctx = this.#ctx;
        const canvas = this.#canvasTag?.element;
        if (!ctx || !canvas) return this;

        this.updateCanvasSize();
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.clearRect(0, 0, cw, ch);

        if (!this.#imageLoaded || !this.#imageElement) return this;

        const img = this.#imageElement;
        const isSideways = this.#rotation === 90 || this.#rotation === 270;
        const naturalW = isSideways ? img.naturalHeight : img.naturalWidth;
        const naturalH = isSideways ? img.naturalWidth : img.naturalHeight;
        if (!naturalW || !naturalH) return this;

        const baseScale = Math.max(cw / naturalW, ch / naturalH);
        const scale = baseScale * this.#zoom;

        ctx.save();
        ctx.translate(cw / 2 + this.#panX, ch / 2 + this.#panY);
        ctx.rotate((this.#rotation * Math.PI) / 180);
        ctx.scale(scale, scale);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ctx.restore();

        return this;
    }

    // =========================================================================
    // Méthodes publiques — Paramètres & Exportation
    // =========================================================================

    /**
     * Définit le type MIME utilisé lors de l'exportation (`image/jpeg` par défaut).
     *
     * @param {string} [mimeType='image/jpeg'] - Type MIME cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Exporter en PNG</caption>
     * editor.setMimeType('image/png');
     *
     * @example <caption>Exemple 2 : Exporter en WebP</caption>
     * editor.setMimeType('image/webp');
     */
    setMimeType(mimeType = 'image/jpeg') {
        this.#mimeType = NStr.isString(mimeType) && !NStr.isEmpty(NStr.trim(mimeType))
            ? NStr.trim(mimeType)
            : 'image/jpeg';
        return this;
    }

    /**
     * Retourne le type MIME d'exportation configuré.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le type MIME</caption>
     * console.log(editor.getMimeType());
     *
     * @example <caption>Exemple 2 : Après setMimeType</caption>
     * editor.setMimeType('image/png');
     * console.log(editor.getMimeType()); // 'image/png'
     */
    getMimeType() {
        return this.#mimeType;
    }

    /**
     * Définit la largeur de l'image exportée en pixels.
     *
     * @param {number} width - Largeur cible (> 0).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir 512 px de large</caption>
     * editor.setImageWidth(512);
     *
     * @example <caption>Exemple 2 : Chaîner largeur et hauteur</caption>
     * editor.setImageWidth(800).setImageHeight(600);
     */
    setImageWidth(width) {
        const numeric = Number(width);
        if (Number.isFinite(numeric) && numeric > 0) {
            this.#imageWidth = numeric;
        }
        return this;
    }

    /**
     * Retourne la largeur d'exportation configurée en pixels.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la largeur</caption>
     * console.log(editor.getImageWidth());
     *
     * @example <caption>Exemple 2 : Vérifier après setImageWidth</caption>
     * editor.setImageWidth(640);
     * console.log(editor.getImageWidth()); // 640
     */
    getImageWidth() {
        return this.#imageWidth;
    }

    /**
     * Définit la hauteur de l'image exportée en pixels.
     *
     * @param {number} height - Hauteur cible (> 0).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir 512 px de haut</caption>
     * editor.setImageHeight(512);
     *
     * @example <caption>Exemple 2 : Chaîner avec la largeur</caption>
     * editor.setImageWidth(300).setImageHeight(300);
     */
    setImageHeight(height) {
        const numeric = Number(height);
        if (Number.isFinite(numeric) && numeric > 0) {
            this.#imageHeight = numeric;
        }
        return this;
    }

    /**
     * Retourne la hauteur d'exportation configurée en pixels.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la hauteur</caption>
     * console.log(editor.getImageHeight());
     *
     * @example <caption>Exemple 2 : Vérifier après setImageHeight</caption>
     * editor.setImageHeight(480);
     * console.log(editor.getImageHeight()); // 480
     */
    getImageHeight() {
        return this.#imageHeight;
    }

    /**
     * Définit la qualité de compression pour les formats avec perte (`0..1`).
     *
     * @param {number} [quality=0.92] - Qualité comprise entre `0` et `1`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Qualité élevée</caption>
     * editor.setQuality(0.95);
     *
     * @example <caption>Exemple 2 : Compression plus forte</caption>
     * editor.setQuality(0.75);
     */
    setQuality(quality = 0.92) {
        const numeric = Number(quality);
        this.#quality = Number.isFinite(numeric) ? Math.min(1, Math.max(0, numeric)) : 0.92;
        return this;
    }

    /**
     * Retourne le facteur de qualité configuré.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la qualité</caption>
     * console.log(editor.getQuality());
     *
     * @example <caption>Exemple 2 : Vérifier après setQuality</caption>
     * editor.setQuality(0.8);
     * console.log(editor.getQuality()); // 0.8
     */
    getQuality() {
        return this.#quality;
    }

    /**
     * Exporte l'image recadrée, pivotée et zoomée sous forme de Data URL, ou `null` si aucune image n'est chargée.
     *
     * @param {string} [mimeType=this.getMimeType()] - Type MIME de sortie.
     * @param {number} [quality=this.getQuality()] - Qualité de compression.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Exporter avec les réglages courants</caption>
     * const url = editor.getCroppedDataUrl();
     *
     * @example <caption>Exemple 2 : Exporter explicitement en PNG</caption>
     * const pngUrl = editor.getCroppedDataUrl('image/png', 1);
     */
    getCroppedDataUrl(mimeType = this.#mimeType, quality = this.#quality) {
        if (!this.#imageLoaded || !this.#imageElement || typeof document === 'undefined') {
            return null;
        }

        const img = this.#imageElement;
        const outW = this.#imageWidth;
        const outH = this.#imageHeight;

        const outCanvas = document.createElement('canvas');
        outCanvas.width = outW;
        outCanvas.height = outH;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) return null;

        const isSideways = this.#rotation === 90 || this.#rotation === 270;
        const naturalW = isSideways ? img.naturalHeight : img.naturalWidth;
        const naturalH = isSideways ? img.naturalWidth : img.naturalHeight;

        const minZoom = this.#minZoom || 1;
        const outBaseScale = Math.min(outW / naturalW, outH / naturalH) / minZoom;
        const scale = outBaseScale * this.#zoom;

        let panX = this.#panX;
        let panY = this.#panY;
        const vp = this.#viewportTag?.element;
        if (vp && typeof vp.getBoundingClientRect === 'function') {
            const vpRect = vp.getBoundingClientRect();
            const vpW = vpRect.width || this.#canvasTag?.element?.width || outW;
            const vpH = vpRect.height || this.#canvasTag?.element?.height || outH;
            const vpBaseScale = Math.max(vpW / img.naturalWidth, vpH / img.naturalHeight);
            const ratio = outBaseScale / vpBaseScale;
            panX = this.#panX * ratio;
            panY = this.#panY * ratio;
        }

        outCtx.save();
        outCtx.translate(outW / 2 + panX, outH / 2 + panY);
        outCtx.rotate((this.#rotation * Math.PI) / 180);
        outCtx.scale(scale, scale);
        outCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        outCtx.restore();

        return outCanvas.toDataURL(mimeType, quality);
    }

    /**
     * Émet l'événement `confirm` avec l'image recadrée et le fichier sélectionné éventuel.
     *
     * @param {{ base64: string|null, file?: File|null }|string|null} data - Données confirmées.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter confirm</caption>
     * editor.on('confirm', (ev) => console.log(ev.detail.base64));
     *
     * @example <caption>Exemple 2 : Déclencher la confirmation</caption>
     * editor.onConfirm({ base64: 'data:image/jpeg;base64,...', file: null });
     */
    onConfirm(data) {
        const payload = data && typeof data === 'object'
            ? data
            : { base64: data ?? null, file: this.#selectedFile };
        this.emit('confirm', {
            editor: this,
            value: payload,
            base64: payload.base64 ?? null,
            file: payload.file ?? null
        });
        return this;
    }

    /**
     * Charge une image (si fournie) et rafraîchit le canvas.
     *
     * @param {string|null} [src] - Source de l'image à charger.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir avec une image</caption>
     * editor.open('/images/portrait.jpg');
     *
     * @example <caption>Exemple 2 : Rafraîchir l'éditeur déjà ouvert</caption>
     * editor.open();
     */
    open(src) {
        if (src) {
            this.setImageSrc(src);
        }
        this.updateCanvasSize();
        this.render();
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs d'événements, l'observateur de taille et les références internes puis détruit l'éditeur.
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
        for (const cleanup of this.#cleanupFns) {
            cleanup();
        }
        this.#cleanupFns = [];

        if (this.#resizeObserver) {
            this.#resizeObserver.disconnect();
            this.#resizeObserver = null;
        }
        if (this.#imageElement) {
            this.#imageElement.onload = null;
        }

        this.#imageElement = null;
        this.#selectedFile = null;
        this.#ctx = null;
        this.#cardTag = null;
        this.#viewportTag = null;
        this.#canvasTag = null;
        this.#cropBoxTag = null;
        this.#labelRotateTag = null;
        this.#labelZoomTag = null;
        this.#btnRotateTag = null;
        this.#sliderZoomTag = null;
        this.#filePickerTag = null;
        this.#btnUploadTag = null;
        this.#btnConfirmTag = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NImageEditor`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NImageEditor} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const editor = NImageEditor.create({ src: '/images/sample.jpg' });
     *
     * @example <caption>Exemple 2 : Création avec format personnalisé</caption>
     * const editor = NImageEditor.create({ mimeType: 'image/png', imageWidth: 512, imageHeight: 512 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NImageEditor;
