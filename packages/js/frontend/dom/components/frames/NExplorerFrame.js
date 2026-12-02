/**
 * @file NExplorerFrame.js
 * @module @nlib/js-frontend/dom/components/frames/NExplorerFrame
 * @description Frame principale d'exploration de collections de données héritant de `NFrame` et encapsulant `NRequestPanel` + `NExplorerItem`.
 * @see NFrame
 * @see NRequestPanel
 * @see NExplorerItem
 * @see NExplorerItemFrame
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NEditText } from '../../elements/NEditText.js';
import { NPopup } from '../panels/NPopup.js';
import { NRequestPanel } from '../panels/NRequestPanel.js';
import { NExplorerItem } from '../items/NExplorerItem.js';
import { NFrame } from './NFrame.js';

/**
 * @class NExplorerFrame
 * @extends NFrame
 * @classdesc Vue d'exploration générique créant un `NRequestPanel` (avec `NExplorerItem` comme item par défaut), gérant les modes d'affichage (`list`, `details`, `icons`, `grid`), la sélection simple/multiple, le tri, la recherche, le filtrage, la navigation entre jeux de données et les alertes.
 *
 * @see NFrame
 * @see NRequestPanel
 * @see NExplorerItem
 * @see NExplorerItemFrame
 *
 * @example <caption>Exemple 1 : Explorateur générique avec données</caption>
 * const explorer = new NExplorerFrame({
 *     title: 'Documents',
 *     viewMode: 'grid',
 *     items: [
 *         { ID: 1, TITRE: 'Contrat.pdf', RESUME: '240 Ko' },
 *         { ID: 2, TITRE: 'Facture.pdf', RESUME: '110 Ko' }
 *     ]
 * });
 *
 * @example <caption>Exemple 2 : �0couter l'ouverture d'un élément</caption>
 * explorer.on('itemopen', ({ item, data }) => {
 *     console.log('Ouverture de', data);
 * });
 */
export class NExplorerFrame extends NFrame {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Modes d'affichage pris en charge par l'explorateur.
     * @type {{ LIST: 'list', DETAILS: 'details', ICONS: 'icons', GRID: 'grid' }}
     */
    static VIEW_MODES = Object.freeze({
        LIST: 'list',
        DETAILS: 'details',
        ICONS: 'icons',
        GRID: 'grid'
    });

    /**
     * Modes de sélection pris en charge par l'explorateur.
     * @type {{ NONE: 'none', SINGLE: 'single', MULTIPLE: 'multiple' }}
     */
    static SELECTION_MODES = Object.freeze({
        NONE: 'none',
        SINGLE: 'single',
        MULTIPLE: 'multiple'
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #wrapperTag = null;
    #headerTag = null;
    #titleTag = null;
    #countTag = null;
    #toolbarTag = null;
    #searchInput = null;
    #sortButton = null;
    #sortPopup = null;
    #filterButton = null;
    #filterPopup = null;
    #viewButtons = new Map();

    #panel = null;
    #viewMode = NExplorerFrame.VIEW_MODES.LIST;
    #selectionMode = NExplorerFrame.SELECTION_MODES.MULTIPLE;
    #selectedIds = new Set();
    #rawData = [];
    #sortField = null;
    #sortDirection = 'asc';
    #filters = null;
    #searchQuery = '';
    #itemRenderer = null;

    #datasetHistory = [];
    #currentDataset = null;
    #cleanupFns = [];
    #panelCleanupFns = [];
    #itemCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerFrame`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {'list'|'details'|'icons'|'grid'} [options.viewMode='list'] - Mode d'affichage initial.
     * @param {'none'|'single'|'multiple'} [options.selectionMode='multiple'] - Mode de sélection initial.
     * @param {Array<Object>} [options.items] - Jeu de données initial.
     * @param {Object} [options.panelOptions] - Options transmises à `NRequestPanel`.
     * @param {typeof NItem} [options.itemClass=NExplorerItem] - Classe d'item utilisée par `NRequestPanel`.
     * @param {boolean} [options.showSearch=true] - Affiche le champ de recherche rapide.
     * @param {boolean} [options.showViewSwitcher=true] - Affiche les boutons de changement de vue.
     * @param {Function|null} [options.itemRenderer=null] - Fonction de personnalisation du rendu des items.
     *
     * @example <caption>Exemple 1 : Explorateur en mode liste</caption>
     * const frame = new NExplorerFrame({ title: 'Utilisateurs' });
     *
     * @example <caption>Exemple 2 : Explorateur en mode grille avec sélection simple</caption>
     * const frame = new NExplorerFrame({
     *     title: 'Produits',
     *     viewMode: 'grid',
     *     selectionMode: 'single'
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            viewMode = NExplorerFrame.VIEW_MODES.LIST,
            selectionMode = NExplorerFrame.SELECTION_MODES.MULTIPLE,
            items,
            panelOptions = {},
            itemClass = NExplorerItem,
            showSearch = true,
            showViewSwitcher = true,
            itemRenderer = null,
            ...frameOpts
        } = opts;

        super(frameOpts);

        this.addClass('n-explorerframe');

        this.#wrapperTag = new NTag({
            tagName: 'div',
            classes: ['n-explorerframe__wrapper']
        });
        this.append(this.#wrapperTag);

        this.#headerTag = new NTag({
            tagName: 'div',
            classes: ['n-explorerframe__header']
        });
        this.#wrapperTag.append(this.#headerTag);

