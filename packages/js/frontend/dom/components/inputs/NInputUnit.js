/**
 * @file NInputUnit.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputUnit
 * @description Composant de saisie avec sélecteur d'unité de mesure héritant de `NInputText`.
 * @see NInputText
 * @see NDataList
 * @see NButton
 */

import { NStr } from '../../../../backend/index.js';
import { NDataList } from '../panels/NDataList.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputUnit
 * @extends NInputText
 * @classdesc Champ de saisie associant une valeur texte/numérique et un bouton d'unité de mesure connecté à une `NDataList` dédiée.
 *
 * @see NInputText
 * @see NDataList
 *
 * @example <caption>Exemple 1 : Champ longueur avec unités</caption>
 * const lengthInput = NInputUnit.create({
 *     label: 'Longueur',
 *     unit: 'm',
 *     unitDataList: [
 *         { ID: 1, ITEM_TITLE: 'cm', ITEM_VALUE: 'cm' },
 *         { ID: 2, ITEM_TITLE: 'm', ITEM_VALUE: 'm' },
 *         { ID: 3, ITEM_TITLE: 'km', ITEM_VALUE: 'km' }
 *     ]
 * });
 *
 * @example <caption>Exemple 2 : Changement d'unité par code</caption>
 * const weight = NInputUnit.create({ label: 'Poids', value: '75' });
 * weight.setUnit('kg');
 */
