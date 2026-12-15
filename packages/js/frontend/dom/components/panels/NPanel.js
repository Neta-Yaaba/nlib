/**
 * @file NPanel.js
 * @module @nlib/js-frontend/dom/components/panels/NPanel
 * @description Panneau de liste paginée de NLib gérant le chargement asynchrone, la recherche et la synchronisation des éléments `NItem`.
 * @see NTag
 * @see NItem
 * @see NWorker
 */

import { NArray, NJson, NNumber, NStr, NWorker } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NItem } from '../items/NItem.js';
import { NFrame } from '../frames/NFrame.js';

/**
 * @class NPanel
 * @extends NTag
 * @classdesc Conteneur de liste dynamique gérant la pagination, la recherche locale ou serveur, le défilement infini et les éléments `NItem`.
 *
 * @see NTag
 * @see NItem
 * @see NWorker
 *
 * @example <caption>Exemple 1 : Charger une liste paginée via NWorker</caption>
 * const panel = NPanel.create({ limit: 10, primaryKey: 'id' });
 * await panel.requestDataList({ Type: 'GET_USERS' });
 *
 * @example <caption>Exemple 2 : Recherche et défilement infini</caption>
 * const panel = NPanel.create({ defaultRequestParams: { Type: 'GET_ITEMS' } });
 * panel.enableScrollMore(panel);
 * await panel.search('alice');
 */
