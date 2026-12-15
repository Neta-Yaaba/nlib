/**
 * @file NInputColor.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputColor
 * @description Composant de saisie de couleur héritant de `NInputText`, intégrant une pastille cliquable, un `NPopup` et un `NColorPanel`.
 * @see NInputText
 * @see NColorPanel
 * @see NPopup
 * @see NButton
 */

import { NStr } from '../../../../backend/index.js';
import { NColorPanel } from '../panels/NColorPanel.js';
import { NPopup } from '../panels/NPopup.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputColor
 * @extends NInputText
 * @classdesc Champ de sélection de couleur combinant une saisie texte hexadécimale (`NInputText`), une pastille bouton d'aperçu et un panneau `NColorPanel` affiché dans un `NPopup`.
 *
 * @see NInputText
 * @see NColorPanel
 * @see NPopup
 *
 * @example <caption>Exemple 1 : Sélecteur de couleur avec valeur initiale</caption>
 * const accent = NInputColor.create({
 *     label: 'Couleur principale',
 *     value: '#395a86'
 * });
 *
 * @example <caption>Exemple 2 : Sélecteur avec écoute des changements</caption>
 * const bgColor = NInputColor.create({ label: 'Arrière-plan' });
 * bgColor.on('valuechange', (ev) => console.log(ev.detail.value));
 */
