/**
 * @file NExplorerItemDetailPanel.js
 * @module @nlib/js-frontend/dom/components/items/NExplorerItemDetailPanel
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
 * @class NExplorerItemDetailPanel
 * @extends NItem
 * @classdesc Affiche les informations détaillées d'un élément dans `NExplorerItemFrame`, organisées en sections et lignes typées (`text`, `textarea`, `link`, `links`, `image`, `images`, `video`, `custom`) indépendamment du type de données.
 *
 * @see NItem
 * @see NDetail
 * @see NExplorerItemFrame
 *
 * @example <caption>Exemple 1 : Afficher les détails d'un enregistrement</caption>
 * const detail = new NExplorerItemDetailPanel({
 *     data: { id: 42, title: 'Rapport annuel', status: 'Validé' }
 * });
 *
 * @example <caption>Exemple 2 : Configurer des champs et sections personnalisés</caption>
 * const detail = new NExplorerItemDetailPanel({
 *     fields: [
 *         { key: 'title', label: 'Titre', type: 'text' },
 *         { key: 'preview', label: 'Aperçu', type: 'image' }
 *     ]
 * });
 * detail.setData({ id: 1, title: 'Logo', preview: '/logo.png' });
 */
export class NExplorerItemDetailPanel extends NItem {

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
    #emptyTag = null;
    #emptyText = 'Aucun détail disponible';
    #autoInit = true;
    #initialized = false;
    #fields = null;
    #renderer = null;
    #sections = [];
    #lineTags = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NExplorerItemDetailPanel`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean} [options.autoInit=true] - Initialise les éléments DOM par défaut dans `init()`. Passer `false` pour construire une structure personnalisée.
     * @param {Array<Object>|null} [options.fields=null] - Définition déclarative des champs à afficher.
     * @param {Function|null} [options.renderer=null] - Fonction de rendu personnalisée `(data, detailPanel) => void`.
     * @param {string} [options.emptyText='Aucun détail disponible'] - Message affiché lorsque aucune donnée n'est présente.
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const detail = new NExplorerItemDetailPanel();
     *
     * @example <caption>Exemple 2 : Instanciation sans éléments par défaut</caption>
     * const customDetail = new NExplorerItemDetailPanel({ autoInit: false });
     */
    constructor(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            autoInit = true,
            fields = null,
            renderer = null,
            emptyText = 'Aucun détail disponible',
            data,
            ...itemOpts
        } = opts;

        super({
            tagName: 'div',
            autoUpdate: true,
            ...itemOpts
        });

        this.addClass('n-exploreritemdetail');
        this.#autoInit = Boolean(autoInit);
        this.#emptyText = emptyText;