        const titleGroup = new NTag({
            tagName: 'div',
            classes: ['n-explorerframe__title-group']
        });
        this.#titleTag = new NTag({
            tagName: 'h1',
            classes: ['n-explorerframe__title'],
            text: this.getTitle() || ''
        });
        this.#countTag = new NTag({
            tagName: 'span',
            classes: ['n-explorerframe__count'],
            text: '0'
        });
        titleGroup.append(this.#titleTag, this.#countTag);
        this.#headerTag.append(titleGroup);

        this.#toolbarTag = new NTag({
            tagName: 'div',
            classes: ['n-explorerframe__toolbar']
        });
        this.#headerTag.append(this.#toolbarTag);

        if (showSearch) {
            this.#searchInput = new NEditText({
                classes: ['n-explorerframe__search'],
                placeholder: 'Rechercher...'
            });
            const onSearchInput = () => {
                this.search(this.#searchInput.getValue());
            };
            this.#searchInput.on('input', onSearchInput);
            this.#cleanupFns.push(() => this.#searchInput?.off('input', onSearchInput));
            this.#toolbarTag.append(this.#searchInput);
        }

        if (showViewSwitcher) {
            const viewGroup = new NTag({
                tagName: 'div',
                classes: ['n-explorerframe__views']
            });
            for (const mode of Object.values(NExplorerFrame.VIEW_MODES)) {
                const btn = new NButton({
                    classes: ['n-explorerframe__view-btn'],
                    text: mode,
                    attrs: { 'data-view-mode': mode, title: `Vue ${mode}` }
                });
                const onViewClick = () => this.setViewMode(mode);
                btn.on('click', onViewClick);
                this.#cleanupFns.push(() => btn.off('click', onViewClick));
                this.#viewButtons.set(mode, btn);
                viewGroup.append(btn);
            }
            this.#toolbarTag.append(viewGroup);
        }

        if (typeof itemRenderer === 'function') {
            this.#itemRenderer = itemRenderer;
        }

        const panel = new NRequestPanel({
            classes: ['n-explorerframe__panel'],
            itemClass,
            ...panelOptions
        });
        this.setPanel(panel);
        this.setViewMode(viewMode);
        this.setSelectionMode(selectionMode);

        this.initAlert(this.#wrapperTag);

        if (Array.isArray(items)) {
            this.setItemsData(items);
        }
        this.#syncViewButtons();
    }

    // =========================================================================
    // Méthodes publiques � Panneau NRequestPanel & Vues
    // =========================================================================

    /**
     * Retourne l'instance `NRequestPanel` active.
     *
     * @returns {NRequestPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au NRequestPanel</caption>
     * const panel = explorer.getPanel();
     *
     * @example <caption>Exemple 2 : Compter les éléments affichés</caption>
     * console.log(explorer.getPanel()?.getItemCount());
     */
    getPanel() {
        return this.#panel;
    }

    /**
     * Remplace le `NRequestPanel` actif sans perdre les données, les filtres ni la sélection courante.
     *
     * @param {NRequestPanel} panel - Nouveau panneau `NRequestPanel` à monter.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remplacer le panneau par un nouveau NRequestPanel</caption>
     * explorer.setPanel(new NRequestPanel({ limit: 25 }));
     *
     * @example 2 : Vérifier le panneau actif
     * const customPanel = new NRequestPanel();
     * explorer.setPanel(customPanel);
     * console.log(explorer.getPanel() === customPanel); // true
     */
    setPanel(panel) {
        if (!(panel instanceof NRequestPanel)) return this;

        this.#detachPanelListeners();
        this.#cleanupItemListeners();
        if (this.#panel && this.#panel !== panel) {
            this.#panel.destroy();
        }

        this.#panel = panel;
        this.#panel.addClass('n-explorerframe__panel');
        this.#applyViewModeToPanel();
        this.#wrapperTag?.append(panel);
        this.#attachPanelListeners(panel);

        if (this.#rawData.length > 0 && panel.getItemCount() === 0) {
            this.refreshView();
        } else {
            this.#wireAllPanelItems();
            this.#syncSelectionUI();
            this.updateCounter();
        }
        return this;
    }

    /**
     * Modifie la classe d'item utilisée par le `NRequestPanel` interne (ex. `NExplorerItem` ou sous-classe).
     *
     * @param {Function} itemClass - Constructeur d'item héritant de `NItem`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Utiliser un item personnalisé</caption>
     * explorer.setItemClass(CustomExplorerItem);
     *
     * @example <caption>Exemple 2 : Revenir à NExplorerItem</caption>
     * explorer.setItemClass(NExplorerItem);
     */
    setItemClass(itemClass) {
        this.#panel?.setDefaultItemClass(itemClass);
        return this;
    }

    /**
     * Définit un moteur de rendu personnalisé appliqué aux items créés par `NRequestPanel`.
     *
     * @param {Function|null} [renderer=null] - Callback `(data, item, frame) => void`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Personnaliser le rendu des items</caption>
     * explorer.setItemRenderer((data, item) => item.setText(data.name));
     *
     * @example <caption>Exemple 2 : Réinitialiser le rendu</caption>
     * explorer.setItemRenderer(null);
     */
    setItemRenderer(renderer = null) {
        this.#itemRenderer = typeof renderer === 'function' ? renderer : null;
        this.#panel?.forEachItem((item) => {
            if (typeof item.setRenderer === 'function') {
                item.setRenderer(this.#itemRenderer);
                item.displayData();
            }
            return false;
        });
        return this;
    }

    /**
     * Modifie le mode d'affichage (`list`, `details`, `icons`, `grid`) sans perdre données ni sélection.
     *
     * @param {'list'|'details'|'icons'|'grid'} [mode='list'] - Mode d'affichage cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode grille</caption>
     * explorer.setViewMode('grid');
     *
     * @example <caption>Exemple 2 : Passer en mode détails</caption>
     * explorer.setViewMode('details');
     */
    setViewMode(mode = NExplorerFrame.VIEW_MODES.LIST) {
        const normalized = Object.values(NExplorerFrame.VIEW_MODES).includes(mode)
            ? mode
            : NExplorerFrame.VIEW_MODES.LIST;
        this.#viewMode = normalized;
        this.#applyViewModeToPanel();
        this.#syncViewButtons();
        this.emit('viewmodechange', { frame: this, viewMode: normalized });
        return this;
    }

    /**
     * Retourne le mode d'affichage courant.
     *
     * @returns {'list'|'details'|'icons'|'grid'}
     *
     * @example <caption>Exemple 1 : Lire le mode courant</caption>
     * console.log(explorer.getViewMode());
     *
     * @example <caption>Exemple 2 : Vérifier après modification</caption>
     * explorer.setViewMode('icons');
     * console.log(explorer.getViewMode()); // 'icons'
     */
    getViewMode() {
        return this.#viewMode;
    }

    /**
     * Met à jour le titre de la frame et le titre affiché dans l'en-tête.
     *
     * @param {string} title - Nouveau titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le titre</caption>
     * explorer.setTitle('Mes fichiers');
     *
     * @example <caption>Exemple 2 : Lire le titre</caption>
     * console.log(explorer.getTitle());
     */
    setTitle(title) {
        super.setTitle(title);
        this.#titleTag?.setText(title || '');
        return this;
    }

    /**
     * Met à jour le compteur d'éléments affichés dans l'en-tête.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir le compteur</caption>
     * explorer.updateCounter();
     *
     * @example <caption>Exemple 2 : Après ajout de données</caption>
     * explorer.setItemsData([{ ID: 1 }]).updateCounter();
     */
    updateCounter() {
        const count = this.#panel?.getItemCount() ?? 0;
        this.#countTag?.setText(String(count));
        return this;
    }

    // =========================================================================
    // Méthodes publiques � Données, Tri, Filtres, Recherche & Navigation
    // =========================================================================

    /**
     * Charge un tableau de données dans l'explorateur et rafraîchit le `NRequestPanel`.
     *
     * @param {Array<Object>} [items=[]] - Données à explorer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une collection</caption>
     * explorer.setItemsData([{ ID: 1, TITRE: 'A' }]);
     *
     * @example <caption>Exemple 2 : Vider la collection</caption>
     * explorer.setItemsData([]);
     */
    setItemsData(items = []) {
        this.#rawData = Array.isArray(items) ? [...items] : [];
        return this.refreshView();
    }

    /**
     * Retourne le jeu de données brut (avant filtrage).
     *
     * @returns {Array<Object>}
     *
     * @example <caption>Exemple 1 : Lire les données brutes</caption>
     * console.log(explorer.getItemsData().length);
     *
     * @example <caption>Exemple 2 : Inspecter le premier élément</caption>
     * console.log(explorer.getItemsData()[0]);
     */
    getItemsData() {
        return [...this.#rawData];
    }

    /**
     * Délègue un chargement distant/paginé au `NRequestPanel` interne.
     *
     * @param {Object} [params={}] - Paramètres de requête transmis à `NRequestPanel.requestDataList()`.
     * @returns {Promise<any>}
     *
     * @example <caption>Exemple 1 : Charger depuis un worker</caption>
     * await explorer.requestDataList({ Type: 'GET_ITEMS' });
     *
     * @example <caption>Exemple 2 : Charger avec pagination</caption>
     * await explorer.requestDataList({ Type: 'GET_USERS', page: 1 });
     */
    async requestDataList(params = {}) {
        return await this.#panel?.requestDataList(params);
    }

    /**
     * Recalcule les données filtrées/triées et met à jour le `NRequestPanel` en conservant la sélection.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir la vue</caption>
     * explorer.refreshView();
     *
     * @example <caption>Exemple 2 : Chaîner après tri</caption>
     * explorer.setSort('TITRE', 'asc').refreshView();
     */
    refreshView() {
        let list = [...this.#rawData];

        if (typeof this.#filters === 'function') {
            list = list.filter((row) => this.#filters(row));
        } else if (NJson.isPlainObject(this.#filters)) {
            const entries = Object.entries(this.#filters).filter(([, v]) => v !== undefined && v !== null && v !== '');
            if (entries.length > 0) {
                list = list.filter((row) => entries.every(([k, v]) => NJson.get(row, k) === v));
            }
        }

        if (!NStr.isEmpty(this.#searchQuery)) {
            list = list.filter((row) => Object.values(row || {}).some(
                (v) => v !== null && v !== undefined && NStr.contains(String(v), this.#searchQuery, { caseSensitive: false })
            ));
        }

        if (this.#sortField) {
            const factor = this.#sortDirection === 'desc' ? -1 : 1;
            const field = this.#sortField;
            list.sort((a, b) => {
                const va = NJson.get(a, field, '');
                const vb = NJson.get(b, field, '');
                if (typeof va === 'number' && typeof vb === 'number') {
                    return (va - vb) * factor;
                }
                return String(va ?? '').localeCompare(String(vb ?? '')) * factor;
            });
        }

        this.#panel?.setDataList(list);
        return this;
    }

    /**
     * Navigue vers un nouvel ensemble de données tout en conservant l'historique pour `goBackDataset()`.
     *
     * @param {{ title?: string, items?: Array<Object>, params?: Object }} dataset - Descripteur du jeu de données.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir un sous-dossier</caption>
     * explorer.navigateToDataset({ title: 'Archives', items: [{ ID: 5, TITRE: '2025' }] });
     *
     * @example <caption>Exemple 2 : Revenir en arrière</caption>
     * explorer.goBackDataset();
     */
    navigateToDataset(dataset = {}) {
        if (this.#currentDataset) {
            this.#datasetHistory.push(this.#currentDataset);
        }
        const nextDataset = {
            title: dataset.title ?? this.getTitle(),
            items: Array.isArray(dataset.items) ? [...dataset.items] : [],
            params: dataset.params ?? null
        };
        this.#currentDataset = nextDataset;
        if (dataset.title !== undefined) {
            this.setTitle(dataset.title);
        }
        this.setItemsData(nextDataset.items);
        this.emit('datasetchange', { frame: this, dataset: nextDataset, canGoBack: this.canGoBackDataset() });
        return this;
    }

    /**
     * Indique s'il existe un jeu de données précédent dans l'historique.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'historique</caption>
     * console.log(explorer.canGoBackDataset());
     *
     * @example <caption>Exemple 2 : Après navigation</caption>
     * explorer.navigateToDataset({ title: 'A', items: [] });
     * explorer.navigateToDataset({ title: 'B', items: [] });
     * console.log(explorer.canGoBackDataset()); // true
     */
    canGoBackDataset() {
        return this.#datasetHistory.length > 0;
    }

    /**
     * Revient au jeu de données précédent dans l'historique interne.
     *
     * @returns {boolean} `true` si un retour a été effectué, sinon `false`.
     *
     * @example <caption>Exemple 1 : Revenir au jeu précédent</caption>
     * explorer.goBackDataset();
     *
     * @example <caption>Exemple 2 : Tester sans historique</caption>
     * console.log(new NExplorerFrame().goBackDataset()); // false
     */
    goBackDataset() {
        if (this.#datasetHistory.length === 0) return false;
        const previous = this.#datasetHistory.pop();
        this.#currentDataset = previous;
        if (previous.title !== undefined) {
            this.setTitle(previous.title);
        }
        this.setItemsData(previous.items);
        this.emit('datasetchange', { frame: this, dataset: previous, canGoBack: this.canGoBackDataset() });
        return true;
    }

    /**
     * Exécute une recherche textuelle dans l'explorateur.
     *
     * @param {string} [query=''] - Texte recherché.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Filtrer par mot-clé</caption>
     * explorer.search('facture');
     *
     * @example <caption>Exemple 2 : Réinitialiser la recherche</caption>
     * explorer.search('');
     */
    search(query = '') {
        this.#searchQuery = NStr.isString(query) ? NStr.trim(query) : String(query ?? '');
        if (this.#searchInput && !NStr.equals(this.#searchInput.getValue(), this.#searchQuery)) {
            this.#searchInput.setValue(this.#searchQuery);
        }
        this.refreshView();
        this.emit('searchchange', { frame: this, query: this.#searchQuery });
        return this;
    }

    /**
     * Configure le tri sur l'explorateur.
     *
     * @param {string|null} field - Champ de tri.
     * @param {'asc'|'desc'} [direction='asc'] - Sens du tri.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Trier par nom</caption>
     * explorer.setSort('TITRE', 'asc');
     *
     * @example <caption>Exemple 2 : Trier par identifiant décroissant</caption>
     * explorer.setSort('ID', 'desc');
     */
    setSort(field = null, direction = 'asc') {
        this.#sortField = field || null;
        this.#sortDirection = NStr.equals(direction, 'desc', { caseSensitive: false }) ? 'desc' : 'asc';
        this.refreshView();
        this.emit('sortchange', { frame: this, field: this.#sortField, direction: this.#sortDirection });
        return this;
    }

    /**
     * Retourne la configuration de tri courante.
     *
     * @returns {{ field: string|null, direction: 'asc'|'desc' }}
     *
     * @example <caption>Exemple 1 : Lire le tri actif</caption>
     * console.log(explorer.getSort());
     *
     * @example <caption>Exemple 2 : Lire le sens de tri</caption>
     * console.log(explorer.getSort().direction);
     */
    getSort() {
        return { field: this.#sortField, direction: this.#sortDirection };
    }

    /**
     * Active un bouton et popup de tri (`NPopup`) dans la barre d'outils.
     *
     * @param {Array<{ label: string, field: string, direction?: 'asc'|'desc' }>} [sortOptions=[]] - Options de tri.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter un menu de tri</caption>
     * explorer.enableSortMenu([{ label: 'Nom A-Z', field: 'TITRE', direction: 'asc' }]);
     *
     * @example <caption>Exemple 2 : Ajouter plusieurs tris</caption>
     * explorer.enableSortMenu([
     *     { label: 'Plus récents', field: 'date', direction: 'desc' },
     *     { label: 'Nom', field: 'name', direction: 'asc' }
     * ]);
     */
    enableSortMenu(sortOptions = []) {
        if (!this.#sortButton) {
            this.#sortButton = new NButton({
                classes: ['n-explorerframe__sort-btn'],
                text: 'Trier'
            });
            this.#sortPopup = new NPopup({
                classes: ['n-explorerframe__sort-popup'],
                indexedTag: this.#sortButton,
                actionTag: this.#sortButton,
                floatPositionX: 'left',
                floatPositionY: 'bottom',
                floatWidth: 'auto',
                floatHeight: 'auto'
            });
            const onSortBtnClick = () => {
                if (this.#sortPopup.isShow()) {
                    this.#sortPopup.hide();
                } else {
                    this.#sortPopup.show();
                }
            };
            this.#sortButton.on('click', onSortBtnClick);
            this.#cleanupFns.push(() => this.#sortButton?.off('click', onSortBtnClick));
            this.#toolbarTag?.append(this.#sortButton);
        }

        this.#sortPopup?.empty(true);
        for (const opt of sortOptions) {
            const btn = new NButton({
                classes: ['n-explorerframe__popup-item'],
                text: opt.label || opt.field
            });
            const onClick = () => {
                this.#sortPopup?.hide();
                this.setSort(opt.field, opt.direction || 'asc');
            };
            btn.on('click', onClick);
            this.#cleanupFns.push(() => btn.off('click', onClick));
            this.#sortPopup?.append(btn);
        }
        return this;
    }

    /**
     * Configure les filtres actifs sur l'explorateur.
     *
     * @param {Object|Function|null} filters - Critères ou prédicat de filtrage.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Filtrer par statut</caption>
     * explorer.setFilters({ status: 'active' });
     *
     * @example <caption>Exemple 2 : Supprimer les filtres</caption>
     * explorer.setFilters(null);
     */
    setFilters(filters = null) {
        this.#filters = filters;
        this.refreshView();
        this.emit('filterchange', { frame: this, filters });
        return this;
    }

    /**
     * Active un bouton et menu de filtrage (`NPopup`) dans la barre d'outils.
     *
     * @param {Array<{ label: string, filters: Object|Function|null }>} [filterOptions=[]] - Options de filtrage.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter un menu de filtres</caption>
     * explorer.enableFilterMenu([
     *     { label: 'Tous', filters: null },
     *     { label: 'Actifs', filters: { active: true } }
     * ]);
     *
     * @example <caption>Exemple 2 : Menu de filtres par prédicat</caption>
     * explorer.enableFilterMenu([{ label: 'Récents', filters: (x) => x.isNew }]);
     */
    enableFilterMenu(filterOptions = []) {
        if (!this.#filterButton) {
            this.#filterButton = new NButton({
                classes: ['n-explorerframe__filter-btn'],
                text: 'Filtrer'
            });
            this.#filterPopup = new NPopup({
                classes: ['n-explorerframe__filter-popup'],
                indexedTag: this.#filterButton,
                actionTag: this.#filterButton,
                floatPositionX: 'left',
                floatPositionY: 'bottom',
                floatWidth: 'auto',
                floatHeight: 'auto'
            });
            const onFilterBtnClick = () => {
                if (this.#filterPopup.isShow()) {
                    this.#filterPopup.hide();
                } else {
                    this.#filterPopup.show();
                }
            };
            this.#filterButton.on('click', onFilterBtnClick);
            this.#cleanupFns.push(() => this.#filterButton?.off('click', onFilterBtnClick));
            this.#toolbarTag?.append(this.#filterButton);
        }

        this.#filterPopup?.empty(true);
        for (const opt of filterOptions) {
            const btn = new NButton({
                classes: ['n-explorerframe__popup-item'],
                text: opt.label || 'Filtre'
            });
            const onClick = () => {
                this.#filterPopup?.hide();
                this.setFilters(opt.filters ?? null);
            };
            btn.on('click', onClick);
            this.#cleanupFns.push(() => btn.off('click', onClick));
            this.#filterPopup?.append(btn);
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques � Sélection
    // =========================================================================

    /**
     * Définit le mode de sélection (`none`, `single`, `multiple`).
     *
     * @param {'none'|'single'|'multiple'} [mode='multiple'] - Mode de sélection.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en sélection simple</caption>
     * explorer.setSelectionMode('single');
     *
     * @example <caption>Exemple 2 : Désactiver la sélection</caption>
     * explorer.setSelectionMode('none');
     */
    setSelectionMode(mode = NExplorerFrame.SELECTION_MODES.MULTIPLE) {
        const normalized = Object.values(NExplorerFrame.SELECTION_MODES).includes(mode)
            ? mode
            : NExplorerFrame.SELECTION_MODES.MULTIPLE;
        this.#selectionMode = normalized;

        if (normalized === NExplorerFrame.SELECTION_MODES.NONE) {
            this.clearSelection();
        } else if (normalized === NExplorerFrame.SELECTION_MODES.SINGLE && this.#selectedIds.size > 1) {
            const firstId = this.#selectedIds.values().next().value;
            this.#selectedIds = new Set([firstId]);
            this.#syncSelectionUI();
        } else {
            this.#syncSelectionUI();
        }
        return this;
    }

    /**
     * Retourne le mode de sélection actif.
     *
     * @returns {'none'|'single'|'multiple'}
     *
     * @example <caption>Exemple 1 : Lire le mode de sélection</caption>
     * console.log(explorer.getSelectionMode());
     *
     * @example <caption>Exemple 2 : Vérifier si multiple</caption>
     * console.log(explorer.getSelectionMode() === 'multiple');
     */
    getSelectionMode() {
        return this.#selectionMode;
    }

    /**
     * Sélectionne ou désélectionne un élément par instance ou identifiant.
     *
     * @param {NItem|string|number} itemOrId - �0lément ou identifiant métier.
     * @param {boolean} [selected=true] - `true` pour sélectionner, `false` pour désélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner par identifiant</caption>
     * explorer.selectItem(1);
     *
     * @example <caption>Exemple 2 : Désélectionner</caption>
     * explorer.selectItem(1, false);
     */
    selectItem(itemOrId, selected = true) {
        if (this.#selectionMode === NExplorerFrame.SELECTION_MODES.NONE) {
            return this;
        }
        const id = this.#resolveItemId(itemOrId);
        if (id === null || id === undefined) {
            return this;
        }
        if (selected) {
            if (this.#selectionMode === NExplorerFrame.SELECTION_MODES.SINGLE) {
                this.#selectedIds.clear();
            }
            this.#selectedIds.add(id);
        } else {
            this.#selectedIds.delete(id);
        }
        this.#syncSelectionUI();
        this.emit('selectionchange', {
            frame: this,
            selectedIds: this.getSelectedIds(),
            selectedItems: this.getSelectedItems()
        });
        return this;
    }

    /**
     * Bascule l'état de sélection d'un élément.
     *
     * @param {NItem|string|number} itemOrId - �0lément ou identifiant métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer la sélection</caption>
     * explorer.toggleItemSelection(1);
     *
     * @example <caption>Exemple 2 : Basculer deux fois</caption>
     * explorer.toggleItemSelection(1).toggleItemSelection(1);
     */
    toggleItemSelection(itemOrId) {
        const id = this.#resolveItemId(itemOrId);
        if (id === null || id === undefined) return this;
        return this.selectItem(id, !this.#selectedIds.has(id));
    }

    /**
     * Retourne la liste des identifiants sélectionnés.
     *
     * @returns {Array<string|number>}
     *
     * @example <caption>Exemple 1 : Lire les identifiants sélectionnés</caption>
     * console.log(explorer.getSelectedIds());
     *
     * @example <caption>Exemple 2 : Vérifier la présence d'une sélection</caption>
     * console.log(explorer.getSelectedIds().length > 0);
     */
    getSelectedIds() {
        return Array.from(this.#selectedIds);
    }

    /**
     * Retourne les éléments actuellement sélectionnés.
     *
     * @returns {NItem[]}
     *
     * @example <caption>Exemple 1 : Lire la sélection</caption>
     * const items = explorer.getSelectedItems();
     *
     * @example <caption>Exemple 2 : Compter les éléments sélectionnés</caption>
     * console.log(explorer.getSelectedItems().length);
     */
    getSelectedItems() {
        const selected = [];
        this.#panel?.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            if (id !== null && id !== undefined && this.#selectedIds.has(id)) {
                selected.push(item);
            }
            return false;
        });
        return selected;
    }

    /**
     * Sélectionne tous les éléments visibles (en mode `multiple`).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Tout sélectionner</caption>
     * explorer.selectAll();
     *
     * @example <caption>Exemple 2 : Tout sélectionner puis compter</caption>
     * explorer.selectAll();
     * console.log(explorer.getSelectedItems().length);
     */
    selectAll() {
        if (this.#selectionMode !== NExplorerFrame.SELECTION_MODES.MULTIPLE) {
            return this;
        }
        this.#panel?.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            if (id !== null && id !== undefined) {
                this.#selectedIds.add(id);
            }
            return false;
        });
        this.#syncSelectionUI();
        this.emit('selectionchange', {
            frame: this,
            selectedIds: this.getSelectedIds(),
            selectedItems: this.getSelectedItems()
        });
        return this;
    }

    /**
     * Efface la sélection courante.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Vider la sélection</caption>
     * explorer.clearSelection();
     *
     * @example <caption>Exemple 2 : Vérifier après effacement</caption>
     * explorer.clearSelection();
     * console.log(explorer.getSelectedItems().length); // 0
     */
    clearSelection() {
        if (this.#selectedIds.size === 0) return this;
        this.#selectedIds.clear();
        this.#syncSelectionUI();
        this.emit('selectionchange', {
            frame: this,
            selectedIds: [],
            selectedItems: []
        });
        return this;
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #resolveItemId(itemOrId) {
        if (itemOrId === null || itemOrId === undefined) return null;
        if (typeof itemOrId === 'object' && typeof itemOrId.getItemId === 'function') {
            return itemOrId.getItemId();
        }
        if (NJson.isPlainObject(itemOrId)) {
            const pk = this.#panel?.getPrimaryKey?.() || 'ID';
            return itemOrId[pk] ?? itemOrId.id ?? itemOrId.ID ?? null;
        }
        return itemOrId;
    }

    #applyViewModeToPanel() {
        if (!this.#panel) return;
        this.#panel.removeClass(
            'n-explorerframe__panel--list',
            'n-explorerframe__panel--details',
            'n-explorerframe__panel--icons',
            'n-explorerframe__panel--grid'
        );
        this.#panel.addClass(`n-explorerframe__panel--${this.#viewMode}`);
        this.#panel.setAttr('data-view-mode', this.#viewMode);
    }

    #wireAllPanelItems() {
        this.#cleanupItemListeners();
        this.#panel?.forEachItem((item) => {
            if (this.#itemRenderer && typeof item.setRenderer === 'function') {
                item.setRenderer(this.#itemRenderer);
                item.displayData();
            }
            const onItemCheck = (ev) => {
                const isChecked = ev?.isChecked ?? item.isChecked?.() ?? false;
                this.selectItem(item, isChecked);
            };
            const onClick = (ev) => {
                if (this.#selectionMode !== NExplorerFrame.SELECTION_MODES.NONE) {
                    if (this.#selectionMode === NExplorerFrame.SELECTION_MODES.MULTIPLE && (ev?.ctrlKey || ev?.metaKey)) {
                        this.toggleItemSelection(item);
                    } else {
                        this.selectItem(item, true);
                    }
                }
                this.emit('itemclick', { frame: this, item, data: item.getData(), event: ev });
            };
            const onDblClick = (ev) => {
                this.emit('itemopen', { frame: this, item, data: item.getData(), event: ev });
            };

            item.on('itemcheck', onItemCheck);
            item.on('click', onClick);
            item.on('dblclick', onDblClick);
            this.#itemCleanupFns.push(
                () => item.off('itemcheck', onItemCheck),
                () => item.off('click', onClick),
                () => item.off('dblclick', onDblClick)
            );
            return false;
        });
    }

    #syncSelectionUI() {
        const showCheck = this.#selectionMode !== NExplorerFrame.SELECTION_MODES.NONE;
        this.#panel?.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            const selected = id !== null && id !== undefined && this.#selectedIds.has(id);
            if (typeof item.setCheckable === 'function') {
                item.setCheckable(showCheck);
            }
            if (typeof item.setChecked === 'function') {
                item.setChecked(selected);
            } else if (typeof item.setSelected === 'function') {
                item.setSelected(selected);
            }
            return false;
        });
    }

    #attachPanelListeners(panel) {
        const onUpdate = () => {
            this.#wireAllPanelItems();
            this.#syncSelectionUI();
            this.updateCounter();
            if (panel.getItemCount() === 0) {
                this.showAlert('Aucune donnée trouvée', 'NO_DATA');
            } else {
                this.hideAlert();
            }
        };
        panel.on('updatedatalist', onUpdate);
        this.#panelCleanupFns.push(() => panel.off('updatedatalist', onUpdate));
    }

    #detachPanelListeners() {
        for (const fn of this.#panelCleanupFns) {
            fn();
        }
        this.#panelCleanupFns = [];
    }

    #cleanupItemListeners() {
        for (const fn of this.#itemCleanupFns) {
            fn();
        }
        this.#itemCleanupFns = [];
    }

    #syncViewButtons() {
        for (const [mode, btn] of this.#viewButtons.entries()) {
            btn.toggleClass('n-explorerframe__view-btn--active', mode === this.#viewMode);
        }
    }

    /**
     * Nettoie les écouteurs, popups et le `NRequestPanel` interne puis détruit la frame.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'explorateur</caption>
     * explorer.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * explorer.destroy();
     * console.log(explorer.isDestroyed); // true
     */
    destroy() {
        this.#detachPanelListeners();
        this.#cleanupItemListeners();
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        this.#sortPopup?.destroy();
        this.#filterPopup?.destroy();
        this.#panel?.destroy();
        this.#viewButtons.clear();
        this.#selectedIds.clear();
        this.#rawData = [];
        this.#datasetHistory = [];
        this.#currentDataset = null;
        this.#panel = null;
        this.#sortPopup = null;
        this.#filterPopup = null;
        this.#sortButton = null;
        this.#filterButton = null;
        this.#searchInput = null;
        this.#toolbarTag = null;
        this.#countTag = null;
        this.#titleTag = null;
        this.#headerTag = null;
        this.#wrapperTag = null;
        super.destroy();
    }
}

export default NExplorerFrame;
