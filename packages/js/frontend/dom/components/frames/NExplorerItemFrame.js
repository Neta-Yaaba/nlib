/**
 * @file NExplorerItemFrame.js
 * @module @nlib/js-frontend/dom/components/frames/NExplorerItemFrame
 * @description Frame dédiée à l'affichage détaillé d'un élément de l'explorateur héritant de `NFrame`.
 * @see NFrame
 * @see NExplorerItemDetailPanel
 */

import { NJson } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NExplorerItemDetailPanel } from '../items/NExplorerItemDetailPanel.js';
import { NFrame } from './NFrame.js';

/**
 * @class NExplorerItemFrame
 * @extends NFrame
 * @classdesc Vue dédiée présentant un élément individuel de l'explorateur via `NExplorerItemDetailPanel`, avec navigation précédent/suivant et personnalisation de l'affichage.
 *
 * @see NFrame
 * @see NExplorerItemDetailPanel
 * @see NExplorerFrame
 *
 * @example <caption>Exemple 1 : Afficher un élément unique</caption>
 * const itemFrame = new NExplorerItemFrame({
 *     title: 'Détail',
 *     item: { id: 1, title: 'Contrat', status: 'Signé' }
 * });
 *
 * @example <caption>Exemple 2 : Navigation entre éléments</caption>
 * const itemFrame = new NExplorerItemFrame({
 *     items: [{ id: 1, title: 'Un' }, { id: 2, title: 'Deux' }],
 *     currentIndex: 0
 * });
 * itemFrame.nextItem();
 */
