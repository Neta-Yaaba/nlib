/**
 * @file NEditTag.js
 * @module @nlib/js-frontend/dom/elements/NEditTag
 * @description Composant d'édition en ligne de NLib basé sur `contenteditable`.
 * @see NTag
 */

import { NTag } from './NTag.js';

/**
 * @class NEditTag
 * @extends NTag
 * @classdesc Élément HTML éditable basé sur n'importe quelle balise (`div`, `span`, `p`, etc.).
 *
 * @see NTag
 *
 * @example <caption>Exemple 1 : Créer un bloc div éditable</caption>
 * const editor = NEditTag.create({ placeholder: 'Écrivez ici...' });
 *
 * @example <caption>Exemple 2 : Créer un span éditable en texte brut</caption>
 * const title = NEditTag.create({ tagName: 'span', editable: 'plaintext-only', value: 'Titre' });
 */
export class NEditTag extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Mode d'édition configuré par l'utilisateur (`'true'`, `'false'` ou `'plaintext-only'`).
     * @type {string}
     * @private
     */
    #editableMode = 'true';

    /**
     * Indique si l'élément est désactivé.
     * @type {boolean}
     * @private
     */
    #disabled = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NEditTag`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création avec options</caption>
     * const block = NEditTag.create({ tagName: 'div', placeholder: 'Saisir un commentaire' });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const inline = NEditTag.create('span');
     */
    constructor() {
        super();
    }

    /**
     * Initialise la zone éditable `contenteditable` et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML (`'div'`, `'span'`, etc.).
     * @param {string} [options.tagName='div'] - Balise HTML racine.
     * @param {boolean|'plaintext-only'} [options.editable=true] - Mode d'édition `contenteditable`.
     * @param {boolean} [options.disabled=false] - Désactive l'édition et les interactions.
     * @param {string} [options.value] - Contenu texte initial.
     * @param {string} [options.placeholder] - Texte indicatif affiché lorsque l'élément est vide (`data-placeholder`).
     * @param {boolean} [options.spellcheck] - Active ou désactive la vérification orthographique.
     * @param {boolean} [options.autofocus=false] - Donne le focus automatiquement.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CommentBox extends NEditTag {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('comment-box');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const ed = NEditTag.create({ tagName: 'div', placeholder: 'Écrivez ici...' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            tagName = 'div',
            editable = true,
            disabled = false,
            value,
            placeholder,
            spellcheck,
            autofocus = false,
            ...tagOpts
        } = opts;

        super.init({ ...tagOpts, tagName });

        this.addClass('n-edittag');
        this.setEditable(editable);

        if (placeholder !== undefined) this.setPlaceholder(placeholder);
        if (spellcheck !== undefined) this.setSpellcheck(Boolean(spellcheck));
        if (value !== undefined) this.setValue(value);
        if (autofocus) this.setAttr('autofocus', true);
        if (disabled) this.setDisabled(true);
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le mode d'édition courant (`'true'`, `'false'` ou `'plaintext-only'`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le mode d'édition</caption>
     * console.log(ed.editable);
     *
     * @example <caption>Exemple 2 : Vérifier le mode par défaut</caption>
     * console.log(NEditTag.create().editable); // 'true'
     */
    get editable() {
        return this.element?.contentEditable ?? this.getAttr('contenteditable') ?? 'false';
    }

    /**
     * Définit le mode d'édition de la balise.
     * @param {boolean|'true'|'false'|'plaintext-only'} mode - Mode d'édition.
     *
     * @example <caption>Exemple 1 : Passer en lecture seule</caption>
     * ed.editable = false;
     *
     * @example <caption>Exemple 2 : Passer en texte brut</caption>
     * ed.editable = 'plaintext-only';
     */
    set editable(mode) {
        this.setEditable(mode);
    }

    /**
     * Retourne le contenu texte courant de la balise.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le texte</caption>
     * console.log(ed.value);
     *
     * @example <caption>Exemple 2 : Balise vide</caption>
     * console.log(NEditTag.create().value); // ''
     */
    get value() {
        return this.getValue();
    }

    /**
     * Définit le contenu texte courant de la balise.
     * @param {*} val - Valeur à assigner.
     *
     * @example <caption>Exemple 1 : Modifier le texte</caption>
     * ed.value = 'Nouveau contenu';
     *
     * @example <caption>Exemple 2 : Vider le contenu</caption>
     * ed.value = '';
     */
    set value(val) {
        this.setValue(val);
    }

    /**
     * Retourne le texte indicatif (`data-placeholder`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le placeholder</caption>
     * console.log(ed.placeholder);
     *
     * @example <caption>Exemple 2 : Sans placeholder</caption>
     * console.log(NEditTag.create().placeholder); // ''
     */
    get placeholder() {
        return this.getAttr('data-placeholder') ?? '';
    }

    /**
     * Définit le texte indicatif (`data-placeholder`).
     * @param {string|null} value - Texte indicatif.
     *
     * @example <caption>Exemple 1 : Modifier le placeholder</caption>
     * ed.placeholder = 'Entrez votre texte...';
     *
     * @example <caption>Exemple 2 : Supprimer le placeholder</caption>
     * ed.placeholder = null;
     */
    set placeholder(value) {
        this.setPlaceholder(value);
    }

    /**
     * Indique si l'élément est désactivé.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état désactivé</caption>
     * console.log(ed.disabled);
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(NEditTag.create().disabled); // false
     */
    get disabled() {
        return this.#disabled;
    }

    /**
     * Active ou désactive l'état `disabled` de l'élément.
     * @param {boolean} flag - `true` pour désactiver.
     *
     * @example <caption>Exemple 1 : Désactiver via setter</caption>
     * ed.disabled = true;
     *
     * @example <caption>Exemple 2 : Réactiver via setter</caption>
     * ed.disabled = false;
     */
    set disabled(flag) {
        this.setDisabled(flag);
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Définit le mode `contenteditable` de la balise (`true`, `false` ou `'plaintext-only'`).
     *
     * @param {boolean|'true'|'false'|'plaintext-only'} [mode=true] - Mode d'édition.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Activer l'édition en texte brut</caption>
     * ed.setEditable('plaintext-only');
     *
     * @example <caption>Exemple 2 : Désactiver l'édition</caption>
     * ed.setEditable(false);
     */
    setEditable(mode = true) {
        this.#editableMode = mode === 'plaintext-only'
            ? 'plaintext-only'
            : (mode === true || mode === 'true' ? 'true' : 'false');

        return this.#syncEditableState();
    }

    /**
     * Active ou désactive l'élément (`n-edittag--disabled`, `aria-disabled`, `tabindex="-1"` et `contenteditable="false"`).
     * Préserve le mode `editable` configuré afin de le restaurer à la réactivation.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver, `false` pour réactiver.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Désactiver l'élément éditable</caption>
     * ed.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver l'élément éditable</caption>
     * ed.setDisabled(false);
     */
    setDisabled(disabled = true) {
        const flag = Boolean(disabled);
        this.#disabled = flag;
        this.toggleClass('n-edittag--disabled', flag);

        if (flag) {
            this.setAttr('aria-disabled', 'true');
            this.setAttr('tabindex', -1);
            if (this.element && typeof document !== 'undefined' && document.activeElement === this.element) {
                this.blur();
            }
        } else {
            this.removeAttr('aria-disabled');
            this.removeAttr('tabindex');
        }

        return this.#syncEditableState();
    }

    /**
     * Indique si l'élément est actuellement désactivé.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester l'état désactivé</caption>
     * ed.setDisabled(true);
     * console.log(ed.isDisabled()); // true
     *
     * @example <caption>Exemple 2 : État actif par défaut</caption>
     * console.log(NEditTag.create().isDisabled()); // false
     */
    isDisabled() {
        return this.#disabled;
    }

    /**
     * Indique si l'élément est actuellement éditable.
     *
     * @returns {boolean} `true` si `contenteditable` vaut `'true'` ou `'plaintext-only'`.
     *
     * @example <caption>Exemple 1 : Vérifier l'éditabilité</caption>
     * if (ed.isEditable()) console.log('Éditable');
     *
     * @example <caption>Exemple 2 : Après désactivation</caption>
     * ed.setEditable(false);
     * console.log(ed.isEditable()); // false
     */
    isEditable() {
        const mode = String(this.editable).toLowerCase();
        return mode === 'true' || mode === 'plaintext-only';
    }

    /**
     * Définit le contenu textuel de la balise éditable.
     *
     * @param {*} value - Texte à assigner.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Assigner un texte</caption>
     * ed.setValue('Bonjour le monde');
     *
     * @example <caption>Exemple 2 : Vider avec null</caption>
     * ed.setValue(null);
     */
    setValue(value) {
        if (this.element) {
            this.element.textContent = value === null || value === undefined ? '' : String(value);
        }
        return this;
    }

    /**
     * Retourne le contenu textuel courant de la balise.
     *
     * @returns {string} Texte courant.
     *
     * @example <caption>Exemple 1 : Lire le texte</caption>
     * const content = ed.getValue();
     *
     * @example <caption>Exemple 2 : Vérifier après affectation</caption>
     * ed.setValue('Test');
     * console.log(ed.getValue()); // 'Test'
     */
    getValue() {
        return this.element ? (this.element.textContent ?? '') : '';
    }

    /**
     * Redirige `setText()` vers `setValue()` pour la balise éditable.
     *
     * @param {*} text - Texte à assigner.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Assigner un texte via setText()</caption>
     * ed.setText('Contenu initial');
     *
     * @example <caption>Exemple 2 : Vider via setText()</caption>
     * ed.setText('');
     */
    setText(text) {
        return this.setValue(text);
    }

    /**
     * Définit ou retire le texte indicatif affiché via `data-placeholder`.
     *
     * @param {string|null} placeholder - Texte indicatif.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir un placeholder</caption>
     * ed.setPlaceholder('Tapez ici...');
     *
     * @example <caption>Exemple 2 : Retirer le placeholder</caption>
     * ed.setPlaceholder(null);
     */
    setPlaceholder(placeholder) {
        if (placeholder === null || placeholder === undefined || placeholder === '') {
            return this.removeAttr('data-placeholder');
        }
        return this.setAttr('data-placeholder', String(placeholder));
    }

    /**
     * Retourne la valeur de l'attribut `data-placeholder`, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le placeholder</caption>
     * ed.setPlaceholder('Saisir...');
     * console.log(ed.getPlaceholder()); // 'Saisir...'
     *
     * @example <caption>Exemple 2 : Sans placeholder</caption>
     * console.log(NEditTag.create().getPlaceholder()); // null
     */
    getPlaceholder() {
        return this.getAttr('data-placeholder');
    }

    /**
     * Associe une clé de traduction `NLang` à l'attribut `data-placeholder`.
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Traduire le placeholder</caption>
     * ed.setPlaceholderTextId('editor.placeholder');
     *
     * @example <caption>Exemple 2 : Traduire avec paramètres</caption>
     * ed.setPlaceholderTextId('editor.comment_for', { user: 'Madi' });
     */
    setPlaceholderTextId(textId, params = null) {
        return this.setAttrTextId('data-placeholder', textId, params);
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `data-placeholder`, ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction du placeholder</caption>
     * ed.setPlaceholderTextId('editor.placeholder');
     * console.log(ed.getPlaceholderTextId()); // 'editor.placeholder'
     *
     * @example <caption>Exemple 2 : Placeholder non traduit</caption>
     * console.log(NEditTag.create().getPlaceholderTextId()); // null
     */
    getPlaceholderTextId() {
        return this.getAttrTextId('data-placeholder');
    }

    /**
     * Active ou désactive la vérification orthographique native (`spellcheck`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Désactiver la correction orthographique</caption>
     * ed.setSpellcheck(false);
     *
     * @example <caption>Exemple 2 : Activer la correction orthographique</caption>
     * ed.setSpellcheck(true);
     */
    setSpellcheck(enabled = true) {
        const flag = Boolean(enabled);
        if (this.element) {
            this.element.spellcheck = flag;
        }
        return this.setAttr('spellcheck', String(flag));
    }

    /**
     * Sélectionne tout le contenu de l'élément via l'API `Selection` / `Range`.
     *
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Sélectionner tout le contenu</caption>
     * ed.selectAll();
     *
     * @example <caption>Exemple 2 : Donner le focus puis sélectionner</caption>
     * ed.focus().selectAll();
     */
    selectAll() {
        if (this.element && typeof document !== 'undefined' && typeof window !== 'undefined' && window.getSelection) {
            const range = document.createRange();
            range.selectNodeContents(this.element);
            const sel = window.getSelection();
            if (sel) {
                sel.removeAllRanges();
                sel.addRange(range);
            }
        }
        return this;
    }

    /**
     * Vide le contenu de la balise éditable.
     *
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Vider le contenu</caption>
     * ed.clear();
     *
     * @example <caption>Exemple 2 : Vérifier après vidage</caption>
     * ed.clear();
     * console.log(ed.getValue()); // ''
     */
    clear() {
        return this.setValue('');
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Synchronise l'attribut et la propriété `contentEditable` selon `#disabled` et `#editableMode`.
     * @returns {this} L'instance courante.
     * @private
     *
     * @example <caption>Exemple 1 : Appliquer le mode effectif après setDisabled</caption>
     * this.#disabled = true;
     * this.#syncEditableState();
     *
     * @example <caption>Exemple 2 : Restaurer le mode après réactivation</caption>
     * this.#disabled = false;
     * this.#syncEditableState();
     */
    #syncEditableState() {
        const effective = this.#disabled ? 'false' : this.#editableMode;
        if (this.element) {
            this.element.contentEditable = effective;
        }
        return this.setAttr('contenteditable', effective);
    }

    /**
     * Crée et initialise une nouvelle instance de `NEditTag`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NEditTag} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par nom de balise</caption>
     * const ed = NEditTag.create('span');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const ed = NEditTag.create({ tagName: 'div', placeholder: 'Saisir...' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NEditTag;
