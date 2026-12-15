/**
 * @file NColorPanel.js
 * @module @nlib/js-frontend/dom/components/panels/NColorPanel
 * @description Panneau sélecteur de couleur HSV/RGB/HEX avec préréglages, zone saturation/luminosité et curseur de teinte.
 * @see NTag
 * @see NButton
 * @see NEditText
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NEditText } from '../../elements/NEditText.js';

/**
 * @class NColorPanel
 * @extends NTag
 * @classdesc Panneau interactif de sélection de couleur proposant des préréglages, une zone 2D saturation/luminosité, un curseur de teinte vertical, un aperçu et un champ hexadécimal.
 *
 * @see NTag
 * @see NButton
 * @see NEditText
 *
 * @example <caption>Exemple 1 : Création d'un sélecteur de couleur</caption>
 * const picker = NColorPanel.create({ value: '#395a86' });
 * picker.on('valuechange', (ev) => {
 *     console.log(ev.detail.value);
 * });
 *
 * @example <caption>Exemple 2 : Sélection programmatique d'une couleur RGB</caption>
 * const picker = NColorPanel.create();
 * picker.selectPreset(123, 45, 63);
 * console.log(picker.getValue()); // '#7b2d3f'
 */
export class NColorPanel extends NTag {

    // =========================================================================
    // Constantes privées
    // =========================================================================

