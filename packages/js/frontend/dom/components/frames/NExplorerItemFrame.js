/**
 * @file NExplorerItemFrame.js
 * @module @nlib/js-frontend/dom/components/frames/NExplorerItemFrame
 * @description Frame dédiée à l'affichage détaillé d'un élément de l'explorateur héritant de `NFrame`.
 * @see NFrame
 * @see NExplorerItemDetail
 */

import { NJson } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';
import { NExplorerItemDetail } from '../items/NExplorerItemDetail.js';
import { NFrame } from './NFrame.js';

/**
 * @class NExplorerItemFrame
 * @extends NFrame
 * @classdesc Vue dédiée présentant un élément individuel de l'explorateur avec navigation entre éléments.
 *
 * @see NFrame
 * @see NExplorerItemDetail
 * @see NExplorerFrame
 *
 * @example <caption>Exemple 1 : Afficher un élément unique</caption>
 * const itemFrame = NExplorerItemFrame.create({ title: 'Détail' });
 * itemFrame.setItem({ id: 1, title: 'Contrat', status: 'Signé' });
 *
 * @example <caption>Exemple 2 : Navigation entre éléments</caption>
 * const itemFrame = NExplorerItemFrame.create();
 * itemFrame.setItems([{ id: 1, title: 'Un' }, { id: 2, title: 'Deux' }], 0);
 * itemFrame.nextItem();
 *
 * @example <caption>Exemple 3 : Écouter la fermeture de la vue</caption>
 * itemFrame.on('close', () => console.log('Fermée'));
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
     * Crée une instance brute de `NExplorerItemFrame` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation avec un élément</caption>
     * const frame = NExplorerItemFrame.create();
     * frame.setItem({ id: 10, title: 'Article' });
     *
     * @example <caption>Exemple 2 : Instanciation avec collection navigable</caption>
     * const frame = NExplorerItemFrame.create();
     * frame.setItems([{ id: 1, title: 'A' }, { id: 2, title: 'B' }], 0);
     */
    constructor() {
        super();
    }

    /**
     * Initialise la structure DOM et le panneau de détail de la frame.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const itemFrame = NExplorerItemFrame.create({ title: 'Détail' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomItemFrame extends NExplorerItemFrame {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        super.init(opts);

        this.addClass('n-exploreritemframe');

        if (this.#wrapperTag) {
            return;
        }

        this.#wrapperTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemframe__wrapper']
        });
        this.append(this.#wrapperTag);

        this.#headerTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemframe__header']
        });
        this.#wrapperTag.append(this.#headerTag);

        this.#backButton = NButton.create({
            classes: ['n-exploreritemframe__back-btn'],
            text: '← Retour'
        });
        const onBack = () => this.close();
        this.#backButton.on('click', onBack);
        this.#cleanupFns.push(() => this.#backButton?.off('click', onBack));
        this.#headerTag.append(this.#backButton);

        this.#titleTag = NTag.create({
            tagName: 'h1',
            classes: ['n-exploreritemframe__title'],
            text: this.getTitle() || ''
        });
        this.#headerTag.append(this.#titleTag);

        this.#navTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemframe__nav']
        });
        this.#prevButton = NButton.create({
            classes: ['n-exploreritemframe__prev-btn'],
            text: '← Précédent'
        });
        this.#nextButton = NButton.create({
            classes: ['n-exploreritemframe__next-btn'],
            text: 'Suivant →'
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

        this.#detailPanel = NExplorerItemDetail.create({
            classes: ['n-exploreritemframe__detail']
        });
        this.#wrapperTag.append(this.#detailPanel);

        this.initAlert(this.#wrapperTag);
        this.#syncNavButtons();
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs & Données
    // =========================================================================

    /**
     * Retourne l'instance `NExplorerItemDetail` contenue dans la frame.
     *
     * @returns {NExplorerItemDetail|null}
     *
     * @example <caption>Exemple 1 : Accéder au panneau de détail</caption>
     * const detail = itemFrame.getItem();
     *
     * @example <caption>Exemple 2 : Accéder au NExplorerItemDetail</caption>
     * itemFrame.getItem()?.setData({ id: 1, title: 'Nom' });
     */
    getItem() {
        return this.#detailPanel;
    }

    /**
     * Alias explicite de `getItem()` retournant le panneau de détail `NExplorerItemDetail`.
     *
     * @returns {NExplorerItemDetail|null}
     *
     * @example <caption>Exemple 1 : Accéder au détail</caption>
     * const detailPanel = itemFrame.getDetailPanel();
     *
     * @example <caption>Exemple 2 : Vérifier le type</caption>
     * console.log(itemFrame.getDetailPanel() instanceof NExplorerItemDetail); // true
     */
    getDetailPanel() {
        return this.#detailPanel;
    }

    /**
     * Définit l'élément affiché dans `NExplorerItemDetail`.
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
        if (#titleTag in this && this.#titleTag) {
            this.#titleTag.setText(title || '');
        }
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
     * @example <caption>Exemple 2 : —0couter l'événement close</caption>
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

    /**
     * Crée et initialise une nouvelle instance `NExplorerItemFrame`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NExplorerItemFrame|null} Instance initialisée ou `null`.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const itemFrame = NExplorerItemFrame.create({ title: 'Détail' });
     *
     * @example <caption>Exemple 2 : Création avec nom de balise</caption>
     * const itemFrame = NExplorerItemFrame.create('section');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NExplorerItemFrame;
