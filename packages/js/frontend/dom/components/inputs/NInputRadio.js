/**
 * @file NInputRadio.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputRadio
 * @description Composant de sélection unique par boutons radio héritant de `NInput`, basé sur `NPanel` et `NRadioOption`.
 * @see NInput
 * @see NPanel
 * @see NRadioOption
 */

import { NJson } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NRadioOption } from '../items/NRadioOption.js';
import { NPanel } from '../panels/NPanel.js';
import { NInput } from './NInput.js';

/**
 * @class NInputRadio
 * @extends NInput
 * @classdesc Champ de sélection unique affichant une liste de `NRadioOption` regroupés sous un même nom de groupe radio avec défilement borné.
 *
 * @see NInput
 * @see NPanel
 * @see NRadioOption
 *
 * @example <caption>Exemple 1 : Groupe de choix radio</caption>
 * const shipping = NInputRadio.create({
 *     label: 'Mode de livraison',
 *     dataList: [
 *         { ID: 1, ITEM_TITLE: 'Standard', ITEM_VALUE: 'standard' },
 *         { ID: 2, ITEM_TITLE: 'Express', ITEM_VALUE: 'express' }
 *     ],
 *     value: 'standard'
 * });
 *
 * @example <caption>Exemple 2 : Groupe avec hauteur maximale défilante</caption>
 * const choices = NInputRadio.create({ label: 'Option', maxHeight: 180 });
 */