export class NInputUnit extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #unit = '';
    #unitButtonTag = null;
    #unitDatalistTag = null;
    #onUnitClickHandler = null;
    #unitDatalistCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputUnit`.
     *
    /**
     * Crée une instance brute de `NInputUnit` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec unité par défaut</caption>
     * const input = NInputUnit.create({ label: 'Surface', unit: 'm²' });
     *
     * @example <caption>Exemple 2 : Instanciation avec liste d'unités</caption>
     * const input = NInputUnit.create({
     *     label: 'Durée',
     *     unit: 'min',
     *     unitDataList: [{ ITEM_TITLE: 'min', ITEM_VALUE: 'min' }, { ITEM_TITLE: 'h', ITEM_VALUE: 'h' }]
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ avec unité et sa liste déroulante éventuelle.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {string} [options.unit=''] - Unité de mesure initiale.
     * @param {NDataList|Array|boolean} [options.unitDataList] - Liste des unités disponibles.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const input = NInputUnit.create({ label: 'Surface', unit: 'm²' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputUnit extends NInputUnit {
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
            unit = '',
            unitDataList,
            ...textOpts
        } = opts;

        super.init(textOpts);

        this.addClass('n-inputunit');

        this.#unitButtonTag = this.addInputButton({
            classes: ['n-inputunit__button'],
            text: NStr.isString(unit) ? unit : String(unit ?? '')
        });

        if (this.isDisabled()) {
            this.#unitButtonTag.setDisabled(true);
        }

        this.#onUnitClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onUnitButtonClick(e);
                this.requestFocus();
            }
        };
        this.#unitButtonTag.on('click', this.#onUnitClickHandler);

        if (NStr.isString(unit) && !NStr.isEmpty(unit)) {
            this.#unit = unit;
        }

        if (unitDataList instanceof NDataList) {
            this.enableUnitDatalist(true, unitDataList);
        } else if (Array.isArray(unitDataList)) {
            this.setUnitDataList(unitDataList);
        } else if (unitDataList === true) {
            this.enableUnitDatalist(true);
        }
    }

    // =========================================================================
    // Méthodes publiques — Unité & Bouton
    // =========================================================================

    /**
     * Retourne le bouton affichant l'unité de mesure (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton d'unité</caption>
     * const btn = inputUnit.getUnitButtonTag();
     *
     * @example <caption>Exemple 2 : Ajouter une classe au bouton</caption>
     * inputUnit.getUnitButtonTag()?.addClass('custom-unit');
     */
    getUnitButtonTag() {
        return this.#unitButtonTag;
    }

    /**
     * Retourne l'unité de mesure courante.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire l'unité</caption>
     * console.log(inputUnit.getUnit());
     *
     * @example <caption>Exemple 2 : Vérifier après setUnit</caption>
     * inputUnit.setUnit('cm');
     * console.log(inputUnit.getUnit()); // 'cm'
     */
    getUnit() {
        return this.#unit;
    }

    /**
     * Définit l'unité de mesure courante, met à jour le bouton et notifie `onValueChange()`.
     *
     * @param {string} [unit=''] - Nouvelle unité.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'unité en mètres</caption>
     * inputUnit.setUnit('m');
     *
     * @example <caption>Exemple 2 : Réinitialiser l'unité</caption>
     * inputUnit.setUnit('');
     */
    setUnit(unit = '') {
        this.#unit = NStr.isString(unit) ? unit : String(unit ?? '');
        this.#unitButtonTag?.setText(this.#unit);
        this.onValueChange(this.getValue());
        return this;
    }

    /**
     * Bascule l'affichage de la liste des unités au clic sur le bouton d'unité.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir/fermer la liste des unités</caption>
     * inputUnit.onUnitButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic</caption>
     * inputUnit.onUnitButtonClick(new MouseEvent('click'));
     */
    onUnitButtonClick(event) {
        if (this.#unitDatalistTag) {
            if (this.#unitDatalistTag.isShow()) {
                this.#unitDatalistTag.hide();
            } else {
                this.#unitDatalistTag.show();
                this.#unitDatalistTag.applyFloatPosition();
            }
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — DataList des unités
    // =========================================================================

    /**
     * Active ou supprime la liste déroulante `NDataList` dédiée aux unités de mesure.
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @param {NDataList|null} [datalist=null] - Instance `NDataList` personnalisée optionnelle.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la liste d'unités</caption>
     * inputUnit.enableUnitDatalist(true);
     *
     * @example <caption>Exemple 2 : Associer une liste personnalisée</caption>
     * inputUnit.enableUnitDatalist(true, customUnitList);
     */
    enableUnitDatalist(enabled = true, datalist = null) {
        if (enabled) {
            if (!this.#unitDatalistTag) {
                const list = datalist instanceof NDataList ? datalist : NDataList.create();
                const onSelect = (ev) => this.onUnitItemSelect(ev?.detail?.item ?? ev?.item);
                list.on('itemselect', onSelect);
                this.#unitDatalistCleanupFns.push(() => list.off('itemselect', onSelect));

                list.addClass('n-inputunit__datalist');
                list.setFloatPosition('center', 'bottomtop');
                list.setFloatSize('adapted', 'resizable');
                list.setFloatMargin(0, 2, 0, 15);
                list.setIndexedTag(this.getStyleContainerTag());
                this.#unitDatalistTag = list;
            }
        } else if (this.#unitDatalistTag) {
            for (const fn of this.#unitDatalistCleanupFns) {
                fn();
            }
            this.#unitDatalistCleanupFns = [];
            this.#unitDatalistTag.destroy();
            this.#unitDatalistTag = null;
        }
        return this;
    }

    /**
     * Retourne la liste `NDataList` dédiée aux unités, ou `null`.
     *
     * @returns {NDataList|null}
     *
     * @example <caption>Exemple 1 : Accéder à la datalist d'unités</caption>
     * const list = inputUnit.getUnitDataListTag();
     *
     * @example <caption>Exemple 2 : Compter les unités</caption>
     * console.log(inputUnit.getUnitDataListTag()?.getItemCount());
     */
    getUnitDataListTag() {
        return this.#unitDatalistTag;
    }

    /**
     * Définit la liste des unités disponibles.
     *
     * @param {Array} datalist - Tableau d'unités.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir des unités</caption>
     * inputUnit.setUnitDataList([{ ITEM_TITLE: 'kg', ITEM_VALUE: 'kg' }]);
     *
     * @example <caption>Exemple 2 : Vider les unités</caption>
     * inputUnit.setUnitDataList([]);
     */
    setUnitDataList(datalist) {
        this.enableUnitDatalist(true);
        this.#unitDatalistTag?.setDataList(datalist);
        return this;
    }

    /**
     * Charge la liste des unités depuis le serveur.
     *
     * @param {Object|null} [params=null] - Paramètres de requête.
     * @returns {Promise<Array>}
     *
     * @example <caption>Exemple 1 : Charger les unités distantes</caption>
     * await inputUnit.requestUnitDataList({ Type: 'GET_UNITS' });
     *
     * @example <caption>Exemple 2 : Charger avec paramètres par défaut</caption>
     * await inputUnit.requestUnitDataList();
     */
    async requestUnitDataList(params = null) {
        this.enableUnitDatalist(true);
        if (!this.#unitDatalistTag) return [];
        return this.#unitDatalistTag.requestDataList(params);
    }

    /**
     * Retourne les données de la liste des unités, ou `null`.
     *
     * @returns {Array|null}
     *
     * @example <caption>Exemple 1 : Lire les unités configurées</caption>
     * console.log(inputUnit.getUnitDataList());
     *
     * @example <caption>Exemple 2 : Absence de liste</caption>
     * console.log(NInputUnit.create().getUnitDataList()); // null
     */
    getUnitDataList() {
        return this.#unitDatalistTag ? this.#unitDatalistTag.getDataList() : null;
    }

    /**
     * Applique l'unité sélectionnée depuis `unitDataList`, émet `unititemselect` et notifie `onValueChange()`.
     *
     * @param {NItem} item - Élément d'unité sélectionné.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter unititemselect</caption>
     * inputUnit.on('unititemselect', (ev) => console.log(ev.detail.unit));
     *
     * @example <caption>Exemple 2 : Sélectionner une unité par code</caption>
     * inputUnit.onUnitItemSelect(unitItem);
     */
    onUnitItemSelect(item) {
        if (item) {
            const unitVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
            const unitTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(unitVal ?? '');
            this.#unit = unitVal ?? '';
            this.#unitButtonTag?.setText(unitTitle);
            this.emit('unititemselect', { input: this, item, unit: this.#unit });
            this.onValueChange(this.getValue());
            this.requestFocus();
        }
        return this;
    }

    /**
     * Applique également l'unité associée si l'élément sélectionné dans `NDataList` expose `getItemUnit()`.
     *
     * @param {NItem} item - Élément sélectionné.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter itemselect</caption>
     * inputUnit.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Sélectionner un élément</caption>
     * inputUnit.onItemSelect(optionItem);
     */
    onItemSelect(item) {
        if (item && typeof item.getItemUnit === 'function') {
            this.#unit = item.getItemUnit();
            const unitTitle = typeof item.getItemUnitTitle === 'function' ? item.getItemUnitTitle() : this.#unit;
            this.#unitButtonTag?.setText(unitTitle);
        }
        return super.onItemSelect(item);
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton d'unité.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * inputUnit.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * inputUnit.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#unitButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs, détruit la datalist d'unités puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * inputUnit.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * inputUnit.destroy();
     */
    destroy() {
        if (this.#unitButtonTag && this.#onUnitClickHandler) {
            this.#unitButtonTag.off('click', this.#onUnitClickHandler);
        }
        this.#onUnitClickHandler = null;

        for (const fn of this.#unitDatalistCleanupFns) {
            fn();
        }
        this.#unitDatalistCleanupFns = [];

        if (this.#unitDatalistTag) {
            this.#unitDatalistTag.destroy();
            this.#unitDatalistTag = null;
        }

        this.#unitButtonTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputUnit`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputUnit} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const input = NInputUnit.create({ label: 'Poids', unit: 'kg' });
     *
     * @example <caption>Exemple 2 : Création avec valeur initiale</caption>
     * const input = NInputUnit.create({ label: 'Longueur', unit: 'm', value: '12' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputUnit;
