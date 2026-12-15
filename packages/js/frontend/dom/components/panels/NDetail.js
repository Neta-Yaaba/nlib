/**
 * @file NDetail.js
 * @module @nlib/js-frontend/dom/components/panels/NDetail
 * @description Composant d'affichage structuré titre-valeur de NLib.
 * @see NTag
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';

/**
 * @class NDetail
 * @extends NTag
 * @classdesc Élément d'affichage de paires titre-valeur avec plusieurs modes de présentation (`line`, `line-double`, `line-equal`).
 *
 * @see NTag
 *
 * @example <caption>Exemple 1 : Afficher une paire titre-valeur</caption>
 * const detail = NDetail.create({ title: 'Nom', value: 'Jean Dupont' });
 *
 * @example <caption>Exemple 2 : Afficher sur deux lignes</caption>
 * const detail = NDetail.create({
 *     title: 'Adresse',
 *     value: '12 rue des Lilas',
 *     type: NDetail.TYPES.LINE_DOUBLE
 * });
 */
export class NDetail extends NTag {

    // =========================================================================
    // Constantes statiques
    // =========================================================================

    /**
     * Modes d'affichage pris en charge par `NDetail`.
     * @readonly
     * @type {{ LINE: 'line', LINE_DOUBLE: 'line-double', LINE_EQUAL: 'line-equal' }}
     */
    static TYPES = Object.freeze({
        LINE: 'line',
        LINE_DOUBLE: 'line-double',
        LINE_EQUAL: 'line-equal'
    });

    /**
     * Correspondance numérique héritée vers les noms de modes.
     * @type {Object<number, string>}
     * @private
     */
    static #LEGACY_TYPE_MAP = Object.freeze({
        1: 'line',
        2: 'line-double',
        3: 'line-equal'
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Balise affichant le titre (`span.n-detail__title`).
     * @type {NTag|null}
     * @private
     */
    #titleTag = null;

    /**
     * Balise affichant la valeur (`span.n-detail__value`).
     * @type {NTag|null}
     * @private
     */
    #valueTag = null;

    /**
     * Mode d'affichage courant (`'line'`, `'line-double'`, `'line-equal'`).
     * @type {'line'|'line-double'|'line-equal'}
     * @private
     */
    #type = NDetail.TYPES.LINE;

    /**
     * Indique si le basculement automatique en mode double ligne est activé.
     * @type {boolean}
     * @private
     */
    #autoChangeToLineDouble = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NDetail`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Création avec options</caption>
     * const info = NDetail.create({ title: 'Statut', value: 'Actif', type: 'line-equal' });
     *
     * @example <caption>Exemple 2 : Création par nom de balise</caption>
     * const info = NDetail.create('li').setTitle('Rôle').setValue('Admin');
     */
    constructor() {
        super();
    }

