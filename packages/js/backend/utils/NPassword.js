/**
 * @file NPassword.js
 * @module @nlib/js-backend/utils/NPassword
 * @description Classe utilitaire statique pour la validation, l'évaluation, la génération et le hachage de mots de passe.
 */

import { NCrypto } from './NCrypto.js';

/**
 * @class NPassword
 * @classdesc Utilitaire statique de validation, génération et hachage de mots de passe et codes PIN.
 *
 * @example <caption>Exemple 1 : Validation et évaluation</caption>
 * console.log(NPassword.isValid('NLib#2026!Secure')); // true
 * console.log(NPassword.evaluate('NLib#2026!Secure'));
 *
 * @example <caption>Exemple 2 : Génération de mot de passe et code PIN</caption>
 * console.log(NPassword.generate(16));
 * console.log(NPassword.generatePin(6));
 *
 * @example <caption>Exemple 3 : Hachage et vérification</caption>
 * const hashStr = await NPassword.hash('MonMotDePasseSecret!');
 * if (hashStr !== null) {
 *     console.log(await NPassword.verify('MonMotDePasseSecret!', hashStr)); // true
 * }
 */
export class NPassword {

    // =========================================================================
    // Méthodes privées internes (Aléatoire cryptographique & Options)
    // =========================================================================

    /**
     * Retourne un entier aléatoire non biaisé compris dans `[0, max - 1]`.
     *
     * @static
     * @private
     * @method #randomIndex
     * @param {number} max - Borne supérieure exclusive.
     * @returns {number|null} Entier aléatoire, ou `null` si une source cryptographique est indisponible.
     *
     * @example <caption>Exemple 1 : Index aléatoire</caption>
     * // Interne : #randomIndex(10) -> 0..9
     *
     * @example <caption>Exemple 2 : Index sur alphabet de 64 caractères</caption>
     * // Interne : #randomIndex(64) -> 0..63
     */
    static #randomIndex(max) {
        const limit = Math.max(1, Math.trunc(max));
        if (!NCrypto.isWebCryptoAvailable()) {
            return null;
        }

        const maxValid = 0x100000000 - (0x100000000 % limit);
        while (true) {
            const bytes = NCrypto.randomBytes(4);
            if (bytes.length !== 4) {
                return null;
            }
            const val = (
                (bytes[0] << 24) |
                (bytes[1] << 16) |
                (bytes[2] << 8) |
                bytes[3]
            ) >>> 0;
            if (val < maxValid) {
                return val % limit;
            }
        }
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
     * // Interne : #parseOptions({ minLength: 10 }) -> { minLength: 10 }
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : #parseOptions('{"requireSpecial":false}') -> { requireSpecial: false }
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

    // =========================================================================
    // Méthodes publiques — Validation, Critères & Évaluation de Robustesse
    // =========================================================================

    /**
     * Vérifie si un mot de passe respecte les règles de sécurité spécifiées.
     *
     * @static
     * @method isValid
     * @param {any} password - Mot de passe à valider.
     * @param {Object|string} [options={}] - Critères de validation.
     * @param {number} [options.minLength=8] - Longueur minimale requise.
     * @param {number} [options.maxLength=128] - Longueur maximale autorisée.
     * @param {boolean} [options.requireUppercase=true] - Exige au moins une majuscule.
     * @param {boolean} [options.requireLowercase=true] - Exige au moins une minuscule.
     * @param {boolean} [options.requireNumber=true] - Exige au moins un chiffre.
     * @param {boolean} [options.requireSpecial=true] - Exige au moins un caractère spécial.
     * @param {boolean} [options.disallowSpaces=false] - Interdit les espaces si `true`.
     * @returns {boolean} `true` si le mot de passe est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Règles par défaut</caption>
     * console.log(NPassword.isValid('NLib#2026')); // true
     * console.log(NPassword.isValid('nlib2026'));  // false
     *
     * @example <caption>Exemple 2 : Règles personnalisées</caption>
     * console.log(NPassword.isValid('NLib2026', { requireSpecial: false })); // true
     */
    static isValid(password, options = {}) {
        if (typeof password !== 'string') {
            return false;
        }
        return NPassword.evaluate(password, options).isValid;
    }

