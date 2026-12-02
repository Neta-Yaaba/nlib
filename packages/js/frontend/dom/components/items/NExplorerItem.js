/**
 * @file NExplorerItem.js
 * @module @nlib/js-frontend/dom/components/items/NExplorerItem
 * @description �0lément individuel de l'explorateur héritant de `NItem`.
 * @see NItem
 * @see NCheckBox
 * @see NImage
 * @see NRequestPanel
 * @see NExplorerFrame
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NImage } from '../../elements/NImage.js';
import { NCheckBox } from '../../elements/NCheckBox.js';
import { NItem } from './NItem.js';

/**
 * @class NExplorerItem
 * @extends NItem
 * @classdesc Représente un élément affichable dans le `NRequestPanel` de `NExplorerFrame` (case de sélection, vignette `NImage`, titre, résumé et identifiant), avec initialisation optionnelle via `init()`.
 *
 * @see NItem
 * @see NExplorerFrame
 *
 * @example <caption>Exemple 1 : Créer un item d'explorateur avec données</caption>
 * const item = new NExplorerItem({
 *     data: { ID: 1, TITRE: 'Rapport.pdf', RESUME: '240 Ko' }
 * });
 *
 * @example <caption>Exemple 2 : Sous-classe avec structure personnalisée sans éléments par défaut</caption>
 * class CustomExplorerItem extends NExplorerItem {
 *     init() {
 *         this.setText(this.getData()?.name || '');
 *     }
 * }
 */
export class NExplorerItem extends NItem {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #autoInit = true;
    #initialized = false;
    #checkable = true;
    #initialChecked = false;
    #renderer = null;

