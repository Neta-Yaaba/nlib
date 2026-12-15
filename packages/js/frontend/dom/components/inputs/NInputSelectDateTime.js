/**
 * @file NInputSelectDateTime.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputSelectDateTime
 * @description Composant de saisie date/heure par listes déroulantes `NInputSelect` héritant de `NInput`.
 * @see NInput
 * @see NInputSelect
 */

import { NJson, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NInput } from './NInput.js';
import { NInputSelect } from './NInputSelect.js';

/**
 * @class NInputSelectDateTime
 * @extends NInput
 * @classdesc Champ composite de date et d'heure combinant six sélecteurs `NInputSelect` (année, mois, jour, heure, minute, seconde) selon le mode `datetime`, `datetime-local`, `date` ou `time`.
 *
 * @see NInput
 * @see NInputSelect
 *
 * @example <caption>Exemple 1 : Sélecteur date et heure complet</caption>
 * const meeting = NInputSelectDateTime.create({
 *     label: 'Date du rendez-vous',
 *     inputType: 'datetime',
 *     value: '2026-09-15 14:30:00'
 * });
 *
 * @example <caption>Exemple 2 : Sélecteur date seule</caption>
 * const birthDate = NInputSelectDateTime.create({
 *     label: 'Date de naissance',
 *     inputType: 'date',
 *     value: '1995-05-20'
 * });
 */
