/**
 * @file NButton.js
 * @module @nlib/js-frontend/dom/elements/NButton
 * @description Composant bouton de NLib permettant d'afficher un texte, une icône, un état de chargement et de gérer les interactions utilisateur.
 * @see NTag
 * @see NImage
 */

import { NTag } from './NTag.js';
import { NImage } from './NImage.js';

/**
 * @class NButton
 * @extends NTag
 * @classdesc Représente un bouton interactif avec support du texte traduisible, d'une icône et des états désactivé ou en chargement.
 *
 * @see NTag
 * @see NImage
 *
 * @example <caption>Exemple 1 : Bouton principal avec texte et icône</caption>
 * const saveBtn = new NButton({
 *     text: 'Enregistrer',
 *     icon: '/icons/check.svg',
 *     type: 'submit'
 * }).mount('#actions');
 *
 * @example <caption>Exemple 2 : Bouton avec état de chargement et traduction</caption>
 * const submitBtn = new NButton({
 *     type: 'submit',
 *     textId: 'actions.submit'
 * });
 * submitBtn.applyLanguage().setLoading(true);
 *
 * @example <caption>Exemple 3 : Bouton icône seule avec texte alternatif traduit</caption>
 * const iconBtn = new NButton({
 *     icon: '/icons/delete.svg'
 * }).setAltTextId('actions.delete');
 */
export class NButton extends NTag {

    // =========================================================================
    // Constantes statiques privées
    // =========================================================================

    /**
     * Ensemble des valeurs valides pour l'attribut HTML `type` du bouton.
     * @type {Set<string>}
     * @private
     */
    static #VALID_TYPES = new Set(['button', 'submit', 'reset']);

    /**
     * Ensemble des positions valides pour l'icône par rapport au texte.
     * @type {Set<string>}
     * @private
     */
    static #VALID_POSITIONS = new Set(['left', 'right', 'top', 'bottom']);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Élément interne affichant le texte (`span.n-button__text`).
     * @type {NTag|null}
     * @private
     */
    #textTag = null;

    /**
     * Élément interne affichant l'icône (`NImage` ou `NTag`).
     * @type {NTag|null}
     * @private
     */
    #iconTag = null;

    /**
     * Élément interne affichant l'indicateur de chargement (`span.n-button__spinner`).
     * @type {NTag|null}
     * @private
     */
    #spinnerTag = null;

    /**
     * Position de l'icône par rapport au texte (`left`, `right`, `top`, `bottom`).
     * @type {'left'|'right'|'top'|'bottom'}
     * @private
     */
    #iconPosition = 'left';

    /**
     * État `disabled` explicite configuré par l'utilisateur.
     * @type {boolean}
     * @private
     */
    #disabled = false;

    /**
     * État `loading` courant du bouton.
     * @type {boolean}
     * @private
     */
    #loading = false;

