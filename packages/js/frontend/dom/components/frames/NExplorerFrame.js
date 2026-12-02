/**
 * @file NExplorerFrame.js
 * @module @nlib/js-frontend/dom/components/frames/NExplorerFrame
 * @description Frame principale d'exploration de collections de données héritant de `NFrame`.
 * @see NFrame
 * @see NExplorerItemPanel
 * @see NExplorerItemFrame
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NEditText } from '../../elements/NEditText.js';
import { NPopup } from '../panels/NPopup.js';
import { NExplorerItemPanel } from '../items/NExplorerItemPanel.js';
import { NFrame } from './NFrame.js';

/**
 * @class NExplorerFrame
 * @extends NFrame
 * @classdesc Vue d'exploration générique orchestrant un `NExplorerItemPanel`, la barre d'outils (modes `list`, `details`, `icons`, `grid`, tri, recherche, filtres, sélection), la navigation entre jeux de données et les alertes d'état.
 *
 * @see NFrame
 * @see NExplorerItemPanel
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
 * @example <caption>Exemple 2 : Écouter l'ouverture d'un élément</caption>
 * explorer.on('itemopen', ({ item, data }) => {
 *     console.log('Ouverture de', data);
 * });
 */
export class NExplorerFrame extends NFrame {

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
    #itemPanel = null;
    #datasetHistory = [];
    #currentDataset = null;
    #cleanupFns = [];
    #panelCleanupFns = [];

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
     * @param {Object} [options.panelOptions] - Options transmises à `NExplorerItemPanel`.
     * @param {boolean} [options.showSearch=true] - Affiche le champ de recherche rapide.
     * @param {boolean} [options.showViewSwitcher=true] - Affiche les boutons de changement de vue.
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
            viewMode = NExplorerItemPanel.VIEW_MODES.LIST,
            selectionMode = NExplorerItemPanel.SELECTION_MODES.MULTIPLE,
            items,
            panelOptions = {},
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
            for (const mode of Object.values(NExplorerItemPanel.VIEW_MODES)) {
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

        const panel = new NExplorerItemPanel({
            classes: ['n-explorerframe__panel'],
            viewMode,
            selectionMode,
            itemRenderer,
            ...panelOptions
        });
        this.setItemPanel(panel);

        this.initAlert(this.#wrapperTag);

        if (Array.isArray(items)) {
            this.setItemsData(items);
        }
        this.#syncViewButtons();
    }

    // =========================================================================
    // Méthodes publiques — Panneau & Vues
    // =========================================================================

    /**
     * Retourne l'instance `NExplorerItemPanel` active.
     *
     * @returns {NExplorerItemPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau d'éléments</caption>
     * const panel = explorer.getPanel();
     *
     * @example <caption>Exemple 2 : Compter les éléments affichés</caption>
     * console.log(explorer.getPanel()?.getItemCount());
     */
    getPanel() {
        return this.#itemPanel;
    }

    /**
     * Remplace le panneau d'éléments actif sans perdre les données ni la sélection courante.
     *
     * @param {NExplorerItemPanel} panel - Nouveau panneau à monter.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Remplacer le panneau</caption>
     * explorer.setItemPanel(new NExplorerItemPanel({ viewMode: 'grid' }));
     *
     * @example <caption>Exemple 2 : Vérifier le panneau actif</caption>
     * const customPanel = new NExplorerItemPanel();
     * explorer.setItemPanel(customPanel);
     * console.log(explorer.getPanel() === customPanel); // true
     */
    setItemPanel(panel) {
        if (!(panel instanceof NExplorerItemPanel)) return this;

        const prevData = this.#itemPanel ? this.#itemPanel.getItemsData() : null;
        const prevSelected = this.#itemPanel ? this.#itemPanel.getSelectedIds() : [];
        const prevSort = this.#itemPanel ? this.#itemPanel.getSort() : null;
        const prevFilters = this.#itemPanel ? this.#itemPanel.getFilters() : null;
        const prevSearch = this.#itemPanel ? this.#itemPanel.getSearchQuery() : '';

        this.#detachPanelListeners();
        if (this.#itemPanel && this.#itemPanel !== panel) {
            this.#itemPanel.destroy();
        }

        this.#itemPanel = panel;
        this.#wrapperTag?.append(panel);
        this.#attachPanelListeners(panel);

        if (prevData && prevData.length > 0 && panel.getItemsData().length === 0) {
            panel.setItemsData(prevData);
        }
        if (prevSort?.field) {
            panel.setSort(prevSort.field, prevSort.direction);
        }
        if (prevFilters) {
            panel.setFilters(prevFilters);
        }
        if (prevSearch) {
            panel.setSearchQuery(prevSearch);
        }
        for (const id of prevSelected) {
            panel.selectItem(id, true);
        }

        this.updateCounter();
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
    setViewMode(mode = NExplorerItemPanel.VIEW_MODES.LIST) {
        this.#itemPanel?.setViewMode(mode);
        this.#syncViewButtons();
        this.emit('viewmodechange', { frame: this, viewMode: this.getViewMode() });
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
        return this.#itemPanel?.getViewMode() ?? NExplorerItemPanel.VIEW_MODES.LIST;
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
        const count = this.#itemPanel?.getItemCount() ?? 0;
        this.#countTag?.setText(String(count));
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Données, Tri, Filtres, Recherche & Sélection
    // =========================================================================

    /**
     * Charge un tableau de données dans l'explorateur et met à jour le compteur et les alertes.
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
        this.#itemPanel?.setItemsData(items);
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
        if (this.#searchInput && !NStr.equals(this.#searchInput.getValue(), query)) {
            this.#searchInput.setValue(query);
        }
        this.#itemPanel?.setSearchQuery(query);
        this.emit('searchchange', { frame: this, query: this.#itemPanel?.getSearchQuery() ?? '' });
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
        this.#itemPanel?.setSort(field, direction);
        return this;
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
        this.#itemPanel?.setFilters(filters);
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
        return this.#itemPanel?.getSelectedItems() ?? [];
    }

    /**
     * Sélectionne tous les éléments visibles.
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
        this.#itemPanel?.selectAll();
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
        this.#itemPanel?.clearSelection();
        return this;
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #attachPanelListeners(panel) {
        const onUpdate = () => {
            this.updateCounter();
            if (panel.getItemCount() === 0) {
                this.showAlert('Aucune donnée trouvée', 'NO_DATA');
            } else {
                this.hideAlert();
            }
        };
        const onSelection = (ev) => this.emit('selectionchange', { frame: this, ...ev });
        const onItemClick = (ev) => this.emit('itemclick', { frame: this, ...ev });
        const onItemOpen = (ev) => this.emit('itemopen', { frame: this, ...ev });
        const onSortChange = (ev) => this.emit('sortchange', { frame: this, ...ev });
        const onFilterChange = (ev) => this.emit('filterchange', { frame: this, ...ev });

        panel.on('updatedatalist', onUpdate);
        panel.on('selectionchange', onSelection);
        panel.on('itemclick', onItemClick);
        panel.on('itemopen', onItemOpen);
        panel.on('sortchange', onSortChange);
        panel.on('filterchange', onFilterChange);

        this.#panelCleanupFns.push(
            () => panel.off('updatedatalist', onUpdate),
            () => panel.off('selectionchange', onSelection),
            () => panel.off('itemclick', onItemClick),
            () => panel.off('itemopen', onItemOpen),
            () => panel.off('sortchange', onSortChange),
            () => panel.off('filterchange', onFilterChange)
        );
    }

    #detachPanelListeners() {
        for (const fn of this.#panelCleanupFns) {
            fn();
        }
        this.#panelCleanupFns = [];
    }

    #syncViewButtons() {
        const activeMode = this.getViewMode();
        for (const [mode, btn] of this.#viewButtons.entries()) {
            btn.toggleClass('n-explorerframe__view-btn--active', mode === activeMode);
        }
    }

    /**
     * Nettoie les écouteurs, popups et panneaux internes puis détruit la frame.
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
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        this.#sortPopup?.destroy();
        this.#filterPopup?.destroy();
        this.#itemPanel?.destroy();
        this.#viewButtons.clear();
        this.#datasetHistory = [];
        this.#currentDataset = null;
        this.#itemPanel = null;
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
