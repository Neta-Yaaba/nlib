/**
 * @file NInputChecks.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputChecks
 * @description Composant de sélection multiple par cases à cocher héritant de `NInput`, basé sur `NPanel` et `NCheckOption`.
 * @see NInput
 * @see NPanel
 * @see NCheckOption
 * @see NCheckButton
 */

import { NArray, NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NCheckButton } from '../../elements/NCheckButton.js';
import { NCheckOption } from '../items/NCheckOption.js';
import { NPanel } from '../panels/NPanel.js';
import { NInput } from './NInput.js';

/**
 * @class NInputChecks
 * @extends NInput
 * @classdesc Champ de sélection multiple affichant une liste de `NCheckOption` avec bouton « Sélectionner tout », défilement borné et validation du nombre de choix.
 *
 * @see NInput
 * @see NPanel
 * @see NCheckOption
 * @see NCheckButton
 *
 * @example <caption>Exemple 1 : Liste de choix multiples avec Tout sélectionner</caption>
 * const roles = NInputChecks.create({
 *     label: 'Rôles',
 *     checkAll: true,
 *     dataList: [
 *         { ID: 1, ITEM_TITLE: 'Lecteur', ITEM_VALUE: 'reader' },
 *         { ID: 2, ITEM_TITLE: 'Éditeur', ITEM_VALUE: 'editor' }
 *     ]
 * });
 *
 * @example <caption>Exemple 2 : Contrainte sur le nombre de sélections</caption>
 * const tags = NInputChecks.create({ label: 'Tags', minLength: 1, maxLength: 3 });
 */
