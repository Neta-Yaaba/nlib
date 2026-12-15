/**
 * @file NTag.js
 * @module @nlib/js-frontend/dom/elements/NTag
 * @description Classe de base des éléments HTML de NLib assurant la manipulation du DOM, des styles, des événements et de la traduction.
 * @see NObject
 * @see NLang
 */

import { NObject } from '../../../backend/core/NObject.js';
import { NLang } from '../../../backend/language/NLang.js';
import { NArray } from '../../../backend/utils/NArray.js';

/**
 * @class NTag
 * @extends NObject
 * @classdesc Classe de base universelle des balises et composants visuels de NLib.
 *
 * @see NObject
 * @see NLang
 *
 * @example <caption>Exemple 1 : Créer une balise div avec classes, style et contenu</caption>
 * const box = NTag.create({
 *     tagName: 'div',
 *     id: 'card-1',
 *     classes: ['card', 'shadow'],
 *     style: { padding: '16px', backgroundColor: '#fff' },
 *     text: 'Bonjour NLib'
 * });
 * box.mount(document.body);
 *
 * @example <caption>Exemple 2 : Créer une sous-classe spécialisée</caption>
 * class NButton extends NTag {
 *     constructor(options = {}) {
 *         super({ ...options, tagName: 'button' });
 *     }
 * }
 * const btn = new NButton({ text: 'Valider', attrs: { type: 'submit' } });
 */
export class NTag extends NObject {

    // =========================================================================
    // Constantes statiques (Thèmes & Styles visuels)
    // =========================================================================

    /**
     * Liste des thèmes pris en charge par NLib (`'light'`, `'dark'`, `'auto'`, `'system'`).
     * @readonly
     * @type {readonly ['light', 'dark', 'auto', 'system']}
     */
    static THEMES = Object.freeze(['light', 'dark', 'auto', 'system']);

    /**
     * Liste des styles visuels pris en charge par NLib.
     * @readonly
     * @type {readonly string[]}
     */
    static STYLES = Object.freeze([
        'default',
        'solid',
        'outline',
        'flat',
        'fluent',
        'glass',
        'material',
        'minimal',
        'neumorphism'
    ]);

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Nom de la balise HTML (en minuscules).
     * @type {string}
     * @private
     */
    #tagName = 'div';

    /**
     * Nœud DOM sous-jacent géré par cette instance (porte `_ntag` pointant vers `this`).
     * @type {Element|null}
     * @private
     */
    #element = null;

    /**
     * Ponts d'écouteurs DOM attachés sur `#element` par nom d'événement pour nettoyage dans `off()` / `destroy()`.
     * Reste à `null` tant qu'aucun écouteur n'est enregistré.
     * @type {Map<string, Function>|null}
     * @private
     */
    #domBridge = null;

    /**
     * MediaQueryList utilisée lorsque le thème de l'instance suit `'auto'` / `'system'`.
     * @type {MediaQueryList|null}
     * @private
     */
    #systemThemeMql = null;

    /**
     * Fonction de rappel attachée à `#systemThemeMql`.
     * @type {Function|null}
     * @private
     */
    #systemThemeHandler = null;

    /**
     * Observateur de redimensionnement partagé entre toutes les instances `NTag` abonnées à `'resize'`.
     * @type {ResizeObserver|null}
     * @private
     */
    static #resizeObserver = null;

    /**
     * Ensemble des éléments DOM actuellement observés par `NTag.#resizeObserver`.
     * @type {Set<Element>}
     * @private
     */
    static #resizeTargets = new Set();

    /**
     * Indique si cette instance est actuellement observée par `NTag.#resizeObserver`.
     * @type {boolean}
     * @private
     */
    #resizeObserved = false;

    /**
     * Observateur de visibilité dans le viewport partagé entre toutes les instances `NTag` abonnées à `'visibility'`.
     * @type {IntersectionObserver|null}
     * @private
     */
    static #visibilityObserver = null;

    /**
     * Ensemble des éléments DOM actuellement observés par `NTag.#visibilityObserver`.
     * @type {Set<Element>}
     * @private
     */
    static #visibilityTargets = new Set();

    /**
     * Indique si cette instance est actuellement observée par `NTag.#visibilityObserver`.
     * @type {boolean}
     * @private
     */
    #visibilityObserved = false;

    /**
     * Dernier état connu de visibilité dans le viewport pour l'événement `'visibility'`.
     * @type {boolean}
     * @private
     */
    #lastVisibleInScreen = false;

    /**
     * État et écouteurs internes du geste `'longclick'` créés paresseusement.
     * @type {{ timer: any, onDown: Function, onCancel: Function }|null}
     * @private
     */
    #longClickState = null;

    /**
     * Délai en millisecondes avant déclenchement de `'longclick'`.
     * @type {number}
     * @private
     */
    #longClickDelay = 500;

    /**
     * Dernier état connu de rattachement au document (`element.isConnected`).
     * @type {boolean}
     * @private
     */
    #lastConnected = false;

    /**
     * Valeur `display` inline mémorisée avant un appel à `hide()`.
     * @type {string}
     * @private
     */
    #previousDisplay = '';

    /**
     * Indicateur de réentrance pendant l'exécution de `destroy()`.
     * @type {boolean}
     * @private
     */
    #destroying = false;

    /**
     * Clé de traduction associée à la balise pour `setTextId()` / `applyLanguage()`.
     * @type {string|string[]|null}
     * @private
     */
    #textId = null;

    /**
     * Paramètres dynamiques associés à `#textId`.
     * @type {Object<string, any>|null}
     * @private
     */
    #textParams = null;

    /**
     * Table des clés de traduction par nom d'attribut HTML (`attrName -> { textId, params }`).
     * @type {Map<string, { textId: string|string[], params: Object<string, any>|null }>|null}
     * @private
     */
    #attrTextIds = null;

    /**
     * Indique que la mise à jour textuelle en cours provient de `applyLanguage()`.
     * @type {boolean}
     * @private
     */
    #applyingLanguage = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NTag`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création par objet de configuration</caption>
     * const p = NTag.create({ tagName: 'p', text: 'Paragraphe', classes: ['lead'] });
     *
     * @example <caption>Exemple 2 : Création rapide par nom de balise</caption>
     * const span = NTag.create('span').setText('Badge');
     */
    constructor() {
        super();
    }

    /**
     * Initialise la balise HTML et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {string} [options.tagName='div'] - Nom de la balise HTML à créer.
     * @param {string} [options.id] - Identifiant DOM (`id`).
     * @param {string|string[]} [options.classes] - Classe(s) CSS initiale(s).
     * @param {string} [options.className] - Chaîne de classes CSS initiale.
     * @param {Object<string, any>} [options.attrs] - Attributs HTML initiaux.
     * @param {Object<string, any>} [options.data] - Attributs `data-*` initiaux.
     * @param {Object<string, string>} [options.style] - Styles CSS en ligne initiaux.
     * @param {'light'|'dark'|'auto'|null} [options.theme] - Thème visuel appliqué via `data-n-theme`.
     * @param {string|null} [options.styleName] - Nom du style visuel appliqué via `data-n-style` (`'default'`, `'solid'`, `'glass'`, etc.).
     * @param {string} [options.text] - Contenu textuel initial (`textContent`).
     * @param {string} [options.html] - Contenu HTML initial (`innerHTML`).
     * @param {Array<NTag|Node|string>} [options.children] - Enfants initiaux à ajouter.
     * @param {Object<string, Function>} [options.events] - Écouteurs d'événements initiaux.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomTag extends NTag {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-tag');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create() avec options</caption>
     * const p = NTag.create({ tagName: 'p', text: 'Bonjour' });
     */
    init(options = {}) {
        super.init(options);
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const rawTag = typeof opts.tagName === 'string' && opts.tagName.trim()
            ? opts.tagName.trim().toLowerCase()
            : 'div';
        this.#tagName = rawTag;
        if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
            this.#element = document.createElement(this.#tagName);
        }

