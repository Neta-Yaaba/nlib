/**
 * @file NExplorerItemPanel.js
 * @module @nlib/js-frontend/dom/components/items/NExplorerItemPanel
 * @description Panneau conteneur des éléments de l'explorateur héritant de `NRequestPanel`.
 * @see NRequestPanel
 * @see NItem
 * @see NCheckBox
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NImage } from '../../elements/NImage.js';
import { NCheckBox } from '../../elements/NCheckBox.js';
import { NRequestPanel } from '../panels/NRequestPanel.js';
import { NItem } from './NItem.js';

/**
 * @class NExplorerItemPanel
 * @extends NRequestPanel
 * @classdesc Conteneur gérant l'affichage, la disposition (`list`, `details`, `icons`, `grid`), la sélection simple/multiple, le tri et le filtrage local des éléments d'explorateur (`NItem` / `NExplorerItem`).
 *
 * @see NRequestPanel
 * @see NItem
 * @see NExplorerFrame
 *
 * @example <caption>Exemple 1 : Panneau en mode grille avec sélection multiple</caption>
 * const panel = new NExplorerItemPanel({
 *     viewMode: NExplorerItemPanel.VIEW_MODES.GRID,
 *     selectionMode: NExplorerItemPanel.SELECTION_MODES.MULTIPLE
 * });
 * panel.setItemsData([
 *     { ID: 1, TITRE: 'Document A', RESUME: 'PDF' },
 *     { ID: 2, TITRE: 'Document B', RESUME: 'Image' }
 * ]);
 *
 * @example <caption>Exemple 2 : Changer de mode d'affichage sans perdre la sélection</caption>
 * panel.selectItem(1);
 * panel.setViewMode(NExplorerItemPanel.VIEW_MODES.DETAILS);
 * console.log(panel.getSelectedIds()); // [1]
 */
export class NExplorerItemPanel extends NRequestPanel {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Modes d'affichage pris en charge par le panneau.
     * @type {{ LIST: 'list', DETAILS: 'details', ICONS: 'icons', GRID: 'grid' }}
     */
    static VIEW_MODES = Object.freeze({
        LIST: 'list',
        DETAILS: 'details',
        ICONS: 'icons',
        GRID: 'grid'
    });