    /**
     * Valeur d'`aria-label` générée automatiquement depuis `icon.alt` en mode icône seule.
     * @type {string}
     * @private
     */
    #autoAriaLabel = '';

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NButton`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou texte du bouton.
     * @param {string} [options.text] - Texte du bouton.
     * @param {string|{ type?: 'image'|'emoji', value: string, alt?: string, attrs?: Object }|null} [options.icon] - URL d'image (`string` équivalent à `{ type: 'image', value: url }`) ou objet `{ type: 'image'|'emoji', value }`.
     * @param {'left'|'right'|'top'|'bottom'} [options.iconPosition='left'] - Position de l'icône.
     * @param {boolean} [options.disabled=false] - Désactive le bouton.
     * @param {boolean} [options.loading=false] - Active l'indicateur de chargement.
     * @param {'button'|'submit'|'reset'} [options.type='button'] - Type HTML du bouton.
     * @param {string|string[]|null} [options.textId] - Clé de traduction `NLang` pour le texte du bouton.
     * @param {Object<string, any>} [options.textParams] - Paramètres dynamiques transmis à `NLang.get()`.
     *
     * @example <caption>Exemple 1 : Instanciation rapide par texte</caption>
     * const btn = new NButton('Valider');
     *
     * @example <caption>Exemple 2 : Bouton avec icône emoji ou image</caption>
     * const closeBtn = new NButton({
     *     icon: { type: 'emoji', value: '🚀' },
     *     text: 'Lancer'
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { text: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            text,
            textId,
            textParams,
            icon,
            iconPosition = 'left',
            disabled = false,
            loading = false,
            type = 'button',
            ...tagOpts
        } = opts;

        super({ ...tagOpts, tagName: 'button', html: undefined });

        this.addClass('n-button');
        this.setIconPosition(iconPosition);
        this.setType(type);

        if (icon !== undefined && icon !== null) {
            this.setIcon(icon);
        }
        if (textId !== undefined && textId !== null) {
            this.setTextId(textId, textParams);
        } else if (text !== undefined && text !== null) {
            this.setText(text);
        }

        this.setDisabled(disabled);
        this.setLoading(loading);
    }

    // =========================================================================
    // Méthodes publiques — Texte, attribut alt et traduction
    // =========================================================================

    /**
     * Définit ou met à jour le texte du bouton dans son élément interne `span.n-button__text`.
     *
     * @param {string|number|null} text - Texte à afficher (`null` ou `''` supprime l'élément texte).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Modifier le texte du bouton</caption>
     * btn.setText('Confirmer');
     *
     * @example <caption>Exemple 2 : Supprimer le texte pour passer en icône seule</caption>
     * btn.setText('');
     */
    setText(text) {
        if (this.isDestroyed || (text && typeof text === 'object')) {
            return this;
        }
        const value = (text === null || text === undefined) ? '' : String(text);

        if (!value) {
            if (this.#textTag) {
                this.removeChild(this.#textTag);
                this.#textTag.destroy();
                this.#textTag = null;
            }
            this.#syncStructure();
            return this;
        }

        const textTag = this.#ensureTextTag();
        textTag.setText(value);
        this.#syncStructure();
        return this;
    }

    /**
     * Retourne le texte courant du bouton.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le texte</caption>
     * const btn = new NButton('Envoyer');
     * console.log(btn.getText()); // 'Envoyer'
     *
     * @example <caption>Exemple 2 : Bouton sans texte</caption>
     * console.log(new NButton({ icon: '/icons/plus.svg' }).getText()); // ''
     */
    getText() {
        return this.#textTag ? this.#textTag.text : '';
    }

    /**
     * Associe une clé de traduction `NLang` et ses paramètres au texte interne du bouton (`#textTag`).
     * Passer `null` ou `''` dissocie la clé de traduction de `#textTag`.
     *
     * @param {string|string[]|null} textId - Clé de traduction (`'save'`, `'actions.submit'`, `['actions', 'submit']`) ou `null`.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte traduisible avec paramètres</caption>
     * btn.setTextId('actions.delete_item', { name: 'Facture' });
     *
     * @example <caption>Exemple 2 : Dissocier la clé de traduction</caption>
     * btn.setTextId(null);
     */
    setTextId(textId, params = null) {
        if (this.isDestroyed) {
            return this;
        }
        const isValid = Array.isArray(textId)
            ? textId.length > 0
            : (typeof textId === 'string' && textId.trim().length > 0);
        if (!isValid) {
            if (this.#textTag && !this.#textTag.isDestroyed) {
                this.#textTag.setTextId(null);
            }
            return this;
        }
        const textTag = this.#ensureTextTag();
        textTag.setTextId(textId, params);
        this.#syncStructure();
        return this;
    }

