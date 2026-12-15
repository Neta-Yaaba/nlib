/**
 * @file NImage.js
 * @module @nlib/js-frontend/dom/elements/NImage
 * @description Composant image de NLib permettant d'afficher une image, son texte alternatif et une image de repli.
 * @see NTag
 */

import { NTag } from './NTag.js';

/**
 * @class NImage
 * @extends NTag
 * @classdesc Représente un élément image avec gestion de la source, du texte alternatif et du repli sur erreur.
 *
 * @see NTag
 *
 * @example <caption>Exemple 1 : Instanciation rapide avec URL</caption>
 * const logo = NImage.create('/assets/logo.png').setAlt('Logo NLib').mount('#header');
 *
 * @example <caption>Exemple 2 : Image avec repli et chargement paresseux</caption>
 * const avatar = NImage.create({
 *     src: '/users/1.jpg',
 *     alt: 'Avatar',
 *     fallbackSrc: '/assets/default-avatar.png',
 *     loading: 'lazy',
 *     classes: ['rounded-full']
 * });
 *
 * @example <caption>Exemple 3 : Image traduisible avec chargement asynchrone</caption>
 * const banner = NImage.create({ src: '/banner.webp', decoding: 'async' })
 *     .setTextId('home.bannerAlt');
 */
export class NImage extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * URL de l'image de repli utilisée en cas d'erreur de chargement.
     * @type {string|null}
     * @private
     */
    #fallbackSrc = null;

    /**
     * Indique si l'image de repli a déjà été appliquée pour le chargement courant.
     * @type {boolean}
     * @private
     */
    #fallbackApplied = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NImage`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Par chaîne URL</caption>
     * const img = NImage.create('/banner.webp');
     *
     * @example <caption>Exemple 2 : Par objet d'options</caption>
     * const img = NImage.create({ src: '/photo.jpg', alt: 'Photo', width: 320, height: 240 });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la balise `<img>` et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou URL `src`.
     * @param {string} [options.src] - URL de l'image.
     * @param {string} [options.alt=''] - Texte alternatif (`alt`).
     * @param {string|null} [options.fallbackSrc=null] - URL de repli en cas d'erreur.
     * @param {'lazy'|'eager'} [options.loading] - Stratégie de chargement natif.
     * @param {'async'|'sync'|'auto'} [options.decoding] - Mode de décodage natif.
     * @param {string|null} [options.crossOrigin] - Politique CORS (`'anonymous'`, `'use-credentials'`).
     * @param {number|string} [options.width] - Attribut `width`.
     * @param {number|string} [options.height] - Attribut `height`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class AvatarImage extends NImage {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('avatar');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const img = NImage.create({ src: '/photo.jpg', alt: 'Photo' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { src: options }
            : (options && typeof options === 'object' ? options : {});

        super.init({ ...opts, tagName: 'img' });

        this.addClass('n-image');

        if (opts.fallbackSrc) {
            this.setFallbackSrc(opts.fallbackSrc);
        }
        if (opts.alt !== undefined) {
            this.setAlt(opts.alt);
        }
        if (opts.loading) {
            this.setLoading(opts.loading);
        }
        if (opts.decoding) {
            this.setDecoding(opts.decoding);
        }
        if (opts.crossOrigin !== undefined) {
            this.setCrossOrigin(opts.crossOrigin);
        }
        if (opts.width !== undefined) {
            this.setAttr('width', opts.width);
        }
        if (opts.height !== undefined) {
            this.setAttr('height', opts.height);
        }
        if (opts.src !== undefined) {
            this.setSrc(opts.src);
        }
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne l'attribut `src` de l'image.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la source</caption>
     * console.log(img.src);
     *
     * @example <caption>Exemple 2 : Image sans source</caption>
     * console.log(NImage.create().src); // ''
     */
    get src() {
        return this.getAttr('src') ?? '';
    }

    /**
     * Définit la source `src` de l'image.
     * @param {string|null} value - URL de l'image.
     *
     * @example <caption>Exemple 1 : Modifier via setter</caption>
     * img.src = '/new.png';
     *
     * @example <caption>Exemple 2 : Effacer la source</caption>
     * img.src = null;
     */
    set src(value) {
        this.setSrc(value);
    }

    /**
     * Retourne le texte alternatif `alt` de l'image.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire alt</caption>
     * console.log(img.alt);
     *
     * @example <caption>Exemple 2 : Image sans alt</caption>
     * console.log(NImage.create().alt); // ''
     */
    get alt() {
        return this.getAttr('alt') ?? '';
    }

    /**
     * Définit le texte alternatif `alt` de l'image.
     * @param {string} value - Texte alternatif.
     *
     * @example <caption>Exemple 1 : Définir alt via setter</caption>
     * img.alt = 'Illustration';
     *
     * @example <caption>Exemple 2 : Chaîne vide pour image décorative</caption>
     * img.alt = '';
     */
    set alt(value) {
        this.setAlt(value);
    }

    /**
     * Retourne le texte alternatif (`alt`) de l'image via `text`.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire text sur une image</caption>
     * const img = NImage.create({ alt: 'Bannière' });
     * console.log(img.text); // 'Bannière'
     *
     * @example <caption>Exemple 2 : Image sans alt</caption>
     * console.log(NImage.create().text); // ''
     */
    get text() {
        return this.alt;
    }

    /**
     * Définit le texte alternatif (`alt`) de l'image via `text`.
     * @param {string|null} value - Texte alternatif.
     *
     * @example <caption>Exemple 1 : Définir alt via img.text</caption>
     * img.text = 'Photo de profil';
     *
     * @example <caption>Exemple 2 : Vider alt via img.text</caption>
     * img.text = '';
     */
    set text(value) {
        this.setAlt(value);
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Redirige `setText()` vers `setAlt()` pour les balises `<img>`.
     *
     * @param {string|number|null} text - Texte alternatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir alt via setText()</caption>
     * img.setText('Logo NLib');
     * console.log(img.alt); // 'Logo NLib'
     *
     * @example <caption>Exemple 2 : Remplacer un texte traduit par un texte fixe</caption>
     * img.setTextId('brand.logoAlt');
     * img.setText('Logo fixe');
     */
    setText(text) {
        return this.setAlt(text);
    }

    /**
     * Redirige `setTextId()` vers `setAltTextId()` pour traduire l'attribut `alt` de l'image.
     *
     * @param {string|string[]|null} textId - Clé de traduction `NLang` ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire alt via setTextId()</caption>
     * img.setTextId('brand.logoAlt');
     *
     * @example <caption>Exemple 2 : Traduire avec paramètres puis dissocier</caption>
     * img.setTextId('users.avatarAlt', { name: 'Madi' });
     * img.setTextId(null);
     */
    setTextId(textId, params = null) {
        return this.setAltTextId(textId, params);
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `alt` (`getAltTextId()`), ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction</caption>
     * img.setTextId('brand.logoAlt');
     * console.log(img.getTextId()); // 'brand.logoAlt'
     *
     * @example <caption>Exemple 2 : Image sans clé de traduction</caption>
     * console.log(NImage.create().getTextId()); // null
     */
    getTextId() {
        return this.getAltTextId();
    }

    /**
     * Retourne une copie des paramètres de traduction associés à l'attribut `alt`, ou `null`.
     *
     * @returns {Object<string, any>|null}
     *
     * @example <caption>Exemple 1 : Lire les paramètres de traduction</caption>
     * img.setTextId('users.avatarAlt', { name: 'Madi' });
     * console.log(img.getTextParams()); // { name: 'Madi' }
     *
     * @example <caption>Exemple 2 : Image sans paramètres</caption>
     * console.log(NImage.create().getTextParams()); // null
     */
    getTextParams() {
        return this.getAttrTextParams('alt');
    }

    /**
     * Définit l'URL source (`src`) et réinitialise l'état de repli.
     *
     * @param {string|null} src - URL de l'image (`null` pour supprimer l'attribut).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger une nouvelle image</caption>
     * img.setSrc('/img/hero.jpg');
     *
     * @example <caption>Exemple 2 : Chaîner avec setAlt</caption>
     * img.setSrc('/img/hero.jpg').setAlt('Bannière');
     */
    setSrc(src) {
        this.#fallbackApplied = false;
        if (src === null || src === undefined || src === '') {
            return this.removeAttr('src');
        }
        return this.setAttr('src', String(src));
    }

    /**
     * Définit le texte alternatif (`alt`) de l'image ou le retire si `null`.
     *
     * @param {string|null} alt - Texte alternatif (`null` pour supprimer l'attribut).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte descriptif</caption>
     * img.setAlt('Photo de profil');
     *
     * @example <caption>Exemple 2 : Marquer comme image décorative ou retirer l'attribut</caption>
     * img.setAlt('');
     * img.setAlt(null);
     */
    setAlt(alt) {
        return super.setAlt(alt === null || alt === undefined ? null : String(alt));
    }

    /**
     * Configure une URL de repli appliquée automatiquement lors d'une erreur de chargement.
     *
     * @param {string|null} src - URL de repli (ou `null` pour désactiver).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une image par défaut</caption>
     * img.setFallbackSrc('/assets/placeholder.png');
     *
     * @example <caption>Exemple 2 : Désactiver le repli</caption>
     * img.setFallbackSrc(null);
     */
    setFallbackSrc(src) {
        this.#fallbackSrc = (typeof src === 'string' && src.trim()) ? src.trim() : null;
        this.#fallbackApplied = false;

        if (this.#fallbackSrc && !this.hasListener('error', this.#handleErrorFallback)) {
            this.on('error', this.#handleErrorFallback);
        } else if (!this.#fallbackSrc && this.hasListener('error', this.#handleErrorFallback)) {
            this.off('error', this.#handleErrorFallback);
        }
        return this;
    }

    /**
     * Définit la stratégie de chargement natif (`loading`).
     *
     * @param {'lazy'|'eager'} mode - Mode de chargement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le chargement paresseux</caption>
     * img.setLoading('lazy');
     *
     * @example <caption>Exemple 2 : Chargement immédiat</caption>
     * img.setLoading('eager');
     */
    setLoading(mode) {
        if (mode === 'lazy' || mode === 'eager') {
            return this.setAttr('loading', mode);
        }
        return this;
    }

    /**
     * Définit le mode de décodage natif (`decoding`).
     *
     * @param {'async'|'sync'|'auto'} mode - Mode de décodage.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Décodage asynchrone</caption>
     * img.setDecoding('async');
     *
     * @example <caption>Exemple 2 : Décodage automatique</caption>
     * img.setDecoding('auto');
     */
    setDecoding(mode) {
        if (mode === 'async' || mode === 'sync' || mode === 'auto') {
            return this.setAttr('decoding', mode);
        }
        return this;
    }

    /**
     * Définit l'attribut `crossorigin` pour le chargement CORS.
     *
     * @param {'anonymous'|'use-credentials'|null} value - Politique CORS ou `null` pour supprimer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer CORS anonyme</caption>
     * img.setCrossOrigin('anonymous');
     *
     * @example <caption>Exemple 2 : Supprimer crossorigin</caption>
     * img.setCrossOrigin(null);
     */
    setCrossOrigin(value) {
        if (value === null || value === undefined || value === '') {
            return this.removeAttr('crossorigin');
        }
        return this.setAttr('crossorigin', String(value));
    }

    /**
     * Indique si l'image a terminé son chargement avec succès.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier après chargement</caption>
     * img.on('load', () => console.log(img.isLoaded())); // true
     *
     * @example <caption>Exemple 2 : Vérifier avant assignation de src</caption>
     * console.log(NImage.create().isLoaded()); // false
     */
    isLoaded() {
        return Boolean(this.element?.complete && this.element?.naturalWidth > 0);
    }

    /**
     * Retourne les dimensions intrinsèques `{ width, height }` de l'image chargée.
     *
     * @returns {{ width: number, height: number }}
     *
     * @example <caption>Exemple 1 : Lire la taille réelle de l'image</caption>
     * const { width, height } = img.getNaturalSize();
     *
     * @example <caption>Exemple 2 : Image non encore chargée</caption>
     * console.log(NImage.create().getNaturalSize()); // { width: 0, height: 0 }
     */
    getNaturalSize() {
        return {
            width: this.element?.naturalWidth ?? 0,
            height: this.element?.naturalHeight ?? 0
        };
    }

    /**
     * Décode l'image de manière asynchrone avant son affichage.
     *
     * @returns {Promise<this>}
     *
     * @example <caption>Exemple 1 : Attendre le décodage avant affichage</caption>
     * await img.decode();
     * img.show();
     *
     * @example <caption>Exemple 2 : Chaînage après décodage</caption>
     * img.decode().then((i) => i.addClass('ready'));
     */
    async decode() {
        if (this.element && typeof this.element.decode === 'function') {
            try {
                await this.element.decode();
            } catch {

            }
        }
        return this;
    }

    /**
     * Libère les ressources et détruit l'instance `NImage`.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire l'image</caption>
     * img.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * img.destroy();
     */
    destroy() {
        this.#fallbackSrc = null;
        this.#fallbackApplied = false;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NImage`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou URL `src`.
     * @returns {NImage} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par URL</caption>
     * const img = NImage.create('/banner.webp');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const img = NImage.create({ src: '/photo.jpg', alt: 'Photo' });
     */
    static create(options = {}) {
        return super.create(options);
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Applique l'URL de repli lors d'une erreur de chargement de l'image.
     * @private
     *
     * @example <caption>Exemple 1 : Déclenchement automatique sur erreur</caption>
     * img.setFallbackSrc('/fallback.png');
     *
     * @example <caption>Exemple 2 : Réinitialisation après changement de source</caption>
     * img.setSrc('/autre-image.png');
     */
    #handleErrorFallback = () => {
        if (this.#fallbackSrc && !this.#fallbackApplied && this.src !== this.#fallbackSrc) {
            this.#fallbackApplied = true;
            this.setAttr('src', this.#fallbackSrc);
        }
    };
}

export default NImage;
