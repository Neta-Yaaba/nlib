/**
 * @file NPopup.js
 * @module @nlib/js-frontend/dom/components/panels/NPopup
 * @description Composant panneau flottant de NLib positionné relativement à un élément de référence.
 * @see NTag
 * @see NWindow
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';

/**
 * @class NPopup
 * @extends NTag
 * @classdesc Panneau flottant positionné dynamiquement par rapport à une balise de référence, avec fermeture sur clic extérieur et suivi du défilement.
 *
 * @see NTag
 * @see NWindow
 *
 * @example <caption>Exemple 1 : Popup simple avec contenu</caption>
 * const popup = NPopup.create({ text: 'Contenu du popup' });
 * popup.show();
 *
 * @example <caption>Exemple 2 : Popup ancré à un bouton</caption>
 * const btn = NTag.create({ tagName: 'button', text: 'Options' }).mount(document.body);
 * const menu = NPopup.create({ indexedTag: btn, floatPositionX: 'right', floatPositionY: 'bottom' });
 * menu.show();
 */
export class NPopup extends NTag {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Balise de référence servant d'ancre pour le positionnement.
     * @type {NTag|null}
     * @private
     */
    #indexedTag = null;

    /**
     * Balise déclencheur exclue de la détection de clic extérieur.
     * @type {NTag|null}
     * @private
     */
    #actionTag = null;

    /**
     * Mode ou coordonnée de positionnement horizontal (`'left'`, `'right'`, `'center'`, `'rightleft'`, `'leftright'`).
     * @type {string|number|null}
     * @private
     */
    #floatPositionX = 'left';

    /**
     * Mode ou coordonnée de positionnement vertical (`'top'`, `'bottom'`, `'center'`, `'bottomtop'`, `'topbottom'`).
     * @type {string|number|null}
     * @private
     */
    #floatPositionY = 'bottom';

    /**
     * Largeur flottante (`number`, `'adapted'`, `'resizable'` ou `'auto'`).
     * @type {number|string|null}
     * @private
     */
    #floatWidth = 'adapted';

    /**
     * Hauteur flottante (`number`, `'adapted'`, `'resizable'` ou `'auto'`).
     * @type {number|string|null}
     * @private
     */
    #floatHeight = 'adapted';

    /**
     * Marges flottantes `{ startX, startY, endX, endY }`.
     * @type {{ startX: number, startY: number, endX: number, endY: number }}
     * @private
     */
    #floatMargin = { startX: 0, startY: 0, endX: 0, endY: 0 };

    /**
     * Verrou d'animation pour limiter les recalculs lors du défilement/redimensionnement.
     * @type {boolean}
     * @private
     */
    #tickScheduled = false;

    /**
     * Indique si les écouteurs globaux (`click`, `scroll`, `resize`) sont actifs.
     * @type {boolean}
     * @private
     */
    #eventsAttached = false;

    /**
     * Gestionnaire de clic extérieur.
     * @type {Function|null}
     * @private
     */
    #onOutsideClick = null;

    /**
     * Gestionnaire de défilement / redimensionnement.
     * @type {Function|null}
     * @private
     */
    #onScrollResize = null;

