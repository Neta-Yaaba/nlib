/**
 * @file NEditNumber.js
 * @module @nlib/js-frontend/dom/elements/NEditNumber
 * @description Composant de saisie numérique de NLib basé sur `<input>`.
 * @see NTag
 */

import { NTag } from './NTag.js';

/**
 * @class NEditNumber
 * @extends NTag
 * @classdesc Champ de saisie numérique (`number`, `range`) avec gestion des bornes et validation HTML5.
 *
 * @see NTag
 *
 * @example <caption>Exemple 1 : Champ quantité</caption>
 * const qty = NEditNumber.create({ name: 'qty', min: 1, max: 99, step: 1, value: 1 });
 *
 * @example <caption>Exemple 2 : Curseur de plage</caption>
 * const volume = NEditNumber.create({ type: 'range', min: 0, max: 100, step: 5, value: 50 });
 */
export class NEditNumber extends NTag {

    // =========================================================================
    // Constantes statiques privées
    // =========================================================================

    /**
     * Types HTML numériques pris en charge.
     * @type {Set<string>}
     * @private
     */
    static #TYPES = new Set(['number', 'range']);

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NEditNumber`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Prix décimal</caption>
     * const price = NEditNumber.create({ min: 0, step: 0.01, placeholder: '0.00' });
     *
     * @example <caption>Exemple 2 : Plage de pourcentage</caption>
     * const pct = NEditNumber.create({ type: 'range', min: 0, max: 100, value: 25 });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ numérique `<input>` et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object} [options={}] - Options de configuration.
     * @param {'number'|'range'} [options.type='number'] - Type numérique.
     * @param {string} [options.name] - Nom du champ.
     * @param {number|string} [options.value] - Valeur initiale.
     * @param {string} [options.placeholder] - Texte indicatif.
     * @param {number|string} [options.min] - Valeur minimale.
     * @param {number|string} [options.max] - Valeur maximale.
     * @param {number|string} [options.step] - Pas d'incrémentation.
     * @param {string} [options.autocomplete] - Attribut `autocomplete`.
     * @param {boolean} [options.autofocus=false] - Focus automatique.
     * @param {boolean} [options.disabled=false] - Désactive le champ.
     * @param {boolean} [options.readonly=false] - Passe en lecture seule.
     * @param {boolean} [options.required=false] - Rend le champ obligatoire.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class PriceInput extends NEditNumber {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('price-input');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const nb = NEditNumber.create({ name: 'qty', min: 1, value: 1 });
     */
    init(options = {}) {
        const opts = options && typeof options === 'object' ? options : {};
        super.init({ ...opts, tagName: 'input', text: undefined, html: undefined });

        this.addClass('n-editnumber');
        this.setType(opts.type || 'number');

        if (opts.name !== undefined) this.setName(opts.name);
        if (opts.placeholder !== undefined) this.setPlaceholder(opts.placeholder);
        if (opts.min !== undefined) this.setMin(opts.min);
        if (opts.max !== undefined) this.setMax(opts.max);
        if (opts.step !== undefined) this.setStep(opts.step);
        if (opts.autocomplete !== undefined) this.setAutocomplete(opts.autocomplete);
        if (opts.autofocus) this.setAttr('autofocus', true);
        if (opts.value !== undefined) this.setValue(opts.value);
        if (opts.disabled !== undefined) this.setDisabled(Boolean(opts.disabled));
        if (opts.readonly !== undefined) this.setReadOnly(Boolean(opts.readonly));
        if (opts.required !== undefined) this.setRequired(Boolean(opts.required));
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le type HTML (`number` ou `range`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le type</caption>
     * console.log(nb.type);
     *
     * @example <caption>Exemple 2 : Type par défaut</caption>
     * console.log(NEditNumber.create().type); // 'number'
     */
    get type() {
        return this.element?.type || this.getAttr('type') || 'number';
    }

    /**
     * Définit le type HTML (`number` ou `range`).
     * @param {string} value - Type numérique.
     *
     * @example <caption>Exemple 1 : Basculer en range</caption>
     * nb.type = 'range';
     *
     * @example <caption>Exemple 2 : Basculer en number</caption>
     * nb.type = 'number';
     */
    set type(value) {
        this.setType(value);
    }

    /**
     * Retourne le nom du champ (`name`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le nom</caption>
     * console.log(nb.name);
     *
     * @example <caption>Exemple 2 : Champ sans nom</caption>
     * console.log(NEditNumber.create().name); // ''
     */
    get name() {
        return this.element?.name ?? '';
    }

    /**
     * Définit le nom du champ (`name`).
     * @param {string|null} value - Nom du champ.
     *
     * @example <caption>Exemple 1 : Modifier le nom</caption>
     * nb.name = 'quantity';
     *
     * @example <caption>Exemple 2 : Supprimer le nom</caption>
     * nb.name = null;
     */
    set name(value) {
        this.setName(value);
    }

    /**
     * Retourne la valeur textuelle courante (`value`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(nb.value);
     *
     * @example <caption>Exemple 2 : Champ vide</caption>
     * console.log(NEditNumber.create().value); // ''
     */
    get value() {
        return this.getValue();
    }

    /**
     * Définit la valeur textuelle courante (`value`).
     * @param {*} val - Nombre ou chaîne numérique.
     *
     * @example <caption>Exemple 1 : Modifier la valeur</caption>
     * nb.value = '10';
     *
     * @example <caption>Exemple 2 : Vider le champ</caption>
     * nb.value = '';
     */
    set value(val) {
        this.setValue(val);
    }

    /**
     * Retourne le texte indicatif (`placeholder`).
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le placeholder</caption>
     * console.log(nb.placeholder);
     *
     * @example <caption>Exemple 2 : Champ sans placeholder</caption>
     * console.log(NEditNumber.create().placeholder); // ''
     */
    get placeholder() {
        return this.element?.placeholder ?? '';
    }

    /**
     * Définit le texte indicatif (`placeholder`).
     * @param {string|null} value - Texte indicatif.
     *
     * @example <caption>Exemple 1 : Modifier le placeholder</caption>
     * nb.placeholder = '0';
     *
     * @example <caption>Exemple 2 : Supprimer le placeholder</caption>
     * nb.placeholder = null;
     */
    set placeholder(value) {
        this.setPlaceholder(value);
    }

    // =========================================================================
    // Méthodes publiques — Configuration et valeur
    // =========================================================================

    /**
     * Définit le type numérique (`number` ou `range`).
     *
     * @param {string} type - Type numérique.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Passer en curseur range</caption>
     * nb.setType('range');
     *
     * @example <caption>Exemple 2 : Passer en champ number</caption>
     * nb.setType('number');
     */
    setType(type) {
        const clean = typeof type === 'string' ? type.trim().toLowerCase() : 'number';
        const resolved = NEditNumber.#TYPES.has(clean) ? clean : 'number';
        return this.setAttr('type', resolved);
    }

    /**
     * Définit ou retire l'attribut `name`.
     *
     * @param {string|null} name - Nom du champ.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir le nom</caption>
     * nb.setName('amount');
     *
     * @example <caption>Exemple 2 : Retirer le nom</caption>
     * nb.setName(null);
     */
    setName(name) {
        if (name === null || name === undefined || name === '') {
            return this.removeAttr('name');
        }
        return this.setAttr('name', String(name));
    }

    /**
     * Définit la valeur du champ numérique.
     *
     * @param {*} value - Nombre ou chaîne numérique.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Assigner un entier</caption>
     * nb.setValue(42);
     *
     * @example <caption>Exemple 2 : Vider avec null</caption>
     * nb.setValue(null);
     */
    setValue(value) {
        if (this.element) {
            this.element.value = value === null || value === undefined ? '' : String(value);
        }
        return this;
    }

    /**
     * Retourne la valeur brute sous forme de chaîne.
     *
     * @returns {string} Valeur courante.
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(nb.getValue());
     *
     * @example <caption>Exemple 2 : Vérifier après affectation</caption>
     * nb.setValue(12);
     * console.log(nb.getValue()); // '12'
     */
    getValue() {
        return this.element ? this.element.value : '';
    }

    /**
     * Redirige `setText()` vers `setValue()` pour la balise `<input>`.
     *
     * @param {*} text - Valeur numérique ou textuelle à assigner.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir la valeur via setText()</caption>
     * nb.setText('42');
     *
     * @example <caption>Exemple 2 : Vider via setText()</caption>
     * nb.setText('');
     */
    setText(text) {
        return this.setValue(text);
    }

    /**
     * Retourne la valeur convertie en nombre (`number` ou `null` si vide/invalide).
     *
     * @returns {number|null} Valeur numérique ou `null`.
     *
     * @example <caption>Exemple 1 : Lire un nombre</caption>
     * nb.setValue('15.5');
     * console.log(nb.getValueAsNumber()); // 15.5
     *
     * @example <caption>Exemple 2 : Champ vide</caption>
     * nb.clear();
     * console.log(nb.getValueAsNumber()); // null
     */
    getValueAsNumber() {
        if (!this.element) return null;
        const n = this.element.valueAsNumber;
        if (typeof n === 'number' && Number.isFinite(n)) {
            return n;
        }
        const raw = this.getValue().trim();
        if (!raw) return null;
        const parsed = Number(raw);
        return Number.isFinite(parsed) ? parsed : null;
    }

    /**
     * Définit ou retire l'attribut `placeholder`.
     *
     * @param {string|null} placeholder - Texte indicatif.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir le placeholder</caption>
     * nb.setPlaceholder('Quantité');
     *
     * @example <caption>Exemple 2 : Retirer le placeholder</caption>
     * nb.setPlaceholder(null);
     */
    setPlaceholder(placeholder) {
        if (placeholder === null || placeholder === undefined || placeholder === '') {
            return this.removeAttr('placeholder');
        }
        return this.setAttr('placeholder', String(placeholder));
    }

    /**
     * Définit ou retire la borne minimale (`min`).
     *
     * @param {number|string|null} min - Borne minimale.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Fixer un minimum à 0</caption>
     * nb.setMin(0);
     *
     * @example <caption>Exemple 2 : Retirer le minimum</caption>
     * nb.setMin(null);
     */
    setMin(min) {
        return (min === null || min === undefined || min === '')
            ? this.removeAttr('min')
            : this.setAttr('min', String(min));
    }

    /**
     * Définit ou retire la borne maximale (`max`).
     *
     * @param {number|string|null} max - Borne maximale.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Fixer un maximum à 100</caption>
     * nb.setMax(100);
     *
     * @example <caption>Exemple 2 : Retirer le maximum</caption>
     * nb.setMax(null);
     */
    setMax(max) {
        return (max === null || max === undefined || max === '')
            ? this.removeAttr('max')
            : this.setAttr('max', String(max));
    }

    /**
     * Définit ou retire le pas (`step`).
     *
     * @param {number|string|null} step - Pas d'incrémentation (`0.1`, `'any'`, etc.).
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Pas de 0.5</caption>
     * nb.setStep(0.5);
     *
     * @example <caption>Exemple 2 : Retirer le pas</caption>
     * nb.setStep(null);
     */
    setStep(step) {
        return (step === null || step === undefined || step === '')
            ? this.removeAttr('step')
            : this.setAttr('step', String(step));
    }

    /**
     * Définit ou retire l'attribut `autocomplete`.
     *
     * @param {string|null} value - Valeur `autocomplete`.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Désactiver l'autocomplétion</caption>
     * nb.setAutocomplete('off');
     *
     * @example <caption>Exemple 2 : Retirer l'attribut</caption>
     * nb.setAutocomplete(null);
     */
    setAutocomplete(value) {
        if (value === null || value === undefined || value === '') {
            return this.removeAttr('autocomplete');
        }
        return this.setAttr('autocomplete', String(value));
    }

    // =========================================================================
    // Méthodes publiques — État et validation
    // =========================================================================

    /**
     * Active ou désactive le champ.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Désactiver</caption>
     * nb.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver</caption>
     * nb.setDisabled(false);
     */
    setDisabled(disabled = true) {
        if (this.element) {
            this.element.disabled = Boolean(disabled);
        }
        return disabled ? this.setAttr('disabled', true) : this.removeAttr('disabled');
    }

    /**
     * Indique si le champ est désactivé.
     *
     * @returns {boolean} `true` si désactivé.
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * console.log(nb.isDisabled());
     *
     * @example <caption>Exemple 2 : Après setDisabled</caption>
     * nb.setDisabled(true);
     * console.log(nb.isDisabled()); // true
     */
    isDisabled() {
        return Boolean(this.element?.disabled || this.hasAttr('disabled'));
    }

    /**
     * Passe le champ en lecture seule ou éditable.
     *
     * @param {boolean} [readonly=true] - `true` pour lecture seule.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Lecture seule</caption>
     * nb.setReadOnly(true);
     *
     * @example <caption>Exemple 2 : éditable</caption>
     * nb.setReadOnly(false);
     */
    setReadOnly(readonly = true) {
        if (this.element) {
            this.element.readOnly = Boolean(readonly);
        }
        return readonly ? this.setAttr('readonly', true) : this.removeAttr('readonly');
    }

    /**
     * Indique si le champ est en lecture seule.
     *
     * @returns {boolean} `true` si en lecture seule.
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * console.log(nb.isReadOnly());
     *
     * @example <caption>Exemple 2 : Après setReadOnly</caption>
     * nb.setReadOnly(true);
     * console.log(nb.isReadOnly()); // true
     */
    isReadOnly() {
        return Boolean(this.element?.readOnly || this.hasAttr('readonly'));
    }

    /**
     * Définit le caractère obligatoire (`required`).
     *
     * @param {boolean} [required=true] - `true` pour rendre obligatoire.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Rendre obligatoire</caption>
     * nb.setRequired(true);
     *
     * @example <caption>Exemple 2 : Rendre optionnel</caption>
     * nb.setRequired(false);
     */
    setRequired(required = true) {
        return required ? this.setAttr('required', true) : this.removeAttr('required');
    }

    /**
     * Indique si le champ est obligatoire.
     *
     * @returns {boolean} `true` si `required` est présent.
     *
     * @example <caption>Exemple 1 : Vérifier l'obligation</caption>
     * console.log(nb.isRequired());
     *
     * @example <caption>Exemple 2 : Après setRequired</caption>
     * nb.setRequired(true);
     * console.log(nb.isRequired()); // true
     */
    isRequired() {
        return Boolean(this.element?.required || this.hasAttr('required'));
    }

    /**
     * Sélectionne le texte contenu dans le champ.
     *
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Sélectionner</caption>
     * nb.select();
     *
     * @example <caption>Exemple 2 : Focus puis sélection</caption>
     * nb.focus().select();
     */
    select() {
        if (this.element && typeof this.element.select === 'function') {
            this.element.select();
        }
        return this;
    }

    /**
     * Vérifie la validité HTML5 (bornes `min`, `max`, `step`, `required`).
     *
     * @returns {boolean} `true` si valide.
     *
     * @example <caption>Exemple 1 : Valider</caption>
     * console.log(nb.isValid());
     *
     * @example <caption>Exemple 2 : Hors borne</caption>
     * nb.setMin(10).setValue(2);
     * console.log(nb.isValid()); // false
     */
    isValid() {
        return this.element && typeof this.element.checkValidity === 'function'
            ? this.element.checkValidity()
            : true;
    }

    /**
     * Déclenche l'affichage natif du message de validation.
     *
     * @returns {boolean} `true` si valide.
     *
     * @example <caption>Exemple 1 : Reporter la validité</caption>
     * nb.reportValidity();
     *
     * @example <caption>Exemple 2 : Avant soumission</caption>
     * if (!nb.reportValidity()) console.log('Nombre invalide');
     */
    reportValidity() {
        return this.element && typeof this.element.reportValidity === 'function'
            ? this.element.reportValidity()
            : true;
    }

    /**
     * Définit un message de validation personnalisé.
     *
     * @param {string} [message=''] - Message d'erreur ou chaîne vide.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir une erreur</caption>
     * nb.setCustomValidity('Montant insuffisant.');
     *
     * @example <caption>Exemple 2 : Effacer l'erreur</caption>
     * nb.setCustomValidity('');
     */
    setCustomValidity(message = '') {
        if (this.element && typeof this.element.setCustomValidity === 'function') {
            this.element.setCustomValidity(message ? String(message) : '');
        }
        return this;
    }

    /**
     * Retourne le message de validation natif courant.
     *
     * @returns {string} Message de validation.
     *
     * @example <caption>Exemple 1 : Lire le message</caption>
     * console.log(nb.getValidationMessage());
     *
     * @example <caption>Exemple 2 : Après erreur personnalisée</caption>
     * nb.setCustomValidity('Trop élevé');
     * console.log(nb.getValidationMessage()); // 'Trop élevé'
     */
    getValidationMessage() {
        return this.element?.validationMessage || '';
    }

    /**
     * Vide la valeur du champ.
     *
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Vider</caption>
     * nb.clear();
     *
     * @example <caption>Exemple 2 : Vérifier après vidage</caption>
     * nb.clear();
     * console.log(nb.getValueAsNumber()); // null
     */
    clear() {
        return this.setValue('');
    }

    /**
     * Crée et initialise une nouvelle instance de `NEditNumber`.
     *
     * @static
     * @method create
     * @param {Object} [options={}] - Options de configuration.
     * @returns {NEditNumber} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const nb = NEditNumber.create({ name: 'qty', min: 1, value: 1 });
     *
     * @example <caption>Exemple 2 : Création en plage</caption>
     * const volume = NEditNumber.create({ type: 'range', min: 0, max: 100, value: 50 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NEditNumber;