    /**
     * Évalue la robustesse d'un mot de passe et retourne son score, son niveau, son entropie et les règles manquantes.
     *
     * @static
     * @method evaluate
     * @param {string} password - Mot de passe à analyser.
     * @param {Object|string} [options={}] - Critères de validation.
     * @returns {{
     *   score: number,
     *   level: 'very-weak'|'weak'|'medium'|'strong'|'very-strong',
     *   entropy: number,
     *   isValid: boolean,
     *   missingRules: string[]
     * }} Rapport d'évaluation.
     *
     * @example <caption>Exemple 1 : Mot de passe fort</caption>
     * const res = NPassword.evaluate('NLib@2026#Framework!');
     * console.log(res.level, res.isValid); // 'very-strong' true
     *
     * @example <caption>Exemple 2 : Mot de passe faible</caption>
     * const res = NPassword.evaluate('abc');
     * console.log(res.missingRules); // ['minLength', 'uppercase', 'number', 'special']
     */
    static evaluate(password, options = {}) {
        if (typeof password !== 'string') {
            return {
                score: 0,
                level: 'very-weak',
                entropy: 0,
                isValid: false,
                missingRules: ['minLength', 'uppercase', 'lowercase', 'number', 'special']
            };
        }

        const opts = NPassword.#parseOptions(options);
        const rawMin = Number(opts?.minLength);
        const rawMax = Number(opts?.maxLength);
        const minLength = Number.isFinite(rawMin) ? Math.trunc(rawMin) : 8;
        const maxLength = Number.isFinite(rawMax) ? Math.trunc(rawMax) : 128;
        const requireUppercase = opts?.requireUppercase !== false;
        const requireLowercase = opts?.requireLowercase !== false;
        const requireNumber = opts?.requireNumber !== false;
        const requireSpecial = opts?.requireSpecial !== false;
        const disallowSpaces = opts?.disallowSpaces === true;

        const hasLower = /[a-z]/.test(password);
        const hasUpper = /[A-Z]/.test(password);
        const hasDigit = /\d/.test(password);
        const hasSpecial = /[^a-zA-Z0-9\s]/.test(password);
        const hasSpace = /\s/.test(password);

        const missingRules = [];
        if (password.length === 0) missingRules.push('nonEmpty');
        if (password.length < minLength) missingRules.push('minLength');
        if (password.length > maxLength) missingRules.push('maxLength');
        if (requireUppercase && !hasUpper) missingRules.push('uppercase');
        if (requireLowercase && !hasLower) missingRules.push('lowercase');
        if (requireNumber && !hasDigit) missingRules.push('number');
        if (requireSpecial && !hasSpecial) missingRules.push('special');
        if (disallowSpaces && hasSpace) missingRules.push('noSpaces');

        const entropy = NPassword.calculateEntropy(password);

        // Calcul du score sur 100
        let score = Math.min(40, password.length * 3);
        if (hasLower) score += 10;
        if (hasUpper) score += 15;
        if (hasDigit) score += 15;
        if (hasSpecial) score += 20;

        // Pénalités pour répétitions (ex: 'aaaa') ou mots de passe courants
        if (/(.)\1{2,}/.test(password)) {
            score = Math.max(0, score - 15);
        }
        if (NPassword.isCommon(password)) {
            score = Math.min(score, 15);
        }
        score = Math.max(0, Math.min(100, score));

        let level = 'very-weak';
        if (score >= 85) level = 'very-strong';
        else if (score >= 70) level = 'strong';
        else if (score >= 50) level = 'medium';
        else if (score >= 30) level = 'weak';

        return {
            score,
            level,
            entropy,
            isValid: missingRules.length === 0,
            missingRules
        };
    }

    /**
     * Estime l'entropie en bits d'un mot de passe à partir des caractères distincts utilisés.
     *
     * @static
     * @method calculateEntropy
     * @param {string} password - Mot de passe à mesurer.
     * @returns {number} Estimation d'entropie en bits arrondie à 1 décimale.
     *
     * @example <caption>Exemple 1 : Entropie simple vs complexe</caption>
     * console.log(NPassword.calculateEntropy('123456'));
     * console.log(NPassword.calculateEntropy('NLib#2026! Framework'));
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * console.log(NPassword.calculateEntropy('')); // 0
     */
    static calculateEntropy(password) {
        if (typeof password !== 'string' || password.length === 0) {
            return 0;
        }
        const characters = Array.from(password);
        let poolSize = 0;
        if (/[a-z]/.test(password)) poolSize += 26;
        if (/[A-Z]/.test(password)) poolSize += 26;
        if (/\d/.test(password)) poolSize += 10;
        if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;

        if (poolSize === 0) {
            return 0;
        }
        const uniqueCharacterCount = new Set(characters).size;
        const rawBits = uniqueCharacterCount * Math.log2(poolSize);
        return Math.round(rawBits * 10) / 10;
    }

