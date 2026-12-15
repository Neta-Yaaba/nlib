/**
 * @file NEmail.js
 * @module @nlib/js-backend/utils/NEmail
 * @description Classe utilitaire statique pour la validation, la normalisation, l'analyse et le masquage d'adresses e-mail.
 */

/**
 * @class NEmail
 * @classdesc Utilitaire statique de validation, normalisation et traitement des adresses e-mail. `isValid` refuse les espaces en bordure ; les méthodes d'extraction (`normalize`, `parse`, `getDomain`, `formatDisplay`) les ignorent. Les adresses internationalisées doivent être en punycode (`xn--…`). Les méthodes ne lèvent jamais d'exception.
 *
 * @example <caption>Exemple 1 : Validation et normalisation</caption>
 * console.log(NEmail.isValid('Contact@NLib.dev'));      // true
 * console.log(NEmail.normalize('  Contact@NLib.DEV ')); // 'contact@nlib.dev'
 *
 * @example <caption>Exemple 2 : Extraction des composants</caption>
 * console.log(NEmail.parse('user+promo@mail.nlib.dev'));
 *
 * @example <caption>Exemple 3 : Masquage et extraction depuis un texte</caption>
 * console.log(NEmail.mask('jean.dupont@gmail.com'));
 * console.log(NEmail.extractFromText('Écrivez à support@nlib.dev ou info@nlib.dev'));
 */
export class NEmail {