    /**
     * Modes de sélection pris en charge par le panneau.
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

    #viewMode = NExplorerItemPanel.VIEW_MODES.LIST;
    #selectionMode = NExplorerItemPanel.SELECTION_MODES.MULTIPLE;
    #autoInit = true;
    #initialized = false;
    #initialViewMode = NExplorerItemPanel.VIEW_MODES.LIST;
    #initialSelectionMode = NExplorerItemPanel.SELECTION_MODES.MULTIPLE;
    #initialItems = null;
    #selectedIds = new Set();
    #rawData = [];
    #sortField = null;
    #sortDirection = 'asc';
    #filters = null;
    #searchQuery = '';
    #itemRenderer = null;
    #itemCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerItemPanel`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean} [options.autoInit=true] - Initialise la configuration et les éléments d'item par défaut dans `init()`. Passer `false` pour créer ses propres éléments.
     * @param {'list'|'details'|'icons'|'grid'} [options.viewMode='list'] - Mode d'affichage initial.
     * @param {'none'|'single'|'multiple'} [options.selectionMode='multiple'] - Mode de sélection initial.
     * @param {Function|null} [options.itemRenderer=null] - Fonction de personnalisation du rendu d'un élément `(item, data, panel) => void`.
     * @param {Array<Object>} [options.items] - Jeu de données initial.
     *
     * @example <caption>Exemple 1 : Instanciation par défaut</caption>
     * const panel = new NExplorerItemPanel();
     *
     * @example <caption>Exemple 2 : Instanciation sans éléments par défaut</caption>
     * const customPanel = new NExplorerItemPanel({ autoInit: false });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            autoInit = true,
            viewMode = NExplorerItemPanel.VIEW_MODES.LIST,
            selectionMode = NExplorerItemPanel.SELECTION_MODES.MULTIPLE,
            itemRenderer = null,
            items,
            itemClass = NItem,
            ...panelOpts
        } = opts;

        super({
            itemClass,
            ...panelOpts
        });

        this.addClass('n-exploreritempanel');
        this.#autoInit = Boolean(autoInit);
        this.#initialViewMode = viewMode;
        this.#initialSelectionMode = selectionMode;
        this.#initialItems = Array.isArray(items) ? [...items] : null;

        if (typeof itemRenderer === 'function') {
            this.setItemRenderer(itemRenderer);
        }

        queueMicrotask(() => {
            this.init();
        });
    }

    /**
     * Initialise le mode d'affichage, le mode de sélection et les données initiales lorsque `autoInit` est activé.
     * Peut être surchargée dans une sous-classe sans appeler `super.init()` pour construire une structure personnalisée.
     *
     * @protected
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * panel.init();
     *
     * @example <caption>Exemple 2 : Surcharge personnalisée</caption>
     * class CustomPanel extends NExplorerItemPanel {
     *     init() {
     *         this.addClass('custom-explorer-panel');
     *     }
     * }
     */
    init() {
        if (this.isDestroyed || this.#initialized || !this.#autoInit) {
            return;
        }
        this.#initialized = true;
        this.setViewMode(this.#initialViewMode);
        this.setSelectionMode(this.#initialSelectionMode);
        if (this.#initialItems && this.#rawData.length === 0) {
            this.setItemsData(this.#initialItems);
        }
        this.#initialItems = null;
    }

    #ensureInitialized() {
        if (!this.#initialized && this.#autoInit && this.init === NExplorerItemPanel.prototype.init) {
            this.init();
        }
    }

    // =========================================================================
    // Méthodes publiques — Modes d'affichage & Rendu
    // =========================================================================

    /**
     * Modifie le mode d'affichage (`list`, `details`, `icons`, `grid`) tout en conservant les données et la sélection.
     *
     * @param {'list'|'details'|'icons'|'grid'} [mode='list'] - Mode cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode grille</caption>
     * panel.setViewMode('grid');
     *
     * @example <caption>Exemple 2 : Passer en mode détails</caption>
     * panel.setViewMode(NExplorerItemPanel.VIEW_MODES.DETAILS);
     */
    setViewMode(mode = NExplorerItemPanel.VIEW_MODES.LIST) {
        const normalized = Object.values(NExplorerItemPanel.VIEW_MODES).includes(mode)
            ? mode
            : NExplorerItemPanel.VIEW_MODES.LIST;
        this.#viewMode = normalized;

        this.removeClass(
            'n-exploreritempanel--list',
            'n-exploreritempanel--details',
            'n-exploreritempanel--icons',
            'n-exploreritempanel--grid'
        );
        this.addClass(`n-exploreritempanel--${normalized}`);
        this.setAttr('data-view-mode', normalized);
        this.emit('viewmodechange', { panel: this, viewMode: normalized });
        return this;
    }

    /**
     * Retourne le mode d'affichage actif.
     *
     * @returns {'list'|'details'|'icons'|'grid'}
     *
     * @example <caption>Exemple 1 : Lire le mode actif</caption>
     * console.log(panel.getViewMode());
     *
     * @example <caption>Exemple 2 : Vérifier après changement</caption>
     * panel.setViewMode('icons');
     * console.log(panel.getViewMode()); // 'icons'
     */
    getViewMode() {
        this.#ensureInitialized();
        return this.#viewMode;
    }

    /**
     * Définit un moteur de rendu personnalisé pour chaque élément ajouté.
     *
     * @param {Function|null} renderer - Callback `(item, data, panel) => void`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Personnaliser le rendu</caption>
     * panel.setItemRenderer((item, data) => item.setText(data.name));
     *
     * @example <caption>Exemple 2 : Réinitialiser le rendu</caption>
     * panel.setItemRenderer(null);
     */
    setItemRenderer(renderer = null) {
        this.#itemRenderer = typeof renderer === 'function' ? renderer : null;
        return this;
    }

    /**
     * Retourne la fonction de rendu personnalisée courante ou `null`.
     *
     * @returns {Function|null}
     *
     * @example <caption>Exemple 1 : Lire le renderer</caption>
     * console.log(panel.getItemRenderer());
     *
     * @example <caption>Exemple 2 : Vérifier si défini</caption>
     * console.log(Boolean(panel.getItemRenderer()));
     */
    getItemRenderer() {
        return this.#itemRenderer;
    }

    // =========================================================================
    // Méthodes publiques — Sélection
    // =========================================================================

    /**
     * Définit le mode de sélection (`none`, `single`, `multiple`).
     *
     * @param {'none'|'single'|'multiple'} [mode='multiple'] - Mode de sélection.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la sélection simple</caption>
     * panel.setSelectionMode('single');
     *
     * @example <caption>Exemple 2 : Désactiver la sélection</caption>
     * panel.setSelectionMode('none');
     */
    setSelectionMode(mode = NExplorerItemPanel.SELECTION_MODES.MULTIPLE) {
        const normalized = Object.values(NExplorerItemPanel.SELECTION_MODES).includes(mode)
            ? mode
            : NExplorerItemPanel.SELECTION_MODES.MULTIPLE;
        this.#selectionMode = normalized;

        if (normalized === NExplorerItemPanel.SELECTION_MODES.NONE) {
            this.clearSelection();
        } else if (normalized === NExplorerItemPanel.SELECTION_MODES.SINGLE && this.#selectedIds.size > 1) {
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
     * console.log(panel.getSelectionMode());
     *
     * @example <caption>Exemple 2 : Vérifier la sélection multiple</caption>
     * console.log(panel.getSelectionMode() === 'multiple');
     */
    getSelectionMode() {
        return this.#selectionMode;
    }

    /**
     * Sélectionne ou désélectionne un élément par son instance ou son identifiant.
     *
     * @param {NItem|string|number} itemOrId - Élément ou identifiant métier.
     * @param {boolean} [selected=true] - `true` pour sélectionner, `false` pour désélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner par identifiant</caption>
     * panel.selectItem(1);
     *
     * @example <caption>Exemple 2 : Désélectionner</caption>
     * panel.selectItem(1, false);
     */
    selectItem(itemOrId, selected = true) {
        this.#ensureInitialized();
        if (this.#selectionMode === NExplorerItemPanel.SELECTION_MODES.NONE) {
            return this;
        }
        const id = this.#resolveItemId(itemOrId);
        if (id === null || id === undefined) {
            return this;
        }

        if (selected) {
            if (this.#selectionMode === NExplorerItemPanel.SELECTION_MODES.SINGLE) {
                this.#selectedIds.clear();
            }
            this.#selectedIds.add(id);
        } else {
            this.#selectedIds.delete(id);
        }

        this.#syncSelectionUI();
        this.emit('selectionchange', {
            panel: this,
            selectedIds: this.getSelectedIds(),
            selectedItems: this.getSelectedItems()
        });
        return this;
    }

    /**
     * Bascule l'état de sélection d'un élément.
     *
     * @param {NItem|string|number} itemOrId - Élément ou identifiant métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer la sélection</caption>
     * panel.toggleItemSelection(1);
     *
     * @example <caption>Exemple 2 : Basculer deux fois</caption>
     * panel.toggleItemSelection(1).toggleItemSelection(1);
     */
    toggleItemSelection(itemOrId) {
        const id = this.#resolveItemId(itemOrId);
        if (id === null || id === undefined) return this;
        return this.selectItem(id, !this.#selectedIds.has(id));
    }

    /**
     * Sélectionne tous les éléments visibles (en mode `multiple`).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Tout sélectionner</caption>
     * panel.selectAll();
     *
     * @example <caption>Exemple 2 : Vérifier le nombre sélectionné</caption>
     * panel.selectAll();
     * console.log(panel.getSelectedIds().length);
     */
    selectAll() {
        if (this.#selectionMode !== NExplorerItemPanel.SELECTION_MODES.MULTIPLE) {
            return this;
        }
        this.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            if (id !== null && id !== undefined) {
                this.#selectedIds.add(id);
            }
            return false;
        });
        this.#syncSelectionUI();
        this.emit('selectionchange', {
            panel: this,
            selectedIds: this.getSelectedIds(),
            selectedItems: this.getSelectedItems()
        });
        return this;
    }

    /**
     * Efface toute sélection en cours.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Tout désélectionner</caption>
     * panel.clearSelection();
     *
     * @example <caption>Exemple 2 : Vérifier la liste vide</caption>
     * panel.clearSelection();
     * console.log(panel.getSelectedIds()); // []
     */
    clearSelection() {
        if (this.#selectedIds.size === 0) return this;
        this.#selectedIds.clear();
        this.#syncSelectionUI();
        this.emit('selectionchange', {
            panel: this,
            selectedIds: [],
            selectedItems: []
        });
        return this;
    }

    /**
     * Indique si un élément ou identifiant est actuellement sélectionné.
     *
     * @param {NItem|string|number} itemOrId - Élément ou identifiant.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester par identifiant</caption>
     * console.log(panel.isItemSelected(1));
     *
     * @example <caption>Exemple 2 : Tester après sélection</caption>
     * panel.selectItem(1);
     * console.log(panel.isItemSelected(1)); // true
     */
    isItemSelected(itemOrId) {
        const id = this.#resolveItemId(itemOrId);
        return id !== null && id !== undefined && this.#selectedIds.has(id);
    }

    /**
     * Retourne la liste des identifiants sélectionnés.
     *
     * @returns {Array<string|number>}
     *
     * @example <caption>Exemple 1 : Lire les identifiants sélectionnés</caption>
     * console.log(panel.getSelectedIds());
     *
     * @example <caption>Exemple 2 : Compter les sélections</caption>
     * console.log(panel.getSelectedIds().length);
     */
    getSelectedIds() {
        return Array.from(this.#selectedIds);
    }

    /**
     * Retourne les instances `NItem` actuellement sélectionnées.
     *
     * @returns {NItem[]}
     *
     * @example <caption>Exemple 1 : Lire les éléments sélectionnés</caption>
     * const selected = panel.getSelectedItems();
     *
     * @example <caption>Exemple 2 : Extraire leurs données</caption>
     * const payloads = panel.getSelectedItems().map((it) => it.getData());
     */
    getSelectedItems() {
        const selected = [];
        this.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            if (id !== null && id !== undefined && this.#selectedIds.has(id)) {
                selected.push(item);
            }
            return false;
        });
        return selected;
    }

    // =========================================================================
    // Méthodes publiques — Données, Tri, Filtrage & Recherche
    // =========================================================================

    /**
     * Définit le jeu de données complet et applique recherche, filtrage et tri.
     *
     * @param {Array<Object>} [items=[]] - Tableau d'enregistrements.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger des données</caption>
     * panel.setItemsData([{ ID: 1, TITRE: 'Alpha' }, { ID: 2, TITRE: 'Bêta' }]);
     *
     * @example <caption>Exemple 2 : Vider les données</caption>
     * panel.setItemsData([]);
     */
    setItemsData(items = []) {
        this.#ensureInitialized();
        this.#rawData = Array.isArray(items) ? [...items] : [];
        return this.refreshView();
    }

    /**
     * Retourne le jeu de données brut (avant filtrage).
     *
     * @returns {Array<Object>}
     *
     * @example <caption>Exemple 1 : Lire les données brutes</caption>
     * console.log(panel.getItemsData().length);
     *
     * @example <caption>Exemple 2 : Inspecter le premier enregistrement</caption>
     * console.log(panel.getItemsData()[0]);
     */
    getItemsData() {
        this.#ensureInitialized();
        return [...this.#rawData];
    }

    /**
     * Configure le tri des éléments et rafraîchit la vue.
     *
     * @param {string|null} field - Champ de tri (ou `null` pour désactiver).
     * @param {'asc'|'desc'} [direction='asc'] - Sens du tri.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Trier par titre croissant</caption>
     * panel.setSort('TITRE', 'asc');
     *
     * @example <caption>Exemple 2 : Trier par date décroissante</caption>
     * panel.setSort('createdAt', 'desc');
     */
    setSort(field = null, direction = 'asc') {
        this.#sortField = field || null;
        this.#sortDirection = NStr.equals(direction, 'desc', { caseSensitive: false }) ? 'desc' : 'asc';
        this.refreshView();
        this.emit('sortchange', { panel: this, field: this.#sortField, direction: this.#sortDirection });
        return this;
    }

    /**
     * Retourne la configuration de tri courante.
     *
     * @returns {{ field: string|null, direction: 'asc'|'desc' }}
     *
     * @example <caption>Exemple 1 : Lire le tri actif</caption>
     * console.log(panel.getSort());
     *
     * @example <caption>Exemple 2 : Lire le sens de tri</caption>
     * console.log(panel.getSort().direction);
     */
    getSort() {
        return { field: this.#sortField, direction: this.#sortDirection };
    }

    /**
     * Définit un filtre (objet clé-valeur ou prédicat `(itemData) => boolean`) et rafraîchit la vue.
     *
     * @param {Object|Function|null} filters - Critères de filtrage.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Filtrer par propriété</caption>
     * panel.setFilters({ type: 'folder' });
     *
     * @example <caption>Exemple 2 : Filtrer par prédicat</caption>
     * panel.setFilters((row) => row.size > 100);
     */
    setFilters(filters = null) {
        this.#filters = filters;
        this.refreshView();
        this.emit('filterchange', { panel: this, filters });
        return this;
    }

    /**
     * Retourne les critères de filtrage actifs.
     *
     * @returns {Object|Function|null}
     *
     * @example <caption>Exemple 1 : Lire les filtres</caption>
     * console.log(panel.getFilters());
     *
     * @example <caption>Exemple 2 : Vérifier si un filtre est actif</caption>
     * console.log(Boolean(panel.getFilters()));
     */
    getFilters() {
        return this.#filters;
    }

    /**
     * Définit la requête de recherche locale et rafraîchit la vue.
     *
     * @param {string} [query=''] - Texte recherché.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rechercher un mot-clé</caption>
     * panel.setSearchQuery('rapport');
     *
     * @example <caption>Exemple 2 : Réinitialiser la recherche</caption>
     * panel.setSearchQuery('');
     */
    setSearchQuery(query = '') {
        this.#searchQuery = NStr.isString(query) ? NStr.trim(query) : String(query ?? '');
        return this.refreshView();
    }

    /**
     * Retourne la requête de recherche courante.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la recherche</caption>
     * console.log(panel.getSearchQuery());
     *
     * @example <caption>Exemple 2 : Vérifier après setSearchQuery</caption>
     * panel.setSearchQuery('abc');
     * console.log(panel.getSearchQuery()); // 'abc'
     */
    getSearchQuery() {
        return this.#searchQuery;
    }

    /**
     * Retourne le nombre d'éléments actuellement rendus dans le panneau.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Compter les éléments</caption>
     * console.log(panel.getItemCount());
     *
     * @example <caption>Exemple 2 : Vérifier un panneau vide</caption>
     * console.log(new NExplorerItemPanel().getItemCount()); // 0
     */
    getItemCount() {
        this.#ensureInitialized();
        return super.getItemCount();
    }

    /**
     * Recalcule la liste filtrée/triée à partir de `getItemsData()` et met à jour le panneau en conservant la sélection.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir après modification</caption>
     * panel.refreshView();
     *
     * @example <caption>Exemple 2 : Chaîner</caption>
     * panel.setSort('id', 'desc').refreshView();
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

        this.#cleanupItemListeners();
        this.setDataList(list);
        this.#syncSelectionUI();
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Gestion des items
    // =========================================================================

    /**
     * Instancie et configure un élément de l'explorateur à partir de `data`.
     *
     * @param {Object} data - Données de l'élément.
     * @returns {NItem|null}
     *
     * @example <caption>Exemple 1 : Ajouter un élément</caption>
     * const item = panel.addItem({ ID: 10, TITRE: 'Dossier' });
     *
     * @example <caption>Exemple 2 : Vérifier la sélection conservée</caption>
     * panel.selectItem(10);
     * const item = panel.addItem({ ID: 10, TITRE: 'Dossier' });
     */
    addItem(data) {
        const item = super.addItem(data);
        if (!item) return null;

        item.addClass('n-exploreritem');
        const id = this.#resolveItemId(item);
        const isSelected = id !== null && id !== undefined && this.#selectedIds.has(id);
        item.toggleClass('n-exploreritem--selected', isSelected);

        if (this.#itemRenderer) {
            this.#itemRenderer(item, data, this);
        } else if (this.#autoInit) {
            this.#applyDefaultItemView(item, data, isSelected);
        }

        const onClick = (ev) => {
            if (this.#selectionMode !== NExplorerItemPanel.SELECTION_MODES.NONE) {
                if (this.#selectionMode === NExplorerItemPanel.SELECTION_MODES.MULTIPLE && (ev?.ctrlKey || ev?.metaKey)) {
                    this.toggleItemSelection(item);
                } else {
                    this.selectItem(item, true);
                }
            }
            this.emit('itemclick', { panel: this, item, data, event: ev });
        };

        const onDblClick = (ev) => {
            this.emit('itemopen', { panel: this, item, data, event: ev });
        };

        item.on('click', onClick);
        item.on('dblclick', onDblClick);
        this.#itemCleanupFns.push(
            () => item.off('click', onClick),
            () => item.off('dblclick', onDblClick)
        );

        return item;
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
            return itemOrId[this.getPrimaryKey()] ?? itemOrId.id ?? itemOrId.ID ?? null;
        }
        return itemOrId;
    }

    #applyDefaultItemView(item, data, isSelected) {
        if (!NJson.isPlainObject(data)) return;
        const hasCustomChildren = item.element && item.element.children.length > 0;
        if (hasCustomChildren) return;

        const check = new NCheckBox({
            classes: ['n-exploreritem__check'],
            checked: isSelected
        });
        if (this.#selectionMode === NExplorerItemPanel.SELECTION_MODES.NONE) {
            check.hide();
        }
        const onCheckClick = (ev) => {
            ev?.stopPropagation?.();
        };
        const onCheckChange = () => {
            this.selectItem(item, check.isChecked());
        };
        check.on('click', onCheckClick);
        check.on('change', onCheckChange);
        this.#itemCleanupFns.push(
            () => check.off('click', onCheckClick),
            () => check.off('change', onCheckChange)
        );

        const imgSrc = data.IMAGE ?? data.image ?? data.avatar ?? data.icon ?? '';
        const thumb = new NImage({
            src: imgSrc,
            classes: ['n-exploreritem__thumb']
        });
        if (!imgSrc) {
            thumb.hide();
        }

        const content = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__content']
        });
        const title = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__title'],
            text: String(data.TITRE ?? data.title ?? data.name ?? data.NOM ?? data.label ?? item.getItemId() ?? '')
        });
        const summary = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__summary'],
            text: String(data.RESUME ?? data.subtitle ?? data.description ?? '')
        });
        if (NStr.isEmpty(summary.text)) {
            summary.hide();
        }
        content.append(title, summary);

        item.append(check, thumb, content);
        item.__explorerCheck = check;
    }

    #syncSelectionUI() {
        this.forEachItem((item) => {
            const id = this.#resolveItemId(item);
            const selected = id !== null && id !== undefined && this.#selectedIds.has(id);
            item.toggleClass('n-exploreritem--selected', selected);
            if (typeof item.setChecked === 'function') {
                item.setChecked(selected);
            } else if (item.__explorerCheck) {
                item.__explorerCheck.setChecked(selected);
                if (this.#selectionMode === NExplorerItemPanel.SELECTION_MODES.NONE) {
                    item.__explorerCheck.hide();
                } else {
                    item.__explorerCheck.show();
                }
            }
            return false;
        });
    }

    #cleanupItemListeners() {
        for (const fn of this.#itemCleanupFns) {
            fn();
        }
        this.#itemCleanupFns = [];
    }

    /**
     * Nettoie les écouteurs et références puis détruit le panneau.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le panneau</caption>
     * panel.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * panel.destroy();
     * console.log(panel.isDestroyed); // true
     */
    destroy() {
        this.#cleanupItemListeners();
        this.#selectedIds.clear();
        this.#rawData = [];
        this.#filters = null;
        this.#itemRenderer = null;
        super.destroy();
    }
}

export default NExplorerItemPanel;