export class NExplorerItemFrame extends NFrame {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #wrapperTag = null;
    #headerTag = null;
    #backButton = null;
    #titleTag = null;
    #navTag = null;
    #prevButton = null;
    #nextButton = null;
    #detailPanel = null;
    #items = [];
    #currentIndex = -1;
    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerItemFrame`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {Object|null} [options.item=null] - Élément initial à afficher.
     * @param {Array<Object>} [options.items] - Collection d'éléments pour la navigation précédent/suivant.
     * @param {number} [options.currentIndex=0] - Index initial dans `options.items`.
     * @param {Object} [options.detailOptions] - Options transmises à `NExplorerItemDetailPanel`.
     * @param {boolean} [options.showNavigation=true] - Affiche les boutons Précédent / Suivant.
     * @param {boolean} [options.showBackButton=true] - Affiche le bouton Retour.
     *
     * @example <caption>Exemple 1 : Instanciation avec un élément</caption>
     * const frame = new NExplorerItemFrame({ item: { id: 10, title: 'Article' } });
     *
     * @example <caption>Exemple 2 : Instanciation avec collection navigable</caption>
     * const frame = new NExplorerItemFrame({
     *     items: [{ id: 1, title: 'A' }, { id: 2, title: 'B' }],
     *     currentIndex: 0
     * });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            item = null,
            items,
            currentIndex = 0,
            detailOptions = {},
            showNavigation = true,
            showBackButton = true,
            ...frameOpts
        } = opts;

        super(frameOpts);

        this.addClass('n-exploreritemframe');

        this.#wrapperTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemframe__wrapper']
        });
        this.append(this.#wrapperTag);

        this.#headerTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemframe__header']
        });
        this.#wrapperTag.append(this.#headerTag);

        if (showBackButton) {
            this.#backButton = new NButton({
                classes: ['n-exploreritemframe__back-btn'],
                text: '← Retour'
            });
            const onBack = () => this.close();
            this.#backButton.on('click', onBack);
            this.#cleanupFns.push(() => this.#backButton?.off('click', onBack));
            this.#headerTag.append(this.#backButton);
        }

        this.#titleTag = new NTag({
            tagName: 'h1',
            classes: ['n-exploreritemframe__title'],
            text: this.getTitle() || ''
        });
        this.#headerTag.append(this.#titleTag);

        if (showNavigation) {
            this.#navTag = new NTag({
                tagName: 'div',
                classes: ['n-exploreritemframe__nav']
            });
            this.#prevButton = new NButton({
                classes: ['n-exploreritemframe__prev-btn'],
                text: '◀ Précédent'
            });
            this.#nextButton = new NButton({
                classes: ['n-exploreritemframe__next-btn'],
                text: 'Suivant ▶'
            });
            const onPrev = () => this.previousItem();
            const onNext = () => this.nextItem();
            this.#prevButton.on('click', onPrev);
            this.#nextButton.on('click', onNext);
            this.#cleanupFns.push(
                () => this.#prevButton?.off('click', onPrev),
                () => this.#nextButton?.off('click', onNext)
            );
            this.#navTag.append(this.#prevButton, this.#nextButton);
            this.#headerTag.append(this.#navTag);
        }

        this.#detailPanel = new NExplorerItemDetailPanel({
            classes: ['n-exploreritemframe__detail'],
            ...detailOptions
        });
        this.#wrapperTag.append(this.#detailPanel);

        this.initAlert(this.#wrapperTag);

        if (Array.isArray(items) && items.length > 0) {
            this.setItems(items, currentIndex);
        } else if (item !== null && item !== undefined) {
            this.setItem(item);
        } else {
            this.#syncNavButtons();
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs & Données
    // =========================================================================

    /**
     * Retourne l'instance `NExplorerItemDetailPanel` contenue dans la frame.
     *
     * @returns {NExplorerItemDetailPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau de détail</caption>
     * const detail = itemFrame.getItem();
     *
     * @example <caption>Exemple 2 : Configurer des champs personnalisés</caption>
     * itemFrame.getItem()?.setFields([{ key: 'title', label: 'Nom' }]);
     */
    getItem() {
        return this.#detailPanel;
    }

    /**
     * Alias explicite de `getItem()` retournant le panneau de détail `NExplorerItemDetailPanel`.
     *
     * @returns {NExplorerItemDetailPanel|null}
     *
     * @example <caption>Exemple 1 : Accéder au détail</caption>
     * const detailPanel = itemFrame.getDetailPanel();
     *
     * @example <caption>Exemple 2 : Vérifier le type</caption>
     * console.log(itemFrame.getDetailPanel() instanceof NExplorerItemDetailPanel); // true
     */
    getDetailPanel() {
        return this.#detailPanel;
    }

    /**
     * Définit l'élément affiché dans `NExplorerItemDetailPanel`.
     *
     * @param {Object|null} itemData - Données de l'élément (ou instance `NItem`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher un enregistrement</caption>
     * itemFrame.setItem({ id: 3, title: 'Produit C' });
     *
     * @example <caption>Exemple 2 : Effacer l'élément</caption>
     * itemFrame.setItem(null);
     */
    setItem(itemData) {
        const data = itemData && typeof itemData.getData === 'function'
            ? itemData.getData()
            : itemData;
        this.#detailPanel?.setData(data ?? null);
        if (NJson.isPlainObject(data)) {
            const title = data.TITRE ?? data.title ?? data.name ?? data.NOM ?? data.label;
            if (title) {
                this.setTitle(String(title));
            }
        }
        this.#syncNavButtons();
        this.emit('itemchange', { frame: this, item: data ?? null, index: this.#currentIndex });
        return this;
    }

    /**
     * Définit la collection d'éléments navigable et affiche celui à `index`.
     *
     * @param {Array<Object>} [items=[]] - Liste des éléments.
     * @param {number} [index=0] - Index de l'élément actif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une collection navigable</caption>
     * itemFrame.setItems([{ id: 1, title: 'Un' }, { id: 2, title: 'Deux' }], 1);
     *
     * @example <caption>Exemple 2 : Réinitialiser la collection</caption>
     * itemFrame.setItems([]);
     */
    setItems(items = [], index = 0) {
        this.#items = Array.isArray(items) ? [...items] : [];
        if (this.#items.length === 0) {
            this.#currentIndex = -1;
            return this.setItem(null);
        }
        const safeIdx = Math.max(0, Math.min(this.#items.length - 1, Number(index) || 0));
        this.#currentIndex = safeIdx;
        return this.setItem(this.#items[safeIdx]);
    }

    /**
     * Configure une fonction de rendu personnalisée sur le `NExplorerItemDetailPanel` interne.
     *
     * @param {Function|null} renderer - Fonction `(data, detailPanel) => void`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Personnaliser l'affichage</caption>
     * itemFrame.setDetailRenderer((data, detail) => detail.addLineText('Code', data.code));
     *
     * @example <caption>Exemple 2 : Revenir au rendu par défaut</caption>
     * itemFrame.setDetailRenderer(null);
     */
    setDetailRenderer(renderer = null) {
        this.#detailPanel?.setRenderer(renderer);
        return this;
    }

    /**
     * Configure le schéma de champs affiché par `NExplorerItemDetailPanel`.
     *
     * @param {Array<Object>|null} fields - Liste des champs.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir les champs visibles</caption>
     * itemFrame.setDetailFields([{ key: 'title', label: 'Titre' }]);
     *
     * @example <caption>Exemple 2 : Afficher tous les champs</caption>
     * itemFrame.setDetailFields(null);
     */
    setDetailFields(fields = null) {
        this.#detailPanel?.setFields(fields);
        return this;
    }

    /**
     * Met à jour le titre de la frame et celui affiché dans l'en-tête.
     *
     * @param {string} title - Nouveau titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le titre</caption>
     * itemFrame.setTitle('Fiche détaillée');
     *
     * @example <caption>Exemple 2 : Lire le titre</caption>
     * console.log(itemFrame.getTitle());
     */
    setTitle(title) {
        super.setTitle(title);
        this.#titleTag?.setText(title || '');
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Navigation & Cycle de vie
    // =========================================================================

    /**
     * Indique s'il existe un élément précédent dans la collection.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si un élément précédent existe</caption>
     * console.log(itemFrame.hasPrevious());
     *
     * @example <caption>Exemple 2 : Sur le premier élément</caption>
     * itemFrame.setItems([{ id: 1 }, { id: 2 }], 0);
     * console.log(itemFrame.hasPrevious()); // false
     */
    hasPrevious() {
        return this.#currentIndex > 0;
    }

    /**
     * Indique s'il existe un élément suivant dans la collection.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si un élément suivant existe</caption>
     * console.log(itemFrame.hasNext());
     *
     * @example <caption>Exemple 2 : Sur le premier élément d'une liste de deux</caption>
     * itemFrame.setItems([{ id: 1 }, { id: 2 }], 0);
     * console.log(itemFrame.hasNext()); // true
     */
    hasNext() {
        return this.#currentIndex >= 0 && this.#currentIndex < this.#items.length - 1;
    }

    /**
     * Affiche l'élément précédent dans la collection si disponible.
     *
     * @returns {boolean} `true` si la navigation a réussi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Passer à l'élément précédent</caption>
     * itemFrame.previousItem();
     *
     * @example <caption>Exemple 2 : Tester en début de liste</caption>
     * console.log(itemFrame.previousItem()); // false
     */
    previousItem() {
        if (!this.hasPrevious()) return false;
        this.#currentIndex -= 1;
        this.setItem(this.#items[this.#currentIndex]);
        return true;
    }

    /**
     * Affiche l'élément suivant dans la collection si disponible.
     *
     * @returns {boolean} `true` si la navigation a réussi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Passer à l'élément suivant</caption>
     * itemFrame.nextItem();
     *
     * @example <caption>Exemple 2 : Tester en fin de liste</caption>
     * itemFrame.setItems([{ id: 1 }], 0);
     * console.log(itemFrame.nextItem()); // false
     */
    nextItem() {
        if (!this.hasNext()) return false;
        this.#currentIndex += 1;
        this.setItem(this.#items[this.#currentIndex]);
        return true;
    }

    /**
     * Hook d'activation lors de la navigation `NWindow` : charge `postData.item` ou `postData.items`.
     *
     * @param {Object} [params={}] - Paramètres de navigation.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activation avec un élément</caption>
     * itemFrame.onActivate({ postData: { item: { id: 5, title: 'Note' } } });
     *
     * @example <caption>Exemple 2 : Activation avec collection et index</caption>
     * itemFrame.onActivate({ postData: { items: [{ id: 1 }, { id: 2 }], index: 1 } });
     */
    onActivate(params = {}) {
        super.onActivate(params);
        const postData = params?.postData;
        if (postData && typeof postData === 'object' && !params.isBack) {
            if (Array.isArray(postData.items)) {
                this.setItems(postData.items, postData.index ?? 0);
            } else if (postData.item !== undefined) {
                this.setItem(postData.item);
            }
        }
        return this;
    }

    /**
     * Ferme la frame (revient en arrière dans `NWindow` ou masque la frame) et émet `close`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Fermer la vue de détail</caption>
     * itemFrame.close();
     *
     * @example <caption>Exemple 2 : Écouter l'événement close</caption>
     * itemFrame.on('close', () => console.log('Fermé'));
     */
    close() {
        this.emit('close', { frame: this });
        const win = this.getWindow();
        if (win && typeof win.back === 'function' && win.getCurrentFrame?.() === this) {
            win.back();
        } else {
            this.hide();
        }
        return this;
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #syncNavButtons() {
        this.#prevButton?.setDisabled(!this.hasPrevious());
        this.#nextButton?.setDisabled(!this.hasNext());
    }

    /**
     * Nettoie les écouteurs et détruit le panneau de détail puis la frame.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire la frame</caption>
     * itemFrame.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * itemFrame.destroy();
     * console.log(itemFrame.isDestroyed); // true
     */
    destroy() {
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        this.#detailPanel?.destroy();
        this.#items = [];
        this.#detailPanel = null;
        this.#prevButton = null;
        this.#nextButton = null;
        this.#navTag = null;
        this.#backButton = null;
        this.#titleTag = null;
        this.#headerTag = null;
        this.#wrapperTag = null;
        super.destroy();
    }
}

export default NExplorerItemFrame;