        if (Array.isArray(fields)) {
            this.setFields(fields);
        }
        if (typeof renderer === 'function') {
            this.setRenderer(renderer);
        }
        if (data !== undefined && data !== null) {
            this.displayData(data);
        }
    }

    /**
     * Initialise les éléments DOM par défaut (`wrapper`, `title`, `sections`, `empty`) lorsque `autoInit` est activé.
     * Peut être surchargée dans une sous-classe sans appeler `super.init()` pour créer une structure personnalisée.
     *
     * @protected
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * detail.init();
     *
     * @example <caption>Exemple 2 : Surcharge personnalisée sans éléments par défaut</caption>
     * class CustomDetail extends NExplorerItemDetailPanel {
     *     init() {
     *         this.setText('Vue personnalisée');
     *     }
     * }
     */
    init() {
        if (this.isDestroyed || this.#initialized || !this.#autoInit) {
            return;
        }
        this.#initialized = true;

        this.#wrapperTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__wrapper']
        });
        this.append(this.#wrapperTag);

        this.#titleTag = new NTag({
            tagName: 'h2',
            classes: ['n-exploreritemdetail__title']
        });
        this.#titleTag.hide();
        this.#wrapperTag.append(this.#titleTag);

        this.#sectionsContainer = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__sections']
        });
        this.#wrapperTag.append(this.#sectionsContainer);

        this.#emptyTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__empty'],
            text: this.#emptyText
        });
        this.#emptyTag.hide();
        this.#wrapperTag.append(this.#emptyTag);

        const currentData = this.getData();
        if (currentData !== null && currentData !== undefined) {
            this.displayData(currentData);
        }
    }

    #ensureInitialized() {
        if (!this.#initialized && this.#autoInit && this.init === NExplorerItemDetailPanel.prototype.init) {
            this.init();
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

    /**
     * Définit le schéma déclaratif des champs à afficher.
     *
     * @param {Array<{ key: string, label?: string, type?: string, format?: Function }>|null} fields - Liste des champs.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir des champs</caption>
     * detail.setFields([{ key: 'name', label: 'Nom' }, { key: 'role', label: 'Rôle' }]);
     *
     * @example <caption>Exemple 2 : Revenir au rendu automatique</caption>
     * detail.setFields(null);
     */
    setFields(fields = null) {
        this.#fields = Array.isArray(fields) ? [...fields] : null;
        return this;
    }

    /**
     * Retourne le schéma de champs configuré ou `null`.
     *
     * @returns {Array<Object>|null}
     *
     * @example <caption>Exemple 1 : Lire les champs</caption>
     * console.log(detail.getFields());
     *
     * @example <caption>Exemple 2 : Vérifier l'absence de schéma</caption>
     * console.log(new NExplorerItemDetailPanel().getFields()); // null
     */
    getFields() {
        return this.#fields ? [...this.#fields] : null;
    }

    /**
     * Définit une fonction de rendu personnalisée `(data, detailPanel) => void`.
     *
     * @param {Function|null} renderer - Fonction de rendu ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un rendu personnalisé</caption>
     * detail.setRenderer((data, panel) => panel.addLineText('Nom', data.name));
     *
     * @example <caption>Exemple 2 : Réinitialiser le rendu</caption>
     * detail.setRenderer(null);
     */
    setRenderer(renderer = null) {
        this.#renderer = typeof renderer === 'function' ? renderer : null;
        return this;
    }

    /**
     * Définit les données de l'élément et rafraîchit l'affichage détaillé.
     *
     * @param {Object|null} data - Données de l'élément.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger un objet</caption>
     * detail.setData({ id: 1, title: 'Facture', amount: '120 €' });
     *
     * @example <caption>Exemple 2 : Effacer les données</caption>
     * detail.setData(null);
     */
    setData(data) {
        return this.displayData(data);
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
        this.#ensureInitialized();
        if (!this.#sectionsContainer) {
            return { container: null, titleTag: null, bodyTag: null };
        }
        const container = new NTag({
            tagName: 'section',
            classes: ['n-exploreritemdetail__section']
        });
        const titleTag = new NTag({
            tagName: 'h3',
            classes: ['n-exploreritemdetail__section-title'],
            text: title || ''
        });
        if (!title) {
            titleTag.hide();
        }
        const bodyTag = new NTag({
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
     * const badge = new NTag({ tagName: 'span', text: 'Actif' });
     * detail.addLine('État', badge);
     *
     * @example <caption>Exemple 2 : Ajouter une ligne vide à remplir</caption>
     * const line = detail.addLine('Métadonnées');
     * line.valueContainer.setText('Aucune');
     */
    addLine(label, valueTag = null, section = null) {
        const parent = this.#ensureTargetContainer(section);
        const rowTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__row']
        });
        const labelTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__label'],
            text: label ?? ''
        });
        const valueContainer = new NTag({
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
        const item = new NDetail({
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
        const item = new NDetail({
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
        const link = new NTag({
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
        const listTag = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__links']
        });
        if (Array.isArray(links)) {
            for (const entry of links) {
                const href = entry?.link || entry?.href || '#';
                const text = entry?.text || href;
                const a = new NTag({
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
        const img = new NImage({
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
        const gallery = new NTag({
            tagName: 'div',
            classes: ['n-exploreritemdetail__images']
        });
        if (Array.isArray(images)) {
            for (const entry of images) {
                const src = NStr.isString(entry) ? entry : (entry?.src || entry?.url || '');
                if (!src) continue;
                const img = new NImage({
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
        const video = new NVideo({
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
        this.#ensureInitialized();
        super.displayData(data);
        this.clearSections();

        if (!this.#sectionsContainer) {
            return this;
        }

        if (!NJson.isPlainObject(data) || Object.keys(data).length === 0) {
            this.#titleTag?.setText('').hide();
            this.#emptyTag?.show();
            return this;
        }

        this.#emptyTag?.hide();
        const itemId = this.getItemId();
        const heading = data.TITRE ?? data.title ?? data.name ?? data.NOM ?? data.label ?? (itemId !== null && itemId !== undefined ? `ID: ${itemId}` : '');
        if (!NStr.isEmpty(heading)) {
            this.#titleTag?.setText(String(heading)).show();
        } else {
            this.#titleTag?.setText('').hide();
        }

        if (this.#renderer) {
            this.#renderer(data, this);
            return this;
        }

        const section = this.addSection();
        if (Array.isArray(this.#fields) && this.#fields.length > 0) {
            for (const field of this.#fields) {
                const rawVal = NJson.get(data, field.key, undefined);
                const formatted = typeof field.format === 'function' ? field.format(rawVal, data) : rawVal;
                const label = field.label || field.key;
                this.#renderFieldByType(label, formatted, field.type || NExplorerItemDetailPanel.FIELD_TYPES.TEXT, section);
            }
            return this;
        }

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
            case NExplorerItemDetailPanel.FIELD_TYPES.TEXTAREA:
                this.addLineTextArea(label, val, section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.LINK:
                this.addLineLink(label, val?.text ?? val, val?.link ?? val?.href ?? val, section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.LINKS:
                this.addLineLinks(label, Array.isArray(val) ? val : [], section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.IMAGE:
                this.addLineImage(label, NStr.isString(val) ? val : (val?.src || val?.url || ''), val?.alt || '', section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.IMAGES:
                this.addLineImages(label, Array.isArray(val) ? val : [], section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.VIDEO:
                this.addLineVideo(label, NStr.isString(val) ? val : (val?.src || val?.url || ''), section);
                break;
            case NExplorerItemDetailPanel.FIELD_TYPES.TEXT:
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
     * console.log(detail.isDestroyed); // true
     */
    destroy() {
        this.clearSections();
        this.#titleTag?.destroy();
        this.#sectionsContainer?.destroy();
        this.#emptyTag?.destroy();
        this.#wrapperTag?.destroy();
        this.#titleTag = null;
        this.#sectionsContainer = null;
        this.#emptyTag = null;
        this.#wrapperTag = null;
        this.#fields = null;
        this.#renderer = null;
        super.destroy();
    }
}

export { NExplorerItemDetailPanel as NExplorerItemDetail };
export default NExplorerItemDetailPanel;