    /**
     * Ensemble des domaines de messagerie gratuits connus (correspondance exacte uniquement).
     * @type {Set<string>}
     * @private
     */
    static #FREE_DOMAINS = new Set([
        'gmail.com', 'googlemail.com',
        'yahoo.com', 'yahoo.fr', 'yahoo.co.uk', 'ymail.com',
        'outlook.com', 'outlook.fr', 'hotmail.com', 'hotmail.fr', 'live.com', 'live.fr', 'msn.com',
        'icloud.com', 'me.com', 'mac.com',
        'proton.me', 'protonmail.com', 'pm.me',
        'aol.com', 'zoho.com', 'gmx.com', 'gmx.fr', 'mail.com', 'yandex.com',
        'orange.fr', 'wanadoo.fr', 'free.fr', 'sfr.fr', 'laposte.net', 'bbox.fr'
    ]);

    /**
     * Ensemble des domaines de messagerie jetables connus (sous-domaines inclus).
     * @type {Set<string>}
     * @private
     */
    static #DISPOSABLE_DOMAINS = new Set([
        'yopmail.com', 'yopmail.fr', 'yopmail.net',
        'mailinator.com', 'guerrillamail.com', 'guerrillamail.net',
        '10minutemail.com', 'temp-mail.org', 'tempmail.com', 'tempmail.net',
        'trashmail.com', 'sharklasers.com', 'getnada.com', 'maildrop.cc',
        'dispostable.com', 'fakeinbox.com', 'throwawaymail.com', 'mohmal.com'
    ]);

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Retire les espaces en bordure d'une valeur textuelle ; une valeur non textuelle donne `''`.
     *
     * @static
     * @private
     * @method #clean
     * @param {any} value - Valeur à nettoyer.
     * @returns {string} Texte sans espaces en bordure, ou `''`.
     *
     * @example <caption>Exemple 1 : Texte avec espaces</caption>
     * // Interne : #clean('  a@b.co ') -> 'a@b.co'
     *
     * @example <caption>Exemple 2 : Valeur non textuelle</caption>
     * // Interne : #clean(null) -> ''
     */
    static #clean(value) {
        return typeof value === 'string' ? value.trim() : '';
    }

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
     * // Interne : #parseOptions({ stripPlusTag: true }) -> { stripPlusTag: true }
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : #parseOptions('{"maskDomain":true}') -> { maskDomain: true }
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
     * Vérifie si le domaine d'un e-mail figure dans un ensemble de référence ou dans une liste personnalisée (chaîne ou tableau). Avec `subdomains`, un sous-domaine d'une entrée correspond aussi.
     *
     * @static
     * @private
     * @method #matchesDomainList
     * @param {string} email - Adresse e-mail.
     * @param {Set<string>} baseSet - Ensemble de domaines de référence.
     * @param {string|string[]} [customList=[]] - Domaines supplémentaires.
     * @param {boolean} [subdomains=false] - Accepte les sous-domaines si `true`.
     * @returns {boolean} `true` si le domaine correspond.
     *
     * @example <caption>Exemple 1 : Domaine de référence</caption>
     * // Interne : #matchesDomainList('a@gmail.com', FREE_DOMAINS, [], false) -> true
     *
     * @example <caption>Exemple 2 : Sous-domaine d'un domaine jetable</caption>
     * // Interne : #matchesDomainList('a@x.yopmail.com', DISPOSABLE_DOMAINS, [], true) -> true
     */
    static #matchesDomainList(email, baseSet, customList = [], subdomains = false) {
        const domain = NEmail.getDomain(email);
        if (!domain) {
            return false;
        }
        const custom = (Array.isArray(customList) ? customList : [customList])
            .filter((d) => typeof d === 'string')
            .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
            .filter((d) => d.length > 0);
        const targets = [...baseSet, ...custom];
        return targets.some((target) => domain === target || (subdomains && domain.endsWith(`.${target}`)));
    }

    // =========================================================================
    // Méthodes publiques — Validation & Vérifications
    // =========================================================================

    /**
     * Vérifie si une valeur est une adresse e-mail valide. Les espaces en bordure sont refusés.
     *
     * @static
     * @method isValid
     * @param {any} email - Adresse e-mail à tester.
     * @returns {boolean} `true` si l'adresse est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Adresses valides</caption>
     * console.log(NEmail.isValid('user@nlib.dev'));            // true
     * console.log(NEmail.isValid('prenom.nom+tag@sub.co.uk')); // true
     *
     * @example <caption>Exemple 2 : Adresses invalides</caption>
     * console.log(NEmail.isValid('user..name@nlib.dev')); // false
     * console.log(NEmail.isValid(' user@nlib.dev '));     // false
     */
    static isValid(email) {
        if (typeof email !== 'string' || email !== email.trim()) {
            return false;
        }
        if (email.length < 5 || email.length > 254) {
            return false;
        }
        const atIndex = email.indexOf('@');
        if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) {
            return false;
        }

        const local = email.slice(0, atIndex);
        const domain = email.slice(atIndex + 1);

        if (local.length === 0 || local.length > 64 || domain.length < 3 || domain.length > 253) {
            return false;
        }
        if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
            return false;
        }
        if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
            return false;
        }
        if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
            return false;
        }

        const domainParts = domain.split('.');
        if (domainParts.length < 2) {
            return false;
        }
        for (let i = 0; i < domainParts.length; i++) {
            const label = domainParts[i];
            if (
                label.length === 0 ||
                label.length > 63 ||
                label.startsWith('-') ||
                label.endsWith('-') ||
                !/^[a-zA-Z0-9-]+$/.test(label)
            ) {
                return false;
            }
        }

        const tld = domainParts[domainParts.length - 1];
        return /^[a-zA-Z]{2,}$/.test(tld);
    }

    /**
     * Vérifie si une adresse e-mail appartient à un fournisseur gratuit (correspondance exacte du domaine).
     *
     * @static
     * @method isFreeProvider
     * @param {string} email - Adresse e-mail à vérifier.
     * @param {string|string[]} [customProviders=[]] - Domaines gratuits supplémentaires.
     * @returns {boolean} `true` si le domaine est un fournisseur gratuit, sinon `false`.
     *
     * @example <caption>Exemple 1 : Fournisseurs gratuits</caption>
     * console.log(NEmail.isFreeProvider('jean@gmail.com'));  // true
     * console.log(NEmail.isFreeProvider('marc@outlook.fr')); // true
     *
     * @example <caption>Exemple 2 : Domaine professionnel ou liste personnalisée</caption>
     * console.log(NEmail.isFreeProvider('contact@nlib.dev'));             // false
     * console.log(NEmail.isFreeProvider('a@foo.org', 'foo.org'));         // true
     */
    static isFreeProvider(email, customProviders = []) {
        return NEmail.#matchesDomainList(email, NEmail.#FREE_DOMAINS, customProviders, false);
    }

    /**
     * Vérifie si une adresse e-mail est une adresse professionnelle : valide, ni gratuite, ni jetable.
     *
     * @static
     * @method isBusiness
     * @param {string} email - Adresse e-mail à tester.
     * @returns {boolean} `true` si l'adresse est professionnelle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Adresse professionnelle</caption>
     * console.log(NEmail.isBusiness('direction@nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : Adresse grand public</caption>
     * console.log(NEmail.isBusiness('perso@gmail.com')); // false
     */
    static isBusiness(email) {
        if (!NEmail.isValid(email)) {
            return false;
        }
        return !NEmail.isFreeProvider(email) && !NEmail.isDisposable(email);
    }

    /**
     * Vérifie si une adresse e-mail provient d'un service jetable ou temporaire. Les sous-domaines d'un domaine jetable sont aussi reconnus.
     *
     * @static
     * @method isDisposable
     * @param {string} email - Adresse e-mail à tester.
     * @param {string|string[]} [customBlacklist=[]] - Domaines jetables supplémentaires (sous-domaines inclus).
     * @returns {boolean} `true` si le domaine est jetable, sinon `false`.
     *
     * @example <caption>Exemple 1 : Adresses jetables</caption>
     * console.log(NEmail.isDisposable('test@yopmail.com'));    // true
     * console.log(NEmail.isDisposable('a@x.yopmail.com'));     // true
     *
     * @example <caption>Exemple 2 : Adresse légitime</caption>
     * console.log(NEmail.isDisposable('contact@nlib.dev')); // false
     */
    static isDisposable(email, customBlacklist = []) {
        return NEmail.#matchesDomainList(email, NEmail.#DISPOSABLE_DOMAINS, customBlacklist, true);
    }

    /**
     * Vérifie si une adresse e-mail appartient à un ou plusieurs domaines autorisés.
     *
     * @static
     * @method hasDomain
     * @param {string} email - Adresse e-mail à vérifier.
     * @param {string|string[]} allowedDomains - Domaine ou liste de domaines autorisés.
     * @param {boolean} [allowSubdomains=false] - Accepte les sous-domaines si `true`.
     * @returns {boolean} `true` si le domaine correspond, sinon `false`.
     *
     * @example <caption>Exemple 1 : Domaine exact</caption>
     * console.log(NEmail.hasDomain('dev@nlib.dev', 'nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : Sous-domaines</caption>
     * console.log(NEmail.hasDomain('dev@team.nlib.dev', 'nlib.dev', false)); // false
     * console.log(NEmail.hasDomain('dev@team.nlib.dev', 'nlib.dev', true));  // true
     */
    static hasDomain(email, allowedDomains, allowSubdomains = false) {
        const domain = NEmail.getDomain(email);
        if (!domain) {
            return false;
        }
        const list = Array.isArray(allowedDomains) ? allowedDomains : [allowedDomains];
        for (let i = 0; i < list.length; i++) {
            const target = typeof list[i] === 'string' ? list[i].trim().toLowerCase().replace(/^@/, '') : '';
            if (!target) {
                continue;
            }
            if (domain === target) {
                return true;
            }
            if (allowSubdomains && domain.endsWith(`.${target}`)) {
                return true;
            }
        }
        return false;
    }

    // =========================================================================
    // Méthodes publiques — Normalisation & Comparaison
    // =========================================================================

    /**
     * Normalise une adresse e-mail : espaces retirés, casse en minuscules, et options canoniques facultatives.
     *
     * @static
     * @method normalize
     * @param {string} email - Adresse e-mail à normaliser.
     * @param {Object|string} [options={}] - Options de normalisation (objet ou chaîne JSON).
     * @param {boolean} [options.stripPlusTag=false] - Retire le suffixe `+tag` si `true`.
     * @param {boolean} [options.stripGmailDots=false] - Retire les points locaux pour Gmail si `true`.
     * @returns {string} Adresse e-mail normalisée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Normalisation standard</caption>
     * console.log(NEmail.normalize('  Jean.Dupont@NLib.DEV  ')); // 'jean.dupont@nlib.dev'
     *
     * @example <caption>Exemple 2 : Normalisation canonique</caption>
     * console.log(NEmail.normalize('jean.dupont+promo@gmail.com', {
     *     stripPlusTag: true,
     *     stripGmailDots: true
     * })); // 'jeandupont@gmail.com'
     */
    static normalize(email, options = {}) {
        const cleaned = NEmail.#clean(email);
        if (!NEmail.isValid(cleaned)) {
            return '';
        }
        const trimmed = cleaned.toLowerCase();
        const atIndex = trimmed.indexOf('@');
        let local = trimmed.slice(0, atIndex);
        let domain = trimmed.slice(atIndex + 1);

        const opts = NEmail.#parseOptions(options);

        if (opts.stripPlusTag === true) {
            const plusIndex = local.indexOf('+');
            if (plusIndex > 0) {
                local = local.slice(0, plusIndex);
            }
        }

        if (opts.stripGmailDots === true && (domain === 'gmail.com' || domain === 'googlemail.com')) {
            local = local.replace(/\./g, '');
            domain = 'gmail.com';
        }

        return `${local}@${domain}`;
    }

    /**
     * Compare deux adresses e-mail après normalisation. Retourne `false` si l'une des deux est invalide.
     *
     * @static
     * @method equals
     * @param {string} emailA - Première adresse e-mail.
     * @param {string} emailB - Seconde adresse e-mail.
     * @param {Object|string} [options={}] - Options de normalisation (objet ou chaîne JSON).
     * @returns {boolean} `true` si les adresses sont équivalentes, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison insensible à la casse</caption>
     * console.log(NEmail.equals('Contact@NLib.dev', '  contact@nlib.dev ')); // true
     *
     * @example <caption>Exemple 2 : Ignorer le +tag</caption>
     * console.log(NEmail.equals('user+test@nlib.dev', 'user@nlib.dev', { stripPlusTag: true })); // true
     */
    static equals(emailA, emailB, options = {}) {
        const normA = NEmail.normalize(emailA, options);
        const normB = NEmail.normalize(emailB, options);
        if (!normA || !normB) {
            return false;
        }
        return normA === normB;
    }

    // =========================================================================
    // Méthodes publiques — Extraction de Composants (Parsing)
    // =========================================================================

    /**
     * Décompose une adresse e-mail en ses composants. Les espaces en bordure sont ignorés.
     *
     * @static
     * @method parse
     * @param {string} email - Adresse e-mail à analyser.
     * @returns {{ email: string, local: string, baseLocal: string, tag: string|null, domain: string, tld: string }|null} Composants de l'e-mail, ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Adresse avec sous-adressage (+tag)</caption>
     * console.log(NEmail.parse('Client+Facture@Boutique.fr'));
     *
     * @example <caption>Exemple 2 : Adresse invalide</caption>
     * console.log(NEmail.parse('invalide@')); // null
     */
    static parse(email) {
        const cleaned = NEmail.#clean(email);
        if (!NEmail.isValid(cleaned)) {
            return null;
        }
        const normalized = cleaned.toLowerCase();
        const [local, domain] = normalized.split('@');
        const plusIndex = local.indexOf('+');
        const baseLocal = plusIndex !== -1 ? local.slice(0, plusIndex) : local;
        const tag = plusIndex !== -1 ? local.slice(plusIndex + 1) : null;
        const domainParts = domain.split('.');
        const tld = domainParts[domainParts.length - 1];

        return {
            email: normalized,
            local,
            baseLocal,
            tag,
            domain,
            tld
        };
    }

    /**
     * Extrait la partie locale d'une adresse e-mail.
     *
     * @static
     * @method getLocalPart
     * @param {string} email - Adresse e-mail cible.
     * @param {boolean} [stripPlusTag=false] - Retire le suffixe `+tag` si `true`.
     * @returns {string} Partie locale, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Partie locale complète</caption>
     * console.log(NEmail.getLocalPart('admin+alerte@nlib.dev')); // 'admin+alerte'
     *
     * @example <caption>Exemple 2 : Sans le +tag</caption>
     * console.log(NEmail.getLocalPart('admin+alerte@nlib.dev', true)); // 'admin'
     */
    static getLocalPart(email, stripPlusTag = false) {
        const parsed = NEmail.parse(email);
        if (!parsed) {
            return '';
        }
        return stripPlusTag ? parsed.baseLocal : parsed.local;
    }

    /**
     * Extrait le nom de domaine d'une adresse e-mail.
     *
     * @static
     * @method getDomain
     * @param {string} email - Adresse e-mail cible.
     * @returns {string} Domaine en minuscules, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le domaine</caption>
     * console.log(NEmail.getDomain('contact@NLib.dev')); // 'nlib.dev'
     *
     * @example <caption>Exemple 2 : Adresse invalide</caption>
     * console.log(NEmail.getDomain('sans-domaine')); // ''
     */
    static getDomain(email) {
        const parsed = NEmail.parse(email);
        return parsed ? parsed.domain : '';
    }

    /**
     * Extrait l'extension de premier niveau (TLD) d'une adresse e-mail.
     *
     * @static
     * @method getTld
     * @param {string} email - Adresse e-mail cible.
     * @returns {string} Extension TLD, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le TLD</caption>
     * console.log(NEmail.getTld('info@entreprise.sn')); // 'sn'
     *
     * @example <caption>Exemple 2 : Domaine invalide</caption>
     * console.log(NEmail.getTld('info@entreprise')); // ''
     */
    static getTld(email) {
        const parsed = NEmail.parse(email);
        return parsed ? parsed.tld : '';
    }

    // =========================================================================
    // Méthodes publiques — Masquage, Formatage & Extraction de Texte
    // =========================================================================

    /**
     * Masque partiellement une adresse e-mail pour l'affichage. La longueur de la partie locale reste lisible : au moins un caractère est toujours visible au début. Avec `maskDomain`, chaque label du domaine garde son premier caractère et le TLD reste visible.
     *
     * @static
     * @method mask
     * @param {string} email - Adresse e-mail à masquer.
     * @param {Object|string} [options={}] - Options de masquage (objet ou chaîne JSON).
     * @param {string} [options.maskChar='*'] - Caractère de masquage (premier point de code utilisé).
     * @param {number} [options.visibleStart=2] - Caractères visibles au début (au moins 1).
     * @param {number} [options.visibleEnd=1] - Caractères visibles à la fin.
     * @param {boolean} [options.maskDomain=false] - Masque aussi le domaine si `true`.
     * @returns {string} Adresse masquée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Masquage de la partie locale</caption>
     * console.log(NEmail.mask('contact@nlib.dev')); // 'co****t@nlib.dev'
     *
     * @example <caption>Exemple 2 : Masquage incluant le domaine</caption>
     * console.log(NEmail.mask('contact@nlib.dev', { maskDomain: true })); // 'co****t@n***.dev'
     */
    static mask(email, options = {}) {
        const parsed = NEmail.parse(email);
        if (!parsed) {
            return '';
        }
        const opts = NEmail.#parseOptions(options);
        const maskChar = typeof opts.maskChar === 'string' && Array.from(opts.maskChar).length > 0
            ? Array.from(opts.maskChar)[0]
            : '*';
        const rawStart = Number(opts.visibleStart);
        const rawEnd = Number(opts.visibleEnd);
        const visibleStart = Math.max(1, Number.isFinite(rawStart) ? Math.trunc(rawStart) : 2);
        const visibleEnd = Math.max(0, Number.isFinite(rawEnd) ? Math.trunc(rawEnd) : 1);
        const maskDomain = opts.maskDomain === true;

        const local = parsed.local;
        let maskedLocal;
        if (local.length <= 2) {
            maskedLocal = `${local[0]}${maskChar}`;
        } else if (local.length <= visibleStart + visibleEnd) {
            maskedLocal = `${local[0]}${maskChar.repeat(local.length - 1)}`;
        } else {
            const start = local.slice(0, visibleStart);
            const end = visibleEnd > 0 ? local.slice(local.length - visibleEnd) : '';
            const middleLength = local.length - visibleStart - visibleEnd;
            maskedLocal = `${start}${maskChar.repeat(middleLength)}${end}`;
        }

        if (!maskDomain) {
            return `${maskedLocal}@${parsed.domain}`;
        }

        const labels = parsed.domain.split('.');
        const tld = labels.pop();
        const maskedLabels = labels.map((label) => (
            label.length <= 1 ? maskChar : `${label[0]}${maskChar.repeat(label.length - 1)}`
        ));
        return `${maskedLocal}@${[...maskedLabels, tld].join('.')}`;
    }

    /**
     * Formate une adresse e-mail avec un nom d'affichage optionnel. Retourne `''` si l'adresse est invalide. Les caractères de contrôle du nom (retours à la ligne notamment) sont remplacés par des espaces, pour éviter toute injection dans un en-tête.
     *
     * @static
     * @method formatDisplay
     * @param {string} email - Adresse e-mail.
     * @param {string} [displayName=''] - Nom d'affichage associé.
     * @returns {string} Adresse formatée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Avec nom d'affichage</caption>
     * console.log(NEmail.formatDisplay('support@nlib.dev', 'Support NLib'));
     * // 'Support NLib <support@nlib.dev>'
     *
     * @example <caption>Exemple 2 : Sans nom d'affichage ou adresse invalide</caption>
     * console.log(NEmail.formatDisplay('  Support@NLib.dev ')); // 'support@nlib.dev'
     * console.log(NEmail.formatDisplay('pas un email', 'X'));   // ''
     */
    static formatDisplay(email, displayName = '') {
        const normalized = NEmail.normalize(email);
        if (!normalized) {
            return '';
        }
        const name = typeof displayName === 'string'
            ? displayName.replace(/[\x00-\x1F\x7F]+/g, ' ').replace(/\s+/g, ' ').trim()
            : '';
        if (name.length === 0) {
            return normalized;
        }
        const escaped = name.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        return /[,<>@;:\\"]/.test(name)
            ? `"${escaped}" <${normalized}>`
            : `${escaped} <${normalized}>`;
    }

    /**
     * Extrait les adresses e-mail valides présentes dans un texte, normalisées. Une adresse contenant des caractères non ASCII (ex. `éric@x.com`) est ignorée entièrement, et jamais tronquée.
     *
     * @static
     * @method extractFromText
     * @param {string} text - Texte source.
     * @param {boolean} [unique=true] - Dédoublonne les résultats si `true`.
     * @returns {string[]} Liste des adresses e-mail extraites.
     *
     * @example <caption>Exemple 1 : Extraire plusieurs adresses</caption>
     * console.log(NEmail.extractFromText('Contactez dev@nlib.dev ou sales@nlib.dev.'));
     * // ['dev@nlib.dev', 'sales@nlib.dev']
     *
     * @example <caption>Exemple 2 : Dédoublonnage et adresses accentuées ignorées</caption>
     * console.log(NEmail.extractFromText('Écrire à INFO@nlib.dev et info@nlib.dev'));
     * // ['info@nlib.dev']
     * console.log(NEmail.extractFromText('éric@x.com')); // []
     */
    static extractFromText(text, unique = true) {
        if (typeof text !== 'string' || text.length === 0) {
            return [];
        }
        const candidates = text.match(/[\p{L}\p{N}.!#$%&'*+/=?^_`{|}~-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu) || [];
        const results = [];
        const seen = new Set();

        for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i].replace(/\.+$/, '');
            if (NEmail.isValid(candidate)) {
                const normalized = NEmail.normalize(candidate);
                if (!unique || !seen.has(normalized)) {
                    seen.add(normalized);
                    results.push(normalized);
                }
            }
        }
        return results;
    }
}

export default NEmail;
