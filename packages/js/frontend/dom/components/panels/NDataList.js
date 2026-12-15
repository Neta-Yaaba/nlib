/**
 * @file NDataList.js
 * @module @nlib/js-frontend/dom/components/panels/NDataList
 * @description Panneau flottant de liste de données combinant `NPopup`, `NPanel` et `NOption`.
 * @see NPopup
 * @see NPanel
 * @see NOption
 */

import { NOption } from '../items/NOption.js';
import { NPopup } from './NPopup.js';
import { NPanel } from './NPanel.js';

/**
 * @class NDataList
 * @extends NPopup
 * @classdesc Liste déroulante flottante reposant sur `NPopup` et `NPanel` pour afficher, filtrer et sélectionner des options (`NOption`).
 *
 * @see NPopup
 * @see NPanel
 * @see NOption
 *
 * @example <caption>Exemple 1 : Liste statique attachée à un champ</caption>
 * const list = NDataList.create({
 *     indexedTag: inputTag,
 *     dataList: [
 *         { ID: 1, ITEM_TITLE: 'Alice', ITEM_VALUE: 'alice' },
 *         { ID: 2, ITEM_TITLE: 'Bob', ITEM_VALUE: 'bob' }
 *     ]
 * });
 * list.on('itemselect', (ev) => console.log(ev.detail.item.getItemTitle()));
 * list.show(false);
 *
 * @example <caption>Exemple 2 : Liste alimentée par requête distante</caption>
 * const list = NDataList.create({
 *     defaultRequestParams: { Type: 'GET_USERS' }
 * });
 * await list.requestDataList({ LIMIT: 20 });
 */
export class NDataList extends NPopup {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Panneau de données interne (`NPanel`).
     * @type {NPanel|null}
     * @private
     */
    #panelTag = null;

    /**
     * Gestionnaire de mise à jour de la liste pour recalculer la position flottante.
     * @type {Function|null}
     * @private
     */
    #onUpdateDataListHandler = null;