    /**
     * Gestionnaire d'événement `bringtofront` sur `NWindow`.
     * @type {Function|null}
     * @private
     */
    #onBringToFront = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NPopup`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Popup avec dimensions fixes</caption>
     * const popup = NPopup.create({ floatWidth: 280, floatHeight: 160, scrollDirection: 'vertical' });
     *
     * @example <caption>Exemple 2 : Popup ancré sur une balise personnalisée</caption>
     * const popup = NPopup.create({ indexedTag: anchorBtn, floatPositionX: 'center', floatPositionY: 'bottomtop' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le conteneur flottant `NPopup`, son positionnement, son montage et ses écouteurs.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {NTag|null} [options.indexedTag] - Balise d'ancrage de référence.
     * @param {NTag|null} [options.actionTag] - Balise déclencheur exclue du clic extérieur.
     * @param {string|number} [options.floatPositionX='left'] - Position horizontale.
     * @param {string|number} [options.floatPositionY='bottom'] - Position verticale.
     * @param {number|string} [options.floatWidth='adapted'] - Largeur (`number`, `'adapted'`, `'resizable'`, `'auto'`).
     * @param {number|string} [options.floatHeight='adapted'] - Hauteur (`number`, `'adapted'`, `'resizable'`, `'auto'`).
     * @param {'vertical'|'horizontal'|'both'} [options.scrollDirection='vertical'] - Direction de défilement.
     * @param {boolean} [options.autoMount=true] - Monte automatiquement le popup dans `NWindow` ou `document.body`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class MenuPopup extends NPopup {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('menu-popup');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const popup = NPopup.create({ floatWidth: 240, floatHeight: 160 });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            indexedTag = null,
            actionTag = null,
            floatPositionX = 'left',
            floatPositionY = 'bottom',
            floatWidth = 'adapted',
            floatHeight = 'adapted',
            scrollDirection = 'vertical',
            autoMount = true,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-popup');
        this.setFloatPosition(floatPositionX, floatPositionY);
        this.setFloatSize(floatWidth, floatHeight);
        this.setScrollDirection(scrollDirection);

        if (indexedTag) {
            this.setIndexedTag(indexedTag);
        }
        if (actionTag) {
            this.setActionTag(actionTag);
        }

        const win = this.getWindow();
        if (autoMount) {
            const mountTarget = win?.container || (typeof document !== 'undefined' ? document.body : null);
            if (mountTarget) {
                this.mount(mountTarget);
            }
        }

        if (win) {
            this.#onBringToFront = () => this.hide();
            win.on('bringtofront', this.#onBringToFront);
        }

        this.#onOutsideClick = (e) => {
            if (!this.element) {
                return;
            }
            const target = e?.target;
            if (!target || this.element.contains(target)) {
                return;
            }
            const actionEl = this.getActionTag()?.element;
            if (actionEl && actionEl.contains(target)) {
                return;
            }
            this.hide();
        };

        this.#onScrollResize = (e) => {
            if (!this.element) {
                return;
            }
            if (e?.target && typeof Node !== 'undefined' && e.target instanceof Node && this.element.contains(e.target)) {
                return;
            }
            const anchor = this.getIndexedTag();
            if (anchor && anchor.isVisible()) {
                if (!this.#tickScheduled) {
                    this.#tickScheduled = true;
                    this.requestAnimationFrame(() => {
                        this.applyFloatPosition();
                        this.#tickScheduled = false;
                    });
                }
            } else {
                this.hide();
            }
        };

        super.hide();
    }

    // =========================================================================
    // Méthodes publiques — Affichage & Positionnement
    // =========================================================================

    /**
     * Affiche le popup, recalcule sa position flottante et active les écouteurs globaux.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher le popup</caption>
     * popup.show();
     *
     * @example <caption>Exemple 2 : Ancrer puis afficher</caption>
     * popup.setIndexedTag(button).show();
     */
    show() {
        super.show();
        this.applyFloatPosition();
        this.#attachPopupEvents();
        this.addClass('n-popup--visible');
        this.emit('popup-show', { ntag: this });
        return this;
    }

    /**
     * Masque le popup et détache les écouteurs globaux.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer le popup</caption>
     * popup.hide();
     *
     * @example <caption>Exemple 2 : Afficher puis masquer</caption>
     * popup.show().hide();
     */
    hide() {
        super.hide();
        this.#detachPopupEvents();
        this.removeClass('n-popup--visible');
        this.emit('popup-hide', { ntag: this });
        return this;
    }

    /**
     * Retourne la balise d'ancrage associée, ou le conteneur `NWindow` par défaut.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire l'ancre</caption>
     * const anchor = popup.getIndexedTag();
     *
     * @example <caption>Exemple 2 : Ancre par défaut</caption>
     * console.log(NPopup.create().getIndexedTag());
     */
    getIndexedTag() {
        if (this.#indexedTag) {
            return this.#indexedTag;
        }
        return this.getWindow()?.container || null;
    }

    /**
     * Définit la balise d'ancrage utilisée pour positionner le popup.
     *
     * @param {NTag|null} tag - Balise d'ancrage.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ancrer sur un bouton</caption>
     * popup.setIndexedTag(btn);
     *
     * @example <caption>Exemple 2 : Réinitialiser l'ancre</caption>
     * popup.setIndexedTag(null);
     */
    setIndexedTag(tag) {
        this.#indexedTag = tag instanceof NTag ? tag : null;
        return this;
    }

    /**
     * Retourne la balise déclencheur exclue de la fermeture au clic extérieur.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Lire la balise déclencheur</caption>
     * const trigger = popup.getActionTag();
     *
     * @example <caption>Exemple 2 : Repli sur getIndexedTag()</caption>
     * console.log(popup.getActionTag() === popup.getIndexedTag());
     */
    getActionTag() {
        return this.#actionTag || this.getIndexedTag();
    }

    /**
     * Définit la balise déclencheur exclue de la fermeture au clic extérieur.
     *
     * @param {NTag|null} tag - Balise déclencheur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un bouton déclencheur distinct</caption>
     * popup.setActionTag(toggleBtn);
     *
     * @example <caption>Exemple 2 : Réinitialiser le déclencheur</caption>
     * popup.setActionTag(null);
     */
    setActionTag(tag) {
        this.#actionTag = tag instanceof NTag ? tag : null;
        return this;
    }

    /**
     * Définit simultanément les positions flottantes horizontale et verticale.
     *
     * @param {string|number} x - Position horizontale.
     * @param {string|number} y - Position verticale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Positionner à droite et en bas</caption>
     * popup.setFloatPosition('right', 'bottom');
     *
     * @example <caption>Exemple 2 : Centrer sur l'ancre</caption>
     * popup.setFloatPosition('center', 'center');
     */
    setFloatPosition(x, y) {
        this.#floatPositionX = x;
        this.#floatPositionY = y;
        return this;
    }

    /**
     * Retourne les positions flottantes `{ x, y }` configurées.
     *
     * @returns {{ x: string|number|null, y: string|number|null }}
     *
     * @example <caption>Exemple 1 : Lire la position configurée</caption>
     * const { x, y } = popup.getFloatPosition();
     *
     * @example <caption>Exemple 2 : Vérifier après modification</caption>
     * popup.setFloatPosition('right', 'top');
     * console.log(popup.getFloatPosition()); // { x: 'right', y: 'top' }
     */
    getFloatPosition() {
        return { x: this.#floatPositionX, y: this.#floatPositionY };
    }

    /**
     * Définit la position flottante horizontale.
     *
     * @param {string|number} x - Position horizontale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Aligner à droite</caption>
     * popup.setFloatPositionX('right');
     *
     * @example <caption>Exemple 2 : Basculer automatiquement gauche/droite</caption>
     * popup.setFloatPositionX('rightleft');
     */
    setFloatPositionX(x) {
        this.#floatPositionX = x;
        return this;
    }

    /**
     * Définit la position flottante verticale.
     *
     * @param {string|number} y - Position verticale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Aligner au-dessus</caption>
     * popup.setFloatPositionY('top');
     *
     * @example <caption>Exemple 2 : Basculer automatiquement bas/haut</caption>
     * popup.setFloatPositionY('bottomtop');
     */
    setFloatPositionY(y) {
        this.#floatPositionY = y;
        return this;
    }

    /**
     * Retourne la position flottante horizontale configurée.
     *
     * @returns {string|number|null}
     *
     * @example <caption>Exemple 1 : Lire la position X</caption>
     * console.log(popup.getFloatPositionX()); // 'left'
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatPositionX('center');
     * console.log(popup.getFloatPositionX()); // 'center'
     */
    getFloatPositionX() {
        return this.#floatPositionX;
    }

    /**
     * Retourne la position flottante verticale configurée.
     *
     * @returns {string|number|null}
     *
     * @example <caption>Exemple 1 : Lire la position Y</caption>
     * console.log(popup.getFloatPositionY()); // 'bottom'
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatPositionY('top');
     * console.log(popup.getFloatPositionY()); // 'top'
     */
    getFloatPositionY() {
        return this.#floatPositionY;
    }

    /**
     * Définit la largeur et la hauteur flottantes du popup.
     *
     * @param {number|string} width - Largeur (`number`, `'adapted'`, `'resizable'`, `'auto'`).
     * @param {number|string} height - Hauteur (`number`, `'adapted'`, `'resizable'`, `'auto'`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Taille fixe</caption>
     * popup.setFloatSize(320, 200);
     *
     * @example <caption>Exemple 2 : Taille adaptée à l'ancre</caption>
     * popup.setFloatSize('adapted', 'resizable');
     */
    setFloatSize(width, height) {
        this.#floatWidth = width;
        this.#floatHeight = height;
        return this;
    }

    /**
     * Retourne les dimensions flottantes `{ width, height }` configurées.
     *
     * @returns {{ width: number|string|null, height: number|string|null }}
     *
     * @example <caption>Exemple 1 : Lire la taille configurée</caption>
     * const { width, height } = popup.getFloatSize();
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatSize(300, 150);
     * console.log(popup.getFloatSize()); // { width: 300, height: 150 }
     */
    getFloatSize() {
        return { width: this.#floatWidth, height: this.#floatHeight };
    }

    /**
     * Définit la largeur flottante du popup.
     *
     * @param {number|string} width - Largeur souhaitée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Largeur fixe en pixels</caption>
     * popup.setFloatWidth(260);
     *
     * @example <caption>Exemple 2 : Largeur redimensionnable</caption>
     * popup.setFloatWidth('resizable');
     */
    setFloatWidth(width) {
        this.#floatWidth = width;
        return this;
    }

    /**
     * Définit la hauteur flottante du popup.
     *
     * @param {number|string} height - Hauteur souhaitée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Hauteur fixe en pixels</caption>
     * popup.setFloatHeight(180);
     *
     * @example <caption>Exemple 2 : Hauteur automatique</caption>
     * popup.setFloatHeight('auto');
     */
    setFloatHeight(height) {
        this.#floatHeight = height;
        return this;
    }

    /**
     * Retourne la largeur flottante configurée.
     *
     * @returns {number|string|null}
     *
     * @example <caption>Exemple 1 : Lire la largeur</caption>
     * console.log(popup.getFloatWidth());
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatWidth(240);
     * console.log(popup.getFloatWidth()); // 240
     */
    getFloatWidth() {
        return this.#floatWidth;
    }

    /**
     * Retourne la hauteur flottante configurée.
     *
     * @returns {number|string|null}
     *
     * @example <caption>Exemple 1 : Lire la hauteur</caption>
     * console.log(popup.getFloatHeight());
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatHeight(120);
     * console.log(popup.getFloatHeight()); // 120
     */
    getFloatHeight() {
        return this.#floatHeight;
    }

    /**
     * Définit les marges flottantes appliquées lors du positionnement.
     *
     * @param {number} [startX=0] - Marge de départ horizontale.
     * @param {number} [startY=0] - Marge de départ verticale.
     * @param {number} [endX=0] - Marge de fin horizontale.
     * @param {number} [endY=0] - Marge de fin verticale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Décalage vertical de 8px</caption>
     * popup.setFloatMargin(0, 8, 0, 8);
     *
     * @example <caption>Exemple 2 : Marges uniformes</caption>
     * popup.setFloatMargin(4, 4, 4, 4);
     */
    setFloatMargin(startX = 0, startY = 0, endX = 0, endY = 0) {
        this.#floatMargin = {
            startX: Number(startX) || 0,
            startY: Number(startY) || 0,
            endX: Number(endX) || 0,
            endY: Number(endY) || 0
        };
        return this;
    }

    /**
     * Retourne les marges flottantes configurées.
     *
     * @returns {{ startX: number, startY: number, endX: number, endY: number }}
     *
     * @example <caption>Exemple 1 : Lire les marges</caption>
     * console.log(popup.getFloatMargin());
     *
     * @example <caption>Exemple 2 : Après modification</caption>
     * popup.setFloatMargin(4, 8, 4, 8);
     * console.log(popup.getFloatMargin().startY); // 8
     */
    getFloatMargin() {
        return { ...this.#floatMargin };
    }

    /**
     * Définit la direction de défilement interne du popup (`'vertical'`, `'horizontal'`, `'both'`).
     *
     * @param {'vertical'|'horizontal'|'both'} [direction='vertical'] - Direction de défilement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Défilement vertical</caption>
     * popup.setScrollDirection('vertical');
     *
     * @example <caption>Exemple 2 : Défilement dans les deux axes</caption>
     * popup.setScrollDirection('both');
     */
    setScrollDirection(direction = 'vertical') {
        const dir = NStr.isString(direction) && !NStr.isEmpty(NStr.trim(direction))
            ? NStr.toLower(NStr.trim(direction))
            : 'vertical';
        this.setStyle('overflow', 'hidden');
        if (NStr.equals(dir, 'vertical')) {
            this.setStyle('overflow-y', 'auto');
        } else if (NStr.equals(dir, 'horizontal')) {
            this.setStyle('overflow-x', 'auto');
        } else {
            this.setStyle('overflow', 'auto');
        }
        return this;
    }

    /**
     * Calcule et applique la position et les dimensions flottantes du popup par rapport à son ancre.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Recalculer la position</caption>
     * popup.applyFloatPosition();
     *
     * @example <caption>Exemple 2 : Chaîner après modification du contenu</caption>
     * popup.setText('Mise à jour').applyFloatPosition();
     */
    applyFloatPosition() {
        if (!this.element || typeof window === 'undefined') {
            return this;
        }
        const scrollX = this.element.scrollLeft;
        const scrollY = this.element.scrollTop;

        this.setStyle({
            left: '0px',
            top: '0px',
            width: 'auto',
            height: 'auto'
        });

        const anchorEl = this.getIndexedTag()?.element || (typeof document !== 'undefined' ? document.body : null);
        if (!anchorEl) {
            return this;
        }

        const wWidth = window.innerWidth;
        const wHeight = window.innerHeight;
        const anchorRect = anchorEl.getBoundingClientRect();
        let popupRect = this.element.getBoundingClientRect();

        const widthSpec = NPopup.#normalizeSpec(this.#floatWidth, 'adapted');
        const heightSpec = NPopup.#normalizeSpec(this.#floatHeight, 'adapted');
        const xMode = NPopup.#normalizeSpec(this.#floatPositionX, 'left');
        const yMode = NPopup.#normalizeSpec(this.#floatPositionY, 'bottom');

        const widthRes = NPopup.#resolveDimension(widthSpec, anchorRect.width, popupRect.width, wWidth);
        if (widthRes.size !== null) {
            this.setStyle('width', `${widthRes.size}px`);
        }

        const heightRes = NPopup.#resolveDimension(heightSpec, anchorRect.height, popupRect.height, wHeight);
        if (heightRes.size !== null) {
            this.setStyle('height', `${heightRes.size}px`);
        }

        popupRect = this.element.getBoundingClientRect();
        const { startX, startY, endX, endY } = this.#floatMargin;

        const xPlacement = NPopup.#resolveAxisPosition({
            mode: xMode,
            beforeName: 'left',
            afterName: 'right',
            anchorStart: anchorRect.left,
            anchorEnd: anchorRect.right,
            anchorSize: anchorRect.width,
            popupSize: popupRect.width,
            viewportSize: wWidth,
            marginStart: startX,
            marginEnd: endX,
            resizable: widthRes.resizable
        });
        if (xPlacement.size !== null) {
            this.setStyle('width', `${xPlacement.size}px`);
        }
        this.setStyle('left', `${xPlacement.offset}px`);

        const yPlacement = NPopup.#resolveAxisPosition({
            mode: yMode,
            beforeName: 'top',
            afterName: 'bottom',
            anchorStart: anchorRect.top,
            anchorEnd: anchorRect.bottom,
            anchorSize: anchorRect.height,
            popupSize: popupRect.height,
            viewportSize: wHeight,
            marginStart: startY,
            marginEnd: endY,
            resizable: heightRes.resizable
        });
        if (yPlacement.size !== null) {
            this.setStyle('height', `${yPlacement.size}px`);
        }
        this.setStyle('top', `${yPlacement.offset}px`);

