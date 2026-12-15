/**
 * @file NInputSelect.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputSelect
 * @description Composant de sélection déroulante héritant de `NInput` avec liste `NDataList`, bouton flèche et recherche automatique.
 * @see NInput
 * @see NDataList
 * @see NButton
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NInput } from './NInput.js';

/**
 * @class NInputSelect
 * @extends NInput
 * @classdesc Champ de sélection combinant `NInput`, un bouton flèche et une liste déroulante `NDataList` avec correspondance automatique et validation de sélection.
 *
 * @see NInput
 * @see NDataList
 *
 * @example <caption>Exemple 1 : Sélecteur avec options déclaratives</caption>
 * const country = NInputSelect.create({
 *     label: 'Pays',
 *     options: [
 *         { value: 'FR', title: 'France' },
 *         { value: 'BE', title: 'Belgique' }
 *     ]
 * });
 *
 * @example <caption>Exemple 2 : Ajout dynamique d'options et sélection</caption>
 * const select = NInputSelect.create({ label: 'Rôle' });
 * select.addOption('admin', 'Administrateur');
 * select.setValue('admin');
 */
export class NInputSelect extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #arrowButtonTag = null;
    #onArrowClickHandler = null;
    #onPopupShowHandler = null;
    #onPopupHideHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputSelect`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
    /**
     * Crée une instance brute de `NInputSelect` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Sélecteur en lecture seule par défaut</caption>
     * const select = NInputSelect.create({ label: 'Statut' });
     *
     * @example <caption>Exemple 2 : Sélecteur avec saisie libre autorisée</caption>
     * const combo = NInputSelect.create({ label: 'Ville', editable: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le sélecteur, son bouton flèche et sa liste d'options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean} [options.editable=false] - Autorise la saisie libre dans le champ texte.
     * @param {Array<string|{ value: string, title?: string, image?: string, text?: string }>} [options.options] - Options initiales ajoutées à la liste.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const select = NInputSelect.create({ label: 'Statut' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputSelect extends NInputSelect {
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
            editable = false,
            options: selectOptions,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: true,
            inputTagName: 'input',
            inputType: 'text',
            datalist: true,
            ...inputOpts
        });

        this.addClass('n-inputselect');
        this.setEditable(Boolean(editable));

        this.#arrowButtonTag = this.addInputButton({
            classes: ['n-inputselect__arrow'],
            text: '▾',
            attrs: { 'aria-label': 'Afficher la liste' }
        });

        if (this.isDisabled()) {
            this.#arrowButtonTag.setDisabled(true);
        }

        this.#onArrowClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onArrowButtonClick(e);
            }
        };
        this.#arrowButtonTag.on('click', this.#onArrowClickHandler);

        const datalist = this.getInputDataListTag();
        if (datalist) {
            this.#onPopupShowHandler = () => {
                this.#arrowButtonTag?.addClass('n-inputselect__arrow--active');
            };
            this.#onPopupHideHandler = () => {
                this.#arrowButtonTag?.removeClass('n-inputselect__arrow--active');
            };
            datalist.on('popup-show', this.#onPopupShowHandler);
            datalist.on('popup-hide', this.#onPopupHideHandler);
        }

        if (Array.isArray(selectOptions)) {
            for (const opt of selectOptions) {
                if (NStr.isString(opt)) {
                    this.addOption(opt, opt);
                } else if (NJson.isPlainObject(opt)) {
                    this.addOption(opt.value ?? opt.ITEM_VALUE ?? '', opt.title ?? opt.ITEM_TITLE ?? '', opt.image ?? opt.ITEM_IMAGE ?? '', opt.text ?? opt.ITEM_TEXT ?? '');
                }
            }
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Bouton flèche & Interactions
    // =========================================================================

    /**
     * Retourne le bouton flèche d'ouverture de la liste (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton flèche</caption>
     * const arrow = select.getArrowButtonTag();
     *
     * @example <caption>Exemple 2 : Vérifier l'état actif</caption>
     * console.log(select.getArrowButtonTag()?.hasClass('n-inputselect__arrow--active'));
     */
    getArrowButtonTag() {
        return this.#arrowButtonTag;
    }

    /**
     * Bascule l'affichage de la liste déroulante au clic sur le bouton flèche et redonne le focus au champ.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir/fermer la liste</caption>
     * select.onArrowButtonClick();
     *
     * @example <caption>Exemple 2 : Enchaîner après un clic simulé</caption>
     * select.onArrowButtonClick(new MouseEvent('click'));
     */
    onArrowButtonClick(event) {
        const datalist = this.getInputDataListTag();
        if (datalist) {
            if (datalist.isShow()) {
                datalist.hide();
            } else {
                datalist.show();
            }
        }
        this.requestFocus();
        return this;
    }

    /**
     * Bascule l'affichage de la liste déroulante lors du clic sur l'icône de gauche.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher le clic sur l'icône</caption>
     * select.onIconClick();
     *
     * @example <caption>Exemple 2 : Écouter iconclick</caption>
     * select.on('iconclick', () => console.log('Icône cliquée'));
     */
    onIconClick() {
        super.onIconClick();
        const datalist = this.getInputDataListTag();
        if (datalist) {
            if (datalist.isShow()) {
                datalist.hide();
            } else {
                datalist.show();
            }
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Options, Valeurs & Validation
    // =========================================================================

    /**
     * Ajoute une option dans la liste déroulante associée.
     *
     * @param {string} value - Valeur métier (`ITEM_VALUE`).
     * @param {string} [title=''] - Libellé affiché (`ITEM_TITLE`).
     * @param {string} [image=''] - URL d'image optionnelle (`ITEM_IMAGE`).
     * @param {string} [text=''] - Texte secondaire optionnel (`ITEM_TEXT`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter une option simple</caption>
     * select.addOption('FR', 'France');
     *
     * @example <caption>Exemple 2 : Ajouter une option avec image et sous-texte</caption>
     * select.addOption('FR', 'France', '/flags/fr.png', 'Europe');
     */
    addOption(value, title = '', image = '', text = '') {
        return this.addInputDataListItem(value, title, image, text);
    }

    /**
     * Définit la valeur sélectionnée (par valeur primitive présente dans les options ou par objet de données).
     *
     * @param {*} value - Valeur cible ou objet de données.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner une option existante</caption>
     * select.addOption('FR', 'France').setValue('FR');
     *
     * @example <caption>Exemple 2 : Effacer la sélection</caption>
     * select.setValue(null);
     */
    setValue(value) {
        if (value === null || value === undefined || value === '') {
            super.setValue(null);
            this.setInputValue('');
            return this;
        }

        const datalist = this.getInputDataListTag();
        if (NJson.isPlainObject(value) && datalist) {
            const ItemCls = datalist.getDefaultItemClass();
            if (ItemCls) {
                const item = new ItemCls();
                item.requestData(value).then(() => {
                    const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                    const itemTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(itemVal ?? '');
                    super.setValue(itemVal);
                    this.setInputValue(itemTitle);
                    item.destroy();
                });
                return this;
            }
        }

        let matched = false;
        datalist?.getPanelTag()?.forEachItem((item) => {
            if (!item) return false;
            const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
            if (itemVal === value) {
                const itemTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(itemVal ?? '');
                super.setValue(itemVal);
                this.setInputValue(itemTitle);
                matched = true;
                return true;
            }
            return false;
        });

        if (!matched) {
            if (this.isEditable()) {
                super.setValue(value);
                this.setInputValue(value);
            } else {
                super.setValue(null);
                this.setInputValue('');
            }
        }
        return this;
    }

    /**
     * Valide la sélection en vérifiant qu'un texte saisi correspond bien à une valeur sélectionnée.
     *
     * @returns {{ isValid: boolean, code: string, message: string }}
     *
     * @example <caption>Exemple 1 : Valider une sélection valide</caption>
     * select.addOption('FR', 'France').setValue('FR');
     * console.log(select.validate().isValid); // true
     *
     * @example <caption>Exemple 2 : Détecter une saisie sans option correspondante</caption>
     * select.setInputValue('Inconnu');
     * console.log(select.validate().code); // 'select'
     */
    validate() {
        const result = super.validate();
        const inputVal = this.getInputValue();
        const currentVal = this.getValue();
        const hasInput = !NStr.isEmpty(NStr.trim(inputVal));
        const hasValue = currentVal !== null && currentVal !== undefined && !NStr.isEmpty(String(currentVal));

        if (result.isValid || (NStr.equals(result.code, 'required') && hasInput)) {
            if (hasInput && !hasValue) {
                return {
                    isValid: false,
                    code: 'select',
                    message: 'Valeur incorrecte. Veuillez sélectionner une valeur'
                };
            }
        }
        return result;
    }

    /**
     * Synchronise la valeur métier si une suggestion retournée par la recherche correspond au texte saisi.
     *
     * @param {Array} items - Résultats de la recherche `NDataList`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Correspondance automatique après recherche</caption>
     * select.onInputAutoSearchResult(items);
     *
     * @example <caption>Exemple 2 : Réinitialisation si aucun résultat</caption>
     * select.onInputAutoSearchResult([]);
     */
    onInputAutoSearchResult(items) {
        super.onInputAutoSearchResult(items);
        const inputVal = this.getInputValue();

        if (items && items.length > 0) {
            if (inputVal) {
                let remaining = items.length;
                const checkNoneMatched = () => {
                    if (remaining === 0) {
                        super.setValue(null);
                    }
                };

                for (const item of items) {
                    const title = typeof item.getItemTitle === 'function' ? item.getItemTitle() : '';
                    if (title) {
                        if (NStr.equals(title, inputVal, { caseInsensitive: true })) {
                            const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                            super.setValue(itemVal);
                            break;
                        }
                        remaining--;
                        checkNoneMatched();
                    } else {
                        const onDisplay = () => {
                            item.off('displaydata', onDisplay);
                            const updatedTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : '';
                            if (NStr.equals(updatedTitle, inputVal, { caseInsensitive: true })) {
                                const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                                super.setValue(itemVal);
                            } else {
                                remaining--;
                                checkNoneMatched();
                            }
                        };
                        item.on('displaydata', onDisplay);
                    }
                }
            }
        } else if (this.getValue()) {
            super.setValue(null);
        }

        return this;
    }

    /**
     * Applique la valeur et le titre de l'option sélectionnée puis émet `itemselect`.
     *
     * @param {NItem} item - Option sélectionnée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter itemselect</caption>
     * select.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Sélectionner par code</caption>
     * select.onItemSelect(select.getInputDataListTag().getItemAt(0));
     */
    onItemSelect(item) {
        if (item) {
            const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
            const itemTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(itemVal ?? '');
            super.setValue(itemVal);
            this.setInputValue(itemTitle);
        }
        return super.onItemSelect(item);
    }

    /**
     * Réinitialise la valeur sélectionnée lors du clic sur le bouton d'effacement.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Effacer la sélection</caption>
     * select.onDeleteButtonClick();
     *
     * @example <caption>Exemple 2 : Vérifier la valeur après effacement</caption>
     * select.onDeleteButtonClick();
     * console.log(select.getValue()); // null
     */
    onDeleteButtonClick(event) {
        super.onDeleteButtonClick(event);
        super.setValue(null);
        return this;
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton flèche.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le sélecteur</caption>
     * select.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le sélecteur</caption>
     * select.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#arrowButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs internes puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le sélecteur</caption>
     * select.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * select.destroy();
     */
    destroy() {
        if (this.#arrowButtonTag && this.#onArrowClickHandler) {
            this.#arrowButtonTag.off('click', this.#onArrowClickHandler);
        }
        const datalist = this.getInputDataListTag();
        if (datalist) {
            if (this.#onPopupShowHandler) {
                datalist.off('popup-show', this.#onPopupShowHandler);
            }
            if (this.#onPopupHideHandler) {
                datalist.off('popup-hide', this.#onPopupHideHandler);
            }
        }
        this.#onArrowClickHandler = null;
        this.#onPopupShowHandler = null;
        this.#onPopupHideHandler = null;
        this.#arrowButtonTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputSelect`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputSelect} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const select = NInputSelect.create({ label: 'Statut' });
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const select = NInputSelect.create({ label: 'Rôle', options: ['Admin', 'User'] });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputSelect;
