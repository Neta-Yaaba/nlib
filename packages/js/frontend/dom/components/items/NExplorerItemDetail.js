/**
 * @file NExplorerItemDetail.js
 * @module @nlib/js-frontend/dom/components/items/NExplorerItemDetail
 * @description Panneau de détail d'un élément de l'explorateur héritant de `NItem`.
 * @see NItem
 * @see NDetail
 * @see NImage
 * @see NVideo
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NImage } from '../../elements/NImage.js';
import { NVideo } from '../../elements/NVideo.js';
import { NDetail } from '../panels/NDetail.js';
import { NItem } from './NItem.js';

/**
 * @class NExplorerItemDetail
 * @extends NItem
 * @classdesc Panneau d'affichage des informations détaillées d'un élément dans `NExplorerItemFrame`.
 *
 * @see NItem
 * @see NDetail
 * @see NExplorerItemFrame
 *
 * @example <caption>Exemple 1 : Afficher les détails d'un enregistrement</caption>
 * const detail = NExplorerItemDetail.create({
 *     data: { id: 42, title: 'Rapport annuel', status: 'Validé' }
 * });
 *
 * @example <caption>Exemple 2 : Ajouter manuellement une section et une ligne</caption>
 * const detail = NExplorerItemDetail.create();
 * const sec = detail.addSection('Informations');
 * detail.addLineText('Statut', 'Actif', sec);
 *
 * @example <caption>Exemple 3 : Effacer les sections affichées</caption>
 * detail.clearSections();
 */
export class NExplorerItemDetail extends NItem {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Types de lignes pris en charge dans les sections de détail.
     * @type {{ TEXT: 'text', TEXTAREA: 'textarea', LINK: 'link', LINKS: 'links', IMAGE: 'image', IMAGES: 'images', VIDEO: 'video', CUSTOM: 'custom' }}
     */
    static FIELD_TYPES = Object.freeze({
        TEXT: 'text',
        TEXTAREA: 'textarea',
        LINK: 'link',
        LINKS: 'links',
        IMAGE: 'image',
        IMAGES: 'images',
        VIDEO: 'video',
        CUSTOM: 'custom'
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #wrapperTag = null;
    #titleTag = null;
    #sectionsContainer = null;
    #sections = [];
    #lineTags = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerItemDetail`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const detail = NExplorerItemDetail.create();
     *
     * @example <caption>Exemple 2 : Sous-classe personnalisée</caption>
     * class CustomDetail extends NExplorerItemDetail {
     *     init(options = {}) {
     *         super.init(options);
     *         this.setText('Vue personnalisée');
     *     }
     * }
     */
    constructor() {
        super();
    }

    /**
     * Initialise les éléments DOM par défaut (`wrapper`, `title`, `sections`).
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Création via create()</caption>
     * const detail = NExplorerItemDetail.create();
     *
     * @example <caption>Exemple 2 : Surcharge personnalisée</caption>
     * class CustomDetail extends NExplorerItemDetail {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-detail');
     *     }
     * }
     */
    init(options = {}) {
        if (this.#wrapperTag) {
            return;
        }
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        super.init({
            tagName: 'div',
            ...opts
        });

        this.addClass('n-exploreritemdetail');
        this.setAutoUpdate(true);

        this.#wrapperTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__wrapper']
        });
        this.append(this.#wrapperTag);

        this.#titleTag = NTag.create({
            tagName: 'h2',
            classes: ['n-exploreritemdetail__title']
        });
        this.#titleTag.hide();
        this.#wrapperTag.append(this.#titleTag);

