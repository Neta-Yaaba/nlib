/**
 * @file NUrl.js
 * @module @nlib/js-backend/utils/NUrl
 * @description Classe utilitaire statique pour la validation, la décomposition, la construction,
 * la normalisation, la manipulation des paramètres de requête et l'obfuscation d'identifiants d'URL.
 */

import { NCrypto } from './NCrypto.js';

/**
 * @class NUrl
 * @classdesc Utilitaire statique de gestion et traitement des URLs et paramètres de requête.
 *
 * @example <caption>Exemple 1 : Validation, analyse et extraction</caption>
 * console.log(NUrl.isValid('https://api.nlib.dev/v1/users?page=2')); // true
 * console.log(NUrl.isHttps('https://api.nlib.dev'));                 // true
 * console.log(NUrl.getDomain('https://api.nlib.dev:8080/v1'));       // 'api.nlib.dev'
 *
 * @example <caption>Exemple 2 : Manipulation des paramètres de requête</caption>
 * const url = NUrl.setQueryParams('https://nlib.dev/search', { q: 'sqlite', page: 1 });
 * console.log(url); // 'https://nlib.dev/search?q=sqlite&page=1'
 * console.log(NUrl.getQueryParam(url, 'q')); // 'sqlite'
 *
 * @example <caption>Exemple 3 : Jointure de segments de chemin</caption>
 * console.log(NUrl.join('https://api.nlib.dev/', '/v1/', '/users/42/'));
 * // 'https://api.nlib.dev/v1/users/42'
 */
export class NUrl {

    // =========================================================================
    // Méthodes privées internes (Résolution sécurisée)
    // =========================================================================