    /**
     * Vérifie si un mot de passe fait partie des mots de passe courants connus.
     *
     * @static
     * @method isCommon
     * @param {string} password - Mot de passe à vérifier.
     * @returns {boolean} `true` si le mot de passe est courant, sinon `false`.
     *
     * @example <caption>Exemple 1 : Mot de passe courant</caption>
     * console.log(NPassword.isCommon('Azerty123')); // true
     * console.log(NPassword.isCommon('123456789')); // true
     *
     * @example <caption>Exemple 2 : Mot de passe robuste</caption>
     * console.log(NPassword.isCommon('k9#Lm2!pQ8@vX4')); // false
     */
    static isCommon(password) {
        if (typeof password !== 'string' || password.trim().length === 0) {
            return true;
        }
        const cleaned = password.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        const blacklist = [
            '123', '1234', '12345', '123456', '1234567', '12345678', '123456789',
            '1234567890', '000000', '111111', '11111111', '123123', '123321', '121212',
            'password', 'password1', 'password123', 'passw0rd', 'passer', 'passer123',
            'qwerty', 'qwerty123', 'qwertyuiop', 'azerty', 'azerty123', 'azertyuiop',
            'abc123', 'admin', 'admin123', 'administrator', 'root', 'welcome', 'welcome1',
            'letmein', 'login', 'secret', 'iloveyou', 'monkey', 'dragon', 'sunshine',
            'football', 'baseball', 'master', 'shadow', 'princess', 'trustno1',
            'hello', 'bonjour', 'motdepasse', 'motdepasse123', 'soleil', 'test', 'test123'
        ];
        return blacklist.includes(cleaned);
    }

    // =========================================================================
    // Méthodes publiques — Génération de Mots de Passe & Codes PIN / OTP
    // =========================================================================

    /**
     * Génère un mot de passe aléatoire selon les options fournies.
     *
     * @static
     * @method generate
     * @param {number} [length=16] - Longueur du mot de passe.
     * @param {Object|string} [options={}] - Options de génération.
     * @param {boolean} [options.uppercase=true] - Inclut les majuscules si `true`.
     * @param {boolean} [options.lowercase=true] - Inclut les minuscules si `true`.
     * @param {boolean} [options.numbers=true] - Inclut les chiffres si `true`.
     * @param {boolean} [options.symbols=true] - Inclut les symboles si `true`.
     * @param {boolean} [options.excludeSimilar=false] - Exclut les caractères ambigus si `true`.
     * @returns {string|null} Mot de passe généré, ou `null` si une source cryptographique est indisponible.
     *
     * @example <caption>Exemple 1 : Mot de passe fort de 16 caractères</caption>
     * const pwd = NPassword.generate(16);
     * if (pwd !== null) console.log(pwd.length, NPassword.isValid(pwd)); // 16 true
     *
     * @example <caption>Exemple 2 : Sans symboles ni caractères ambigus</caption>
     * const code = NPassword.generate(12, { symbols: false, excludeSimilar: true });
     * if (code !== null) console.log(code.length); // 12
     */
    static generate(length = 16, options = {}) {
        const opts = NPassword.#parseOptions(options);
        const rawLength = Number(length);
        const size = Math.max(4, Number.isFinite(rawLength) ? Math.trunc(rawLength) : 16);
        const useUpper = opts?.uppercase !== false;
        const useLower = opts?.lowercase !== false;
        const useNumbers = opts?.numbers !== false;
        const useSymbols = opts?.symbols !== false;
        const excludeSimilar = opts?.excludeSimilar === true;

        const upperChars = excludeSimilar ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const lowerChars = excludeSimilar ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
        const numberChars = excludeSimilar ? '23456789' : '0123456789';
        const symbolChars = '!@#$%^&*()-_=+[]{}<>?';

        const pools = [];
        if (useUpper) pools.push(upperChars);
        if (useLower) pools.push(lowerChars);
        if (useNumbers) pools.push(numberChars);
        if (useSymbols) pools.push(symbolChars);

        if (pools.length === 0) {
            pools.push(lowerChars);
        }

        const allChars = pools.join('');
        const passwordChars = [];

        // Garantir au moins 1 caractère de chaque catégorie demandée
        for (let i = 0; i < pools.length && passwordChars.length < size; i++) {
            const pool = pools[i];
            const index = NPassword.#randomIndex(pool.length);
            if (index === null) {
                return null;
            }
            passwordChars.push(pool[index]);
        }

        // Compléter le reste de la longueur
        while (passwordChars.length < size) {
            const index = NPassword.#randomIndex(allChars.length);
            if (index === null) {
                return null;
            }
            passwordChars.push(allChars[index]);
        }

        // Mélange de Fisher-Yates cryptographique
        for (let i = passwordChars.length - 1; i > 0; i--) {
            const j = NPassword.#randomIndex(i + 1);
            if (j === null) {
                return null;
            }
            const tmp = passwordChars[i];
            passwordChars[i] = passwordChars[j];
            passwordChars[j] = tmp;
        }

        return passwordChars.join('');
    }

