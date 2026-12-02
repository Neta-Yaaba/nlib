/**
 * @file NOption.js
 * @module @nlib/js-frontend/dom/components/items/NOption
 * @description Élément d'option structuré de NLib affichant une image, un titre et un sous-texte.
 * @see NItem
 * @see NImage
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NImage } from '../../elements/NImage.js';
import { NItem } from './NItem.js';

/**
 * @class NOption
 * @extends NItem
 * @classdesc Option de liste structurée autour d'une vignette image, d'un titre et d'un texte secondaire.
 *
 * @see NItem
 * @see NImage
 *
 * @example <caption>Exemple 1 : Création et affichage de données</caption>
 * const option = new NOption({
 *     data: { ID: 1, ITEM_IMAGE: '/img/user.png', ITEM_TITLE: 'Alice', ITEM_TEXT: 'Administrateur' }
 * });
 *
 * @example <caption>Exemple 2 : Mise à jour via displayData()</caption>
 * const option = new NOption();
 * option.displayData({ ITEM_TITLE: 'Facture #42', ITEM_VALUE: '42', ITEM_TEXT: 'Payée' });
 */
export class NOption extends NItem {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Conteneur de la vignette image (`div.n-option__media`).
     * @type {NTag|null}
     * @private
     */
    #mediaTag = null;

    /**
     * Balise image de l'option (`NImage.n-option__image`).
     * @type {NImage|null}
     * @private
     */
    #imageTag = null;

    /**
     * Conteneur textuel regroupant titre et description (`div.n-option__content`).
     * @type {NTag|null}
     * @private
     */
    #contentTag = null;

    /**
     * Balise affichant le titre (`div.n-option__title`).
     * @type {NTag|null}
     * @private
     */
    #titleTag = null;

    /**
     * Balise affichant le texte secondaire (`div.n-option__text`).
     * @type {NTag|null}
     * @private
     */
    #textTag = null;

