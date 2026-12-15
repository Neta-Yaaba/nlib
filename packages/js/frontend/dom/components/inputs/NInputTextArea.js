/**
 * @file NInputTextArea.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputTextArea
 * @description Composant de saisie textuelle multiligne (`<textarea>`) héritant de `NInput` avec synchronisation bidirectionnelle.
 * @see NInput
 * @see NTextarea
 */

import { NInput } from './NInput.js';

/**
 * @class NInputTextArea
 * @extends NInput
 * @classdesc Champ de formulaire multiligne encapsulant un contrôle `NTextarea` (`<textarea>`) avec synchronisation bidirectionnelle entre la valeur métier et le contenu saisi.
 *
 * @see NInput
 * @see NTextarea
 *
 * @example <caption>Exemple 1 : Zone de commentaire avec libellé et nombre de lignes</caption>
 * const comment = NInputTextArea.create({
 *     label: 'Commentaire',
 *     placeholder: 'Votre message...',
 *     rows: 4
 * });
 *
 * @example <caption>Exemple 2 : Zone de description avec contrainte de longueur</caption>
 * const bio = NInputTextArea.create({
 *     label: 'Biographie',
 *     maxLength: 500,
 *     required: true
 * });
 */
export class NInputTextArea extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #isSyncing = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputTextArea`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {number} [options.rows] - Nombre de lignes visibles du `<textarea>`.
     * @param {number} [options.cols] - Nombre de colonnes visibles du `<textarea>`.
     * @param {'soft'|'hard'|'off'} [options.wrap] - Mode de retour à la ligne.
     * @param {number} [options.minLength] - Longueur minimale autorisée.
     * @param {number} [options.maxLength] - Longueur maximale autorisée.
     *
    /**
     * Crée une instance brute de `NInputTextArea` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const area = NInputTextArea.create({ label: 'Notes' });
     *
     * @example <caption>Exemple 2 : Instanciation avec dimensions et valeur initiale</caption>
     * const area = NInputTextArea.create({
     *     label: 'Description',
     *     rows: 6,
     *     cols: 40,
     *     value: 'Contenu initial'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la zone de texte multiligne et ses dimensions.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const area = NInputTextArea.create({ label: 'Notes' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputTextArea extends NInputTextArea {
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
            rows,
            cols,
            wrap,
            minLength,
            maxLength,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: true,
            inputTagName: 'textarea',
            ...inputOpts
        });

        this.addClass('n-inputtextarea');

        const textarea = this.getInputTag();
        if (textarea) {
            if (rows !== undefined) textarea.setRows?.(rows);
            if (cols !== undefined) textarea.setCols?.(cols);
            if (wrap !== undefined) textarea.setWrap?.(wrap);
            if (minLength !== undefined) textarea.setMinLength?.(minLength);
            if (maxLength !== undefined) textarea.setMaxLength?.(maxLength);
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Synchronisation
    // =========================================================================

    /**
     * Synchronise la valeur métier lorsqu'une modification provient de la saisie dans le `<textarea>`.
     *
     * @param {*} value - Valeur saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour depuis la saisie</caption>
     * area.onInputValueChange('Ligne 1\nLigne 2');
     * console.log(area.getValue()); // 'Ligne 1\nLigne 2'
     *
     * @example <caption>Exemple 2 : Chaînage après saisie vide</caption>
     * area.onInputValueChange('');
     */
    onInputValueChange(value) {
        super.onInputValueChange(value);
        if (this.#isSyncing) return this;
        const current = this.getValue();
        if (!value && !current) return this;
        if (value !== current) {
            this.#isSyncing = true;
            this.setValue(value);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Synchronise le contrôle `<textarea>` lorsqu'une modification provient de `setValue()`.
     *
     * @param {*} value - Nouvelle valeur métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour via setValue</caption>
     * area.setValue('Nouveau texte');
     * console.log(area.getInputValue()); // 'Nouveau texte'
     *
     * @example <caption>Exemple 2 : Appeler onValueChange directement</caption>
     * area.onValueChange('Autre texte');
     */
    onValueChange(value) {
        super.onValueChange(value);
        if (this.#isSyncing) return this;
        const currentInput = this.getInputValue();
        if (!value && !currentInput) return this;
        if (value !== currentInput) {
            this.#isSyncing = true;
            this.setInputValue(value);
            this.onInputValueChange(value);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Crée et initialise une nouvelle instance `NInputTextArea`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputTextArea} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const area = NInputTextArea.create({ label: 'Notes' });
     *
     * @example <caption>Exemple 2 : Création avec lignes</caption>
     * const area = NInputTextArea.create({ label: 'Bio', rows: 4 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputTextArea;