export class NInputSelectDateTime extends NInput {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Libellés par défaut des sélecteurs et des mois.
     * @type {{ year: string, month: string, day: string, hour: string, minute: string, second: string, months: readonly string[] }}
     */
    static DEFAULT_LABELS = Object.freeze({
        year: 'Année',
        month: 'Mois',
        day: 'Jour',
        hour: 'Heure',
        minute: 'Minute',
        second: 'Seconde',
        months: Object.freeze([
            'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
            'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
        ])
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #inputType = 'datetime';
    #labels = {
        ...NInputSelectDateTime.DEFAULT_LABELS,
        months: [...NInputSelectDateTime.DEFAULT_LABELS.months]
    };
    #fieldsContainer = null;
    #yearSelect = null;
    #monthSelect = null;
    #daySelect = null;
    #hourSelect = null;
    #minuteSelect = null;
    #secondSelect = null;
    #isSyncing = false;
    #cleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputSelectDateTime` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation en mode date</caption>
     * const dt = NInputSelectDateTime.create({ label: 'Échéance', inputType: 'date' });
     *
     * @example <caption>Exemple 2 : Instanciation avec plage d'années personnalisée</caption>
     * const dt = NInputSelectDateTime.create({ label: 'Année fiscale', minYear: 2020, maxYear: 2035 });
     */
    constructor() {
        super();
    }

    /**
     * Initialise les sélecteurs date/heure et leurs plages d'options.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {'datetime'|'datetime-local'|'date'|'time'|string} [options.inputType='datetime'] - Mode d'affichage des sélecteurs.
     * @param {number} [options.minYear=1900] - Année minimale proposée dans la liste des années.
     * @param {number} [options.maxYear=2099] - Année maximale proposée dans la liste des années.
     * @param {Object} [options.labels] - Libellés personnalisés (`year`, `month`, `day`, `hour`, `minute`, `second`, `months`).
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const dt = NInputSelectDateTime.create({ label: 'Échéance' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomSelectDateTime extends NInputSelectDateTime {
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
            inputType = 'datetime',
            minYear = 1900,
            maxYear = 2099,
            labels,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: false,
            ...inputOpts
        });

        this.addClass('n-inputselectdatetime');
        this.getStyleContainerTag()?.addClass('n-inputselectdatetime__box');

        this.#fieldsContainer = NTag.create({
            tagName: 'div',
            classes: ['n-inputselectdatetime__fields']
        });
        this.getStyleContainerTag()?.append(this.#fieldsContainer);

        this.#yearSelect = this.#createSelect('n-inputselectdatetime__year', true);
        this.#monthSelect = this.#createSelect('n-inputselectdatetime__month', false);
        this.#daySelect = this.#createSelect('n-inputselectdatetime__day', false);
        this.#hourSelect = this.#createSelect('n-inputselectdatetime__hour', false);
        this.#minuteSelect = this.#createSelect('n-inputselectdatetime__minute', false);
        this.#secondSelect = this.#createSelect('n-inputselectdatetime__second', false);

        const yearItems = [];
        for (let y = minYear; y <= maxYear; y++) {
            const yearStr = String(y);
            yearItems.push({ ITEM_TITLE: yearStr, ITEM_VALUE: yearStr });
        }
        this.#yearSelect.setInputDataList(yearItems);

        if (NJson.isPlainObject(labels)) {
            this.setLabels(labels);
        } else {
            this.setLabels({});
        }

        this.setInputType(inputType);

        if (this.isDisabled()) {
            this.setDisabled(true);
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    #createSelect(className, editable) {
        const select = NInputSelect.create({
            editable,
            classes: ['n-inputselectdatetime__field', className]
        });

        const onChange = () => {
            if (!this.#isSyncing) {
                this.buildValue();
            }
        };
        select.on('valuechange', onChange);
        this.#cleanupFns.push(() => select.off('valuechange', onChange));

        if (editable && select.getInputTag()) {
            const onInput = () => {
                if (!this.#isSyncing) {
                    this.buildValue();
                }
            };
            select.getInputTag().on('input', onInput);
            this.#cleanupFns.push(() => select.getInputTag()?.off('input', onInput));
        }

        this.#fieldsContainer.append(select);
        return select;
    }

    #getOrderedSelects() {
        return [
            this.#yearSelect,
            this.#monthSelect,
            this.#daySelect,
            this.#hourSelect,
            this.#minuteSelect,
            this.#secondSelect
        ];
    }

    #buildNumericRangeItems(placeholder, start, end) {
        const items = [{ ITEM_TEXT: placeholder, ITEM_VALUE: '' }];
        for (let i = start; i <= end; i++) {
            const val = NStr.padStart(String(i), 2, '0');
            items.push({ ITEM_TITLE: val, ITEM_VALUE: val });
        }
        return items;
    }

    // =========================================================================
    // Méthodes publiques — Configuration & Accesseurs
    // =========================================================================

    /**
     * Définit le mode d'affichage des sélecteurs (`datetime`, `datetime-local`, `date`, `time`).
     *
     * @param {'datetime'|'datetime-local'|'date'|'time'|string} [type='datetime'] - Type d'affichage cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer en mode date seule</caption>
     * dtSelect.setInputType('date');
     *
     * @example <caption>Exemple 2 : Passer en mode heure seule</caption>
     * dtSelect.setInputType('time');
     */
    setInputType(type = 'datetime') {
        const normalized = NStr.isEmpty(type) ? 'datetime' : String(type);
        this.#inputType = normalized;

        this.removeClass(
            'n-inputselectdatetime--date',
            'n-inputselectdatetime--time',
            'n-inputselectdatetime--datetime',
            'n-inputselectdatetime--datetime-local'
        );
        this.addClass(`n-inputselectdatetime--${normalized}`);

        switch (normalized) {
            case 'datetime':
            case 'datetime-local':
                this.#yearSelect.show();
                this.#monthSelect.show();
                this.#daySelect.show();
                this.#hourSelect.show();
                this.#minuteSelect.show();
                this.#secondSelect.show();
                break;
            case 'date':
                this.#yearSelect.show();
                this.#monthSelect.show();
                this.#daySelect.show();
                this.#hourSelect.hide();
                this.#minuteSelect.hide();
                this.#secondSelect.hide();
                break;
            case 'time':
                this.#yearSelect.hide();
                this.#monthSelect.hide();
                this.#daySelect.hide();
                this.#hourSelect.show();
                this.#minuteSelect.show();
                this.#secondSelect.show();
                break;
            default:
                this.#yearSelect.show();
                this.#monthSelect.show();
                this.#daySelect.show();
                this.#hourSelect.show();
                this.#minuteSelect.show();
                this.#secondSelect.hide();
                break;
        }

        return this;
    }

    /**
     * Retourne le mode d'affichage actif.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire le mode courant</caption>
     * console.log(dtSelect.getInputType());
     *
     * @example <caption>Exemple 2 : Vérifier après changement de mode</caption>
     * dtSelect.setInputType('date');
     * console.log(dtSelect.getInputType()); // 'date'
     */
    getInputType() {
        return this.#inputType;
    }

    /**
     * Met à jour les libellés indicatifs et les listes d'options des sélecteurs (année, mois, jour, heure, minute, seconde).
     *
     * @param {Object} [labels={}] - Libellés personnalisés.
     * @param {string} [labels.year] - Indice du sélecteur d'année.
     * @param {string} [labels.month] - Indice du sélecteur de mois.
     * @param {string} [labels.day] - Indice du sélecteur de jour.
     * @param {string} [labels.hour] - Indice du sélecteur d'heure.
     * @param {string} [labels.minute] - Indice du sélecteur de minute.
     * @param {string} [labels.second] - Indice du sélecteur de seconde.
     * @param {Array<string>} [labels.months] - Noms des 12 mois de l'année.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Traduire les libellés en anglais</caption>
     * dtSelect.setLabels({ year: 'Year', month: 'Month', day: 'Day', hour: 'Hour', minute: 'Minute', second: 'Second' });
     *
     * @example <caption>Exemple 2 : Personnaliser uniquement les mois</caption>
     * dtSelect.setLabels({ months: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'] });
     */
    setLabels(labels = {}) {
        const opts = NJson.isPlainObject(labels) ? labels : {};
        this.#labels = {
            ...this.#labels,
            ...opts,
            months: Array.isArray(opts.months) && opts.months.length === 12
                ? [...opts.months]
                : this.#labels.months
        };

        this.#yearSelect.setHint(this.#labels.year);
        this.#monthSelect.setHint(this.#labels.month);
        this.#daySelect.setHint(this.#labels.day);
        this.#hourSelect.setHint(this.#labels.hour);
        this.#minuteSelect.setHint(this.#labels.minute);
        this.#secondSelect.setHint(this.#labels.second);

        const monthItems = [{ ITEM_TEXT: this.#labels.month, ITEM_VALUE: '' }];
        for (let i = 0; i < this.#labels.months.length; i++) {
            const val = NStr.padStart(String(i + 1), 2, '0');
            monthItems.push({ ITEM_TITLE: this.#labels.months[i], ITEM_VALUE: val });
        }
        this.#monthSelect.setInputDataList(monthItems);
        this.#daySelect.setInputDataList(this.#buildNumericRangeItems(this.#labels.day, 1, 31));
        this.#hourSelect.setInputDataList(this.#buildNumericRangeItems(this.#labels.hour, 0, 23));
        this.#minuteSelect.setInputDataList(this.#buildNumericRangeItems(this.#labels.minute, 0, 59));
        this.#secondSelect.setInputDataList(this.#buildNumericRangeItems(this.#labels.second, 0, 59));

        return this;
    }

    /**
     * Retourne le sélecteur d'année (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur d'année</caption>
     * const yearSelect = dtSelect.getInputSelectYearTag();
     *
     * @example <caption>Exemple 2 : Lire la valeur de l'année</caption>
     * console.log(dtSelect.getInputSelectYearTag()?.getInputValue());
     */
    getInputSelectYearTag() {
        return this.#yearSelect;
    }

    /**
     * Retourne le sélecteur de mois (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur de mois</caption>
     * const monthSelect = dtSelect.getInputSelectMonthTag();
     *
     * @example <caption>Exemple 2 : Lire le mois sélectionné</caption>
     * console.log(dtSelect.getInputSelectMonthTag()?.getValue());
     */
    getInputSelectMonthTag() {
        return this.#monthSelect;
    }

    /**
     * Retourne le sélecteur de jour (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur de jour</caption>
     * const daySelect = dtSelect.getInputSelectDayTag();
     *
     * @example <caption>Exemple 2 : Lire le jour sélectionné</caption>
     * console.log(dtSelect.getInputSelectDayTag()?.getValue());
     */
    getInputSelectDayTag() {
        return this.#daySelect;
    }

    /**
     * Retourne le sélecteur d'heure (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur d'heure</caption>
     * const hourSelect = dtSelect.getInputSelectHourTag();
     *
     * @example <caption>Exemple 2 : Lire l'heure sélectionnée</caption>
     * console.log(dtSelect.getInputSelectHourTag()?.getValue());
     */
    getInputSelectHourTag() {
        return this.#hourSelect;
    }

    /**
     * Retourne le sélecteur de minute (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur de minute</caption>
     * const minuteSelect = dtSelect.getInputSelectMinuteTag();
     *
     * @example <caption>Exemple 2 : Lire les minutes sélectionnées</caption>
     * console.log(dtSelect.getInputSelectMinuteTag()?.getValue());
     */
    getInputSelectMinuteTag() {
        return this.#minuteSelect;
    }

    /**
     * Retourne le sélecteur de seconde (`NInputSelect`).
     *
     * @returns {NInputSelect|null}
     *
     * @example <caption>Exemple 1 : Accéder au sélecteur de seconde</caption>
     * const secondSelect = dtSelect.getInputSelectSecondTag();
     *
     * @example <caption>Exemple 2 : Lire les secondes sélectionnées</caption>
     * console.log(dtSelect.getInputSelectSecondTag()?.getValue());
     */
    getInputSelectSecondTag() {
        return this.#secondSelect;
    }

    // =========================================================================
    // Méthodes publiques — Valeur & Synchronisation
    // =========================================================================

    /**
     * Reconstruit la valeur formatée (`YYYY-MM-DD HH:MM:SS`) à partir des sélecteurs visibles et met à jour la valeur du champ.
     *
     * @returns {string|null} Valeur reconstruite ou `null` si aucun sélecteur n'est renseigné.
     *
     * @example <caption>Exemple 1 : Reconstruire après modification manuelle d'un sous-sélecteur</caption>
     * dtSelect.getInputSelectYearTag().setValue('2026');
     * dtSelect.buildValue();
     *
     * @example <caption>Exemple 2 : Récupérer la chaîne formatée</caption>
     * const formatted = dtSelect.buildValue();
     */
    buildValue() {
        const year = this.#yearSelect.getInputValue() || this.#yearSelect.getValue();
        const month = this.#monthSelect.getValue();
        const day = this.#daySelect.getValue();
        const hour = this.#hourSelect.getValue();
        const minute = this.#minuteSelect.getValue();
        const second = this.#secondSelect.getValue();

        const dateParts = [];
        if (this.#yearSelect.isShow() && !NStr.isEmpty(year)) {
            dateParts.push(NStr.padStart(String(year), 4, '0'));
        }
        if (this.#monthSelect.isShow() && !NStr.isEmpty(month)) {
            dateParts.push(NStr.padStart(String(month), 2, '0'));
        }
        if (this.#daySelect.isShow() && !NStr.isEmpty(day)) {
            dateParts.push(NStr.padStart(String(day), 2, '0'));
        }

        const timeParts = [];
        if (this.#hourSelect.isShow() && !NStr.isEmpty(hour)) {
            timeParts.push(NStr.padStart(String(hour), 2, '0'));
        }
        if (this.#minuteSelect.isShow() && !NStr.isEmpty(minute)) {
            timeParts.push(NStr.padStart(String(minute), 2, '0'));
        }
        if (this.#secondSelect.isShow() && !NStr.isEmpty(second)) {
            timeParts.push(NStr.padStart(String(second), 2, '0'));
        }

        const dateStr = dateParts.join('-');
        const timeStr = timeParts.join(':');
        let built = '';
        if (dateStr && timeStr) {
            built = `${dateStr} ${timeStr}`;
        } else if (dateStr) {
            built = dateStr;
        } else if (timeStr) {
            built = timeStr;
        }

        const nextValue = NStr.isEmpty(built) ? null : built;
        super.setValue(nextValue);
        return nextValue;
    }

    /**
     * Répartit une valeur date/heure (`YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DDTHH:MM:SS`, `YYYY-MM-DD` ou `HH:MM:SS`) sur les sélecteurs visibles.
     *
     * @param {string|null} value - Valeur date/heure à appliquer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Appliquer une date et heure</caption>
     * dtSelect.applyValue('2026-09-15 14:30:00');
     *
     * @example <caption>Exemple 2 : Appliquer un format ISO</caption>
     * dtSelect.applyValue('2026-09-15T14:30:00');
     */
    applyValue(value) {
        if (value === null || value === undefined || NStr.isEmpty(value)) {
            return this;
        }

        const raw = NStr.trim(String(value));
        let dateStr = null;
        let timeStr = null;

        if (NStr.contains(raw, 'T')) {
            const parts = NStr.split(raw, 'T');
            dateStr = parts[0] || null;
            timeStr = parts[1] || null;
        } else if (NStr.contains(raw, ' ')) {
            const parts = NStr.split(raw, ' ');
            dateStr = parts[0] || null;
            timeStr = parts[1] || null;
        } else if (NStr.contains(raw, ':')) {
            timeStr = raw;
        } else {
            dateStr = raw;
        }

        let year = null;
        let month = null;
        let day = null;
        if (dateStr) {
            const dateArr = NStr.split(dateStr, '-');
            if (this.#yearSelect.isShow()) {
                year = dateArr[0] ?? null;
                month = dateArr[1] ?? null;
                day = dateArr[2] ?? null;
            } else {
                month = dateArr[0] ?? null;
                day = dateArr[1] ?? null;
            }
        }

        let hour = null;
        let minute = null;
        let second = null;
        if (timeStr) {
            const timeArr = NStr.split(timeStr, ':');
            if (this.#hourSelect.isShow()) {
                hour = timeArr[0] ?? null;
                minute = timeArr[1] ?? null;
                second = timeArr[2] ?? null;
            } else {
                minute = timeArr[0] ?? null;
                second = timeArr[1] ?? null;
            }
        }

        const targets = [
            [this.#yearSelect, year],
            [this.#monthSelect, month],
            [this.#daySelect, day],
            [this.#hourSelect, hour],
            [this.#minuteSelect, minute],
            [this.#secondSelect, second]
        ];

        for (const [select, targetVal] of targets) {
            if (select.isShow() && targetVal !== null && !NStr.equals(String(targetVal), String(select.getValue() ?? ''))) {
                select.setValue(targetVal);
            }
        }

        return this;
    }

    /**
     * Définit la valeur du composant et synchronise les sélecteurs internes.
     *
     * @param {string|null} value - Nouvelle valeur (`YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DD`, `HH:MM:SS` ou `null`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une date complète</caption>
     * dtSelect.setValue('2026-09-15 14:30:00');
     *
     * @example <caption>Exemple 2 : Effacer la valeur</caption>
     * dtSelect.setValue(null);
     */
    setValue(value) {
        this.#isSyncing = true;
        try {
            for (const select of this.#getOrderedSelects()) {
                select.reset();
            }
            const normalized = value === '' || value === undefined ? null : value;
            super.setValue(normalized);
            this.applyValue(normalized);
        } finally {
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Réinitialise tous les sélecteurs et l'état visuel du composant.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser la date</caption>
     * dtSelect.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redonner le focus</caption>
     * dtSelect.reset().requestFocus();
     */
    reset() {
        this.#isSyncing = true;
        try {
            for (const select of this.#getOrderedSelects()) {
                select.reset();
            }
            super.reset();
        } finally {
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Désactive ou réactive le champ et l'ensemble de ses sélecteurs.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver les sélecteurs</caption>
     * dtSelect.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver les sélecteurs</caption>
     * dtSelect.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        const flag = this.isDisabled();
        for (const select of this.#getOrderedSelects()) {
            select?.setDisabled(flag);
        }
        return this;
    }

    /**
     * Donne le focus au premier sélecteur visible.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Donner le focus</caption>
     * dtSelect.requestFocus();
     *
     * @example <caption>Exemple 2 : Après réinitialisation</caption>
     * dtSelect.reset().requestFocus();
     */
    requestFocus() {
        for (const select of this.#getOrderedSelects()) {
            if (select?.isShow()) {
                select.requestFocus();
                break;
            }
        }
        return this;
    }

    /**
     * Nettoie les écouteurs et détruit les sélecteurs internes puis le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le composant</caption>
     * dtSelect.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * dtSelect.destroy();
     */
    destroy() {
        for (const fn of this.#cleanupFns) {
            fn();
        }
        this.#cleanupFns = [];
        for (const select of this.#getOrderedSelects()) {
            select?.destroy();
        }
        this.#yearSelect = null;
        this.#monthSelect = null;
        this.#daySelect = null;
        this.#hourSelect = null;
        this.#minuteSelect = null;
        this.#secondSelect = null;
        this.#fieldsContainer = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputSelectDateTime`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputSelectDateTime} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const dt = NInputSelectDateTime.create({ label: 'Échéance', inputType: 'date' });
     *
     * @example <caption>Exemple 2 : Création avec plage d'années</caption>
     * const dt = NInputSelectDateTime.create({ minYear: 2020, maxYear: 2030 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputSelectDateTime;
