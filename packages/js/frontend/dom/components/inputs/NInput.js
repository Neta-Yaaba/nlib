/**
 * @file NInput.js
 * @module @nlib/js-frontend/dom/components/inputs/NInput
 * @description Composant de champ de saisie complet de NLib gérant libellé, icône, validation, datalist et messages d'aide/erreur.
 * @see NTag
 * @see NEditText
 * @see NTextarea
 * @see NEditTag
 * @see NDataList
 */

import { NJson, NNumber, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NImage } from '../../elements/NImage.js';
import { NEditText } from '../../elements/NEditText.js';
import { NTextarea } from '../../elements/NTextarea.js';
import { NEditTag } from '../../elements/NEditTag.js';
import { NDataList } from '../panels/NDataList.js';

/**
 * @class NInput
 * @extends NTag
 * @classdesc Champ de formulaire structuré combinant en-tête (libellé, indicateur requis, infos), zone de saisie (icône, contrôle, bouton effacer, boutons additionnels), pied de page (exemple, erreur) et liste déroulante `NDataList`.
 *
 * @see NTag
 * @see NEditText
 * @see NDataList
 *
 * @example <caption>Exemple 1 : Champ texte avec libellé, icône et validation</caption>
 * const field = NInput.create({
 *     label: 'Adresse e-mail',
 *     required: true,
 *     placeholder: 'nom@domaine.com',
 *     validationRegex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
 *     autoValidate: true
 * });
 *
 * @example <caption>Exemple 2 : Champ avec liste de suggestions NDataList</caption>
 * const cityField = NInput.create({ label: 'Ville', clearable: true });
 * cityField.setInputDataList([
 *     { ID: 1, ITEM_TITLE: 'Paris', ITEM_VALUE: 'PAR' },
 *     { ID: 2, ITEM_TITLE: 'Lyon', ITEM_VALUE: 'LYO' }
 * ]);
 */