    /**
     * Préréglages de couleurs par défaut.
     * @type {Array<{ testid: string, r: number, g: number, b: number, hex: string }>}
     * @private
     */
    static #DEFAULT_PRESETS = [
        { testid: 'n-colorpanel-preset-395a86', r: 57, g: 90, b: 134, hex: '#395a86' },
        { testid: 'n-colorpanel-preset-3f5d4c', r: 63, g: 93, b: 76, hex: '#3f5d4c' },
        { testid: 'n-colorpanel-preset-7b2d3f', r: 123, g: 45, b: 63, hex: '#7b2d3f' },
        { testid: 'n-colorpanel-preset-45586b', r: 69, g: 88, b: 107, hex: '#45586b' },
        { testid: 'n-colorpanel-preset-7ea7cc', r: 126, g: 167, b: 204, hex: '#7ea7cc' },
        { testid: 'n-colorpanel-preset-cf9e5e', r: 207, g: 158, b: 94, hex: '#cf9e5e' }
    ];

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Liste des boutons de préréglage (`NButton.n-colorpanel__preset`).
     * @type {NButton[]}
     * @private
     */
    #presetButtons = [];

    /**
     * Zone 2D saturation / luminosité (`div.n-colorpanel__satval-area`).
     * @type {NTag|null}
     * @private
     */
    #satValArea = null;

    /**
     * Calque de teinte pure derrière les dégradés blanc et noir.
     * @type {NTag|null}
     * @private
     */
    #satHueLayer = null;

    /**
     * Curseur de la zone saturation / luminosité.
     * @type {NTag|null}
     * @private
     */
    #satValPointer = null;

    /**
     * Glissière verticale de teinte (`div.n-colorpanel__hue-slider`).
     * @type {NTag|null}
     * @private
     */
    #hueSlider = null;

    /**
     * Curseur de teinte.
     * @type {NTag|null}
     * @private
     */
    #huePointer = null;

    /**
     * Pastille d'aperçu de la couleur courante.
     * @type {NTag|null}
     * @private
     */
    #colorPreview = null;

    /**
     * Champ de saisie hexadécimale (`NEditText`).
     * @type {NEditText|null}
     * @private
     */
    #hexInput = null;

    /**
     * Teinte courante `[0..360]`.
     * @type {number}
     * @private
     */
    #hue = 114;

    /**
     * Saturation courante `[0..100]`.
     * @type {number}
     * @private
     */
    #saturation = 21;

    /**
     * Luminosité courante `[0..100]`.
     * @type {number}
     * @private
     */
    #brightness = 92;

    /**
     * Valeur hexadécimale courante.
     * @type {string}
     * @private
     */
    #value = '#bfebba';

    /**
     * Indique si la mise à jour provient d'une saisie directe dans le champ HEX.
     * @type {boolean}
     * @private
     */
    #fromInput = false;

    /**
     * Gestionnaires de clic des boutons de préréglage pour nettoyage.
     * @type {Array<{ button: NButton, handler: Function }>}
     * @private
     */
    #presetHandlers = [];

    /**
     * Gestionnaire de saisie sur le champ HEX.
     * @type {Function|null}
     * @private
     */
    #onHexInputHandler = null;

    /**
     * Gestionnaire `pointerdown` sur la zone saturation / luminosité.
     * @type {Function|null}
     * @private
     */
    #onSatValPointerDown = null;

    /**
     * Gestionnaire `pointerdown` sur le curseur de teinte.
     * @type {Function|null}
     * @private
     */
    #onHuePointerDown = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NColorPanel`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création avec couleur initiale</caption>
     * const panel = NColorPanel.create({ value: '#3f5d4c' });
     *
     * @example <caption>Exemple 2 : Création avec préréglages personnalisés</caption>
     * const panel = NColorPanel.create({
     *     presets: ['#ff0000', '#00ff00', '#0000ff'],
     *     value: '#ff0000'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le panneau sélecteur de couleur et construit son arborescence DOM.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {string} [options.value='#bfebba'] - Couleur initiale au format `#rrggbb`, `#rgb` ou `rgb(r, g, b)`.
     * @param {Array<string|{ r: number, g: number, b: number, hex?: string, testid?: string }>} [options.presets] - Liste de préréglages de couleurs.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomColorPanel extends NColorPanel {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-colorpanel');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const panel = NColorPanel.create({ value: '#395a86' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            value = '#bfebba',
            presets = NColorPanel.#DEFAULT_PRESETS,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-colorpanel');
        this.#buildDom(presets);
        this.#bindEvents();

        if (NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            this.setValue(value, true);
        } else {
            this.updateColorFromHsv();
        }
    }

    // =========================================================================
    // Construction interne & Événements
    // =========================================================================

    /**
     * Construit l'arborescence interne du sélecteur de couleur.
     * @param {Array} presets
     * @private
     */
    #buildDom(presets) {
        const rootDiv = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__root']
        });
        this.append(rootDiv);

        // 1. Presets
        const presetsRow = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__presets']
        });
        rootDiv.append(presetsRow);

        const list = Array.isArray(presets) ? presets : NColorPanel.#DEFAULT_PRESETS;
        list.forEach((rawPreset, index) => {
            const preset = this.#normalizePreset(rawPreset, index);
            if (!preset) return;

            const btn = NButton.create({
                classes: ['n-colorpanel__preset'],
                attrs: {
                    'data-testid': preset.testid,
                    title: preset.hex,
                    'aria-label': preset.hex
                }
            });
            btn.setStyle('backgroundColor', `rgb(${preset.r}, ${preset.g}, ${preset.b})`);

            const handler = () => {
                this.selectPreset(preset.r, preset.g, preset.b);
            };
            btn.on('click', handler);
            this.#presetHandlers.push({ button: btn, handler });
            this.#presetButtons.push(btn);
            presetsRow.append(btn);
        });

        // 2. Zone Saturation/Valeur + Teinte
        const pickerRow = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__picker-row']
        });
        rootDiv.append(pickerRow);

        this.#satValArea = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__satval-area'],
            attrs: { 'data-testid': 'color-picker-saturation-value-area' }
        });
        pickerRow.append(this.#satValArea);

        this.#satHueLayer = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__satval-layer', 'n-colorpanel__satval-hue']
        });
        this.#satHueLayer.setStyle('backgroundColor', 'rgb(26, 255, 0)');

        const satWhiteLayer = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__satval-layer', 'n-colorpanel__satval-white']
        });
        const satBlackLayer = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__satval-layer', 'n-colorpanel__satval-black']
        });

        this.#satValPointer = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__pointer', 'n-colorpanel__satval-pointer'],
            attrs: {
                role: 'slider',
                tabindex: 0,
                'aria-label': 'Color',
                'aria-valuemin': 0,
                'aria-valuemax': 100,
                'aria-valuenow': this.#saturation,
                'aria-valuetext': `Saturation ${this.#saturation}%, Brightness ${this.#brightness}%`
            }
        });
        this.#satValPointer.setStyle({
            left: '21%',
            top: '8%',
            backgroundColor: 'rgb(191, 235, 186)'
        });

        this.#satValArea.append(this.#satHueLayer, satWhiteLayer, satBlackLayer, this.#satValPointer);

        this.#hueSlider = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__hue-slider'],
            attrs: { 'data-testid': 'color-picker-hue-slider' }
        });
        pickerRow.append(this.#hueSlider);

        this.#huePointer = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__pointer', 'n-colorpanel__hue-pointer'],
            attrs: {
                role: 'slider',
                tabindex: 0,
                'aria-label': 'Hue',
                'aria-orientation': 'vertical',
                'aria-valuemin': 0,
                'aria-valuemax': 360,
                'aria-valuenow': this.#hue
            }
        });
        this.#huePointer.setStyle({
            left: '50%',
            top: '31.6667%',
            backgroundColor: 'rgb(26, 255, 0)'
        });
        this.#hueSlider.append(this.#huePointer);

        // 3. Aperçu + Champ HEX
        const bottomRow = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__bottom-row']
        });
        rootDiv.append(bottomRow);

        this.#colorPreview = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__preview']
        });
        this.#colorPreview.setStyle('backgroundColor', 'rgb(191, 235, 186)');
        bottomRow.append(this.#colorPreview);

        const hexWrapper = NTag.create({
            tagName: 'div',
            classes: ['n-colorpanel__hex-wrapper']
        });
        bottomRow.append(hexWrapper);

        this.#hexInput = NEditText.create({
            type: 'text',
            classes: ['n-colorpanel__hex-input'],
            maxLength: 7,
            autocomplete: 'off',
            value: this.#value,
            attrs: {
                'data-testid': 'color-picker-hex-input'
            }
        });
        hexWrapper.append(this.#hexInput);
    }

    /**
     * Normalise un préréglage fourni sous forme de chaîne ou d'objet.
     * @param {string|Object} preset
     * @param {number} index
     * @returns {{ testid: string, r: number, g: number, b: number, hex: string }|null}
     * @private
     */
    #normalizePreset(preset, index) {
        if (NStr.isString(preset)) {
            const rgb = this.hexToRgb(preset);
            if (!rgb) return null;
            const hex = this.rgbToHex(rgb.r, rgb.g, rgb.b);
            return {
                testid: `n-colorpanel-preset-${index}`,
                r: rgb.r,
                g: rgb.g,
                b: rgb.b,
                hex
            };
        }
        if (preset && typeof preset === 'object') {
            const r = Number(preset.r);
            const g = Number(preset.g);
            const b = Number(preset.b);
            if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
                return null;
            }
            const hex = NStr.isString(preset.hex) ? preset.hex : this.rgbToHex(r, g, b);
            return {
                testid: NStr.isString(preset.testid) ? preset.testid : `n-colorpanel-preset-${index}`,
                r,
                g,
                b,
                hex
            };
        }
        return null;
    }

    /**
     * Attache les écouteurs de saisie HEX et de glisser-déposer sur les deux zones.
     * @private
     */
    #bindEvents() {
        this.#onHexInputHandler = () => {
            if (!this.#hexInput) return;
            const raw = NStr.trim(this.#hexInput.getValue());
            const rgb = this.hexToRgb(raw);
            if (!rgb) return;
            this.#fromInput = true;
            this.selectPreset(rgb.r, rgb.g, rgb.b);
            this.#fromInput = false;
        };
        this.#hexInput?.on('input', this.#onHexInputHandler);

        const areaEl = this.#satValArea?.element;
        if (areaEl) {
            this.#onSatValPointerDown = (evt) => {
                if (typeof areaEl.setPointerCapture === 'function' && evt.pointerId !== undefined) {
                    try {
                        areaEl.setPointerCapture(evt.pointerId);
                    } catch {
                        // Ignore en environnement de test sans capture active
                    }
                }
                this.onSatValMove(evt);

                const onPointerMove = (moveEvt) => this.onSatValMove(moveEvt);
                const onPointerUp = () => {
                    areaEl.removeEventListener('pointermove', onPointerMove);
                    areaEl.removeEventListener('pointerup', onPointerUp);
                    areaEl.removeEventListener('pointercancel', onPointerUp);
                };

                areaEl.addEventListener('pointermove', onPointerMove);
                areaEl.addEventListener('pointerup', onPointerUp);
                areaEl.addEventListener('pointercancel', onPointerUp);
            };
            areaEl.addEventListener('pointerdown', this.#onSatValPointerDown);
        }

        const hueEl = this.#hueSlider?.element;
        if (hueEl) {
            this.#onHuePointerDown = (evt) => {
                if (typeof hueEl.setPointerCapture === 'function' && evt.pointerId !== undefined) {
                    try {
                        hueEl.setPointerCapture(evt.pointerId);
                    } catch {
                        // Ignore en environnement de test sans capture active
                    }
                }
                this.onHueMove(evt);

                const onPointerMove = (moveEvt) => this.onHueMove(moveEvt);
                const onPointerUp = () => {
                    hueEl.removeEventListener('pointermove', onPointerMove);
                    hueEl.removeEventListener('pointerup', onPointerUp);
                    hueEl.removeEventListener('pointercancel', onPointerUp);
                };

                hueEl.addEventListener('pointermove', onPointerMove);
                hueEl.addEventListener('pointerup', onPointerUp);
                hueEl.addEventListener('pointercancel', onPointerUp);
            };
            hueEl.addEventListener('pointerdown', this.#onHuePointerDown);
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne la liste des boutons de préréglages de couleurs.
     *
     * @returns {NButton[]}
     *
     * @example <caption>Exemple 1 : Compter les préréglages</caption>
     * console.log(panel.getPresetButtonTags().length);
     *
     * @example <caption>Exemple 2 : Cliquer sur le premier préréglage</caption>
     * panel.getPresetButtonTags()[0]?.element.click();
     */
    getPresetButtonTags() {
        return [...this.#presetButtons];
    }

    /**
     * Retourne la zone 2D saturation / luminosité.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à la zone saturation/luminosité</caption>
     * const area = panel.getSatValAreaTag();
     *
     * @example <caption>Exemple 2 : Lire son attribut data-testid</caption>
     * console.log(panel.getSatValAreaTag()?.getAttr('data-testid'));
     */
    getSatValAreaTag() {
        return this.#satValArea;
    }

    /**
     * Retourne la glissière verticale de teinte.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au curseur de teinte</caption>
     * const slider = panel.getHueSliderTag();
     *
     * @example <caption>Exemple 2 : Lire son attribut data-testid</caption>
     * console.log(panel.getHueSliderTag()?.getAttr('data-testid'));
     */
    getHueSliderTag() {
        return this.#hueSlider;
    }

    /**
     * Retourne la pastille d'aperçu de couleur.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'aperçu</caption>
     * const preview = panel.getColorPreviewTag();
     *
     * @example <caption>Exemple 2 : Lire la couleur d'arrière-plan</caption>
     * console.log(panel.getColorPreviewTag()?.element.style.backgroundColor);
     */
    getColorPreviewTag() {
        return this.#colorPreview;
    }

    /**
     * Retourne le champ de saisie hexadécimale (`NEditText`).
     *
     * @returns {NEditText|null}
     *
     * @example <caption>Exemple 1 : Accéder au champ HEX</caption>
     * const input = panel.getHexInputTag();
     *
     * @example <caption>Exemple 2 : Lire la valeur affichée</caption>
     * console.log(panel.getHexInputTag()?.getValue());
     */
    getHexInputTag() {
        return this.#hexInput;
    }

    // =========================================================================
    // Méthodes publiques — Interactions & Calculs HSV / RGB / HEX
    // =========================================================================

    /**
     * Met à jour la saturation et la luminosité à partir d'un événement pointeur sur la zone 2D.
     *
     * @param {PointerEvent|MouseEvent|{ clientX: number, clientY: number }} evt - Événement contenant les coordonnées pointeur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler un déplacement pointeur</caption>
     * panel.onSatValMove({ clientX: 50, clientY: 20 });
     *
     * @example <caption>Exemple 2 : Chaîner après mise à jour</caption>
     * const hex = panel.onSatValMove({ clientX: 100, clientY: 0 }).getValue();
     */
    onSatValMove(evt) {
        const areaEl = this.#satValArea?.element;
        if (!areaEl || !evt) return this;

        const rect = areaEl.getBoundingClientRect();
        const width = rect.width || 1;
        const height = rect.height || 1;

        const x = Math.min(1, Math.max(0, (evt.clientX - rect.left) / width));
        const y = Math.min(1, Math.max(0, (evt.clientY - rect.top) / height));

        this.#saturation = Math.round(x * 100);
        this.#brightness = Math.round((1 - y) * 100);

        this.#satValPointer?.setStyle({
            left: `${x * 100}%`,
            top: `${y * 100}%`
        });
        this.#satValPointer?.setAttr('aria-valuenow', String(this.#saturation));
        this.#satValPointer?.setAttr(
            'aria-valuetext',
            `Saturation ${this.#saturation}%, Brightness ${this.#brightness}%`
        );

        return this.updateColorFromHsv();
    }

    /**
     * Met à jour la teinte à partir d'un événement pointeur sur la glissière verticale.
     *
     * @param {PointerEvent|MouseEvent|{ clientY: number }} evt - Événement contenant la coordonnée verticale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Simuler un déplacement sur la teinte</caption>
     * panel.onHueMove({ clientY: 60 });
     *
     * @example <caption>Exemple 2 : Lire la nouvelle couleur après déplacement</caption>
     * const hex = panel.onHueMove({ clientY: 0 }).getValue();
     */
    onHueMove(evt) {
        const hueEl = this.#hueSlider?.element;
        if (!hueEl || !evt) return this;

        const rect = hueEl.getBoundingClientRect();
        const height = rect.height || 1;

        const y = Math.min(1, Math.max(0, (evt.clientY - rect.top) / height));
        this.#hue = Math.round(y * 360);

        this.#huePointer?.setStyle('top', `${y * 100}%`);
        this.#huePointer?.setAttr('aria-valuenow', String(this.#hue));

        const pureRgb = this.hsvToRgb(this.#hue, 100, 100);
        const pureColor = `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`;
        this.#satHueLayer?.setStyle('backgroundColor', pureColor);
        this.#huePointer?.setStyle('backgroundColor', pureColor);

        return this.updateColorFromHsv();
    }

    /**
     * Recalcule la couleur RGB et HEX depuis l'état HSV courant et actualise l'interface.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Synchroniser l'affichage</caption>
     * panel.updateColorFromHsv();
     *
     * @example <caption>Exemple 2 : Lire la valeur après recalcul</caption>
     * console.log(panel.updateColorFromHsv().getValue());
     */
    updateColorFromHsv(overrideHex = null) {
        const rgb = this.hsvToRgb(this.#hue, this.#saturation, this.#brightness);
        const hex = overrideHex || this.rgbToHex(rgb.r, rgb.g, rgb.b);
        const rgbColor = overrideHex ? overrideHex : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;

        this.#satValPointer?.setStyle('backgroundColor', rgbColor);
        this.#colorPreview?.setStyle('backgroundColor', rgbColor);

        if (this.#hexInput && !this.#fromInput && !NStr.equals(hex, this.#hexInput.getValue())) {
            this.#hexInput.setValue(hex);
        }

        return this.setValue(hex, false);
    }

    /**
     * Sélectionne une couleur RGB et synchronise les curseurs, l'aperçu et le champ HEX.
     *
     * @param {number} r - Composante rouge `[0..255]`.
     * @param {number} g - Composante verte `[0..255]`.
     * @param {number} b - Composante bleue `[0..255]`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner un bleu</caption>
     * panel.selectPreset(57, 90, 134);
     *
     * @example <caption>Exemple 2 : Sélectionner du blanc pur</caption>
     * panel.selectPreset(255, 255, 255);
     */
    selectPreset(r, g, b) {
        const hsv = this.rgbToHsv(Number(r), Number(g), Number(b));

        this.#hue = hsv.h;
        this.#saturation = hsv.s;
        this.#brightness = hsv.v;

        this.#satValPointer?.setStyle({
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`
        });
        this.#satValPointer?.setAttr('aria-valuenow', String(hsv.s));
        this.#satValPointer?.setAttr(
            'aria-valuetext',
            `Saturation ${hsv.s}%, Brightness ${hsv.v}%`
        );

        this.#huePointer?.setStyle('top', `${(hsv.h / 360) * 100}%`);
        this.#huePointer?.setAttr('aria-valuenow', String(hsv.h));

        const pureRgb = this.hsvToRgb(hsv.h, 100, 100);
        const pureColor = `rgb(${pureRgb.r}, ${pureRgb.g}, ${pureRgb.b})`;
                this.#satHueLayer?.setStyle('backgroundColor', pureColor);
        this.#huePointer?.setStyle('backgroundColor', pureColor);

        const exactHex = this.rgbToHex(Number(r), Number(g), Number(b));
        return this.updateColorFromHsv(exactHex);
    }

    /**
     * Définit la couleur courante à partir d'une chaîne `#hex` ou `rgb(r, g, b)`.
     *
     * @param {string} val - Couleur cible.
     * @param {boolean} [toChange=true] - Indique si les curseurs doivent être recalculés depuis `val`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer une couleur hexadécimale</caption>
     * panel.setValue('#7b2d3f');
     *
     * @example <caption>Exemple 2 : Appliquer une couleur RGB</caption>
     * panel.setValue('rgb(63, 93, 76)');
     */
    setValue(val, toChange = true) {
        const normalized = NStr.isString(val) ? NStr.trim(val) : String(val ?? '');
        this.#value = normalized;

        if (toChange) {
            if (NStr.contains(normalized, 'rgb(')) {
                const match = normalized.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
                if (match) {
                    return this.selectPreset(Number(match[1]), Number(match[2]), Number(match[3]));
                }
            } else if (NStr.contains(normalized, '#')) {
                const rgb = this.hexToRgb(normalized);
                if (rgb) {
                    return this.selectPreset(rgb.r, rgb.g, rgb.b);
                }
            } else {
                return this.updateColorFromHsv();
            }
        }

        this.onValueChange(this.#value);
        return this;
    }

    /**
     * Retourne la valeur hexadécimale courante de la couleur sélectionnée.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la couleur courante</caption>
     * console.log(panel.getValue());
     *
     * @example <caption>Exemple 2 : Lire après setValue</caption>
     * panel.setValue('#cf9e5e');
     * console.log(panel.getValue()); // '#cf9e5e'
     */
    getValue() {
        return this.#value;
    }

    /**
     * Émet l'événement personnalisé `valuechange` avec la valeur courante.
     *
     * @param {string} value - Valeur hexadécimale courante.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter valuechange</caption>
     * panel.on('valuechange', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement la notification</caption>
     * panel.onValueChange('#395a86');
     */
    onValueChange(value) {
        this.emit('valuechange', { panel: this, value });
        return this;
    }

    /**
     * Convertit une couleur HSV `(h [0..360], s [0..100], v [0..100])` en composantes RGB `[0..255]`.
     *
     * @param {number} h - Teinte `[0..360]`.
     * @param {number} s - Saturation `[0..100]`.
     * @param {number} v - Luminosité `[0..100]`.
     * @returns {{ r: number, g: number, b: number }}
     *
     * @example <caption>Exemple 1 : Rouge pur</caption>
     * console.log(panel.hsvToRgb(0, 100, 100)); // { r: 255, g: 0, b: 0 }
     *
     * @example <caption>Exemple 2 : Noir</caption>
     * console.log(panel.hsvToRgb(0, 0, 0)); // { r: 0, g: 0, b: 0 }
     */
    hsvToRgb(h, s, v) {
        const sat = Math.min(100, Math.max(0, s)) / 100;
        const val = Math.min(100, Math.max(0, v)) / 100;
        const hue = ((h % 360) + 360) % 360;

        const c = val * sat;
        const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = val - c;

        let r = 0;
        let g = 0;
        let b = 0;
        if (hue < 60) { r = c; g = x; b = 0; }
        else if (hue < 120) { r = x; g = c; b = 0; }
        else if (hue < 180) { r = 0; g = c; b = x; }
        else if (hue < 240) { r = 0; g = x; b = c; }
        else if (hue < 300) { r = x; g = 0; b = c; }
        else { r = c; g = 0; b = x; }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((b + m) * 255)
        };
    }

    /**
     * Convertit une couleur RGB `[0..255]` en coordonnées HSV `(h [0..360], s [0..100], v [0..100])`.
     *
     * @param {number} r - Rouge `[0..255]`.
     * @param {number} g - Vert `[0..255]`.
     * @param {number} b - Bleu `[0..255]`.
     * @returns {{ h: number, s: number, v: number }}
     *
     * @example <caption>Exemple 1 : Vert pur</caption>
     * console.log(panel.rgbToHsv(0, 255, 0)); // { h: 120, s: 100, v: 100 }
     *
     * @example <caption>Exemple 2 : Blanc</caption>
     * console.log(panel.rgbToHsv(255, 255, 255)); // { h: 0, s: 0, v: 100 }
     */
    rgbToHsv(r, g, b) {
        const rn = Math.min(255, Math.max(0, r)) / 255;
        const gn = Math.min(255, Math.max(0, g)) / 255;
        const bn = Math.min(255, Math.max(0, b)) / 255;

        const max = Math.max(rn, gn, bn);
        const min = Math.min(rn, gn, bn);
        const delta = max - min;

        let h = 0;
        if (delta !== 0) {
            if (max === rn) h = 60 * (((gn - bn) / delta) % 6);
            else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
            else h = 60 * ((rn - gn) / delta + 4);
        }
        if (h < 0) h += 360;

        const s = max === 0 ? 0 : delta / max;
        const v = max;

        return {
            h: Math.round(h),
            s: Math.round(s * 100),
            v: Math.round(v * 100)
        };
    }

    /**
     * Convertit des composantes RGB `[0..255]` en chaîne hexadécimale `#rrggbb`.
     *
     * @param {number} r - Rouge `[0..255]`.
     * @param {number} g - Vert `[0..255]`.
     * @param {number} b - Bleu `[0..255]`.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Convertir un bleu</caption>
     * console.log(panel.rgbToHex(57, 90, 134)); // '#395a86'
     *
     * @example <caption>Exemple 2 : Convertir du noir</caption>
     * console.log(panel.rgbToHex(0, 0, 0)); // '#000000'
     */
    rgbToHex(r, g, b) {
        const toHex = (n) => {
            const clamped = Math.min(255, Math.max(0, Math.round(n)));
            return NStr.padStart(clamped.toString(16), 2, '0');
        };
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    /**
     * Convertit une chaîne hexadécimale (`#rgb` ou `#rrggbb`) en composantes RGB `{ r, g, b }`, ou `null` si invalide.
     *
     * @param {string} hex - Chaîne hexadécimale à analyser.
     * @returns {{ r: number, g: number, b: number }|null}
     *
     * @example <caption>Exemple 1 : Format 6 caractères</caption>
     * console.log(panel.hexToRgb('#395a86')); // { r: 57, g: 90, b: 134 }
     *
     * @example <caption>Exemple 2 : Format court 3 caractères</caption>
     * console.log(panel.hexToRgb('#fff')); // { r: 255, g: 255, b: 255 }
     */
    hexToRgb(hex) {
        if (!NStr.isString(hex)) return null;
        let clean = NStr.trim(hex).replace(/^#/, '');
        if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(clean)) {
            return null;
        }
        if (clean.length === 3) {
            clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
        }
        return {
            r: parseInt(clean.substring(0, 2), 16),
            g: parseInt(clean.substring(2, 4), 16),
            b: parseInt(clean.substring(4, 6), 16)
        };
    }

    /**
     * Calcule la couleur de contraste recommandée (`#000000` ou `#ffffff`) pour un fond RGB donné.
     *
     * @param {number} r - Rouge `[0..255]`.
     * @param {number} g - Vert `[0..255]`.
     * @param {number} b - Bleu `[0..255]`.
     * @returns {'#000000'|'#ffffff'}
     *
     * @example <caption>Exemple 1 : Contraste sur fond clair</caption>
     * console.log(panel.getContrastColor(255, 255, 255)); // '#000000'
     *
     * @example <caption>Exemple 2 : Contraste sur fond foncé</caption>
     * console.log(panel.getContrastColor(20, 30, 40)); // '#ffffff'
     */
    getContrastColor(r, g, b) {
        const brightness = (r * 299 + g * 587 + b * 114) / 1000;
        return brightness > 128 ? '#000000' : '#ffffff';
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs d'événements et références internes puis détruit le panneau.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le sélecteur</caption>
     * panel.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * panel.destroy();
     */
    destroy() {
        for (const { button, handler } of this.#presetHandlers) {
            button.off('click', handler);
        }
        this.#presetHandlers = [];
        this.#presetButtons = [];

        if (this.#hexInput && this.#onHexInputHandler) {
            this.#hexInput.off('input', this.#onHexInputHandler);
        }
        this.#onHexInputHandler = null;

        if (this.#satValArea?.element && this.#onSatValPointerDown) {
            this.#satValArea.element.removeEventListener('pointerdown', this.#onSatValPointerDown);
        }
        this.#onSatValPointerDown = null;

        if (this.#hueSlider?.element && this.#onHuePointerDown) {
            this.#hueSlider.element.removeEventListener('pointerdown', this.#onHuePointerDown);
        }
        this.#onHuePointerDown = null;

        this.#satValArea = null;
        this.#satHueLayer = null;
        this.#satValPointer = null;
        this.#hueSlider = null;
        this.#huePointer = null;
        this.#colorPreview = null;
        this.#hexInput = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NColorPanel`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NColorPanel} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création avec couleur</caption>
     * const panel = NColorPanel.create({ value: '#395a86' });
     *
     * @example <caption>Exemple 2 : Création par défaut</caption>
     * const panel = NColorPanel.create();
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NColorPanel;
