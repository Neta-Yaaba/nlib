/**
 * @file NPhone.js
 * @module @nlib/js-backend/utils/NPhone
 * @description Classe utilitaire statique pour la validation, la normalisation, le formatage et le masquage des numéros de téléphone.
 */


import { NJson } from './NJson.js';

/**
 * @class NPhone
 * @classdesc Utilitaire statique de validation, normalisation et formatage des numéros de téléphone.
 *
 * @example <caption>Exemple 1 : Validation et normalisation E.164</caption>
 * console.log(NPhone.isValid('+226 70 12 34 56'));  // true
 * console.log(NPhone.toE164('70 12 34 56', '226')); // '+22670123456'
 * console.log(NPhone.toE164('0033 6 12 34 56 78')); // '+33612345678'
 *
 * @example <caption>Exemple 2 : Formatage et masquage</caption>
 * console.log(NPhone.format('70123456', { groupSize: 2 })); // '70 12 34 56'
 * console.log(NPhone.mask('+22670123456'));                 // '+226******56'
 *
 * @example <caption>Exemple 3 : Comparaison et lien WhatsApp</caption>
 * console.log(NPhone.equals('00226 70-12-34-56', '+22670123456')); // true
 * console.log(NPhone.toWhatsAppUrl('+226 70 12 34 56', 'Bonjour'));
 */
export class NPhone {

    // =========================================================================
    // Méthodes publiques — Nettoyage & Validation
    // =========================================================================

    /**
     * Nettoie un numéro de téléphone en conservant uniquement les chiffres et éventuellement le signe `'+'`.
     *
     * @static
     * @method clean
     * @param {string|number} phone - Numéro à nettoyer.
     * @param {boolean} [keepPlus=true] - Conserve le signe `'+'` initial si `true`.
     * @returns {string} Numéro nettoyé, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Nettoyer avec '+'</caption>
     * console.log(NPhone.clean('00226 (70) 12-34-56')); // '+22670123456'
     *
     * @example <caption>Exemple 2 : Chiffres uniquement</caption>
     * console.log(NPhone.clean('+33 6 12 34 56 78', false)); // '33612345678'
     */
    static clean(phone, keepPlus = true) {
        if (typeof phone === 'number' && Number.isFinite(phone)) {
            return String(Math.trunc(Math.abs(phone)));
        }
        if (typeof phone !== 'string') {
            return '';
        }
        let str = phone.trim();
        if (str.length === 0) {
            return '';
        }
        if (str.startsWith('00')) {
            str = `+${str.slice(2)}`;
        }
        const hasPlus = str.startsWith('+');
        const digits = str.replace(/\D/g, '');
        if (!digits) {
            return '';
        }
        return (keepPlus && hasPlus) ? `+${digits}` : digits;
    }

    /**
     * Vérifie si une valeur est un numéro de téléphone valide.
     *
     * @static
     * @method isValid
     * @param {any} phone - Numéro à tester.
     * @param {Object|string} [options={}] - Options de validation.
     * @param {number} [options.minLength=7] - Nombre minimal de chiffres.
     * @param {number} [options.maxLength=15] - Nombre maximal de chiffres.
     * @param {boolean} [options.requireCountryCode=false] - Exige un indicatif international si `true`.
     * @param {string} [options.countryCode] - Indicatif pays attendu.
     * @returns {boolean} `true` si le numéro est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Validation standard</caption>
     * console.log(NPhone.isValid('+226 70 12 34 56')); // true
     * console.log(NPhone.isValid('70 12 34 56'));      // true
     *
     * @example <caption>Exemple 2 : Avec indicatif obligatoire</caption>
     * console.log(NPhone.isValid('70 12 34 56', { requireCountryCode: true })); // false
     * console.log(NPhone.isValid('+226 70 12 34 56', { countryCode: '226' }));  // true
     */
    static isValid(phone, options = {}) {
        if (typeof phone !== 'string' && typeof phone !== 'number') {
            return false;
        }
        const rawStr = String(phone).trim();
        // Rejeter si la chaîne contient des lettres alphabétiques
        if (/[a-zA-Z]/.test(rawStr)) {
            return false;
        }

        const cleaned = this.clean(rawStr, true);
        if (!cleaned) {
            return false;
        }

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const requireCountryCode = NJson.get(opts, 'requireCountryCode', false) === true;
        if (requireCountryCode && !cleaned.startsWith('+')) {
            return false;
        }

        const digits = cleaned.replace(/\D/g, '');
        const minLength = Math.max(3, NJson.getInt(opts, 'minLength', 7));
        const maxLength = Math.max(minLength, NJson.getInt(opts, 'maxLength', 15));

        if (digits.length < minLength || digits.length > maxLength) {
            return false;
        }

        const rawCountryCode = NJson.getString(opts, 'countryCode', '').trim();
        if (rawCountryCode.length > 0) {
            const cc = rawCountryCode.replace(/\D/g, '');
            if (cc && !digits.startsWith(cc)) {
                return false;
            }
        }

        return true;
    }