    /**
     * Instancie un objet `URL` natif (avec base factice `'http://nlib.local'` si l'URL est relative).
     *
     * @static
     * @private
     * @method #toUrlInstance
     * @param {string} url - Chaîne URL à analyser.
     * @param {string} [base=''] - URL de base optionnelle.
     * @returns {{ instance: URL, isRelative: boolean }|null} Objet contenant l'instance `URL` ou `null`.
     *
     * @example <caption>Exemple 1 : URL absolue</caption>
     * // this.#toUrlInstance('https://nlib.dev/api') -> { instance: URL, isRelative: false }
     *
     * @example <caption>Exemple 2 : URL relative</caption>
     * // this.#toUrlInstance('/api/users?id=1') -> { instance: URL, isRelative: true }
     */
    static #toUrlInstance(url, base = '') {
        if (typeof url !== 'string') {
            return null;
        }
        const trimmed = url.trim();
        if (trimmed.length === 0) {
            return null;
        }
        try {
            if (base) {
                return { instance: new URL(trimmed, base), isRelative: false };
            }
            return { instance: new URL(trimmed), isRelative: false };
        } catch {
            const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
            const hasRelativePrefix = trimmed.startsWith('/')
                || trimmed.startsWith('?')
                || trimmed.startsWith('#')
                || trimmed.startsWith('./')
                || trimmed.startsWith('../');
            const isRelativePath = !hasScheme
                && !trimmed.startsWith('//')
                && (hasRelativePrefix || !/\s/.test(trimmed));
            if (isRelativePath) {
                try {
                    return {
                        instance: new URL(trimmed, 'http://nlib.local'),
                        isRelative: true
                    };
                } catch {
                    return null;
                }
            }
            return null;
        }
    }

    /**
     * Formate l'instance `URL` en chaîne en conservant son caractère relatif ou absolu.
     *
     * @static
     * @private
     * @method #formatUrlInstance
     * @param {URL} instance - Instance `URL`.
     * @param {boolean} isRelative - Indique si l'URL d'origine était relative.
     * @returns {string} Chaîne URL reconstruite.
     *
     * @example <caption>Exemple 1 : Reconstruction absolue</caption>
     * // this.#formatUrlInstance(urlObj, false) -> 'https://nlib.dev/path?a=1'
     *
     * @example <caption>Exemple 2 : Reconstruction relative</caption>
     * // this.#formatUrlInstance(urlObj, true) -> '/path?a=1'
     */
    static #formatUrlInstance(instance, isRelative) {
        if (!isRelative) {
            return instance.toString();
        }
        return `${instance.pathname}${instance.search}${instance.hash}`;
    }

    /**
     * Convertit un objet ou une chaîne JSON en objet simple, ou retourne `fallback`.
     *
     * @static
     * @private
     * @method #parseObject
     * @param {any} value - Valeur à analyser.
     * @param {Object|null} [fallback={}] - Valeur de repli si l'entrée n'est pas un objet valide.
     * @returns {Object|null} Objet simple extrait ou `fallback`.
     *
     * @example <caption>Exemple 1 : Objet déjà formé</caption>
     * // this.#parseObject({ a: 1 }) -> { a: 1 }
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // this.#parseObject('{"a":1}') -> { a: 1 }
     */
    static #parseObject(value, fallback = {}) {
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            return value;
        }
        if (typeof value === 'string') {
            const trimmed = value.trim();
            if (!trimmed.startsWith('{')) {
                return fallback;
            }
            try {
                const parsed = JSON.parse(trimmed);
                return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
                    ? parsed
                    : fallback;
            } catch {
                return fallback;
            }
        }
        return fallback;
    }

    /**
     * Convertit une chaîne Base64 standard en Base64URL (RFC 4648 §5).
     *
     * @static
     * @private
     * @method #toBase64Url
     * @param {string} base64 - Chaîne Base64 standard.
     * @returns {string} Chaîne Base64URL sans remplissage `=`.
     *
     * @example <caption>Exemple 1 : Conversion Base64 vers Base64URL</caption>
     * // this.#toBase64Url('ab+d/w==') -> 'ab-d_w'
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * // this.#toBase64Url('') -> ''
     */
    static #toBase64Url(base64) {
        if (typeof base64 !== 'string' || base64.length === 0) {
            return '';
        }
        return base64
            .replace(/\+/g, '-')
            .replace(/\//g, '_')
            .replace(/=+$/, '');
    }

    /**
     * Convertit une chaîne Base64URL (RFC 4648 §5) en Base64 standard.
     *
     * @static
     * @private
     * @method #fromBase64Url
     * @param {string} base64Url - Chaîne Base64URL.
     * @returns {string} Chaîne Base64 standard avec remplissage `=`, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Conversion Base64URL vers Base64</caption>
     * // this.#fromBase64Url('ab-d_w') -> 'ab+d/w=='
     *
     * @example <caption>Exemple 2 : Chaîne invalide</caption>
     * // this.#fromBase64Url('   ') -> ''
     */
    static #fromBase64Url(base64Url) {
        if (typeof base64Url !== 'string') {
            return '';
        }
        const trimmed = base64Url.trim();
        if (trimmed.length === 0) {
            return '';
        }
        let b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4 !== 0) {
            b64 += '=';
        }
        return b64;
    }

    /**
     * Calcule une somme de contrôle 16 bits à partir d'une clé et d'une charge utile.
     *
     * @static
     * @private
     * @method #computeIdChecksum
     * @param {Uint8Array} keyBytes - Octets de la clé.
     * @param {Uint8Array} payloadBytes - Octets de la charge utile.
     * @returns {number} Somme de contrôle sur 16 bits.
     *
     * @example <caption>Exemple 1 : Calcul de checksum</caption>
     * // this.#computeIdChecksum(keyBytes, payloadBytes) -> 0..65535
     *
     * @example <caption>Exemple 2 : Vérification d'intégrité</caption>
     * // this.#computeIdChecksum(keyBytes, payloadBytes) === extractedChecksum
     */
    static #computeIdChecksum(keyBytes, payloadBytes) {
        let checksum = 0x5a3c;
        for (let i = 0; i < keyBytes.length; i++) {
            checksum = ((checksum << 5) - checksum + keyBytes[i]) & 0xffff;
        }
        for (let i = 0; i < payloadBytes.length; i++) {
            checksum = ((checksum << 5) - checksum + payloadBytes[i]) & 0xffff;
        }
        return checksum;
    }

    /**
     * Applique un masquage XOR réversible octet par octet avec la clé fournie.
     *
     * @static
     * @private
     * @method #xorIdBytes
     * @param {Uint8Array} bytes - Tableau d'octets à transformer sur place.
     * @param {Uint8Array} keyBytes - Octets de la clé.
     * @returns {Uint8Array} Tableau d'octets transformé.
     *
     * @example <caption>Exemple 1 : Masquage</caption>
     * // this.#xorIdBytes(combined, keyBytes)
     *
     * @example <caption>Exemple 2 : Démasquage</caption>
     * // this.#xorIdBytes(combined, keyBytes)
     */
    static #xorIdBytes(bytes, keyBytes) {
        for (let i = 0; i < bytes.length; i++) {
            const k = keyBytes[i % keyBytes.length] ^ ((i * 31 + 17) & 0xff);
            bytes[i] = bytes[i] ^ k;
        }
        return bytes;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Vérifications
    // =========================================================================

    /**
     * Vérifie si la valeur fournie est une URL valide.
     *
     * @static
     * @method isValid
     * @param {any} url - Valeur à tester.
     * @param {Object|string} [options={}] - Options de validation (objet ou JSON).
     * @param {string[]} [options.allowedProtocols=['http:', 'https:']] - Protocoles autorisés (un tableau vide rejette toute URL absolue).
     * @param {boolean} [options.allowRelative=false] - Si `true`, accepte également les chemins relatifs.
     * @param {boolean} [options.requireTld=true] - Si `true`, exige un TLD (ou `'localhost'` / adresse IPv4 ou IPv6) sur le nom d'hôte.
     * @returns {boolean} `true` si l'URL est valide selon les critères, sinon `false`.
     *
     * @example <caption>Exemple 1 : URLs HTTP/HTTPS valides</caption>
     * console.log(NUrl.isValid('https://nlib.dev/docs'));     // true
     * console.log(NUrl.isValid('http://localhost:3000/api')); // true
     *
     * @example <caption>Exemple 2 : URL relative avec allowRelative</caption>
     * console.log(NUrl.isValid('/api/users'));                          // false
     * console.log(NUrl.isValid('/api/users', { allowRelative: true })); // true
     */
    static isValid(url, options = {}) {
        if (typeof url !== 'string' || url.trim().length === 0) {
            return false;
        }
        const opts = NUrl.#parseObject(options, {});
        const allowRelative = opts.allowRelative ?? false;
        const resolved = NUrl.#toUrlInstance(url);
        if (!resolved) {
            return false;
        }
        if (resolved.isRelative) {
            return allowRelative;
        }

        let allowedProtocols = ['http:', 'https:'];
        if (Array.isArray(opts.allowedProtocols)) {
            allowedProtocols = opts.allowedProtocols
                .filter((p) => typeof p === 'string' && p.trim().length > 0)
                .map((p) => {
                    const lower = p.trim().toLowerCase();
                    return lower.endsWith(':') ? lower : `${lower}:`;
                });
            if (allowedProtocols.length === 0) {
                return false;
            }
        }

        if (!allowedProtocols.includes(resolved.instance.protocol.toLowerCase())) {
            return false;
        }

        const requireTld = opts.requireTld ?? true;
        if (requireTld) {
            const host = resolved.instance.hostname.toLowerCase();
            const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
            const isIpv4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
            const isIpv6 = host.startsWith('[') && host.endsWith(']');
            const hasTld = host.includes('.') && !host.startsWith('.') && !host.endsWith('.');
            if (!isLocal && !isIpv4 && !isIpv6 && !hasTld) {
                return false;
            }
        }

        return true;
    }

    /**
     * Vérifie si une URL utilise un protocole sécurisé (`https:` ou `wss:`).
     *
     * @static
     * @method isHttps
     * @param {string} url - URL à tester.
     * @returns {boolean} `true` si le protocole est `https:` ou `wss:`, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL HTTPS sécurisée</caption>
     * console.log(NUrl.isHttps('https://nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : URL HTTP non chiffrée</caption>
     * console.log(NUrl.isHttps('http://nlib.dev'));  // false
     */
    static isHttps(url) {
        const resolved = NUrl.#toUrlInstance(url);
        if (!resolved || resolved.isRelative) {
            return false;
        }
        const proto = resolved.instance.protocol.toLowerCase();
        return proto === 'https:' || proto === 'wss:';
    }

    /**
     * Vérifie si l'URL commence par un schéma explicite.
     *
     * @static
     * @method isAbsolute
     * @param {string} url - URL à tester.
     * @returns {boolean} `true` si l'URL est absolue, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL absolue</caption>
     * console.log(NUrl.isAbsolute('https://nlib.dev/v1')); // true
     *
     * @example <caption>Exemple 2 : Chemin relatif</caption>
     * console.log(NUrl.isAbsolute('/v1/users'));           // false
     */
    static isAbsolute(url) {
        if (typeof url !== 'string') {
            return false;
        }
        return /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(url.trim());
    }

    /**
     * Vérifie si la valeur est une URL relative reconnue.
     *
     * @static
     * @method isRelative
     * @param {string} url - URL à tester.
     * @returns {boolean} `true` si l'URL est relative, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL relative</caption>
     * console.log(NUrl.isRelative('/dashboard/settings')); // true
     *
     * @example <caption>Exemple 2 : URL absolue</caption>
     * console.log(NUrl.isRelative('https://nlib.dev'));    // false
     */
    static isRelative(url) {
        const resolved = NUrl.#toUrlInstance(url);
        return Boolean(resolved?.isRelative);
    }

    /**
     * Vérifie si deux URLs partagent la même origine (`protocol + hostname + port`).
     *
     * @static
     * @method isSameOrigin
     * @param {string} urlA - Première URL.
     * @param {string} urlB - Seconde URL.
     * @returns {boolean} `true` si les deux URLs ont la même origine, sinon `false`.
     *
     * @example <caption>Exemple 1 : Même origine</caption>
     * console.log(NUrl.isSameOrigin('https://nlib.dev/a', 'https://nlib.dev/b?x=1')); // true
     *
     * @example <caption>Exemple 2 : Origines différentes</caption>
     * console.log(NUrl.isSameOrigin('https://nlib.dev', 'https://api.nlib.dev')); // false
     */
    static isSameOrigin(urlA, urlB) {
        const resA = NUrl.#toUrlInstance(urlA);
        const resB = NUrl.#toUrlInstance(urlB);
        if (!resA || !resB || resA.isRelative || resB.isRelative) {
            return false;
        }
        const originA = resA.instance.origin;
        const originB = resB.instance.origin;
        return originA !== 'null' && originB !== 'null' && originA === originB;
    }

    /**
     * Compare deux URLs après normalisation.
     *
     * @static
     * @method equals
     * @param {string} urlA - Première URL.
     * @param {string} urlB - Seconde URL.
     * @param {Object|string} [options={}] - Options de normalisation (`stripHash`, `stripTrailingSlash`, `stripQuery`, `sortQuery`).
     * @returns {boolean} `true` si les deux URLs sont équivalentes, sinon `false`.
     *
     * @example <caption>Exemple 1 : Paramètres de requête dans un ordre différent</caption>
     * console.log(NUrl.equals(
     *     'https://nlib.dev/items?b=2&a=1',
     *     'https://nlib.dev/items/?a=1&b=2'
     * )); // true
     *
     * @example <caption>Exemple 2 : Ignorer l'ancre #hash</caption>
     * console.log(NUrl.equals(
     *     'https://nlib.dev/docs#intro',
     *     'https://nlib.dev/docs',
     *     { stripHash: true }
     * )); // true
     */
    static equals(urlA, urlB, options = {}) {
        const normA = NUrl.normalize(urlA, options);
        const normB = NUrl.normalize(urlB, options);
        if (!normA || !normB) {
            return false;
        }
        return normA === normB;
    }

    // =========================================================================
    // Méthodes publiques — Décomposition & Extraction de Composants (Parsing)
    // =========================================================================

    /**
     * Décompose une URL en un objet structuré contenant ses composants, ou retourne `null` si invalide.
     *
     * @static
     * @method parse
     * @param {string} url - URL à analyser.
     * @returns {{
     *   href: string,
     *   protocol: string,
     *   origin: string,
     *   host: string,
     *   hostname: string,
     *   port: string,
     *   pathname: string,
     *   search: string,
     *   query: Object<string, string|string[]>,
     *   hash: string,
     *   username: string,
     *   password: string,
     *   isRelative: boolean
     * }|null} Objet détaillant les parties de l'URL, ou `null`.
     *
     * @example <caption>Exemple 1 : Décomposer une URL complète</caption>
     * const info = NUrl.parse('https://api.nlib.dev:8443/v1/users?role=admin#top');
     * console.log(info.protocol, info.hostname, info.port); // 'https' 'api.nlib.dev' '8443'
     *
     * @example <caption>Exemple 2 : Décomposer une URL relative</caption>
     * const rel = NUrl.parse('/articles?page=3');
     * console.log(rel.isRelative, rel.pathname, rel.query); // true '/articles' { page: '3' }
     */
    static parse(url) {
        const resolved = NUrl.#toUrlInstance(url);
        if (!resolved) {
            return null;
        }
        const { instance, isRelative } = resolved;
        return {
            href: NUrl.#formatUrlInstance(instance, isRelative),
            protocol: isRelative ? '' : instance.protocol.replace(/:$/, '').toLowerCase(),
            origin: isRelative ? '' : instance.origin,
            host: isRelative ? '' : instance.host,
            hostname: isRelative ? '' : instance.hostname,
            port: isRelative ? '' : instance.port,
            pathname: instance.pathname,
            search: instance.search,
            query: NUrl.parseQueryString(instance.search),
            hash: instance.hash.replace(/^#/, ''),
            username: isRelative ? '' : instance.username,
            password: isRelative ? '' : instance.password,
            isRelative
        };
    }

    /**
     * Extrait le protocole sans les deux-points (`'https'`, `'http'`), ou `''` si relatif ou invalide.
     *
     * @static
     * @method getProtocol
     * @param {string} url - URL cible.
     * @returns {string} Protocole en minuscules ou `''`.
     *
     * @example <caption>Exemple 1 : Extraire le protocole</caption>
     * console.log(NUrl.getProtocol('https://nlib.dev')); // 'https'
     *
     * @example <caption>Exemple 2 : Chemin relatif</caption>
     * console.log(NUrl.getProtocol('/chemin/local'));    // ''
     */
    static getProtocol(url) {
        return NUrl.parse(url)?.protocol ?? '';
    }

    /**
     * Extrait le nom de domaine (`hostname`, sans le port) d'une URL.
     *
     * @static
     * @method getDomain
     * @param {string} url - URL cible.
     * @param {boolean} [stripWww=false] - Si `true`, retire le préfixe `'www.'`.
     * @returns {string} Nom de domaine ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le domaine</caption>
     * console.log(NUrl.getDomain('https://www.nlib.dev:8080/docs')); // 'www.nlib.dev'
     *
     * @example <caption>Exemple 2 : Sans le préfixe www.</caption>
     * console.log(NUrl.getDomain('https://www.nlib.dev/docs', true)); // 'nlib.dev'
     */
    static getDomain(url, stripWww = false) {
        const hostname = NUrl.parse(url)?.hostname ?? '';
        if (!hostname) {
            return '';
        }
        return stripWww ? hostname.replace(/^www\./i, '') : hostname;
    }

    /**
     * Extrait le chemin (`pathname`) d'une URL.
     *
     * @static
     * @method getPath
     * @param {string} url - URL cible.
     * @returns {string} Chemin de l'URL ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le chemin</caption>
     * console.log(NUrl.getPath('https://nlib.dev/v1/users?id=10')); // '/v1/users'
     *
     * @example <caption>Exemple 2 : URL racine</caption>
     * console.log(NUrl.getPath('https://nlib.dev')); // '/'
     */
    static getPath(url) {
        return NUrl.parse(url)?.pathname ?? '';
    }

    /**
     * Découpe le chemin (`pathname`) d'une URL en un tableau de segments décodés.
     *
     * @static
     * @method getPathSegments
     * @param {string} url - URL ou chemin à découper.
     * @returns {string[]} Tableau des segments du chemin.
     *
     * @example <caption>Exemple 1 : Extraire les segments</caption>
     * console.log(NUrl.getPathSegments('https://nlib.dev/api/v1/users/42/'));
     * // ['api', 'v1', 'users', '42']
     *
     * @example <caption>Exemple 2 : URL racine</caption>
     * console.log(NUrl.getPathSegments('https://nlib.dev/')); // []
     */
    static getPathSegments(url) {
        const pathname = NUrl.getPath(url);
        if (!pathname) {
            return [];
        }
        return pathname
            .split('/')
            .filter((seg) => seg.length > 0)
            .map((seg) => {
                try {
                    return decodeURIComponent(seg);
                } catch {
                    return seg;
                }
            });
    }

    /**
     * Extrait l'ancre (`hash` sans le `'#'`) d'une URL.
     *
     * @static
     * @method getHash
     * @param {string} url - URL cible.
     * @returns {string} Valeur du hash ou `''`.
     *
     * @example <caption>Exemple 1 : Extraire l'ancre</caption>
     * console.log(NUrl.getHash('https://nlib.dev/guide#installation')); // 'installation'
     *
     * @example <caption>Exemple 2 : URL sans ancre</caption>
     * console.log(NUrl.getHash('https://nlib.dev/guide')); // ''
     */
    static getHash(url) {
        return NUrl.parse(url)?.hash ?? '';
    }

    // =========================================================================
    // Méthodes publiques — Gestion des Paramètres de Requête (Query String)
    // =========================================================================

    /**
     * Convertit une chaîne de requête ou une URL complète en objet clé-valeur (en ignorant les clés de prototype réservées).
     *
     * @static
     * @method parseQueryString
     * @param {string} queryOrUrl - Chaîne de requête ou URL complète.
     * @returns {Object<string, string|string[]>} Objet contenant les paramètres décodés.
     *
     * @example <caption>Exemple 1 : Analyser les paramètres d'une URL</caption>
     * console.log(NUrl.parseQueryString('https://nlib.dev/search?q=nlib&lang=fr'));
     * // { q: 'nlib', lang: 'fr' }
     *
     * @example <caption>Exemple 2 : Paramètres multiples avec la même clé</caption>
     * console.log(NUrl.parseQueryString('?tag=js&tag=php'));
     * // { tag: ['js', 'php'] }
     */
    static parseQueryString(queryOrUrl) {
        if (typeof queryOrUrl !== 'string' || queryOrUrl.trim().length === 0) {
            return {};
        }
        let searchPart = queryOrUrl.trim();
        const hashIdx = searchPart.indexOf('#');
        if (hashIdx !== -1) {
            searchPart = searchPart.slice(0, hashIdx);
        }
        const qIdx = searchPart.indexOf('?');
        if (qIdx !== -1) {
            searchPart = searchPart.slice(qIdx + 1);
        } else if (
            searchPart.includes('://')
            || searchPart.startsWith('/')
            || (!searchPart.includes('=') && searchPart.includes('/'))
        ) {
            return {};
        }

        const params = new URLSearchParams(searchPart);
        const result = {};
        for (const [key, value] of params.entries()) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
                continue;
            }
            if (Object.prototype.hasOwnProperty.call(result, key)) {
                if (Array.isArray(result[key])) {
                    result[key].push(value);
                } else {
                    result[key] = [result[key], value];
                }
            } else {
                result[key] = value;
            }
        }
        return result;
    }

    /**
     * Sérialise un objet de paramètres en chaîne de requête URL encodée.
     *
     * @static
     * @method stringifyQueryParams
     * @param {Object<string, any>|string} params - Objet ou chaîne JSON contenant les paramètres.
     * @param {boolean} [prefixQuestionMark=false] - Si `true`, préfixe la chaîne non vide par `'?'`.
     * @returns {string} Chaîne de requête encodée.
     *
     * @example <caption>Exemple 1 : Sérialiser un objet en Query String</caption>
     * console.log(NUrl.stringifyQueryParams({ q: 'nlib framework', page: 2 }));
     * // 'q=nlib+framework&page=2'
     *
     * @example <caption>Exemple 2 : Avec le préfixe '?'</caption>
     * console.log(NUrl.stringifyQueryParams({ active: true }, true));
     * // '?active=true'
     */
    static stringifyQueryParams(params, prefixQuestionMark = false) {
        const obj = NUrl.#parseObject(params, null);
        if (!obj) {
            return '';
        }
        const searchParams = new URLSearchParams();
        const keys = Object.keys(obj);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const val = obj[key];
            if (val === undefined || val === null) {
                continue;
            }
            if (Array.isArray(val)) {
                for (let j = 0; j < val.length; j++) {
                    if (val[j] !== undefined && val[j] !== null) {
                        searchParams.append(key, String(val[j]));
                    }
                }
            } else {
                searchParams.append(key, String(val));
            }
        }
        const str = searchParams.toString();
        if (!str) {
            return '';
        }
        return prefixQuestionMark ? `?${str}` : str;
    }

    /**
     * Récupère la valeur d'un paramètre de requête spécifique dans une URL.
     *
     * @static
     * @method getQueryParam
     * @param {string} url - URL cible.
     * @param {string} paramName - Nom du paramètre à récupérer.
     * @param {any} [fallback=null] - Valeur retournée si le paramètre est absent.
     * @returns {string|string[]|any} Valeur du paramètre ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire un paramètre existant</caption>
     * console.log(NUrl.getQueryParam('https://nlib.dev/items?id=42', 'id')); // '42'
     *
     * @example <caption>Exemple 2 : Paramètre absent avec valeur par défaut</caption>
     * console.log(NUrl.getQueryParam('https://nlib.dev/items', 'page', '1')); // '1'
     */
    static getQueryParam(url, paramName, fallback = null) {
        if (typeof paramName !== 'string' || paramName.length === 0) {
            return fallback;
        }
        const query = NUrl.parseQueryString(url);
        return Object.prototype.hasOwnProperty.call(query, paramName) ? query[paramName] : fallback;
    }

    /**
     * Ajoute, met à jour ou supprime (`null`/`undefined`) des paramètres de requête dans une URL.
     *
     * @static
     * @method setQueryParams
     * @param {string} url - URL initiale (absolue ou relative).
     * @param {Object<string, any>|string} params - Dictionnaire ou chaîne JSON des paramètres à définir.
     * @returns {string} Nouvelle URL avec les paramètres mis à jour.
     *
     * @example <caption>Exemple 1 : Ajouter et modifier des paramètres</caption>
     * console.log(NUrl.setQueryParams('https://nlib.dev/users?page=1', { page: 2, limit: 20 }));
     * // 'https://nlib.dev/users?page=2&limit=20'
     *
     * @example <caption>Exemple 2 : Sur une URL relative</caption>
     * console.log(NUrl.setQueryParams('/api/items', { sort: 'asc' }));
     * // '/api/items?sort=asc'
     */
    static setQueryParams(url, params) {
        const resolved = NUrl.#toUrlInstance(url);
        const obj = NUrl.#parseObject(params, null);
        if (!resolved || !obj) {
            return typeof url === 'string' ? url : '';
        }
        const { instance, isRelative } = resolved;
        const keys = Object.keys(obj);

        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const val = obj[key];
            instance.searchParams.delete(key);
            if (val === undefined || val === null) {
                continue;
            }
            if (Array.isArray(val)) {
                for (let j = 0; j < val.length; j++) {
                    if (val[j] !== undefined && val[j] !== null) {
                        instance.searchParams.append(key, String(val[j]));
                    }
                }
            } else {
                instance.searchParams.set(key, String(val));
            }
        }

        return NUrl.#formatUrlInstance(instance, isRelative);
    }

    /**
     * Supprime un ou plusieurs paramètres de requête d'une URL.
     *
     * @static
     * @method removeQueryParams
     * @param {string} url - URL initiale.
     * @param {string|string[]} paramNames - Nom du paramètre (ou tableau de noms) à supprimer.
     * @returns {string} URL nettoyée des paramètres indiqués.
     *
     * @example <caption>Exemple 1 : Supprimer un paramètre unique</caption>
     * console.log(NUrl.removeQueryParams('https://nlib.dev/page?token=secret&id=5', 'token'));
     * // 'https://nlib.dev/page?id=5'
     *
     * @example <caption>Exemple 2 : Supprimer plusieurs paramètres</caption>
     * console.log(NUrl.removeQueryParams('https://nlib.dev/page?utm_source=x&utm_medium=y&id=1', ['utm_source', 'utm_medium']));
     * // 'https://nlib.dev/page?id=1'
     */
    static removeQueryParams(url, paramNames) {
        const resolved = NUrl.#toUrlInstance(url);
        if (!resolved) {
            return '';
        }
        const { instance, isRelative } = resolved;
        const names = Array.isArray(paramNames) ? paramNames : [paramNames];
        for (let i = 0; i < names.length; i++) {
            if (typeof names[i] === 'string') {
                instance.searchParams.delete(names[i]);
            }
        }
        return NUrl.#formatUrlInstance(instance, isRelative);
    }

    // =========================================================================
    // Méthodes publiques — Construction, Jointure & Normalisation
    // =========================================================================

    /**
     * Assemble une URL de base et des segments de chemin en normalisant les séparateurs `/`.
     *
     * @static
     * @method join
     * @param {...string} segments - Base URL et segments de chemin à joindre.
     * @returns {string} URL ou chemin joint.
     *
     * @example <caption>Exemple 1 : Joindre une base et plusieurs segments</caption>
     * console.log(NUrl.join('https://api.nlib.dev/', '/v1/', '/users/', 'profile'));
     * // 'https://api.nlib.dev/v1/users/profile'
     *
     * @example <caption>Exemple 2 : Joindre des chemins relatifs</caption>
     * console.log(NUrl.join('/assets/', '/images/', 'logo.png'));
     * // '/assets/images/logo.png'
     */
    static join(...segments) {
        const valid = segments
            .filter((s) => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim());

        if (valid.length === 0) {
            return '';
        }

        const first = valid[0];
        const hasLeadingSlash = first.startsWith('/');
        const protocolMatch = /^([a-zA-Z][a-zA-Z\d+\-.]*:\/\/)(.*)$/.exec(first);

        let prefix = '';
        const cleanedParts = [];

        if (protocolMatch) {
            const scheme = protocolMatch[1];
            const isFileRoot = scheme.toLowerCase() === 'file://' && protocolMatch[2].startsWith('/');
            prefix = isFileRoot ? 'file:///' : scheme;
            const restFirst = protocolMatch[2].replace(/^\/+|\/+$/g, '');
            if (restFirst) {
                cleanedParts.push(restFirst);
            }
        } else {
            const cleanedFirst = first.replace(/^\/+|\/+$/g, '');
            if (cleanedFirst) {
                cleanedParts.push(cleanedFirst);
            }
        }

        for (let i = 1; i < valid.length; i++) {
            const part = valid[i].replace(/^\/+|\/+$/g, '');
            if (part) {
                cleanedParts.push(part);
            }
        }

        const joined = cleanedParts.join('/');
        if (prefix) {
            return `${prefix}${joined}`;
        }
        return hasLeadingSlash ? `/${joined}` : joined;
    }

    /**
     * Construit une URL complète à partir d'un objet de configuration.
     *
     * @static
     * @method build
     * @param {Object|string} [parts={}] - Composants de l'URL à construire (objet ou JSON).
     * @param {string} [parts.base] - URL de base.
     * @param {string} [parts.protocol='https'] - Protocole si `base` n'est pas fourni.
     * @param {string} [parts.hostname=''] - Nom d'hôte si `base` n'est pas fourni.
     * @param {number|string} [parts.port=''] - Port éventuel.
     * @param {string|string[]} [parts.path=''] - Chemin ou tableau de segments de chemin.
     * @param {Object<string, any>|string} [parts.query={}] - Paramètres de requête.
     * @param {string} [parts.hash=''] - Ancre (`#hash`).
     * @returns {string} URL complète construite, ou `''` si le protocole est invalide.
     *
     * @example <caption>Exemple 1 : Construire à partir d'une base, d'un chemin et d'une query</caption>
     * console.log(NUrl.build({
     *     base: 'https://api.nlib.dev',
     *     path: ['v1', 'products'],
     *     query: { category: 'books', limit: 10 },
     *     hash: 'results'
     * }));
     * // 'https://api.nlib.dev/v1/products?category=books&limit=10#results'
     *
     * @example <caption>Exemple 2 : Construire à partir de protocol, hostname et port</caption>
     * console.log(NUrl.build({
     *     protocol: 'http',
     *     hostname: 'localhost',
     *     port: 8080,
     *     path: '/health'
     * }));
     * // 'http://localhost:8080/health'
     */
    static build(parts = {}) {
        const cfg = NUrl.#parseObject(parts, null);
        if (!cfg) {
            return '';
        }

        let baseStr = '';
        if (typeof cfg.base === 'string' && cfg.base.trim().length > 0) {
            baseStr = cfg.base.trim();
        } else if (typeof cfg.hostname === 'string' && cfg.hostname.trim().length > 0) {
            let proto = cfg.protocol ?? 'https';
            if (typeof proto !== 'string') {
                return '';
            }
            proto = proto.trim() || 'https';
            proto = proto.replace(/:\/?\/?$/, '');
            if (!/^[a-zA-Z][a-zA-Z\d+\-.]*$/.test(proto)) {
                return '';
            }
            const host = cfg.hostname.trim();
            const hasPort = typeof cfg.port === 'number'
                ? Number.isFinite(cfg.port) && cfg.port > 0
                : typeof cfg.port === 'string' && cfg.port.trim().length > 0;
            const port = hasPort ? `:${String(cfg.port).trim()}` : '';
            baseStr = `${proto}://${host}${port}`;
        }

        const pathSegments = Array.isArray(cfg.path) ? cfg.path : [cfg.path || ''];
        let fullUrl = baseStr ? NUrl.join(baseStr, ...pathSegments) : NUrl.join(...pathSegments);

        if (!fullUrl) {
            return '';
        }

        if (cfg.query) {
            const queryObj = NUrl.#parseObject(cfg.query, null);
            if (queryObj) {
                fullUrl = NUrl.setQueryParams(fullUrl, queryObj);
            }
        }

        if (typeof cfg.hash === 'string') {
            const cleanHash = cfg.hash.trim().replace(/^#/, '');
            if (cleanHash.length > 0) {
                fullUrl = `${fullUrl.split('#')[0]}#${cleanHash}`;
            }
        }

        return fullUrl;
    }

    /**
     * Normalise une URL (casse du domaine, slash final, tri des paramètres de requête, suppression optionnelle du hash ou de la query).
     *
     * @static
     * @method normalize
     * @param {string} url - URL à normaliser.
     * @param {Object|string} [options={}] - Options de normalisation (objet ou JSON).
     * @param {boolean} [options.stripTrailingSlash=true] - Si `true`, retire le `'/'` final du chemin (hors racine `'/'`).
     * @param {boolean} [options.stripHash=false] - Si `true`, retire l'ancre `#...`.
     * @param {boolean} [options.stripQuery=false] - Si `true`, retire tous les paramètres `?a=1...`.
     * @param {boolean} [options.sortQuery=true] - Si `true`, trie les paramètres de requête par ordre alphabétique.
     * @returns {string} URL normalisée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Normaliser le slash final et trier la Query String</caption>
     * console.log(NUrl.normalize('HTTPS://NLib.DEV/api/users/?z=2&a=1'));
     * // 'https://nlib.dev/api/users?a=1&z=2'
     *
     * @example <caption>Exemple 2 : Retirer la Query String et le Hash</caption>
     * console.log(NUrl.normalize('https://nlib.dev/page/?ref=mail#top', {
     *     stripQuery: true,
     *     stripHash: true
     * }));
     * // 'https://nlib.dev/page'
     */
    static normalize(url, options = {}) {
        const resolved = NUrl.#toUrlInstance(url);
        if (!resolved) {
            return '';
        }
        const { instance, isRelative } = resolved;
        const opts = NUrl.#parseObject(options, {});
        const stripTrailingSlash = opts.stripTrailingSlash ?? true;
        const stripHash = opts.stripHash ?? false;
        const stripQuery = opts.stripQuery ?? false;
        const sortQuery = opts.sortQuery ?? true;

        if (stripTrailingSlash && instance.pathname.length > 1) {
            instance.pathname = instance.pathname.replace(/\/+$/, '');
        }
        if (stripQuery) {
            instance.search = '';
        } else if (sortQuery) {
            instance.searchParams.sort();
        }
        if (stripHash) {
            instance.hash = '';
        }

        return NUrl.#formatUrlInstance(instance, isRelative);
    }

    // =========================================================================
    // Méthodes publiques — Encodage, Décodage & Obfuscation d'ID / Texte pour URL
    // =========================================================================

    /**
     * Encode une chaîne de caractères (ou composant d'URL) au format RFC 3986.
     *
     * @static
     * @method encode
     * @param {string|number} value - Texte ou valeur à encoder pour l'URL.
     * @returns {string} Chaîne encodée, ou `''` si la valeur ne peut pas être encodée.
     *
     * @example <caption>Exemple 1 : Encoder un paramètre contenant des caractères spéciaux</caption>
     * console.log(NUrl.encode('a&b=c?d/e')); // 'a%26b%3Dc%3Fd%2Fe'
     *
     * @example <caption>Exemple 2 : Encoder des parenthèses et apostrophes</caption>
     * console.log(NUrl.encode("l'été (2026)")); // 'l%27%C3%A9t%C3%A9%20%282026%29'
     */
    static encode(value) {
        if (value === null || value === undefined) {
            return '';
        }
        try {
            return encodeURIComponent(String(value)).replace(
                /[!'()*]/g,
                (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
            );
        } catch {
            return '';
        }
    }

    /**
     * Décode une chaîne encodée pour l'URL (gère aussi `'+'` issu des formulaires).
     *
     * @static
     * @method decode
     * @param {string} encodedValue - Chaîne encodée à décoder.
     * @returns {string} Chaîne décodée.
     *
     * @example <caption>Exemple 1 : Décoder un composant d'URL</caption>
     * console.log(NUrl.decode('a%26b%3Dc%3Fd%2Fe')); // 'a&b=c?d/e'
     *
     * @example <caption>Exemple 2 : Décoder une chaîne contenant des '+'</caption>
     * console.log(NUrl.decode('Bonjour+le+monde')); // 'Bonjour le monde'
     */
    static decode(encodedValue) {
        if (typeof encodedValue !== 'string' || encodedValue.length === 0) {
            return '';
        }
        try {
            return decodeURIComponent(encodedValue.replace(/\+/g, '%20'));
        } catch {
            return encodedValue;
        }
    }

    /**
     * Encode une chaîne de texte en Base64URL (RFC 4648 §5).
     *
     * @static
     * @method encodeBase64Url
     * @param {string|number} text - Texte ou valeur à encoder en Base64URL.
     * @returns {string} Jeton Base64URL.
     *
     * @example <caption>Exemple 1 : Encoder un texte pour une URL</caption>
     * const token = NUrl.encodeBase64Url('user:42|role:admin');
     * console.log(token); // 'dXNlcjo0Mnxyb2xlOmFkbWlu'
     *
     * @example <caption>Exemple 2 : Encoder puis décoder</caption>
     * const token = NUrl.encodeBase64Url('https://nlib.dev/?a=1&b=2');
     * console.log(NUrl.decodeBase64Url(token)); // 'https://nlib.dev/?a=1&b=2'
     */
    static encodeBase64Url(text) {
        if (text === null || text === undefined || text === '') {
            return '';
        }
        return NUrl.#toBase64Url(NCrypto.encodeBase64(String(text)));
    }

    /**
     * Décode une chaîne Base64URL (RFC 4648 §5) en texte UTF-8.
     *
     * @static
     * @method decodeBase64Url
     * @param {string} base64Url - Jeton Base64URL à décoder.
     * @returns {string} Texte décodé, ou `''` si le jeton est invalide.
     *
     * @example <caption>Exemple 1 : Décoder un jeton Base64URL</caption>
     * console.log(NUrl.decodeBase64Url('dXNlcjo0Mnxyb2xlOmFkbWlu')); // 'user:42|role:admin'
     *
     * @example <caption>Exemple 2 : Jeton invalide</caption>
     * console.log(NUrl.decodeBase64Url('***invalide***')); // ''
     */
    static decodeBase64Url(base64Url) {
        const b64 = NUrl.#fromBase64Url(base64Url);
        if (!b64) {
            return '';
        }
        return NCrypto.decodeBase64(b64);
    }

    /**
     * Masque un identifiant de route sous forme d'un jeton réversible.
     *
     * @static
     * @method encodeId
     * @param {number|string} idOrValue - Identifiant ou texte à masquer.
     * @param {string} [salt='nlib-url-key'] - Clé de mélange utilisée pour encoder et décoder la valeur.
     * @returns {string} Jeton obfusqué, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Masquer un ID numérique</caption>
     * const maskedId = NUrl.encodeId(42, 'mon-secret');
     * console.log(NUrl.decodeId(maskedId, 'mon-secret', true)); // 42
     *
     * @example <caption>Exemple 2 : Masquer une clé composite</caption>
     * const token = NUrl.encodeId('facture:2026:105', 'mon-secret');
     * console.log(NUrl.decodeId(token, 'mon-secret')); // 'facture:2026:105'
     */
    static encodeId(idOrValue, salt = 'nlib-url-key') {
        if (idOrValue === null || idOrValue === undefined || idOrValue === '') {
            return '';
        }
        const rawStr = String(idOrValue);
        const keyStr = typeof salt === 'string' && salt.length > 0 ? salt : 'nlib-url-key';
        const encoder = new TextEncoder();
        const keyBytes = encoder.encode(keyStr);
        const payloadBytes = encoder.encode(rawStr);
        const checksum = NUrl.#computeIdChecksum(keyBytes, payloadBytes);

        const combined = new Uint8Array(2 + payloadBytes.length);
        combined[0] = (checksum >>> 8) & 0xff;
        combined[1] = checksum & 0xff;
        combined.set(payloadBytes, 2);

        NUrl.#xorIdBytes(combined, keyBytes);
        return NUrl.#toBase64Url(NCrypto.bytesToBase64(combined));
    }

    /**
     * Décode et vérifie l'intégrité d'un identifiant ou texte obfusqué avec `encodeId()`.
     *
     * @static
     * @method decodeId
     * @param {string} token - Jeton obfusqué extrait de l'URL.
     * @param {string} [salt='nlib-url-key'] - Clé utilisée lors de l'appel à `encodeId()`.
     * @param {boolean} [asNumber=false] - Si `true`, convertit le résultat en `number` s'il est numérique.
     * @returns {string|number|null} Valeur originale décodée, ou `null` si invalide ou altéré.
     *
     * @example <caption>Exemple 1 : Décoder un ID numérique en nombre</caption>
     * const token = NUrl.encodeId(42, 'mon-secret');
     * console.log(NUrl.decodeId(token, 'mon-secret', true)); // 42
     *
     * @example <caption>Exemple 2 : Mauvais secret</caption>
     * const token = NUrl.encodeId(42, 'mon-secret');
     * console.log(NUrl.decodeId(token, 'autre-secret')); // null
     */
    static decodeId(token, salt = 'nlib-url-key', asNumber = false) {
        const b64 = NUrl.#fromBase64Url(token);
        if (!b64) {
            return null;
        }
        try {
            const combined = NCrypto.base64ToBytes(b64);
            if (combined.length < 3) {
                return null;
            }

            const keyStr = typeof salt === 'string' && salt.length > 0 ? salt : 'nlib-url-key';
            const keyBytes = new TextEncoder().encode(keyStr);

            NUrl.#xorIdBytes(combined, keyBytes);

            const extractedChecksum = (combined[0] << 8) | combined[1];
            const payloadBytes = combined.slice(2);
            const expectedChecksum = NUrl.#computeIdChecksum(keyBytes, payloadBytes);

            if (extractedChecksum !== expectedChecksum) {
                return null;
            }

            const decodedStr = new TextDecoder().decode(payloadBytes);
            if (asNumber) {
                if (decodedStr.trim().length === 0) {
                    return null;
                }
                const num = Number(decodedStr);
                return Number.isFinite(num) ? num : null;
            }
            return decodedStr;
        } catch {
            return null;
        }
    }
}

export default NUrl;