export class NInputChecks extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #checksContainer = null;
    #checksPanel = null;
    #checkAllButton = null;
    #maxLength = null;
    #minLength = null;

    #onPanelUpdateHandler = null;
    #onCheckAllChangeHandler = null;
    #itemCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputChecks` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec données initiales</caption>
     * const checks = NInputChecks.create({
     *     label: 'Options',
     *     dataList: [{ ITEM_TITLE: 'A', ITEM_VALUE: 'a' }]
     * });
     *
     * @example <caption>Exemple 2 : Instanciation avec hauteur maximale</caption>
     * const checks = NInputChecks.create({ label: 'Catégories', maxHeight: 200, checkAll: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le groupe de cases à cocher, son panneau et ses options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {Array} [options.dataList] - Liste initiale des options cochables.
     * @param {boolean} [options.checkAll=false] - Affiche le bouton « Sélectionner tout ».
     * @param {number|null} [options.maxHeight=null] - Hauteur maximale (en px) avant défilement vertical.
     * @param {number|null} [options.minLength=null] - Nombre minimal d'éléments à cocher.
     * @param {number|null} [options.maxLength=null] - Nombre maximal d'éléments autorisés.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const checks = NInputChecks.create({ label: 'Options' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputChecks extends NInputChecks {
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
            dataList,
            checkAll = false,
            maxHeight = null,
            minLength = null,
            maxLength = null,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: false,
            ...inputOpts
        });

        this.addClass('n-inputchecks');
        this.enableStyleContainer(false);

        this.#checksContainer = NTag.create({
            tagName: 'div',
            classes: ['n-inputchecks__container']
        });

        const containerEl = this.getContainerTag()?.element;
        const styleBoxEl = this.getStyleContainerTag()?.element;
        if (containerEl && styleBoxEl && styleBoxEl.nextSibling) {
            containerEl.insertBefore(this.#checksContainer.element, styleBoxEl.nextSibling);
        } else {
            this.getContainerTag()?.append(this.#checksContainer);
        }

        this.#checksPanel = NPanel.create({
            classes: ['n-inputchecks__panel'],
            limit: -1,
            itemClass: NCheckOption
        });

        const baseAddItem = this.#checksPanel.addItem.bind(this.#checksPanel);
        this.#checksPanel.addItem = (data) => {
            const item = baseAddItem(data);
            if (item) {
                const onDisplay = () => {
                    const curVal = this.getValue();
                    const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                    if (Array.isArray(curVal) && curVal.includes(itemVal) && typeof item.setChecked === 'function') {
                        item.setChecked(true);
                    }
                };
                const onItemCheckEvt = () => {
                    this.onItemCheck(item);
                };
                item.on('displaydata', onDisplay);
                item.on('itemcheck', onItemCheckEvt);
                this.#itemCleanupFns.push(
                    () => item.off('displaydata', onDisplay),
                    () => item.off('itemcheck', onItemCheckEvt)
                );
            }
            return item;
        };

        this.#onPanelUpdateHandler = (_result, params) => {
            if (!NJson.isPlainObject(params) || !NJson.hasKey(params, 'TS')) {
                this.onItemCheck(null);
            }
        };
        this.#checksPanel.on('updatedatalist', this.#onPanelUpdateHandler);

        this.#checksContainer.append(this.#checksPanel);

        if (minLength !== null && minLength !== undefined) {
            this.setMinLength(minLength);
        }
        if (maxLength !== null && maxLength !== undefined) {
            this.setMaxLength(maxLength);
        }
        if (maxHeight !== null && maxHeight !== undefined) {
            this.setScrollContainer(maxHeight);
        }
        if (checkAll) {
            this.enableCheckAllButton(true);
        }
        if (Array.isArray(dataList)) {
            this.setChecksDataList(dataList);
        }
        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Conteneur, Liste & Tout sélectionner
    // =========================================================================

    /**
     * Retourne le conteneur des cases à cocher (`div.n-inputchecks__container`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur</caption>
     * const container = checks.getChecksContainerTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * checks.getChecksContainerTag()?.addClass('custom-checks');
     */
    getChecksContainerTag() {
        return this.#checksContainer;
    }

    /**
     * Configure le défilement vertical du conteneur selon `maxHeight` (en pixels).
     *
     * @param {number|null} [maxHeight=null] - Hauteur maximale en pixels (`null` ou `<= 0` pour illimité).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Limiter la hauteur à 240 px</caption>
     * checks.setScrollContainer(240);
     *
     * @example <caption>Exemple 2 : Supprimer la limite de hauteur</caption>
     * checks.setScrollContainer(null);
     */
    setScrollContainer(maxHeight = null) {
        if (!this.#checksContainer) return this;
        if (maxHeight && Number(maxHeight) > 0) {
            this.#checksContainer.setStyle({
                overflowX: 'hidden',
                overflowY: 'auto',
                maxHeight: `${Number(maxHeight)}px`
            });
        } else {
            this.#checksContainer.setStyle({
                overflow: 'visible',
                maxHeight: 'none'
            });
        }
        return this;
    }

    /**
     * Retourne le panneau `NPanel` gérant les options cochables.
     *
     * @returns {NPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau interne</caption>
     * const panel = checks.getCheckDataListTag();
     *
     * @example <caption>Exemple 2 : Compter les options</caption>
     * console.log(checks.getCheckDataListTag()?.getItemCount());
     */
    getCheckDataListTag() {
        return this.#checksPanel;
    }

    /**
     * Définit la liste des données affichées sous forme de `NCheckOption`.
     *
     * @param {Array} data - Tableau d'options.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger deux options</caption>
     * checks.setChecksDataList([
     *     { ITEM_TITLE: 'Option 1', ITEM_VALUE: '1' },
     *     { ITEM_TITLE: 'Option 2', ITEM_VALUE: '2' }
     * ]);
     *
     * @example <caption>Exemple 2 : Vider les options</caption>
     * checks.setChecksDataList([]);
     */
    setChecksDataList(data) {
        this.#checksPanel?.setDataList(data);
        return this;
    }

    /**
     * Active ou supprime le bouton « Sélectionner tout » (`NCheckButton`).
     *
     * @param {boolean} [enabled=true] - `true` pour afficher le bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer Tout sélectionner</caption>
     * checks.enableCheckAllButton(true);
     *
     * @example <caption>Exemple 2 : Masquer Tout sélectionner</caption>
     * checks.enableCheckAllButton(false);
     */
    enableCheckAllButton(enabled = true) {
        if (enabled) {
            if (!this.#checkAllButton && this.#checksContainer) {
                const button = NCheckButton.create({
                    classes: ['n-inputchecks__check-all'],
                    text: 'Sélectionner tout',
                    checkboxPosition: 'right'
                });
                this.#onCheckAllChangeHandler = () => {
                    this.onCheckAll(button.isChecked());
                };
                button.on('change', this.#onCheckAllChangeHandler);
                this.#checksContainer.prepend(button);
                this.#checkAllButton = button;
            }
        } else if (this.#checkAllButton) {
            if (this.#onCheckAllChangeHandler) {
                this.#checkAllButton.off('change', this.#onCheckAllChangeHandler);
                this.#onCheckAllChangeHandler = null;
            }
            this.#checkAllButton.destroy();
            this.#checkAllButton = null;
        }
        return this;
    }

    /**
     * Retourne le bouton « Sélectionner tout » (`NCheckButton`), ou `null`.
     *
     * @returns {NCheckButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton Tout sélectionner</caption>
     * const btn = checks.getCheckAllButtonTag();
     *
     * @example <caption>Exemple 2 : Modifier son libellé</caption>
     * checks.getCheckAllButtonTag()?.setText('Tout cocher');
     */
    getCheckAllButtonTag() {
        return this.#checkAllButton;
    }

    /**
     * Coche ou décoche toutes les options visibles et met à jour la valeur.
     *
     * @param {boolean} isChecked - `true` pour tout cocher, `false` pour tout décocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Tout cocher</caption>
     * checks.onCheckAll(true);
     *
     * @example <caption>Exemple 2 : Tout décocher</caption>
     * checks.onCheckAll(false);
     */
    onCheckAll(isChecked) {
        const current = Array.isArray(this.getValue()) ? [...this.getValue()] : [];
        this.#checksPanel?.forEachItem((item) => {
            if (item && item.isShow()) {
                const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                if (isChecked) {
                    if (!current.includes(itemVal)) {
                        current.push(itemVal);
                    }
                } else {
                    const idx = current.indexOf(itemVal);
                    if (idx >= 0) {
                        current.splice(idx, 1);
                    }
                }
                if (typeof item.setChecked === 'function') {
                    item.setChecked(Boolean(isChecked));
                }
            }
            return false;
        });

        super.setValue(current.length > 0 ? current : null);
        return this;
    }

    /**
     * Recalcule la valeur globale à partir des options cochées et notifie si elle a changé.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Synchroniser la valeur</caption>
     * checks.updateValue();
     *
     * @example <caption>Exemple 2 : Lire après synchronisation</caption>
     * console.log(checks.updateValue().getValue());
     */
    updateValue() {
        const collected = [];
        this.#checksPanel?.forEachItem((item) => {
            if (item && typeof item.isChecked === 'function' && item.isChecked()) {
                const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                collected.push(itemVal);
            }
            return false;
        });
        const next = collected.length > 0 ? collected : null;
        const prev = this.getValue();
        if (!NArray.equals(next || [], Array.isArray(prev) ? prev : [])) {
            super.setValue(next);
        }
        return this;
    }

    /**
     * Met à jour la valeur sélectionnée et l'état du bouton « Sélectionner tout » lorsqu'une case change.
     *
     * @param {NCheckOption|null} [itemAction=null] - Option modifiée, ou `null` pour recalculer uniquement le bouton global.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Recalculer l'état global</caption>
     * checks.onItemCheck(null);
     *
     * @example <caption>Exemple 2 : Notifier le changement d'une option</caption>
     * checks.onItemCheck(option);
     */
    onItemCheck(itemAction = null) {
        let isAllChecked = null;
        let hasAnyChecked = false;

        this.#checksPanel?.forEachItem((item) => {
            if (item && item.isShow()) {
                if (typeof item.isChecked === 'function' && item.isChecked()) {
                    if (isAllChecked === null) {
                        isAllChecked = true;
                    }
                    hasAnyChecked = true;
                } else {
                    isAllChecked = false;
                }
            }
            return false;
        });

        if (itemAction && itemAction instanceof NCheckOption) {
            const current = Array.isArray(this.getValue()) ? [...this.getValue()] : [];
            const itemVal = itemAction.getItemValue();
            if (itemAction.isChecked()) {
                if (!current.includes(itemVal)) {
                    current.push(itemVal);
                }
            } else {
                const idx = current.indexOf(itemVal);
                if (idx >= 0) {
                    current.splice(idx, 1);
                }
            }
            super.setValue(current.length > 0 ? current : null);
        }

        if (this.#checkAllButton) {
            this.#checkAllButton.setIndeterminate(false);
            this.#checkAllButton.setChecked(Boolean(isAllChecked));
            if (!isAllChecked) {
                const hasHiddenSelected = !hasAnyChecked && Array.isArray(this.getValue()) && this.getValue().length > 0;
                this.#checkAllButton.setIndeterminate(hasAnyChecked || hasHiddenSelected);
            }
        }
        return this;
    }

    /**
     * Coche les options correspondant à une chaîne séparée par virgules ou à un tableau de valeurs.
     *
     * @param {string|Array|null} data - Valeurs à cocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Cocher depuis un tableau</caption>
     * checks.toCheckWithData(['1', '2']);
     *
     * @example <caption>Exemple 2 : Cocher depuis une chaîne CSV</caption>
     * checks.toCheckWithData('1,2');
     */
    toCheckWithData(data) {
        let list = null;
        if (NStr.isString(data) && !NStr.isEmpty(NStr.trim(data))) {
            list = NStr.split(data, ',');
        } else if (Array.isArray(data)) {
            list = data;
        }

        this.#checksPanel?.forEachItem((item) => {
            if (item && typeof item.setChecked === 'function') {
                const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                item.setChecked(Boolean(list && list.includes(itemVal)));
            }
            return false;
        });
        return this;
    }

    /**
     * Définit les valeurs sélectionnées (`Array`, chaîne séparée par virgules, objet d'items ou `null`).
     *
     * @param {Array|string|Object|null} value - Valeurs cibles.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner plusieurs valeurs</caption>
     * checks.setValue(['reader', 'editor']);
     *
     * @example <caption>Exemple 2 : Tout désélectionner</caption>
     * checks.setValue(null);
     */
    setValue(value) {
        if (!value || (Array.isArray(value) && value.length === 0)) {
            this.toCheckWithData(null);
            super.setValue(null);
            this.onItemCheck(null);
            return this;
        }

        if (this.#checksPanel?.isLoading()) {
            const deferred = value;
            const onLoaded = () => {
                this.#checksPanel?.off('updatedatalist', onLoaded);
                this.setValue(deferred);
            };
            this.#checksPanel.on('updatedatalist', onLoaded);
        }

        if (NJson.isPlainObject(value)) {
            const entries = Object.values(value);
            const ItemCls = this.#checksPanel?.getDefaultItemClass();
            if (ItemCls && entries.length > 0) {
                Promise.all(entries.map(async (entry) => {
                    const tmp = new ItemCls();
                    await tmp.requestData(entry);
                    const val = typeof tmp.getItemValue === 'function' ? tmp.getItemValue() : tmp.getItemId?.();
                    tmp.destroy();
                    return val;
                })).then((resolvedValues) => {
                    const filtered = resolvedValues.filter((v) => v !== null && v !== undefined && v !== '');
                    const finalVal = filtered.length > 0 ? filtered : null;
                    this.toCheckWithData(finalVal);
                    super.setValue(finalVal);
                    this.onItemCheck(null);
                });
                return this;
            }
        }

        let targetList = value;
        if (NStr.isString(targetList)) {
            targetList = NStr.split(targetList, ',');
        }

        if (Array.isArray(targetList)) {
            const matched = [];
            this.#checksPanel?.forEachItem((item) => {
                if (item && typeof item.setChecked === 'function') {
                    const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                    const isMatch = targetList.includes(itemVal);
                    item.setChecked(isMatch);
                    if (isMatch) {
                        matched.push(itemVal);
                    }
                }
                return false;
            });
            super.setValue(matched.length > 0 ? matched : null);
            this.onItemCheck(null);
            return this;
        }

        this.toCheckWithData(null);
        super.setValue(null);
        this.onItemCheck(null);
        return this;
    }

    /**
     * Filtre les options cochables lors d'une saisie dans le champ de recherche éventuel.
     *
     * @param {string} value - Texte recherché.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Filtrer les cases</caption>
     * checks.onInputValueChange('admin');
     *
     * @example <caption>Exemple 2 : Réinitialiser le filtre</caption>
     * checks.onInputValueChange('');
     */
    onInputValueChange(value) {
        super.onInputValueChange(value);
        this.#checksPanel?.search(value).then(() => {
            this.onItemCheck(null);
        });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Bornes & Validation
    // =========================================================================

    /**
     * Définit le nombre maximal d'éléments pouvant être cochés.
     *
     * @param {number|null} max - Maximum autorisé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Limiter à 3 choix</caption>
     * checks.setMaxLength(3);
     *
     * @example <caption>Exemple 2 : Supprimer la limite</caption>
     * checks.setMaxLength(null);
     */
    setMaxLength(max) {
        const numeric = max === null || max === undefined ? null : Number(max);
        this.#maxLength = Number.isFinite(numeric) ? numeric : null;
        return this;
    }

    /**
     * Retourne le nombre maximal d'éléments autorisés, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire maxLength</caption>
     * console.log(checks.getMaxLength());
     *
     * @example <caption>Exemple 2 : Vérifier après setMaxLength</caption>
     * checks.setMaxLength(2);
     * console.log(checks.getMaxLength()); // 2
     */
    getMaxLength() {
        return this.#maxLength;
    }

    /**
     * Définit le nombre minimal d'éléments devant être cochés.
     *
     * @param {number|null} min - Minimum requis.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Exiger au moins 2 choix</caption>
     * checks.setMinLength(2);
     *
     * @example <caption>Exemple 2 : Supprimer le minimum</caption>
     * checks.setMinLength(null);
     */
    setMinLength(min) {
        const numeric = min === null || min === undefined ? null : Number(min);
        this.#minLength = Number.isFinite(numeric) ? numeric : null;
        return this;
    }

    /**
     * Retourne le nombre minimal d'éléments requis, ou `null`.
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire minLength</caption>
     * console.log(checks.getMinLength());
     *
     * @example <caption>Exemple 2 : Vérifier après setMinLength</caption>
     * checks.setMinLength(1);
     * console.log(checks.getMinLength()); // 1
     */
    getMinLength() {
        return this.#minLength;
    }

    /**
     * Valide la sélection selon `required`, `minLength` et `maxLength`.
     *
     * @returns {{ isValid: boolean, code: string, message: string }}
     *
     * @example <caption>Exemple 1 : Valider un champ obligatoire</caption>
     * checks.enableRequired(true);
     * console.log(checks.validate().code); // 'required'
     *
     * @example <caption>Exemple 2 : Valider le dépassement de maxLength</caption>
     * checks.setMaxLength(1).setValue(['a', 'b']);
     * console.log(checks.validate().code); // 'maxlength'
     */
    validate() {
        const val = this.getValue();
        const count = Array.isArray(val) ? val.length : 0;

        if (this.isRequired() && count === 0) {
            return {
                isValid: false,
                code: 'required',
                message: 'Ce champ est obligatoire'
            };
        }

        if (count > 0) {
            if (this.#maxLength !== null && this.#maxLength > 0 && count > this.#maxLength) {
                return {
                    isValid: false,
                    code: 'maxlength',
                    message: `Vous ne pouvez pas sélectionner plus de ${this.#maxLength} éléments`
                };
            }
            if (this.#minLength !== null && this.#minLength > 0 && count < this.#minLength) {
                return {
                    isValid: false,
                    code: 'minlength',
                    message: `Veuillez sélectionner au moins ${this.#minLength} éléments`
                };
            }
        }

        return { isValid: true, code: '', message: '' };
    }

    /**
     * Nettoie les écouteurs internes, détruit le panneau d'options puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * checks.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * checks.destroy();
     */
    destroy() {
        for (const fn of this.#itemCleanupFns) {
            fn();
        }
        this.#itemCleanupFns = [];

        if (this.#checksPanel && this.#onPanelUpdateHandler) {
            this.#checksPanel.off('updatedatalist', this.#onPanelUpdateHandler);
        }
        if (this.#checkAllButton && this.#onCheckAllChangeHandler) {
            this.#checkAllButton.off('change', this.#onCheckAllChangeHandler);
        }
        this.#onPanelUpdateHandler = null;
        this.#onCheckAllChangeHandler = null;

        if (this.#checksPanel) {
            this.#checksPanel.destroy();
            this.#checksPanel = null;
        }
        this.#checkAllButton = null;
        this.#checksContainer = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputChecks`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputChecks} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const checks = NInputChecks.create({ label: 'Options' });
     *
     * @example <caption>Exemple 2 : Création avec sélection tout</caption>
     * const checks = NInputChecks.create({ label: 'Catégories', checkAll: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputChecks;