        this.#sectionsContainer = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__sections']
        });
        this.#wrapperTag.append(this.#sectionsContainer);

        const currentData = this.getData();
        if (currentData !== null && currentData !== undefined) {
            this.displayData(currentData);
        }
    }

    // =========================================================================
    // Méthodes publiques — Configuration & Accesseurs
    // =========================================================================

    /**
     * Retourne la balise titre du panneau de détail.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire le titre affiché</caption>
     * console.log(detail.getTitleTag()?.text);
     *
     * @example <caption>Exemple 2 : Personnaliser le titre</caption>
     * detail.getTitleTag()?.setText('Fiche produit').show();
     */
    getTitleTag() {
        return this.#titleTag;
    }

    /**
     * Retourne le conteneur des sections de détail.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur des sections</caption>
     * const container = detail.getSectionsContainerTag();
     *
     * @example <caption>Exemple 2 : Compter les sections montées</caption>
     * console.log(detail.getSectionsContainerTag()?.children.length);
     */
    getSectionsContainerTag() {
        return this.#sectionsContainer;
    }

    // =========================================================================
    // Méthodes publiques — Sections & Lignes
    // =========================================================================

    /**
     * Ajoute une section structurée dans le panneau de détail.
     *
     * @param {string} [title=''] - Titre optionnel de la section.
     * @returns {{ container: NTag, titleTag: NTag, bodyTag: NTag }} Descripteur de la section créée.
     *
     * @example <caption>Exemple 1 : Créer une section avec titre</caption>
     * const sec = detail.addSection('Informations générales');
     *
     * @example <caption>Exemple 2 : Créer une section sans titre</caption>
     * const sec = detail.addSection();
     */
    addSection(title = '') {
        if (!this.#sectionsContainer) {
            return { container: null, titleTag: null, bodyTag: null };
        }
        const container = NTag.create({
            tagName: 'section',
            classes: ['n-exploreritemdetail__section']
        });
        const titleTag = NTag.create({
            tagName: 'h3',
            classes: ['n-exploreritemdetail__section-title'],
            text: title || ''
        });
        if (!title) {
            titleTag.hide();
        }
        const bodyTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__section-body']
        });
        container.append(titleTag, bodyTag);
        this.#sectionsContainer?.append(container);

        const section = { container, titleTag, bodyTag };
        this.#sections.push(section);
        return section;
    }

    /**
     * Supprime toutes les sections et lignes précédemment affichées.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Vider le contenu</caption>
     * detail.clearSections();
     *
     * @example <caption>Exemple 2 : Vider avant un nouveau rendu</caption>
     * detail.clearSections().addLineText('Statut', 'Prêt');
     */
    clearSections() {
        for (const tag of this.#lineTags) {
            tag?.destroy?.();
        }
        this.#lineTags = [];
        for (const sec of this.#sections) {
            sec.container?.destroy();
        }
        this.#sections = [];
        this.#sectionsContainer?.empty(true);
        return this;
    }

    #ensureTargetContainer(section = null) {
        if (section?.bodyTag) {
            return section.bodyTag;
        }
        if (this.#sections.length > 0) {
            return this.#sections[this.#sections.length - 1].bodyTag;
        }
        return this.addSection().bodyTag;
    }

    /**
     * Ajoute une ligne générique libellé / contenu dans la section cible.
     *
     * @param {string} label - Libellé de la ligne.
     * @param {NTag|null} [valueTag=null] - Composant de valeur personnalisé.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {{ rowTag: NTag, labelTag: NTag, valueContainer: NTag, valueTag: NTag|null }}
     *
     * @example <caption>Exemple 1 : Ajouter une ligne personnalisée</caption>
     * const badge = NTag.create({ tagName: 'span', text: 'Actif' });
     * detail.addLine('État', badge);
     *
     * @example <caption>Exemple 2 : Ajouter une ligne vide à remplir</caption>
     * const line = detail.addLine('Métadonnées');
     * line.valueContainer.setText('Aucune');
     */
    addLine(label, valueTag = null, section = null) {
        const parent = this.#ensureTargetContainer(section);
        const rowTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__row']
        });
        const labelTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__label'],
            text: label ?? ''
        });
        const valueContainer = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__value']
        });
        if (valueTag) {
            valueContainer.append(valueTag);
            this.#lineTags.push(valueTag);
        }
        rowTag.append(labelTag, valueContainer);
        parent.append(rowTag);
        this.#lineTags.push(rowTag);
        return { rowTag, labelTag, valueContainer, valueTag };
    }

    /**
     * Ajoute une ligne texte structurée via `NDetail`.
     *
     * @param {string} label - Libellé.
     * @param {*} value - Valeur affichée.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {NDetail}
     *
     * @example <caption>Exemple 1 : Ajouter un champ texte</caption>
     * detail.addLineText('Nom', 'Alice');
     *
     * @example <caption>Exemple 2 : Ajouter dans une section dédiée</caption>
     * const sec = detail.addSection('Contact');
     * detail.addLineText('Téléphone', '+226 70 00 00 00', sec);
     */
    addLineText(label, value, section = null) {
        const parent = this.#ensureTargetContainer(section);
        const item = NDetail.create({
            classes: ['n-exploreritemdetail__detail'],
            title: label ?? '',
            value: value !== null && value !== undefined ? String(value) : '',
            type: NDetail.TYPES.LINE
        });
        parent.append(item);
        this.#lineTags.push(item);
        return item;
    }

    /**
     * Ajoute une ligne texte multiligne via `NDetail` (`line-double`).
     *
     * @param {string} label - Libellé.
     * @param {string} value - Texte long.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {NDetail}
     *
     * @example <caption>Exemple 1 : Ajouter une description</caption>
     * detail.addLineTextArea('Description', 'Texte détaillé sur plusieurs lignes.');
     *
     * @example <caption>Exemple 2 : Ajouter des notes</caption>
     * detail.addLineTextArea('Notes', 'RAS');
     */
    addLineTextArea(label, value, section = null) {
        const parent = this.#ensureTargetContainer(section);
        const item = NDetail.create({
            classes: ['n-exploreritemdetail__detail', 'n-exploreritemdetail__detail--multiline'],
            title: label ?? '',
            value: value !== null && value !== undefined ? String(value) : '',
            type: NDetail.TYPES.LINE_DOUBLE
        });
        parent.append(item);
        this.#lineTags.push(item);
        return item;
    }

    /**
     * Ajoute une ligne contenant un lien hypertexte.
     *
     * @param {string} label - Libellé.
     * @param {string} text - Texte du lien.
     * @param {string} href - URL cible.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {Object} Descripteur de ligne.
     *
     * @example <caption>Exemple 1 : Lien externe</caption>
     * detail.addLineLink('Site', 'nlib.dev', 'https://nlib.dev');
     *
     * @example <caption>Exemple 2 : Lien relatif</caption>
     * detail.addLineLink('Document', 'Ouvrir', '/docs/guide.pdf');
     */
    addLineLink(label, text, href, section = null) {
        const link = NTag.create({
            tagName: 'a',
            classes: ['n-exploreritemdetail__link'],
            text: text || href || '',
            attrs: { href: href || '#' }
        });
        return this.addLine(label, link, section);
    }

    /**
     * Ajoute une ligne contenant plusieurs liens.
     *
     * @param {string} label - Libellé.
     * @param {Array<{ text?: string, link?: string, href?: string, download?: string }>} links - Liste de liens.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {Object} Descripteur de ligne.
     *
     * @example <caption>Exemple 1 : Liste de pièces jointes</caption>
     * detail.addLineLinks('Fichiers', [{ text: 'PDF', link: '/a.pdf' }, { text: 'CSV', link: '/a.csv' }]);
     *
     * @example <caption>Exemple 2 : Liste vide</caption>
     * detail.addLineLinks('Liens', []);
     */
    addLineLinks(label, links = [], section = null) {
        const listTag = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__links']
        });
        if (Array.isArray(links)) {
            for (const entry of links) {
                const href = entry?.link || entry?.href || '#';
                const text = entry?.text || href;
                const a = NTag.create({
                    tagName: 'a',
                    classes: ['n-exploreritemdetail__link'],
                    text,
                    attrs: {
                        href,
                        ...(entry?.download ? { download: entry.download } : {})
                    }
                });
                listTag.append(a);
            }
        }
        return this.addLine(label, listTag, section);
    }

    /**
     * Ajoute une ligne affichant une image via `NImage`.
     *
     * @param {string} label - Libellé.
     * @param {string} src - URL de l'image.
     * @param {string} [alt=''] - Texte alternatif.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {Object} Descripteur de ligne.
     *
     * @example <caption>Exemple 1 : Image d'aperçu</caption>
     * detail.addLineImage('Photo', '/images/produit.png', 'Produit');
     *
     * @example <caption>Exemple 2 : Avatar</caption>
     * detail.addLineImage('Avatar', '/users/1.jpg');
     */
    addLineImage(label, src, alt = '', section = null) {
        const img = NImage.create({
            src: src || '',
            alt: alt || label || '',
            classes: ['n-exploreritemdetail__image']
        });
        return this.addLine(label, img, section);
    }

    /**
     * Ajoute une ligne affichant une galerie d'images via `NImage`.
     *
     * @param {string} label - Libellé.
     * @param {Array<string|{ src?: string, url?: string, alt?: string }>} images - Liste d'images.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {Object} Descripteur de ligne.
     *
     * @example <caption>Exemple 1 : Galerie d'URLs</caption>
     * detail.addLineImages('Photos', ['/img/1.jpg', '/img/2.jpg']);
     *
     * @example <caption>Exemple 2 : Galerie d'objets</caption>
     * detail.addLineImages('Galerie', [{ url: '/img/a.png', alt: 'Vue A' }]);
     */
    addLineImages(label, images = [], section = null) {
        const gallery = NTag.create({
            tagName: 'div',
            classes: ['n-exploreritemdetail__images']
        });
        if (Array.isArray(images)) {
            for (const entry of images) {
                const src = NStr.isString(entry) ? entry : (entry?.src || entry?.url || '');
                if (!src) continue;
                const img = NImage.create({
                    src,
                    alt: entry?.alt || '',
                    classes: ['n-exploreritemdetail__image-item']
                });
                gallery.append(img);
            }
        }
        return this.addLine(label, gallery, section);
    }

    /**
     * Ajoute une ligne affichant un lecteur vidéo via `NVideo`.
     *
     * @param {string} label - Libellé.
     * @param {string} src - URL de la vidéo.
     * @param {Object|null} [section=null] - Section cible.
     * @returns {Object} Descripteur de ligne.
     *
     * @example <caption>Exemple 1 : Lecteur vidéo</caption>
     * detail.addLineVideo('Démonstration', '/videos/demo.mp4');
     *
     * @example <caption>Exemple 2 : Vidéo sans source initiale</caption>
     * detail.addLineVideo('Aperçu', '');
     */
    addLineVideo(label, src, section = null) {
        const video = NVideo.create({
            src: src || '',
            controls: true,
            classes: ['n-exploreritemdetail__video']
        });
        return this.addLine(label, video, section);
    }

    // =========================================================================
    // Méthodes publiques — Rendu des données
    // =========================================================================

    /**
     * Met à jour l'affichage détaillé à partir des données fournies.
     *
     * @param {Object|null} data - Données de l'élément.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher un élément</caption>
     * detail.displayData({ id: 10, title: 'Serveur Alpha', region: 'eu-west' });
     *
     * @example <caption>Exemple 2 : Afficher l'état vide</caption>
     * detail.displayData(null);
     */
    displayData(data) {
        if (!(#sectionsContainer in this)) {
            return super.displayData(data);
        }
        super.displayData(data);
        this.clearSections();

        if (!this.#sectionsContainer) {
            return this;
        }

        if (!NJson.isPlainObject(data) || Object.keys(data).length === 0) {
            this.#titleTag?.setText('').hide();
            return this;
        }
        const itemId = this.getItemId();
        const heading = data.TITRE ?? data.title ?? data.name ?? data.NOM ?? data.label ?? (itemId !== null && itemId !== undefined ? `ID: ${itemId}` : '');
        if (!NStr.isEmpty(heading)) {
            this.#titleTag?.setText(String(heading)).show();
        } else {
            this.#titleTag?.setText('').hide();
        }

        const section = this.addSection();

        for (const [key, val] of Object.entries(data)) {
            if (val === undefined || val === null) continue;
            if (NJson.isPlainObject(val)) {
                this.addLineTextArea(key, NJson.stringify(val), section);
            } else if (Array.isArray(val)) {
                this.addLineText(key, val.map((v) => (NJson.isPlainObject(v) ? NJson.stringify(v) : String(v))).join(', '), section);
            } else {
                this.addLineText(key, val, section);
            }
        }

        return this;
    }

    #renderFieldByType(label, val, type, section) {
        switch (type) {
            case NExplorerItemDetail.FIELD_TYPES.TEXTAREA:
                this.addLineTextArea(label, val, section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.LINK:
                this.addLineLink(label, val?.text ?? val, val?.link ?? val?.href ?? val, section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.LINKS:
                this.addLineLinks(label, Array.isArray(val) ? val : [], section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.IMAGE:
                this.addLineImage(label, NStr.isString(val) ? val : (val?.src || val?.url || ''), val?.alt || '', section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.IMAGES:
                this.addLineImages(label, Array.isArray(val) ? val : [], section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.VIDEO:
                this.addLineVideo(label, NStr.isString(val) ? val : (val?.src || val?.url || ''), section);
                break;
            case NExplorerItemDetail.FIELD_TYPES.TEXT:
            default:
                this.addLineText(label, val, section);
                break;
        }
    }

    /**
     * Nettoie les sections, lignes et références puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le panneau de détail</caption>
     * detail.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * detail.destroy();
     */
    destroy() {
        this.clearSections();
        this.#titleTag?.destroy();
        this.#sectionsContainer?.destroy();
        this.#wrapperTag?.destroy();
        this.#titleTag = null;
        this.#sectionsContainer = null;
        this.#wrapperTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NExplorerItemDetail`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {NExplorerItemDetail} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const detail = NExplorerItemDetail.create();
     *
     * @example <caption>Exemple 2 : Création avec balise personnalisée</caption>
     * const detail = NExplorerItemDetail.create('section');
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NExplorerItemDetail;