    /**
     * Génère un code PIN ou OTP numérique.
     *
     * @static
     * @method generatePin
     * @param {number} [length=6] - Nombre de chiffres.
     * @returns {string|null} Code généré, ou `null` si une source cryptographique est indisponible.
     *
     * @example <caption>Exemple 1 : Code OTP à 6 chiffres</caption>
     * const pin = NPassword.generatePin(6);
     * if (pin !== null) console.log(pin);
     *
     * @example <caption>Exemple 2 : Code PIN à 4 chiffres</caption>
     * const pin = NPassword.generatePin(4);
     * if (pin !== null) console.log(pin.length); // 4
     */
    static generatePin(length = 6) {
        const rawLength = Number(length);
        const size = Math.max(1, Number.isFinite(rawLength) ? Math.trunc(rawLength) : 6);
        let pin = '';
        for (let i = 0; i < size; i++) {
            const digit = NPassword.#randomIndex(10);
            if (digit === null) {
                return null;
            }
            pin += String(digit);
        }
        return pin;
    }

    // =========================================================================
    // Méthodes publiques — Hachage Salé (PBKDF2-SHA256) & Vérification
    // =========================================================================

    /**
     * Dérive une empreinte PBKDF2-HMAC-SHA256 à partir d'un mot de passe, d'un nombre d'itérations et d'un sel.
     *
     * @static
     * @private
     * @async
     * @method #deriveHash
     * @param {string} password - Mot de passe en clair.
     * @param {number} iterations - Nombre d'itérations PBKDF2.
     * @param {Uint8Array} saltBytes - Sel binaire.
     * @returns {Promise<string|null>} Empreinte formatée, ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Dérivation pour hash()</caption>
     * // Interne : await NPassword.#deriveHash(password, 600000, saltBytes)
     *
     * @example <caption>Exemple 2 : Dérivation pour verify()</caption>
     * // Interne : await NPassword.#deriveHash(plainPassword, iterations, saltBytes)
     */
    static async #deriveHash(password, iterations, saltBytes) {
        if (!NCrypto.isWebCryptoAvailable() || typeof globalThis.crypto.subtle.importKey !== 'function') {
            return null;
        }