export class NInputColor extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #swatchButtonTag = null;
    #colorPopupTag = null;
    #colorPanelTag = null;
    #isSyncing = false;
    #onSwatchClickHandler = null;
    #onPanelChangeHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputColor`.
     *
    /**
     * Crée une instance brute de `NInputColor` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const colorInput = NInputColor.create({ label: 'Couleur' });
     *
     * @example <caption>Exemple 2 : Instanciation avec couleur initiale</caption>
     * const colorInput = NInputColor.create({ label: 'Thème', value: '#2563eb' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ couleur, sa pastille et son panneau de sélection.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {Object} [options.colorPanelOptions] - Options transmises à `NColorPanel`.
     * @param {Object} [options.popupOptions] - Options transmises à `NPopup`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const colorInput = NInputColor.create({ label: 'Couleur' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputColor extends NInputColor {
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
            colorPanelOptions = {},
            popupOptions = {},
            placeholder = '#000000',
            value,
            ...textOpts
        } = opts;

        super.init({
            placeholder,
            ...textOpts
        });

        this.addClass('n-inputcolor');

        this.#swatchButtonTag = this.addInputButton({
            classes: ['n-inputcolor__swatch-btn'],
            attrs: {
                'aria-label': 'Choisir une couleur',
                title: 'Choisir une couleur'
            }
        }, 0);

        if (this.isDisabled()) {
            this.#swatchButtonTag.setDisabled(true);
        }

        this.#onSwatchClickHandler = () => {
            if (this.isEnabled()) {
                this.toggleColorPopup();
            }
        };
        this.#swatchButtonTag.on('click', this.#onSwatchClickHandler);

        this.#initPopupAndPanel(colorPanelOptions, popupOptions, value);

        if (value !== undefined) {
            this.setValue(value);
        } else {
            this.#syncSwatch(null);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #initPopupAndPanel(colorPanelOptions, popupOptions, initialValue) {
        this.#colorPanelTag = NColorPanel.create({
            ...colorPanelOptions,
            ...(initialValue !== undefined && initialValue !== null ? { value: initialValue } : {})
        });

        this.#onPanelChangeHandler = (ev) => {
            if (this.#isSyncing) return;
            const nextColor = ev?.detail?.value ?? ev?.value ?? this.#colorPanelTag?.getValue() ?? null;
            this.#isSyncing = true;
            this.setValue(nextColor);
            this.#isSyncing = false;
        };
        this.#colorPanelTag.on('valuechange', this.#onPanelChangeHandler);

        this.#colorPopupTag = NPopup.create({
            classes: ['n-inputcolor__popup'],
            indexedTag: this.getStyleContainerTag() || this.#swatchButtonTag,
            actionTag: this.#swatchButtonTag,
            floatPositionX: 'left',
            floatPositionY: 'bottomtop',
            floatWidth: 'auto',
            floatHeight: 'auto',
            ...popupOptions
        });
        this.#colorPopupTag.append(this.#colorPanelTag);
    }

    #syncSwatch(color) {
        const swatchEl = this.#swatchButtonTag?.element;
        if (!swatchEl) return;
        const normalized = NStr.isString(color) ? NStr.trim(color) : '';
        swatchEl.style.backgroundColor = !NStr.isEmpty(normalized) ? normalized : 'transparent';
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs & Popup
    // =========================================================================

    /**
     * Retourne le bouton pastille d'aperçu de couleur (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton pastille</caption>
     * const swatch = colorInput.getSwatchButtonTag();
     *
     * @example <caption>Exemple 2 : Vérifier la couleur de fond du bouton</caption>
     * console.log(colorInput.getSwatchButtonTag()?.element.style.backgroundColor);
     */
    getSwatchButtonTag() {
        return this.#swatchButtonTag;
    }

    /**
     * Retourne le `NPopup` contenant le panneau de sélection de couleur.
     *
     * @returns {NPopup|null}
     *
     * @example <caption>Exemple 1 : Accéder au popup</caption>
     * const popup = colorInput.getColorPopupTag();
     *
     * @example <caption>Exemple 2 : Vérifier si le popup est affiché</caption>
     * console.log(colorInput.getColorPopupTag()?.isShow());
     */
    getColorPopupTag() {
        return this.#colorPopupTag;
    }

    /**
     * Retourne l'instance `NColorPanel` embarquée dans le popup.
     *
     * @returns {NColorPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au NColorPanel</caption>
     * const panel = colorInput.getColorPanelTag();
     *
     * @example <caption>Exemple 2 : Sélectionner un préréglage RGB</caption>
     * colorInput.getColorPanelTag()?.selectPreset(57, 90, 134);
     */
    getColorPanelTag() {
        return this.#colorPanelTag;
    }

    /**
     * Affiche le popup contenant le sélecteur `NColorPanel`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir le sélecteur de couleur</caption>
     * colorInput.showColorPopup();
     *
     * @example <caption>Exemple 2 : Ouvrir puis vérifier l'état</caption>
     * colorInput.showColorPopup();
     * console.log(colorInput.getColorPopupTag().isShow()); // true
     */
    showColorPopup() {
        if (this.isDisabled()) return this;
        const currentVal = this.getValue();
        if (currentVal && this.#colorPanelTag) {
            this.#isSyncing = true;
            this.#colorPanelTag.setValue(currentVal, false);
            this.#isSyncing = false;
        }
        this.#colorPopupTag?.show();
        this.#colorPopupTag?.applyFloatPosition?.();
        return this;
    }

    /**
     * Masque le popup du sélecteur de couleur.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Fermer le sélecteur</caption>
     * colorInput.hideColorPopup();
     *
     * @example <caption>Exemple 2 : Fermer après sélection</caption>
     * colorInput.setValue('#16a34a').hideColorPopup();
     */
    hideColorPopup() {
        this.#colorPopupTag?.hide();
        return this;
    }

    /**
     * Ouvre ou ferme le popup du sélecteur de couleur selon son état courant.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer l'affichage du popup</caption>
     * colorInput.toggleColorPopup();
     *
     * @example <caption>Exemple 2 : Basculer deux fois</caption>
     * colorInput.toggleColorPopup().toggleColorPopup();
     */
    toggleColorPopup() {
        if (this.#colorPopupTag?.isShow()) {
            return this.hideColorPopup();
        }
        return this.showColorPopup();
    }

    // =========================================================================
    // Méthodes publiques — Valeur, Synchronisation & État
    // =========================================================================

    /**
     * Synchronise la pastille et le `NColorPanel` lors d'une saisie texte utilisateur.
     *
     * @param {*} value - Valeur saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Saisir un code hexadécimal</caption>
     * colorInput.onInputValueChange('#7b2d3f');
     *
     * @example <caption>Exemple 2 : Effacer la saisie</caption>
     * colorInput.onInputValueChange('');
     */
    onInputValueChange(value) {
        super.onInputValueChange(value);
        this.#syncSwatch(value);
        if (!this.#isSyncing && NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            this.#isSyncing = true;
            this.#colorPanelTag?.setValue(NStr.trim(value), false);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Synchronise la pastille, le champ texte et le `NColorPanel` lorsque la valeur change.
     *
     * @param {*} value - Nouvelle valeur couleur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer une couleur</caption>
     * colorInput.onValueChange('#cf9e5e');
     *
     * @example <caption>Exemple 2 : Effacer la couleur</caption>
     * colorInput.onValueChange(null);
     */
    onValueChange(value) {
        super.onValueChange(value);
        this.#syncSwatch(value);
        if (!this.#isSyncing && NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            this.#isSyncing = true;
            this.#colorPanelTag?.setValue(NStr.trim(value), false);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Définit la valeur couleur du composant et synchronise la pastille et le `NColorPanel`.
     *
     * @param {string|null} value - Code couleur (ex. `'#395a86'`) ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une couleur hexadécimale</caption>
     * colorInput.setValue('#395a86');
     *
     * @example <caption>Exemple 2 : Effacer la couleur</caption>
     * colorInput.setValue(null);
     */
    setValue(value) {
        super.setValue(value);
        this.#syncSwatch(value);
        if (NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            const wasSyncing = this.#isSyncing;
            this.#isSyncing = true;
            this.#colorPanelTag?.setValue(NStr.trim(value), false);
            this.#isSyncing = wasSyncing;
        }
        return this;
    }

    /**
     * Réinitialise le champ couleur et la pastille d'aperçu.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser la couleur</caption>
     * colorInput.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redonner le focus</caption>
     * colorInput.reset().requestFocus();
     */
    reset() {
        this.#syncSwatch(null);
        return super.reset();
    }

    /**
     * Désactive ou réactive le champ, le bouton pastille et ferme le popup si désactivé.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le sélecteur</caption>
     * colorInput.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le sélecteur</caption>
     * colorInput.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        const flag = this.isDisabled();
        this.#swatchButtonTag?.setDisabled(flag);
        if (flag) {
            this.hideColorPopup();
        }
        return this;
    }

    /**
     * Nettoie les écouteurs internes et détruit le `NColorPanel` et le `NPopup` puis le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ couleur</caption>
     * colorInput.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * colorInput.destroy();
     */
    destroy() {
        if (this.#swatchButtonTag && this.#onSwatchClickHandler) {
            this.#swatchButtonTag.off('click', this.#onSwatchClickHandler);
        }
        if (this.#colorPanelTag && this.#onPanelChangeHandler) {
            this.#colorPanelTag.off('valuechange', this.#onPanelChangeHandler);
        }
        this.#onSwatchClickHandler = null;
        this.#onPanelChangeHandler = null;
        this.#colorPanelTag?.destroy();
        this.#colorPopupTag?.destroy();
        this.#swatchButtonTag = null;
        this.#colorPanelTag = null;
        this.#colorPopupTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputColor`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputColor} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const colorInput = NInputColor.create({ label: 'Couleur' });
     *
     * @example <caption>Exemple 2 : Création avec valeur initiale</caption>
     * const colorInput = NInputColor.create({ label: 'Thème', value: '#2563eb' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputColor;
