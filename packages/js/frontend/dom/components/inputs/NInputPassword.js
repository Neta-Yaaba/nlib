/**
 * @file NInputPassword.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputPassword
 * @description Composant de saisie de mot de passe héritant de `NInputText` avec bouton afficher/masquer et indicateur de robustesse.
 * @see NInputText
 * @see NButton
 */

import { NStr } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputPassword
 * @extends NInputText
 * @classdesc Champ mot de passe intégrant `<input type="password">`, un bouton de bascule de visibilité et un indicateur optionnel de force du mot de passe.
 *
 * @see NInputText
 * @see NButton
 *
 * @example <caption>Exemple 1 : Champ mot de passe avec indicateur de robustesse</caption>
 * const pwd = NInputPassword.create({
 *     label: 'Mot de passe',
 *     required: true,
 *     securityIndicator: true
 * });
 *
 * @example <caption>Exemple 2 : Basculer la visibilité du mot de passe</caption>
 * const pwd = NInputPassword.create({ label: 'Code secret' });
 * pwd.onEyeButtonClick();
 * console.log(pwd.getInputType()); // 'text'
 */
export class NInputPassword extends NInputText {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #eyeButtonTag = null;
    #onEyeClickHandler = null;
    #strengthZone = null;
    #strengthBar = null;
    #strengthText = null;
    #strengthTimer = null;
    #strengthDelay = 300;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputPassword`.
     *
     * @constructor
    /**
     * Crée une instance brute de `NInputPassword` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation simple</caption>
     * const pwd = NInputPassword.create({ label: 'Mot de passe' });
     *
     * @example <caption>Exemple 2 : Instanciation avec indicateur activé</caption>
     * const pwd = NInputPassword.create({
     *     label: 'Nouveau mot de passe',
     *     securityIndicator: true,
     *     minLength: 8
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ mot de passe, le bouton d'affichage et l'indicateur de robustesse.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {boolean} [options.securityIndicator=false] - Active l'indicateur de robustesse sous le champ.
     * @param {number} [options.strengthDelay=300] - Délai de temporisation (ms) avant rafraîchissement de l'indicateur.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const pwd = NInputPassword.create({ label: 'Mot de passe' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputPassword extends NInputPassword {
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
            securityIndicator = false,
            strengthDelay = 300,
            ...textOpts
        } = opts;

        super.init({
            inputType: 'password',
            ...textOpts
        });

        this.#strengthDelay = Number.isFinite(Number(strengthDelay)) && Number(strengthDelay) >= 0
            ? Number(strengthDelay)
            : 300;

        this.addClass('n-inputpassword');

        this.#eyeButtonTag = this.addInputButton({
            classes: ['n-inputpassword__eye'],
            text: '👁',
            attrs: {
                'aria-label': 'Afficher le mot de passe',
                'aria-pressed': 'false'
            }
        });

        if (this.isDisabled()) {
            this.#eyeButtonTag.setDisabled(true);
        }

        this.#onEyeClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onEyeButtonClick(e);
            }
        };
        this.#eyeButtonTag.on('click', this.#onEyeClickHandler);

        if (securityIndicator) {
            this.enableSecurityIndicator(true);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Met à jour immédiatement les classes CSS et le libellé de l'indicateur de force.
     * @private
     */
    #applySecurityIndicator() {
        if (!this.#strengthZone || !this.#strengthBar || !this.#strengthText) return;

        const value = this.getStringValue();
        const strength = this.calculatePasswordStrength();

        this.#strengthBar.removeClass(
            'n-inputpassword__strength-bar--weak',
            'n-inputpassword__strength-bar--medium',
            'n-inputpassword__strength-bar--strong',
            'n-inputpassword__strength-bar--verystrong'
        );

        if (value && strength <= 2) {
            this.#strengthBar.addClass('n-inputpassword__strength-bar--weak');
            this.#strengthText.setText('Faible');
        } else if (strength === 3) {
            this.#strengthBar.addClass('n-inputpassword__strength-bar--medium');
            this.#strengthText.setText('Moyen');
        } else if (strength === 4) {
            this.#strengthBar.addClass('n-inputpassword__strength-bar--strong');
            this.#strengthText.setText('Fort');
        } else if (strength >= 5) {
            this.#strengthBar.addClass('n-inputpassword__strength-bar--verystrong');
            this.#strengthText.setText('Très fort');
        } else {
            this.#strengthText.setText('');
        }