export class NInput extends NTag {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * États visuels du conteneur de saisie.
     * @type {{ NORMAL: 'normal', FOCUS: 'focus', ERROR: 'error', OK: 'ok' }}
     */
    static STATE = Object.freeze({
        NORMAL: 'normal',
        FOCUS: 'focus',
        ERROR: 'error',
        OK: 'ok'
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #state = NInput.STATE.NORMAL;
    #oldStateBeforeFocus = NInput.STATE.NORMAL;
    #value = null;
    #autoValidate = false;
    #validationRegex = null;
    #required = false;

    #containerTag = null;
    #headerTag = null;
    #styleContainerTag = null;
    #footerTag = null;

    #textDisplayTag = null;
    #requiredTag = null;
    #infosTag = null;
    #iconTag = null;
    #inputTag = null;
    #deleteButtonTag = null;
    #exampleTag = null;
    #errorTag = null;
    #datalistTag = null;

    #inputCleanupFns = [];
    #datalistCleanupFns = [];
    #extraCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInput` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Champ simple avec valeur et placeholder</caption>
     * const input = NInput.create({
     *     label: 'Nom',
     *     placeholder: 'Votre nom',
     *     value: 'Dupont'
     * });
     *
     * @example <caption>Exemple 2 : Zone de texte multiligne</caption>
     * const bio = NInput.create({
     *     label: 'Biographie',
     *     inputTagName: 'textarea',
     *     example: 'Maximum 500 caractères'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ de saisie, sa structure DOM et ses options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {string} [options.label] - Libellé affiché au-dessus du champ (alias `textDisplay`).
     * @param {string} [options.textDisplay] - Libellé affiché au-dessus du champ.
     * @param {boolean|string} [options.required=false] - Active l'indicateur requis (ou définit son texte).
     * @param {string} [options.infos] - Texte du badge d'information.
     * @param {string} [options.icon] - URL d'icône affichée à gauche du champ.
     * @param {boolean} [options.input=true] - Instancie automatiquement le contrôle de saisie interne.
     * @param {'input'|'textarea'|'div'|'span'} [options.inputTagName='input'] - Type de contrôle interne.
     * @param {string} [options.inputType='text'] - Type HTML pour `<input>`.
     * @param {string} [options.placeholder] - Texte indicatif (alias `hint`).
     * @param {string} [options.hint] - Texte indicatif.
     * @param {*} [options.value] - Valeur initiale.
     * @param {boolean} [options.disabled=false] - Désactive le champ.
     * @param {boolean} [options.readonly=false] - Passe le champ en lecture seule.
     * @param {boolean} [options.clearable=false] - Affiche le bouton d'effacement (alias `deleteButton`).
     * @param {boolean} [options.deleteButton=false] - Affiche le bouton d'effacement.
     * @param {string} [options.example] - Texte d'exemple affiché en pied de champ.
     * @param {string} [options.error] - Message d'erreur initial.
     * @param {RegExp|null} [options.validationRegex=null] - Expression régulière de validation.
     * @param {boolean} [options.autoValidate=false] - Active la validation automatique à chaque changement.
     * @param {NDataList|Array|boolean} [options.datalist] - Liste déroulante associée.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const input = NInput.create({ label: 'Nom' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInput extends NInput {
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
            label,
            textDisplay,
            required = false,
            infos,
            icon,
            input = true,
            inputTagName = 'input',
            inputType = 'text',
            placeholder,
            hint,
            value,
            disabled = false,
            readonly = false,
            clearable = false,
            deleteButton = false,
            example,
            error,
            validationRegex = null,
            autoValidate = false,
            datalist,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-input');
        this.#buildBaseDom();

        if (input) {
            this.enableInput(true, inputTagName);
            if (inputTagName === 'input' && inputType) {
                this.setInputType(inputType);
            }
        }

        const resolvedLabel = textDisplay ?? label;
        if (NStr.isString(resolvedLabel) && !NStr.isEmpty(resolvedLabel)) {
            this.setTextDisplay(resolvedLabel);
        }

        if (required === true) {
            this.enableRequired(true);
        } else if (NStr.isString(required) && !NStr.isEmpty(required)) {
            this.setRequired(required);
        }

        if (NStr.isString(infos) && !NStr.isEmpty(infos)) {
            this.setInfos(infos);
        }
        if (NStr.isString(icon) && !NStr.isEmpty(icon)) {
            this.setIcon(icon);
        }

        const resolvedPlaceholder = placeholder ?? hint;
        if (NStr.isString(resolvedPlaceholder)) {
            this.setPlaceholder(resolvedPlaceholder);
        }

        if (clearable || deleteButton) {
            this.enableDeleteButton(true);
        }
        if (NStr.isString(example) && !NStr.isEmpty(example)) {
            this.setExample(example);
        }
        if (NStr.isString(error) && !NStr.isEmpty(error)) {
            this.setError(error);
        }
        if (validationRegex instanceof RegExp) {
            this.setValidationRegex(validationRegex);
        }
        this.enableAutoValidate(Boolean(autoValidate));

        if (readonly) {
            this.setEditable(false);
        }
        if (disabled) {
            this.setDisabled(true);
        }

        if (datalist instanceof NDataList) {
            this.enableInputDatalist(true, datalist);
        } else if (Array.isArray(datalist)) {
            this.setInputDataList(datalist);
        } else if (datalist === true) {
            this.enableInputDatalist(true);
        }

        if (value !== undefined) {
            this.setValue(value);
            this.setInputValue(value);
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit le conteneur principal et le conteneur stylé de saisie.
     * @private
     */
    #buildBaseDom() {
        this.#containerTag = NTag.create({
            tagName: 'div',
            classes: ['n-input__container']
        });
        this.append(this.#containerTag);

        this.#styleContainerTag = NTag.create({
            tagName: 'div',
            classes: ['n-input__box', `n-input__box--${this.#state}`]
        });
        this.#containerTag.append(this.#styleContainerTag);
    }

    /**
     * Synchronise l'attribut `for` des labels associés au contrôle interne.
     * @private
     */
    #syncLabelFor() {
        const inputId = this.#inputTag?.id || this.#inputTag?.getAttr?.('id');
        if (!inputId) return;
        this.#textDisplayTag?.setAttr('for', inputId);
        this.#requiredTag?.setAttr('for', inputId);
        this.#infosTag?.setAttr('for', inputId);
        this.#exampleTag?.setAttr('for', inputId);
        this.#errorTag?.setAttr('for', inputId);
    }

    /**
     * Met à jour la visibilité du bouton d'effacement selon la valeur fournie.
     * @param {*} value
     * @private
     */
    #syncDeleteButtonVisibility(value) {
        if (!this.#deleteButtonTag) return;
        const hasVal = (NStr.isString(value) && !NStr.isEmpty(value)) ||
            (typeof value === 'number' && !Number.isNaN(value)) ||
            Boolean(value);
        if (hasVal) {
            this.#deleteButtonTag.show();
        } else {
            this.#deleteButtonTag.hide();
        }
    }

    // =========================================================================
    // Méthodes publiques — État & Conteneurs
    // =========================================================================

    /**
     * Définit l'état visuel du conteneur (`normal`, `focus`, `error`, `ok`).
     *
     * @param {'normal'|'focus'|'error'|'ok'} state - Nouvel état.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en état focus</caption>
     * input.setState(NInput.STATE.FOCUS);
     *
     * @example <caption>Exemple 2 : Passer en état erreur</caption>
     * input.setState('error');
     */
    setState(state) {
        const valid = Object.values(NInput.STATE).includes(state) ? state : NInput.STATE.NORMAL;
        this.#styleContainerTag?.removeClass(`n-input__box--${this.#state}`);
        this.#styleContainerTag?.addClass(`n-input__box--${valid}`);
        this.toggleClass('n-input--invalid', valid === NInput.STATE.ERROR);
        this.#state = valid;
        return this;
    }

    /**
     * Retourne l'état visuel courant.
     *
     * @returns {'normal'|'focus'|'error'|'ok'}
     *
     * @example <caption>Exemple 1 : Lire l'état courant</caption>
     * console.log(input.getState());
     *
     * @example <caption>Exemple 2 : Vérifier après setState</caption>
     * input.setState(NInput.STATE.OK);
     * console.log(input.getState()); // 'ok'
     */
    getState() {
        return this.#state;
    }

    /**
     * Retourne le conteneur principal (`div.n-input__container`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur</caption>
     * const container = input.getContainerTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * input.getContainerTag()?.addClass('custom-container');
     */
    getContainerTag() {
        return this.#containerTag;
    }

    /**
     * Affiche ou masque le conteneur stylé de saisie (`div.n-input__box`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher, `false` pour masquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer la boîte de saisie</caption>
     * input.enableStyleContainer(false);
     *
     * @example <caption>Exemple 2 : Réafficher la boîte de saisie</caption>
     * input.enableStyleContainer(true);
     */
    enableStyleContainer(enabled = true) {
        if (enabled) {
            this.#styleContainerTag?.show();
        } else {
            this.#styleContainerTag?.hide();
        }
        return this;
    }

    /**
     * Retourne le conteneur stylé de saisie (`div.n-input__box`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à la boîte de saisie</caption>
     * const box = input.getStyleContainerTag();
     *
     * @example <caption>Exemple 2 : Ancrer un popup sur la boîte</caption>
     * popup.setIndexedTag(input.getStyleContainerTag());
     */
    getStyleContainerTag() {
        return this.#styleContainerTag;
    }

    /**
     * Crée ou supprime l'en-tête (`div.n-input__header`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer l'en-tête.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'en-tête</caption>
     * input.enableHeader(true);
     *
     * @example <caption>Exemple 2 : Supprimer l'en-tête</caption>
     * input.enableHeader(false);
     */
    enableHeader(enabled = true) {
        if (enabled) {
            if (!this.#headerTag && this.#containerTag) {
                this.#headerTag = NTag.create({
                    tagName: 'div',
                    classes: ['n-input__header']
                });
                this.#containerTag.prepend(this.#headerTag);
            }
        } else if (this.#headerTag) {
            this.#headerTag.destroy();
            this.#headerTag = null;
            this.#textDisplayTag = null;
            this.#requiredTag = null;
            this.#infosTag = null;
        }
        return this;
    }

    /**
     * Retourne l'en-tête (`div.n-input__header`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'en-tête</caption>
     * const header = input.enableHeader(true).getHeaderTag();
     *
     * @example <caption>Exemple 2 : Ajouter un badge dans l'en-tête</caption>
     * input.getHeaderTag()?.append(NTag.create({ tagName: 'span', text: 'Optionnel' }));
     */
    getHeaderTag() {
        return this.#headerTag;
    }

    /**
     * Crée ou supprime le pied de page (`div.n-input__footer`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer le pied de page.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le pied de page</caption>
     * input.enableFooterContent(true);
     *
     * @example <caption>Exemple 2 : Supprimer le pied de page</caption>
     * input.enableFooterContent(false);
     */
    enableFooterContent(enabled = true) {
        if (enabled) {
            if (!this.#footerTag && this.#containerTag) {
                this.#footerTag = NTag.create({
                    tagName: 'div',
                    classes: ['n-input__footer']
                });
                this.#containerTag.append(this.#footerTag);
            }
        } else if (this.#footerTag) {
            this.#footerTag.destroy();
            this.#footerTag = null;
            this.#exampleTag = null;
            this.#errorTag = null;
        }
        return this;
    }

    /**
     * Retourne le pied de page (`div.n-input__footer`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au pied de page</caption>
     * const footer = input.enableFooterContent(true).getFooterContentTag();
     *
     * @example <caption>Exemple 2 : Ajouter une note</caption>
     * input.getFooterContentTag()?.append(NTag.create({ tagName: 'span', text: 'Aide' }));
     */
    getFooterContentTag() {
        return this.#footerTag;
    }

    // =========================================================================
    // Méthodes publiques — Libellé, Requis & Infos
    // =========================================================================

    /**
     * Active ou supprime le libellé (`label.n-input__label`).
     *
     * @param {boolean} [enabled=true] - `true` pour créer le libellé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Créer le libellé</caption>
     * input.enableTextDisplay(true);
     *
     * @example <caption>Exemple 2 : Supprimer le libellé</caption>
     * input.enableTextDisplay(false);
     */
    enableTextDisplay(enabled = true) {
        if (enabled) {
            if (!this.#textDisplayTag) {
                this.enableHeader(true);
                this.#textDisplayTag = NTag.create({
                    tagName: 'label',
                    classes: ['n-input__label']
                });
                this.#headerTag?.prepend(this.#textDisplayTag);
                this.#syncLabelFor();
            }
        } else if (this.#textDisplayTag) {
            this.#textDisplayTag.destroy();
            this.#textDisplayTag = null;
        }
        return this;
    }

    /**
     * Retourne la balise du libellé (`label.n-input__label`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au libellé</caption>
     * const label = input.getTextDisplayTag();
     *
     * @example <caption>Exemple 2 : Associer une clé de traduction</caption>
     * input.getTextDisplayTag()?.setTextId('form.email');
     */
    getTextDisplayTag() {
        return this.#textDisplayTag;
    }

    /**
     * Définit le texte du libellé (et active son affichage si nécessaire).
     *
     * @param {string} text - Texte du libellé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un libellé</caption>
     * input.setTextDisplay('Nom complet');
     *
     * @example <caption>Exemple 2 : Mettre à jour le libellé</caption>
     * input.setTextDisplay('Prénom');
     */
    setTextDisplay(text) {
        this.enableTextDisplay(true);
        this.#textDisplayTag?.setText(text);
        return this;
    }

    /**
     * Retourne le texte du libellé, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le libellé</caption>
     * console.log(input.getTextDisplay());
     *
     * @example <caption>Exemple 2 : Vérifier après setTextDisplay</caption>
     * input.setTextDisplay('E-mail');
     * console.log(input.getTextDisplay()); // 'E-mail'
     */
    getTextDisplay() {
        return this.#textDisplayTag ? this.#textDisplayTag.text : null;
    }

    /**
     * Active ou désactive l'indicateur obligatoire (`*`) et l'attribut `required`.
     *
     * @param {boolean} [enabled=true] - `true` pour rendre le champ obligatoire.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rendre obligatoire</caption>
     * input.enableRequired(true);
     *
     * @example <caption>Exemple 2 : Rendre facultatif</caption>
     * input.enableRequired(false);
     */
    enableRequired(enabled = true) {
        this.#required = Boolean(enabled);
        if (enabled) {
            if (!this.#requiredTag) {
                this.enableHeader(true);
                this.#requiredTag = NTag.create({
                    tagName: 'label',
                    classes: ['n-input__required'],
                    text: '*'
                });
                if (this.#infosTag) {
                    this.#headerTag?.element?.insertBefore(this.#requiredTag.element, this.#infosTag.element);
                } else {
                    this.#headerTag?.append(this.#requiredTag);
                }
                this.#syncLabelFor();
            }
            this.#inputTag?.setAttr('required', true);
        } else {
            if (this.#requiredTag) {
                this.#requiredTag.destroy();
                this.#requiredTag = null;
            }
            this.#inputTag?.removeAttr('required');
        }
        return this;
    }

    /**
     * Retourne la balise de l'indicateur requis (`label.n-input__required`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à la balise requis</caption>
     * const req = input.getRequiredTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son texte</caption>
     * input.getRequiredTag()?.setText('(obligatoire)');
     */
    getRequiredTag() {
        return this.#requiredTag;
    }

    /**
     * Active l'indicateur obligatoire et définit son texte.
     *
     * @param {string} text - Texte affiché.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher un astérisque</caption>
     * input.setRequired('*');
     *
     * @example <caption>Exemple 2 : Afficher un libellé</caption>
     * input.setRequired('Obligatoire');
     */
    setRequired(text) {
        this.enableRequired(true);
        this.#requiredTag?.setText(text);
        return this;
    }

    /**
     * Retourne le texte de l'indicateur obligatoire, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le texte requis</caption>
     * console.log(input.getRequired());
     *
     * @example <caption>Exemple 2 : Après setRequired</caption>
     * input.setRequired('*');
     * console.log(input.getRequired()); // '*'
     */
    getRequired() {
        return this.#requiredTag ? this.#requiredTag.text : null;
    }

    /**
     * Indique si le champ est obligatoire.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester l'obligation</caption>
     * console.log(input.isRequired());
     *
     * @example <caption>Exemple 2 : Après enableRequired</caption>
     * input.enableRequired(true);
     * console.log(input.isRequired()); // true
     */
    isRequired() {
        return this.#required;
    }

    /**
     * Active ou supprime le bouton d'information (`NButton.n-input__infos`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher le bouton d'infos</caption>
     * input.enableInfos(true);
     *
     * @example <caption>Exemple 2 : Masquer le bouton d'infos</caption>
     * input.enableInfos(false);
     */
    enableInfos(enabled = true) {
        if (enabled) {
            if (!this.#infosTag) {
                this.enableHeader(true);
                this.#infosTag = NButton.create({
                    classes: ['n-input__infos'],
                    text: '?'
                });
                this.#headerTag?.append(this.#infosTag);
                this.#syncLabelFor();
            }
        } else if (this.#infosTag) {
            this.#infosTag.destroy();
            this.#infosTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton d'information (`NButton.n-input__infos`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton d'infos</caption>
     * const infoBtn = input.getInfosTag();
     *
     * @example <caption>Exemple 2 : Écouter le clic sur infos</caption>
     * input.getInfosTag()?.on('click', () => console.log('Aide'));
     */
    getInfosTag() {
        return this.#infosTag;
    }

    /**
     * Définit le texte du bouton d'information.
     *
     * @param {string} text - Texte affiché.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte d'aide</caption>
     * input.setInfos('Aide');
     *
     * @example <caption>Exemple 2 : Mettre à jour le texte</caption>
     * input.setInfos('?');
     */
    setInfos(text) {
        this.enableInfos(true);
        this.#infosTag?.setText(text);
        return this;
    }

    /**
     * Retourne le texte du bouton d'information, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le texte d'infos</caption>
     * console.log(input.getInfos());
     *
     * @example <caption>Exemple 2 : Après setInfos</caption>
     * input.setInfos('Info');
     * console.log(input.getInfos()); // 'Info'
     */
    getInfos() {
        return this.#infosTag ? this.#infosTag.text : null;
    }

    // =========================================================================
    // Méthodes publiques — Icône
    // =========================================================================

    /**
     * Active ou supprime l'icône placée au début de la zone de saisie.
     *
     * @param {boolean} [enabled=true] - `true` pour afficher l'icône.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'icône</caption>
     * input.enableIcon(true);
     *
     * @example <caption>Exemple 2 : Supprimer l'icône</caption>
     * input.enableIcon(false);
     */
    enableIcon(enabled = true) {
        if (enabled) {
            if (!this.#iconTag && this.#styleContainerTag) {
                this.#iconTag = NImage.create({
                    classes: ['n-input__icon']
                });
                const onIconClick = () => {
                    this.requestFocus();
                    this.onIconClick();
                };
                this.#iconTag.on('click', onIconClick);
                this.#extraCleanupFns.push(() => this.#iconTag?.off('click', onIconClick));
                this.#styleContainerTag.prepend(this.#iconTag);
            }
        } else if (this.#iconTag) {
            this.#iconTag.destroy();
            this.#iconTag = null;
        }
        return this;
    }

    /**
     * Callback déclenché lors du clic sur l'icône ; émet `iconclick`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter iconclick</caption>
     * input.on('iconclick', () => console.log('Icône cliquée'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onIconClick();
     */
    onIconClick() {
        this.emit('iconclick', { input: this });
        return this;
    }

    /**
     * Retourne la balise image de l'icône (`NImage`).
     *
     * @returns {NImage|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'icône</caption>
     * const icon = input.getIconTag();
     *
     * @example <caption>Exemple 2 : Définir un texte alternatif</caption>
     * input.getIconTag()?.setAlt('Recherche');
     */
    getIconTag() {
        return this.#iconTag;
    }

    /**
     * Définit l'URL de l'icône affichée à gauche du champ.
     *
     * @param {string} src - URL de l'image.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher une icône de recherche</caption>
     * input.setIcon('/icons/search.svg');
     *
     * @example <caption>Exemple 2 : Changer l'icône</caption>
     * input.setIcon('/icons/user.svg');
     */
    setIcon(src) {
        this.enableIcon(true);
        this.#iconTag?.setSrc(src);
        return this;
    }

    /**
     * Retourne l'URL de l'icône courante, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'URL de l'icône</caption>
     * console.log(input.getIcon());
     *
     * @example <caption>Exemple 2 : Vérifier après setIcon</caption>
     * input.setIcon('/icons/mail.svg');
     * console.log(input.getIcon()); // '/icons/mail.svg'
     */
    getIcon() {
        return this.#iconTag ? this.#iconTag.src : null;
    }

    // =========================================================================
    // Méthodes publiques — Contrôle interne & Saisie
    // =========================================================================

    /**
     * Crée ou supprime le contrôle de saisie interne (`NEditText`, `NTextarea` ou `NEditTag`).
     *
     * @param {boolean} [enabled=true] - `true` pour créer le contrôle.
     * @param {'input'|'textarea'|'div'|'span'} [tagName='input'] - Type de balise du contrôle.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Créer un champ input</caption>
     * input.enableInput(true, 'input');
     *
     * @example <caption>Exemple 2 : Créer un champ textarea</caption>
     * input.enableInput(true, 'textarea');
     */
    enableInput(enabled = true, tagName = 'input') {
        if (enabled) {
            if (!this.#inputTag && this.#styleContainerTag) {
                let control;
                if (NStr.equals(tagName, 'textarea', { caseInsensitive: true })) {
                    control = NTextarea.create({ classes: ['n-input__control'] });
                } else if (NStr.equals(tagName, 'div', { caseInsensitive: true }) || NStr.equals(tagName, 'span', { caseInsensitive: true })) {
                    control = NEditTag.create({ tagName, classes: ['n-input__control'] });
                } else {
                    control = NEditText.create({ classes: ['n-input__control'] });
                }

                if (typeof control.setSpellcheck === 'function') {
                    control.setSpellcheck(true);
                } else {
                    control.setAttr('spellcheck', 'true');
                }

                const onInput = (e) => {
                    const raw = e?.target && 'value' in e.target ? e.target.value : control.getValue();
                    const trimmed = NStr.isString(raw) ? NStr.trim(raw) : raw;
                    this.#value = trimmed;
                    this.onInputValueChange(trimmed);
                    this.onValueChange(trimmed);

                    if (this.#datalistTag) {
                        if (!this.#datalistTag.isShow()) {
                            this.#datalistTag.show(false);
                        }
                        this.#datalistTag.search(String(trimmed ?? '')).then((items) => {
                            if (items && items.length > 0) {
                                if (!this.#datalistTag.isShow()) {
                                    this.#datalistTag.show(false);
                                }
                                this.#datalistTag.applyFloatPosition();
                            } else if (this.#datalistTag?.isShow()) {
                                this.#datalistTag.hide();
                            }
                            this.onInputAutoSearchResult(items);
                        });
                    }
                };

                const onChange = (e) => {
                    const raw = e?.target && 'value' in e.target ? e.target.value : control.getValue();
                    const trimmed = NStr.isString(raw) ? NStr.trim(raw) : raw;
                    this.#value = trimmed;
                    this.onInputValueChange(trimmed);
                    this.onValueChange(trimmed);
                };

                const onFocus = (e) => this.onFocus(e);
                const onBlur = (e) => this.onBlur(e);
                const onClick = () => {
                    if (this.isEnabled() && this.#datalistTag && !this.#datalistTag.isShow()) {
                        this.#datalistTag.show();
                    }
                };
                const onKeyDown = (e) => {
                    if (e?.key === 'Enter' && !(control instanceof NTextarea) && !(control instanceof NEditTag)) {
                        e.preventDefault();
                        e.stopPropagation();
                        this.onReturn(e);
                    }
                };

                control.on('input', onInput);
                control.on('change', onChange);
                control.on('focus', onFocus);
                control.on('blur', onBlur);
                control.on('click', onClick);
                control.on('keydown', onKeyDown);

                this.#inputCleanupFns.push(
                    () => control.off('input', onInput),
                    () => control.off('change', onChange),
                    () => control.off('focus', onFocus),
                    () => control.off('blur', onBlur),
                    () => control.off('click', onClick),
                    () => control.off('keydown', onKeyDown)
                );

                if (this.#deleteButtonTag?.element) {
                    this.#styleContainerTag.element?.insertBefore(control.element, this.#deleteButtonTag.element);
                } else {
                    this.#styleContainerTag.append(control);
                }

                this.#inputTag = control;
                if (this.#required) {
                    control.setAttr('required', true);
                }
                this.#syncLabelFor();
            }
        } else if (this.#inputTag) {
            for (const fn of this.#inputCleanupFns) {
                fn();
            }
            this.#inputCleanupFns = [];
            this.#inputTag.destroy();
            this.#inputTag = null;
        }
        return this;
    }

    /**
     * Retourne le contrôle de saisie interne (`NEditText`, `NTextarea` ou `NEditTag`).
     *
     * @returns {NEditText|NTextarea|NEditTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au contrôle interne</caption>
     * const ctrl = input.getInputTag();
     *
     * @example <caption>Exemple 2 : Lire sa valeur directement</caption>
     * console.log(input.getInputTag()?.getValue());
     */
    getInputTag() {
        return this.#inputTag;
    }

    /**
     * Définit la valeur affichée dans le contrôle interne et met à jour le bouton d'effacement.
     *
     * @param {*} value - Valeur à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remplir le champ</caption>
     * input.setInputValue('Bonjour');
     *
     * @example <caption>Exemple 2 : Vider le champ</caption>
     * input.setInputValue(null);
     */
    setInputValue(value) {
        const normalized = value === null || value === undefined ? '' : value;
        this.#inputTag?.setValue(normalized);
        this.onInputValueChange(normalized);
        return this;
    }

    /**
     * Retourne la valeur nettoyée (trim) du contrôle interne.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la saisie</caption>
     * console.log(input.getInputValue());
     *
     * @example <caption>Exemple 2 : Vérifier la suppression des espaces</caption>
     * input.setInputValue('  abc  ');
     * console.log(input.getInputValue()); // 'abc'
     */
    getInputValue() {
        if (!this.#inputTag) return '';
        const val = this.#inputTag.getValue();
        return NStr.isString(val) ? NStr.trim(val) : String(val ?? '');
    }

    /**
     * Définit le type HTML du contrôle `<input>` (`text`, `email`, `password`, `search`, `tel`, `url`).
     *
     * @param {string} type - Type HTML.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Champ mot de passe</caption>
     * input.setInputType('password');
     *
     * @example <caption>Exemple 2 : Champ e-mail</caption>
     * input.setInputType('email');
     */
    setInputType(type) {
        if (this.#inputTag && typeof this.#inputTag.setType === 'function') {
            this.#inputTag.setType(type);
        } else {
            this.#inputTag?.setAttr('type', type);
        }
        return this;
    }

    /**
     * Retourne le type HTML du contrôle interne, ou `''`.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le type</caption>
     * console.log(input.getInputType());
     *
     * @example <caption>Exemple 2 : Vérifier après setInputType</caption>
     * input.setInputType('search');
     * console.log(input.getInputType()); // 'search'
     */
    getInputType() {
        return this.#inputTag?.element?.type ?? '';
    }

    /**
     * Définit le placeholder du contrôle interne.
     *
     * @param {string} placeholder - Texte indicatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un placeholder</caption>
     * input.setPlaceholder('Saisir votre nom...');
     *
     * @example <caption>Exemple 2 : Vider le placeholder</caption>
     * input.setPlaceholder('');
     */
    setPlaceholder(placeholder) {
        if (this.#inputTag && typeof this.#inputTag.setPlaceholder === 'function') {
            this.#inputTag.setPlaceholder(placeholder);
        } else {
            this.#inputTag?.setAttr('placeholder', placeholder);
        }
        return this;
    }

    /**
     * Retourne le placeholder du contrôle interne.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le placeholder</caption>
     * console.log(input.getPlaceholder());
     *
     * @example <caption>Exemple 2 : Vérifier après setPlaceholder</caption>
     * input.setPlaceholder('Exemple');
     * console.log(input.getPlaceholder()); // 'Exemple'
     */
    getPlaceholder() {
        return this.#inputTag?.element?.placeholder ?? this.#inputTag?.getAttr('placeholder') ?? '';
    }

    /**
     * Alias de `setPlaceholder()`.
     *
     * @param {string} text - Texte indicatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'indice</caption>
     * input.setHint('Ex. Jean Dupont');
     *
     * @example <caption>Exemple 2 : Modifier l'indice</caption>
     * input.setHint('Nom complet');
     */
    setHint(text) {
        return this.setPlaceholder(text);
    }

    /**
     * Alias de `getPlaceholder()`.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire l'indice</caption>
     * console.log(input.getHint());
     *
     * @example <caption>Exemple 2 : Vérifier après setHint</caption>
     * input.setHint('Test');
     * console.log(input.getHint()); // 'Test'
     */
    getHint() {
        return this.getPlaceholder();
    }

    /**
     * Définit simultanément le libellé et le placeholder avec le même texte.
     *
     * @param {string} text - Texte partagé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer libellé et placeholder</caption>
     * input.setTextDisplayAndHint('Téléphone');
     *
     * @example <caption>Exemple 2 : Mettre à jour les deux</caption>
     * input.setTextDisplayAndHint('Adresse');
     */
    setTextDisplayAndHint(text) {
        return this.setHint(text).setTextDisplay(text);
    }

    /**
     * Active ou désactive le mode modifiable (lecture seule si `false`).
     *
     * @param {boolean} [isEditable=true] - `true` pour modifiable, `false` pour lecture seule.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en lecture seule</caption>
     * input.setEditable(false);
     *
     * @example <caption>Exemple 2 : Réactiver l'édition</caption>
     * input.setEditable(true);
     */
    setEditable(isEditable = true) {
        const editable = Boolean(isEditable);
        this.toggleClass('n-input--readonly', !editable);
        if (this.#inputTag) {
            if (typeof this.#inputTag.setReadOnly === 'function') {
                this.#inputTag.setReadOnly(!editable);
            } else if (typeof this.#inputTag.setEditable === 'function') {
                this.#inputTag.setEditable(editable);
            }
        }
        return this;
    }

    /**
     * Indique si le contrôle interne est modifiable.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'éditabilité</caption>
     * console.log(input.isEditable());
     *
     * @example <caption>Exemple 2 : Après setEditable(false)</caption>
     * input.setEditable(false);
     * console.log(input.isEditable()); // false
     */
    isEditable() {
        if (!this.#inputTag) return false;
        if (typeof this.#inputTag.isReadOnly === 'function') {
            return !this.#inputTag.isReadOnly();
        }
        if (typeof this.#inputTag.isEditable === 'function') {
            return this.#inputTag.isEditable();
        }
        return true;
    }

    /**
     * Active ou désactive le champ (`setDisabled(!isEnabled)`).
     *
     * @param {boolean} [isEnabled=true] - `true` pour activer, `false` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * input.setEnabled(false);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * input.setEnabled(true);
     */
    setEnabled(isEnabled = true) {
        return this.setDisabled(!isEnabled);
    }

    /**
     * Indique si le champ est actif (`!isDisabled()`).
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si actif</caption>
     * console.log(input.isEnabled());
     *
     * @example <caption>Exemple 2 : Après setEnabled(false)</caption>
     * input.setEnabled(false);
     * console.log(input.isEnabled()); // false
     */
    isEnabled() {
        return !this.isDisabled();
    }

    /**
     * Désactive ou réactive le champ et son contrôle interne.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * input.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * input.setDisabled(false);
     */
    setDisabled(disabled = true) {
        const flag = Boolean(disabled);
        this.toggleClass('n-input--disabled', flag);
        if (this.#inputTag && typeof this.#inputTag.setDisabled === 'function') {
            this.#inputTag.setDisabled(flag);
        }
        return flag ? this.setAttr('aria-disabled', 'true') : this.removeAttr('aria-disabled');
    }

    /**
     * Indique si le champ est désactivé.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état désactivé</caption>
     * console.log(input.isDisabled());
     *
     * @example <caption>Exemple 2 : Après setDisabled</caption>
     * input.setDisabled(true);
     * console.log(input.isDisabled()); // true
     */
    isDisabled() {
        return this.hasClass('n-input--disabled');
    }

    /**
     * Donne le focus au contrôle de saisie interne.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Donner le focus</caption>
     * input.requestFocus();
     *
     * @example <caption>Exemple 2 : Après effacement</caption>
     * input.reset().requestFocus();
     */
    requestFocus() {
        this.#inputTag?.element?.focus?.();
        return this;
    }

    /**
     * Ajoute un bouton d'action dans la zone de saisie (`div.n-input__box`).
     *
     * @param {Object|string} [options={}] - Options transmises à `NButton`.
     * @param {number} [index=-1] - Position d'insertion (`-1` pour la fin).
     * @returns {NButton}
     *
     * @example <caption>Exemple 1 : Ajouter un bouton afficher/masquer</caption>
     * const eyeBtn = input.addInputButton({ text: '👁' });
     *
     * @example <caption>Exemple 2 : Ajouter un bouton en début de zone</caption>
     * const prefixBtn = input.addInputButton({ text: '+33' }, 0);
     */
    addInputButton(options = {}, index = -1) {
        const opts = typeof options === 'string'
            ? { text: options }
            : (options && typeof options === 'object' ? options : {});
        const button = NButton.create({
            ...opts,
            classes: ['n-input__addon-btn', ...(Array.isArray(opts.classes) ? opts.classes : [])]
        });

        const onBtnFocus = (e) => this.onFocus(e);
        const onBtnBlur = (e) => this.onBlur(e);
        button.on('focus', onBtnFocus);
        button.on('blur', onBtnBlur);
        this.#extraCleanupFns.push(
            () => button.off('focus', onBtnFocus),
            () => button.off('blur', onBtnBlur)
        );

        const boxEl = this.#styleContainerTag?.element;
        if (boxEl && index >= 0 && index < boxEl.children.length) {
            boxEl.insertBefore(button.element, boxEl.children[index]);
        } else {
            this.#styleContainerTag?.append(button);
        }
        return button;
    }

    // =========================================================================
    // Méthodes publiques — Valeurs, Validation & Événements
    // =========================================================================

    /**
     * Définit la valeur métier du champ et déclenche `onValueChange()`.
     *
     * @param {*} value - Nouvelle valeur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une valeur texte</caption>
     * input.setValue('Paris');
     *
     * @example <caption>Exemple 2 : Réinitialiser la valeur</caption>
     * input.setValue(null);
     */
    setValue(value) {
        this.#value = value;
        this.onValueChange(value);
        return this;
    }

    /**
     * Retourne la valeur métier courante.
     *
     * @returns {*}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * console.log(input.getValue());
     *
     * @example <caption>Exemple 2 : Après setValue</caption>
     * input.setValue('42');
     * console.log(input.getValue()); // '42'
     */
    getValue() {
        return this.#value;
    }

    /**
     * Retourne la valeur métier convertie en chaîne de caractères (`''` si nulle/indéfinie).
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire en chaîne</caption>
     * console.log(input.getStringValue());
     *
     * @example <caption>Exemple 2 : Avec valeur numérique</caption>
     * input.setValue(123);
     * console.log(input.getStringValue()); // '123'
     */
    getStringValue() {
        const val = this.getValue();
        return val !== null && val !== undefined ? String(val) : '';
    }

    /**
     * Alias de `getStringValue()`.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire en texte</caption>
     * console.log(input.getTextValue());
     *
     * @example <caption>Exemple 2 : Valeur vide</caption>
     * console.log(NInput.create().getTextValue()); // ''
     */
    getTextValue() {
        return this.getStringValue();
    }

    /**
     * Retourne la valeur convertie en nombre flottant (via `NNumber.toFloat`), ou `0` par défaut.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire un montant</caption>
     * input.setValue('19.95');
     * console.log(input.getNumberValue()); // 19.95
     *
     * @example <caption>Exemple 2 : Valeur vide ou non numérique</caption>
     * input.setValue('');
     * console.log(input.getNumberValue()); // 0
     */
    getNumberValue() {
        const val = this.getValue();
        if (val === null || val === undefined || val === '') return 0;
        return NNumber.toFloat(val, 0);
    }

    /**
     * Notifie un changement de saisie brute, met à jour le bouton d'effacement et émet `inputvaluechange`.
     *
     * @param {*} value - Valeur saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter inputvaluechange</caption>
     * input.on('inputvaluechange', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onInputValueChange('abc');
     */
    onInputValueChange(value) {
        this.#syncDeleteButtonVisibility(value);
        this.emit('inputvaluechange', { input: this, value });
        return this;
    }

    /**
     * Notifie un changement de valeur métier, lance la validation automatique si active et émet `valuechange`.
     *
     * @param {*} value - Nouvelle valeur métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter valuechange</caption>
     * input.on('valuechange', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onValueChange('val');
     */
    onValueChange(value) {
        if (this.isAutoValidate()) {
            this.onValidate(this.validate());
        }
        this.#syncDeleteButtonVisibility(value);
        this.emit('valuechange', { input: this, value });
        return this;
    }

    /**
     * Définit l'expression régulière utilisée pour valider la saisie.
     *
     * @param {RegExp|null} regex - Expression régulière ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Valider des chiffres</caption>
     * input.setValidationRegex(/^\d+$/);
     *
     * @example <caption>Exemple 2 : Retirer la regex</caption>
     * input.setValidationRegex(null);
     */
    setValidationRegex(regex) {
        this.#validationRegex = regex instanceof RegExp ? regex : null;
        if (this.#inputTag && typeof this.#inputTag.setPattern === 'function') {
            this.#inputTag.setPattern(this.#validationRegex ? this.#validationRegex.source : null);
        }
        return this;
    }

    /**
     * Retourne l'expression régulière configurée, ou `null`.
     *
     * @returns {RegExp|null}
     *
     * @example <caption>Exemple 1 : Lire la regex</caption>
     * console.log(input.getValidationRegex());
     *
     * @example <caption>Exemple 2 : Vérifier après affectation</caption>
     * input.setValidationRegex(/^[a-z]+$/);
     * console.log(input.getValidationRegex() instanceof RegExp); // true
     */
    getValidationRegex() {
        return this.#validationRegex;
    }

    /**
     * Active ou désactive la validation automatique lors de `onValueChange()`.
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'auto-validation</caption>
     * input.enableAutoValidate(true);
     *
     * @example <caption>Exemple 2 : Désactiver l'auto-validation</caption>
     * input.enableAutoValidate(false);
     */
    enableAutoValidate(enabled = true) {
        this.#autoValidate = Boolean(enabled);
        return this;
    }

    /**
     * Indique si la validation automatique est activée.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Lire l'état</caption>
     * console.log(input.isAutoValidate());
     *
     * @example <caption>Exemple 2 : Après activation</caption>
     * input.enableAutoValidate(true);
     * console.log(input.isAutoValidate()); // true
     */
    isAutoValidate() {
        return this.#autoValidate;
    }

    /**
     * Valide la valeur et la saisie courante selon `required`, `validationRegex` et la validation native du contrôle.
     *
     * @returns {{ isValid: boolean, code: string, message: string }}
     *
     * @example <caption>Exemple 1 : Valider un champ obligatoire</caption>
     * const res = input.validate();
     * console.log(res.isValid, res.code);
     *
     * @example <caption>Exemple 2 : Valider avec expression régulière</caption>
     * input.setValidationRegex(/^\d{4}$/).setValue('12');
     * console.log(input.validate().isValid); // false
     */
    validate() {
        let code = '';
        let message = '';
        let isValid = true;

        const strVal = this.getStringValue() || this.getInputValue();

        if (this.isRequired() && NStr.isEmpty(NStr.trim(strVal))) {
            return {
                isValid: false,
                code: 'required',
                message: 'Ce champ est obligatoire'
            };
        }

        if (this.#validationRegex && !NStr.isEmpty(strVal) && !this.#validationRegex.test(strVal)) {
            return {
                isValid: false,
                code: 'regex',
                message: 'Ce champ ne correspond pas au format requis'
            };
        }

        if (this.#inputTag && typeof this.#inputTag.isValid === 'function' && !this.#inputTag.isValid()) {
            isValid = false;
            code = 'native';
            message = typeof this.#inputTag.getValidationMessage === 'function'
                ? (this.#inputTag.getValidationMessage() || 'Valeur invalide')
                : 'Valeur invalide';
        }

        return { isValid, code, message };
    }

    /**
     * Exécute `validate()`, affiche l'erreur éventuelle et retourne le booléen de validité.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier avant soumission</caption>
     * if (!input.isValid()) return;
     *
     * @example <caption>Exemple 2 : Valider un champ rempli</caption>
     * input.enableRequired(true).setValue('OK');
     * console.log(input.isValid()); // true
     */
    isValid() {
        const result = this.validate();
        if (!result.isValid) {
            this.enableError(true);
        }
        this.onValidate(result);
        return result.isValid;
    }

    /**
     * Applique le résultat de validation sur le message d'erreur et émet `validate`.
     *
     * @param {{ isValid: boolean, code: string, message: string }} result - Résultat de `validate()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter validate</caption>
     * input.on('validate', (ev) => console.log(ev.detail.result));
     *
     * @example <caption>Exemple 2 : Appliquer un résultat manuel</caption>
     * input.onValidate({ isValid: false, code: 'custom', message: 'Erreur personnalisée' });
     */
    onValidate(result) {
        if (result?.isValid) {
            if (this.#errorTag) {
                this.setError('');
            }
        } else if (this.#errorTag) {
            this.setError(result?.message || '');
        }
        this.emit('validate', { input: this, result });
        return this;
    }

    /**
     * Émet l'événement `return` lors de l'appui sur la touche Entrée dans un champ monoligne.
     *
     * @param {Event} [event] - Événement clavier d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter la touche Entrée</caption>
     * input.on('return', () => console.log('Soumis'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onReturn();
     */
    onReturn(event) {
        this.emit('return', { input: this, event: event ?? null });
        return this;
    }

    /**
     * Gère le focus sur le contrôle interne et passe l'état en `FOCUS`.
     *
     * @param {Event} [event] - Événement DOM focus.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter focus</caption>
     * input.on('focus', () => console.log('Focus reçu'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onFocus();
     */
    onFocus(event) {
        this.#oldStateBeforeFocus = this.#state;
        this.setState(NInput.STATE.FOCUS);
        this.emit('focus', { input: this, event: event ?? null });
        return this;
    }

    /**
     * Gère la perte de focus et restaure l'état précédent.
     *
     * @param {Event} [event] - Événement DOM blur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter blur</caption>
     * input.on('blur', () => console.log('Focus perdu'));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onBlur();
     */
    onBlur(event) {
        this.setState(this.#oldStateBeforeFocus || NInput.STATE.NORMAL);
        this.emit('blur', { input: this, event: event ?? null });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Bouton d'effacement, Exemple & Erreur
    // =========================================================================

    /**
     * Active ou supprime le bouton d'effacement rapide (`NButton.n-input__clear`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer le bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton d'effacement</caption>
     * input.enableDeleteButton(true);
     *
     * @example <caption>Exemple 2 : Supprimer le bouton d'effacement</caption>
     * input.enableDeleteButton(false);
     */
    enableDeleteButton(enabled = true) {
        if (enabled) {
            if (!this.#deleteButtonTag && this.#styleContainerTag) {
                const btn = NButton.create({
                    classes: ['n-input__clear'],
                    text: '×',
                    attrs: { 'aria-label': 'Effacer' }
                });
                const onClearClick = (e) => {
                    if (this.isEnabled()) {
                        this.onDeleteButtonClick(e);
                    }
                };
                btn.on('click', onClearClick);
                this.#extraCleanupFns.push(() => btn.off('click', onClearClick));
                this.#styleContainerTag.append(btn);
                this.#deleteButtonTag = btn;
                this.#syncDeleteButtonVisibility(this.#value ?? this.getInputValue());
            }
        } else if (this.#deleteButtonTag) {
            this.#deleteButtonTag.destroy();
            this.#deleteButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton d'effacement (`NButton.n-input__clear`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton d'effacement</caption>
     * const clearBtn = input.getDeleteButtonTag();
     *
     * @example <caption>Exemple 2 : Vérifier sa visibilité</caption>
     * console.log(input.getDeleteButtonTag()?.isVisible());
     */
    getDeleteButtonTag() {
        return this.#deleteButtonTag;
    }

    /**
     * Vide la valeur et redonne le focus lors du clic sur le bouton d'effacement.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Effacer via le bouton</caption>
     * input.onDeleteButtonClick();
     *
     * @example <caption>Exemple 2 : Écouter deletebuttonclick</caption>
     * input.on('deletebuttonclick', () => console.log('Champ vidé'));
     */
    onDeleteButtonClick(event) {
        this.setValue('');
        this.setInputValue('');
        this.emit('deletebuttonclick', { input: this, event: event ?? null });
        this.requestFocus();
        return this;
    }

    /**
     * Active ou supprime le texte d'exemple (`label.n-input__example`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le texte d'exemple</caption>
     * input.enableExample(true);
     *
     * @example <caption>Exemple 2 : Supprimer le texte d'exemple</caption>
     * input.enableExample(false);
     */
    enableExample(enabled = true) {
        if (enabled) {
            if (!this.#exampleTag) {
                this.enableFooterContent(true);
                this.#exampleTag = NTag.create({
                    tagName: 'label',
                    classes: ['n-input__example']
                });
                this.#footerTag?.prepend(this.#exampleTag);
                this.#syncLabelFor();
            }
        } else if (this.#exampleTag) {
            this.#exampleTag.destroy();
            this.#exampleTag = null;
        }
        return this;
    }

    /**
     * Retourne la balise du texte d'exemple (`label.n-input__example`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au texte d'exemple</caption>
     * const exTag = input.getExampleTag();
     *
     * @example <caption>Exemple 2 : Modifier son style</caption>
     * input.getExampleTag()?.addClass('muted');
     */
    getExampleTag() {
        return this.#exampleTag;
    }

    /**
     * Définit le texte d'exemple affiché sous le champ.
     *
     * @param {string} text - Texte d'exemple.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher un exemple</caption>
     * input.setExample('Ex. +33 6 12 34 56 78');
     *
     * @example <caption>Exemple 2 : Mettre à jour l'exemple</caption>
     * input.setExample('Format JJ/MM/AAAA');
     */
    setExample(text) {
        this.enableExample(true);
        this.#exampleTag?.setText(text);
        return this;
    }

    /**
     * Retourne le texte d'exemple, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'exemple</caption>
     * console.log(input.getExample());
     *
     * @example <caption>Exemple 2 : Après setExample</caption>
     * input.setExample('Ex. 123');
     * console.log(input.getExample()); // 'Ex. 123'
     */
    getExample() {
        return this.#exampleTag ? this.#exampleTag.text : null;
    }

    /**
     * Active ou supprime le message d'erreur (`label.n-input__error`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la zone d'erreur</caption>
     * input.enableError(true);
     *
     * @example <caption>Exemple 2 : Supprimer la zone d'erreur</caption>
     * input.enableError(false);
     */
    enableError(enabled = true) {
        if (enabled) {
            if (!this.#errorTag) {
                this.enableFooterContent(true);
                this.#errorTag = NTag.create({
                    tagName: 'label',
                    classes: ['n-input__error']
                });
                this.#footerTag?.append(this.#errorTag);
                this.#syncLabelFor();
            }
        } else if (this.#errorTag) {
            this.#errorTag.destroy();
            this.#errorTag = null;
        }
        return this;
    }

    /**
     * Retourne la balise du message d'erreur (`label.n-input__error`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au message d'erreur</caption>
     * const errTag = input.getErrorTag();
     *
     * @example <caption>Exemple 2 : Vérifier son texte</caption>
     * console.log(input.getErrorTag()?.text);
     */
    getErrorTag() {
        return this.#errorTag;
    }

    /**
     * Définit le message d'erreur et met à jour l'état visuel (`ERROR` si non vide, `NORMAL` sinon).
     *
     * @param {string} text - Message d'erreur (`''` pour effacer l'erreur).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher une erreur</caption>
     * input.setError('Adresse invalide');
     *
     * @example <caption>Exemple 2 : Effacer l'erreur</caption>
     * input.setError('');
     */
    setError(text) {
        this.enableError(true);
        const oldState = this.#state;
        const normalized = NStr.isString(text) ? text : String(text ?? '');
        this.#errorTag?.setText(normalized);
        if (!NStr.isEmpty(NStr.trim(normalized))) {
            this.setState(NInput.STATE.ERROR);
        } else if (oldState === NInput.STATE.ERROR) {
            this.setState(NInput.STATE.NORMAL);
        } else {
            this.setState(oldState);
        }
        return this;
    }

    /**
     * Retourne le message d'erreur courant, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le message d'erreur</caption>
     * console.log(input.getError());
     *
     * @example <caption>Exemple 2 : Après setError</caption>
     * input.setError('Requis');
     * console.log(input.getError()); // 'Requis'
     */
    getError() {
        return this.#errorTag ? this.#errorTag.text : null;
    }

    // =========================================================================
    // Méthodes publiques — DataList & Suggestions
    // =========================================================================

    /**
     * Active ou supprime la liste déroulante `NDataList` ancrée sur le conteneur de saisie.
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @param {NDataList|null} [datalist=null] - Instance `NDataList` personnalisée optionnelle.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer une datalist par défaut</caption>
     * input.enableInputDatalist(true);
     *
     * @example <caption>Exemple 2 : Associer une datalist personnalisée</caption>
     * input.enableInputDatalist(true, customList);
     */
    enableInputDatalist(enabled = true, datalist = null) {
        if (enabled) {
            if (!this.#datalistTag) {
                this.enableInput(true);
                const list = datalist instanceof NDataList ? datalist : NDataList.create();
                const onSelect = (ev) => this.onItemSelect(ev?.detail?.item ?? ev?.item);
                list.on('itemselect', onSelect);
                this.#datalistCleanupFns.push(() => list.off('itemselect', onSelect));

                list.addClass('n-input__datalist');
                list.setFloatPosition('center', 'bottomtop');
                list.setFloatSize('adapted', 'resizable');
                list.setFloatMargin(0, 2, 0, 15);
                list.setIndexedTag(this.#styleContainerTag);
                this.#datalistTag = list;
            }
        } else if (this.#datalistTag) {
            for (const fn of this.#datalistCleanupFns) {
                fn();
            }
            this.#datalistCleanupFns = [];
            this.#datalistTag.destroy();
            this.#datalistTag = null;
        }
        return this;
    }

    /**
     * Retourne l'instance `NDataList` associée au champ, ou `null`.
     *
     * @returns {NDataList|null}
     *
     * @example <caption>Exemple 1 : Accéder à la datalist</caption>
     * const list = input.getInputDataListTag();
     *
     * @example <caption>Exemple 2 : Compter les suggestions</caption>
     * console.log(input.getInputDataListTag()?.getItemCount());
     */
    getInputDataListTag() {
        return this.#datalistTag;
    }

    /**
     * Définit les données de la liste déroulante associée.
     *
     * @param {Array} datalist - Tableau de données.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger des suggestions</caption>
     * input.setInputDataList([{ ID: 1, ITEM_TITLE: 'France', ITEM_VALUE: 'FR' }]);
     *
     * @example <caption>Exemple 2 : Vider les suggestions</caption>
     * input.setInputDataList([]);
     */
    setInputDataList(datalist) {
        this.enableInputDatalist(true);
        this.#datalistTag?.setDataList(datalist);
        return this;
    }

    /**
     * Charge les suggestions depuis le serveur via `NDataList.requestDataList()`.
     *
     * @param {Object|null} [params=null] - Paramètres de requête.
     * @returns {Promise<Array>}
     *
     * @example <caption>Exemple 1 : Charger des utilisateurs</caption>
     * await input.requestInputDataList({ Type: 'GET_USERS' });
     *
     * @example <caption>Exemple 2 : Charger avec paramètres par défaut</caption>
     * await input.requestInputDataList();
     */
    async requestInputDataList(params = null) {
        this.enableInputDatalist(true);
        if (!this.#datalistTag) return [];
        return this.#datalistTag.requestDataList(params);
    }

    /**
     * Ajoute une suggestion formatée à la liste déroulante.
     *
     * @param {string} value - Valeur métier (`ITEM_VALUE`).
     * @param {string} [title=''] - Titre affiché (`ITEM_TITLE`, repli sur `value`).
     * @param {string} [image=''] - URL d'image (`ITEM_IMAGE`).
     * @param {string} [text=''] - Texte secondaire (`ITEM_TEXT`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter une option complète</caption>
     * input.addInputDataListItem('FR', 'France', '/flags/fr.png', 'Europe');
     *
     * @example <caption>Exemple 2 : Ajouter une option simple</caption>
     * input.addInputDataListItem('Option A');
     */
    addInputDataListItem(value, title = '', image = '', text = '') {
        this.enableInputDatalist(true);
        const count = this.#datalistTag?.getItemCount() ?? 0;
        const resolvedTitle = title || value;
        const tsParts = [value, title, text].filter((part) => NStr.isString(part) ? !NStr.isEmpty(part) : Boolean(part));

        const data = {
            ID: count + 1,
            ITEM_TITLE: resolvedTitle,
            ITEM_VALUE: value,
            ITEM_TS: tsParts.join(' ')
        };
        if (text) data.ITEM_TEXT = text;
        if (image) data.ITEM_IMAGE = image;

        this.#datalistTag?.addItem(data);
        return this;
    }

    /**
     * Retourne les données de la liste déroulante associée, ou `null`.
     *
     * @returns {Array|null}
     *
     * @example <caption>Exemple 1 : Lire les suggestions</caption>
     * console.log(input.getInputDataList());
     *
     * @example <caption>Exemple 2 : Vérifier l'absence de liste</caption>
     * console.log(NInput.create().getInputDataList()); // null
     */
    getInputDataList() {
        return this.#datalistTag ? this.#datalistTag.getDataList() : null;
    }

    /**
     * Appelé lors de la sélection d'une suggestion dans `NDataList` ; émet `itemselect`.
     *
     * @param {NItem} item - Élément sélectionné.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter itemselect</caption>
     * input.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onItemSelect(optionItem);
     */
    onItemSelect(item) {
        this.emit('itemselect', { input: this, item });
        return this;
    }

    /**
     * Appelé à l'issue d'une recherche automatique dans `NDataList` ; émet `inputautosearchresult`.
     *
     * @param {Array} items - Résultats retournés par la recherche.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter les résultats de recherche</caption>
     * input.on('inputautosearchresult', (ev) => console.log(ev.detail.items.length));
     *
     * @example <caption>Exemple 2 : Déclencher manuellement</caption>
     * input.onInputAutoSearchResult([]);
     */
    onInputAutoSearchResult(items) {
        this.emit('inputautosearchresult', { input: this, items });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Réinitialise la valeur, la saisie et l'état visuel du champ.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser le champ</caption>
     * input.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redonner le focus</caption>
     * input.reset().requestFocus();
     */
    reset() {
        this.setValue(null);
        this.setInputValue('');
        this.setState(NInput.STATE.NORMAL);
        return this;
    }

    /**
     * Nettoie tous les écouteurs, détruit la datalist associée puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * input.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * input.destroy();
     */
    destroy() {
        for (const fn of this.#inputCleanupFns) {
            fn();
        }
        this.#inputCleanupFns = [];

        for (const fn of this.#datalistCleanupFns) {
            fn();
        }
        this.#datalistCleanupFns = [];

        for (const fn of this.#extraCleanupFns) {
            fn();
        }
        this.#extraCleanupFns = [];

        if (this.#datalistTag) {
            this.#datalistTag.destroy();
            this.#datalistTag = null;
        }

        this.#containerTag = null;
        this.#headerTag = null;
        this.#styleContainerTag = null;
        this.#footerTag = null;
        this.#textDisplayTag = null;
        this.#requiredTag = null;
        this.#infosTag = null;
        this.#iconTag = null;
        this.#inputTag = null;
        this.#deleteButtonTag = null;
        this.#exampleTag = null;
        this.#errorTag = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInput`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInput} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const field = NInput.create({ label: 'Nom' });
     *
     * @example <caption>Exemple 2 : Création avec nom de balise</caption>
     * const field = NInput.create('section');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInput;