        this.element.scrollLeft = scrollX;
        this.element.scrollTop = scrollY;
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Détache les écouteurs globaux et détruit le popup.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le popup</caption>
     * popup.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * popup.destroy();
     */
    destroy() {
        this.#detachPopupEvents();
        const win = this.getWindow();
        if (win && this.#onBringToFront) {
            win.off('bringtofront', this.#onBringToFront);
        }
        this.#onBringToFront = null;
        this.#onOutsideClick = null;
        this.#onScrollResize = null;
        this.#indexedTag = null;
        this.#actionTag = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Attache les écouteurs globaux `click`, `scroll` et `resize`.
     * @private
     *
     * @example <caption>Exemple 1 : Activer les écouteurs à l'affichage</caption>
     * this.#attachPopupEvents();
     *
     * @example <caption>Exemple 2 : Idempotent si déjà attaché</caption>
     * this.#attachPopupEvents();
     */
    #attachPopupEvents() {
        if (this.#eventsAttached || typeof document === 'undefined' || typeof window === 'undefined') {
            return;
        }
        document.addEventListener('click', this.#onOutsideClick);
        window.addEventListener('scroll', this.#onScrollResize, true);
        window.addEventListener('resize', this.#onScrollResize);
        this.#eventsAttached = true;
    }

    /**
     * Détache les écouteurs globaux `click`, `scroll` et `resize`.
     * @private
     *
     * @example <caption>Exemple 1 : Détacher lors du masquage</caption>
     * this.#detachPopupEvents();
     *
     * @example <caption>Exemple 2 : Détacher lors de la destruction</caption>
     * this.#detachPopupEvents();
     */
    #detachPopupEvents() {
        if (!this.#eventsAttached || typeof document === 'undefined' || typeof window === 'undefined') {
            return;
        }
        document.removeEventListener('click', this.#onOutsideClick);
        window.removeEventListener('scroll', this.#onScrollResize, true);
        window.removeEventListener('resize', this.#onScrollResize);
        this.#eventsAttached = false;
    }

    /**
     * Normalise une spécification de position ou de dimension.
     * @param {string|number|null} value
     * @param {string} fallback
     * @returns {string|number}
     * @private
     *
     * @example <caption>Exemple 1 : Normaliser une chaîne</caption>
     * const mode = NPopup.#normalizeSpec('RIGHT', 'left'); // 'right'
     *
     * @example <caption>Exemple 2 : Conserver un nombre</caption>
     * const px = NPopup.#normalizeSpec(200, 'adapted'); // 200
     */
    static #normalizeSpec(value, fallback) {
        if (typeof value === 'number') {
            return value;
        }
        if (NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            return NStr.toLower(NStr.trim(value));
        }
        return fallback;
    }

    /**
     * Calcule la taille initiale sur un axe (`width` ou `height`).
     * @private
     *
     * @example <caption>Exemple 1 : Résoudre une taille adaptée</caption>
     * NPopup.#resolveDimension('adapted', 120, 80, 1024);
     *
     * @example <caption>Exemple 2 : Résoudre une taille fixe bornée</caption>
     * NPopup.#resolveDimension(1500, 120, 80, 1024); // { size: 1024, resizable: false }
     */
    static #resolveDimension(spec, anchorExtent, popupExtent, viewportExtent) {
        if (typeof spec === 'number') {
            return { size: Math.min(spec, viewportExtent), resizable: false };
        }
        if (spec === 'adapted') {
            return { size: Math.min(anchorExtent, viewportExtent), resizable: false };
        }
        if (spec === 'resizable') {
            return {
                size: popupExtent > viewportExtent ? viewportExtent : null,
                resizable: true
            };
        }
        return {
            size: popupExtent > viewportExtent ? viewportExtent : null,
            resizable: false
        };
    }

    /**
     * Calcule la coordonnée (`left` ou `top`) et un éventuel ajustement de taille sur un axe.
     * @private
     *
     * @example <caption>Exemple 1 : Placer avant ou après l'ancre</caption>
     * NPopup.#resolveAxisPosition({ mode: 'bottom', beforeName: 'top', afterName: 'bottom', anchorStart: 50, anchorEnd: 90, anchorSize: 40, popupSize: 120, viewportSize: 800, marginStart: 0, marginEnd: 0, resizable: false });
     *
     * @example <caption>Exemple 2 : Centrer sur l'axe</caption>
     * NPopup.#resolveAxisPosition({ mode: 'center', beforeName: 'left', afterName: 'right', anchorStart: 100, anchorEnd: 200, anchorSize: 100, popupSize: 160, viewportSize: 800, marginStart: 0, marginEnd: 0, resizable: false });
     */
    static #resolveAxisPosition({
        mode,
        beforeName,
        afterName,
        anchorStart,
        anchorEnd,
        anchorSize,
        popupSize,
        viewportSize,
        marginStart,
        marginEnd,
        resizable
    }) {
        const placeBefore = () => {
            const pos = anchorStart - popupSize - marginStart;
            if (pos < 0) {
                return {
                    offset: marginEnd,
                    size: resizable ? Math.max(0, anchorStart - (marginStart + marginEnd)) : null
                };
            }
            return { offset: pos, size: null };
        };

        const placeAfter = () => {
            const end = anchorEnd + popupSize + marginStart;
            if (end > viewportSize) {
                if (resizable) {
                    const available = viewportSize - anchorEnd;
                    return {
                        offset: anchorEnd + marginStart,
                        size: Math.max(0, available - (marginStart + marginEnd))
                    };
                }
                const overflow = (anchorEnd + popupSize) - viewportSize;
                return { offset: anchorEnd - overflow - marginEnd, size: null };
            }
            return { offset: anchorEnd + marginStart, size: null };
        };

        if (mode === beforeName) {
            return placeBefore();
        }
        if (mode === afterName) {
            return placeAfter();
        }
        if (mode === 'center') {
            const center = anchorStart + ((anchorSize - popupSize) / 2);
            if (center + popupSize > viewportSize) {
                const clamped = Math.max(0, center - ((center + popupSize) - viewportSize));
                return { offset: clamped, size: null };
            }
            return { offset: center, size: null };
        }
        if (mode === `${afterName}${beforeName}` || mode === `${beforeName}${afterName}`) {
            if (anchorEnd + popupSize + marginStart <= viewportSize) {
                return { offset: anchorEnd + marginStart, size: null };
            }
            if (anchorStart - popupSize - marginStart >= 0) {
                return { offset: anchorStart - popupSize - marginStart, size: null };
            }
            return anchorStart > (viewportSize - anchorEnd) ? placeBefore() : placeAfter();
        }

        if (anchorStart + popupSize + marginStart > viewportSize) {
            if (resizable) {
                const available = viewportSize - anchorStart;
                return {
                    offset: anchorStart + marginStart,
                    size: Math.max(0, available - (marginStart + marginEnd))
                };
            }
            return { offset: anchorStart - marginEnd, size: null };
        }
        return { offset: anchorStart + marginStart, size: null };
    }

    /**
     * Crée et initialise une nouvelle instance de `NPopup`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NPopup} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const popup = NPopup.create({ floatWidth: 280, floatHeight: 160 });
     *
     * @example <caption>Exemple 2 : Création ancrée</caption>
     * const popup = NPopup.create({ indexedTag: anchorBtn });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NPopup;