        if (this.#element) {
            Object.defineProperty(this.#element, '_ntag', {
                value: this,
                configurable: true,
                writable: true
            });
            this.#lastConnected = Boolean(this.#element.isConnected);
        }

        if (typeof opts.longClickDelay === 'number' && opts.longClickDelay > 0) {
            this.#longClickDelay = Math.trunc(opts.longClickDelay);
        }
        if (typeof opts.id === 'string' && opts.id.trim()) {
            this.id = opts.id.trim();
        }
        if (opts.className) {
            this.addClass(opts.className);
        }
        if (opts.classes) {
            if (Array.isArray(opts.classes)) {
                this.addClass(...opts.classes);
            } else {
                this.addClass(opts.classes);
            }
        }
        if (opts.attrs && typeof opts.attrs === 'object') {
            this.setAttrs(opts.attrs);
        }
        if (opts.data && typeof opts.data === 'object') {
            for (const [k, v] of Object.entries(opts.data)) {
                this.setData(k, v);
            }
        }
        if (opts.style && typeof opts.style === 'object') {
            this.setStyle(opts.style);
        }
        if (opts.theme !== undefined) {
            this.setTheme(opts.theme);
        }
        if (opts.styleName !== undefined) {
            this.setStyleName(opts.styleName);
        }
        if (opts.text !== undefined) {
            this.setText(opts.text);
        } else if (opts.html !== undefined) {
            this.setHtml(opts.html);
        }
        if (Array.isArray(opts.children) && opts.children.length > 0) {
            this.append(...opts.children);
        }
        if (opts.events && typeof opts.events === 'object') {
            for (const [eventName, handler] of Object.entries(opts.events)) {
                if (typeof handler === 'function') {
                    this.on(eventName, handler);
                }
            }
        }
        if (opts.textId !== undefined && opts.textId !== null) {
            this.setTextId(opts.textId, opts.textParams);
        }
    }

    // =========================================================================
    // Getters & Setters
    // =========================================================================

    /**
     * Retourne le nom de la balise HTML en minuscules.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le nom de balise</caption>
     * const tag = NTag.create('section');
     * console.log(tag.tagName); // 'section'
     *
     * @example <caption>Exemple 2 : Balise par défaut</caption>
     * console.log(NTag.create().tagName); // 'div'
     */
    get tagName() {
        return this.#tagName;
    }

    /**
     * Retourne le nœud DOM sous-jacent (`Element` ou `null`).
     * @returns {Element|null}
     *
     * @example <caption>Exemple 1 : Accéder au nœud DOM natif</caption>
     * const tag = NTag.create('div');
     * console.log(tag.element?.nodeName); // 'DIV'
     *
     * @example <caption>Exemple 2 : Insérer dans un conteneur natif</caption>
     * document.body.appendChild(tag.element);
     */
    get element() {
        return this.#element;
    }

    /**
     * Alias court de `element`.
     * @returns {Element|null}
     *
     * @example <caption>Exemple 1 : Accès rapide via el</caption>
     * const tag = NTag.create('span');
     * console.log(tag.el === tag.element); // true
     *
     * @example <caption>Exemple 2 : Lecture d'une propriété DOM</caption>
     * console.log(tag.el?.tagName); // 'SPAN'
     */
    get el() {
        return this.#element;
    }

    /**
     * Retourne l'instance `NTag` parente résolue depuis `#element.parentElement._ntag`, ou `null`.
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Vérifier le parent après append()</caption>
     * const parent = NTag.create('ul');
     * const child = NTag.create('li');
     * parent.append(child);
     * console.log(child.parent === parent); // true
     *
     * @example <caption>Exemple 2 : Balise racine sans parent</caption>
     * console.log(NTag.create().parent); // null
     */
    get parent() {
        return this.#element?.parentElement?._ntag ?? null;
    }

    /**
     * Retourne l'instance unique `NWindow` attachée à `document.body`, ou `null`.
     * @returns {import('../NWindow.js').NWindow|null}
     *
     * @example <caption>Exemple 1 : Accéder à la fenêtre applicative depuis un composant</caption>
     * const btn = NTag.create('button');
     * btn.getWindow()?.navigate('/profile');
     *
     * @example <caption>Exemple 2 : Afficher un message toast depuis un élément</caption>
     * this.getWindow()?.showMessage('Action effectuée');
     */
    getWindow() {
        if (typeof document === 'undefined') {
            return null;
        }
        return document.body?._nwindow ?? null;
    }

    /**
     * Délègue l'exécution séquentielle d'une liste de requêtes à `getWindow().fetchData()`.
     *
     * @async
     * @param {Array<{resultKey: string, params?: *, action?: string, validate?: (results: Object) => *}>} [requests=[]] - Liste des requêtes à exécuter.
     * @returns {Promise<Object>} Objet regroupant les résultats indexés par `resultKey`.
     *
     * @example <caption>Exemple 1 : Exécuter une requête depuis une balise</caption>
     * const data = await tag.fetchData([
     *     { resultKey: 'user', params: { type: 'getUser', id: 1 } }
     * ]);
     *
     * @example <caption>Exemple 2 : Chaîner deux requêtes avec validation</caption>
     * const res = await tag.fetchData([
     *     { resultKey: 'user', params: { type: 'getUser' } },
     *     { resultKey: 'orders', validate: (r) => (r.user ? { type: 'getOrders', id: r.user.id } : null) }
     * ]);
     */
    async fetchData(requests = []) {
        const win = this.getWindow();
        if (!win || typeof win.fetchData !== 'function') {
            return {};
        }
        return win.fetchData(requests);
    }

    /**
     * Retourne les instances `NTag` enfants directes résolues depuis `#element.children`.
     * @returns {NTag[]}
     *
     * @example <caption>Exemple 1 : Compter les enfants</caption>
     * const list = NTag.create('ul').append(NTag.create('li'), NTag.create('li'));
     * console.log(list.children.length); // 2
     *
     * @example <caption>Exemple 2 : Parcourir les enfants</caption>
     * list.children.forEach((c) => console.log(c.tagName));
     */
    get children() {
        if (!this.#element || !this.#element.children) {
            return [];
        }
        const list = [];
        for (const el of this.#element.children) {
            if (el && el._ntag) {
                list.push(el._ntag);
            }
        }
        return list;
    }

    /**
     * Parcourt les enfants directs de la balise avec une fonction de rappel.
     *
     * @param {(child: NTag, index: number, children: NTag[]) => (boolean|void)} callback - Fonction exécutée pour chaque enfant.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir tous les enfants</caption>
     * list.forEach((child, index) => console.log(index, child.tagName));
     *
     * @example <caption>Exemple 2 : Interrompre le parcours</caption>
     * list.forEach((child) => (child.id === 'stop' ? false : undefined));
     */
    forEach(callback) {
        NArray.forEach(this.children, callback);
        return this;
    }

    /**
     * Parcourt les enfants directs de la balise avec une fonction de rappel asynchrone.
     *
     * @param {(child: NTag, index: number, children: NTag[]) => Promise<boolean|void>|boolean|void} callback - Fonction asynchrone exécutée pour chaque enfant.
     * @returns {Promise<this>} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir les enfants de façon asynchrone</caption>
     * await list.forEachAsync(async (child) => {
     *     await child.show();
     * });
     *
     * @example <caption>Exemple 2 : Interrompre le parcours asynchrone</caption>
     * await list.forEachAsync(async (child) => (child.id === 'stop' ? false : undefined));
     */
    async forEachAsync(callback) {
        await NArray.forEachAsync(this.children, callback);
        return this;
    }

    /**
     * Retourne l'attribut `id` de la balise.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire l'identifiant</caption>
     * const box = NTag.create({ id: 'header' });
     * console.log(box.id); // 'header'
     *
     * @example <caption>Exemple 2 : Balise sans id</caption>
     * console.log(NTag.create().id); // ''
     */
    get id() {
        return this.#element?.id || '';
    }

    /**
     * Définit l'attribut `id` de la balise.
     * @param {string} value - Nouvel identifiant.
     *
     * @example <caption>Exemple 1 : Définir l'id</caption>
     * const box = NTag.create();
     * box.id = 'main-panel';
     *
     * @example <caption>Exemple 2 : Modifier l'id dynamiquement</caption>
     * box.id = 'panel-2';
     */
    set id(value) {
        if (this.#element && typeof value === 'string') {
            this.#element.id = value.trim();
        }
    }

    /**
     * Retourne le contenu textuel (`textContent`) de la balise.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le texte</caption>
     * const p = NTag.create({ tagName: 'p', text: 'Salut' });
     * console.log(p.text); // 'Salut'
     *
     * @example <caption>Exemple 2 : Texte vide par défaut</caption>
     * console.log(NTag.create('p').text); // ''
     */
    get text() {
        return this.#element?.textContent ?? '';
    }

    /**
     * Définit le contenu textuel (`textContent`) de la balise.
     * @param {string} value - Texte à afficher.
     *
     * @example <caption>Exemple 1 : Définir le texte via setter</caption>
     * const p = NTag.create('p');
     * p.text = 'Nouveau contenu';
     *
     * @example <caption>Exemple 2 : Effacer le texte</caption>
     * p.text = '';
     */
    set text(value) {
        this.setText(value);
    }

    /**
     * Retourne le contenu HTML interne (`innerHTML`) de la balise.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le HTML interne</caption>
     * const div = NTag.create({ html: '<b>Gras</b>' });
     * console.log(div.html); // '<b>Gras</b>'
     *
     * @example <caption>Exemple 2 : Balise vide</caption>
     * console.log(NTag.create().html); // ''
     */
    get html() {
        return this.#element?.innerHTML ?? '';
    }

    /**
     * Définit le contenu HTML interne (`innerHTML`) de la balise.
     * @param {string} value - Chaîne HTML.
     *
     * @example <caption>Exemple 1 : Injecter du HTML</caption>
     * const div = NTag.create();
     * div.html = '<span>Texte</span>';
     *
     * @example <caption>Exemple 2 : Vider le HTML</caption>
     * div.html = '';
     */
    set html(value) {
        this.setHtml(value);
    }

    // =========================================================================
    // Attributs & Dataset
    // =========================================================================

    /**
     * Définit un attribut HTML (ou le supprime si `value` est `null` ou `false`).
     *
     * @param {string} name - Nom de l'attribut.
     * @param {string|number|boolean|null} value - Valeur de l'attribut.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un attribut textuel</caption>
     * const input = NTag.create('input').setAttr('type', 'email').setAttr('placeholder', 'Email');
     *
     * @example <caption>Exemple 2 : Gérer un attribut booléen</caption>
     * input.setAttr('disabled', true);
     * input.setAttr('disabled', false); // Supprime l'attribut
     */
    setAttr(name, value) {
        if (!this.#element || typeof name !== 'string' || !name.trim()) {
            return this;
        }
        const attrName = name.trim();
        if (!this.#applyingLanguage) {
            this.#clearAttrTextId(attrName);
        }
        if (value === null || value === undefined || value === false) {
            this.#element.removeAttribute(attrName);
        } else if (value === true) {
            this.#element.setAttribute(attrName, '');
        } else if (typeof value === 'object') {
            this.#element.setAttribute(attrName, JSON.stringify(value));
        } else {
            this.#element.setAttribute(attrName, String(value));
        }
        return this;
    }

    /**
     * Définit plusieurs attributs HTML à partir d'un objet clé-valeur.
     *
     * @param {Object<string, any>} [attrs={}] - Dictionnaire d'attributs.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer plusieurs attributs sur un lien</caption>
     * const link = NTag.create('a').setAttrs({ href: 'https://nlib.dev', target: '_blank', rel: 'noopener' });
     *
     * @example <caption>Exemple 2 : Attributs d'accessibilité ARIA</caption>
     * NTag.create('button').setAttrs({ 'aria-label': 'Fermer', role: 'button' });
     */
    setAttrs(attrs = {}) {
        if (!attrs || typeof attrs !== 'object') {
            return this;
        }
        for (const [k, v] of Object.entries(attrs)) {
            this.setAttr(k, v);
        }
        return this;
    }

    /**
     * Retourne la valeur d'un attribut HTML, ou `null` s'il est absent.
     *
     * @param {string} name - Nom de l'attribut.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire un attribut existant</caption>
     * const a = NTag.create({ tagName: 'a', attrs: { href: '/accueil' } });
     * console.log(a.getAttr('href')); // '/accueil'
     *
     * @example <caption>Exemple 2 : Attribut absent</caption>
     * console.log(a.getAttr('target')); // null
     */
    getAttr(name) {
        if (!this.#element || typeof name !== 'string' || !name.trim()) {
            return null;
        }
        return this.#element.getAttribute(name.trim());
    }

    /**
     * Vérifie si un attribut HTML est présent sur la balise.
     *
     * @param {string} name - Nom de l'attribut.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier disabled</caption>
     * const btn = NTag.create('button').setAttr('disabled', true);
     * console.log(btn.hasAttr('disabled')); // true
     *
     * @example <caption>Exemple 2 : Vérifier un attribut absent</caption>
     * console.log(btn.hasAttr('hidden')); // false
     */
    hasAttr(name) {
        if (!this.#element || typeof name !== 'string' || !name.trim()) {
            return false;
        }
        return this.#element.hasAttribute(name.trim());
    }

    /**
     * Supprime un attribut HTML de la balise.
     *
     * @param {string} name - Nom de l'attribut à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer disabled</caption>
     * btn.removeAttr('disabled');
     *
     * @example <caption>Exemple 2 : Retrait chaîné</caption>
     * btn.removeAttr('title').removeAttr('aria-hidden');
     */
    removeAttr(name) {
        if (this.#element && typeof name === 'string' && name.trim()) {
            const attrName = name.trim();
            if (!this.#applyingLanguage) {
                this.#clearAttrTextId(attrName);
            }
            this.#element.removeAttribute(attrName);
        }
        return this;
    }

    /**
     * Définit une propriété JavaScript directement sur l'élément DOM sous-jacent
     * (ex. `value`, `checked`, `disabled`, `selectedIndex`).
     *
     * @param {string} name - Nom de la propriété DOM.
     * @param {any} value - Valeur à affecter.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Cocher une case à cocher</caption>
     * checkbox.setProperty('checked', true);
     *
     * @example <caption>Exemple 2 : Définir la valeur d'un champ de saisie</caption>
     * input.setProperty('value', 'Bonjour');
     */
    setProperty(name, value) {
        if (!this.#element || typeof name !== 'string') {
            return this;
        }
        const prop = name.trim();
        if (!prop || prop === '__proto__' || prop === 'constructor' || prop === 'prototype' || prop === '_ntag') {
            return this;
        }
        this.#element[prop] = value;
        return this;
    }

    /**
     * Lit la valeur d'une propriété JavaScript sur l'élément DOM sous-jacent.
     *
     * @param {string} name - Nom de la propriété DOM.
     * @returns {any} Valeur de la propriété, ou `undefined` si absente.
     *
     * @example <caption>Exemple 1 : Lire l'état coché d'une case</caption>
     * console.log(checkbox.getProperty('checked'));
     *
     * @example <caption>Exemple 2 : Lire la valeur courante d'un champ</caption>
     * console.log(input.getProperty('value'));
     */
    getProperty(name) {
        if (!this.#element || typeof name !== 'string') {
            return undefined;
        }
        const prop = name.trim();
        if (!prop || prop === '__proto__' || prop === 'constructor' || prop === 'prototype') {
            return undefined;
        }
        return this.#element[prop];
    }

    /**
     * Définit un attribut `data-*` via `dataset`.
     *
     * @param {string} key - Clé camelCase du dataset (ex: `'userId'` -> `data-user-id`).
     * @param {string|number|boolean|object|null} value - Valeur associée (`null`/`undefined` supprime l'entrée).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Stocker un identifiant métier</caption>
     * const row = NTag.create('tr').setData('rowId', 42);
     *
     * @example <caption>Exemple 2 : Supprimer une entrée dataset</caption>
     * row.setData('rowId', null);
     */
    setData(key, value) {
        if (!this.#element || !this.#element.dataset || typeof key !== 'string' || !key.trim()) {
            return this;
        }
        const k = key.trim();
        if (value === null || value === undefined) {
            delete this.#element.dataset[k];
        } else if (typeof value === 'object') {
            this.#element.dataset[k] = JSON.stringify(value);
        } else {
            this.#element.dataset[k] = String(value);
        }
        return this;
    }

    /**
     * Lit une valeur depuis `dataset`.
     *
     * @param {string} key - Clé camelCase du dataset.
     * @returns {string|undefined}
     *
     * @example <caption>Exemple 1 : Lire data-row-id</caption>
     * const row = NTag.create('tr').setData('rowId', '42');
     * console.log(row.getData('rowId')); // '42'
     *
     * @example <caption>Exemple 2 : Clé absente</caption>
     * console.log(row.getData('inconnue')); // undefined
     */
    getData(key) {
        if (!this.#element || !this.#element.dataset || typeof key !== 'string' || !key.trim()) {
            return undefined;
        }
        return this.#element.dataset[key.trim()];
    }

    // =========================================================================
    // Classes CSS & Styles en ligne
    // =========================================================================

    /**
     * Ajoute une ou plusieurs classes CSS à la balise (accepte aussi les chaînes séparées par des espaces).
     *
     * @param {...string} names - Noms de classes CSS.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter plusieurs classes</caption>
     * const card = NTag.create().addClass('card', 'card-primary');
     *
     * @example <caption>Exemple 2 : Ajouter via une chaîne séparée par des espaces</caption>
     * card.addClass('p-4 rounded');
     */
    addClass(...names) {
        if (!this.#element || !this.#element.classList) {
            return this;
        }
        for (const item of names) {
            if (typeof item !== 'string') continue;
            for (const token of item.split(/\s+/).filter(Boolean)) {
                this.#element.classList.add(token);
            }
        }
        return this;
    }

    /**
     * Retire une ou plusieurs classes CSS de la balise.
     *
     * @param {...string} names - Noms de classes CSS à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer une classe</caption>
     * card.removeClass('hidden');
     *
     * @example <caption>Exemple 2 : Retirer plusieurs classes</caption>
     * card.removeClass('bg-red', 'text-white');
     */
    removeClass(...names) {
        if (!this.#element || !this.#element.classList) {
            return this;
        }
        for (const item of names) {
            if (typeof item !== 'string') continue;
            for (const token of item.split(/\s+/).filter(Boolean)) {
                this.#element.classList.remove(token);
            }
        }
        return this;
    }

    /**
     * Bascule la présence d'une classe CSS sur la balise.
     *
     * @param {string} name - Nom de la classe CSS.
     * @param {boolean} [force] - Si défini, force l'ajout (`true`) ou la suppression (`false`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Basculer la classe active</caption>
     * btn.toggleClass('active');
     *
     * @example <caption>Exemple 2 : Forcer l'état selon une condition</caption>
     * btn.toggleClass('is-loading', isLoading);
     */
    toggleClass(name, force) {
        if (!this.#element || !this.#element.classList || typeof name !== 'string' || !name.trim()) {
            return this;
        }
        for (const token of name.split(/\s+/).filter(Boolean)) {
            if (force === undefined) {
                this.#element.classList.toggle(token);
            } else {
                this.#element.classList.toggle(token, Boolean(force));
            }
        }
        return this;
    }

    /**
     * Vérifie si la balise possède une classe CSS donnée.
     *
     * @param {string} name - Nom de la classe CSS.
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Tester une classe présente</caption>
     * const tag = NTag.create({ classes: ['btn'] });
     * console.log(tag.hasClass('btn')); // true
     *
     * @example <caption>Exemple 2 : Tester une classe absente</caption>
     * console.log(tag.hasClass('active')); // false
     */
    hasClass(name) {
        if (!this.#element || !this.#element.classList || typeof name !== 'string' || !name.trim()) {
            return false;
        }
        return this.#element.classList.contains(name.trim());
    }

    /**
     * Applique une ou plusieurs propriétés de style CSS en ligne sur la balise.
     * Accepte un objet `{ propriété: valeur }` ou une paire `(propriété, valeur)`.
     *
     * @param {string|Object<string, string|number>} propOrObj - Nom de propriété CSS ou objet de styles.
     * @param {string|number} [value] - Valeur CSS si le premier argument est un nom de propriété.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer un objet de styles</caption>
     * box.setStyle({ display: 'flex', gap: '8px', backgroundColor: '#f5f5f5' });
     *
     * @example <caption>Exemple 2 : Appliquer une propriété unique</caption>
     * box.setStyle('color', '#1a1a1a');
     */
    setStyle(propOrObj, value) {
        if (!this.#element || !this.#element.style) {
            return this;
        }
        if (propOrObj && typeof propOrObj === 'object') {
            for (const [prop, val] of Object.entries(propOrObj)) {
                this.setStyle(prop, val);
            }
            return this;
        }
        if (typeof propOrObj === 'string' && propOrObj.trim()) {
            const prop = propOrObj.trim();
            if (value === null || value === undefined || value === '') {
                return this.removeStyle(prop);
            }

            let valStr;
            if (typeof value === 'number') {
                if (!Number.isFinite(value)) {
                    return this;
                }
                valStr = String(value);
            } else {
                valStr = String(value).trim();
            }

            let priority = '';
            if (/!important$/i.test(valStr)) {
                priority = 'important';
                valStr = valStr.replace(/\s*!important$/i, '').trim();
            }

            const cssProp = prop.startsWith('--')
                ? prop
                : (prop.includes('-') ? prop : prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));

            if (priority || cssProp.includes('-')) {
                this.#element.style.setProperty(cssProp, valStr, priority);
            } else {
                this.#element.style[prop] = valStr;
            }
        }
        return this;
    }

    /**
     * Lit la valeur d'une propriété de style en ligne sur la balise.
     *
     * @param {string} prop - Nom de la propriété CSS.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire une propriété en camelCase</caption>
     * box.setStyle('color', 'red');
     * console.log(box.getStyle('color')); // 'red'
     *
     * @example <caption>Exemple 2 : Lire une propriété CSS personnalisée</caption>
     * box.setStyle('--accent', '#0066ff');
     * console.log(box.getStyle('--accent')); // '#0066ff'
     */
    getStyle(prop) {
        if (!this.#element || !this.#element.style || typeof prop !== 'string' || !prop.trim()) {
            return '';
        }
        const p = prop.trim();
        return p.includes('-')
            ? this.#element.style.getPropertyValue(p).trim()
            : (this.#element.style[p] || '');
    }

    /**
     * Supprime une ou plusieurs propriétés de style en ligne sur la balise.
     *
     * @param {...string} props - Noms de propriétés CSS (camelCase, kebab-case ou `--var`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer une propriété de style</caption>
     * box.removeStyle('color');
     *
     * @example <caption>Exemple 2 : Retirer plusieurs propriétés</caption>
     * box.removeStyle('backgroundColor', '--accent');
     */
    removeStyle(...props) {
        if (!this.#element || !this.#element.style) {
            return this;
        }
        for (const item of props) {
            if (typeof item !== 'string' || !item.trim()) continue;
            const p = item.trim();
            const cssProp = p.startsWith('--')
                ? p
                : (p.includes('-') ? p : p.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
            this.#element.style.removeProperty(cssProp);
        }
        return this;
    }

    // =========================================================================
    // Contenu & Visibilité
    // =========================================================================

    /**
     * Définit le contenu textuel (`textContent`) de la balise.
     *
     * @param {string|number} text - Texte à afficher.
     * @param {boolean|{ destroy?: boolean }} [destroyChildren=true] - Détruit les anciens enfants `NTag` (`true` par défaut) ou les conserve (`false` / `{ destroy: false }`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte</caption>
     * const title = NTag.create('h1').setText('Bienvenue');
     *
     * @example <caption>Exemple 2 : Remplacer le contenu sans détruire les anciens enfants</caption>
     * container.setText('Vide', false);
     */
    setText(text, destroyChildren = true) {
        if (!this.#applyingLanguage && (this.#textId !== null || this.#textParams !== null)) {
            this.#textId = null;
            this.#textParams = null;
            this.#syncLangClass();
        }
        if (this.#element) {
            const shouldDestroy = typeof destroyChildren === 'boolean' ? destroyChildren : (destroyChildren?.destroy !== false);
            const prevChildren = this.children;
            this.#element.textContent = (text === null || text === undefined) ? '' : String(text);
            for (const child of prevChildren) {
                child.#syncSubtreeMountState();
                if (shouldDestroy) {
                    child.destroy();
                }
            }
        }
        return this;
    }

    /**
     * Définit le contenu HTML (`innerHTML`) de la balise.
     *
     * @param {string} html - Chaîne HTML.
     * @param {boolean|{ destroy?: boolean }} [destroyChildren=true] - Détruit les anciens enfants `NTag` (`true` par défaut) ou les conserve (`false` / `{ destroy: false }`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir du HTML</caption>
     * const box = NTag.create().setHtml('<strong>Important</strong>');
     *
     * @example <caption>Exemple 2 : Remplacer le HTML en conservant les anciennes instances</caption>
     * box.setHtml('<p>Nouveau</p>', false);
     */
    setHtml(html, destroyChildren = true) {
        if (!this.#applyingLanguage && (this.#textId !== null || this.#textParams !== null)) {
            this.#textId = null;
            this.#textParams = null;
            this.#syncLangClass();
        }
        if (this.#element) {
            const shouldDestroy = typeof destroyChildren === 'boolean' ? destroyChildren : (destroyChildren?.destroy !== false);
            const prevChildren = this.children;
            this.#element.innerHTML = (html === null || html === undefined) ? '' : String(html);
            for (const child of prevChildren) {
                child.#syncSubtreeMountState();
                if (shouldDestroy) {
                    child.destroy();
                }
            }
        }
        return this;
    }

    /**
     * Associe une clé de traduction `NLang` et ses paramètres à la balise, marque l'élément DOM
     * avec la classe `'n-lang'`, puis applique le texte traduit.
     *
     * @param {string|string[]|null} textId - Clé de traduction (`'save'`, `'user.create'`, `['user', 'create']`) ou `null` pour dissocier.
     * @param {Object<string, any>} [params={}] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un texte traduisible avec paramètres</caption>
     * const title = NTag.create('h1').setTextId('welcome', { name: 'Madi' });
     *
     * @example <caption>Exemple 2 : Dissocier la clé de traduction</caption>
     * title.setTextId(null);
     */
    setTextId(textId, params = null) {
        const isValid = Array.isArray(textId)
            ? textId.length > 0
            : (typeof textId === 'string' && textId.trim().length > 0);
        if (!isValid) {
            this.#textId = null;
            this.#textParams = null;
            this.#syncLangClass();
            return this;
        }
        this.#textId = Array.isArray(textId) ? [...textId] : textId.trim();
        this.#textParams = params && typeof params === 'object' ? { ...params } : null;
        this.#syncLangClass();
        return this.applyLanguage();
    }

    /**
     * Retourne la clé de traduction associée via `setTextId()`, ou `null`.
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction</caption>
     * const tag = NTag.create('span').setTextId('actions.save');
     * console.log(tag.getTextId()); // 'actions.save'
     *
     * @example <caption>Exemple 2 : Balise sans clé de traduction</caption>
     * console.log(NTag.create('span').getTextId()); // null
     */
    getTextId() {
        return this.#textId;
    }

    /**
     * Retourne une copie des paramètres de traduction associés via `setTextId()`, ou `null`.
     * @returns {Object<string, any>|null}
     *
     * @example <caption>Exemple 1 : Lire les paramètres de traduction</caption>
     * const tag = NTag.create('p').setTextId('welcome', { name: 'Madi' });
     * console.log(tag.getTextParams()); // { name: 'Madi' }
     *
     * @example <caption>Exemple 2 : Balise sans paramètres</caption>
     * console.log(NTag.create('span').getTextParams()); // null
     */
    getTextParams() {
        return this.#textParams ? { ...this.#textParams } : null;
    }

    /**
     * Associe une clé de traduction `NLang` et ses paramètres à un attribut HTML (`alt`, `title`, `placeholder`, `aria-label`, etc.),
     * marque l'élément avec `'n-lang'` et applique la valeur traduite.
     *
     * @param {string} name - Nom de l'attribut HTML.
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire un attribut placeholder et title</caption>
     * input.setAttrTextId('placeholder', 'form.email_placeholder')
     *      .setAttrTextId('title', 'form.email_hint', { max: 50 });
     *
     * @example <caption>Exemple 2 : Dissocier la clé de traduction d'un attribut</caption>
     * input.setAttrTextId('title', null);
     */
    setAttrTextId(name, textId, params = null) {
        if (typeof name !== 'string' || !name.trim()) {
            return this;
        }
        const attrName = name.trim();
        const isValid = Array.isArray(textId)
            ? textId.length > 0
            : (typeof textId === 'string' && textId.trim().length > 0);
        if (!isValid) {
            this.#clearAttrTextId(attrName);
            return this;
        }
        if (!this.#attrTextIds) {
            this.#attrTextIds = new Map();
        }
        this.#attrTextIds.set(attrName, {
            textId: Array.isArray(textId) ? [...textId] : textId.trim(),
            params: params && typeof params === 'object' ? { ...params } : null
        });
        this.#syncLangClass();
        return this.applyLanguage();
    }

    /**
     * Retourne la clé de traduction associée à un attribut via `setAttrTextId()`, ou `null`.
     *
     * @param {string} name - Nom de l'attribut HTML.
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé d'un attribut</caption>
     * console.log(img.getAttrTextId('alt')); // 'images.logo'
     *
     * @example <caption>Exemple 2 : Attribut non traduit</caption>
     * console.log(img.getAttrTextId('src')); // null
     */
    getAttrTextId(name) {
        if (typeof name !== 'string' || !name.trim()) {
            return null;
        }
        return this.#attrTextIds?.get(name.trim())?.textId ?? null;
    }

    /**
     * Retourne une copie des paramètres de traduction associés à un attribut via `setAttrTextId()`, ou `null`.
     *
     * @param {string} name - Nom de l'attribut HTML.
     * @returns {Object<string, any>|null}
     *
     * @example <caption>Exemple 1 : Lire les paramètres d'un attribut</caption>
     * console.log(input.getAttrTextParams('title')); // { max: 50 }
     *
     * @example <caption>Exemple 2 : Attribut sans paramètres</caption>
     * console.log(input.getAttrTextParams('placeholder')); // null
     */
    getAttrTextParams(name) {
        if (typeof name !== 'string' || !name.trim()) {
            return null;
        }
        const p = this.#attrTextIds?.get(name.trim())?.params;
        return p ? { ...p } : null;
    }

    /**
     * Définit l'attribut HTML `alt` de la balise (`null` ou `''` le supprime si souhaité via `setAttr`).
     *
     * @param {string|null} alt - Texte alternatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'attribut alt</caption>
     * img.setAlt('Logo NLib');
     *
     * @example <caption>Exemple 2 : Supprimer l'attribut alt</caption>
     * img.setAlt(null);
     */
    setAlt(alt) {
        return this.setAttr('alt', alt);
    }

    /**
     * Retourne la valeur de l'attribut HTML `alt`, ou `null`.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'attribut alt</caption>
     * console.log(img.getAlt());
     *
     * @example <caption>Exemple 2 : Attribut absent</caption>
     * console.log(NTag.create('img').getAlt()); // null
     */
    getAlt() {
        return this.getAttr('alt');
    }

    /**
     * Définit l'attribut HTML `title` (infobulle) de la balise.
     *
     * @param {string|null} title - Texte de l'infobulle.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une infobulle</caption>
     * btn.setTitle('Enregistrer les modifications');
     *
     * @example <caption>Exemple 2 : Supprimer l'attribut title</caption>
     * btn.setTitle(null);
     */
    setTitle(title) {
        return this.setAttr('title', title);
    }

    /**
     * Retourne la valeur de l'attribut HTML `title`, ou `null`.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'attribut title</caption>
     * console.log(btn.getTitle());
     *
     * @example <caption>Exemple 2 : Attribut absent</caption>
     * console.log(NTag.create('button').getTitle()); // null
     */
    getTitle() {
        return this.getAttr('title');
    }

    /**
     * Définit l'attribut HTML `placeholder` de la balise.
     *
     * @param {string|null} placeholder - Texte indicatif.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un placeholder</caption>
     * input.setPlaceholder('Votre e-mail');
     *
     * @example <caption>Exemple 2 : Supprimer le placeholder</caption>
     * input.setPlaceholder(null);
     */
    setPlaceholder(placeholder) {
        return this.setAttr('placeholder', placeholder);
    }

    /**
     * Retourne la valeur de l'attribut HTML `placeholder`, ou `null`.
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire le placeholder</caption>
     * console.log(input.getPlaceholder());
     *
     * @example <caption>Exemple 2 : Attribut absent</caption>
     * console.log(NTag.create('input').getPlaceholder()); // null
     */
    getPlaceholder() {
        return this.getAttr('placeholder');
    }

    /**
     * Associe une clé de traduction `NLang` à l'attribut `alt`.
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire l'attribut alt d'une image</caption>
     * img.setAltTextId('images.logo');
     *
     * @example <caption>Exemple 2 : Traduire avec paramètres</caption>
     * img.setAltTextId('images.avatar', { name: 'Madi' });
     */
    setAltTextId(textId, params = null) {
        return this.setAttrTextId('alt', textId, params);
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `alt`, ou `null`.
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction alt</caption>
     * console.log(img.getAltTextId()); // 'images.logo'
     *
     * @example <caption>Exemple 2 : Attribut alt non traduit</caption>
     * console.log(NTag.create('img').getAltTextId()); // null
     */
    getAltTextId() {
        return this.getAttrTextId('alt');
    }

    /**
     * Associe une clé de traduction `NLang` à l'attribut `title`.
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire l'infobulle title</caption>
     * btn.setTitleTextId('actions.save_hint');
     *
     * @example <caption>Exemple 2 : Traduire avec paramètres</caption>
     * btn.setTitleTextId('actions.delete_hint', { name: 'Facture' });
     */
    setTitleTextId(textId, params = null) {
        return this.setAttrTextId('title', textId, params);
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `title`, ou `null`.
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction title</caption>
     * console.log(btn.getTitleTextId()); // 'actions.save_hint'
     *
     * @example <caption>Exemple 2 : Attribut title non traduit</caption>
     * console.log(NTag.create('button').getTitleTextId()); // null
     */
    getTitleTextId() {
        return this.getAttrTextId('title');
    }

    /**
     * Associe une clé de traduction `NLang` à l'attribut `placeholder`.
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire le placeholder d'un champ</caption>
     * input.setPlaceholderTextId('form.email_placeholder');
     *
     * @example <caption>Exemple 2 : Traduire avec paramètres</caption>
     * input.setPlaceholderTextId('form.search_in', { section: 'Clients' });
     */
    setPlaceholderTextId(textId, params = null) {
        return this.setAttrTextId('placeholder', textId, params);
    }

    /**
     * Retourne la clé de traduction associée à l'attribut `placeholder`, ou `null`.
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de traduction placeholder</caption>
     * console.log(input.getPlaceholderTextId()); // 'form.email_placeholder'
     *
     * @example <caption>Exemple 2 : Attribut placeholder non traduit</caption>
     * console.log(NTag.create('input').getPlaceholderTextId()); // null
     */
    getPlaceholderTextId() {
        return this.getAttrTextId('placeholder');
    }

    /**
     * Applique la langue courante sur la balise en mettant à jour le texte (`#textId`)
     * et les attributs traduisibles (`#attrTextIds`).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mise à jour automatique via setTextId() et setAttrTextId()</caption>
     * const btn = NTag.create('button').setTextId('actions.save').setAttrTextId('title', 'actions.save_hint');
     * btn.applyLanguage();
     *
     * @example <caption>Exemple 2 : Redéfinir applyLanguage dans une sous-classe</caption>
     * class SaveButton extends NTag {
     *     applyLanguage() {
     *         return this.setText(NLang.get('actions.save'));
     *     }
     * }
     */
    applyLanguage() {
        const hasText = this.#textId !== null;
        const hasAttrs = Boolean(this.#attrTextIds && this.#attrTextIds.size > 0);
        if (!hasText && !hasAttrs) {
            return this;
        }
        this.#applyingLanguage = true;
        try {
            if (hasText) {
                this.setText(NLang.get(this.#textId, this.#textParams ?? {}));
            }
            if (hasAttrs) {
                for (const [attrName, entry] of this.#attrTextIds.entries()) {
                    this.setAttr(attrName, NLang.get(entry.textId, entry.params ?? {}));
                }
            }
        } finally {
            this.#applyingLanguage = false;
        }
        return this;
    }

    /**
     * Synchronise la classe `'n-lang'` selon la présence de `#textId` ou `#attrTextIds`.
     * @private
     *
     * @example <caption>Exemple 1 : Activer la classe lors de l'ajout d'une clé</caption>
     * this.#syncLangClass();
     *
     * @example <caption>Exemple 2 : Mettre à jour la classe après suppression des clés</caption>
     * this.#textId = null;
     * this.#syncLangClass();
     */
    #syncLangClass() {
        const hasTranslations = this.#textId !== null || Boolean(this.#attrTextIds && this.#attrTextIds.size > 0);
        if (hasTranslations) {
            this.addClass('n-lang');
        } else {
            this.removeClass('n-lang');
        }
    }

    /**
     * Supprime la clé de traduction associée à un attribut et synchronise `'n-lang'`.
     * @param {string} attrName - Nom normalisé de l'attribut.
     * @private
     *
     * @example <caption>Exemple 1 : Réinitialiser la clé de traduction d'un attribut</caption>
     * this.#clearAttrTextId('title');
     *
     * @example <caption>Exemple 2 : Réinitialiser la clé d'un attribut placeholder</caption>
     * this.#clearAttrTextId('placeholder');
     */
    #clearAttrTextId(attrName) {
        if (!this.#attrTextIds || !this.#attrTextIds.has(attrName)) {
            return;
        }
        this.#attrTextIds.delete(attrName);
        if (this.#attrTextIds.size === 0) {
            this.#attrTextIds = null;
        }
        this.#syncLangClass();
    }

    /**
     * Définit le thème visuel de la balise via l'attribut `data-n-theme` (`'light'`, `'dark'`).
     * Passer `'auto'` ou `'system'` détecte automatiquement le mode du système/navigateur (`'light'` ou `'dark'`).
     * Passer `null` ou `''` supprime l'attribut afin d'hériter du thème parent ou global.
     *
     * @param {'light'|'dark'|'auto'|'system'|null} theme - Thème à appliquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le thème sombre ou automatique sur un composant</caption>
     * card.setTheme('dark');
     * console.log(card.getTheme()); // 'dark'
     * card.setTheme('system');
     *
     * @example <caption>Exemple 2 : Supprimer l'attribut pour hériter du thème global</caption>
     * card.setTheme(null);
     * console.log(card.getTheme()); // null
     */
    setTheme(theme) {
        if (!this.#element) {
            return this;
        }
        if (theme === null || theme === undefined || theme === '') {
            this.#stopSystemThemeListener();
            this.removeAttr('data-n-theme');
            return this;
        }
        if (typeof theme !== 'string') {
            return this;
        }
        const normalized = theme.trim().toLowerCase();
        if (!normalized) {
            this.#stopSystemThemeListener();
            this.removeAttr('data-n-theme');
            return this;
        }
        if (normalized === 'auto' || normalized === 'system') {
            this.#stopSystemThemeListener();
            this.setAttr('data-n-theme', NTag.#resolveSystemTheme());
            const sub = NTag.#attachMediaThemeListener((mode) => {
                if (this.#element) {
                    this.setAttr('data-n-theme', mode);
                }
            });
            if (sub) {
                this.#systemThemeMql = sub.mql;
                this.#systemThemeHandler = sub.handler;
            }
            return this;
        }
        if (normalized === 'light' || normalized === 'dark') {
            this.#stopSystemThemeListener();
            this.setAttr('data-n-theme', normalized);
        }
        return this;
    }

    /**
     * Retourne le thème défini explicitement sur cette balise (`'light'`, `'dark'` ou `null`).
     *
     * @returns {'light'|'dark'|null} Thème actif sur l'élément ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le thème appliqué</caption>
     * const card = NTag.create({ theme: 'dark' });
     * console.log(card.getTheme()); // 'dark'
     *
     * @example <caption>Exemple 2 : Élément sans thème explicite</caption>
     * console.log(NTag.create().getTheme()); // null
     */
    getTheme() {
        return this.getAttr('data-n-theme');
    }

    /**
     * Définit le style visuel de la balise via l'attribut `data-n-style`
     * (`'default'`, `'solid'`, `'outline'`, `'flat'`, `'fluent'`, `'glass'`, `'material'`, `'minimal'`, `'neumorphism'`).
     * Passer `null` ou `''` supprime l'attribut afin d'hériter du style parent ou global.
     *
     * @param {string|null} styleName - Nom du style visuel à appliquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer le style glass sur un élément</caption>
     * panel.setStyleName('glass');
     * console.log(panel.getStyleName()); // 'glass'
     *
     * @example <caption>Exemple 2 : Supprimer la surcharge locale de style</caption>
     * panel.setStyleName(null);
     * console.log(panel.getStyleName()); // null
     */
    setStyleName(styleName) {
        if (!this.#element) {
            return this;
        }
        if (styleName === null || styleName === undefined || styleName === '') {
            this.removeAttr('data-n-style');
            return this;
        }
        if (typeof styleName !== 'string') {
            return this;
        }
        const normalized = styleName.trim().toLowerCase();
        if (!normalized) {
            this.removeAttr('data-n-style');
            return this;
        }
        this.setAttr('data-n-style', normalized);
        return this;
    }

    /**
     * Retourne le nom du style visuel défini explicitement sur cette balise (`null` si aucun).
     *
     * @returns {string|null} Nom du style actif sur l'élément ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le style appliqué</caption>
     * const box = NTag.create({ styleName: 'solid' });
     * console.log(box.getStyleName()); // 'solid'
     *
     * @example <caption>Exemple 2 : Élément sans style explicite</caption>
     * console.log(NTag.create().getStyleName()); // null
     */
    getStyleName() {
        return this.getAttr('data-n-style');
    }

    /**
     * Affiche la balise en restaurant sa propriété `display` précédente ou en appliquant la valeur fournie.
     *
     * @param {string} [display] - Valeur CSS `display` optionnelle (`'block'`, `'flex'`, etc.).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réafficher une balise masquée</caption>
     * panel.show();
     *
     * @example <caption>Exemple 2 : Afficher en mode flex</caption>
     * panel.show('flex');
     */
    show(display) {
        if (!this.#element) {
            return this;
        }
        if (typeof display === 'string') {
            this.#previousDisplay = '';
            return this.setStyle('display', display);
        }
        const restored = this.#previousDisplay;
        this.#previousDisplay = '';
        this.setStyle('display', restored || '');
        if (
            this.#element.isConnected &&
            typeof globalThis !== 'undefined' &&
            typeof globalThis.getComputedStyle === 'function' &&
            globalThis.getComputedStyle(this.#element).display === 'none'
        ) {
            this.setStyle('display', 'block');
        }
        return this;
    }

    /**
     * Masque la balise via `display: none` en mémorisant un éventuel `display` inline préalable.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Masquer un panneau</caption>
     * panel.hide();
     *
     * @example <caption>Exemple 2 : Masquage conditionnel</caption>
     * if (!visible) panel.hide();
     */
    hide() {
        if (!this.#element) {
            return this;
        }
        const currentInline = this.#element.style?.display || '';
        if (currentInline && currentInline !== 'none') {
            this.#previousDisplay = currentInline;
        }
        return this.setStyle('display', 'none');
    }

    /**
     * Indique si la balise est affichée (attribut `hidden` absent et propriété CSS `display` différente de `'none'`).
     *
     * @returns {boolean} `true` si affichée, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier après hide() et show()</caption>
     * panel.hide();
     * console.log(panel.isShow()); // false
     * panel.show();
     * console.log(panel.isShow()); // true
     *
     * @example <caption>Exemple 2 : Basculer l'affichage</caption>
     * if (panel.isShow()) panel.hide(); else panel.show();
     */
    isShow() {
        if (!this.#element) {
            return false;
        }
        if (this.#element.hasAttribute?.('hidden')) {
            return false;
        }
        if (this.#element.style?.display === 'none') {
            return false;
        }
        if (
            this.#element.isConnected &&
            typeof globalThis !== 'undefined' &&
            typeof globalThis.getComputedStyle === 'function'
        ) {
            return globalThis.getComputedStyle(this.#element).display !== 'none';
        }
        return true;
    }

    /**
     * Indique si la balise est visible (`display` différent de `'none'`, `visibility` différent de `'hidden'` / `'collapse'`
     * et attribut `hidden` absent).
     *
     * @returns {boolean} `true` si visible, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier après hide() et show()</caption>
     * const tag = NTag.create('div');
     * tag.hide();
     * console.log(tag.isVisible()); // false
     * tag.show();
     * console.log(tag.isVisible()); // true
     *
     * @example <caption>Exemple 2 : Vérifier avec visibility: hidden</caption>
     * tag.setStyle('visibility', 'hidden');
     * console.log(tag.isVisible()); // false
     */
    isVisible() {
        if (!this.isShow()) {
            return false;
        }
        if (
            this.#element.style?.visibility === 'hidden' ||
            this.#element.style?.visibility === 'collapse'
        ) {
            return false;
        }
        if (
            this.#element.isConnected &&
            typeof globalThis !== 'undefined' &&
            typeof globalThis.getComputedStyle === 'function'
        ) {
            const visibility = globalThis.getComputedStyle(this.#element).visibility;
            return visibility !== 'hidden' && visibility !== 'collapse';
        }
        return true;
    }

    /**
     * Indique si la balise est visible et présente dans la zone visible du viewport.
     *
     * @returns {boolean} `true` si l'élément est visible et intersecte le viewport, sinon `false`.
     *
     * @example <caption>Exemple 1 : Élément monté dans le viewport</caption>
     * const box = NTag.create({ style: { width: '100px', height: '40px' } }).mount(document.body);
     * console.log(box.isVisibleInScreen()); // true
     *
     * @example <caption>Exemple 2 : Élément masqué ou hors écran</caption>
     * box.hide();
     * console.log(box.isVisibleInScreen()); // false
     */
    isVisibleInScreen() {
        if (!this.#element || !this.#element.isConnected || !this.isVisible()) {
            return false;
        }
        const rect = this.getRect();
        const winHeight = (typeof window !== 'undefined' && window.innerHeight)
            || (typeof document !== 'undefined' && document.documentElement?.clientHeight)
            || 0;
        const winWidth = (typeof window !== 'undefined' && window.innerWidth)
            || (typeof document !== 'undefined' && document.documentElement?.clientWidth)
            || 0;
        if (rect.bottom < 0 || rect.top > winHeight || rect.right < 0 || rect.left > winWidth) {
            return false;
        }
        return true;
    }

    /**
     * Indique si l'élément DOM de la balise est actuellement rattaché au document (`element.isConnected`).
     *
     * @returns {boolean} `true` si rattaché au DOM, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier avant et après mount()</caption>
     * const box = NTag.create('div');
     * console.log(box.isConnected()); // false
     * box.mount(document.body);
     * console.log(box.isConnected()); // true
     *
     * @example <caption>Exemple 2 : Vérifier après unmount()</caption>
     * box.unmount();
     * console.log(box.isConnected()); // false
     */
    isConnected() {
        return Boolean(this.#element?.isConnected);
    }

    /**
     * Donne le focus clavier à l'élément DOM si supporté.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Donner le focus à un champ</caption>
     * input.focus();
     *
     * @example <caption>Exemple 2 : Chaînage après montage</caption>
     * input.mount(form).focus();
     */
    focus() {
        if (this.#element && typeof this.#element.focus === 'function') {
            this.#element.focus();
        }
        return this;
    }

    /**
     * Retire le focus clavier de l'élément DOM si supporté.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer le focus</caption>
     * input.blur();
     *
     * @example <caption>Exemple 2 : Chaînage</caption>
     * input.blur().removeClass('focused');
     */
    blur() {
        if (this.#element && typeof this.#element.blur === 'function') {
            this.#element.blur();
        }
        return this;
    }

    /**
     * Fait défiler la zone visible jusqu'à l'élément DOM avec les options fournies.
     *
     * @param {boolean|ScrollIntoViewOptions} [options={ behavior: 'smooth', block: 'nearest', inline: 'nearest' }] - Options de défilement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Défilement fluide par défaut</caption>
     * section.scrollIntoView();
     *
     * @example <caption>Exemple 2 : Défilement centré instantané</caption>
     * section.scrollIntoView({ behavior: 'auto', block: 'center' });
     */
    scrollIntoView(options = { behavior: 'smooth', block: 'nearest', inline: 'nearest' }) {
        if (this.#element && typeof this.#element.scrollIntoView === 'function') {
            this.#element.scrollIntoView(options);
        }
        return this;
    }

    /**
     * Planifie l'exécution d'un rappel à la prochaine image d'animation via `requestAnimationFrame`
     * si disponible, ou via `setTimeout(..., 16)` en repli.
     *
     * @param {Function} callback - Fonction appelée avec `(timestamp, tag)`.
     * @returns {number|any|null} Identifiant du frame/timer, ou `null` si invalide/détruit.
     *
     * @example <caption>Exemple 1 : Mettre à jour un style au prochain rafraîchissement</caption>
     * box.requestAnimationFrame((ts, tag) => {
     *     tag.addClass('visible');
     * });
     *
     * @example <caption>Exemple 2 : Mesurer les dimensions après rendu</caption>
     * box.requestAnimationFrame(() => console.log(box.getBounds()));
     */
    requestAnimationFrame(callback) {
        if (typeof callback !== 'function') {
            return null;
        }
        const run = (ts) => {
            callback.call(this, ts, this);
        };
        if (typeof globalThis !== 'undefined' && typeof globalThis.requestAnimationFrame === 'function') {
            return globalThis.requestAnimationFrame(run);
        }
        return setTimeout(() => run(Date.now()), 16);
    }

    // =========================================================================
    // Arborescence DOM & Montage
    // =========================================================================

    /**
     * Retourne l'index de cette balise parmi les éléments enfants de son parent DOM, ou `-1` si sans parent.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la position d'un enfant dans une liste</caption>
     * const ul = NTag.create('ul').append(NTag.create('li'), NTag.create('li'));
     * console.log(ul.children[1].getIndex()); // 1
     *
     * @example <caption>Exemple 2 : Balise sans parent</caption>
     * console.log(NTag.create('div').getIndex()); // -1
     */
    getIndex() {
        const parentEl = this.#element?.parentElement;
        if (!parentEl || !parentEl.children) {
            return -1;
        }
        return Array.prototype.indexOf.call(parentEl.children, this.#element);
    }

    /**
     * Déplace cette balise à un nouvel index parmi les enfants de son parent DOM.
     *
     * @param {number} index - Nouvel index cible (`0`, `1`, ...).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déplacer un élément en première position</caption>
     * item3.setIndex(0);
     *
     * @example <caption>Exemple 2 : Déplacer vers la fin</caption>
     * item1.setIndex(2);
     */
    setIndex(index) {
        const parentEl = this.#element?.parentElement;
        if (!parentEl || !parentEl.children || typeof index !== 'number' || !Number.isFinite(index)) {
            return this;
        }
        const siblings = Array.from(parentEl.children).filter((el) => el !== this.#element);
        const clamped = Math.max(0, Math.min(Math.trunc(index), siblings.length));
        const refNode = siblings[clamped] || null;
        parentEl.insertBefore(this.#element, refNode);
        return this;
    }

    /**
     * Retourne le nombre d'éléments enfants directs de cette balise.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Compter les enfants d'une liste</caption>
     * console.log(ul.getChildCount()); // 3
     *
     * @example <caption>Exemple 2 : Balise vide</caption>
     * console.log(NTag.create('div').getChildCount()); // 0
     */
    getChildCount() {
        return this.#element?.children?.length ?? 0;
    }

    /**
     * Retourne l'enfant `NTag` situé à l'index donné, ou `null` s'il n'existe pas.
     *
     * @param {number} index - Index de l'enfant recherché.
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au premier enfant</caption>
     * const first = ul.getChildAt(0);
     *
     * @example <caption>Exemple 2 : Index hors bornes</caption>
     * console.log(ul.getChildAt(99)); // null
     */
    getChildAt(index) {
        if (!this.#element || !this.#element.children || typeof index !== 'number' || !Number.isFinite(index)) {
            return null;
        }
        const idx = Math.trunc(index);
        if (idx < 0 || idx >= this.#element.children.length) {
            return null;
        }
        return this.#element.children[idx]?._ntag ?? null;
    }

    /**
     * Recherche le premier descendant `NTag` correspondant à un sélecteur CSS (`#id`, `.classe`, etc.).
     *
     * @param {string} selector - Sélecteur CSS (`'#btn-save'`, `'.card'`, `'[data-role="item"]'`).
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Trouver un enfant par son id</caption>
     * const saveBtn = form.find('#btn-save');
     *
     * @example <caption>Exemple 2 : Trouver un enfant par classe CSS</caption>
     * const activeItem = list.find('.is-active');
     */
    find(selector) {
        if (!this.#element || typeof selector !== 'string' || !selector.trim()) {
            return null;
        }
        return this.#element.querySelector(selector.trim())?._ntag ?? null;
    }

    /**
     * Recherche tous les descendants `NTag` correspondant à un sélecteur CSS (`#id`, `.classe`, etc.).
     *
     * @param {string} selector - Sélecteur CSS.
     * @returns {NTag[]}
     *
     * @example <caption>Exemple 1 : Trouver tous les éléments d'une classe</caption>
     * const cards = container.findAll('.card');
     *
     * @example <caption>Exemple 2 : Trouver toutes les lignes cochées</caption>
     * const items = table.findAll('tr.selected');
     */
    findAll(selector) {
        if (!this.#element || typeof selector !== 'string' || !selector.trim()) {
            return [];
        }
        const list = [];
        for (const el of this.#element.querySelectorAll(selector.trim())) {
            if (el && el._ntag) {
                list.push(el._ntag);
            }
        }
        return list;
    }

    /**
     * Parcourt les enfants directs de la balise avec une fonction de rappel.
     *
     * @param {(child: NTag, index: number, children: NTag[]) => (boolean|void)} callback - Fonction exécutée pour chaque enfant.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir tous les enfants</caption>
     * list.forEach((child, index) => console.log(index, child.tagName));
     *
     * @example <caption>Exemple 2 : Interrompre le parcours</caption>
     * list.forEach((child) => (child.id === 'stop' ? false : undefined));
     */
    forEach(callback) {
        NArray.forEach(this.children, callback);
        return this;
    }

    /**
     * Parcourt les enfants directs de la balise avec une fonction de rappel asynchrone.
     *
     * @param {(child: NTag, index: number, children: NTag[]) => Promise<boolean|void>|boolean|void} callback - Fonction asynchrone exécutée pour chaque enfant.
     * @returns {Promise<this>} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir les enfants de façon asynchrone</caption>
     * await list.forEachAsync(async (child) => {
     *     await child.show();
     * });
     *
     * @example <caption>Exemple 2 : Interrompre le parcours asynchrone</caption>
     * await list.forEachAsync(async (child) => (child.id === 'stop' ? false : undefined));
     */
    async forEachAsync(callback) {
        await NArray.forEachAsync(this.children, callback);
        return this;
    }

    /**
     * Ajoute un ou plusieurs enfants (`NTag`, `Node` DOM ou texte) à une position donnée
     * (index numérique ou balise `NTag` / `Node` de référence avant laquelle insérer).
     *
     * @param {NTag|Node|string|Array<NTag|Node|string>} tags - Enfant ou tableau d'enfants à insérer.
     * @param {number|NTag|Node|null} [position=null] - Index cible (`0`, `1`, ...) ou nœud de référence (`NTag` / `Node`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Insérer un ou plusieurs enfants à un index précis</caption>
     * const ul = NTag.create('ul').append(NTag.create('li').setText('A'), NTag.create('li').setText('D'));
     * ul.addTag([NTag.create('li').setText('B'), NTag.create('li').setText('C')], 1);
     *
     * @example <caption>Exemple 2 : Insérer avant une balise NTag existante</caption>
     * const target = ul.children[1];
     * ul.addTag(NTag.create('li').setText('Avant B'), target);
     */
    addTag(tags, position = null) {
        if (!this.#element || tags === null || tags === undefined) {
            return this;
        }

        const list = Array.isArray(tags) ? tags : [tags];
        let refNode = null;

        if (typeof position === 'number' && Number.isFinite(position)) {
            const idx = Math.max(0, Math.trunc(position));
            refNode = this.#element.children[idx] || null;
        } else if (position instanceof NTag) {
            if (position.#element && position.#element.parentNode === this.#element) {
                refNode = position.#element;
            }
        } else if (typeof Node !== 'undefined' && position instanceof Node) {
            if (position.parentNode === this.#element) {
                refNode = position;
            }
        }

        for (const item of list) {
            if (item === null || item === undefined || item === this) continue;
            let domNode = null;
            let itemTag = null;
            if (item instanceof NTag) {
                if (!item.#element) continue;
                domNode = item.#element;
                itemTag = item;
            } else if (typeof Node !== 'undefined' && item instanceof Node) {
                domNode = item;
                if (item._ntag instanceof NTag) {
                    itemTag = item._ntag;
                }
            } else if (typeof document !== 'undefined' && typeof document.createTextNode === 'function') {
                domNode = document.createTextNode(String(item));
            }
            if (!domNode || domNode === this.#element) continue;

            if (refNode) {
                this.#element.insertBefore(domNode, refNode);
            } else {
                this.#element.appendChild(domNode);
            }
            if (itemTag) {
                itemTag.#syncSubtreeMountState();
            }
        }
        return this;
    }

    /**
     * Ajoute un ou plusieurs enfants (`NTag`, `Node` DOM ou texte) à la fin de la balise.
     *
     * @param {...(NTag|Node|string)} nodes - Enfants à insérer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter des balises enfants NTag</caption>
     * const ul = NTag.create('ul').append(NTag.create({ tagName: 'li', text: 'Item 1' }));
     *
     * @example <caption>Exemple 2 : Mélanger NTag et texte</caption>
     * const p = NTag.create('p').append('Total : ', NTag.create({ tagName: 'strong', text: '100' }));
     */
    append(...nodes) {
        if (!this.#element) return this;
        for (const node of nodes) {
            if (node === null || node === undefined || node === this) continue;
            if (node instanceof NTag) {
                if (node.#element) {
                    this.#element.appendChild(node.#element);
                    node.#syncSubtreeMountState();
                }
            } else if (typeof Node !== 'undefined' && node instanceof Node) {
                if (node === this.#element) continue;
                this.#element.appendChild(node);
                if (node._ntag instanceof NTag) {
                    node._ntag.#syncSubtreeMountState();
                }
            } else {
                this.#element.append(String(node));
            }
        }
        return this;
    }

    /**
     * Insère un ou plusieurs enfants (`NTag`, `Node` DOM ou texte) au début de la balise.
     *
     * @param {...(NTag|Node|string)} nodes - Enfants à insérer en tête.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ajouter un élément en tête de liste</caption>
     * list.prepend(NTag.create({ tagName: 'li', text: 'Premier' }));
     *
     * @example <caption>Exemple 2 : Insérer du texte en début de paragraphe</caption>
     * p.prepend('Note : ');
     */
    prepend(...nodes) {
        if (!this.#element) return this;
        for (let i = nodes.length - 1; i >= 0; i--) {
            const node = nodes[i];
            if (node === null || node === undefined || node === this) continue;
            if (node instanceof NTag) {
                if (node.#element) {
                    this.#element.prepend(node.#element);
                    node.#syncSubtreeMountState();
                }
            } else if (typeof Node !== 'undefined' && node instanceof Node) {
                if (node === this.#element) continue;
                this.#element.prepend(node);
                if (node._ntag instanceof NTag) {
                    node._ntag.#syncSubtreeMountState();
                }
            } else {
                this.#element.prepend(String(node));
            }
        }
        return this;
    }

    /**
     * Retire un enfant (`NTag` ou `Node` DOM) de cette balise sans le détruire.
     *
     * @param {NTag|Node} child - Enfant à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer une balise enfant</caption>
     * ul.removeChild(li);
     *
     * @example <caption>Exemple 2 : Retirer puis vérifier la liste des enfants</caption>
     * ul.removeChild(li);
     * console.log(ul.children.length);
     */
    removeChild(child) {
        if (!child || !this.#element) return this;
        const targetNode = child instanceof NTag ? child.#element : child;
        if (targetNode && targetNode.parentNode === this.#element) {
            this.#element.removeChild(targetNode);
            const childTag = child instanceof NTag ? child : targetNode._ntag;
            if (childTag instanceof NTag) {
                childTag.#syncSubtreeMountState();
            }
        }
        return this;
    }

    /**
     * Vide tous les enfants et le contenu de la balise.
     *
     * @param {boolean|{ destroy?: boolean }} [destroyChildren=true] - Détruit les enfants `NTag` retirés (`true` par défaut) ou les conserve (`false` / `{ destroy: false }`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Vider une liste et détruire ses éléments</caption>
     * list.empty();
     *
     * @example <caption>Exemple 2 : Vider sans détruire les instances enfants</caption>
     * list.empty(false);
     */
    empty(destroyChildren = true) {
        const shouldDestroy = typeof destroyChildren === 'boolean' ? destroyChildren : (destroyChildren?.destroy !== false);
        const prevChildren = this.children;
        if (this.#element) {
            this.#element.textContent = '';
        }
        for (const child of prevChildren) {
            child.#syncSubtreeMountState();
            if (shouldDestroy) {
                child.destroy();
            }
        }
        return this;
    }

    /**
     * Monte cette balise dans un conteneur cible (`NTag`, `Element` ou sélecteur CSS).
     *
     * @param {NTag|Element|string} target - Conteneur cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Monter dans un sélecteur CSS</caption>
     * app.mount('#app');
     *
     * @example <caption>Exemple 2 : Monter dans un autre NTag</caption>
     * child.mount(containerTag);
     */
    mount(target) {
        if (target instanceof NTag) {
            target.append(this);
            return this;
        }
        if (!this.#element) return this;
        let container = null;
        if (typeof target === 'string' && typeof document !== 'undefined') {
            container = document.querySelector(target);
        } else if (target && typeof target.appendChild === 'function') {
            container = target;
        }
        if (container) {
            container.appendChild(this.#element);
            this.#syncSubtreeMountState();
        }
        return this;
    }

    /**
     * Détache cette balise de son parent DOM.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Détacher du DOM</caption>
     * modal.unmount();
     *
     * @example <caption>Exemple 2 : Détacher puis remonter ailleurs</caption>
     * card.unmount().mount('#other-col');
     */
    unmount() {
        if (this.#element && this.#element.parentNode) {
            this.#element.parentNode.removeChild(this.#element);
            this.#syncSubtreeMountState();
        }
        return this;
    }

    /**
     * Retourne le `DOMRect` complet (`getBoundingClientRect()`) de l'élément.
     *
     * @returns {{ x: number, y: number, width: number, height: number, top: number, right: number, bottom: number, left: number }}
     *
     * @example <caption>Exemple 1 : Lire le rectangle englobant complet</caption>
     * const rect = box.getRect();
     * console.log(rect.top, rect.left, rect.width, rect.height);
     *
     * @example <caption>Exemple 2 : Vérifier la largeur depuis le DOMRect</caption>
     * if (box.getRect().width > 300) { console.log('Large'); }
     */
    getRect() {
        if (this.#element && typeof this.#element.getBoundingClientRect === 'function') {
            return this.#element.getBoundingClientRect();
        }
        return { x: 0, y: 0, width: 0, height: 0, top: 0, right: 0, bottom: 0, left: 0 };
    }

    /**
     * Retourne en une seule fois les dimensions et coordonnées `{ x, y, width, height }` de la balise.
     *
     * @returns {{ x: number, y: number, width: number, height: number }}
     *
     * @example <caption>Exemple 1 : Déstructurer position et dimensions</caption>
     * const { x, y, width, height } = box.getBounds();
     *
     * @example <caption>Exemple 2 : Positionner un menu contextuel</caption>
     * const b = trigger.getBounds();
     * menu.setStyle({ left: `${b.x}px`, top: `${b.y + b.height}px` });
     */
    getBounds() {
        const r = this.getRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
    }

    /**
     * Retourne la coordonnée horizontale `x` de la balise.
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire x</caption>
     * console.log(box.getX());
     *
     * @example <caption>Exemple 2 : Comparer la position de deux balises</caption>
     * console.log(b.getX() - a.getX());
     */
    getX() {
        return this.getRect().x;
    }

    /**
     * Retourne la coordonnée verticale `y` de la balise.
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire y</caption>
     * console.log(box.getY());
     *
     * @example <caption>Exemple 2 : Calculer un décalage vertical</caption>
     * const offsetY = box.getY() + 10;
     */
    getY() {
        return this.getRect().y;
    }

    /**
     * Retourne la largeur mesurée (`width`) de la balise.
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la largeur</caption>
     * console.log(box.getWidth());
     *
     * @example <caption>Exemple 2 : Adapter un enfant</caption>
     * child.setStyle('width', `${box.getWidth()}px`);
     */
    getWidth() {
        return this.getRect().width;
    }

    /**
     * Retourne la hauteur mesurée (`height`) de la balise.
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire la hauteur</caption>
     * console.log(box.getHeight());
     *
     * @example 2 : Aligner deux éléments</caption>
     * target.setStyle('minHeight', `${box.getHeight()}px`);
     */
    getHeight() {
        return this.getRect().height;
    }

    // =========================================================================
    // Événements unifiés (NObject/NEvent + DOM natif)
    // =========================================================================

    /**
     * Enregistre un écouteur sur l'événement donné et attache un pont DOM sur `#element`.
     *
     * @param {string} event - Nom de l'événement (`'click'`, `'input'`, `'mount'`, etc.).
     * @param {Function} callback - Fonction appelée lors du déclenchement.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter un clic DOM directement avec on()</caption>
     * btn.on('click', (ev) => console.log('Clic sur', ev.target));
     *
     * @example <caption>Exemple 2 : Écouter un événement personnalisé</caption>
     * btn.on('validated', (data) => console.log(data));
     */
    on(event, callback) {
        if (typeof callback !== 'function') {
            return this;
        }
        super.on(event, callback);
        this.#attachDomBridge(event);
        return this;
    }

    /**
     * Supprime un ou plusieurs écouteurs et détache le pont DOM lorsque plus aucun écouteur n'est actif.
     *
     * @param {string} [event] - Nom de l'événement (tous si omis).
     * @param {Function} [callback] - Fonction spécifique à retirer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur de clic</caption>
     * btn.off('click', onClick);
     *
     * @example <caption>Exemple 2 : Retirer tous les écouteurs d'un événement</caption>
     * btn.off('click');
     */
    off(event, callback) {
        super.off(event, callback);
        if (!event) {
            this.#detachAllDomBridges();
        } else if (this.listenerCount(event) === 0) {
            this.#detachDomBridge(event);
        }
        return this;
    }

    /**
     * Supprime tous les écouteurs d'événements et détache tous les ponts DOM de `#element`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Nettoyer tous les écouteurs</caption>
     * btn.clearEvents();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis réabonner</caption>
     * btn.clearEvents().on('click', handler);
     */
    clearEvents() {
        super.clearEvents();
        this.#detachAllDomBridges();
        return this;
    }

    // =========================================================================
    // Cycle de vie
    // =========================================================================

    /**
     * Détruit la balise, émet `'beforeDestroy'` via `NObject.destroy()`, détache tous les écouteurs DOM,
     * détruit les enfants `NTag`, retire l'élément du DOM et libère les références.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire une balise et ses enfants</caption>
     * container.destroy();
     *
     * @example <caption>Exemple 2 : Nettoyer avant fermeture</caption>
     * modal.destroy();
     */
    destroy() {
        if (this.#destroying) {
            return;
        }
        this.#destroying = true;
        try {
            const children = this.children;
            super.destroy();
            this.#detachAllDomBridges();
            this.#stopSystemThemeListener();

            for (const child of children) {
                child.destroy();
            }

            if (this.#element) {
                if (this.#element.parentNode) {
                    this.#element.parentNode.removeChild(this.#element);
                }
                if ('_ntag' in this.#element) {
                    delete this.#element._ntag;
                }
                this.#element = null;
            }
            this.#lastConnected = false;
            this.#previousDisplay = '';
            this.#textId = null;
            this.#textParams = null;
            this.#attrTextIds?.clear();
            this.#attrTextIds = null;
            this.#applyingLanguage = false;
        } finally {
            this.#destroying = false;
        }
    }

    // =========================================================================
    // Helpers privés
    // =========================================================================

    /**
     * Attache un écouteur DOM unique sur `#element` (ou `ResizeObserver` / geste `longclick`)
     * qui relaie l'événement vers `this.emit()`.
     * @private
     *
     * @example <caption>Exemple 1 : Relais interne d'un clic DOM</caption>
     * this.#attachDomBridge('click');
     *
     * @example <caption>Exemple 2 : Relais interne d'un observateur de taille</caption>
     * this.#attachDomBridge('resize');
     */
    #attachDomBridge(eventName) {
        if (!this.#element || typeof eventName !== 'string') return;
        const name = eventName.trim();
        if (!name || name === 'beforeDestroy' || name === 'destroy' || name === 'mount' || name === 'unmount') return;

        if (name === 'resize') {
            if (!this.#resizeObserved && this.#element) {
                const observer = NTag.#ensureResizeObserver();
                if (observer) {
                    observer.observe(this.#element);
                    NTag.#resizeTargets.add(this.#element);
                    this.#resizeObserved = true;
                }
            }
            return;
        }

        if (name === 'visibility') {
            if (!this.#visibilityObserved && this.#element) {
                const observer = NTag.#ensureVisibilityObserver();
                if (observer) {
                    this.#lastVisibleInScreen = this.isVisibleInScreen();
                    observer.observe(this.#element);
                    NTag.#visibilityTargets.add(this.#element);
                    this.#visibilityObserved = true;
                }
            }
            return;
        }

        if (name === 'longclick') {
            if (!this.#longClickState) {
                const usePointer = typeof PointerEvent === 'function';
                const getCoords = (ev) => {
                    const src = ev.touches?.[0] || ev.changedTouches?.[0] || ev;
                    return {
                        x: typeof src.clientX === 'number' ? src.clientX : 0,
                        y: typeof src.clientY === 'number' ? src.clientY : 0
                    };
                };
                const state = {
                    timer: null,
                    startX: 0,
                    startY: 0,
                    fired: false,
                    usePointer,
                    onDown: (ev) => {
                        if (typeof ev.button === 'number' && ev.button !== 0 && (!ev.pointerType || ev.pointerType === 'mouse')) {
                            return;
                        }
                        if (state.timer) clearTimeout(state.timer);
                        state.fired = false;
                        const coords = getCoords(ev);
                        state.startX = coords.x;
                        state.startY = coords.y;
                        state.timer = setTimeout(() => {
                            state.timer = null;
                            if (state.fired) return;
                            state.fired = true;
                            this.emit('longclick', {
                                originalEvent: ev,
                                target: this
                            });
                        }, this.#longClickDelay);
                    },
                    onMove: (ev) => {
                        if (!state.timer) return;
                        const coords = getCoords(ev);
                        if (Math.hypot(coords.x - state.startX, coords.y - state.startY) > 10) {
                            clearTimeout(state.timer);
                            state.timer = null;
                        }
                    },
                    onCancel: () => {
                        if (state.timer) {
                            clearTimeout(state.timer);
                            state.timer = null;
                        }
                    },
                    onClickCapture: (ev) => {
                        if (state.fired) {
                            state.fired = false;
                            ev.preventDefault();
                            ev.stopPropagation();
                        }
                    },
                    onPreventDefault: (ev) => {
                        if (state.timer || state.fired) {
                            ev.preventDefault();
                        }
                    }
                };
                this.#longClickState = state;
                if (usePointer) {
                    this.#element.addEventListener('pointerdown', state.onDown);
                    this.#element.addEventListener('pointermove', state.onMove);
                    this.#element.addEventListener('pointerup', state.onCancel);
                    this.#element.addEventListener('pointerleave', state.onCancel);
                    this.#element.addEventListener('pointercancel', state.onCancel);
                } else {
                    this.#element.addEventListener('mousedown', state.onDown);
                    this.#element.addEventListener('mousemove', state.onMove);
                    this.#element.addEventListener('mouseup', state.onCancel);
                    this.#element.addEventListener('mouseleave', state.onCancel);
                    this.#element.addEventListener('touchstart', state.onDown, { passive: true });
                    this.#element.addEventListener('touchmove', state.onMove, { passive: true });
                    this.#element.addEventListener('touchend', state.onCancel);
                    this.#element.addEventListener('touchcancel', state.onCancel);
                }
                this.#element.addEventListener('click', state.onClickCapture, true);
                this.#element.addEventListener('selectstart', state.onPreventDefault);
                this.#element.addEventListener('contextmenu', state.onPreventDefault);
            }
            return;
        }

        if (!this.#domBridge) {
            this.#domBridge = new Map();
        }
        if (this.#domBridge.has(name)) return;

        const bridge = (domEvent) => {
            this.emit(name, domEvent);
        };
        this.#domBridge.set(name, bridge);
        this.#element.addEventListener(name, bridge);
    }

    /**
     * Détache le pont DOM (ou `ResizeObserver` / `longclick`) associé à un nom d'événement.
     * @private
     *
     * @example <caption>Exemple 1 : Détacher le pont DOM d'un événement</caption>
     * this.#detachDomBridge('click');
     *
     * @example <caption>Exemple 2 : Détacher l'observateur de visibilité</caption>
     * this.#detachDomBridge('visibility');
     */
    #detachDomBridge(eventName) {
        if (typeof eventName !== 'string') return;
        const name = eventName.trim();

        if (name === 'mount' || name === 'unmount') {
            return;
        }

        if (name === 'resize') {
            if (this.#resizeObserved) {
                if (NTag.#resizeObserver && this.#element) {
                    NTag.#resizeObserver.unobserve(this.#element);
                }
                if (this.#element) {
                    NTag.#resizeTargets.delete(this.#element);
                }
                this.#resizeObserved = false;
                if (NTag.#resizeTargets.size === 0 && NTag.#resizeObserver) {
                    NTag.#resizeObserver.disconnect();
                    NTag.#resizeObserver = null;
                }
            }
            return;
        }

        if (name === 'visibility') {
            if (this.#visibilityObserved) {
                if (NTag.#visibilityObserver && this.#element) {
                    NTag.#visibilityObserver.unobserve(this.#element);
                }
                if (this.#element) {
                    NTag.#visibilityTargets.delete(this.#element);
                }
                this.#visibilityObserved = false;
                if (NTag.#visibilityTargets.size === 0 && NTag.#visibilityObserver) {
                    NTag.#visibilityObserver.disconnect();
                    NTag.#visibilityObserver = null;
                }
            }
            return;
        }

        if (name === 'longclick') {
            if (this.#longClickState) {
                const state = this.#longClickState;
                if (state.timer) {
                    clearTimeout(state.timer);
                }
                if (this.#element) {
                    if (state.usePointer) {
                        this.#element.removeEventListener('pointerdown', state.onDown);
                        this.#element.removeEventListener('pointermove', state.onMove);
                        this.#element.removeEventListener('pointerup', state.onCancel);
                        this.#element.removeEventListener('pointerleave', state.onCancel);
                        this.#element.removeEventListener('pointercancel', state.onCancel);
                    } else {
                        this.#element.removeEventListener('mousedown', state.onDown);
                        this.#element.removeEventListener('mousemove', state.onMove);
                        this.#element.removeEventListener('mouseup', state.onCancel);
                        this.#element.removeEventListener('mouseleave', state.onCancel);
                        this.#element.removeEventListener('touchstart', state.onDown);
                        this.#element.removeEventListener('touchmove', state.onMove);
                        this.#element.removeEventListener('touchend', state.onCancel);
                        this.#element.removeEventListener('touchcancel', state.onCancel);
                    }
                    this.#element.removeEventListener('click', state.onClickCapture, true);
                    this.#element.removeEventListener('selectstart', state.onPreventDefault);
                    this.#element.removeEventListener('contextmenu', state.onPreventDefault);
                }
                this.#longClickState = null;
            }
            return;
        }

        if (!this.#domBridge) return;
        const bridge = this.#domBridge.get(name);
        if (bridge && this.#element) {
            this.#element.removeEventListener(name, bridge);
        }
        this.#domBridge.delete(name);
        if (this.#domBridge.size === 0) {
            this.#domBridge = null;
        }
    }

    /**
     * Détache tous les ponts DOM, `ResizeObserver` et `longclick` actifs sur `#element`.
     * @private
     *
     * @example <caption>Exemple 1 : Nettoyer tous les ponts dans clearEvents()</caption>
     * this.#detachAllDomBridges();
     *
     * @example <caption>Exemple 2 : Nettoyer tous les ponts dans destroy()</caption>
     * this.#detachAllDomBridges();
     */
    #detachAllDomBridges() {
        if (this.#resizeObserved) {
            this.#detachDomBridge('resize');
        }
        if (this.#visibilityObserved) {
            this.#detachDomBridge('visibility');
        }
        if (this.#longClickState) {
            this.#detachDomBridge('longclick');
        }
        if (!this.#domBridge) return;
        if (this.#element) {
            for (const [name, bridge] of this.#domBridge.entries()) {
                this.#element.removeEventListener(name, bridge);
            }
        }
        this.#domBridge.clear();
        this.#domBridge = null;
    }

    /**
     * Synchronise l'état `isConnected` et émet `'mount'` ou `'unmount'` lors d'une transition.
     * @private
     *
     * @example <caption>Exemple 1 : Vérifier après insertion</caption>
     * this.#syncMountState();
     *
     * @example <caption>Exemple 2 : Vérifier après retrait du DOM</caption>
     * parent.removeChild(this); // déclenche #syncMountState()
     */
    #syncMountState() {
        const connected = Boolean(this.#element?.isConnected);
        if (connected === this.#lastConnected) {
            return;
        }
        this.#lastConnected = connected;
        this.emit(connected ? 'mount' : 'unmount', { target: this });
    }

    /**
     * Propage la vérification d'attachement DOM sur cette balise et ses descendants `NTag`.
     * @private
     *
     * @example <caption>Exemple 1 : Propager lors de append()</caption>
     * node.#syncSubtreeMountState();
     *
     * @example <caption>Exemple 2 : Propager lors de mount()</caption>
     * this.#syncSubtreeMountState();
     */
    #syncSubtreeMountState() {
        this.#syncMountState();
        for (const child of this.children) {
            child.#syncSubtreeMountState();
        }
    }

    /**
     * Crée paresseusement l'unique `ResizeObserver` statique partagé par tous les `NTag`.
     * @returns {ResizeObserver|null}
     * @private
     *
     * @example <caption>Exemple 1 : Obtenir l'observateur partagé</caption>
     * const ro = NTag.#ensureResizeObserver();
     *
     * @example <caption>Exemple 2 : Observer un élément</caption>
     * NTag.#ensureResizeObserver()?.observe(this.#element);
     */
    static #ensureResizeObserver() {
        if (!NTag.#resizeObserver && typeof ResizeObserver === 'function') {
            NTag.#resizeObserver = new ResizeObserver((entries) => {
                for (const entry of entries) {
                    const tag = entry?.target?._ntag;
                    if (tag && tag.listenerCount('resize') > 0) {
                        tag.emit('resize', {
                            entry,
                            rect: tag.getRect(),
                            target: tag
                        });
                    }
                }
            });
        }
        return NTag.#resizeObserver;
    }

    /**
     * Crée paresseusement l'unique `IntersectionObserver` statique partagé pour `'visibility'`.
     * @returns {IntersectionObserver|null}
     * @private
     *
     * @example <caption>Exemple 1 : Obtenir l'observateur de visibilité</caption>
     * const io = NTag.#ensureVisibilityObserver();
     *
     * @example <caption>Exemple 2 : Observer un élément</caption>
     * NTag.#ensureVisibilityObserver()?.observe(this.#element);
     */
    static #ensureVisibilityObserver() {
        if (!NTag.#visibilityObserver && typeof IntersectionObserver === 'function') {
            NTag.#visibilityObserver = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    const tag = entry?.target?._ntag;
                    if (!tag || tag.listenerCount('visibility') === 0) {
                        continue;
                    }
                    const visible = Boolean(entry.isIntersecting && tag.isVisible());
                    if (visible !== tag.#lastVisibleInScreen) {
                        tag.#lastVisibleInScreen = visible;
                        tag.emit('visibility', {
                            visible,
                            isIntersecting: entry.isIntersecting,
                            entry,
                            target: tag
                        });
                    }
                }
            });
        }
        return NTag.#visibilityObserver;
    }

    // =========================================================================
    // Méthodes statiques / privées — Thème système
    // =========================================================================

    /**
     * Détecte le mode du système ou du navigateur (`'dark'` ou `'light'`).
     * @returns {'light'|'dark'}
     * @private
     *
     * @example <caption>Exemple 1 : Résoudre le thème système</caption>
     * const mode = NTag.#resolveSystemTheme();
     *
     * @example <caption>Exemple 2 : Appliquer sur un attribut</caption>
     * this.setAttr('data-n-theme', NTag.#resolveSystemTheme());
     */
    static #resolveSystemTheme() {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
            return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        return 'light';
    }

    /**
     * Détache l'écouteur de thème système attaché à cette instance.
     * @private
     *
     * @example <caption>Exemple 1 : Arrêter l'écoute lors d'un thème explicite</caption>
     * this.#stopSystemThemeListener();
     *
     * @example <caption>Exemple 2 : Nettoyer à la destruction</caption>
     * this.#stopSystemThemeListener();
     */
    #stopSystemThemeListener() {
        NTag.#detachMediaThemeListener(this.#systemThemeMql, this.#systemThemeHandler);
        this.#systemThemeMql = null;
        this.#systemThemeHandler = null;
    }

    /**
     * Attache un écouteur `matchMedia('(prefers-color-scheme: dark)')` et retourne `{ mql, handler }`.
     * @param {(mode: 'light'|'dark') => void} onChange
     * @returns {{ mql: MediaQueryList, handler: Function }|null}
     * @private
     *
     * @example <caption>Exemple 1 : S'abonner au changement de thème OS</caption>
     * const sub = NTag.#attachMediaThemeListener((mode) => console.log(mode));
     *
     * @example <caption>Exemple 2 : Mettre à jour un attribut sur changement</caption>
     * NTag.#attachMediaThemeListener((mode) => tag.setAttr('data-n-theme', mode));
     */
    static #attachMediaThemeListener(onChange) {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
            return null;
        }
        const mql = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (ev) => onChange(ev.matches ? 'dark' : 'light');
        if (typeof mql.addEventListener === 'function') {
            mql.addEventListener('change', handler);
        } else if (typeof mql.addListener === 'function') {
            mql.addListener(handler);
        }
        return { mql, handler };
    }

    /**
     * Détache un écouteur `matchMedia` précédemment attaché.
     * @param {MediaQueryList|null} mql
     * @param {Function|null} handler
     * @private
     *
     * @example <caption>Exemple 1 : Détacher un écouteur stocké sur l'instance</caption>
     * NTag.#detachMediaThemeListener(this.#systemThemeMql, this.#systemThemeHandler);
     *
     * @example <caption>Exemple 2 : Détacher un écouteur stocké dans un objet</caption>
     * NTag.#detachMediaThemeListener(sub.mql, sub.handler);
     */
    static #detachMediaThemeListener(mql, handler) {
        if (!mql || !handler) {
            return;
        }
        if (typeof mql.removeEventListener === 'function') {
            mql.removeEventListener('change', handler);
        } else if (typeof mql.removeListener === 'function') {
            mql.removeListener(handler);
        }
    }

    /**
     * Crée et initialise une nouvelle instance de `NTag`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NTag} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par nom de balise</caption>
     * const tag = NTag.create('section');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const btn = NTag.create({ tagName: 'button', text: 'Valider' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NTag;