export class NPanel extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Nombre maximal d'éléments chargés par requête.
     * @type {number}
     * @private
     */
    #limit = 10;

    /**
     * Indique si une requête de chargement est en cours.
     * @type {boolean}
     * @private
     */
    #loading = false;

    /**
     * Filtre textuel courant utilisé pour la recherche.
     * @type {string}
     * @private
     */
    #textSearch = '';

    /**
     * Indique si une première mise à jour a déjà été effectuée.
     * @type {boolean}
     * @private
     */
    #firstUpdate = false;

    /**
     * Indique si la totalité des données est considérée comme chargée.
     * @type {boolean}
     * @private
     */
    #updated = false;

    /**
     * Indique si le panneau autorise les mises à jour automatiques.
     * @type {boolean}
     * @private
     */
    #autoUpdate = false;

    /**
     * Nombre total d'éléments disponibles côté source.
     * @type {number}
     * @private
     */
    #countAll = 0;

    /**
     * Nom de la clé primaire utilisée pour identifier les données.
     * @type {string}
     * @private
     */
    #primaryKey = 'id';

    /**
     * Paramètres par défaut fusionnés dans les requêtes.
     * @type {Object|null}
     * @private
     */
    #defaultRequestParams = null;

    /**
     * Classe d'item utilisée par défaut lors de la création d'éléments.
     * @type {typeof NItem}
     * @private
     */
    #defaultItemClass = NItem;

    /**
     * Filtres de journal associés au panneau.
     * @type {Array<{table: string, id?: string|number}>}
     * @private
     */
    #journalFilters = [];

    /**
     * Dernier identifiant de journal traité par le panneau.
     * @type {number|string|null}
     * @private
     */
    #journalId = null;

    /**
     * Liste des identifiants d'items en cours de chargement.
     * @type {Array<string|number>|null}
     * @private
     */
    #idsLoading = null;

    /**
     * Indique si une opération de recherche est en cours.
     * @type {boolean}
     * @private
     */
    #isSearching = false;

    /**
     * Dernière recherche en attente lorsque `search()` est appelée pendant un autre chargement.
     * @type {{ textSearch: string, isLocal: boolean|null, dataKeys: string[]|null, onlineDataKeys: string[]|null, resolve: Function }|null}
     * @private
     */
    #pendingSearch = null;

    /**
     * Verrou d'animation pour le défilement infini.
     * @type {boolean}
     * @private
     */
    #tickScrollMore = false;

    /**
     * Fonction de nettoyage de l'écouteur `scroll` attaché via `enableScrollMore()`.
     * @type {Function|null}
     * @private
     */
    #scrollMoreCleanup = null;

    /**
     * Gestionnaire d'événement `neventchange` sur la fenêtre.
     * @type {Function|null}
     * @private
     */
    /**
     * Écouteur attaché à l'événement `newJournal` de la fenêtre.
     * @type {Function|null}
     * @private
     */
    #journalHandler = null;

    /**
     * Écouteur de visibilité en attente pour les notifications différées.
     * @type {Function|null}
     * @private
     */
    #pendingVisibilityHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NPanel`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création avec options</caption>
     * const panel = NPanel.create({ limit: 20, primaryKey: 'id', defaultRequestParams: { Type: 'GET_POSTS' } });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const list = NPanel.create('ul');
     */
    constructor() {
        super();
    }

    /**
     * Initialise le panneau de liste et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {number} [options.limit=10] - Nombre d'éléments par page.
     * @param {string} [options.primaryKey='id'] - Clé primaire des enregistrements.
     * @param {Object} [options.defaultRequestParams] - Paramètres par défaut des requêtes.
     * @param {typeof NItem} [options.itemClass=NItem] - Classe d'item utilisée pour créer les lignes.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class UsersPanel extends NPanel {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('users-panel');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const panel = NPanel.create({ limit: 20, primaryKey: 'id' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            limit = 10,
            primaryKey = 'id',
            defaultRequestParams = null,
            itemClass = NItem,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-panel');
        this.setLimit(limit);
        this.setPrimaryKey(primaryKey);
        if (defaultRequestParams) {
            this.setDefaultRequestParams(defaultRequestParams);
        }
        if (itemClass) {
            this.setDefaultItemClass(itemClass);
        }
    }

    // =========================================================================
    // Méthodes publiques — Conteneur & Configuration
    // =========================================================================

    /**
     * Retourne le conteneur recevant les éléments `NItem` du panneau.
     *
     * @returns {NTag}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur d'items</caption>
     * const container = panel.getContainerItem();
     *
     * @example <caption>Exemple 2 : Ajouter une classe au conteneur</caption>
     * panel.getContainerItem().addClass('grid');
     */
    getContainerItem() {
        return this;
    }

    /**
     * Retourne le nombre maximal d'éléments chargés par requête.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la limite de pagination</caption>
     * console.log(panel.getLimit()); // 10
     *
     * @example <caption>Exemple 2 : Vérifier après modification</caption>
     * panel.setLimit(25);
     * console.log(panel.getLimit()); // 25
     */
    getLimit() {
        return this.#limit;
    }

    /**
     * Définit le nombre maximal d'éléments chargés par requête.
     *
     * @param {number} limit - Nombre d'éléments par page.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Configurer 20 éléments par page</caption>
     * panel.setLimit(20);
     *
     * @example <caption>Exemple 2 : Désactiver la limite (0)</caption>
     * panel.setLimit(0);
     */
    setLimit(limit) {
        const n = Number(limit);
        this.#limit = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 10;
        return this;
    }

    /**
     * Indique si une requête de chargement est en cours.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier avant un chargement</caption>
     * if (!panel.isLoading()) await panel.requestDataList();
     *
     * @example <caption>Exemple 2 : État initial</caption>
     * console.log(NPanel.create().isLoading()); // false
     */
    isLoading() {
        return this.#loading;
    }

    /**
     * Définit l'état de chargement du panneau (`n-panel--loading`).
     *
     * @param {boolean} [loading=true] - `true` si un chargement est en cours.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'état de chargement</caption>
     * panel.setLoading(true);
     *
     * @example <caption>Exemple 2 : Désactiver l'état de chargement</caption>
     * panel.setLoading(false);
     */
    setLoading(loading = true) {
        this.#loading = Boolean(loading);
        this.toggleClass('n-panel--loading', this.#loading);
        return this;
    }

    /**
     * Retourne le texte de recherche courant.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le filtre courant</caption>
     * console.log(panel.getTextSearch());
     *
     * @example <caption>Exemple 2 : Valeur par défaut</caption>
     * console.log(NPanel.create().getTextSearch()); // ''
     */
    getTextSearch() {
        return this.#textSearch;
    }

    /**
     * Définit le texte de recherche courant.
     *
     * @param {string|null} textSearch - Texte de recherche.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un filtre de recherche</caption>
     * panel.setTextSearch('facture');
     *
     * @example <caption>Exemple 2 : Réinitialiser le filtre</caption>
     * panel.setTextSearch('');
     */
    setTextSearch(textSearch) {
        this.#textSearch = (textSearch === null || textSearch === undefined) ? '' : String(textSearch);
        return this;
    }

    /**
     * Indique si une première mise à jour a déjà été exécutée.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier après chargement</caption>
     * console.log(panel.isFirstUpdate());
     *
     * @example <caption>Exemple 2 : État initial</caption>
     * console.log(NPanel.create().isFirstUpdate()); // false
     */
    isFirstUpdate() {
        return this.#firstUpdate;
    }

    /**
     * Définit l'état de première mise à jour.
     *
     * @param {boolean} firstUpdate - Nouvel état.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Marquer comme initialisé</caption>
     * panel.setFirstUpdate(true);
     *
     * @example <caption>Exemple 2 : Réinitialiser</caption>
     * panel.setFirstUpdate(false);
     */
    setFirstUpdate(firstUpdate) {
        this.#firstUpdate = Boolean(firstUpdate);
        return this;
    }

    /**
     * Indique si les données du panneau sont à jour.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier la synchronisation</caption>
     * if (!panel.isUpdated()) await panel.requestDataList({ action: 'update' });
     *
     * @example <caption>Exemple 2 : État initial</caption>
     * console.log(NPanel.create().isUpdated()); // false
     */
    isUpdated() {
        return this.#updated;
    }

    /**
     * Définit l'état de mise à jour du panneau.
     *
     * @param {boolean} updated - `true` si les données sont à jour.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Marquer comme à jour</caption>
     * panel.setUpdated(true);
     *
     * @example <caption>Exemple 2 : Marquer comme obsolète</caption>
     * panel.setUpdated(false);
     */
    setUpdated(updated) {
        this.#updated = Boolean(updated);
        return this;
    }

    /**
     * Définit si le panneau autorise les mises à jour automatiques.
     *
     * @param {boolean} [autoUpdate=true] - `true` pour autoriser.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer les mises à jour</caption>
     * panel.setAutoUpdate(true);
     *
     * @example <caption>Exemple 2 : Désactiver les mises à jour</caption>
     * panel.setAutoUpdate(false);
     */
    setAutoUpdate(autoUpdate = true) {
        this.#autoUpdate = Boolean(autoUpdate);
        if (this.#autoUpdate) {
            this.#bindJournalListener();
        } else {
            this.#unbindJournalListener();
        }
        return this;
    }

    /**
     * Indique si le panneau autorise les mises à jour automatiques.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'autorisation</caption>
     * if (panel.isAutoUpdate()) await panel.requestDataList();
     *
     * @example <caption>Exemple 2 : État par défaut</caption>
     * console.log(NPanel.create().isAutoUpdate()); // false
     */
    isAutoUpdate() {
        return this.#autoUpdate;
    }

    /**
     * Définit le nombre total d'éléments disponibles côté source.
     *
     * @param {number} countAll - Nombre total d'éléments.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le total</caption>
     * panel.setCountAll(100);
     *
     * @example <caption>Exemple 2 : Réinitialiser le total</caption>
     * panel.setCountAll(0);
     */
    setCountAll(countAll) {
        const n = Number(countAll);
        this.#countAll = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
        return this;
    }

    /**
     * Retourne le nombre total d'éléments disponibles côté source.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire le total</caption>
     * console.log(panel.getCountAll());
     *
     * @example <caption>Exemple 2 : Vérifier s'il reste des pages</caption>
     * const hasMore = panel.getItemCount() < panel.getCountAll();
     */
    getCountAll() {
        return this.#countAll;
    }

    /**
     * Retourne la clé primaire utilisée pour identifier les enregistrements.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la clé primaire</caption>
     * console.log(panel.getPrimaryKey()); // 'id'
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * panel.setPrimaryKey('uuid');
     * console.log(panel.getPrimaryKey()); // 'uuid'
     */
    getPrimaryKey() {
        return this.#primaryKey;
    }

    /**
     * Définit la clé primaire utilisée pour identifier les enregistrements.
     *
     * @param {string} primaryKey - Nom de la propriété clé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir la clé primaire</caption>
     * panel.setPrimaryKey('id');
     *
     * @example <caption>Exemple 2 : Clé personnalisée</caption>
     * panel.setPrimaryKey('user_id');
     */
    setPrimaryKey(primaryKey) {
        if (NStr.isString(primaryKey) && !NStr.isEmpty(NStr.trim(primaryKey))) {
            this.#primaryKey = NStr.trim(primaryKey);
        }
        return this;
    }

    /**
     * Définit les paramètres de requête par défaut.
     *
     * @param {Object|null} params - Paramètres par défaut.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir Type par défaut</caption>
     * panel.setDefaultRequestParams({ Type: 'GET_USERS' });
     *
     * @example <caption>Exemple 2 : Réinitialiser les paramètres</caption>
     * panel.setDefaultRequestParams(null);
     */
    setDefaultRequestParams(params) {
        this.#defaultRequestParams = NJson.isPlainObject(params) ? { ...params } : null;
        return this;
    }

    /**
     * Retourne une copie des paramètres de requête par défaut.
     *
     * @returns {Object}
     *
     * @example <caption>Exemple 1 : Lire les paramètres par défaut</caption>
     * console.log(panel.getDefaultRequestParams());
     *
     * @example <caption>Exemple 2 : Valeur par défaut</caption>
     * console.log(NPanel.create().getDefaultRequestParams()); // { Type: '' }
     */
    getDefaultRequestParams() {
        return this.#defaultRequestParams ? { ...this.#defaultRequestParams } : { Type: '' };
    }

    /**
     * Génère les paramètres complets d'une requête à partir de `params` et des paramètres par défaut.
     *
     * @param {Object|null} [params=null] - Paramètres spécifiques à la requête.
     * @returns {Object}
     *
     * @example <caption>Exemple 1 : Générer des paramètres pour charger plus</caption>
     * const p = panel.generateRequestParams({ action: 'more' });
     *
     * @example <caption>Exemple 2 : Utiliser les paramètres par défaut</caption>
     * const p = panel.generateRequestParams();
     */
    generateRequestParams(params = null) {
        const defaults = this.getDefaultRequestParams();
        if (!NJson.isPlainObject(params)) {
            return defaults;
        }
        const merged = { ...defaults, ...params };
        if (!params.Type && defaults.Type) {
            merged.Type = defaults.Type;
        }
        return merged;
    }

    /**
     * Définit la classe d'item instanciée par défaut dans `createItem()`.
     *
     * @param {typeof NItem} itemClass - Constructeur héritant de `NItem`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Utiliser une sous-classe d'item</caption>
     * panel.setDefaultItemClass(UserItem);
     *
     * @example <caption>Exemple 2 : Revenir à NItem</caption>
     * panel.setDefaultItemClass(NItem);
     */
    setDefaultItemClass(itemClass) {
        if (typeof itemClass === 'function') {
            this.#defaultItemClass = itemClass;
        }
        return this;
    }

    /**
     * Retourne la classe d'item utilisée par défaut dans `createItem()`.
     *
     * @returns {typeof NItem}
     *
     * @example <caption>Exemple 1 : Lire la classe d'item</caption>
     * console.log(panel.getDefaultItemClass());
     *
     * @example <caption>Exemple 2 : Par défaut</caption>
     * console.log(NPanel.create().getDefaultItemClass() === NItem); // true
     */
    getDefaultItemClass() {
        return this.#defaultItemClass;
    }

    // =========================================================================
    // Méthodes publiques — Chargement & Données
    // =========================================================================

    /**
     * Charge les données paginées et filtrées via `NWorker.requestWorker()`.
     *
     * @async
     * @param {Object|null} [params=null] - Paramètres de la requête.
     * @returns {Promise<Object|null>} Réponse du worker ou `null`.
     *
     * @example <caption>Exemple 1 : Charger la première page</caption>
     * const res = await panel.requestDataList({ Type: 'GET_USERS' });
     *
     * @example <caption>Exemple 2 : Charger la page suivante</caption>
     * const more = await panel.requestDataList({ Type: 'GET_USERS', action: 'more' });
     */
    async requestDataList(params = null) {
        if (this.isLoading()) {
            return null;
        }
        this.setFirstUpdate(true);
        const rawParams = params ? NJson.clone(params) : this.generateRequestParams();
        if (!rawParams || !rawParams.Type) {
            this.emit('updatedatalist', { ntag: this, result: null, params: rawParams });
            return null;
        }

        this.setLoading(true);
        const limit = this.getLimit();
        if (limit > 0) {
            rawParams.LIMITCHANGE = this.getItemCount();
            if (NJson.getNumber(rawParams, 'asList', -1) === 0) {
                rawParams.LIMIT = limit;
            } else {
                rawParams.LIMIT = 0;
                if (rawParams.action === 'more') {
                    let nb = rawParams.LIMITCHANGE;
                    if (nb > 0) {
                        nb = NNumber.toInt(nb / limit, 1);
                    }
                    nb += 1;
                    rawParams.LIMITCHANGE = nb * limit;
                }
                if (rawParams.LIMITCHANGE < limit) {
                    rawParams.LIMITCHANGE = limit;
                }
            }
        }
        if (!NJson.has(rawParams, 'ts') && this.getTextSearch()) {
            rawParams.TS = this.getTextSearch();
        }

        const actionName = NStr.isString(rawParams.actionName) && !NStr.isEmpty(rawParams.actionName)
            ? rawParams.actionName
            : String(rawParams.Type);
        const workerRes = await NWorker.requestWorker(actionName, rawParams);
        const response = (workerRes && NJson.isPlainObject(workerRes.result) && (NJson.has(workerRes.result, 'dataList') || NJson.has(workerRes.result, 'UPDATED')))
            ? workerRes.result
            : workerRes;

        if (response && response.UPDATED) {
            this.setUpdated(true);
        }
        if (response && NJson.has(response, 'dataList')) {
            const countAll = NJson.has(response, 'countAll')
                ? NJson.getNumber(response, 'countAll', 0)
                : 0;
            this.setCountAll(countAll);
            this.addDataListRequest(NJson.getArray(response, 'dataList', []));
            if (NJson.has(rawParams, 'requestWorkerCode')) {
                const defaults = this.getDefaultRequestParams();
                delete defaults.requestWorkerCode;
                this.setDefaultRequestParams(defaults);
            }
        } else if (rawParams.action === 'update') {
            this.resetPanel();
        }

        if (NJson.has(rawParams, 'ts') && !NStr.equals(String(rawParams.TS ?? ''), this.getTextSearch())) {
            this.setTextSearch(rawParams.TS);
        }

        this.setLoading(false);
        if (!this.#isSearching) {
            this.verifyPendingSearch();
        }
        this.emit('updatedatalist', { ntag: this, result: response, params: rawParams });
        return response;
    }

    /**
     * Remplace l'ensemble des données du panneau par une nouvelle liste.
     *
     * @param {Array} dataList - Tableau d'éléments ou de chaînes.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remplacer par des objets</caption>
     * panel.setDataList([{ ID: 1, ITEM_TITLE: 'Un' }, { ID: 2, ITEM_TITLE: 'Deux' }]);
     *
     * @example <caption>Exemple 2 : Remplacer par des chaînes</caption>
     * panel.setDataList(['Option A', 'Option B']);
     */
    setDataList(dataList) {
        this.restorePanel();
        if (!Array.isArray(dataList)) {
            return this;
        }
        let index = 1;
        for (const entry of dataList) {
            if (!entry) {
                continue;
            }
            const normalized = NPanel.#normalizeItemData(entry, index, this.#primaryKey);
            this.addItem(normalized);
            index += 1;
        }
        this.setUpdated(false);
        return this;
    }

    /**
     * Ajoute ou met à jour une liste d'éléments tout en conservant les éléments existants.
     *
     * @param {Array} dataList - Tableau de données à ajouter/mettre à jour.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter des éléments</caption>
     * panel.addDataList([{ ID: 3, ITEM_TITLE: 'Trois' }]);
     *
     * @example <caption>Exemple 2 : Mettre à jour un élément existant</caption>
     * panel.addDataList([{ ID: 1, ITEM_TITLE: 'Un (modifié)' }]);
     */
    addDataList(dataList) {
        if (!Array.isArray(dataList)) {
            return this;
        }
        let index = this.getItemCount() + 1;
        for (const entry of dataList) {
            if (!entry) {
                continue;
            }
            const normalized = NPanel.#normalizeItemData(entry, index, this.#primaryKey);
            const existing = this.getItemByData(normalized);
            if (existing) {
                this.updateItem(existing, normalized);
            } else {
                this.addItem(normalized);
            }
            index += 1;
        }
        return this;
    }

    /**
     * Synchronise les items du panneau avec une réponse paginée (ajoute, met à jour et retire les absents).
     *
     * @param {Array} dataList - Données reçues de la requête.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer une réponse paginée</caption>
     * panel.addDataListRequest([{ ID: 1, ITEM_TITLE: 'A' }]);
     *
     * @example <caption>Exemple 2 : Vider via tableau vide</caption>
     * panel.addDataListRequest([]);
     */
    addDataListRequest(dataList) {
        if (!Array.isArray(dataList)) {
            return this;
        }
        const activeIds = [];
        let index = 0;
        if (dataList.length <= this.getLimit()) {
            this.forEachItem((item) => {
                activeIds.push(item.getItemId());
            });
            index = activeIds.length;
        }
        index += 1;

        for (const entry of dataList) {
            if (!entry) {
                continue;
            }
            const normalized = NPanel.#normalizeItemData(entry, index, this.#primaryKey);
            let item = this.getItemByData(normalized);
            if (item) {
                this.updateItem(item, normalized, index);
            } else {
                item = this.addItem(normalized, index);
            }
            activeIds.push(item.getItemId());
            index += 1;
        }

        const toRemove = [];
        this.forEachItem((item) => {
            if (!activeIds.includes(item.getItemId())) {
                toRemove.push(item);
            }
        });
        for (const item of toRemove) {
            this.removeChild(item);
            item.destroy();
        }
        return this;
    }

    /**
     * Retourne les données associées à tous les items du panneau.
     *
     * @returns {Array<Object>}
     *
     * @example <caption>Exemple 1 : Collecter les données</caption>
     * const rows = panel.getDataList();
     *
     * @example <caption>Exemple 2 : Compter les données collectées</caption>
     * console.log(panel.getDataList().length);
     */
    getDataList() {
        const result = [];
        this.forEachItem((item) => {
            result.push(item.getData());
        });
        return result;
    }

    /**
     * Réinitialise complètement le panneau (items, compteurs et drapeaux de mise à jour).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Restaurer l'état initial</caption>
     * panel.restorePanel();
     *
     * @example <caption>Exemple 2 : Chaîner avant un nouveau chargement</caption>
     * await panel.restorePanel().requestDataList();
     */
    restorePanel() {
        this.removeAllItems();
        this.setCountAll(0);
        this.setUpdated(false);
        this.setFirstUpdate(false);
        this.#idsLoading = null;
        return this;
    }

    /**
     * Vide les items et remet le compteur total à zéro.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser la liste</caption>
     * panel.resetPanel();
     *
     * @example <caption>Exemple 2 : Vérifier le compteur</caption>
     * panel.resetPanel();
     * console.log(panel.getItemCount()); // 0
     */
    resetPanel() {
        this.removeAllItems();
        this.setCountAll(0);
        this.#idsLoading = null;
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Recherche
    // =========================================================================

    /**
     * Effectue une recherche locale ou distante sur les éléments du panneau.
     *
     * @async
     * @param {string} [textSearch=''] - Texte à rechercher.
     * @param {boolean|null} [isLocal=null] - `true` pour filtrage local, `false` pour requête worker, `null` pour choix automatique.
     * @param {string[]|null} [dataKeys=null] - Clés inspectées en recherche locale.
     * @param {string[]|null} [onlineDataKeys=null] - Clés transmises en recherche distante.
     * @returns {Promise<NItem[]>}
     *
     * @example <caption>Exemple 1 : Recherche locale</caption>
     * const matches = await panel.search('alice', true);
     *
     * @example <caption>Exemple 2 : Recherche automatique</caption>
     * const matches = await panel.search('facture');
     */
    async search(textSearch = '', isLocal = null, dataKeys = null, onlineDataKeys = null) {
        if (this.#isSearching || this.isLoading()) {
            return new Promise((resolve) => {
                this.#pendingSearch = {
                    textSearch,
                    isLocal,
                    dataKeys,
                    onlineDataKeys,
                    resolve
                };
            });
        }

        this.#isSearching = true;
        const query = (textSearch === null || textSearch === undefined) ? '' : String(textSearch);
        let localMode = isLocal;
        if (localMode === null) {
            if (!this.getTextSearch() && this.isUpdated() && this.getCountAll() > 0 && this.getCountAll() <= this.getItemCount()) {
                localMode = true;
            } else {
                const checkParams = this.generateRequestParams({ TS: query });
                if (!checkParams.Type) {
                    localMode = true;
                }
            }
        }

        let result = [];
        if (localMode) {
            this.setTextSearch(query);
            if (query.length === 0) {
                result = this.showItems();
            } else {
                this.forEachItem((item) => {
                    const data = item.getData();
                    if (!data) {
                        return;
                    }
                    const keys = Array.isArray(dataKeys) ? dataKeys : Object.keys(data);
                    const found = keys.some((key) => {
                        const val = data[key];
                        return val !== null && val !== undefined
                            && NStr.contains(String(val), query, { caseSensitive: false, ignoreAccents: true });
                    });
                    if (found) {
                        item.show();
                        result.push(item);
                    } else {
                        item.hide();
                    }
                });
            }
        } else {
            this.restorePanel();
            const reqParams = this.generateRequestParams({ TS: query });
            await this.requestDataList(reqParams);
            this.forEachItem((item) => {
                if (item.isShow()) {
                    result.push(item);
                }
            });
        }

        this.#isSearching = false;
        await this.verifyPendingSearch();
        this.emit('searchend', { ntag: this, results: result });
        return result;
    }

    /**
     * Exécute la dernière recherche mise en attente si une recherche précédente vient de se terminer.
     *
     * @async
     * @returns {Promise<boolean>}
     *
     * @example <caption>Exemple 1 : Vérifier les recherches en attente</caption>
     * await panel.verifyPendingSearch();
     *
     * @example <caption>Exemple 2 : Aucune recherche en attente</caption>
     * console.log(await NPanel.create().verifyPendingSearch()); // false
     */
    async verifyPendingSearch() {
        if (!this.#pendingSearch) {
            return false;
        }
        const pending = this.#pendingSearch;
        this.#pendingSearch = null;
        const res = await this.search(pending.textSearch, pending.isLocal, pending.dataKeys, pending.onlineDataKeys);
        pending.resolve(res);
        return true;
    }

    // =========================================================================
    // Méthodes publiques — Gestion des items
    // =========================================================================

    /**
     * Affiche tous les éléments `NItem` du panneau.
     *
     * @returns {NItem[]}
     *
     * @example <caption>Exemple 1 : Réafficher tous les items</caption>
     * panel.showItems();
     *
     * @example <caption>Exemple 2 : Récupérer la liste affichée</caption>
     * const visible = panel.showItems();
     */
    showItems() {
        const result = [];
        this.forEachItem((item) => {
            item.show();
            result.push(item);
        });
        return result;
    }

    /**
     * Masque tous les éléments `NItem` du panneau.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer tous les items</caption>
     * panel.hideItems();
     *
     * @example <caption>Exemple 2 : Masquer puis réafficher</caption>
     * panel.hideItems().showItems();
     */
    hideItems() {
        this.forEachItem((item) => {
            item.hide();
        });
        return this;
    }

    /**
     * Crée, ajoute et charge un nouvel élément `NItem` dans le panneau.
     *
     * @param {Object} data - Données de l'élément.
     * @param {number|null} [index=null] - Position d'insertion optionnelle.
     * @returns {NItem}
     *
     * @example <caption>Exemple 1 : Ajouter un item</caption>
     * const item = panel.addItem({ ID: 1, ITEM_TITLE: 'Premier' });
     *
     * @example <caption>Exemple 2 : Insérer un item en première position</caption>
     * const item = panel.addItem({ ID: 2, ITEM_TITLE: 'Haut' }, 0);
     */
    addItem(data, index = null) {
        const item = this.createItem(data);
        item.setPrimaryKey(this.#primaryKey);
        item.addClass('n-panel__item');
        this.getContainerItem().addTag(item, index);
        this.#trackItemLoad(item, data);
        return item;
    }

    /**
     * Met à jour un élément `NItem` existant avec de nouvelles données et ajuste éventuellement sa position.
     *
     * @param {NItem} item - Élément à mettre à jour.
     * @param {Object} data - Nouvelles données.
     * @param {number|null} [index=null] - Nouvel index cible optionnel.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour un item</caption>
     * panel.updateItem(item, { ID: 1, ITEM_TITLE: 'Modifié' });
     *
     * @example <caption>Exemple 2 : Mettre à jour et repositionner</caption>
     * panel.updateItem(item, { ID: 1, ITEM_TITLE: 'Modifié' }, 0);
     */
    updateItem(item, data, index = null) {
        if (!item) {
            return this;
        }
        this.#trackItemLoad(item, data);
        if (typeof index === 'number' && item.parent) {
            const targetIdx = Math.max(0, index - 1);
            if (item.getIndex() !== targetIdx) {
                item.setIndex(targetIdx);
            }
        }
        return this;
    }

    /**
     * Instancie un nouvel élément pour le panneau à partir de `getDefaultItemClass()`.
     *
     * @protected
     * @param {Object} _data - Données associées à l'élément.
     * @returns {NItem}
     *
     * @example <caption>Exemple 1 : Création par défaut</caption>
     * const item = panel.createItem({ ID: 1 });
     *
     * @example <caption>Exemple 2 : Surcharger createItem dans une sous-classe</caption>
     * class CustomPanel extends NPanel {
     *     createItem(data) { return new NItem({ classes: ['custom'], data }); }
     * }
     */
    createItem(_data) {
        const ItemClass = this.getDefaultItemClass();
        return typeof ItemClass.create === 'function'
            ? ItemClass.create({ primaryKey: this.#primaryKey })
            : new ItemClass({ primaryKey: this.#primaryKey });
    }

    /**
     * Retourne l'élément situé à l'index spécifié dans le conteneur, ou `null`.
     *
     * @param {number} index - Index base 0.
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire le premier item</caption>
     * const first = panel.getItemAt(0);
     *
     * @example <caption>Exemple 2 : Index hors bornes</caption>
     * console.log(panel.getItemAt(999)); // null
     */
    getItemAt(index) {
        return this.getContainerItem().getChildAt(index);
    }

    /**
     * Recherche un élément `NItem` par son identifiant (`getItemId()`).
     *
     * @param {string|number} id - Identifiant recherché.
     * @returns {NItem|null}
     *
     * @example <caption>Exemple 1 : Trouver un item par ID</caption>
     * const item = panel.getItemById(1);
     *
     * @example <caption>Exemple 2 : ID inexistant</caption>
     * console.log(panel.getItemById('inconnu')); // null
     */
    getItemById(id) {
        let found = null;
        this.forEachItem((item) => {
            if (item.getItemId() == id) {
                found = item;
                return true;
            }
            return false;
        });
        return found;
    }

    /**
     * Recherche un élément `NItem` correspondant aux données fournies via `matchesData()`.
     *
     * @param {Object} data - Données à comparer.
     * @returns {NItem|null}
     *
     * @example <caption>Exemple 1 : Trouver un item par ses données</caption>
     * const item = panel.getItemByData({ ID: 1 });
     *
     * @example <caption>Exemple 2 : Donnée absente</caption>
     * console.log(panel.getItemByData({ ID: 999 })); // null
     */
    getItemByData(data) {
        let found = null;
        this.forEachItem((item) => {
            if (item.matchesData(data)) {
                found = item;
                return true;
            }
            return false;
        });
        return found;
    }

    /**
     * Parcourt chaque `NItem` enfant du conteneur jusqu'à ce que `fn(item)` retourne `true`.
     *
     * @param {(item: NItem) => (boolean|void)} fn - Fonction appliquée à chaque item.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir tous les items</caption>
     * panel.forEachItem((item) => console.log(item.getItemId()));
     *
     * @example <caption>Exemple 2 : Interrompre la boucle</caption>
     * panel.forEachItem((item) => item.getItemId() === 2);
     */
    forEachItem(fn) {
        if (typeof fn !== 'function') {
            return this;
        }
        const children = this.getContainerItem().children;
        for (const child of children) {
            if (child instanceof NItem) {
                if (fn(child) === true) {
                    break;
                }
            }
        }
        return this;
    }

    /**
     * Retourne l'index de position d'un élément dans le conteneur, ou `-1`.
     *
     * @param {NTag} item - Élément recherché.
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la position d'un item</caption>
     * const idx = panel.getItemIndex(item);
     *
     * @example <caption>Exemple 2 : Item non rattaché</caption>
     * console.log(panel.getItemIndex(new NItem())); // -1
     */
    getItemIndex(item) {
        if (!(item instanceof NTag) || item.parent !== this.getContainerItem()) {
            return -1;
        }
        return item.getIndex();
    }

    /**
     * Retourne le nombre d'éléments enfants du conteneur.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Compter les items</caption>
     * console.log(panel.getItemCount());
     *
     * @example <caption>Exemple 2 : Panneau vide</caption>
     * console.log(NPanel.create().getItemCount()); // 0
     */
    getItemCount() {
        return this.getContainerItem().getChildCount();
    }

    /**
     * Supprime et détruit l'élément situé à l'index donné.
     *
     * @param {number} index - Index base 0.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer le premier item</caption>
     * panel.removeItemAt(0);
     *
     * @example <caption>Exemple 2 : Chaîner les suppressions</caption>
     * panel.removeItemAt(0).removeItemAt(0);
     */
    removeItemAt(index) {
        const child = this.getItemAt(index);
        if (child) {
            this.getContainerItem().removeChild(child);
            child.destroy();
        }
        return this;
    }

    /**
     * Supprime et détruit l'élément correspondant à `id`.
     *
     * @param {string|number} id - Identifiant de l'élément.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Supprimer par ID</caption>
     * panel.removeItemById(1);
     *
     * @example <caption>Exemple 2 : Chaîner</caption>
     * panel.removeItemById(1).removeItemById(2);
     */
    removeItemById(id) {
        const item = this.getItemById(id);
        if (item) {
            this.getContainerItem().removeChild(item);
            item.destroy();
        }
        return this;
    }

    /**
     * Supprime et détruit tous les éléments `NItem` du panneau.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Vider la liste</caption>
     * panel.removeAllItems();
     *
     * @example <caption>Exemple 2 : Vérifier après vidage</caption>
     * panel.removeAllItems();
     * console.log(panel.getItemCount()); // 0
     */
    removeAllItems() {
        const items = [];
        this.forEachItem((item) => {
            items.push(item);
        });
        for (const item of items) {
            this.getContainerItem().removeChild(item);
            item.destroy();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Événements & Défilement infini
    // =========================================================================

    /**
     * Retourne le dernier identifiant de journal traité par le panneau.
     *
     * @returns {number|string|null}
     *
     * @example <caption>Exemple 1 : Lire le dernier ID de journal</caption>
     * console.log(panel.getJournalId());
     *
     * @example <caption>Exemple 2 : Vérifier la valeur initiale</caption>
     * console.log(NPanel.create().getJournalId()); // null
     */
    getJournalId() {
        return this.#journalId;
    }

    /**
     * Retourne les filtres de journal configurés sur le panneau.
     *
     * @returns {Array<{table: string, id?: string|number}>} Liste des filtres de journal.
     *
     * @example <caption>Exemple 1 : Lire les filtres configurés</caption>
     * console.log(panel.getJournalFilters());
     *
     * @example <caption>Exemple 2 : Par défaut</caption>
     * console.log(NPanel.create().getJournalFilters()); // []
     */
    getJournalFilters() {
        return [...this.#journalFilters];
    }

    /**
     * Définit les filtres de journal associés au panneau.
     *
     * @param {Array<{table: string, id?: string|number}>|null} filters - Liste des filtres contenant `table` et optionnellement `id`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Filtrer par table et identifiant</caption>
     * panel.setJournalFilters([{ table: 'users', id: 1 }]);
     *
     * @example <caption>Exemple 2 : Réinitialiser les filtres</caption>
     * panel.setJournalFilters([]);
     */
    setJournalFilters(filters) {
        if (!Array.isArray(filters)) {
            this.#journalFilters = [];
            return this;
        }
        const normalized = [];
        NArray.forEach(filters, (entry) => {
            if (!NJson.isPlainObject(entry)) {
                return;
            }
            const table = NStr.trim(NJson.getString(entry, 'table', ''));
            if (NStr.isEmpty(table)) {
                return;
            }
            const filter = { table };
            if (NJson.has(entry, 'id')) {
                const id = NJson.get(entry, 'id', null);
                if (id !== null && id !== undefined && id !== '') {
                    filter.id = id;
                }
            }
            normalized.push(filter);
        });
        this.#journalFilters = normalized;
        return this;
    }

    /**
     * Traite une notification de journal et rafraîchit le panneau lorsque ses filtres correspondent.
     *
     * @param {Object} data - Charge utile du journal (`{ id, journal }`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Notifier un changement de journal</caption>
     * panel.onNewJournal({ id: 12, journal: [{ table: 'users', recordId: 1 }] });
     *
     * @example <caption>Exemple 2 : Avec filtres configurés</caption>
     * panel.setJournalFilters([{ table: 'users' }]).onNewJournal({ id: 13, journal: [{ table: 'users' }] });
     */
    onNewJournal(data) {
        if (this.isAutoUpdate()) {
            if (this.isVisible() && this.isVisibleInScreen()) {
                this.#journalId = NJson.getInt(data, 'id', this.#journalId);
                const journal = NJson.getArray(data, 'journal', null);
                let isbreak = false;
                NArray.forEach(journal, (j) => {
                    const table = NJson.getString(j, 'table', '');
                    const id = NJson.get(j, 'recordId', '');
                    NArray.forEach(this.getJournalFilters(), (s) => {
                        if (NStr.equals(NJson.getString(s, 'table', null), table)) {
                            if (NJson.has(s, 'id')) {
                                if (NJson.get(s, 'id', null) === id) {
                                    this.requestDataList(this.generateRequestParams({ action: 'update' }));
                                    isbreak = true;
                                    return false;
                                }
                            } else {
                                this.requestDataList(this.generateRequestParams({ action: 'update' }));
                                isbreak = true;
                                return false;
                            }
                        }
                    });
                    if (isbreak) {
                        return false;
                    }
                });
                return this;
            }

            if (this.#journalId !== NJson.getInt(data, 'id', this.#journalId)) {
                this.#clearPendingVisibilityHandler();
                this.#pendingVisibilityHandler = (e) => {
                    if (e?.isVisible && this.isVisible()) {
                        this.#clearPendingVisibilityHandler();
                        this.onNewJournal(data);
                    }
                };
                this.on('visibility', this.#pendingVisibilityHandler);
            }
        }
        return this;
    }

    /**
     * Vérifie si la position de défilement atteint le seuil de chargement de la page suivante.
     *
     * @param {number|null} x - Déclenchement horizontal si non nul.
     * @param {number|null} y - Déclenchement vertical si non nul.
     * @param {NTag} scrollTag - Balise défilante observée.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester le défilement vertical</caption>
     * const more = panel.isScrollMore(null, 1, panel);
     *
     * @example <caption>Exemple 2 : Tester le défilement horizontal</caption>
     * const more = panel.isScrollMore(1, null, panel);
     */
    isScrollMore(x, y, scrollTag) {
        if (!scrollTag || typeof window === 'undefined' || typeof document === 'undefined') {
            return false;
        }
        const win = this.getWindow();
        const isWindowTarget = Boolean(win && (scrollTag === win || scrollTag === win.container));
        let shouldLoad = false;

        if (y) {
            if (isWindowTarget) {
                const offset = window.innerHeight;
                shouldLoad = (window.scrollY + window.innerHeight) >= (document.documentElement.scrollHeight - offset);
            } else if (scrollTag.element) {
                const el = scrollTag.element;
                const offset = el.clientHeight;
                shouldLoad = (el.scrollTop + el.clientHeight) >= (el.scrollHeight - offset);
            }
        }

        if (x && !shouldLoad) {
            if (isWindowTarget) {
                const offset = window.innerWidth;
                shouldLoad = (window.scrollX + window.innerWidth) >= (document.documentElement.scrollWidth - offset);
            } else if (scrollTag.element) {
                const el = scrollTag.element;
                const offset = el.clientWidth;
                shouldLoad = (el.scrollLeft + el.clientWidth) >= (el.scrollWidth - offset);
            }
        }
        return shouldLoad;
    }

    /**
     * Déclenche le chargement de la page suivante si `isScrollMore()` est vrai.
     *
     * @param {number|null} x - Indicateur axe horizontal.
     * @param {number|null} y - Indicateur axe vertical.
     * @param {NTag} scrollTag - Balise défilante.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher la pagination verticale</caption>
     * panel.onScrollMore(null, 1, panel);
     *
     * @example <caption>Exemple 2 : Déclencher la pagination horizontale</caption>
     * panel.onScrollMore(1, null, panel);
     */
    onScrollMore(x, y, scrollTag) {
        if (!this.isScrollMore(x, y, scrollTag)) {
            return this;
        }
        if (!this.isLoading() && this.isAutoUpdate() && this.isFirstUpdate()) {
            const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
            if (!this.isUpdated() && isOnline) {
                this.requestDataList(this.generateRequestParams({ action: 'more' }));
            } else if (this.getItemCount() < this.getCountAll()) {
                this.requestDataList(this.generateRequestParams({ action: 'more' }));
            }
        }
        return this;
    }

    /**
     * Active le défilement infini sur `targetTag` (`0` = horizontal, `1` = vertical, `2` = les deux).
     *
     * @param {NTag|Object} targetTag - Balise ou fenêtre écoutée pour l'événement `'scroll'`.
     * @param {0|1|2} [type=1] - Axe surveillé.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Défilement infini vertical</caption>
     * panel.enableScrollMore(panel, 1);
     *
     * @example <caption>Exemple 2 : Défilement infini sur deux axes</caption>
     * panel.enableScrollMore(panel, 2);
     */
    enableScrollMore(targetTag, type = 1) {
        if (!targetTag || typeof targetTag.on !== 'function' || type < 0 || type > 2) {
            return this;
        }
        if (this.#scrollMoreCleanup) {
            this.#scrollMoreCleanup();
            this.#scrollMoreCleanup = null;
        }

        const handler = (data = {}) => {
            if (this.#tickScrollMore) {
                return;
            }
            const win = this.getWindow();
            let active = true;
            if (win && (targetTag === win || targetTag === win.container)) {
                const currentFrame = win.getCurrentFrame?.();
                active = Boolean(currentFrame && this.element && currentFrame.element?.contains(this.element));
            } else if (targetTag instanceof NFrame) {
                active = win?.getCurrentFrame?.() === targetTag;
            }
            if (!active) {
                return;
            }
            this.#tickScrollMore = true;
            this.requestAnimationFrame(() => {
                const sourceTag = data.target || targetTag;
                if (type === 0) {
                    this.onScrollMore(1, null, sourceTag);
                } else if (type === 1) {
                    this.onScrollMore(null, 1, sourceTag);
                } else {
                    this.onScrollMore(1, 1, sourceTag);
                }
                this.#tickScrollMore = false;
            });
        };

        targetTag.on('scroll', handler);
        this.#scrollMoreCleanup = () => targetTag.off('scroll', handler);
        return this;
    }

    /**
     * Nettoie les écouteurs internes et détruit le panneau ainsi que ses items.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le panneau</caption>
     * panel.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * panel.destroy();
     */
    destroy() {
        if (this.#scrollMoreCleanup) {
            this.#scrollMoreCleanup();
            this.#scrollMoreCleanup = null;
        }
        this.#unbindJournalListener();
        this.#clearPendingVisibilityHandler();
        this.#journalFilters = [];
        this.#journalId = null;
        this.#pendingSearch = null;
        this.#idsLoading = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Suit le chargement asynchrone d'un item et émet `'displaydatalist'` lorsque tous les items ont terminé.
     * @param {NItem} item
     * @param {Object} data
     * @private
     *
     * @example <caption>Exemple 1 : Suivre un item ajouté</caption>
     * this.#trackItemLoad(item, data);
     *
     * @example <caption>Exemple 2 : Suivre un item mis à jour</caption>
     * this.#trackItemLoad(existingItem, newData);
     */
    #trackItemLoad(item, data) {
        if (!this.#idsLoading) {
            this.#idsLoading = [];
        }
        const key = item.id || item.getItemId() || NJson.getString(data, this.#primaryKey, '');
        this.#idsLoading.push(key);
        item.requestData(data).then(() => {
            if (!this.#idsLoading) {
                return;
            }
            const idx = this.#idsLoading.indexOf(key);
            if (idx >= 0) {
                this.#idsLoading.splice(idx, 1);
            }
            if (this.#idsLoading.length === 0) {
                this.emit('displaydatalist', { ntag: this });
            }
        });
    }

    /**
     * Normalise une entrée brute (`string`, identifiant ou objet) en objet structuré pour `NItem`.
     * @param {any} entry
     * @param {number} index
     * @param {string} primaryKey
     * @returns {Object}
     * @private
     *
     * @example <caption>Exemple 1 : Normaliser une chaîne</caption>
     * NPanel.#normalizeItemData('Bonjour', 1, 'id');
     *
     * @example <caption>Exemple 2 : Normaliser un identifiant numérique</caption>
     * NPanel.#normalizeItemData(42, 1, 'id');
     */
    static #normalizeItemData(entry, index, primaryKey) {
        if (NStr.isString(entry)) {
            return {
                [primaryKey]: index,
                ITEM_TITLE: entry,
                ITEM_TS: entry,
                ITEM_VALUE: entry,
                ITEM_TEXT: ''
            };
        }
        if (NJson.isPlainObject(entry)) {
            const item = { ...entry };
            if (item.ITEM_TITLE) {
                if (!item.ITEM_VALUE) {
                    item.ITEM_VALUE = item.ITEM_TITLE;
                    if (!item.ITEM_TS) {
                        item.ITEM_TS = item.ITEM_TEXT
                            ? `${item.ITEM_TITLE} ${item.ITEM_TEXT}`
                            : item.ITEM_TITLE;
                    }
                } else if (!item.ITEM_TS) {
                    item.ITEM_TS = item.ITEM_TEXT
                        ? `${item.ITEM_TITLE} ${item.ITEM_VALUE} ${item.ITEM_TEXT}`
                        : `${item.ITEM_TITLE} ${item.ITEM_VALUE}`;
                }
            }
            return item;
        }
        return { [primaryKey]: entry };
    }

    /**
     * Détache l'écouteur de visibilité différée s'il est actif.
     *
     * @private
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Nettoyage interne</caption>
     * this.#clearPendingVisibilityHandler();
     *
     * @example <caption>Exemple 2 : Avant réattachement</caption>
     * this.#clearPendingVisibilityHandler();
     */
    #clearPendingVisibilityHandler() {
        if (this.#pendingVisibilityHandler) {
            this.off('visibility', this.#pendingVisibilityHandler);
            this.#pendingVisibilityHandler = null;
        }
    }

    /**
     * Attache l'écouteur `newJournal` sur la fenêtre active pour déclencher `onNewJournal()`.
     *
     * @private
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Attacher l'écouteur journal</caption>
     * this.#bindJournalListener();
     *
     * @example <caption>Exemple 2 : Réattacher lors du montage</caption>
     * this.on('mount', () => this.#bindJournalListener());
     */
    #bindJournalListener() {
        const win = this.getWindow();
        if (!win || this.#journalHandler) {
            return;
        }
        this.#journalHandler = (data) => {
            this.onNewJournal(data);
        };
        win.on('newJournal', this.#journalHandler);
    }

    /**
     * Détache l'écouteur `newJournal` de la fenêtre s'il est actif.
     *
     * @private
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détacher lors de la destruction</caption>
     * this.#unbindJournalListener();
     *
     * @example <caption>Exemple 2 : Détacher lors de la désactivation</caption>
     * this.#unbindJournalListener();
     */
    #unbindJournalListener() {
        const win = this.getWindow();
        if (win && this.#journalHandler) {
            win.off('newJournal', this.#journalHandler);
        }
        this.#journalHandler = null;
    }

    /**
     * Crée et initialise une nouvelle instance de `NPanel`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NPanel} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const panel = NPanel.create({ limit: 20, primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const list = NPanel.create('ul');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NPanel;