    /**
     * Retourne la clé de traduction associée au texte interne `#textTag`, ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction</caption>
     * btn.setTextId('actions.save');
     * console.log(btn.getTextId()); // 'actions.save'
     *
     * @example <caption>Exemple 2 : Bouton sans clé de traduction</caption>
     * console.log(new NButton('OK').getTextId()); // null
     */
    getTextId() {
        return (this.#textTag && !this.#textTag.isDestroyed) ? this.#textTag.getTextId() : null;
    }

    /**
     * Retourne une copie des paramètres de traduction associés à `#textTag`, ou `null`.
     *
     * @returns {Object<string, any>|null}
     *
     * @example <caption>Exemple 1 : Lire les paramètres de traduction</caption>
     * btn.setTextId('welcome', { name: 'Madi' });
     * console.log(btn.getTextParams()); // { name: 'Madi' }
     *
     * @example <caption>Exemple 2 : Bouton sans paramètres</caption>
     * console.log(new NButton('OK').getTextParams()); // null
     */
    getTextParams() {
        return (this.#textTag && !this.#textTag.isDestroyed) ? this.#textTag.getTextParams() : null;
    }

    /**
     * Définit l'attribut `alt` sur l'icône `NImage` du bouton (`#iconTag`) si celle-ci est une image.
     *
     * @param {string|null} alt - Texte alternatif de l'icône image.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'attribut alt de l'icône</caption>
     * btn.setIcon('/icons/save.svg').setAlt('Enregistrer');
     *
     * @example <caption>Exemple 2 : Supprimer l'attribut alt de l'icône</caption>
     * btn.setAlt(null);
     */
    setAlt(alt) {
        if (this.isDestroyed) {
            return this;
        }
        if (this.#iconTag instanceof NImage && !this.#iconTag.isDestroyed) {
            this.#iconTag.setAlt(alt);
            this.#syncStructure();
        }
        return this;
    }

    /**
     * Retourne l'attribut `alt` de l'icône `NImage` du bouton (`#iconTag`), ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'attribut alt de l'icône</caption>
     * btn.setIcon({ type: 'image', value: '/icons/save.svg', alt: 'Enregistrer' });
     * console.log(btn.getAlt()); // 'Enregistrer'
     *
     * @example <caption>Exemple 2 : Bouton sans icône image</caption>
     * console.log(new NButton('OK').getAlt()); // null
     */
    getAlt() {
        if (this.#iconTag instanceof NImage && !this.#iconTag.isDestroyed) {
            return this.#iconTag.getAlt();
        }
        return null;
    }

    /**
     * Associe une clé de traduction `NLang` à l'attribut `alt` de l'icône `NImage` (`#iconTag`).
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire l'attribut alt de l'icône</caption>
     * btn.setIcon('/icons/save.svg').setAltTextId('actions.save');
     *
     * @example <caption>Exemple 2 : Dissocier la clé de traduction alt</caption>
     * btn.setAltTextId(null);
     */
    setAltTextId(textId, params = null) {
        if (this.isDestroyed) {
            return this;
        }
        if (this.#iconTag instanceof NImage && !this.#iconTag.isDestroyed) {
            this.#iconTag.setAltTextId(textId, params);
            this.#syncStructure();
        }
        return this;
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `alt` de l'icône `NImage`, ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction alt</caption>
     * btn.setIcon('/icons/save.svg').setAltTextId('actions.save');
     * console.log(btn.getAltTextId()); // 'actions.save'
     *
     * @example <caption>Exemple 2 : Bouton sans clé alt</caption>
     * console.log(new NButton('OK').getAltTextId()); // null
     */
    getAltTextId() {
        if (this.#iconTag instanceof NImage && !this.#iconTag.isDestroyed) {
            return this.#iconTag.getAltTextId();
        }
        return null;
    }

    /**
     * Applique la langue courante sur les attributs du bouton ainsi que sur `#textTag` et `#iconTag`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réappliquer les traductions après changement de langue</caption>
     * btn.setTextId('actions.save').setTitleTextId('actions.save_hint');
     * btn.applyLanguage();
     *
     * @example <caption>Exemple 2 : Chaîner avec d'autres méthodes</caption>
     * btn.applyLanguage().setDisabled(false);
     */
    applyLanguage() {
        if (this.isDestroyed) {
            return this;
        }
        super.applyLanguage();
        let needsSync = false;
        if (this.#textTag && !this.#textTag.isDestroyed) {
            this.#textTag.applyLanguage();
            needsSync = true;
        }
        if (this.#iconTag && !this.#iconTag.isDestroyed) {
            this.#iconTag.applyLanguage();
            needsSync = true;
        }
        if (needsSync) {
            this.#syncStructure();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Icône et positionnement
    // =========================================================================

    /**
     * Définit, remplace ou supprime l'icône du bouton.
     * Accepte une chaîne URL (traitée comme `{ type: 'image', value: url }`),
     * un objet `{ type: 'image' | 'emoji', value: string }`, ou `null`/`''` pour supprimer.
     *
     * @param {string|{ type?: 'image'|'emoji', value: string, alt?: string, attrs?: Object }|null} icon - Configuration ou URL de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter une icône image ou emoji</caption>
     * btn.setIcon('/icons/save.svg');
     * btn.setIcon({ type: 'emoji', value: '🚀' });
     *
     * @example <caption>Exemple 2 : Supprimer l'icône</caption>
     * btn.setIcon(null);
     */
    setIcon(icon) {
        if (this.isDestroyed || icon instanceof NTag) {
            return this;
        }
        if (icon === null || icon === undefined || icon === '') {
            if (this.#iconTag) {
                this.#clearIcon();
                this.#syncStructure();
            }
            return this;
        }

        const raw = typeof icon === 'string'
            ? { type: 'image', value: icon }
            : (typeof icon === 'object' ? icon : null);

        if (!raw) {
            return this;
        }

        const iconType = String(raw.type || 'image').trim().toLowerCase();
        const iconValue = raw.value ?? raw.src ?? '';

        if (iconValue === null || iconValue === undefined || iconValue === '') {
            if (this.#iconTag) {
                this.#clearIcon();
                this.#syncStructure();
            }
            return this;
        }

        if (iconType === 'emoji') {
            const emojiText = String(iconValue);
            if (this.#iconTag && !(this.#iconTag instanceof NImage) && !this.#iconTag.isDestroyed) {
                this.#iconTag.setText(emojiText);
                this.#syncStructure();
                return this;
            }
            this.#clearIcon();
            const emojiTag = new NTag({
                tagName: 'span',
                classes: ['n-button__icon'],
                text: emojiText,
                attrs: { 'aria-hidden': 'true' }
            });
            this.#iconTag = emojiTag;
            this.#syncStructure();
            return this;
        }

        if (iconType !== 'image') {
            return this;
        }

        const { type: _t, value: _v, ...imageOpts } = raw;
        const hasExtraImageOpts = Object.keys(imageOpts).length > 0;

        if (!hasExtraImageOpts && this.#iconTag instanceof NImage && !this.#iconTag.isDestroyed) {
            this.#iconTag.setSrc(String(iconValue));
            this.#syncStructure();
            return this;
        }

        this.#clearIcon();

        const iconTag = new NImage({
            alt: '',
            ...imageOpts,
            src: String(iconValue),
            attrs: { 'aria-hidden': 'true', ...(imageOpts.attrs || {}) }
        });

        iconTag.addClass('n-button__icon');
        if (!iconTag.hasAttr('aria-hidden') && !iconTag.alt) {
            iconTag.setAttr('aria-hidden', 'true');
        }
        this.#iconTag = iconTag;
        this.#syncStructure();
        return this;
    }

    /**
     * Modifie la position de l'icône par rapport au texte (`left`, `right`, `top`, `bottom`).
     *
     * @param {'left'|'right'|'top'|'bottom'} position - Position de l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Placer l'icône au-dessus du texte</caption>
     * btn.setIconPosition('top');
     *
     * @example <caption>Exemple 2 : Placer l'icône à droite</caption>
     * btn.setIconPosition('right');
     */
    setIconPosition(position) {
        if (this.isDestroyed || typeof position !== 'string') {
            return this;
        }
        const next = position.trim().toLowerCase();
        if (!NButton.#VALID_POSITIONS.has(next)) {
            return this;
        }
        if (this.#iconPosition) {
            this.removeClass(`n-button--icon-${this.#iconPosition}`);
        }
        this.#iconPosition = next;
        this.addClass(`n-button--icon-${next}`);
        this.#syncStructure();
        return this;
    }

    // =========================================================================
    // Méthodes publiques — État d'interaction (disabled / loading / type)
    // =========================================================================

    /**
     * Active ou désactive l'état `disabled` du bouton.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver, `false` pour réactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le bouton</caption>
     * btn.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le bouton</caption>
     * btn.setDisabled(false);
     */
    setDisabled(disabled = true) {
        if (this.isDestroyed) {
            return this;
        }
        this.#disabled = Boolean(disabled);
        this.toggleClass('n-button--disabled', this.#disabled);
        this.#syncInteractionState();
        return this;
    }

    /**
     * Indique si le bouton est explicitement désactivé (`disabled`).
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester l'état désactivé</caption>
     * btn.setDisabled(true);
     * console.log(btn.isDisabled()); // true
     *
     * @example <caption>Exemple 2 : Bouton actif</caption>
     * console.log(new NButton('OK').isDisabled()); // false
     */
    isDisabled() {
        return this.#disabled;
    }

    /**
     * Active ou désactive l'état de chargement (`loading`) tout en préservant l'état `disabled` initial.
     *
     * @param {boolean} [loading=true] - `true` pour afficher l'indicateur de chargement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en chargement puis restaurer</caption>
     * btn.setLoading(true);
     * await save();
     * btn.setLoading(false);
     *
     * @example <caption>Exemple 2 : Chaîner avec setText</caption>
     * btn.setLoading(true).setText('Envoi...');
     */
    setLoading(loading = true) {
        if (this.isDestroyed) {
            return this;
        }
        const next = Boolean(loading);

        if (next === this.#loading) {
            this.#syncInteractionState();
            return this;
        }

        this.#loading = next;
        this.toggleClass('n-button--loading', next);

        if (next) {
            this.setAttr('aria-busy', 'true');
            if (!this.#spinnerTag) {
                this.#spinnerTag = new NTag({
                    tagName: 'span',
                    classes: ['n-button__spinner'],
                    attrs: { 'aria-hidden': 'true' }
                });
            }
        } else {
            this.removeAttr('aria-busy');
            if (this.#spinnerTag) {
                this.removeChild(this.#spinnerTag);
                this.#spinnerTag.destroy();
                this.#spinnerTag = null;
            }
        }

        this.#syncInteractionState();
        this.#syncStructure();
        return this;
    }

    /**
     * Indique si le bouton est actuellement en état de chargement (`loading`).
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état loading</caption>
     * btn.setLoading(true);
     * console.log(btn.isLoading()); // true
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(new NButton('OK').isLoading()); // false
     */
    isLoading() {
        return this.#loading;
    }

    /**
     * Définit l'attribut `type` du bouton (`button`, `submit`, `reset`).
     *
     * @param {'button'|'submit'|'reset'} type - Type HTML du bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir comme bouton de soumission</caption>
     * btn.setType('submit');
     *
     * @example <caption>Exemple 2 : Définir comme bouton de réinitialisation</caption>
     * btn.setType('reset');
     */
    setType(type) {
        if (this.isDestroyed || typeof type !== 'string') {
            return this;
        }
        const next = type.trim().toLowerCase();
        if (!NButton.#VALID_TYPES.has(next)) {
            return this;
        }
        return this.setAttr('type', next);
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les références internes et détruit le bouton ainsi que ses enfants `NTag` / `NImage`.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire un bouton</caption>
     * btn.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * btn.destroy();
     * console.log(btn.isDestroyed); // true
     */
    destroy() {
        this.#textTag = null;
        this.#iconTag = null;
        this.#spinnerTag = null;
        this.#autoAriaLabel = '';
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Retourne l'élément texte interne `#textTag` (`span.n-button__text`), en le créant si besoin.
     * @returns {NTag}
     * @private
     *
     * @example <caption>Exemple 1 : Garantir l'existence de #textTag</caption>
     * const tag = this.#ensureTextTag();
     * tag.setText('Valider');
     *
     * @example <caption>Exemple 2 : Associer une clé de traduction à #textTag</caption>
     * this.#ensureTextTag().setTextId('actions.save');
     */
    #ensureTextTag() {
        if (!this.#textTag || this.#textTag.isDestroyed) {
            this.#textTag = new NTag({
                tagName: 'span',
                classes: ['n-button__text']
            });
        }
        return this.#textTag;
    }

    /**
     * Détache et détruit l'icône interne du bouton.
     * @private
     *
     * @example <caption>Exemple 1 : Supprimer l'icône courante</caption>
     * this.#clearIcon();
     *
     * @example <caption>Exemple 2 : Réinitialiser avant d'assigner une nouvelle icône</caption>
     * this.#clearIcon();
     * this.#iconTag = new NImage({ src: '/icons/ok.svg' });
     */
    #clearIcon() {
        if (!this.#iconTag) {
            return;
        }
        const tag = this.#iconTag;
        this.#iconTag = null;
        this.removeChild(tag);
        if (!tag.isDestroyed) {
            tag.destroy();
        }
    }

    /**
     * Synchronise l'état natif `disabled` du `<button>` à partir de `#disabled` et `#loading`.
     * @private
     *
     * @example <caption>Exemple 1 : Mettre à jour après changement de disabled</caption>
     * this.#disabled = true;
     * this.#syncInteractionState();
     *
     * @example <caption>Exemple 2 : Mettre à jour après fin de chargement</caption>
     * this.#loading = false;
     * this.#syncInteractionState();
     */
    #syncInteractionState() {
        const blocked = Boolean(this.#disabled || this.#loading);
        this.setProperty('disabled', blocked);
        this.setAttr('disabled', blocked);
    }

    /**
     * Réordonne dynamiquement les enfants internes (`spinner`, `icon`, `text`)
     * et met à jour les classes utilitaires (`n-button--icon-only`) et l'accessibilité.
     * @private
     *
     * @example <caption>Exemple 1 : Réorganiser après modification du texte</caption>
     * this.#textTag.setText('Sauvegarder');
     * this.#syncStructure();
     *
     * @example <caption>Exemple 2 : Réorganiser après changement de position d'icône</caption>
     * this.#iconPosition = 'right';
     * this.#syncStructure();
     */
    #syncStructure() {
        if (this.isDestroyed) {
            return;
        }

        const ordered = [];
        if (this.#spinnerTag) {
            ordered.push(this.#spinnerTag);
        }
        const iconBefore = this.#iconPosition === 'left' || this.#iconPosition === 'top';
        if (this.#iconTag && iconBefore) {
            ordered.push(this.#iconTag);
        }
        if (this.#textTag) {
            ordered.push(this.#textTag);
        }
        if (this.#iconTag && !iconBefore) {
            ordered.push(this.#iconTag);
        }

        if (ordered.length > 0) {
            this.append(...ordered);
        }

        const hasText = Boolean(this.#textTag && this.#textTag.text);
        const hasVisual = Boolean(this.#iconTag || this.#spinnerTag);
        this.toggleClass('n-button--icon-only', !hasText && hasVisual);

        if (hasText) {
            if (this.#autoAriaLabel && this.getAttr('aria-label') === this.#autoAriaLabel) {
                this.removeAttr('aria-label');
            }
            this.#autoAriaLabel = '';
        } else if (this.#iconTag instanceof NImage && this.#iconTag.alt) {
            const canUpdateAutoLabel = !this.hasAttr('aria-label')
                || (this.#autoAriaLabel && this.getAttr('aria-label') === this.#autoAriaLabel);
            if (canUpdateAutoLabel) {
                this.#autoAriaLabel = this.#iconTag.alt;
                this.setAttr('aria-label', this.#autoAriaLabel);
            }
        } else if (this.#autoAriaLabel && this.getAttr('aria-label') === this.#autoAriaLabel) {
            this.removeAttr('aria-label');
            this.#autoAriaLabel = '';
        }
    }
}

export default NButton;
