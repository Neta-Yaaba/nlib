/**
 * @file NDateTimePanel.js
 * @module @nlib/js-frontend/dom/components/panels/NDateTimePanel
 * @description Panneau combiné de sélection de date (jour/mois/année) et d'heure (heures/minutes/secondes), affichable ensemble ou séparément.
 * @see NTag
 * @see NButton
 * @see NDate
 */

import { NDate, NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NButton } from '../../elements/NButton.js';

/**
 * @class NDateTimePanel
 * @extends NTag
 * @classdesc Panneau interactif permettant de sélectionner une date, une heure ou les deux selon le type configuré (`'date'`, `'time'` ou `'datetime'`).
 *
 * @see NTag
 * @see NButton
 * @see NDate
 *
 * @example <caption>Exemple 1 : Panneau complet date + heure</caption>
 * const picker = NDateTimePanel.create({ type: NDateTimePanel.TYPES.DATETIME, value: '2026-12-31 14:30:00' });
 * picker.on('change', (ev) => console.log(ev.detail.value));
 *
 * @example <caption>Exemple 2 : Panneau date seule ou heure seule</caption>
 * const dateOnly = NDateTimePanel.create({ type: NDateTimePanel.TYPES.DATE });
 * const timeOnly = NDateTimePanel.create({ type: NDateTimePanel.TYPES.TIME });
 */
export class NDateTimePanel extends NTag {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Modes d'affichage du panneau (`date`, `time`, `datetime`).
     * @type {{ DATE: 'date', TIME: 'time', DATETIME: 'datetime' }}
     */
    static TYPES = Object.freeze({
        DATE: 'date',
        TIME: 'time',
        DATETIME: 'datetime'
    });

    /**
     * Sous-modes de navigation du calendrier.
     * @type {{ DAY: 'day', MONTH: 'month', YEAR: 'year' }}
     */
    static DATE_MODES = Object.freeze({
        DAY: 'day',
        MONTH: 'month',
        YEAR: 'year'
    });

    /**
     * Sous-modes de sélection du sélecteur horaire.
     * @type {{ HOUR: 'hour', MINUTE: 'minute', SECOND: 'second' }}
     */
    static TIME_MODES = Object.freeze({
        HOUR: 'hour',
        MINUTE: 'minute',
        SECOND: 'second'
    });

    // =========================================================================
    // Constantes privées
    // =========================================================================

    static #MONTHS_FULL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    static #MONTHS_SHORT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
    static #WEEK_DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #type = NDateTimePanel.TYPES.DATETIME;
    #dateMode = NDateTimePanel.DATE_MODES.DAY;
    #timeMode = NDateTimePanel.TIME_MODES.HOUR;

    #currentDate = new Date();
    #selectedDate = null;
    #selectedTime = null;

    #dateSection = null;
    #prevButton = null;
    #dateDisplay = null;
    #nextButton = null;
    #dateGrid = null;

    #timeSection = null;
    #hourLabel = null;
    #minuteLabel = null;
    #secondLabel = null;
    #timeDisplay = null;
    #timeGrid = null;

    #staticCleanupFns = [];
    #dateGridCleanupFns = [];
    #timeGridCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NDateTimePanel`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Sélecteur de date seule</caption>
     * const picker = NDateTimePanel.create({ type: 'date', value: '2026-05-15' });
     *
     * @example <caption>Exemple 2 : Sélecteur d'heure seule</caption>
     * const picker = NDateTimePanel.create({ type: 'time', value: '09:45:00' });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le panneau date/heure, construit ses grilles et applique la valeur initiale.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @param {'date'|'time'|'datetime'} [options.type='datetime'] - Section(s) affichée(s).
     * @param {Date|string|null} [options.value] - Valeur initiale (date, heure ou date-heure).
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomDateTimePanel extends NDateTimePanel {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-datetime');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const picker = NDateTimePanel.create({ type: 'datetime', value: '2026-05-15 14:30:00' });
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            type = NDateTimePanel.TYPES.DATETIME,
            value = null,
            ...tagOpts
        } = opts;

        super.init({ tagName: 'div', ...tagOpts });

        this.addClass('n-datetimepanel');
        this.#buildDom();
        this.setType(type);

