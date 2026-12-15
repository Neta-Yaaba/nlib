/**
 * @file NInputSearch.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputSearch
 * @description Composant de champ de recherche héritant de `NInputText` avec bouton d'effacement, bouton loupe et événement `search`.
 * @see NInputText
 * @see NButton
 */

import { NInputText } from './NInputText.js';

/**
 * @class NInputSearch
 * @extends NInputText
 * @classdesc Champ de recherche structuré intégrant `<input type="search">`, un bouton d'effacement rapide et un bouton de lancement de recherche.
 *
 * @see NInputText
 * @see NButton
 *
 * @example <caption>Exemple 1 : Champ de recherche avec écouteur search</caption>
 * const searchField = NInputSearch.create({ placeholder: 'Rechercher un utilisateur...' });
 * searchField.on('search', (ev) => {
 *     console.log('Recherche :', ev.detail.value);
 * });
 *
 * @example <caption>Exemple 2 : Déclenchement par code</caption>
 * const searchField = NInputSearch.create({ value: 'alice' });
 * searchField.onSearchButtonClick();
 */
export class NInputSearch extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #searchButtonTag = null;
    #onSearchClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputSearch`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {string} [options.searchIcon='🔍'] - Texte ou symbole affiché dans le bouton de recherche.
     *
     * @example <caption>Exemple 1 : Instanciation standard</caption>
     * const search = NInputSearch.create({ label: 'Recherche', placeholder: 'Mot-clé...' });
     *
     * @example <caption>Exemple 2 : Instanciation avec bouton personnalisé</caption>
     * const search = NInputSearch.create({ searchIcon: 'OK' });
     */
    /**
     * Crée une instance brute de `NInputSearch` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const search = NInputSearch.create({ label: 'Recherche', placeholder: 'Mot-clé...' });
     *
     * @example <caption>Exemple 2 : Instanciation avec icône personnalisée</caption>
     * const search = NInputSearch.create({ searchIcon: 'OK' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ de recherche et son bouton loupe.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const search = NInputSearch.create({ placeholder: 'Rechercher...' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputSearch extends NInputSearch {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            searchIcon = '🔍',
            ...textOpts
        } = opts;

        super.init({
            inputType: 'search',
            clearable: true,
            ...textOpts
        });

        this.addClass('n-inputsearch');

        this.#searchButtonTag = this.addInputButton({
            classes: ['n-inputsearch__button'],
            text: searchIcon,
            attrs: { 'aria-label': 'Rechercher' }
        });

        if (this.isDisabled()) {
            this.#searchButtonTag.setDisabled(true);
        }

        this.#onSearchClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onSearchButtonClick(e);
            }
        };
        this.#searchButtonTag.on('click', this.#onSearchClickHandler);
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Retourne le bouton de lancement de recherche (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton de recherche</caption>
     * const btn = searchField.getSearchButtonTag();
     *
     * @example <caption>Exemple 2 : Changer le texte du bouton</caption>
     * searchField.getSearchButtonTag()?.setText('Go');
     */
    getSearchButtonTag() {
        return this.#searchButtonTag;
    }

    /**
     * Déclenche `onSearch()` avec la valeur saisie courante lors du clic sur le bouton de recherche.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher la recherche</caption>
     * searchField.onSearchButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic</caption>
     * searchField.onSearchButtonClick(new MouseEvent('click'));
     */
    onSearchButtonClick(event) {
        return this.onSearch(this.getInputValue());
    }

    /**
     * Émet l'événement personnalisé `search` avec la valeur recherchée.
     *
     * @param {string} value - Terme de recherche.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter search</caption>
     * searchField.on('search', (ev) => console.log(ev.detail.value));
     *
     * @example <caption>Exemple 2 : Lancer une recherche par code</caption>
     * searchField.onSearch('facture');
     */
    onSearch(value) {
        this.emit('search', { input: this, value: value ?? '' });
        return this;
    }

    /**
     * Efface la saisie puis déclenche `onSearch('')`.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Effacer et relancer une recherche vide</caption>
     * searchField.onDeleteButtonClick();
     *
     * @example <caption>Exemple 2 : Écouter search lors de l'effacement</caption>
     * searchField.on('search', (ev) => console.log(ev.detail.value));
     * searchField.onDeleteButtonClick();
     */
    onDeleteButtonClick(event) {
        super.onDeleteButtonClick(event);
        return this.onSearch('');
    }

    /**
     * Relaye la touche Entrée puis déclenche `onSearch()` avec la saisie courante.
     *
     * @param {Event} [event] - Événement clavier d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Valider par touche Entrée</caption>
     * searchField.onReturn();
     *
     * @example <caption>Exemple 2 : Simuler l'événement clavier</caption>
     * searchField.onReturn(new KeyboardEvent('keydown', { key: 'Enter' }));
     */
    onReturn(event) {
        super.onReturn(event);
        return this.onSearch(this.getInputValue());
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton de recherche.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ de recherche</caption>
     * searchField.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ de recherche</caption>
     * searchField.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#searchButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs internes puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ de recherche</caption>
     * searchField.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * searchField.destroy();
     */
    destroy() {
        if (this.#searchButtonTag && this.#onSearchClickHandler) {
            this.#searchButtonTag.off('click', this.#onSearchClickHandler);
        }
        this.#onSearchClickHandler = null;
        this.#searchButtonTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputSearch`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputSearch} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const search = NInputSearch.create({ placeholder: 'Rechercher...' });
     *
     * @example <caption>Exemple 2 : Création avec valeur initiale</caption>
     * const search = NInputSearch.create({ value: 'alice' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputSearch;