    /**
     * Initialise le composant `NDetail`, ses balises titre/valeur et applique les options.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {'line'|'line-double'|'line-equal'|1|2|3} [options.type=NDetail.TYPES.LINE] - Mode d'affichage.
     * @param {boolean} [options.autoChangeToLineDouble=false] - Active l'adaptation automatique en double ligne.
     * @param {string} [options.title] - Texte initial du titre.
     * @param {string|string[]|null} [options.titleTextId] - Clé de traduction `NLang` du titre.
     * @param {Object<string, any>|null} [options.titleTextParams] - Paramètres de traduction du titre.
     * @param {string} [options.value] - Texte initial de la valeur.
     * @param {string|string[]|null} [options.valueTextId] - Clé de traduction `NLang` de la valeur.
     * @param {Object<string, any>|null} [options.valueTextParams] - Paramètres de traduction de la valeur.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomDetail extends NDetail {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-detail');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const info = NDetail.create({ title: 'Nom', value: 'Jean Dupont' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            type = NDetail.TYPES.LINE,
            autoChangeToLineDouble = false,
            title,
            titleTextId = null,
            titleTextParams = null,
            value,
            valueTextId = null,
            valueTextParams = null,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-detail');

        this.#titleTag = NTag.create({
            tagName: 'span',
            classes: ['n-detail__title']
        });
        this.#valueTag = NTag.create({
            tagName: 'span',
            classes: ['n-detail__value']
        });
        this.append(this.#titleTag, this.#valueTag);

        this.setType(type, autoChangeToLineDouble);

        if (titleTextId !== null && titleTextId !== undefined) {
            this.setTitleTextId(titleTextId, titleTextParams);
        } else if (title !== undefined) {
            this.setTitle(title);
        }

        if (valueTextId !== null && valueTextId !== undefined) {
            this.setValueTextId(valueTextId, valueTextParams);
        } else if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques — Présentation & Contenu
    // =========================================================================

    /**
     * Définit le mode d'affichage (`'line'`, `'line-double'`, `'line-equal'` ou `1|2|3`).
     *
     * @param {'line'|'line-double'|'line-equal'|1|2|3} type - Mode d'affichage à appliquer.
     * @param {boolean} [autoChangeToLineDouble=false] - Active la classe d'adaptation automatique `.n-detail--auto`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode double ligne</caption>
     * detail.setType(NDetail.TYPES.LINE_DOUBLE);
     *
     * @example <caption>Exemple 2 : Mode colonnes égales avec adaptation automatique</caption>
     * detail.setType(NDetail.TYPES.LINE_EQUAL, true);
     */
    setType(type, autoChangeToLineDouble = false) {
        const resolved = NDetail.#resolveType(type);
        if (!resolved) {
            return this;
        }
        for (const mode of Object.values(NDetail.TYPES)) {
            this.removeClass(`n-detail--${mode}`);
        }
        this.#type = resolved;
        this.#autoChangeToLineDouble = Boolean(autoChangeToLineDouble);
        this.addClass(`n-detail--${resolved}`);
        this.toggleClass('n-detail--auto', this.#autoChangeToLineDouble);
        return this;
    }

    /**
     * Retourne le mode d'affichage courant.
     *
     * @returns {'line'|'line-double'|'line-equal'}
     *
     * @example <caption>Exemple 1 : Lire le mode courant</caption>
     * console.log(detail.getType()); // 'line'
     *
     * @example <caption>Exemple 2 : Après changement</caption>
     * detail.setType(NDetail.TYPES.LINE_DOUBLE);
     * console.log(detail.getType()); // 'line-double'
     */
    getType() {
        return this.#type;
    }

    /**
     * Indique si l'adaptation automatique en double ligne est activée.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'option auto</caption>
     * detail.setType('line-equal', true);
     * console.log(detail.isAutoChangeToLineDouble()); // true
     *
     * @example <caption>Exemple 2 : Par défaut</caption>
     * console.log(NDetail.create().isAutoChangeToLineDouble()); // false
     */
    isAutoChangeToLineDouble() {
        return this.#autoChangeToLineDouble;
    }

    /**
     * Retourne la balise interne affichant le titre (`span.n-detail__title`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au tag titre</caption>
     * detail.getTitleTag()?.addClass('font-bold');
     *
     * @example <caption>Exemple 2 : Lire le texte via le tag titre</caption>
     * console.log(detail.getTitleTag()?.text);
     */
    getTitleTag() {
        return this.#titleTag;
    }

    /**
     * Retourne la balise interne affichant la valeur (`span.n-detail__value`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au tag valeur</caption>
     * detail.getValueTag()?.addClass('text-muted');
     *
     * @example <caption>Exemple 2 : Lire le texte via le tag valeur</caption>
     * console.log(detail.getValueTag()?.text);
     */
    getValueTag() {
        return this.#valueTag;
    }

    /**
     * Définit le texte du titre dans `#titleTag`.
     *
     * @param {string|number|null} title - Nouveau titre.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir le titre</caption>
     * detail.setTitle('E-mail');
     *
     * @example <caption>Exemple 2 : Chaîner titre et valeur</caption>
     * detail.setTitle('E-mail').setValue('contact@nlib.dev');
     */
    setTitle(title) {
        if (this.#titleTag) {
            this.#titleTag.setText(title ?? '');
        }
        return this;
    }

    /**
     * Retourne le texte courant du titre.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le titre</caption>
     * detail.setTitle('Nom');
     * console.log(detail.getTitle()); // 'Nom'
     *
     * @example <caption>Exemple 2 : Titre par défaut</caption>
     * console.log(NDetail.create().getTitle()); // ''
     */
    getTitle() {
        return (this.#titleTag) ? this.#titleTag.text : '';
    }

    /**
     * Associe une clé de traduction `NLang` au titre (`#titleTag`).
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire le titre</caption>
     * detail.setTitleTextId('profile.email');
     *
     * @example <caption>Exemple 2 : Dissocier la clé</caption>
     * detail.setTitleTextId(null);
     */
    setTitleTextId(textId, params = null) {
        if (this.#titleTag) {
            this.#titleTag.setTextId(textId, params);
        }
        return this;
    }

    /**
     * Retourne la clé de traduction associée au titre, ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé du titre</caption>
     * detail.setTitleTextId('profile.email');
     * console.log(detail.getTitleTextId()); // 'profile.email'
     *
     * @example <caption>Exemple 2 : Titre sans clé</caption>
     * console.log(NDetail.create().getTitleTextId()); // null
     */
    getTitleTextId() {
        return (this.#titleTag) ? this.#titleTag.getTextId() : null;
    }

    /**
     * Définit le texte de la valeur dans `#valueTag`.
     *
     * @param {string|number|null} value - Nouvelle valeur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir la valeur</caption>
     * detail.setValue('Jean Dupont');
     *
     * @example <caption>Exemple 2 : Effacer la valeur</caption>
     * detail.setValue('');
     */
    setValue(value) {
        if (this.#valueTag) {
            this.#valueTag.setText(value ?? '');
        }
        return this;
    }

    /**
     * Retourne le texte courant de la valeur.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire la valeur</caption>
     * detail.setValue('Actif');
     * console.log(detail.getValue()); // 'Actif'
     *
     * @example <caption>Exemple 2 : Valeur par défaut</caption>
     * console.log(NDetail.create().getValue()); // ''
     */
    getValue() {
        return (this.#valueTag) ? this.#valueTag.text : '';
    }

    /**
     * Associe une clé de traduction `NLang` à la valeur (`#valueTag`).
     *
     * @param {string|string[]|null} textId - Clé de traduction ou `null` pour dissocier.
     * @param {Object<string, any>|null} [params=null] - Paramètres dynamiques transmis à `NLang.get()`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire la valeur</caption>
     * detail.setValueTextId('status.active');
     *
     * @example <caption>Exemple 2 : Dissocier la clé</caption>
     * detail.setValueTextId(null);
     */
    setValueTextId(textId, params = null) {
        if (this.#valueTag) {
            this.#valueTag.setTextId(textId, params);
        }
        return this;
    }

    /**
     * Retourne la clé de traduction associée à la valeur, ou `null`.
     *
     * @returns {string|string[]|null}
     *
     * @example <caption>Exemple 1 : Lire la clé de la valeur</caption>
     * detail.setValueTextId('status.active');
     * console.log(detail.getValueTextId()); // 'status.active'
     *
     * @example <caption>Exemple 2 : Valeur sans clé</caption>
     * console.log(NDetail.create().getValueTextId()); // null
     */
    getValueTextId() {
        return (this.#valueTag) ? this.#valueTag.getTextId() : null;
    }

    /**
     * Réapplique la langue courante sur le détail ainsi que sur `#titleTag` et `#valueTag`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mettre à jour les traductions</caption>
     * detail.applyLanguage();
     *
     * @example <caption>Exemple 2 : Chaîner après changement de langue</caption>
     * NLang.setLanguage('en');
     * detail.applyLanguage();
     */
    applyLanguage() {
        super.applyLanguage();
        if (this.#titleTag) {
            this.#titleTag.applyLanguage();
        }
        if (this.#valueTag) {
            this.#valueTag.applyLanguage();
        }
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Libère les références internes et détruit le détail ainsi que ses enfants.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le détail</caption>
     * detail.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * detail.destroy();
     */
    destroy() {
        this.#titleTag = null;
        this.#valueTag = null;
        super.destroy();
    }

    // =========================================================================
    // Méthodes privées (Helpers internes)
    // =========================================================================

    /**
     * Normalise un type d'affichage (`'line'`, `'line-double'`, `'line-equal'` ou `1|2|3`).
     * @param {string|number} type
     * @returns {'line'|'line-double'|'line-equal'|null}
     * @private
     *
     * @example <caption>Exemple 1 : Résoudre un type chaîne</caption>
     * NDetail.#resolveType('LINE-DOUBLE'); // 'line-double'
     *
     * @example <caption>Exemple 2 : Résoudre un type numérique</caption>
     * NDetail.#resolveType(2); // 'line-double'
     */
    static #resolveType(type) {
        if (typeof type === 'number' && NDetail.#LEGACY_TYPE_MAP[type]) {
            return NDetail.#LEGACY_TYPE_MAP[type];
        }
        if (NStr.isString(type) && !NStr.isEmpty(NStr.trim(type))) {
            const normalized = NStr.toLower(NStr.trim(type));
            if (Object.values(NDetail.TYPES).includes(normalized)) {
                return normalized;
            }
        }
        return null;
    }

    /**
     * Crée et initialise une nouvelle instance de `NDetail`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NDetail} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const detail = NDetail.create({ title: 'Nom', value: 'Jean Dupont' });
     *
     * @example <caption>Exemple 2 : Création avec traduction</caption>
     * const detail = NDetail.create({ titleTextId: 'label', valueTextId: 'active' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NDetail;
