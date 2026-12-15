/**
 * @file NItem.js
 * @module @nlib/js-frontend/dom/components/items/NItem
 * @description Composant de base des éléments de liste de NLib gérant identifiant métier, données, états visuels et synchronisation.
 * @see NTag
 */

import { NJson, NStr } from '../../../../backend/index.js';
import NArray from '../../../../backend/utils/NArray.js';
import { NTag } from '../../elements/NTag.js';

/**
 * @class NItem
 * @extends NTag
 * @classdesc Composant d'élément de liste (`.n-item`) gérant l'identifiant métier, les données, les états visuels et la synchronisation de visibilité.
 *
 * @see NTag
 * @fires NItem#displaydata
 * @fires NItem#change
 *
 * @example <caption>Exemple 1 : Créer un élément de liste avec données</caption>
 * const item = NItem.create({ primaryKey: 'id' }).setData({ id: 129, name: 'Produit A' });
 *
 * @example <caption>Exemple 2 : Mettre à jour partiellement les données</caption>
 * const item = NItem.create().setData({ id: 1, title: 'Initial' });
 * item.updateData({ title: 'Modifié' });
 */
export class NItem extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Identifiant métier de l'élément.
     * @type {string|number|null}
     * @private
     */
    #itemId = null;

    /**
     * Clé primaire utilisée pour extraire l'identifiant depuis les données.
     * @type {string}
     * @private
     */
    #primaryKey = 'id';

    /**
     * Données métier associées à l'élément.
     * @type {Object|null}
     * @private
     */
    #itemData = null;

    /**
     * Indique si l'élément participe aux mises à jour automatiques.
     * @type {boolean}
     * @private
     */
    #autoUpdate = false;

    /**
     * Dernier identifiant d'événement traité par l'élément.
     * @type {string|number|null}
     * @private
     */
    #journalId = null;

    /**
     * Filtres de journal associés à l'élément.
     * @type {Array<{table: string, id?: string|number}>}
     * @private
     */
    #journalFilters = [];

    /**
     * Écouteur de visibilité en attente pour les notifications différées.
     * @type {Function|null}
     * @private
     */
    #pendingVisibilityHandler = null;

    /**
     * Écouteur attaché à l'événement `newJournal` de la fenêtre.
     * @type {Function|null}
     * @private
     */
    #journalHandler = null;

    /**
     * Indique si l'application initiale de langue a déjà eu lieu.
     * @type {boolean}
     * @private
     */
    #hasInitializedLanguage = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NItem`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Élément de liste HTML `li`</caption>
     * const li = NItem.create({ tagName: 'li' }).setData({ id: 10, label: 'Accueil' });
     *
     * @example <caption>Exemple 2 : Élément sélectionnable</caption>
     * const card = NItem.create({ selected: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la balise racine de l'élément, ses classes et ses options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML (`'div'`, `'li'`, `'tr'`, etc.).
     * @param {string} [options.tagName='div'] - Balise HTML racine.
     * @param {string|number|null} [options.itemId] - Identifiant métier initial.
     * @param {string} [options.primaryKey='id'] - Nom de la clé primaire dans les données.
     * @param {boolean} [options.loading=false] - Active l'état de chargement initial.
     * @param {boolean} [options.selected=false] - Marque l'élément comme sélectionné.
     * @param {boolean} [options.disabled=false] - Désactive l'élément.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Construire la structure interne d'un item</caption>
     * class ProductItem extends NItem {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('product-item');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Appeler super.init() dans une sous-classe</caption>
     * class FeaturedProductItem extends ProductItem {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('featured');
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            tagName = 'div',
            itemId,
            primaryKey = 'id',
            loading = false,
            selected = false,
            disabled = false,
            ...tagOpts
        } = opts;

        super.init({ ...tagOpts, tagName });

        this.addClass('n-item');
        this.setPrimaryKey(primaryKey);

        if (itemId !== undefined && itemId !== null) {
            this.setItemId(itemId);
        }
        if (loading) {
            this.setLoading(true);
        }
        if (selected) {
            this.setSelected(true);
        }
        if (disabled) {
            this.setDisabled(true);
        }
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Identifiant métier de l'élément.
     * @readonly
     * @type {string|number|null}
     *
     * @example <caption>Exemple 1 : Lire l'identifiant métier</caption>
     * console.log(item.itemId);
     *
     * @example <caption>Exemple 2 : Modifier l'identifiant métier</caption>
     * item.itemId = 42;
     */
    get itemId() {
        return this.getItemId();
    }

    /**
     * Définit l'identifiant métier de l'élément via `setItemId()`.
     *
     * @param {string|number|null} value - Nouvel identifiant métier.
     *
     * @example <caption>Exemple 1 : Assigner un identifiant numérique</caption>
     * item.itemId = 42;
     *
     * @example <caption>Exemple 2 : Réinitialiser l'identifiant</caption>
     * item.itemId = null;
     */
    set itemId(value) {
        this.setItemId(value);
    }

    /**
     * Clé primaire utilisée pour identifier les données.
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire la clé primaire</caption>
     * console.log(item.primaryKey);
     *
     * @example <caption>Exemple 2 : Définir la clé primaire</caption>
     * item.primaryKey = 'ID';
     */
    get primaryKey() {
        return this.getPrimaryKey();
    }

    /**
     * Définit le nom de la clé primaire via `setPrimaryKey()`.
     *
     * @param {string} key - Nom de la clé primaire.
     *
     * @example <caption>Exemple 1 : Configurer la clé primaire</caption>
     * item.primaryKey = 'ID';
     *
     * @example <caption>Exemple 2 : Utiliser une clé UUID</caption>
     * item.primaryKey = 'uuid';
     */
    set primaryKey(key) {
        this.setPrimaryKey(key);
    }

    // =========================================================================
    // Méthodes publiques — Identité & Données
    // =========================================================================

    /**
     * Définit l'identifiant métier de l'élément.
     *
     * @param {string|number|null} id - Nouvel identifiant.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir un identifiant numérique</caption>
     * item.setItemId(129);
     *
     * @example <caption>Exemple 2 : Réinitialiser l'identifiant</caption>
     * item.setItemId(null);
     */
    setItemId(id) {
        this.#itemId = (id === undefined || id === null || id === '') ? null : id;
        return this;
    }

    /**
     * Retourne l'identifiant métier de l'élément.
     *
     * @returns {string|number|null} Identifiant métier ou `null`.
     *
     * @example <caption>Exemple 1 : Lire l'identifiant</caption>
     * const id = item.getItemId();
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'un identifiant</caption>
     * if (item.getItemId() !== null) console.log('Identifié');
     */
    getItemId() {
        return this.#itemId;
    }

    /**
     * Définit le nom de la clé primaire utilisée dans les objets de données.
     *
     * @param {string} key - Nom de la clé primaire (ex. `'id'`, `'ID'`, `'uuid'`).
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Utiliser une clé primaire personnalisée</caption>
     * item.setPrimaryKey('uuid');
     *
     * @example <caption>Exemple 2 : Revenir à la clé par défaut</caption>
     * item.setPrimaryKey('id');
     */
    setPrimaryKey(key) {
        if (NStr.isString(key) && !NStr.isEmpty(NStr.trim(key))) {
            this.#primaryKey = NStr.trim(key);
        }
        return this;
    }

    /**
     * Retourne le nom de la clé primaire configurée.
     *
     * @returns {string} Nom de la clé primaire.
     *
     * @example <caption>Exemple 1 : Consulter la clé primaire</caption>
     * console.log(item.getPrimaryKey()); // 'id'
     *
     * @example <caption>Exemple 2 : Lire après modification</caption>
     * item.setPrimaryKey('code');
     * console.log(item.getPrimaryKey()); // 'code'
     */
    getPrimaryKey() {
        return this.#primaryKey;
    }

    /**
     * Indique si l'élément peut être mis à jour automatiquement.
     *
     * @param {boolean} [autoUpdate=true] - `true` pour activer la mise à jour automatique.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Activer les mises à jour</caption>
     * item.setAutoUpdate(true);
     *
     * @example <caption>Exemple 2 : Désactiver les mises à jour</caption>
     * item.setAutoUpdate(false);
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
     * Indique si l'élément est configuré pour se mettre à jour automatiquement.
     *
     * @returns {boolean} `true` si activé.
     *
     * @example <caption>Exemple 1 : Lire l'état</caption>
     * console.log(item.isAutoUpdate());
     *
     * @example <caption>Exemple 2 : Vérifier après activation</caption>
     * item.setAutoUpdate(true);
     * console.log(item.isAutoUpdate()); // true
     */
    isAutoUpdate() {
        return this.#autoUpdate;
    }

    /**
     * Associe les données métier à l'élément (1 argument objet) ou un attribut `data-*` (2 arguments).
     *
     * @param {Object|string|null} dataOrKey - Objet de données métier ou clé `data-*`.
     * @param {*} [value] - Valeur associée à `dataOrKey` lorsqu'il s'agit d'une clé `data-*`.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Définir les données métier de l'élément</caption>
     * item.setData({ id: 1, title: 'Article' });
     *
     * @example <caption>Exemple 2 : Définir un attribut data-* hérité de NTag</caption>
     * item.setData('index', 3);
     */
    setData(dataOrKey, value = undefined) {
        if (value === undefined && (dataOrKey === null || NJson.isPlainObject(dataOrKey))) {
            this.#itemData = dataOrKey ? { ...dataOrKey } : null;
            if (this.#itemData) {
                const extractedId = this.#extractId(this.#itemData);
                if (extractedId !== null) {
                    this.setItemId(extractedId);
                }
            }
            this.displayData(this.#itemData);
            return this;
        }
        return super.setData(dataOrKey, value);
    }

    /**
     * Retourne les données métier de l'élément (sans argument) ou un attribut `data-*` (avec `key`).
     *
     * @param {string} [key] - Clé `data-*` optionnelle.
     * @returns {Object|string|null|undefined} Données métier ou valeur de l'attribut `data-*`.
     *
     * @example <caption>Exemple 1 : Lire les données métier</caption>
     * const data = item.getData();
     *
     * @example <caption>Exemple 2 : Lire un attribut data-*</caption>
     * const idx = item.getData('index');
     */
    getData(key = undefined) {
        if (key === undefined) {
            return this.#itemData;
        }
        return super.getData(key);
    }

    /**
     * Fusionne de nouvelles propriétés dans les données existantes puis rafraîchit l'affichage.
     *
     * @param {Object} partial - Propriétés à fusionner.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Mettre à jour un champ</caption>
     * item.updateData({ title: 'Nouveau titre' });
     *
     * @example <caption>Exemple 2 : Mettre à jour plusieurs champs</caption>
     * item.updateData({ price: 25, stock: 12 });
     */
    updateData(partial) {
        if (!NJson.isPlainObject(partial)) {
            return this;
        }
        if (!this.#itemData) {
            return this.setData(partial);
        }
        this.#itemData = { ...this.#itemData, ...partial };
        const extractedId = this.#extractId(partial);
        if (extractedId !== null) {
            this.setItemId(extractedId);
        }
        this.displayData(this.#itemData);
        return this;
    }

    /**
     * Charge des données via `fetchData(params)` ou applique directement des données locales, puis appelle `displayData()`.
     *
     * @async
     * @param {Object|Array} [params=null] - Paramètres de chargement ou données locales.
     * @returns {Promise<Object|null>} Données appliquées ou `null`.
     *
     * @example <caption>Exemple 1 : Appliquer des données locales</caption>
     * await item.requestData({ id: 5, name: 'Test' });
     *
     * @example <caption>Exemple 2 : Surcharger fetchData pour charger depuis une API</caption>
     * class UserItem extends NItem {
     *     async fetchData(params) { return { id: params.id, name: 'Alice' }; }
     * }
     */
    async requestData(params = null) {
        this.setLoading(true);
        try {
            let resolved = null;
            if (NArray.isArray(params)) {
                resolved = await this.fetchData(params);
            } else if (NJson.isPlainObject(params)) {
                resolved = params;
            }


            if (NJson.isPlainObject(resolved)) {
                this.setData(resolved);
                return resolved;
            }
            this.setData(null);
            return null;
        } finally {
            this.setLoading(false);
        }
    }

    /**
     * Vérifie si l'objet fourni correspond à cet élément (par clé primaire/identifiant ou correspondance des propriétés).
     *
     * @param {Object} data - Données à comparer.
     * @returns {boolean} `true` si les données correspondent à cet élément.
     *
     * @example <caption>Exemple 1 : Comparaison par identifiant</caption>
     * item.setData({ id: 42, name: 'A' });
     * console.log(item.matchesData({ id: 42 })); // true
     *
     * @example <caption>Exemple 2 : Comparaison par propriétés</caption>
     * console.log(item.matchesData({ id: 42, name: 'A' })); // true
     */
    matchesData(data) {
        if (!NJson.isPlainObject(data)) {
            return false;
        }
        const incomingId = this.#extractId(data);
        if (this.#itemId !== null && incomingId !== null) {
            return this.#itemId === incomingId;
        }
        if (!this.#itemData) {
            return false;
        }
        const entries = Object.entries(data);
        if (entries.length === 0) {
            return false;
        }
        return entries.every(([k, v]) => this.#itemData[k] === v);
    }

    /**
     * Met à jour le rendu DOM à partir des données fournies et émet l'événement `'displaydata'`.
     *
     * @param {Object|null} [data=this.#itemData] - Données à afficher.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Rafraîchir l'affichage</caption>
     * item.displayData();
     *
     * @example <caption>Exemple 2 : Surcharger dans une sous-classe</caption>
     * class CardItem extends NItem {
     *     displayData(data) {
     *         this.setText(data?.title || '');
     *         return super.displayData(data);
     *     }
     * }
     */
    displayData(data = this.#itemData) {
        this.setLoading(false);
        this.emit('displaydata', { item: this, data });
        return this;
    }

    /**
     * Réapplique les traductions de `NTag` et rafraîchit `displayData()` si des données sont déjà présentes.
     *
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Réappliquer la langue</caption>
     * item.applyLanguage();
     *
     * @example <caption>Exemple 2 : Changement dynamique de langue</caption>
     * NLang.setLanguage('en');
     * item.applyLanguage();
     */
    applyLanguage() {
        super.applyLanguage();
        if (this.#hasInitializedLanguage && this.#itemData) {
            this.displayData(this.#itemData);
        }
        this.#hasInitializedLanguage = true;
        return this;
    }

    // =========================================================================
    // Méthodes publiques — États visuels
    // =========================================================================

    /**
     * Active ou désactive l'état visuel de chargement (`.n-item--loading`).
     *
     * @param {boolean} [loading=true] - `true` pour activer l'état de chargement.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Afficher le chargement</caption>
     * item.setLoading(true);
     *
     * @example <caption>Exemple 2 : Masquer le chargement</caption>
     * item.setLoading(false);
     */
    setLoading(loading = true) {
        const flag = Boolean(loading);
        this.toggleClass('n-item--loading', flag);
        return flag ? this.setAttr('aria-busy', 'true') : this.removeAttr('aria-busy');
    }

    /**
     * Indique si l'élément est en état de chargement.
     *
     * @returns {boolean} `true` si en chargement.
     *
     * @example <caption>Exemple 1 : Vérifier l'état de chargement</caption>
     * console.log(item.isLoading());
     *
     * @example <caption>Exemple 2 : Après setLoading</caption>
     * item.setLoading(true);
     * console.log(item.isLoading()); // true
     */
    isLoading() {
        return this.hasClass('n-item--loading');
    }

    /**
     * Active ou désactive l'état sélectionné (`.n-item--selected`).
     *
     * @param {boolean} [selected=true] - `true` pour sélectionner.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Sélectionner l'élément</caption>
     * item.setSelected(true);
     *
     * @example <caption>Exemple 2 : Désélectionner l'élément</caption>
     * item.setSelected(false);
     */
    setSelected(selected = true) {
        const flag = Boolean(selected);
        this.toggleClass('n-item--selected', flag);
        return this.setAttr('aria-selected', String(flag));
    }

    /**
     * Indique si l'élément est sélectionné.
     *
     * @returns {boolean} `true` si sélectionné.
     *
     * @example <caption>Exemple 1 : Tester la sélection</caption>
     * console.log(item.isSelected());
     *
     * @example <caption>Exemple 2 : Après setSelected</caption>
     * item.setSelected(true);
     * console.log(item.isSelected()); // true
     */
    isSelected() {
        return this.hasClass('n-item--selected');
    }

    /**
     * Active ou désactive l'état désactivé de l'élément (`.n-item--disabled`).
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Désactiver l'élément</caption>
     * item.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver l'élément</caption>
     * item.setDisabled(false);
     */
    setDisabled(disabled = true) {
        const flag = Boolean(disabled);
        this.toggleClass('n-item--disabled', flag);
        return flag ? this.setAttr('aria-disabled', 'true') : this.removeAttr('aria-disabled');
    }

    /**
     * Indique si l'élément est désactivé.
     *
     * @returns {boolean} `true` si désactivé.
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * console.log(item.isDisabled());
     *
     * @example <caption>Exemple 2 : Après setDisabled</caption>
     * item.setDisabled(true);
     * console.log(item.isDisabled()); // true
     */
    isDisabled() {
        return this.hasClass('n-item--disabled');
    }

    // =========================================================================
    // Méthodes publiques — Synchronisation & Cycle de vie
    // =========================================================================

    /**
     * Définit les filtres de journal associés à l'élément.
     *
     * @param {Array<{table: string, id?: string|number}>|null} filters - Liste des filtres contenant `table` et optionnellement `id`.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Filtrer par table et identifiant</caption>
     * item.setJournalFilters([{ table: 'users', id: 1 }]);
     *
     * @example <caption>Exemple 2 : Filtrer sur une table entière</caption>
     * item.setJournalFilters([{ table: 'orders' }]);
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
     * Retourne les filtres de journal configurés sur l'élément.
     *
     * @returns {Array<{table: string, id?: string|number}>} Liste des filtres de journal.
     *
     * @example <caption>Exemple 1 : Lire les filtres configurés</caption>
     * console.log(item.getJournalFilters());
     *
     * @example <caption>Exemple 2 : Vérifier la présence de filtres</caption>
     * if (item.getJournalFilters().length > 0) console.log('Synchronisable');
     */
    getJournalFilters() {
        return [...this.#journalFilters];
    }

    /**
     * Retourne le dernier identifiant de journal reçu via `onNewJournal()`.
     *
     * @returns {string|number|null} Dernier identifiant de journal.
     *
     * @example <caption>Exemple 1 : Lire le dernier ID de journal</caption>
     * console.log(item.getJournalId());
     *
     * @example <caption>Exemple 2 : Après une notification</caption>
     * item.onNewJournal({ id: 7, journal: [{ table: 'users', recordId: 1 }] });
     * console.log(item.getJournalId()); // 7
     */
    getJournalId() {
        return this.#journalId;
    }

    /**
     * Traite une notification de journal et rafraîchit l'élément lorsque ses filtres correspondent.
     *
     * @param {Object} data - Charge utile du journal (`{ id, journal }`).
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Notifier une mise à jour</caption>
     * item.onNewJournal({ id: 12, journal: [{ table: 'orders', recordId: 1 }] });
     *
     * @example <caption>Exemple 2 : Avec filtres configurés</caption>
     * item.setJournalFilters([{ table: 'orders' }]).onNewJournal({ id: 13, journal: [{ table: 'orders' }] });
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
                                    this.requestData({});
                                    isbreak = true;
                                    return false;
                                }
                            } else {
                                this.requestData({});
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
     * Libère les ressources et nettoie les données de l'élément.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'élément</caption>
     * item.destroy();
     *
     * @example <caption>Exemple 2 : Destruction conditionnelle</caption>
     * item.destroy();
     */
    destroy() {
        this.#unbindJournalListener();
        this.#clearPendingVisibilityHandler();
        this.#itemData = null;
        this.#journalFilters = [];
        this.#itemId = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Extrait l'identifiant métier depuis un objet de données selon `#primaryKey`.
     *
     * @private
     * @param {Object} data - Objet de données.
     * @returns {string|number|null} Identifiant extrait ou `null`.
     *
     * @example <caption>Exemple 1 : Extraction par clé primaire</caption>
     * this.#extractId({ id: 5, name: 'A' }); // 5
     *
     * @example <caption>Exemple 2 : Fallback sur ID majuscule</caption>
     * this.#extractId({ ID: 9 }); // 9
     */
    #extractId(data) {
        if (!NJson.isPlainObject(data)) {
            return null;
        }
        const val = data[this.#primaryKey] ?? data.id ?? data.ID;
        return (val === undefined || val === null || val === '') ? null : val;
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
     * Crée et initialise une nouvelle instance de `NItem`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NItem} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const item = NItem.create({ primaryKey: 'id' });
     *
     * @example <caption>Exemple 2 : Création avec balise personnalisée</caption>
     * const li = NItem.create('li').setData({ id: 1, label: 'Test' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NItem;
