/**
 * @file NInputNumber.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputNumber
 * @description Composant de saisie numérique complet héritant de `NInputText` avec pas (`step`), bornes (`min`/`max`) et boutons +/-.
 * @see NInputText
 * @see NButton
 */

import { NInputText } from './NInputText.js';

/**
 * @class NInputNumber
 * @extends NInputText
 * @classdesc Champ de saisie numérique structuré prenant en charge les bornes `min`/`max`, le pas d'incrément `step` et des boutons optionnels `+` / `-`.
 *
 * @see NInputText
 * @see NButton
 *
 * @example <caption>Exemple 1 : Champ quantité avec boutons + et -</caption>
 * const qty = NInputNumber.create({
 *     label: 'Quantité',
 *     min: 1,
 *     max: 10,
 *     step: 1,
 *     value: 1,
 *     lessButton: true,
 *     moreButton: true
 * });
 *
 * @example <caption>Exemple 2 : Champ montant décimal</caption>
 * const price = NInputNumber.create({ label: 'Prix', min: 0, step: 0.5 });
 */
export class NInputNumber extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #step = 1;
    #moreButtonTag = null;
    #lessButtonTag = null;
    #onMoreClickHandler = null;
    #onLessClickHandler = null;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputNumber`.
     *
     * @constructor
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {number} [options.step=1] - Pas d'incrémentation/décrémentation.
    /**
     * Crée une instance brute de `NInputNumber` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation bornée</caption>
     * const age = NInputNumber.create({ label: 'Âge', min: 0, max: 120 });
     *
     * @example <caption>Exemple 2 : Instanciation avec boutons d'incrément</caption>
     * const count = NInputNumber.create({ step: 5, moreButton: true, lessButton: true });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ numérique, son pas et ses boutons `+` / `-`.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {number} [options.step=1] - Pas d'incrémentation/décrémentation.
     * @param {number|null} [options.min=null] - Valeur minimale autorisée.
     * @param {number|null} [options.max=null] - Valeur maximale autorisée.
     * @param {boolean} [options.moreButton=false] - Affiche le bouton `+`.
     * @param {boolean} [options.lessButton=false] - Affiche le bouton `-`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const count = NInputNumber.create({ label: 'Quantité' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputNumber extends NInputNumber {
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
            step = 1,
            min = null,
            max = null,
            moreButton = false,
            lessButton = false,
            ...textOpts
        } = opts;

        super.init({
            ...textOpts,
            ...(min !== null && min !== undefined ? { minValue: min } : {}),
            ...(max !== null && max !== undefined ? { maxValue: max } : {})
        });

        this.addClass('n-inputnumber');
        this.getInputTag()?.setAttr('type', 'number');
        this.setStep(step);

        if (lessButton) {
            this.enableLessButton(true);
        }
        if (moreButton) {
            this.enableMoreButton(true);
        }
    }

    // =========================================================================
    // Méthodes publiques — Boutons + / -
    // =========================================================================

    /**
     * Active ou supprime le bouton d'incrémentation (`+`).
     *
     * @param {boolean} [enabled=true] - `true` pour créer le bouton, `false` pour le supprimer.
     * @param {number} [index=-1] - Position d'insertion dans la zone de saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton +</caption>
     * inputNum.enableMoreButton(true);
     *
     * @example <caption>Exemple 2 : Supprimer le bouton +</caption>
     * inputNum.enableMoreButton(false);
     */
    enableMoreButton(enabled = true, index = -1) {
        if (enabled) {
            if (!this.#moreButtonTag) {
                const button = this.addInputButton({
                    classes: ['n-inputnumber__btn', 'n-inputnumber__btn--more'],
                    text: '+',
                    attrs: { 'aria-label': 'Augmenter' }
                }, index);
                this.#onMoreClickHandler = (e) => {
                    if (this.isEnabled()) {
                        this.onMoreButtonClick(e);
                        this.requestFocus();
                    }
                };
                button.on('click', this.#onMoreClickHandler);
                this.#moreButtonTag = button;
            }
        } else if (this.#moreButtonTag) {
            if (this.#onMoreClickHandler) {
                this.#moreButtonTag.off('click', this.#onMoreClickHandler);
                this.#onMoreClickHandler = null;
            }
            this.#moreButtonTag.destroy();
            this.#moreButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton d'incrémentation (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton +</caption>
     * const btn = inputNum.getMoreButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * inputNum.getMoreButtonTag()?.setText('▲');
     */
    getMoreButtonTag() {
        return this.#moreButtonTag;
    }

    /**
     * Incrémente la valeur courante selon `step` sans dépasser `max`.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Incrémenter manuellement</caption>
     * inputNum.onMoreButtonClick();
     *
     * @example <caption>Exemple 2 : Incrémenter deux fois</caption>
     * inputNum.onMoreButtonClick().onMoreButtonClick();
     */
    onMoreButtonClick(event) {
        let val = this.getNumberValue();
        if (!Number.isFinite(val)) {
            val = 0;
        }
        const step = this.getStep();
        const max = this.getMax();
        const next = max !== null && val + step > max ? max : val + step;
        this.setValue(next);
        this.emit('increment', { input: this, value: next, event: event ?? null });
        return this;
    }

    /**
     * Active ou supprime le bouton de décrémentation (`-`).
     *
     * @param {boolean} [enabled=true] - `true` pour créer le bouton, `false` pour le supprimer.
     * @param {number} [index=-1] - Position d'insertion dans la zone de saisie.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton -</caption>
     * inputNum.enableLessButton(true);
     *
     * @example <caption>Exemple 2 : Supprimer le bouton -</caption>
     * inputNum.enableLessButton(false);
     */
    enableLessButton(enabled = true, index = -1) {
        if (enabled) {
            if (!this.#lessButtonTag) {
                const button = this.addInputButton({
                    classes: ['n-inputnumber__btn', 'n-inputnumber__btn--less'],
                    text: '−',
                    attrs: { 'aria-label': 'Diminuer' }
                }, index);
                this.#onLessClickHandler = (e) => {
                    if (this.isEnabled()) {
                        this.onLessButtonClick(e);
                        this.requestFocus();
                    }
                };
                button.on('click', this.#onLessClickHandler);
                this.#lessButtonTag = button;
            }
        } else if (this.#lessButtonTag) {
            if (this.#onLessClickHandler) {
                this.#lessButtonTag.off('click', this.#onLessClickHandler);
                this.#onLessClickHandler = null;
            }
            this.#lessButtonTag.destroy();
            this.#lessButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton de décrémentation (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton -</caption>
     * const btn = inputNum.getLessButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser son libellé</caption>
     * inputNum.getLessButtonTag()?.setText('▼');
     */
    getLessButtonTag() {
        return this.#lessButtonTag;
    }

    /**
     * Décrémente la valeur courante selon `step` sans descendre sous `min`.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Décrémenter manuellement</caption>
     * inputNum.onLessButtonClick();
     *
     * @example <caption>Exemple 2 : Décrémenter deux fois</caption>
     * inputNum.onLessButtonClick().onLessButtonClick();
     */
    onLessButtonClick(event) {
        let val = this.getNumberValue();
        if (!Number.isFinite(val)) {
            val = 0;
        }
        const step = this.getStep();
        const min = this.getMin();
        const next = min !== null && val - step < min ? min : val - step;
        this.setValue(next);
        this.emit('decrement', { input: this, value: next, event: event ?? null });
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Pas & Bornes
    // =========================================================================

    /**
     * Définit le pas d'incrémentation/décrémentation (`step`).
     *
     * @param {number} [step=1] - Pas numérique (> 0).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Pas décimal</caption>
     * inputNum.setStep(0.1);
     *
     * @example <caption>Exemple 2 : Pas entier</caption>
     * inputNum.setStep(5);
     */
    setStep(step = 1) {
        const numeric = Number(step);
        this.#step = Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
        this.getInputTag()?.setAttr('step', String(this.#step));
        return this;
    }

    /**
     * Retourne le pas configuré.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire le pas</caption>
     * console.log(inputNum.getStep());
     *
     * @example <caption>Exemple 2 : Vérifier après setStep</caption>
     * inputNum.setStep(2);
     * console.log(inputNum.getStep()); // 2
     */
    getStep() {
        return this.#step;
    }

    /**
     * Définit la borne maximale (`setMaxValue`).
     *
     * @param {number|null} max - Valeur maximale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir max à 100</caption>
     * inputNum.setMax(100);
     *
     * @example <caption>Exemple 2 : Retirer max</caption>
     * inputNum.setMax(null);
     */
    setMax(max) {
        return this.setMaxValue(max);
    }

    /**
     * Retourne la borne maximale (`getMaxValue`).
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire max</caption>
     * console.log(inputNum.getMax());
     *
     * @example <caption>Exemple 2 : Vérifier après setMax</caption>
     * inputNum.setMax(50);
     * console.log(inputNum.getMax()); // 50
     */
    getMax() {
        return this.getMaxValue();
    }

    /**
     * Définit la borne minimale (`setMinValue`).
     *
     * @param {number|null} min - Valeur minimale.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir min à 0</caption>
     * inputNum.setMin(0);
     *
     * @example <caption>Exemple 2 : Retirer min</caption>
     * inputNum.setMin(null);
     */
    setMin(min) {
        return this.setMinValue(min);
    }

    /**
     * Retourne la borne minimale (`getMinValue`).
     *
     * @returns {number|null}
     *
     * @example <caption>Exemple 1 : Lire min</caption>
     * console.log(inputNum.getMin());
     *
     * @example <caption>Exemple 2 : Vérifier après setMin</caption>
     * inputNum.setMin(1);
     * console.log(inputNum.getMin()); // 1
     */
    getMin() {
        return this.getMinValue();
    }

    /**
     * Nettoie les écouteurs des boutons +/- puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ numérique</caption>
     * inputNum.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * inputNum.destroy();
     */
    destroy() {
        if (this.#moreButtonTag && this.#onMoreClickHandler) {
            this.#moreButtonTag.off('click', this.#onMoreClickHandler);
        }
        if (this.#lessButtonTag && this.#onLessClickHandler) {
            this.#lessButtonTag.off('click', this.#onLessClickHandler);
        }
        this.#onMoreClickHandler = null;
        this.#onLessClickHandler = null;
        this.#moreButtonTag = null;
        this.#lessButtonTag = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputNumber`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputNumber} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const qty = NInputNumber.create({ label: 'Quantité', min: 1 });
     *
     * @example <caption>Exemple 2 : Création avec boutons</caption>
     * const qty = NInputNumber.create({ moreButton: true, lessButton: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputNumber;