        if (value) {
            this.#strengthZone.show();
        } else {
            this.#strengthZone.hide();
        }
    }

    // =========================================================================
    // Méthodes publiques — Visibilité & Indicateur de force
    // =========================================================================

    /**
     * Retourne le bouton de bascule de visibilité du mot de passe (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton œil</caption>
     * const eyeBtn = pwd.getEyeButtonTag();
     *
     * @example <caption>Exemple 2 : Vérifier l'état aria-pressed</caption>
     * console.log(pwd.getEyeButtonTag()?.getAttr('aria-pressed'));
     */
    getEyeButtonTag() {
        return this.#eyeButtonTag;
    }

    /**
     * Bascule le type du champ entre `'password'` et `'text'` et redonne le focus au champ.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher le mot de passe</caption>
     * pwd.onEyeButtonClick();
     *
     * @example <caption>Exemple 2 : Afficher puis masquer</caption>
     * pwd.onEyeButtonClick().onEyeButtonClick();
     */
    onEyeButtonClick(event) {
        if (NStr.equals(this.getInputType(), 'password')) {
            this.setInputType('text');
            this.#eyeButtonTag?.addClass('n-inputpassword__eye--visible').setAttr('aria-pressed', 'true');
        } else {
            this.setInputType('password');
            this.#eyeButtonTag?.removeClass('n-inputpassword__eye--visible').setAttr('aria-pressed', 'false');
        }
        this.requestFocus();
        return this;
    }

    /**
     * Active ou supprime l'indicateur visuel de robustesse du mot de passe.
     *
     * @param {boolean} [enabled=true] - `true` pour créer la jauge de robustesse.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer l'indicateur</caption>
     * pwd.enableSecurityIndicator(true);
     *
     * @example <caption>Exemple 2 : Supprimer l'indicateur</caption>
     * pwd.enableSecurityIndicator(false);
     */
    enableSecurityIndicator(enabled = true) {
        if (enabled) {
            if (!this.#strengthZone) {
                const container = this.getContainerTag();
                const footer = this.getFooterContentTag();

                this.#strengthZone = NTag.create({
                    tagName: 'div',
                    classes: ['n-inputpassword__strength']
                });
                this.#strengthBar = NTag.create({
                    tagName: 'div',
                    classes: ['n-inputpassword__strength-bar']
                });
                this.#strengthText = NTag.create({
                    tagName: 'span',
                    classes: ['n-inputpassword__strength-text']
                });

                this.#strengthZone.append(this.#strengthBar, this.#strengthText);
                this.#strengthZone.hide();

                if (footer?.element && container?.element) {
                    container.element.insertBefore(this.#strengthZone.element, footer.element);
                } else {
                    container?.append(this.#strengthZone);
                }
            }
        } else {
            if (this.#strengthTimer !== null) {
                clearTimeout(this.#strengthTimer);
                this.#strengthTimer = null;
            }
            if (this.#strengthZone) {
                this.#strengthZone.destroy();
                this.#strengthZone = null;
                this.#strengthBar = null;
                this.#strengthText = null;
            }
        }
        return this;
    }

    /**
     * Planifie ou exécute immédiatement la mise à jour de l'indicateur de robustesse.
     *
     * @param {boolean} [immediate=false] - Si `true`, met à jour sans attendre la temporisation.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mise à jour immédiate</caption>
     * pwd.setValue('Str0ng!Pass').updateSecurityIndicator(true);
     *
     * @example <caption>Exemple 2 : Mise à jour temporisée</caption>
     * pwd.updateSecurityIndicator();
     */
    updateSecurityIndicator(immediate = false) {
        if (!this.#strengthZone) return this;
        if (this.#strengthTimer !== null) {
            clearTimeout(this.#strengthTimer);
            this.#strengthTimer = null;
        }
        if (immediate || this.#strengthDelay === 0) {
            this.#applySecurityIndicator();
            return this;
        }
        const snapshot = this.getValue();
        this.#strengthTimer = setTimeout(() => {
            this.#strengthTimer = null;
            if ((NStr.equals(String(snapshot ?? ''), this.getStringValue()) || !this.getValue())) {
                this.#applySecurityIndicator();
            }
        }, this.#strengthDelay);
        return this;
    }

    /**
     * Calcule le score de robustesse du mot de passe courant (`0` à `5`).
     *
     * @returns {number} Score de robustesse (`0` si moins de 6 caractères, jusqu'à `5`).
     *
     * @example <caption>Exemple 1 : Mot de passe trop court</caption>
     * pwd.setValue('1234');
     * console.log(pwd.calculatePasswordStrength()); // 0
     *
     * @example <caption>Exemple 2 : Mot de passe complet</caption>
     * pwd.setValue('Abc123!@');
     * console.log(pwd.calculatePasswordStrength()); // 5
     */
    calculatePasswordStrength() {
        const password = this.getStringValue();
        if (password.length < 6) {
            return 0;
        }
        let strength = 1;
        if (/[a-z]/.test(password)) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^A-Za-z0-9]/.test(password)) strength++;
        return strength;
    }

    /**
     * Met à jour l'indicateur de robustesse à chaque changement de valeur.
     *
     * @param {*} value - Nouvelle valeur métier.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Mise à jour via setValue</caption>
     * pwd.setValue('Abc123!@');
     *
     * @example <caption>Exemple 2 : Appel direct</caption>
     * pwd.onValueChange('secret123');
     */
    onValueChange(value) {
        super.onValueChange(value);
        this.updateSecurityIndicator();
        return this;
    }

    /**
     * Réinitialise le champ et masque l'indicateur de robustesse.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser le mot de passe</caption>
     * pwd.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redonner le focus</caption>
     * pwd.reset().requestFocus();
     */
    reset() {
        super.reset();
        this.updateSecurityIndicator(true);
        return this;
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton de visibilité.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * pwd.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * pwd.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#eyeButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie la minuterie et les écouteurs internes puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * pwd.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * pwd.destroy();
     */
    destroy() {
        if (this.#strengthTimer !== null) {
            clearTimeout(this.#strengthTimer);
            this.#strengthTimer = null;
        }
        if (this.#eyeButtonTag && this.#onEyeClickHandler) {
            this.#eyeButtonTag.off('click', this.#onEyeClickHandler);
        }
        this.#onEyeClickHandler = null;
        this.#eyeButtonTag = null;
        this.#strengthZone = null;
        this.#strengthBar = null;
        this.#strengthText = null;
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputPassword`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputPassword} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const pwd = NInputPassword.create({ label: 'Mot de passe' });
     *
     * @example <caption>Exemple 2 : Création avec indicateur</caption>
     * const pwd = NInputPassword.create({ label: 'Mot de passe', securityIndicator: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputPassword;
