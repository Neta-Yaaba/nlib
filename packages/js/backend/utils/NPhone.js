/**
 * @file NPhone.js
 * @module @nlib/js-backend/utils/NPhone
 * @description Classe utilitaire statique pour la validation, la normalisation, le formatage et le masquage des numéros de téléphone.
 */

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

    /**
     * Indicatifs pays E.164 à 1 chiffre.
     * @type {Set<string>}
     * @private
     */
    static #COUNTRY_CODES_1 = new Set(['1', '7']);

    /**
     * Indicatifs pays E.164 à 2 chiffres.
     * @type {Set<string>}
     * @private
     */
    static #COUNTRY_CODES_2 = new Set([
        '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43',
        '44', '45', '46', '47', '48', '49', '51', '52', '53', '54', '55', '56',
        '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84',
        '86', '90', '91', '92', '93', '94', '95', '98'
    ]);

    /**
     * Indicatifs pays E.164 à 3 chiffres.
     * @type {Set<string>}
     * @private
     */
    static #COUNTRY_CODES_3 = new Set([
        '211', '212', '213', '216', '218', '220', '221', '222', '223', '224',
        '225', '226', '227', '228', '229', '230', '231', '232', '233', '234',
        '235', '236', '237', '238', '239', '240', '241', '242', '243', '244',
        '245', '246', '247', '248', '249', '250', '251', '252', '253', '254',
        '255', '256', '257', '258', '260', '261', '262', '263', '264', '265',
        '266', '267', '268', '269', '290', '291', '297', '298', '299', '350',
        '351', '352', '353', '354', '355', '356', '357', '358', '359', '370',
        '371', '372', '373', '374', '375', '376', '377', '378', '380', '381',
        '382', '383', '385', '386', '387', '389', '420', '421', '423', '500',
        '501', '502', '503', '504', '505', '506', '507', '508', '509', '590',
        '591', '592', '593', '594', '595', '596', '597', '598', '599', '670',
        '672', '673', '674', '675', '676', '677', '678', '679', '680', '681',
        '682', '683', '685', '686', '687', '688', '689', '690', '691', '692',
        '800', '808', '850', '852', '853', '855', '856', '870', '878', '880',
        '881', '882', '883', '886', '888', '960', '961', '962', '963', '964',
        '965', '966', '967', '968', '970', '971', '972', '973', '974', '975',
        '976', '977', '979', '992', '993', '994', '995', '996', '998'
    ]);

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Normalise un objet ou une chaîne JSON d'options.
     *
     * @static
     * @private
     * @method #parseOptions
     * @param {Object|string} [options={}] - Options à analyser.
     * @returns {Object} Objet d'options.
     *
     * @example <caption>Exemple 1 : Objet d'options</caption>
     * // Interne : #parseOptions({ groupSize: 2 }) -> { groupSize: 2 }
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : #parseOptions('{"maskChar":"#"}') -> { maskChar: '#' }
     */
    static #parseOptions(options = {}) {
        if (typeof options === 'string') {
            try {
                const parsed = JSON.parse(options);
                return parsed && typeof parsed === 'object' ? parsed : {};
            } catch {
                return {};
            }
        }
        return options && typeof options === 'object' ? options : {};
    }

    /**
     * Vérifie la forme lexicale d'une entrée téléphonique.
     *
     * @static
     * @private
     * @param {any} phone - Valeur à vérifier.
     * @returns {boolean} `true` si l'entrée contient uniquement des caractères téléphoniques.
     *
     * @example <caption>Exemple 1 : Numéro formaté</caption>
     * // Interne : #isPhoneInput('+226 (70) 12-34-56') -> true
     *
     * @example <caption>Exemple 2 : Texte non téléphonique</caption>
     * // Interne : #isPhoneInput('+226abc70123456') -> false
     */
    static #isPhoneInput(phone) {
        if (typeof phone === 'number') {
            return Number.isSafeInteger(phone) && phone >= 0;
        }
        if (typeof phone !== 'string') {
            return false;
        }
        const value = phone.trim();
        return value.length > 0 && /^\+?[0-9\s()./-]+$/.test(value) && /[0-9]/.test(value);
    }

    /**
     * Vérifie si une chaîne correspond à un indicatif pays connu.
     *
     * @static
     * @private
     * @param {string} countryCode - Indicatif sans signe `+`.
     * @returns {boolean} `true` si l'indicatif figure dans les codes pris en charge.
     *
     * @example <caption>Exemple 1 : Indicatif pris en charge</caption>
     * // Interne : #isCountryCode('226') -> true
     *
     * @example <caption>Exemple 2 : Indicatif non répertorié</caption>
     * // Interne : #isCountryCode('999') -> false
     */
    static #isCountryCode(countryCode) {
        return NPhone.#COUNTRY_CODES_1.has(countryCode) ||
            NPhone.#COUNTRY_CODES_2.has(countryCode) ||
            NPhone.#COUNTRY_CODES_3.has(countryCode);
    }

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
            return Number.isSafeInteger(phone) && phone >= 0 ? String(phone) : '';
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
     * @param {string|number} [options.countryCode] - Indicatif pays attendu.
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
        if (!NPhone.#isPhoneInput(phone)) {
            return false;
        }
        const rawStr = String(phone).trim();

        const cleaned = this.clean(rawStr, true);
        if (!cleaned) {
            return false;
        }

        const opts = NPhone.#parseOptions(options);
        const requireCountryCode = opts?.requireCountryCode === true;
        if (requireCountryCode && !cleaned.startsWith('+')) {
            return false;
        }
        if (requireCountryCode && !NPhone.getCountryCode(cleaned)) {
            return false;
        }

        const digits = cleaned.replace(/\D/g, '');
        const rawMin = Number(opts?.minLength);
        const rawMax = Number(opts?.maxLength);
        const minLength = Math.max(3, Number.isFinite(rawMin) ? Math.trunc(rawMin) : 7);
        const maxLength = Math.max(minLength, Number.isFinite(rawMax) ? Math.trunc(rawMax) : 15);

        if (digits.length < minLength || digits.length > maxLength) {
            return false;
        }

        const rawCountryCode = (typeof opts?.countryCode === 'string' || typeof opts?.countryCode === 'number')
            ? String(opts.countryCode).trim()
            : '';
        if (rawCountryCode.length > 0) {
            const cc = rawCountryCode.replace(/\D/g, '');
            if (!/^[+]?[1-9]\d{0,2}$/.test(rawCountryCode) || !NPhone.#isCountryCode(cc) || !digits.startsWith(cc)) {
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
     *
     * @example <caption>Exemple 3 : Syntaxe minimale acceptée</caption>
     * console.log(NPhone.isE164('+123456')); // true
     */
    static isE164(phone) {
        if (typeof phone !== 'string') {
            return false;
        }
        return /^\+[1-9]\d{1,14}$/.test(phone);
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
     *
     * @example <caption>Exemple 3 : Indicatif local requis</caption>
     * console.log(NPhone.toE164('70 12 34 56')); // ''
     */
    static toE164(phone, defaultCountryCode = '', stripLeadingZero = true) {
        if (!NPhone.#isPhoneInput(phone)) {
            return '';
        }
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        if (cleaned.startsWith('+')) {
            return this.getCountryCode(cleaned) ? cleaned : '';
        }

        const rawCountryCode = String(defaultCountryCode).trim();
        if (rawCountryCode.length === 0 || !/^\+?[1-9]\d{0,2}$/.test(rawCountryCode)) {
            return '';
        }
        const cc = rawCountryCode.replace(/^\+/, '');
        if (!NPhone.#isCountryCode(cc)) {
            return '';
        }
        let digits = cleaned;
        if (!digits.startsWith(cc)) {
            if (stripLeadingZero && digits.startsWith('0')) {
                digits = digits.slice(1);
            }
            digits = `${cc}${digits}`;
        }

        const candidate = `+${digits}`;
        return this.getCountryCode(candidate) ? candidate : '';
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
        if (!NPhone.#isPhoneInput(phone)) {
            return '';
        }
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
     * Extrait l'indicatif pays E.164 d'un numéro de téléphone international (`+` ou `00`).
     *
     * @static
     * @method getCountryCode
     * @param {string|number} phone - Numéro international à analyser.
     * @returns {string} Indicatif pays sans `'+'` (ex: `'226'`, `'33'`, `'1'`), ou `''` si introuvable.
     *
     * @example <caption>Exemple 1 : Extraire un indicatif à 2 ou 3 chiffres</caption>
     * console.log(NPhone.getCountryCode('+226 70 12 34 56')); // '226'
     * console.log(NPhone.getCountryCode('0033 6 12 34 56 78')); // '33'
     *
     * @example <caption>Exemple 2 : Numéro sans indicatif international</caption>
     * console.log(NPhone.getCountryCode('70 12 34 56')); // ''
     */
    static getCountryCode(phone) {
        if (!NPhone.#isPhoneInput(phone)) {
            return '';
        }
        const cleaned = this.clean(phone, true);
        if (!this.isE164(cleaned)) {
            return '';
        }
        const digits = cleaned.slice(1);
        const c1 = digits.slice(0, 1);
        if (NPhone.#isCountryCode(c1)) {
            return c1;
        }
        const c2 = digits.slice(0, 2);
        if (NPhone.#isCountryCode(c2)) {
            return c2;
        }
        const c3 = digits.slice(0, 3);
        if (NPhone.#isCountryCode(c3)) {
            return c3;
        }
        return '';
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
        if (!NPhone.#isPhoneInput(phone)) {
            return '';
        }
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        const opts = NPhone.#parseOptions(options);
        const rawGroup = Number(opts?.groupSize);
        const groupSize = Math.max(1, Number.isFinite(rawGroup) ? Math.trunc(rawGroup) : 2);
        const separator = typeof opts?.separator === 'string' ? opts.separator : ' ';
        const rawCountryCode = (typeof opts?.countryCode === 'string' || typeof opts?.countryCode === 'number')
            ? String(opts.countryCode)
            : '';
        const cc = rawCountryCode ? rawCountryCode.replace(/\D/g, '') : '';

        let prefix = '';
        let digits = cleaned.replace(/\D/g, '');

        if (cc && digits.startsWith(cc) && digits.length > cc.length) {
            prefix = `+${cc}`;
            digits = digits.slice(cc.length);
        } else if (cleaned.startsWith('+')) {
            prefix = '+';
        }

        let grouped = '';
        for (let i = 0; i < digits.length; i += groupSize) {
            grouped += `${i > 0 ? separator : ''}${digits.slice(i, i + groupSize)}`;
        }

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
        if (!NPhone.#isPhoneInput(phone)) {
            return '';
        }
        const cleaned = this.clean(phone, true);
        if (!cleaned) {
            return '';
        }

        const opts = NPhone.#parseOptions(options);
        const rawMaskChar = typeof opts?.maskChar === 'string' ? opts.maskChar : '*';
        const maskChar = rawMaskChar.length > 0 ? rawMaskChar[0] : '*';
        const rawStart = Number(opts?.visibleStart);
        const rawEnd = Number(opts?.visibleEnd);
        const visibleStart = Math.max(0, Number.isFinite(rawStart) ? Math.trunc(rawStart) : 4);
        const visibleEnd = Math.max(0, Number.isFinite(rawEnd) ? Math.trunc(rawEnd) : 2);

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
        if (!this.isValid(phone)) {
            return '';
        }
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
     *
     * @example <caption>Exemple 3 : Numéro local sans indicatif</caption>
     * console.log(NPhone.toWhatsAppUrl('70 12 34 56')); // ''
     */
    static toWhatsAppUrl(phone, message = '') {
        const normalized = this.toE164(phone);
        if (!normalized || !this.isE164(normalized)) {
            return '';
        }
        const digits = normalized.slice(1);
        if (digits.length < 7) {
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