export class NInputRadio extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #radiosContainer = null;
    #radiosPanel = null;
    #onPanelUpdateHandler = null;
    #itemCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputRadio`.
     *
    /**
     * Crée une instance brute de `NInputRadio` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec données</caption>
     * const radioGroup = NInputRadio.create({
     *     label: 'Civilité',
     *     dataList: [{ ITEM_TITLE: 'Mme', ITEM_VALUE: 'F' }, { ITEM_TITLE: 'M.', ITEM_VALUE: 'M' }]
     * });
     *
     * @example <caption>Exemple 2 : Instanciation vide</caption>
     * const radioGroup = NInputRadio.create({ label: 'Choix' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le groupe de boutons radio, son panneau et ses options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {Array} [options.dataList] - Liste initiale des options radio.
     * @param {number|null} [options.maxHeight=null] - Hauteur maximale (en px) avant défilement vertical.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const radioGroup = NInputRadio.create({ label: 'Choix' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputRadio extends NInputRadio {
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
            maxHeight = null,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: false,
            ...inputOpts
        });

        this.addClass('n-inputradio');
        this.enableStyleContainer(false);

        this.#radiosContainer = NTag.create({
            tagName: 'div',
            classes: ['n-inputradio__container']
        });

        const containerEl = this.getContainerTag()?.element;
        const styleBoxEl = this.getStyleContainerTag()?.element;
        if (containerEl && styleBoxEl && styleBoxEl.nextSibling) {
            containerEl.insertBefore(this.#radiosContainer.element, styleBoxEl.nextSibling);
        } else {
            this.getContainerTag()?.append(this.#radiosContainer);
        }

        this.#radiosPanel = NPanel.create({
            classes: ['n-inputradio__panel'],
            limit: -1,
            itemClass: NRadioOption
        });

        const groupName = `${this.#radiosPanel.id || 'n-inputradio'}-radio`;
        const baseAddItem = this.#radiosPanel.addItem.bind(this.#radiosPanel);
        this.#radiosPanel.addItem = (data) => {
            const item = baseAddItem(data);
            if (item) {
                item.getRadioTag()?.setName(groupName);
                const onDisplay = () => {
                    const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                    if (this.getValue() === itemVal && typeof item.setChecked === 'function') {
                        item.setChecked(true);
                    }
                };
                const onItemRadioEvt = () => {
                    this.onItemRadio(item);
                };
                item.on('displaydata', onDisplay);
                item.on('itemradio', onItemRadioEvt);
                this.#itemCleanupFns.push(
                    () => item.off('displaydata', onDisplay),
                    () => item.off('itemradio', onItemRadioEvt)
                );
            }
            return item;
        };

        this.#onPanelUpdateHandler = () => {
            const currentVal = this.getValue();
            if (currentVal === null || currentVal === undefined) return;
            this.#radiosPanel?.forEachItem((item) => {
                if (item && typeof item.setChecked === 'function') {
                    const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                    if (itemVal === currentVal) {
                        item.setChecked(true);
                        return true;
                    }
                }
                return false;
            });
        };
        this.#radiosPanel.on('updatedatalist', this.#onPanelUpdateHandler);

        this.#radiosContainer.append(this.#radiosPanel);

        if (maxHeight !== null && maxHeight !== undefined) {
            this.setScrollContainer(maxHeight);
        }
        if (Array.isArray(dataList)) {
            this.setRadiosDataList(dataList);
        }
        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Configure le défilement vertical du conteneur selon `maxHeight` (en pixels).
     *
     * @param {number|null} [maxHeight=null] - Hauteur maximale en pixels (`null` ou `<= 0` pour illimité).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Limiter la hauteur à 200 px</caption>
     * radioGroup.setScrollContainer(200);
     *
     * @example <caption>Exemple 2 : Supprimer la limite</caption>
     * radioGroup.setScrollContainer(null);
     */
    setScrollContainer(maxHeight = null) {
        if (!this.#radiosContainer) return this;
        if (maxHeight && Number(maxHeight) > 0) {
            this.#radiosContainer.setStyle({
                overflowX: 'hidden',
                overflowY: 'auto',
                maxHeight: `${Number(maxHeight)}px`
            });
        } else {
            this.#radiosContainer.setStyle({
                overflow: 'visible',
                maxHeight: 'none'
            });
        }
        return this;
    }

    /**
     * Retourne le conteneur des boutons radio (`div.n-inputradio__container`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur</caption>
     * const container = radioGroup.getRadiosContainerTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe personnalisée</caption>
     * radioGroup.getRadiosContainerTag()?.addClass('custom-radios');
     */
    getRadiosContainerTag() {
        return this.#radiosContainer;
    }

    /**
     * Retourne le panneau `NPanel` gérant les options radio.
     *
     * @returns {NPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau interne</caption>
     * const panel = radioGroup.getRadioDataListTag();
     *
     * @example <caption>Exemple 2 : Compter les options</caption>
     * console.log(radioGroup.getRadioDataListTag()?.getItemCount());
     */
    getRadioDataListTag() {
        return this.#radiosPanel;
    }

    /**
     * Définit la liste des données affichées sous forme de `NRadioOption`.
     *
     * @param {Array} data - Tableau d'options.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger des options</caption>
     * radioGroup.setRadiosDataList([
     *     { ITEM_TITLE: 'Oui', ITEM_VALUE: 'yes' },
     *     { ITEM_TITLE: 'Non', ITEM_VALUE: 'no' }
     * ]);
     *
     * @example <caption>Exemple 2 : Vider la liste</caption>
     * radioGroup.setRadiosDataList([]);
     */
    setRadiosDataList(data) {
        this.#radiosPanel?.setDataList(data);
        return this;
    }

    /**
     * Met à jour la valeur sélectionnée lorsqu'une option radio est cochée et désélectionne les autres.
     *
     * @param {NRadioOption} itemAction - Option radio sélectionnée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner une option par code</caption>
     * radioGroup.onItemRadio(radioGroup.getRadioDataListTag().getItemAt(0));
     *
     * @example <caption>Exemple 2 : Lire la valeur après sélection</caption>
     * console.log(radioGroup.getValue());
     */
    onItemRadio(itemAction) {
        if (!itemAction) return this;
        this.#radiosPanel?.forEachItem((item) => {
            if (item && item !== itemAction && typeof item.setChecked === 'function' && item.isChecked?.()) {
                item.setChecked(false);
            }
            return false;
        });
        const val = typeof itemAction.getItemValue === 'function' ? itemAction.getItemValue() : itemAction.getItemId?.();
        super.setValue(val ?? null);
        return this;
    }

    /**
     * Définit la valeur sélectionnée (valeur primitive ou objet de données) et coche l'option correspondante.
     *
     * @param {*} value - Valeur cible ou `null` pour désélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner une option</caption>
     * radioGroup.setValue('express');
     *
     * @example <caption>Exemple 2 : Désélectionner</caption>
     * radioGroup.setValue(null);
     */
    setValue(value) {
        if (value === null || value === undefined || value === '') {
            this.#radiosPanel?.forEachItem((item) => {
                if (item && typeof item.setChecked === 'function' && item.isChecked?.()) {
                    item.setChecked(false);
                }
                return false;
            });
            super.setValue(null);
            return this;
        }

        if (NJson.isPlainObject(value)) {
            const ItemCls = this.#radiosPanel?.getDefaultItemClass();
            if (ItemCls) {
                const tmp = new ItemCls();
                tmp.requestData(value).then(() => {
                    const itemVal = typeof tmp.getItemValue === 'function' ? tmp.getItemValue() : tmp.getItemId?.();
                    tmp.destroy();
                    this.setValue(itemVal || null);
                });
                return this;
            }
        }

        let matchedValue = null;
        this.#radiosPanel?.forEachItem((item) => {
            if (item && typeof item.setChecked === 'function') {
                const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
                const isMatch = itemVal === value;
                item.setChecked(isMatch);
                if (isMatch) {
                    matchedValue = itemVal;
                }
            }
            return false;
        });

        super.setValue(matchedValue);
        return this;
    }

    /**
     * Nettoie les écouteurs internes, détruit le panneau d'options puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ radio</caption>
     * radioGroup.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * radioGroup.destroy();
     */
    destroy() {
        for (const fn of this.#itemCleanupFns) {
            fn();
        }
        this.#itemCleanupFns = [];

        if (this.#radiosPanel && this.#onPanelUpdateHandler) {
            this.#radiosPanel.off('updatedatalist', this.#onPanelUpdateHandler);
        }
        this.#onPanelUpdateHandler = null;

        if (this.#radiosPanel) {
            this.#radiosPanel.destroy();
            this.#radiosPanel = null;
        }
        this.#radiosContainer = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputRadio`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputRadio} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const radioGroup = NInputRadio.create({ label: 'Civilité' });
     *
     * @example <caption>Exemple 2 : Création avec hauteur maximale</caption>
     * const radioGroup = NInputRadio.create({ label: 'Option', maxHeight: 180 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputRadio;