    /**
     * Gestionnaire clavier pour la touche `Enter`.
     * @type {Function|null}
     * @private
     */
    #onKeyDownHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NOption`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {string|null} [options.defaultImage] - URL d'image de repli en cas d'erreur de chargement.
     *
     * @example <caption>Exemple 1 : Instanciation avec données initiales</caption>
     * const option = new NOption({
     *     data: { ID: 10, ITEM_TITLE: 'Document', ITEM_TEXT: 'PDF · 1.2 Mo' }
     * });
     *
     * @example <caption>Exemple 2 : Instanciation avec image de repli</caption>
     * const option = new NOption({ defaultImage: '/icons/image.png' });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            data,
            defaultImage = null,
            ...itemOpts
        } = opts;

        super({ ...itemOpts, data: undefined });

        this.addClass('n-option');
        if (!this.hasAttr('tabindex')) {
            this.setAttr('tabindex', 0);
        }

        const fallbackSrc = NStr.isString(defaultImage) && !NStr.isEmpty(NStr.trim(defaultImage))
            ? NStr.trim(defaultImage)
            : null;

        this.#mediaTag = new NTag({
            tagName: 'div',
            classes: ['n-option__media']
        });
        this.#mediaTag.hide();

        this.#imageTag = new NImage({
            classes: ['n-option__image'],
            fallbackSrc
        });
        this.#mediaTag.append(this.#imageTag);

        this.#contentTag = new NTag({
            tagName: 'div',
            classes: ['n-option__content']
        });

        this.#titleTag = new NTag({
            tagName: 'div',
            classes: ['n-option__title']
        });

        this.#textTag = new NTag({
            tagName: 'div',
            classes: ['n-option__text']
        });
        this.#textTag.hide();

        this.#contentTag.append(this.#titleTag, this.#textTag);
        this.append(this.#mediaTag, this.#contentTag);

        this.#onKeyDownHandler = (ev) => {
            if (ev?.key === 'Enter' && !this.isDestroyed && !this.isDisabled()) {
                this.emit('enter', { item: this, event: ev });
            }
        };
        this.on('keydown', this.#onKeyDownHandler);

        if (data !== undefined) {
            this.setData(data);
        }
    }

    // =========================================================================
    // Méthodes publiques — Accesseurs internes
    // =========================================================================

    /**
     * Retourne la balise image (`NImage`) de l'option.
     *
     * @returns {NImage|null}
     *
     * @example <caption>Exemple 1 : Accéder à l'image</caption>
     * const img = option.getImageTag();
     *
     * @example <caption>Exemple 2 : Configurer une image de repli</caption>
     * option.getImageTag()?.setFallbackSrc('/icons/default.png');
     */
    getImageTag() {
        return this.#imageTag;
    }

    /**
     * Retourne le conteneur textuel (`div.n-option__content`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur texte</caption>
     * const content = option.getContentTag();
     *
     * @example <caption>Exemple 2 : Ajouter un badge dans le contenu</caption>
     * option.getContentTag()?.append(new NTag({ tagName: 'span', text: 'Nouveau' }));
     */
    getContentTag() {
        return this.#contentTag;
    }

    /**
     * Retourne la balise affichant le titre (`div.n-option__title`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au titre</caption>
     * console.log(option.getTitleTag()?.text);
     *
     * @example <caption>Exemple 2 : Traduire le titre</caption>
     * option.getTitleTag()?.setTextId('options.default_title');
     */
    getTitleTag() {
        return this.#titleTag;
    }

    /**
     * Retourne la balise affichant le texte secondaire (`div.n-option__text`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au sous-texte</caption>
     * console.log(option.getTextTag()?.text);
     *
     * @example <caption>Exemple 2 : Modifier le style du sous-texte</caption>
     * option.getTextTag()?.addClass('muted');
     */
    getTextTag() {
        return this.#textTag;
    }

    // =========================================================================
    // Méthodes publiques — Affichage & Données
    // =========================================================================

    /**
     * Met à jour l'affichage visuel de l'option à partir des données métier (`ITEM_IMAGE`, `ITEM_TITLE`, `ITEM_TEXT`).
     *
     * @param {Object|null} [data=this.getData()] - Données à afficher.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher une option complète</caption>
     * option.displayData({ ITEM_IMAGE: '/img/a.png', ITEM_TITLE: 'Titre', ITEM_TEXT: 'Description' });
     *
     * @example <caption>Exemple 2 : Afficher sans image ni sous-texte</caption>
     * option.displayData({ ITEM_TITLE: 'Option simple' });
     */
    displayData(data = this.getData()) {
        super.displayData(data);
        if (this.isDestroyed) {
            return this;
        }
        const record = NJson.isPlainObject(data) ? data : {};
        const image = NJson.getString(record, 'ITEM_IMAGE', '');
        const title = NJson.getString(record, 'ITEM_TITLE', '');
        const text = NJson.getString(record, 'ITEM_TEXT', '');

        if (this.#imageTag && this.#mediaTag) {
            if (!NStr.isEmpty(NStr.trim(image))) {
                this.#imageTag.setSrc(NStr.trim(image));
                this.#mediaTag.show();
            } else {
                this.#imageTag.setSrc(null);
                this.#mediaTag.hide();
            }
        }

        if (this.#titleTag) {
            this.#titleTag.setText(title);
        }

        if (this.#textTag) {
            if (!NStr.isEmpty(NStr.trim(text))) {
                this.#textTag.setText(text).show();
            } else {
                this.#textTag.setText('').hide();
            }
        }

        return this;
    }

    /**
     * Retourne la valeur métier (`ITEM_VALUE`) associée à l'option.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire ITEM_VALUE</caption>
     * console.log(option.getItemValue());
     *
     * @example <caption>Exemple 2 : Après setData</caption>
     * option.setData({ ITEM_VALUE: 'FR' });
     * console.log(option.getItemValue()); // 'FR'
     */
    getItemValue() {
        return NJson.getString(this.getData(), 'ITEM_VALUE', '');
    }

    /**
     * Retourne le titre métier (`ITEM_TITLE`) associé à l'option.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire ITEM_TITLE</caption>
     * console.log(option.getItemTitle());
     *
     * @example <caption>Exemple 2 : Après setData</caption>
     * option.setData({ ITEM_TITLE: 'France' });
     * console.log(option.getItemTitle()); // 'France'
     */
    getItemTitle() {
        return NJson.getString(this.getData(), 'ITEM_TITLE', '');
    }

    /**
     * Retourne le texte secondaire métier (`ITEM_TEXT`) associé à l'option.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire ITEM_TEXT</caption>
     * console.log(option.getItemText());
     *
     * @example <caption>Exemple 2 : Après setData</caption>
     * option.setData({ ITEM_TEXT: 'Europe' });
     * console.log(option.getItemText()); // 'Europe'
     */
    getItemText() {
        return NJson.getString(this.getData(), 'ITEM_TEXT', '');
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie les écouteurs et références internes puis détruit l'option.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'option</caption>
     * option.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * option.destroy();
     * console.log(option.isDestroyed); // true
     */
    destroy() {
        if (this.#onKeyDownHandler) {
            this.off('keydown', this.#onKeyDownHandler);
            this.#onKeyDownHandler = null;
        }
        this.#mediaTag = null;
        this.#imageTag = null;
        this.#contentTag = null;
        this.#titleTag = null;
        this.#textTag = null;
        super.destroy();
    }
}

export default NOption;
