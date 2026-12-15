/**
 * @file NInputDateTime.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputDateTime
 * @description Composant de saisie date/heure héritant de `NInputText` avec bouton calendrier ouvrant `NDateTimePicker`.
 * @see NInputText
 * @see NDateTimePicker
 * @see NButton
 */

import { NDateTimePicker } from '../frames/NDateTimePicker.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputDateTime
 * @extends NInputText
 * @classdesc Champ de saisie de date, d'heure ou de date-heure combinant `<input type="datetime-local">` (ou `date`/`time`), un bouton calendrier et l'ouverture du dialogue `NDateTimePicker`.
 *
 * @see NInputText
 * @see NDateTimePicker
 *
 * @example <caption>Exemple 1 : Champ date et heure complet</caption>
 * const meeting = NInputDateTime.create({
 *     label: 'Rendez-vous',
 *     value: '2026-09-15T14:30:00'
 * });
 *
 * @example <caption>Exemple 2 : Champ date seule</caption>
 * const birthDate = NInputDateTime.create({
 *     label: 'Date de naissance',
 *     inputType: 'date',
 *     value: '1995-05-20'
 * });
 */
export class NInputDateTime extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #calendarButtonTag = null;
    #onCalendarClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputDateTime`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {'datetime-local'|'date'|'time'} [options.inputType='datetime-local'] - Type HTML du contrôle interne.
     * @param {string} [options.calendarIcon='📅'] - Symbole ou texte du bouton calendrier.
     *
    /**
     * Crée une instance brute de `NInputDateTime` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation datetime-local</caption>
     * const dt = NInputDateTime.create({ label: 'Échéance' });
     *
     * @example <caption>Exemple 2 : Instanciation heure seule</caption>
     * const time = NInputDateTime.create({ label: 'Heure', inputType: 'time', value: '08:30:00' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ date/heure et son bouton calendrier.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const dt = NInputDateTime.create({ label: 'Échéance' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputDateTime extends NInputDateTime {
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
            inputType = 'datetime-local',
            calendarIcon = '📅',
            value,
            ...textOpts
        } = opts;

        super.init(textOpts);

        this.addClass('n-inputdatetime');
        this.setInputType(inputType);

        this.#calendarButtonTag = this.addInputButton({
            classes: ['n-inputdatetime__calendar'],
            text: calendarIcon,
            attrs: { 'aria-label': 'Choisir une date ou heure' }
        });

        if (this.isDisabled()) {
            this.#calendarButtonTag.setDisabled(true);
        }

        this.#onCalendarClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onCalendarButtonClick(e);
            }
        };
        this.#calendarButtonTag.on('click', this.#onCalendarClickHandler);

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes publiques
    // =========================================================================

    /**
     * Définit le type HTML du contrôle interne (`datetime-local`, `date`, `time`).
     *
     * @param {'datetime-local'|'date'|'time'|string} [type='datetime-local'] - Type HTML cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode date seule</caption>
     * inputDt.setInputType('date');
     *
     * @example <caption>Exemple 2 : Passer en mode heure seule</caption>
     * inputDt.setInputType('time');
     */
    setInputType(type = 'datetime-local') {
        this.getInputTag()?.setAttr('type', type || 'datetime-local');
        return this;
    }

    /**
     * Retourne le bouton calendrier (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton calendrier</caption>
     * const btn = inputDt.getCalendarButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser le libellé du bouton</caption>
     * inputDt.getCalendarButtonTag()?.setText('Date');
     */
    getCalendarButtonTag() {
        return this.#calendarButtonTag;
    }

    /**
     * Ouvre le sélecteur `NDateTimePicker` via `NDateTimePicker.chooser()` et applique la valeur confirmée.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {NDateTimePicker|any} Instance ou résultat de navigation retourné par `NDateTimePicker.chooser()`.
     *
     * @example <caption>Exemple 1 : Ouvrir le sélecteur par code</caption>
     * const dialog = inputDt.onCalendarButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic</caption>
     * inputDt.onCalendarButtonClick(new MouseEvent('click'));
     */
    onCalendarButtonClick(event) {
        return NDateTimePicker.chooser(this.getWindow(), {
            postData: {
                type: this.getInputType(),
                value: this.getValue()
            },
            responseFunction: (datetime) => {
                this.setValue(datetime);
            }
        });
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton calendrier.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * inputDt.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * inputDt.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#calendarButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie l'écouteur du bouton calendrier puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * inputDt.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * inputDt.destroy();
     */
    destroy() {
        if (this.#calendarButtonTag && this.#onCalendarClickHandler) {
            this.#calendarButtonTag.off('click', this.#onCalendarClickHandler);
        }
        this.#onCalendarClickHandler = null;
        this.#calendarButtonTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputDateTime`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputDateTime} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const dt = NInputDateTime.create({ label: 'Échéance' });
     *
     * @example <caption>Exemple 2 : Création en mode date</caption>
     * const dt = NInputDateTime.create({ label: 'Naissance', inputType: 'date' });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputDateTime;