    /**
     * Vérifie si un numéro est au format international E.164 strict.
     *
     * @static
     * @method isE164
     * @param {any} phone - Numéro à tester.
     * @returns {boolean} `true` si le numéro respecte le format E.164, sinon `false`.
     *
     * @example <caption>Exemple 1 : Format E.164 valide</caption>
     * console.log(NPhone.isE164('+22670123456')); // true
     *
     * @example <caption>Exemple 2 : Formats non conformes</caption>
     * console.log(NPhone.isE164('+226 70 12 34 56')); // false
     * console.log(NPhone.isE164('22670123456'));      // false
     */
    static isE164(phone) {
        if (typeof phone !== 'string') {
            return false;
        }
        return /^\+[1-9]\d{6,14}$/.test(phone);
    }

    // =========================================================================
    // Méthodes publiques — Normalisation, Indicatif & Comparaison
    // =========================================================================

    /**
     * Convertit un numéro de téléphone au format E.164.
     *
     * @static
     * @method toE164
     * @param {string|number} phone - Numéro à convertir.
     * @param {string|number} [defaultCountryCode=''] - Indicatif pays par défaut.
     * @param {boolean} [stripLeadingZero=true] - Retire un `'0'` initial sur un numéro local si `true`.
     * @returns {string} Numéro au format E.164, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro local avec indicatif</caption>
     * console.log(NPhone.toE164('70 12 34 56', '226'));   // '+22670123456'
     * console.log(NPhone.toE164('06 12 34 56 78', '33')); // '+33612345678'
     *
     * @example <caption>Exemple 2 : Préfixe 00</caption>
     * console.log(NPhone.toE164('00221 77 123 45 67')); // '+221771234567'
     */
    static toE164(phone, defaultCountryCode = '', stripLeadingZero = true) {
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        const cc = String(defaultCountryCode).replace(/\D/g, '');

        if (cleaned.startsWith('+')) {
            return this.isE164(cleaned) ? cleaned : '';
        }

        let digits = cleaned;
        if (cc) {
            if (!digits.startsWith(cc)) {
                if (stripLeadingZero && digits.startsWith('0')) {
                    digits = digits.slice(1);
                }
                digits = `${cc}${digits}`;
            }
        }

        const candidate = `+${digits}`;
        return this.isE164(candidate) ? candidate : '';
    }

    /**
     * Extrait le numéro national en retirant l'indicatif pays.
     *
     * @static
     * @method toNational
     * @param {string|number} phone - Numéro complet.
     * @param {string|number} [countryCode=''] - Indicatif pays à retirer.
     * @param {string} [nationalPrefix=''] - Préfixe national à ajouter en tête.
     * @returns {string} Numéro national, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro national simple</caption>
     * console.log(NPhone.toNational('+226 70 12 34 56', '226')); // '70123456'
     *
     * @example <caption>Exemple 2 : Avec préfixe national</caption>
     * console.log(NPhone.toNational('+33612345678', '33', '0')); // '0612345678'
     */
    static toNational(phone, countryCode = '', nationalPrefix = '') {
        const digits = this.clean(phone, false);
        if (!digits) {
            return '';
        }
        const cc = String(countryCode).replace(/\D/g, '');
        let local = digits;
        if (cc && local.startsWith(cc) && local.length > cc.length) {
            local = local.slice(cc.length);
        }
        if (nationalPrefix && !local.startsWith(nationalPrefix)) {
            local = `${nationalPrefix}${local}`;
        }
        return local;
    }

    /**
     * Compare deux numéros de téléphone après normalisation.
     *
     * @static
     * @method equals
     * @param {string|number} phoneA - Premier numéro.
     * @param {string|number} phoneB - Second numéro.
     * @param {string|number} [defaultCountryCode=''] - Indicatif pays par défaut.
     * @returns {boolean} `true` si les deux numéros sont équivalents, sinon `false`.
     *
     * @example <caption>Exemple 1 : Deux formats internationaux</caption>
     * console.log(NPhone.equals('00226 70 12 34 56', '+226-70-12-34-56')); // true
     *
     * @example <caption>Exemple 2 : Numéro local et international</caption>
     * console.log(NPhone.equals('70 12 34 56', '+22670123456', '226')); // true
     */
    static equals(phoneA, phoneB, defaultCountryCode = '') {
        if (!this.isValid(phoneA) || !this.isValid(phoneB)) {
            return false;
        }
        if (defaultCountryCode) {
            const e164A = this.toE164(phoneA, defaultCountryCode);
            const e164B = this.toE164(phoneB, defaultCountryCode);
            if (e164A && e164B) {
                return e164A === e164B;
            }
        }
        const digitsA = this.clean(phoneA, false);
        const digitsB = this.clean(phoneB, false);
        return digitsA.length > 0 && digitsA === digitsB;
    }

    // =========================================================================
    // Méthodes publiques — Formatage, Masquage & Liens (tel:, sms:, WhatsApp)
    // =========================================================================