        try {
            const saltHex = Array.from(saltBytes)
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
            const pwdBytes = new TextEncoder().encode(password);
            const baseKey = await globalThis.crypto.subtle.importKey(
                'raw',
                pwdBytes,
                { name: 'PBKDF2' },
                false,
                ['deriveBits']
            );
            const derivedBuffer = await globalThis.crypto.subtle.deriveBits(
                {
                    name: 'PBKDF2',
                    salt: saltBytes,
                    iterations,
                    hash: 'SHA-256'
                },
                baseKey,
                256
            );
            const derivedBytes = new Uint8Array(derivedBuffer);
            const hashHex = Array.from(derivedBytes)
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');

            return `$pbkdf2-sha256$${iterations}$${saltHex}$${hashHex}`;
        } catch {
            return null;
        }
    }

    /**
     * Crée une empreinte sécurisée à partir d'un mot de passe.
     *
     * @static
     * @async
     * @method hash
     * @param {string} password - Mot de passe en clair.
     * @returns {Promise<string|null>} Empreinte formatée, ou `null` si le mot de passe est invalide ou si le hachage échoue.
     *
     * @example <caption>Exemple 1 : Hachage sécurisé</caption>
     * const hashed = await NPassword.hash('MonSecret#2026');
     * if (hashed !== null) console.log(hashed.startsWith('$pbkdf2-sha256$600000$')); // true
     *
     * @example <caption>Exemple 2 : Hachage puis vérification</caption>
     * const hashed = await NPassword.hash('MonSecret#2026');
     * if (hashed !== null) console.log(await NPassword.verify('MonSecret#2026', hashed)); // true
     */
    static async hash(password) {
        if (typeof password !== 'string' || password.length === 0) {
            return null;
        }

        const saltBytes = NCrypto.randomBytes(16);
        if (saltBytes.length !== 16) {
            return null;
        }

        const derived = await NPassword.#deriveHash(password, 600000, saltBytes);
        return derived;
    }

    /**
     * Vérifie si un mot de passe correspond à une empreinte générée par `hash()`.
     *
     * @static
     * @async
     * @method verify
     * @param {string} plainPassword - Mot de passe en clair.
     * @param {string} storedHash - Empreinte stockée.
     * @returns {Promise<boolean>} `true` si le mot de passe correspond, sinon `false`.
     *
     * @example <caption>Exemple 1 : Mot de passe valide</caption>
     * const h = await NPassword.hash('Secret#2026!');
     * if (h !== null) console.log(await NPassword.verify('Secret#2026!', h)); // true
     *
     * @example <caption>Exemple 2 : Mot de passe erroné</caption>
     * const h = await NPassword.hash('Secret#2026!');
     * if (h !== null) console.log(await NPassword.verify('AutreMotDePasse', h)); // false
     */
    static async verify(plainPassword, storedHash) {
        if (typeof plainPassword !== 'string' || typeof storedHash !== 'string') {
            return false;
        }
        const parts = storedHash.split('$');
        // Format attendu : ['', 'pbkdf2-sha256', iterations, saltHex, hashHex]
        if (parts.length !== 5 || parts[1] !== 'pbkdf2-sha256') {
            return false;
        }
        const iterations = Number(parts[2]);
        const saltHex = parts[3];
        const hashHex = parts[4];
        const maxIterations = 1000000;
        if (
            !Number.isInteger(iterations) ||
            iterations < 1000 ||
            iterations > maxIterations ||
            saltHex.length !== 32 ||
            !/^[0-9a-fA-F]{32}$/.test(saltHex) ||
            !/^[0-9a-fA-F]{64}$/.test(hashHex)
        ) {
            return false;
        }

        const saltBytes = new Uint8Array(saltHex.length / 2);
        for (let i = 0; i < saltBytes.length; i++) {
            saltBytes[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
        }

        const recomputed = await NPassword.#deriveHash(plainPassword, iterations, saltBytes);
        if (!recomputed) {
            return false;
        }
        return NPassword.timingSafeEquals(recomputed, storedHash);
    }

    /**
     * Compare deux chaînes sans s'arrêter à leur première différence.
     *
     * @static
     * @method timingSafeEquals
     * @param {string} a - Première chaîne.
     * @param {string} b - Seconde chaîne.
     * @returns {boolean} `true` si les deux chaînes sont identiques, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes identiques</caption>
     * console.log(NPassword.timingSafeEquals('token_123', 'token_123')); // true
     *
     * @example <caption>Exemple 2 : Chaînes différentes</caption>
     * console.log(NPassword.timingSafeEquals('token_123', 'token_124')); // false
     */
    static timingSafeEquals(a, b) {
        if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0) {
            return false;
        }
        const maxLen = Math.max(a.length, b.length);
        let diff = a.length ^ b.length;
        for (let i = 0; i < maxLen; i++) {
            const codeA = i < a.length ? a.charCodeAt(i) : 0;
            const codeB = i < b.length ? b.charCodeAt(i) : 0;
            diff |= codeA ^ codeB;
        }
        return diff === 0;
    }
}

export default NPassword;