    /**
     * Gestionnaire de fin de recherche pour recalculer la position flottante.
     * @type {Function|null}
     * @private
     */
    #onSearchEndHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NDataList`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Liste avec classe d'option par défaut</caption>
     * const list = NDataList.create();
     *
     * @example <caption>Exemple 2 : Liste avec données initiales</caption>
     * const list = NDataList.create({
     *     dataList: [{ ITEM_TITLE: 'France', ITEM_VALUE: 'FR' }]
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la liste flottante `NDataList`, son `NPanel` interne et ses écouteurs.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {Function} [options.itemClass=NOption] - Classe d'élément instanciée par `NPanel`.
     * @param {Object|null} [options.defaultRequestParams=null] - Paramètres de requête par défaut.
     * @param {Object|string|null} [options.syncParams=null] - Paramètres de synchronisation temps réel.
     * @param {Array} [options.dataList] - Données initiales à afficher.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CountryDataList extends NDataList {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('country-datalist');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const list = NDataList.create({ autoMount: false });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            itemClass = NOption,
            defaultRequestParams = null,
            syncParams = null,
            dataList,
            ...popupOpts
        } = opts;

        super.init(popupOpts);

        this.addClass('n-datalist');

        const panel = NPanel.create({
            classes: ['n-datalist__panel'],
            itemClass,
            defaultRequestParams,
            syncParams
        });

        const baseAddItem = panel.addItem.bind(panel);
        panel.addItem = (data) => {
            const item = baseAddItem(data);
            if (item) {
                item.on('enter', () => {
                    this.onItemSelect(item);
                });
                item.on('click', () => {
                    this.onItemSelect(item);
                });
            }
            return item;
        };

        this.append(panel);
        panel.enableScrollMore(this);
        this.#panelTag = panel;

        this.#onUpdateDataListHandler = () => {
            this.applyFloatPosition();
        };
        panel.on('updatedatalist', this.#onUpdateDataListHandler);

        this.#onSearchEndHandler = () => {
            this.applyFloatPosition();
        };
        panel.on('searchend', this.#onSearchEndHandler);

        if (Array.isArray(dataList)) {
            this.setDataList(dataList);
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseur & Affichage
    // =========================================================================

    /**
     * Retourne le panneau `NPanel` interne gérant les éléments.
     *
     * @returns {NPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau interne</caption>
     * const panel = list.getPanelTag();
     *
     * @example <caption>Exemple 2 : Configurer la limite de pagination</caption>
     * list.getPanelTag()?.setLimit(25);
     */
    getPanelTag() {
        return this.#panelTag;
    }

    /**
     * Affiche le popup de liste et lance éventuellement une recherche initiale vide.
     *
     * @param {boolean} [withSearch=true] - Si `true`, déclenche `search('')` puis `showItems()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher avec rafraîchissement de recherche</caption>
     * list.show();
     *
     * @example <caption>Exemple 2 : Afficher sans relancer de recherche</caption>
     * list.show(false);
     */
    show(withSearch = true) {
        super.show();
        if (withSearch && this.#panelTag) {
            this.#panelTag.search('');
            this.#panelTag.showItems();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Données & Requêtes
    // =========================================================================

    /**
     * Remplace la liste de données affichée par le panneau interne.
     *
     * @param {Array} dataList - Tableau d'objets ou de valeurs à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une liste statique</caption>
     * list.setDataList([{ ITEM_TITLE: 'Option 1' }, { ITEM_TITLE: 'Option 2' }]);
     *
     * @example <caption>Exemple 2 : Vider les données</caption>
     * list.setDataList([]);
     */
    setDataList(dataList) {
        this.#panelTag?.setDataList(dataList);
        return this;
    }

    /**
     * Retourne la liste de données courante.
     *
     * @returns {Array}
     *
     * @example <caption>Exemple 1 : Lire les données</caption>
     * console.log(list.getDataList());
     *
     * @example <caption>Exemple 2 : Vérifier le nombre d'entrées</caption>
     * console.log(list.getDataList().length);
     */
    getDataList() {
        return this.#panelTag?.getDataList() ?? [];
    }

    /**
     * Définit les paramètres de requête fusionnés par défaut lors des appels distants.
     *
     * @param {Object|null} params - Paramètres par défaut.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer le type de requête</caption>
     * list.setDefaultRequestParams({ Type: 'GET_USERS' });
     *
     * @example <caption>Exemple 2 : Réinitialiser les paramètres</caption>
     * list.setDefaultRequestParams(null);
     */
    setDefaultRequestParams(params) {
        this.#panelTag?.setDefaultRequestParams(params);
        return this;
    }

    /**
     * Retourne les paramètres de requête par défaut.
     *
     * @returns {Object}
     *
     * @example <caption>Exemple 1 : Lire les paramètres par défaut</caption>
     * console.log(list.getDefaultRequestParams());
     *
     * @example <caption>Exemple 2 : Vérifier Type</caption>
     * list.setDefaultRequestParams({ Type: 'GET_CITIES' });
     * console.log(list.getDefaultRequestParams().Type);
     */
    getDefaultRequestParams() {
        return this.#panelTag?.getDefaultRequestParams() ?? {};
    }

    /**
     * Définit la classe d'élément utilisée par défaut pour instancier chaque ligne.
     *
     * @param {Function} itemClass - Constructeur héritant de `NItem`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Utiliser NOption</caption>
     * list.setDefaultItemClass(NOption);
     *
     * @example <caption>Exemple 2 : Utiliser NCheckOption</caption>
     * list.setDefaultItemClass(NCheckOption);
     */
    setDefaultItemClass(itemClass) {
        this.#panelTag?.setDefaultItemClass(itemClass);
        return this;
    }

    /**
     * Retourne la classe d'élément par défaut configurée.
     *
     * @returns {Function|null}
     *
     * @example <caption>Exemple 1 : Lire la classe d'élément</caption>
     * const ItemCls = list.getDefaultItemClass();
     *
     * @example <caption>Exemple 2 : Vérifier la classe par défaut</caption>
     * console.log(list.getDefaultItemClass() === NOption); // true
     */
    getDefaultItemClass() {
        return this.#panelTag?.getDefaultItemClass() ?? null;
    }

    /**
     * Exécute une requête asynchrone de chargement de données sur le panneau interne.
     *
     * @param {Object|null} [params=null] - Paramètres de requête.
     * @returns {Promise<Array>}
     *
     * @example <caption>Exemple 1 : Charger la liste depuis le serveur</caption>
     * const rows = await list.requestDataList({ Type: 'GET_USERS', LIMIT: 10 });
     *
     * @example <caption>Exemple 2 : Charger avec les paramètres par défaut</caption>
     * const rows = await list.requestDataList();
     */
    async requestDataList(params = null) {
        if (!this.#panelTag) return [];
        return this.#panelTag.requestDataList(params);
    }

    /**
     * Filtre localement ou à distance les éléments de la liste.
     *
     * @param {string} [value=''] - Texte recherché.
     * @param {boolean|null} [isLocal=null] - Force une recherche locale ou distante.
     * @param {string[]|null} [dataKeys=null] - Clés inspectées en mode local.
     * @param {string[]|null} [onlineDataKeys=null] - Clés transmises en mode distant.
     * @returns {Promise<Array>}
     *
     * @example <caption>Exemple 1 : Recherche locale</caption>
     * const results = await list.search('alice', true);
     *
     * @example <caption>Exemple 2 : Recherche par défaut</caption>
     * await list.search('paris');
     */
    async search(value = '', isLocal = null, dataKeys = null, onlineDataKeys = null) {
        if (!this.#panelTag) return [];
        return this.#panelTag.search(value, isLocal, dataKeys, onlineDataKeys);
    }

    // =========================================================================
    // Méthodes publiques — Gestion des éléments & Sélection
    // =========================================================================

    /**
     * Ajoute un élément à la liste.
     *
     * @param {Object|NItem} data - Données ou instance d'élément.
     * @returns {NItem|null}
     *
     * @example <caption>Exemple 1 : Ajouter une option</caption>
     * const item = list.addItem({ ITEM_TITLE: 'Paris', ITEM_VALUE: 'PAR' });
     *
     * @example <caption>Exemple 2 : Ajouter plusieurs options</caption>
     * list.addItem({ ITEM_TITLE: 'Lyon' });
     * list.addItem({ ITEM_TITLE: 'Marseille' });
     */
    addItem(data) {
        return this.#panelTag?.addItem(data) ?? null;
    }

    /**
     * Retourne l'élément situé à l'index spécifié.
     *
     * @param {number} index - Position dans la liste.
     * @returns {NItem|null}
     *
     * @example <caption>Exemple 1 : Lire le premier élément</caption>
     * const first = list.getItemAt(0);
     *
     * @example <caption>Exemple 2 : Lire le deuxième élément</caption>
     * const second = list.getItemAt(1);
     */
    getItemAt(index) {
        return this.#panelTag?.getItemAt(index) ?? null;
    }

    /**
     * Retire un élément de la liste.
     *
     * @param {NItem|Object|number|string} item - Élément, données ou identifiant à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer une instance d'élément</caption>
     * list.removeItem(item);
     *
     * @example <caption>Exemple 2 : Supprimer par objet de données</caption>
     * list.removeItem({ id: 1 });
     */
    removeItem(item) {
        this.#panelTag?.removeItem(item);
        return this;
    }

    /**
     * Supprime tous les éléments de la liste.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Vider la liste</caption>
     * list.clearItems();
     *
     * @example <caption>Exemple 2 : Vider puis vérifier le compteur</caption>
     * list.clearItems();
     * console.log(list.getItemCount()); // 0
     */
    clearItems() {
        this.#panelTag?.removeAllItems();
        return this;
    }

    /**
     * Retourne le nombre d'éléments actuellement présents dans la liste.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Compter les éléments</caption>
     * console.log(list.getItemCount());
     *
     * @example <caption>Exemple 2 : Vérifier après ajout</caption>
     * list.addItem({ ITEM_TITLE: 'Test' });
     * console.log(list.getItemCount());
     */
    getItemCount() {
        return this.#panelTag?.getItemCount() ?? 0;
    }

    /**
     * Masque le popup et émet l'événement `itemselect` avec l'élément sélectionné.
     *
     * @param {NItem} item - Élément sélectionné.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter la sélection</caption>
     * list.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Déclencher une sélection programmatique</caption>
     * list.onItemSelect(list.getItemAt(0));
     */
    onItemSelect(item) {
        this.hide();
        this.emit('itemselect', { list: this, item });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Clé primaire & Synchronisation
    // =========================================================================

    /**
     * Définit la clé primaire utilisée pour identifier les enregistrements.
     *
     * @param {string} primaryKey - Nom de la propriété clé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Utiliser ID</caption>
     * list.setPrimaryKey('ID');
     *
     * @example <caption>Exemple 2 : Utiliser uuid</caption>
     * list.setPrimaryKey('uuid');
     */
    setPrimaryKey(primaryKey) {
        this.#panelTag?.setPrimaryKey(primaryKey);
        return this;
    }

    /**
     * Retourne la clé primaire configurée.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la clé primaire</caption>
     * console.log(list.getPrimaryKey());
     *
     * @example <caption>Exemple 2 : Vérifier après setPrimaryKey</caption>
     * list.setPrimaryKey('CODE');
     * console.log(list.getPrimaryKey()); // 'CODE'
     */
    getPrimaryKey() {
        return this.#panelTag?.getPrimaryKey() ?? '';
    }

    /**
     * Définit les paramètres de synchronisation temps réel sur le panneau interne.
     *
     * @param {Object|string|null} params - Critères de synchronisation.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer la synchronisation</caption>
     * list.setSyncParams({ Type: 'GET_USERS' });
     *
     * @example <caption>Exemple 2 : Désactiver la synchronisation</caption>
     * list.setSyncParams(null);
     */
    setSyncParams(params) {
        this.#panelTag?.setSyncParams(params);
        return this;
    }

    /**
     * Retourne les paramètres de synchronisation temps réel configurés.
     *
     * @returns {Object|string|null}
     *
     * @example <caption>Exemple 1 : Lire les paramètres de synchronisation</caption>
     * console.log(list.getSyncParams());
     *
     * @example <caption>Exemple 2 : Vérifier après setSyncParams</caption>
     * list.setSyncParams({ Type: 'GET_USERS' });
     * console.log(list.getSyncParams());
     */
    getSyncParams() {
        return this.#panelTag?.getSyncParams() ?? null;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs et détruit le panneau interne puis le popup.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire la liste</caption>
     * list.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * list.destroy();
     */
    destroy() {
        if (this.#panelTag) {
            if (this.#onUpdateDataListHandler) {
                this.#panelTag.off('updatedatalist', this.#onUpdateDataListHandler);
            }
            if (this.#onSearchEndHandler) {
                this.#panelTag.off('searchend', this.#onSearchEndHandler);
            }
            this.#panelTag.destroy();
            this.#panelTag = null;
        }
        this.#onUpdateDataListHandler = null;
        this.#onSearchEndHandler = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NDataList`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NDataList} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const list = NDataList.create();
     *
     * @example <caption>Exemple 2 : Création avec données</caption>
     * const list = NDataList.create({ dataList: [{ ITEM_TITLE: 'France', ITEM_VALUE: 'FR' }] });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NDataList;