        if (value !== null && value !== undefined) {
            this.setValue(value);
        } else {
            this.updateDisplay();
        }
    }

    // =========================================================================
    // Construction interne
    // =========================================================================

    /**
     * Construit les sections Date et Heure du panneau.
     * @private
     */
    #buildDom() {
        this.#buildDateSection();
        this.#buildTimeSection();
    }

    /**
     * Construit la section calendrier.
     * @private
     */
    #buildDateSection() {
        this.#dateSection = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__date']
        });
        this.append(this.#dateSection);

        const header = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__date-header']
        });
        this.#dateSection.append(header);

        this.#prevButton = NButton.create({
            classes: ['n-datetimepanel__nav-btn', 'n-datetimepanel__prev-btn'],
            text: '◀',
            attrs: { 'aria-label': 'Précédent' }
        });
        header.append(this.#prevButton);
        const onPrev = () => this.onPrevClick();
        this.#prevButton.on('click', onPrev);
        this.#staticCleanupFns.push(() => this.#prevButton?.off('click', onPrev));

        this.#dateDisplay = NButton.create({
            classes: ['n-datetimepanel__date-display']
        });
        header.append(this.#dateDisplay);
        const onDisplay = () => this.onDateDisplayClick();
        this.#dateDisplay.on('click', onDisplay);
        this.#staticCleanupFns.push(() => this.#dateDisplay?.off('click', onDisplay));

        this.#nextButton = NButton.create({
            classes: ['n-datetimepanel__nav-btn', 'n-datetimepanel__next-btn'],
            text: '▶',
            attrs: { 'aria-label': 'Suivant' }
        });
        header.append(this.#nextButton);
        const onNext = () => this.onNextClick();
        this.#nextButton.on('click', onNext);
        this.#staticCleanupFns.push(() => this.#nextButton?.off('click', onNext));

        this.#dateGrid = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__date-grid']
        });
        this.#dateSection.append(this.#dateGrid);
    }

    /**
     * Construit la section horaire.
     * @private
     */
    #buildTimeSection() {
        this.#timeSection = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__time']
        });
        this.append(this.#timeSection);

        const header = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__time-header']
        });
        this.#timeSection.append(header);

        const labelsContainer = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__time-labels']
        });
        header.append(labelsContainer);

        this.#hourLabel = NButton.create({
            classes: ['n-datetimepanel__time-label']
        });
        labelsContainer.append(this.#hourLabel);
        const onHourLabel = () => this.onLabelClick(NDateTimePanel.TIME_MODES.HOUR);
        this.#hourLabel.on('click', onHourLabel);
        this.#staticCleanupFns.push(() => this.#hourLabel?.off('click', onHourLabel));

        this.#minuteLabel = NButton.create({
            classes: ['n-datetimepanel__time-label']
        });
        labelsContainer.append(this.#minuteLabel);
        const onMinuteLabel = () => this.onLabelClick(NDateTimePanel.TIME_MODES.MINUTE);
        this.#minuteLabel.on('click', onMinuteLabel);
        this.#staticCleanupFns.push(() => this.#minuteLabel?.off('click', onMinuteLabel));

        this.#secondLabel = NButton.create({
            classes: ['n-datetimepanel__time-label']
        });
        labelsContainer.append(this.#secondLabel);
        const onSecondLabel = () => this.onLabelClick(NDateTimePanel.TIME_MODES.SECOND);
        this.#secondLabel.on('click', onSecondLabel);
        this.#staticCleanupFns.push(() => this.#secondLabel?.off('click', onSecondLabel));

        this.#timeDisplay = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__time-display'],
            text: '--:--:--'
        });
        header.append(this.#timeDisplay);

        this.#timeGrid = NTag.create({
            tagName: 'div',
            classes: ['n-datetimepanel__time-grid']
        });
        this.#timeSection.append(this.#timeGrid);
    }

    /**
     * Vide les écouteurs et éléments d'une grille dynamique.
     * @param {NTag|null} grid
     * @param {Function[]} cleanupList
     * @private
     */
    #clearGrid(grid, cleanupList) {
        for (const fn of cleanupList) {
            fn();
        }
        cleanupList.length = 0;
        grid?.empty(true);
    }

    // =========================================================================
    // Méthodes publiques — Type d'affichage
    // =========================================================================

    /**
     * Définit les sections affichées (`'date'`, `'time'` ou `'datetime'`).
     *
     * @param {'date'|'time'|'datetime'} type - Type d'affichage souhaité.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher uniquement la date</caption>
     * picker.setType(NDateTimePanel.TYPES.DATE);
     *
     * @example <caption>Exemple 2 : Afficher date et heure</caption>
     * picker.setType('datetime');
     */
    setType(type) {
        const valid = Object.values(NDateTimePanel.TYPES).includes(type)
            ? type
            : NDateTimePanel.TYPES.DATETIME;
        this.#type = valid;

        this.removeClass('n-datetimepanel--date', 'n-datetimepanel--time', 'n-datetimepanel--datetime');
        this.addClass(`n-datetimepanel--${valid}`);

        if (valid === NDateTimePanel.TYPES.DATE) {
            this.#dateSection?.show();
            this.#timeSection?.hide();
        } else if (valid === NDateTimePanel.TYPES.TIME) {
            this.#dateSection?.hide();
            this.#timeSection?.show();
        } else {
            this.#dateSection?.show();
            this.#timeSection?.show();
        }

        return this;
    }

    /**
     * Retourne le type d'affichage actif (`'date'`, `'time'` ou `'datetime'`).
     *
     * @returns {'date'|'time'|'datetime'}
     *
     * @example <caption>Exemple 1 : Lire le type actif</caption>
     * console.log(picker.getType());
     *
     * @example <caption>Exemple 2 : Vérifier après setType</caption>
     * picker.setType('time');
     * console.log(picker.getType()); // 'time'
     */
    getType() {
        return this.#type;
    }

    /**
     * Retourne le conteneur de la section date.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à la section date</caption>
     * const dateSection = picker.getDateSectionTag();
     *
     * @example <caption>Exemple 2 : Vérifier sa visibilité</caption>
     * console.log(picker.getDateSectionTag()?.isShow());
     */
    getDateSectionTag() {
        return this.#dateSection;
    }

    /**
     * Retourne le conteneur de la section heure.
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder à la section heure</caption>
     * const timeSection = picker.getTimeSectionTag();
     *
     * @example <caption>Exemple 2 : Vérifier sa visibilité</caption>
     * console.log(picker.getTimeSectionTag()?.isShow());
     */
    getTimeSectionTag() {
        return this.#timeSection;
    }

    // =========================================================================
    // Méthodes publiques — Navigation & Sélection Date
    // =========================================================================

    /**
     * Recule la vue calendrier courante (mois, année ou plage de 12 ans).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mois précédent</caption>
     * picker.onPrevClick();
     *
     * @example <caption>Exemple 2 : Double recul</caption>
     * picker.onPrevClick().onPrevClick();
     */
    onPrevClick() {
        if (this.#dateMode === NDateTimePanel.DATE_MODES.DAY) {
            this.#currentDate = new Date(this.#currentDate.getFullYear(), this.#currentDate.getMonth() - 1, 1);
        } else if (this.#dateMode === NDateTimePanel.DATE_MODES.MONTH) {
            this.#currentDate = new Date(this.#currentDate.getFullYear() - 1, this.#currentDate.getMonth(), 1);
        } else {
            this.#currentDate = new Date(this.#currentDate.getFullYear() - 12, this.#currentDate.getMonth(), 1);
        }
        return this.updateDateDisplay();
    }

    /**
     * Avance la vue calendrier courante (mois, année ou plage de 12 ans).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mois suivant</caption>
     * picker.onNextClick();
     *
     * @example <caption>Exemple 2 : Double avance</caption>
     * picker.onNextClick().onNextClick();
     */
    onNextClick() {
        if (this.#dateMode === NDateTimePanel.DATE_MODES.DAY) {
            this.#currentDate = new Date(this.#currentDate.getFullYear(), this.#currentDate.getMonth() + 1, 1);
        } else if (this.#dateMode === NDateTimePanel.DATE_MODES.MONTH) {
            this.#currentDate = new Date(this.#currentDate.getFullYear() + 1, this.#currentDate.getMonth(), 1);
        } else {
            this.#currentDate = new Date(this.#currentDate.getFullYear() + 12, this.#currentDate.getMonth(), 1);
        }
        return this.updateDateDisplay();
    }

    /**
     * Bascule cycliquement le mode du calendrier (`day` -> `month` -> `year` -> `day`).
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Passer de jour à mois</caption>
     * picker.onDateDisplayClick();
     *
     * @example <caption>Exemple 2 : Passer jusqu'aux années</caption>
     * picker.onDateDisplayClick().onDateDisplayClick();
     */
    onDateDisplayClick() {
        if (this.#dateMode === NDateTimePanel.DATE_MODES.DAY) {
            this.#dateMode = NDateTimePanel.DATE_MODES.MONTH;
        } else if (this.#dateMode === NDateTimePanel.DATE_MODES.MONTH) {
            this.#dateMode = NDateTimePanel.DATE_MODES.YEAR;
        } else {
            this.#dateMode = NDateTimePanel.DATE_MODES.DAY;
        }
        return this.updateDateDisplay();
    }

    /**
     * Sélectionne un jour du mois affiché et émet `dateselect` puis `change`.
     *
     * @param {number} day - Numéro du jour (`1..31`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner le 15 du mois</caption>
     * picker.onDayClick(15);
     *
     * @example <caption>Exemple 2 : Lire la date après sélection</caption>
     * console.log(picker.onDayClick(1).getDateValue());
     */
    onDayClick(day) {
        this.#selectedDate = new Date(this.#currentDate.getFullYear(), this.#currentDate.getMonth(), day);
        this.updateDateDisplay();
        const dateStr = this.formatDate(this.#selectedDate);
        this.emit('dateselect', { panel: this, date: dateStr, value: this.getValue() });
        this.emit('change', { panel: this, value: this.getValue(), date: dateStr, time: this.getTimeValue() });
        return this;
    }

    /**
     * Sélectionne un mois et revient à la vue des jours.
     *
     * @param {number} month - Index du mois (`0..11`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Aller au mois de janvier</caption>
     * picker.onMonthClick(0);
     *
     * @example <caption>Exemple 2 : Aller au mois de décembre</caption>
     * picker.onMonthClick(11);
     */
    onMonthClick(month) {
        this.#currentDate = new Date(this.#currentDate.getFullYear(), month, 1);
        this.#dateMode = NDateTimePanel.DATE_MODES.DAY;
        return this.updateDateDisplay();
    }

    /**
     * Sélectionne une année et passe à la vue des mois.
     *
     * @param {number} year - Année cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Choisir 2030</caption>
     * picker.onYearClick(2030);
     *
     * @example <caption>Exemple 2 : Choisir 2025 puis janvier</caption>
     * picker.onYearClick(2025).onMonthClick(0);
     */
    onYearClick(year) {
        this.#currentDate = new Date(year, this.#currentDate.getMonth(), 1);
        this.#dateMode = NDateTimePanel.DATE_MODES.MONTH;
        return this.updateDateDisplay();
    }

    /**
     * Met à jour l'en-tête et la grille de la section date.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir le calendrier</caption>
     * picker.updateDateDisplay();
     *
     * @example <caption>Exemple 2 : Chaîner avec l'heure</caption>
     * picker.updateDateDisplay().updateTimeDisplay();
     */
    updateDateDisplay() {
        if (this.#dateMode === NDateTimePanel.DATE_MODES.DAY) {
            this.#dateDisplay?.setText(`${NDateTimePanel.#MONTHS_FULL[this.#currentDate.getMonth()]} ${this.#currentDate.getFullYear()}`);
        } else if (this.#dateMode === NDateTimePanel.DATE_MODES.MONTH) {
            this.#dateDisplay?.setText(String(this.#currentDate.getFullYear()));
        } else {
            const startYear = Math.floor(this.#currentDate.getFullYear() / 12) * 12;
            this.#dateDisplay?.setText(`${startYear} - ${startYear + 11}`);
        }

        this.#clearGrid(this.#dateGrid, this.#dateGridCleanupFns);
        this.#dateGrid?.removeClass('n-datetimepanel__date-grid--days', 'n-datetimepanel__date-grid--months', 'n-datetimepanel__date-grid--years');

        if (this.#dateMode === NDateTimePanel.DATE_MODES.DAY) {
            this.#dateGrid?.addClass('n-datetimepanel__date-grid--days');
            this.#renderDaysGrid();
        } else if (this.#dateMode === NDateTimePanel.DATE_MODES.MONTH) {
            this.#dateGrid?.addClass('n-datetimepanel__date-grid--months');
            this.#renderMonthsGrid();
        } else {
            this.#dateGrid?.addClass('n-datetimepanel__date-grid--years');
            this.#renderYearsGrid();
        }

        return this;
    }

    /**
     * Remplit la grille des jours du mois courant.
     * @private
     */
    #renderDaysGrid() {
        for (const dayName of NDateTimePanel.#WEEK_DAYS) {
            const dayHeader = NTag.create({
                tagName: 'div',
                classes: ['n-datetimepanel__day-header'],
                text: dayName
            });
            this.#dateGrid?.append(dayHeader);
        }

        const year = this.#currentDate.getFullYear();
        const month = this.#currentDate.getMonth();
        const firstDayOfWeek = new Date(year, month, 1).getDay();
        const numberOfDays = NDate.daysInMonth(year, month + 1) ?? 30;
        const today = new Date();

        for (let i = 0; i < firstDayOfWeek; i++) {
            this.#dateGrid?.append(NTag.create({
                tagName: 'div',
                classes: ['n-datetimepanel__cell', 'n-datetimepanel__cell--empty']
            }));
        }

        for (let day = 1; day <= numberOfDays; day++) {
            const btn = NButton.create({
                classes: ['n-datetimepanel__cell', 'n-datetimepanel__day-cell'],
                text: String(day)
            });

            if (year === today.getFullYear() && month === today.getMonth() && day === today.getDate()) {
                btn.addClass('n-datetimepanel__cell--today');
            }
            if (
                this.#selectedDate &&
                year === this.#selectedDate.getFullYear() &&
                month === this.#selectedDate.getMonth() &&
                day === this.#selectedDate.getDate()
            ) {
                btn.addClass('n-datetimepanel__cell--selected');
            }

            const onClick = () => this.onDayClick(day);
            btn.on('click', onClick);
            this.#dateGridCleanupFns.push(() => btn.off('click', onClick));
            this.#dateGrid?.append(btn);
        }
    }

    /**
     * Remplit la grille des 12 mois.
     * @private
     */
    #renderMonthsGrid() {
        const year = this.#currentDate.getFullYear();
        const today = new Date();

        NDateTimePanel.#MONTHS_SHORT.forEach((label, monthIndex) => {
            const btn = NButton.create({
                classes: ['n-datetimepanel__cell', 'n-datetimepanel__month-cell'],
                text: label
            });

            if (year === today.getFullYear() && monthIndex === today.getMonth()) {
                btn.addClass('n-datetimepanel__cell--today');
            }
            if (
                this.#selectedDate &&
                year === this.#selectedDate.getFullYear() &&
                monthIndex === this.#selectedDate.getMonth()
            ) {
                btn.addClass('n-datetimepanel__cell--selected');
            }

            const onClick = () => this.onMonthClick(monthIndex);
            btn.on('click', onClick);
            this.#dateGridCleanupFns.push(() => btn.off('click', onClick));
            this.#dateGrid?.append(btn);
        });
    }

    /**
     * Remplit la grille de 12 années.
     * @private
     */
    #renderYearsGrid() {
        const startYear = Math.floor(this.#currentDate.getFullYear() / 12) * 12;
        const today = new Date();

        for (let i = 0; i < 12; i++) {
            const targetYear = startYear + i;
            const btn = NButton.create({
                classes: ['n-datetimepanel__cell', 'n-datetimepanel__year-cell'],
                text: String(targetYear)
            });

            if (targetYear === today.getFullYear()) {
                btn.addClass('n-datetimepanel__cell--today');
            }
            if (this.#selectedDate && targetYear === this.#selectedDate.getFullYear()) {
                btn.addClass('n-datetimepanel__cell--selected');
            }

            const onClick = () => this.onYearClick(targetYear);
            btn.on('click', onClick);
            this.#dateGridCleanupFns.push(() => btn.off('click', onClick));
            this.#dateGrid?.append(btn);
        }
    }

    // =========================================================================
    // Méthodes publiques — Navigation & Sélection Heure
    // =========================================================================

    /**
     * Active le sous-mode horaire (`'hour'`, `'minute'` ou `'second'`).
     *
     * @param {'hour'|'minute'|'second'} mode - Sous-mode cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher la grille des minutes</caption>
     * picker.onLabelClick('minute');
     *
     * @example <caption>Exemple 2 : Afficher la grille des secondes</caption>
     * picker.onLabelClick(NDateTimePanel.TIME_MODES.SECOND);
     */
    onLabelClick(mode) {
        if (Object.values(NDateTimePanel.TIME_MODES).includes(mode)) {
            this.#timeMode = mode;
        }
        return this.updateTimeDisplay();
    }

    /**
     * Sélectionne une heure, bascule sur les minutes et émet `timeselect` et `change`.
     *
     * @param {number} hour - Heure (`0..23`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner 14h</caption>
     * picker.onHourClick(14);
     *
     * @example <caption>Exemple 2 : Sélectionner 9h puis 30m</caption>
     * picker.onHourClick(9).onMinuteClick(30);
     */
    onHourClick(hour) {
        if (!this.#selectedTime) {
            this.#selectedTime = new Date(0, 0, 0, 0, 0, 0);
        }
        this.#selectedTime.setHours(hour);
        this.#timeMode = NDateTimePanel.TIME_MODES.MINUTE;
        this.updateTimeDisplay();
        const timeStr = this.formatTime(this.#selectedTime);
        this.emit('timeselect', { panel: this, time: timeStr, value: this.getValue() });
        this.emit('change', { panel: this, value: this.getValue(), date: this.getDateValue(), time: timeStr });
        return this;
    }

    /**
     * Sélectionne une minute, passe aux secondes (sauf `keepMode = true`) et émet `timeselect` et `change`.
     *
     * @param {number} minute - Minute cible.
     * @param {boolean} [keepMode=false] - Conserve la grille des minutes si `true`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner 30 minutes</caption>
     * picker.onMinuteClick(30);
     *
     * @example <caption>Exemple 2 : Ajuster d'une minute sans changer de vue</caption>
     * picker.onMinuteClick(31, true);
     */
    onMinuteClick(minute, keepMode = false) {
        if (!this.#selectedTime) {
            this.#selectedTime = new Date(0, 0, 0, 0, 0, 0);
        }
        this.#selectedTime.setMinutes(minute);
        if (!keepMode) {
            this.#timeMode = NDateTimePanel.TIME_MODES.SECOND;
        }
        this.updateTimeDisplay();
        const timeStr = this.formatTime(this.#selectedTime);
        this.emit('timeselect', { panel: this, time: timeStr, value: this.getValue() });
        this.emit('change', { panel: this, value: this.getValue(), date: this.getDateValue(), time: timeStr });
        return this;
    }

    /**
     * Sélectionne une seconde, revient aux heures (sauf `keepMode = true`) et émet `timeselect` et `change`.
     *
     * @param {number} second - Seconde cible.
     * @param {boolean} [keepMode=false] - Conserve la grille des secondes si `true`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner 45 secondes</caption>
     * picker.onSecondClick(45);
     *
     * @example <caption>Exemple 2 : Ajuster d'une seconde sans changer de vue</caption>
     * picker.onSecondClick(46, true);
     */
    onSecondClick(second, keepMode = false) {
        if (!this.#selectedTime) {
            this.#selectedTime = new Date(0, 0, 0, 0, 0, 0);
        }
        this.#selectedTime.setSeconds(second);
        if (!keepMode) {
            this.#timeMode = NDateTimePanel.TIME_MODES.HOUR;
        }
        this.updateTimeDisplay();
        const timeStr = this.formatTime(this.#selectedTime);
        this.emit('timeselect', { panel: this, time: timeStr, value: this.getValue() });
        this.emit('change', { panel: this, value: this.getValue(), date: this.getDateValue(), time: timeStr });
        return this;
    }

    /**
     * Met à jour l'en-tête et la grille de la section heure.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir la section heure</caption>
     * picker.updateTimeDisplay();
     *
     * @example <caption>Exemple 2 : Chaîner avec la date</caption>
     * picker.updateTimeDisplay().updateDateDisplay();
     */
    updateTimeDisplay() {
        this.#hourLabel?.removeClass('n-datetimepanel__time-label--active');
        this.#minuteLabel?.removeClass('n-datetimepanel__time-label--active');
        this.#secondLabel?.removeClass('n-datetimepanel__time-label--active');

        if (this.#timeMode === NDateTimePanel.TIME_MODES.HOUR) {
            this.#hourLabel?.addClass('n-datetimepanel__time-label--active').setText('Heures');
        } else {
            this.#hourLabel?.setText(
                this.#selectedTime ? NStr.padStart(String(this.#selectedTime.getHours()), 2, '0') : '00'
            );
        }

        if (this.#timeMode === NDateTimePanel.TIME_MODES.MINUTE) {
            this.#minuteLabel?.addClass('n-datetimepanel__time-label--active').setText('Minutes');
        } else {
            this.#minuteLabel?.setText(
                this.#selectedTime ? NStr.padStart(String(this.#selectedTime.getMinutes()), 2, '0') : '00'
            );
        }

        if (this.#timeMode === NDateTimePanel.TIME_MODES.SECOND) {
            this.#secondLabel?.addClass('n-datetimepanel__time-label--active').setText('Secondes');
        } else {
            this.#secondLabel?.setText(
                this.#selectedTime ? NStr.padStart(String(this.#selectedTime.getSeconds()), 2, '0') : '00'
            );
        }

        this.#timeDisplay?.setText(this.#selectedTime ? this.formatTime(this.#selectedTime) : '--:--:--');

        this.#clearGrid(this.#timeGrid, this.#timeGridCleanupFns);
        this.#timeGrid?.removeClass('n-datetimepanel__time-grid--hours', 'n-datetimepanel__time-grid--minutes', 'n-datetimepanel__time-grid--seconds');

        if (this.#timeMode === NDateTimePanel.TIME_MODES.HOUR) {
            this.#timeGrid?.addClass('n-datetimepanel__time-grid--hours');
            this.#renderHoursGrid();
        } else if (this.#timeMode === NDateTimePanel.TIME_MODES.MINUTE) {
            this.#timeGrid?.addClass('n-datetimepanel__time-grid--minutes');
            this.#renderMinutesOrSecondsGrid('minute');
        } else {
            this.#timeGrid?.addClass('n-datetimepanel__time-grid--seconds');
            this.#renderMinutesOrSecondsGrid('second');
        }

        return this;
    }

    /**
     * Remplit la grille des 24 heures.
     * @private
     */
    #renderHoursGrid() {
        const now = new Date();
        for (let hour = 0; hour < 24; hour++) {
            const btn = NButton.create({
                classes: ['n-datetimepanel__cell', 'n-datetimepanel__hour-cell'],
                text: NStr.padStart(String(hour), 2, '0')
            });

            if (!this.#selectedTime && hour === now.getHours()) {
                btn.addClass('n-datetimepanel__cell--now');
            }
            if (this.#selectedTime && hour === this.#selectedTime.getHours()) {
                btn.addClass('n-datetimepanel__cell--selected');
            }

            const onClick = () => this.onHourClick(hour);
            btn.on('click', onClick);
            this.#timeGridCleanupFns.push(() => btn.off('click', onClick));
            this.#timeGrid?.append(btn);
        }
    }

    /**
     * Remplit la grille des minutes ou secondes (par pas de 5 + boutons `-1` / `+1`).
     * @param {'minute'|'second'} kind
     * @private
     */
    #renderMinutesOrSecondsGrid(kind) {
        const now = new Date();
        const isMinute = kind === 'minute';

        for (let val = 0; val < 60; val += 5) {
            const btn = NButton.create({
                classes: ['n-datetimepanel__cell', isMinute ? 'n-datetimepanel__minute-cell' : 'n-datetimepanel__second-cell'],
                text: NStr.padStart(String(val), 2, '0')
            });

            const nowVal = isMinute ? now.getMinutes() : now.getSeconds();
            const selVal = this.#selectedTime
                ? (isMinute ? this.#selectedTime.getMinutes() : this.#selectedTime.getSeconds())
                : null;

            if (!this.#selectedTime && val === nowVal) {
                btn.addClass('n-datetimepanel__cell--now');
            }
            if (selVal !== null && val === selVal) {
                btn.addClass('n-datetimepanel__cell--selected');
            }

            const onClick = () => (isMinute ? this.onMinuteClick(val) : this.onSecondClick(val));
            btn.on('click', onClick);
            this.#timeGridCleanupFns.push(() => btn.off('click', onClick));
            this.#timeGrid?.append(btn);
        }

        const minusBtn = NButton.create({
            classes: ['n-datetimepanel__cell', 'n-datetimepanel__step-cell'],
            text: '-1'
        });
        const onMinus = () => {
            if (!this.#selectedTime) {
                this.#selectedTime = new Date(0, 0, 0, 0, 0, 0);
            }
            if (isMinute) {
                this.onMinuteClick(this.#selectedTime.getMinutes() - 1, true);
            } else {
                this.onSecondClick(this.#selectedTime.getSeconds() - 1, true);
            }
        };
        minusBtn.on('click', onMinus);
        this.#timeGridCleanupFns.push(() => minusBtn.off('click', onMinus));
        this.#timeGrid?.append(minusBtn);

        const plusBtn = NButton.create({
            classes: ['n-datetimepanel__cell', 'n-datetimepanel__step-cell'],
            text: '+1'
        });
        const onPlus = () => {
            if (!this.#selectedTime) {
                this.#selectedTime = new Date(0, 0, 0, 0, 0, 0);
            }
            if (isMinute) {
                this.onMinuteClick(this.#selectedTime.getMinutes() + 1, true);
            } else {
                this.onSecondClick(this.#selectedTime.getSeconds() + 1, true);
            }
        };
        plusBtn.on('click', onPlus);
        this.#timeGridCleanupFns.push(() => plusBtn.off('click', onPlus));
        this.#timeGrid?.append(plusBtn);
    }

    // =========================================================================
    // Méthodes publiques — Formatage & Valeurs
    // =========================================================================

    /**
     * Met à jour simultanément l'affichage date et heure.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Rafraîchir tout le panneau</caption>
     * picker.updateDisplay();
     *
     * @example <caption>Exemple 2 : Après changement de valeur</caption>
     * picker.setType('datetime').updateDisplay();
     */
    updateDisplay() {
        return this.updateDateDisplay().updateTimeDisplay();
    }

    /**
     * Formate une date en `YYYY-MM-DD`.
     *
     * @param {Date|string|number} date - Date à formater.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Formater un objet Date</caption>
     * console.log(picker.formatDate(new Date(2026, 4, 15))); // '2026-05-15'
     *
     * @example <caption>Exemple 2 : Formater une chaîne ISO</caption>
     * console.log(picker.formatDate('2026-12-31')); // '2026-12-31'
     */
    formatDate(date) {
        return NDate.format(date, 'YYYY-MM-DD');
    }

    /**
     * Formate une heure en `HH:mm:ss`.
     *
     * @param {Date|string|number} date - Heure à formater.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Formater un objet Date</caption>
     * console.log(picker.formatTime(new Date(2026, 0, 1, 14, 5, 9))); // '14:05:09'
     *
     * @example <caption>Exemple 2 : Formater une date complète</caption>
     * console.log(picker.formatTime('2026-05-15 08:30:00')); // '08:30:00'
     */
    formatTime(date) {
        return NDate.format(date, 'HH:mm:ss');
    }

    /**
     * Définit la valeur sélectionnée (date, heure ou date-heure complète).
     *
     * @param {Date|string|null} value - Valeur cible (`'YYYY-MM-DD'`, `'HH:mm:ss'`, `'YYYY-MM-DD HH:mm:ss'`, `Date` ou `null`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir une date et heure complète</caption>
     * picker.setValue('2026-12-31 23:59:00');
     *
     * @example <caption>Exemple 2 : Définir une heure seule</caption>
     * picker.setType('time').setValue('14:30:00');
     */
    setValue(value) {
        if (value === null || value === undefined || (NStr.isString(value) && NStr.isEmpty(NStr.trim(value)))) {
            this.#selectedDate = null;
            this.#selectedTime = null;
            return this.updateDisplay();
        }

        if (NStr.isString(value)) {
            const trimmed = NStr.trim(value);
            const timeOnlyMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
            if (timeOnlyMatch) {
                const timeDate = new Date();
                timeDate.setHours(Number(timeOnlyMatch[1]) || 0, Number(timeOnlyMatch[2]) || 0, Number(timeOnlyMatch[3]) || 0, 0);
                this.#selectedTime = timeDate;
                return this.updateDisplay();
            }

            const parsed = NDate.toDate(trimmed);
            if (parsed) {
                this.#selectedDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
                this.#currentDate = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
                if (NStr.contains(trimmed, ':')) {
                    this.#selectedTime = new Date(parsed.getTime());
                }
            }
            return this.updateDisplay();
        }

        const parsed = NDate.toDate(value);
        if (parsed) {
            this.#selectedDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
            this.#currentDate = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
            this.#selectedTime = new Date(parsed.getTime());
        }
        return this.updateDisplay();
    }

    /**
     * Retourne la date sélectionnée au format `YYYY-MM-DD`, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire la date sélectionnée</caption>
     * console.log(picker.getDateValue());
     *
     * @example <caption>Exemple 2 : Après setValue</caption>
     * picker.setValue('2026-06-01 10:00:00');
     * console.log(picker.getDateValue()); // '2026-06-01'
     */
    getDateValue() {
        return this.#selectedDate ? this.formatDate(this.#selectedDate) : null;
    }

    /**
     * Retourne l'heure sélectionnée au format `HH:mm:ss`, ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire l'heure sélectionnée</caption>
     * console.log(picker.getTimeValue());
     *
     * @example <caption>Exemple 2 : Après setValue</caption>
     * picker.setValue('14:30:00');
     * console.log(picker.getTimeValue()); // '14:30:00'
     */
    getTimeValue() {
        return this.#selectedTime ? this.formatTime(this.#selectedTime) : null;
    }

    /**
     * Retourne la valeur globale formatée selon le `type` actif (`YYYY-MM-DD`, `HH:mm:ss` ou `YYYY-MM-DD HH:mm:ss`), ou `null`.
     *
     * @returns {string|null}
     *
     * @example <caption>Exemple 1 : Lire en mode datetime</caption>
     * picker.setValue('2026-06-01 14:30:00');
     * console.log(picker.getValue()); // '2026-06-01 14:30:00'
     *
     * @example <caption>Exemple 2 : Lire en mode date</caption>
     * picker.setType('date').setValue('2026-06-01');
     * console.log(picker.getValue()); // '2026-06-01'
     */
    getValue() {
        if (this.#type === NDateTimePanel.TYPES.DATE) {
            return this.getDateValue();
        }
        if (this.#type === NDateTimePanel.TYPES.TIME) {
            return this.getTimeValue();
        }
        if (!this.#selectedDate && !this.#selectedTime) {
            return null;
        }
        const dateBase = this.#selectedDate || new Date();
        const timeBase = this.#selectedTime || new Date(0, 0, 0, 0, 0, 0);
        const combined = new Date(
            dateBase.getFullYear(),
            dateBase.getMonth(),
            dateBase.getDate(),
            timeBase.getHours(),
            timeBase.getMinutes(),
            timeBase.getSeconds()
        );
        return NDate.format(combined, 'YYYY-MM-DD HH:mm:ss');
    }

    // =========================================================================
    // Méthodes publiques — Cycle de vie
    // =========================================================================

    /**
     * Nettoie tous les écouteurs et références internes puis détruit le panneau.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le panneau</caption>
     * picker.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * picker.destroy();
     */
    destroy() {
        for (const fn of this.#staticCleanupFns) {
            fn();
        }
        this.#staticCleanupFns = [];

        this.#clearGrid(this.#dateGrid, this.#dateGridCleanupFns);
        this.#clearGrid(this.#timeGrid, this.#timeGridCleanupFns);

        this.#dateSection = null;
        this.#prevButton = null;
        this.#dateDisplay = null;
        this.#nextButton = null;
        this.#dateGrid = null;
        this.#timeSection = null;
        this.#hourLabel = null;
        this.#minuteLabel = null;
        this.#secondLabel = null;
        this.#timeDisplay = null;
        this.#timeGrid = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance de `NDateTimePanel`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NDateTimePanel} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création date seule</caption>
     * const picker = NDateTimePanel.create({ type: 'date', value: '2026-05-15' });
     *
     * @example <caption>Exemple 2 : Création par défaut</caption>
     * const picker = NDateTimePanel.create();
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NDateTimePanel;