    #checkTag = null;
    #imageTag = null;
    #contentTag = null;
    #titleTag = null;
    #summaryTag = null;
    #idTag = null;

    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerItem`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean} [options.autoInit=true] - Initialise les éléments DOM par défaut dans `init()`. Passer `false` pour créer ses propres éléments.
     * @param {boolean} [options.checkable=true] - Affiche la case de sélection `NCheckBox`.
     * @param {boolean} [options.checked=false] - �0tat coché initial.
     * @param {Function|null} [options.renderer=null] - Fonction de rendu personnalisée `(data, item) => void`.
     *
     * @example <caption>Exemple 1 : Instanciation par défaut</caption>
     * const item = new NExplorerItem({ data: { id: 1, title: 'Dossier' } });
     *
     * @example <caption>Exemple 2 : Instanciation sans éléments par défaut</caption>
     * const customItem = new NExplorerItem({ autoInit: false });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            autoInit = true,
            checkable = true,
            checked = false,
            renderer = null,
            tagName = 'div',
            ...itemOpts
        } = opts;

        super({
            tagName,
            autoUpdate: true,
            ...itemOpts
        });

        this.addClass('n-exploreritem', 'n-exploreritempanel');
        this.#autoInit = Boolean(autoInit);
        this.#checkable = Boolean(checkable);
        this.#initialChecked = Boolean(checked);

        if (typeof renderer === 'function') {
            this.setRenderer(renderer);
        }
        if (this.#initialChecked) {
            this.setSelected(true);
        }
    }

    // =========================================================================
    // Initialisation
    // =========================================================================

    /**
     * Initialise les éléments DOM par défaut (`check`, `image`, `content`, `title`, `summary`, `id`) lorsque `autoInit` est activé.
     * Peut être surchargée dans une sous-classe sans appeler `super.init()` pour créer une structure personnalisée.
     *
     * @protected
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * item.init();
     *
     * @example <caption>Exemple 2 : Surcharge sans éléments par défaut</caption>
     * class MinimalItem extends NExplorerItem {
     *     init() {
     *         this.addClass('minimal-item');
     *     }
     * }
     */
    init() {
        if (this.isDestroyed || this.#initialized || !this.#autoInit) {
            return;
        }
        this.#initialized = true;

        this.#checkTag = new NCheckBox({
            classes: ['n-exploreritem__check'],
            checked: this.#initialChecked || this.isSelected()
        });
        if (!this.#checkable) {
            this.#checkTag.hide();
        }
        const onCheckClick = (ev) => {
            ev?.stopPropagation?.();
        };
        const onCheckChange = () => {
            const isChecked = this.#checkTag.isChecked();
            this.setSelected(isChecked);
            this.emit('itemcheck', { item: this, isChecked });
        };
        this.#checkTag.on('click', onCheckClick);
        this.#checkTag.on('change', onCheckChange);
        this.#cleanupFns.push(
            () => this.#checkTag?.off('click', onCheckClick),
            () => this.#checkTag?.off('change', onCheckChange)
        );

        this.#imageTag = new NImage({
            classes: ['n-exploreritem__thumb']
        });
        this.#imageTag.hide();

        this.#contentTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__content']
        });

        this.#titleTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__title']
        });
        this.#titleTag.hide();

        this.#summaryTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__summary']
        });
        this.#summaryTag.hide();

        this.#idTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritem__id']
        });
        this.#idTag.hide();

        this.#contentTag.append(this.#titleTag, this.#summaryTag, this.#idTag);
        this.append(this.#checkTag, this.#imageTag, this.#contentTag);

        const currentData = this.getData();
        if (currentData !== null && currentData !== undefined) {
            this.displayData(currentData);
        }
    }

    #ensureInitialized() {
        if (!this.#initialized && this.#autoInit && this.init === NExplorerItem.prototype.init) {
            this.init();
        }
    }

    // =========================================================================
    // Méthodes publiques � Accesseurs
    // =========================================================================

    /**
     * Retourne la case à cocher `NCheckBox` de sélection ou `null`.
     *
     * @returns {NCheckBox|null}
     *
     * @example <caption>Exemple 1 : Accéder à la case de sélection</caption>
     * const check = item.getCheckTag();
     *
     * @example <caption>Exemple 2 : Vérifier si cochée</caption>
     * console.log(item.getCheckTag()?.isChecked());
     */
    getCheckTag() {
        return this.#checkTag;
    }

    /**
     * Retourne la vignette `NImage` ou `null`.
     *
     * @returns {NImage|null}
     *
     * @example <caption>Exemple 1 : Accéder à la vignette</caption>
     * const img = item.getImageTag();
     *
     * @example <caption>Exemple 2 : Lire l'URL affichée</caption>
     * console.log(item.getImageTag()?.src);
     */
    getImageTag() {
        return this.#imageTag;
    }

    /**
     * Retourne le conteneur de contenu textuel ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au bloc texte</caption>
     * const content = item.getContentTag();
     *
     * @example <caption>Exemple 2 : Ajouter un badge personnalisé</caption>
     * item.getContentTag()?.append(new NTag({ tagName: 'span', text: 'Nouveau' }));
     */
    getContentTag() {
        return this.#contentTag;
    }

    /**
     * Retourne la balise titre de l'élément ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire le titre affiché</caption>
     * console.log(item.getTitleTag()?.text);
     *
     * @example <caption>Exemple 2 : Modifier le titre</caption>
     * item.getTitleTag()?.setText('Renommé').show();
     */
    getTitleTag() {
        return this.#titleTag;
    }

    /**
     * Retourne la balise résumé de l'élément ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire le résumé</caption>
     * console.log(item.getSummaryTag()?.text);
     *
     * @example <caption>Exemple 2 : Modifier le résumé</caption>
     * item.getSummaryTag()?.setText('250 Ko').show();
     */
    getSummaryTag() {
        return this.#summaryTag;
    }

    /**
     * Retourne la balise affichant l'identifiant ou `null`.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire l'identifiant affiché</caption>
     * console.log(item.getIdTag()?.text);
     *
     * @example <caption>Exemple 2 : Afficher la balise identifiant</caption>
     * item.getIdTag()?.show();
     */
    getIdTag() {
        return this.#idTag;
    }

    /**
     * Définit une fonction de rendu personnalisée `(data, item) => void`.
     *
     * @param {Function|null} [renderer=null] - Fonction de rendu ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un rendu personnalisé</caption>
     * item.setRenderer((data, it) => it.setText(data.label));
     *
     * @example <caption>Exemple 2 : Réinitialiser le rendu</caption>
     * item.setRenderer(null);
     */
    setRenderer(renderer = null) {
        this.#renderer = typeof renderer === 'function' ? renderer : null;
        return this;
    }

    // =========================================================================
    // Méthodes publiques � Sélection & Affichage
    // =========================================================================

    /**
     * Coche ou décoche l'élément et synchronise son état `selected`.
     *
     * @param {boolean} [checked=true] - `true` pour cocher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Cocher l'élément</caption>
     * item.setChecked(true);
     *
     * @example <caption>Exemple 2 : Décocher l'élément</caption>
     * item.setChecked(false);
     */
    setChecked(checked = true) {
        const flag = Boolean(checked);
        this.#checkTag?.setChecked(flag);
        this.setSelected(flag);
        this.toggleClass('n-exploreritem--selected', flag);
        return this;
    }

    /**
     * Indique si l'élément est coché / sélectionné.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état coché</caption>
     * console.log(item.isChecked());
     *
     * @example <caption>Exemple 2 : Après setChecked(true)</caption>
     * item.setChecked(true);
     * console.log(item.isChecked()); // true
     */
    isChecked() {
        return this.#checkTag ? this.#checkTag.isChecked() : this.isSelected();
    }

    /**
     * Active ou masque la case à cocher de sélection.
     *
     * @param {boolean} [checkable=true] - `true` pour afficher la case.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer la case à cocher</caption>
     * item.setCheckable(false);
     *
     * @example <caption>Exemple 2 : Afficher la case à cocher</caption>
     * item.setCheckable(true);
     */
    setCheckable(checkable = true) {
        this.#checkable = Boolean(checkable);
        if (this.#checkTag) {
            if (this.#checkable) {
                this.#checkTag.show();
            } else {
                this.#checkTag.hide();
            }
        }
        return this;
    }

    /**
     * Indique si la case de sélection de l'élément est active et visible.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier si cochable</caption>
     * console.log(item.isCheckable());
     *
     * @example <caption>Exemple 2 : Après setCheckable(false)</caption>
     * item.setCheckable(false);
     * console.log(item.isCheckable()); // false
     */
    isCheckable() {
        return this.#checkTag ? this.#checkTag.isShow() : this.#checkable;
    }

    /**
     * Met à jour l'état sélectionné et synchronise la case à cocher et la classe CSS.
     *
     * @param {boolean} [selected=true] - `true` pour sélectionner.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner l'élément</caption>
     * item.setSelected(true);
     *
     * @example <caption>Exemple 2 : Désélectionner l'élément</caption>
     * item.setSelected(false);
     */
    setSelected(selected = true) {
        super.setSelected(selected);
        const flag = Boolean(selected);
        this.toggleClass('n-exploreritem--selected', flag);
        if (this.#checkTag && this.#checkTag.isChecked() !== flag) {
            this.#checkTag.setChecked(flag);
        }
        return this;
    }

    /**
     * Met à jour l'affichage de l'élément à partir des données fournies.
     *
     * @param {Object|null} [data=this.getData()] - Données de l'élément.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher un enregistrement</caption>
     * item.displayData({ ID: 5, TITRE: 'Facture', RESUME: 'Payée' });
     *
     * @example <caption>Exemple 2 : Effacer l'affichage</caption>
     * item.displayData(null);
     */
    displayData(data = this.getData()) {
        this.#ensureInitialized();

        if (this.#renderer && !this.isDestroyed) {
            this.#renderer(data, this);
            return super.displayData(data);
        }

        if (this.#initialized && NJson.isPlainObject(data)) {
            const idVal = this.getItemId();
            if (idVal !== null && idVal !== undefined) {
                this.#idTag?.setText(String(idVal));
            } else {
                this.#idTag?.setText('').hide();
            }

            const title = data.TITRE ?? data.title ?? data.name ?? data.NOM ?? data.label ?? '';
            if (!NStr.isEmpty(title)) {
                this.#titleTag?.setText(String(title)).show();
            } else {
                this.#titleTag?.setText('').hide();
            }

            const summary = data.RESUME ?? data.subtitle ?? data.description ?? '';
            if (!NStr.isEmpty(summary)) {
                this.#summaryTag?.setText(String(summary)).show();
            } else {
                this.#summaryTag?.setText('').hide();
            }

            const imgSrc = data.IMAGE ?? data.image ?? data.avatar ?? data.icon ?? '';
            if (!NStr.isEmpty(imgSrc)) {
                this.#imageTag?.setSrc(String(imgSrc)).show();
            } else {
                this.#imageTag?.setSrc('').hide();
            }
        }

        return super.displayData(data);
    }

    /**
     * Nettoie les écouteurs et sous-éléments puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'élément</caption>
     * item.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * item.destroy();
     * console.log(item.isDestroyed); // true
     */
    destroy() {
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        this.#checkTag?.destroy();
        this.#imageTag?.destroy();
        this.#titleTag?.destroy();
        this.#summaryTag?.destroy();
        this.#idTag?.destroy();
        this.#contentTag?.destroy();
        this.#checkTag = null;
        this.#imageTag = null;
        this.#titleTag = null;
        this.#summaryTag = null;
        this.#idTag = null;
        this.#contentTag = null;
        this.#renderer = null;
        super.destroy();
    }
}

export default NExplorerItem;