    /**
     * Formate un numéro de téléphone par groupes de chiffres.
     *
     * @static
     * @method format
     * @param {string|number} phone - Numéro à formater.
     * @param {Object|string} [options={}] - Options de formatage.
     * @param {number} [options.groupSize=2] - Taille des groupes de chiffres.
     * @param {string} [options.separator=' '] - Séparateur entre les groupes.
     * @param {string|number} [options.countryCode=''] - Indicatif pays à détacher en préfixe.
     * @returns {string} Numéro formaté, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Groupement par paires</caption>
     * console.log(NPhone.format('70123456')); // '70 12 34 56'
     *
     * @example <caption>Exemple 2 : Avec indicatif pays détaché</caption>
     * console.log(NPhone.format('+22670123456', { countryCode: '226', separator: ' ' })); // '+226 70 12 34 56'
     */
    static format(phone, options = {}) {
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const groupSize = Math.max(1, NJson.getInt(opts, 'groupSize', 2));
        const separator = NJson.getString(opts, 'separator', ' ');
        const rawCountryCode = NJson.getString(opts, 'countryCode', '');
        const cc = rawCountryCode ? rawCountryCode.replace(/\D/g, '') : '';

        let prefix = '';
        let digits = cleaned.replace(/\D/g, '');

        if (cc && digits.startsWith(cc) && digits.length > cc.length) {
            prefix = `+${cc}`;
            digits = digits.slice(cc.length);
        } else if (cleaned.startsWith('+')) {
            prefix = '+';
        }

        const regex = new RegExp(`.{1,${groupSize}}`, 'g');
        const grouped = (digits.match(regex) || []).join(separator);

        if (prefix.length > 1) {
            return `${prefix}${separator}${grouped}`;
        }
        return `${prefix}${grouped}`;
    }

    /**
     * Masque partiellement un numéro de téléphone pour l'affichage.
     *
     * @static
     * @method mask
     * @param {string|number} phone - Numéro à masquer.
     * @param {Object|string} [options={}] - Options de masquage.
     * @param {string} [options.maskChar='*'] - Caractère de masquage.
     * @param {number} [options.visibleStart=4] - Caractères visibles au début.
     * @param {number} [options.visibleEnd=2] - Caractères visibles à la fin.
     * @returns {string} Numéro masqué, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro international</caption>
     * console.log(NPhone.mask('+22670123456')); // '+226******56'
     *
     * @example <caption>Exemple 2 : Options personnalisées</caption>
     * console.log(NPhone.mask('70123456', { visibleStart: 2, visibleEnd: 2 })); // '70****56'
     */
    static mask(phone, options = {}) {
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const rawMaskChar = NJson.getString(opts, 'maskChar', '*');
        const maskChar = rawMaskChar.length > 0 ? rawMaskChar[0] : '*';
        const visibleStart = Math.max(0, NJson.getInt(opts, 'visibleStart', 4));
        const visibleEnd = Math.max(0, NJson.getInt(opts, 'visibleEnd', 2));

        if (cleaned.length <= visibleStart + visibleEnd) {
            return maskChar.repeat(cleaned.length);
        }

        const start = cleaned.slice(0, visibleStart);
        const end = visibleEnd > 0 ? cleaned.slice(cleaned.length - visibleEnd) : '';
        const hiddenCount = cleaned.length - visibleStart - visibleEnd;

        return `${start}${maskChar.repeat(hiddenCount)}${end}`;
    }

    /**
     * Génère un lien URI `tel:` ou `sms:` à partir d'un numéro de téléphone.
     *
     * @static
     * @method toTelUri
     * @param {string|number} phone - Numéro de téléphone.
     * @param {'tel'|'sms'} [scheme='tel'] - Protocole URI.
     * @returns {string} Lien URI, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Lien d'appel</caption>
     * console.log(NPhone.toTelUri('+226 70 12 34 56')); // 'tel:+22670123456'
     *
     * @example <caption>Exemple 2 : Lien SMS</caption>
     * console.log(NPhone.toTelUri('+226 70 12 34 56', 'sms')); // 'sms:+22670123456'
     */
    static toTelUri(phone, scheme = 'tel') {
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }
        const protocol = scheme === 'sms' ? 'sms' : 'tel';
        return `${protocol}:${cleaned}`;
    }

    /**
     * Génère une URL WhatsApp (`https://wa.me/...`) avec un message optionnel.
     *
     * @static
     * @method toWhatsAppUrl
     * @param {string|number} phone - Numéro de téléphone.
     * @param {string} [message=''] - Message pré-rempli optionnel.
     * @returns {string} URL WhatsApp, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Lien simple</caption>
     * console.log(NPhone.toWhatsAppUrl('+226 70 12 34 56')); // 'https://wa.me/22670123456'
     *
     * @example <caption>Exemple 2 : Avec message</caption>
     * console.log(NPhone.toWhatsAppUrl('+226 70 12 34 56', 'Bonjour NLib !'));
     */
    static toWhatsAppUrl(phone, message = '') {
        const digits = this.clean(phone, false);
        if (!digits || digits.length < 7) {
            return '';
        }
        const baseUrl = `https://wa.me/${digits}`;
        if (typeof message === 'string' && message.trim().length > 0) {
            return `${baseUrl}?text=${encodeURIComponent(message)}`;
        }
        return baseUrl;
    }
}

export default NPhone;

