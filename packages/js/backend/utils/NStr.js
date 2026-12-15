/**
 * @file NStr.js
 * @module @nlib/js-backend/utils/NStr
 * @description Classe utilitaire statique de validation, de comparaison, de transformation et de formatage de chaînes de caractères.
 */

/**
 * @class NStr
 * @classdesc Utilitaire statique de validation, de comparaison, de transformation et de formatage de chaînes de caractères. Les longueurs et positions sont exprimées en points de code Unicode, sauf indication contraire.
 *
 * @example <caption>Exemple 1 : Nettoyage d'accents et génération d'un slug d'URL</caption>
 * const sansAccents = NStr.removeAccents('Écosystème Universel Événement');
 * const slug = NStr.slugify('Écosystème Universel Événement !');
 * console.log(sansAccents); // 'Ecosysteme Universel Evenement'
 * console.log(slug);        // 'ecosysteme-universel-evenement'
 *
 * @example <caption>Exemple 2 : Conversion de casse (camelCase, PascalCase, snake_case, kebab-case)</caption>
 * console.log(NStr.toCamelCase('date_creation_utilisateur'));  // 'dateCreationUtilisateur'
 * console.log(NStr.toPascalCase('date_creation_utilisateur')); // 'DateCreationUtilisateur'
 * console.log(NStr.toKebabCase('DateCreationUtilisateur'));    // 'date-creation-utilisateur'
 *
 * @example <caption>Exemple 3 : Interpolation de gabarit et troncature</caption>
 * const message = NStr.template('Bonjour {nom}, vous avez {nb} messages.', { nom: 'Neta', nb: 5 });
 * console.log(NStr.truncate(message, 20)); // 'Bonjour Neta, vou...'
 */
export class NStr {

    // =========================================================================
    // Propriétés privées internes
    // =========================================================================

    /**
     * Nombre maximal de caractères générés par `random()` et `uid()`.
     * @type {number}
     * @private
     */
    static #MAX_RANDOM_LENGTH = 4096;

    /**
     * Alphabet alphanumérique par défaut de `random()`.
     * @type {string}
     * @private
     */
    static #ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

    /**
     * Correspondances des lettres sans décomposition Unicode vers leur équivalent latin usuel.
     * @type {Object<string, string>}
     * @private
     */
    static #LETTER_MAP = {
        'œ': 'oe', 'Œ': 'OE', 'æ': 'ae', 'Æ': 'AE', 'ß': 'ss', 'ẞ': 'SS',
        'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D',
        'ð': 'd', 'Ð': 'D', 'þ': 'th', 'Þ': 'TH'
    };

    // =========================================================================
    // Méthodes publiques — Vérifications (Validation)
    // =========================================================================

    /**
     * Vérifie si la valeur fournie est une chaîne de caractères (`string` ou `String`).
     *
     * @static
     * @method isString
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est une chaîne de caractères, sinon `false`.
     *
     * @example <caption>Exemple 1 : Tester une chaîne valide</caption>
     * console.log(NStr.isString('NLib')); // true
     * console.log(NStr.isString(''));     // true
     *
     * @example <caption>Exemple 2 : Tester des valeurs qui ne sont pas des chaînes</caption>
     * console.log(NStr.isString(123));  // false
     * console.log(NStr.isString(null)); // false
     */
    static isString(value) {
        return typeof value === 'string' || value instanceof String;
    }

    /**
     * Vérifie si une chaîne est vide, `null`, `undefined` ou composée uniquement d'espaces blancs.
     *
     * @static
     * @method isEmpty
     * @param {any} text - Texte à vérifier.
     * @returns {boolean} `true` si le texte est vide ou ne contient que des espaces, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes vides, espaces ou null</caption>
     * console.log(NStr.isEmpty(''));    // true
     * console.log(NStr.isEmpty('   ')); // true
     * console.log(NStr.isEmpty(null));  // true
     *
     * @example <caption>Exemple 2 : Chaîne contenant du texte</caption>
     * console.log(NStr.isEmpty('NLib')); // false
     */
    static isEmpty(text) {
        return NStr.#toText(text).trim().length === 0;
    }

    /**
     * Vérifie si deux chaînes sont égales selon les options de comparaison. Si l'un des deux textes vaut `null` ou `undefined`, le résultat est `false`.
     *
     * @static
     * @method equals
     * @param {string} textA - Première chaîne à comparer.
     * @param {string} textB - Deuxième chaîne à comparer.
     * @param {Object|string|boolean} [options={}] - Options de comparaison (objet, chaîne JSON, ou booléen `caseSensitive`).
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules.
     * @param {boolean} [options.ignoreSpecialChars=false] - Si `true`, ignore les caractères non alphanumériques (ponctuation, espaces, symboles).
     * @param {boolean} [options.ignoreAccents=false] - Si `true`, ignore les accents et signes diacritiques.
     * @param {boolean} [options.ignoreSpaces=false] - Si `true`, ignore tous les espaces blancs.
     * @param {boolean} [options.trim=false] - Si `true`, ignore les espaces au début et à la fin.
     * @returns {boolean} `true` si les deux chaînes sont égales selon les options, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison stricte par défaut</caption>
     * console.log(NStr.equals('NLib', 'NLib')); // true
     * console.log(NStr.equals('NLib', 'nlib')); // false
     *
     * @example <caption>Exemple 2 : Comparaison insensible à la casse et aux accents</caption>
     * console.log(NStr.equals('Éléphant #1 !', 'elephant 1', {
     *     caseSensitive: false,
     *     ignoreSpecialChars: true,
     *     ignoreAccents: true
     * })); // true
     */
    static equals(textA, textB, options = {}) {
        if (textA === null || textA === undefined || textB === null || textB === undefined) {
            return false;
        }
        return NStr.#prepareComparison(textA, options) === NStr.#prepareComparison(textB, options);
    }

    /**
     * Vérifie si une chaîne contient une sous-chaîne selon les options de comparaison. Une recherche vide ou une valeur `null` ou `undefined` donne `false`.
     *
     * @static
     * @method contains
     * @param {string} text - Texte source dans lequel chercher.
     * @param {string} search - Sous-chaîne recherchée.
     * @param {Object|string|boolean} [options={}] - Options de comparaison (objet, chaîne JSON, ou booléen `caseSensitive`).
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules.
     * @param {boolean} [options.ignoreSpecialChars=false] - Si `true`, ignore les caractères non alphanumériques.
     * @param {boolean} [options.ignoreAccents=false] - Si `true`, ignore les accents.
     * @param {boolean} [options.ignoreSpaces=false] - Si `true`, ignore tous les espaces blancs.
     * @returns {boolean} `true` si `search` est trouvé dans `text` selon les options, sinon `false`.
     *
     * @example <caption>Exemple 1 : Recherche sensible à la casse</caption>
     * console.log(NStr.contains('Architecture NLib', 'NLib')); // true
     * console.log(NStr.contains('Architecture NLib', 'nlib')); // false
     *
     * @example <caption>Exemple 2 : Recherche insensible à la casse et aux accents</caption>
     * console.log(NStr.contains('Écosystème NLib', 'ecosysteme', {
     *     caseSensitive: false,
     *     ignoreAccents: true
     * })); // true
     */
    static contains(text, search, options = {}) {
        if (text === null || text === undefined || search === null || search === undefined) {
            return false;
        }
        const target = NStr.#prepareComparison(search, options);
        if (target.length === 0) {
            return false;
        }
        return NStr.#prepareComparison(text, options).includes(target);
    }

    /**
     * Vérifie si une chaîne commence par un préfixe selon les options de comparaison. Un préfixe vide ou une valeur `null` ou `undefined` donne `false`.
     *
     * @static
     * @method startsWith
     * @param {string} text - Texte source.
     * @param {string} prefix - Préfixe recherché.
     * @param {Object|string|boolean} [options={}] - Options de comparaison.
     * @returns {boolean} `true` si `text` commence par `prefix` selon les options, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérification standard sensible à la casse</caption>
     * console.log(NStr.startsWith('NObject.js', 'NObject')); // true
     *
     * @example <caption>Exemple 2 : Vérification en ignorant la casse et les accents</caption>
     * console.log(NStr.startsWith('Événement système', 'evenement', {
     *     caseSensitive: false,
     *     ignoreAccents: true
     * })); // true
     */
    static startsWith(text, prefix, options = {}) {
        if (text === null || text === undefined || prefix === null || prefix === undefined) {
            return false;
        }
        const target = NStr.#prepareComparison(prefix, options);
        if (target.length === 0) {
            return false;
        }
        return NStr.#prepareComparison(text, options).startsWith(target);
    }

    /**
     * Vérifie si une chaîne se termine par un suffixe selon les options de comparaison. Un suffixe vide ou une valeur `null` ou `undefined` donne `false`.
     *
     * @static
     * @method endsWith
     * @param {string} text - Texte source.
     * @param {string} suffix - Suffixe recherché.
     * @param {Object|string|boolean} [options={}] - Options de comparaison.
     * @returns {boolean} `true` si `text` se termine par `suffix` selon les options, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier l'extension d'un fichier</caption>
     * console.log(NStr.endsWith('NStr.js', '.js')); // true
     *
     * @example <caption>Exemple 2 : Vérification insensible à la casse</caption>
     * console.log(NStr.endsWith('IMAGE.PNG', '.png', { caseSensitive: false })); // true
     */
    static endsWith(text, suffix, options = {}) {
        if (text === null || text === undefined || suffix === null || suffix === undefined) {
            return false;
        }
        const target = NStr.#prepareComparison(suffix, options);
        if (target.length === 0) {
            return false;
        }
        return NStr.#prepareComparison(text, options).endsWith(target);
    }

    /**
     * Vérifie si une chaîne ne contient que des caractères alphanumériques ASCII (lettres non accentuées et chiffres).
     *
     * @static
     * @method isAlphanumeric
     * @param {string} text - Chaîne à tester.
     * @returns {boolean} `true` si la chaîne est alphanumérique et non vide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaîne alphanumérique valide</caption>
     * console.log(NStr.isAlphanumeric('NLib2026')); // true
     *
     * @example <caption>Exemple 2 : Chaîne contenant des symboles, espaces ou accents</caption>
     * console.log(NStr.isAlphanumeric('NLib 2026!')); // false
     * console.log(NStr.isAlphanumeric('Éléphant'));   // false
     */
    static isAlphanumeric(text) {
        return /^[a-zA-Z0-9]+$/.test(NStr.#toText(text));
    }

    /**
     * Retourne la position de la première ou de la dernière occurrence d'une sous-chaîne, ou `-1` si elle est absente. La position est toujours celle de la chaîne originale, même si les options modifient la longueur du texte (accents, casse).
     *
     * @static
     * @method indexOf
     * @param {string} text - Texte dans lequel chercher.
     * @param {string} search - Sous-chaîne recherchée.
     * @param {Object|string} [options={}] - Options de recherche (objet ou chaîne JSON).
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules (alias `ignoreCase`).
     * @param {boolean} [options.ignoreAccents=false] - Si `true`, ignore les accents.
     * @param {number} [options.fromIndex] - Position originale à partir de laquelle démarrer la recherche.
     * @param {boolean} [options.last=false] - Si `true`, recherche la dernière occurrence.
     * @returns {number} Position de l'occurrence trouvée, ou `-1` si absente.
     *
     * @example <caption>Exemple 1 : Recherche standard et insensible à la casse</caption>
     * console.log(NStr.indexOf('Architecture NLib', 'NLib')); // 13
     * console.log(NStr.indexOf('Un Éléphant', 'elephant', { caseSensitive: false, ignoreAccents: true })); // 3
     *
     * @example <caption>Exemple 2 : Position originale après une ligature</caption>
     * console.log(NStr.indexOf('œuf', 'uf', { ignoreAccents: true })); // 1
     * console.log(NStr.indexOf('a/b/c', '/', { last: true }));         // 3
     */
    static indexOf(text, search, options = {}) {
        if (text === null || text === undefined || search === null || search === undefined) {
            return -1;
        }
        const opts = NStr.#parseOptions(options);
        const caseInsensitive = opts.caseSensitive === false || opts.ignoreCase === true;
        const ignoreAccents = opts.ignoreAccents === true;
        const original = NStr.#toText(text);
        const source = NStr.#fold(original, ignoreAccents, caseInsensitive);
        const target = NStr.#fold(NStr.#toText(search), ignoreAccents, caseInsensitive).text;
        const from = NStr.#toNumber(opts.fromIndex);
        const hasFrom = Number.isFinite(from);

        if (target === '') {
            const bounded = hasFrom ? Math.min(Math.max(0, Math.trunc(from)), original.length) : null;
            if (opts.last === true) {
                return bounded ?? original.length;
            }
            return bounded ?? 0;
        }

        if (opts.last === true) {
            const maxIndex = hasFrom ? NStr.#lastUnitAtMost(source.origin, from) : source.text.length;
            if (maxIndex < 0) {
                return -1;
            }
            const position = source.text.lastIndexOf(target, maxIndex);
            return position === -1 ? -1 : source.origin[position];
        }

        const startIndex = hasFrom ? NStr.#firstUnitAtLeast(source.origin, from, source.text.length) : 0;
        const position = source.text.indexOf(target, startIndex);
        return position === -1 ? -1 : source.origin[position];
    }

    // =========================================================================
    // Méthodes publiques — Transformations de Casse (Case Conversion)
    // =========================================================================

    /**
     * Convertit tous les caractères d'une chaîne en majuscules. Une valeur absente donne `''`.
     *
     * @static
     * @method toUpper
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte en majuscules.
     *
     * @example <caption>Exemple 1 : Conversion simple</caption>
     * console.log(NStr.toUpper('nlib')); // 'NLIB'
     *
     * @example <caption>Exemple 2 : Valeur null</caption>
     * console.log(NStr.toUpper(null)); // ''
     */
    static toUpper(text) {
        return NStr.#toText(text).toUpperCase();
    }

    /**
     * Convertit tous les caractères d'une chaîne en minuscules. Une valeur absente donne `''`.
     *
     * @static
     * @method toLower
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte en minuscules.
     *
     * @example <caption>Exemple 1 : Conversion simple</caption>
     * console.log(NStr.toLower('NLIB')); // 'nlib'
     *
     * @example <caption>Exemple 2 : Normalisation d'une entrée utilisateur</caption>
     * console.log(NStr.toLower('Admin@Domaine.COM')); // 'admin@domaine.com'
     */
    static toLower(text) {
        return NStr.#toText(text).toLowerCase();
    }

    /**
     * Met la première lettre de la chaîne en majuscule et le reste en minuscules.
     *
     * @static
     * @method capitalize
     * @param {string} text - Texte à formater.
     * @returns {string} Texte avec initiale majuscule.
     *
     * @example <caption>Exemple 1 : Mot tout en minuscules</caption>
     * console.log(NStr.capitalize('bonjour')); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Chaîne tout en majuscules</caption>
     * console.log(NStr.capitalize('BONJOUR MONDE')); // 'Bonjour monde'
     */
    static capitalize(text) {
        const source = NStr.#toText(text);
        if (source.length === 0) {
            return '';
        }
        return source.charAt(0).toUpperCase() + source.slice(1).toLowerCase();
    }

    /**
     * Met la première lettre de chaque mot en majuscule.
     *
     * @static
     * @method toTitleCase
     * @param {string} text - Phrase ou groupe de mots à formater.
     * @returns {string} Texte en Title Case.
     *
     * @example <caption>Exemple 1 : Formater un titre</caption>
     * console.log(NStr.toTitleCase('bienvenue dans nlib')); // 'Bienvenue Dans Nlib'
     *
     * @example <caption>Exemple 2 : Formater un nom complet</caption>
     * console.log(NStr.toTitleCase('JEAN PIERRE')); // 'Jean Pierre'
     */
    static toTitleCase(text) {
        const source = NStr.#toText(text).toLowerCase();
        return source.replace(/(?:^|\s|-|_)\S/g, (match) => match.toUpperCase());
    }

    /**
     * Convertit une chaîne en `camelCase`.
     *
     * @static
     * @method toCamelCase
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte au format `camelCase`.
     *
     * @example <caption>Exemple 1 : Depuis du snake_case</caption>
     * console.log(NStr.toCamelCase('user_first_name')); // 'userFirstName'
     *
     * @example <caption>Exemple 2 : Depuis du kebab-case</caption>
     * console.log(NStr.toCamelCase('background-color-primary')); // 'backgroundColorPrimary'
     */
    static toCamelCase(text) {
        return NStr.#splitWords(text)
            .map((word, index) => (index === 0 ? word.toLowerCase() : NStr.capitalize(word)))
            .join('');
    }

    /**
     * Convertit une chaîne en `PascalCase`.
     *
     * @static
     * @method toPascalCase
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte au format `PascalCase`.
     *
     * @example <caption>Exemple 1 : Depuis du kebab-case</caption>
     * console.log(NStr.toPascalCase('n-data-table')); // 'NDataTable'
     *
     * @example <caption>Exemple 2 : Depuis une chaîne avec espaces</caption>
     * console.log(NStr.toPascalCase('service utilisateur')); // 'ServiceUtilisateur'
     */
    static toPascalCase(text) {
        return NStr.#splitWords(text).map((word) => NStr.capitalize(word)).join('');
    }

    /**
     * Convertit une chaîne en `snake_case`.
     *
     * @static
     * @method toSnakeCase
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte au format `snake_case`.
     *
     * @example <caption>Exemple 1 : Depuis du camelCase</caption>
     * console.log(NStr.toSnakeCase('dateCreationCompte')); // 'date_creation_compte'
     *
     * @example <caption>Exemple 2 : Depuis une phrase avec espaces</caption>
     * console.log(NStr.toSnakeCase('Code Postal Client')); // 'code_postal_client'
     */
    static toSnakeCase(text) {
        return NStr.#splitWords(text).map((w) => w.toLowerCase()).join('_');
    }

    /**
     * Convertit une chaîne en `kebab-case`.
     *
     * @static
     * @method toKebabCase
     * @param {string} text - Texte à convertir.
     * @returns {string} Texte au format `kebab-case`.
     *
     * @example <caption>Exemple 1 : Depuis du camelCase</caption>
     * console.log(NStr.toKebabCase('backgroundColor')); // 'background-color'
     *
     * @example <caption>Exemple 2 : Depuis du PascalCase</caption>
     * console.log(NStr.toKebabCase('NWindowManager')); // 'n-window-manager'
     */
    static toKebabCase(text) {
        return NStr.#splitWords(text).map((w) => w.toLowerCase()).join('-');
    }

    // =========================================================================
    // Méthodes publiques — Nettoyage & Normalisation
    // =========================================================================

    /**
     * Supprime les espaces blancs, ou les caractères de la liste `chars`, aux extrémités d'une chaîne. `chars` est lu comme une liste littérale de caractères : `'a-z'` désigne les trois caractères `a`, `-` et `z`.
     *
     * @static
     * @method trim
     * @param {string} text - Texte à nettoyer.
     * @param {string|null} [chars=null] - Caractères à retirer aux extrémités (`null` pour les espaces blancs).
     * @returns {string} Texte nettoyé.
     *
     * @example <caption>Exemple 1 : Suppression des espaces aux extrémités</caption>
     * console.log(NStr.trim('   NLib   ')); // 'NLib'
     *
     * @example <caption>Exemple 2 : Suppression de barres obliques et de tirets littéraux</caption>
     * console.log(NStr.trim('///api/v1/users///', '/')); // 'api/v1/users'
     * console.log(NStr.trim('dxd', 'a-z'));              // 'dxd'
     */
    static trim(text, chars = null) {
        const source = NStr.#toText(text);
        if (chars === null || chars === undefined || chars === '') {
            return source.trim();
        }
        const set = new Set(Array.from(NStr.#toText(chars)));
        const units = Array.from(source);
        let start = 0;
        let end = units.length;
        while (start < end && set.has(units[start])) {
            start++;
        }
        while (end > start && set.has(units[end - 1])) {
            end--;
        }
        return units.slice(start, end).join('');
    }

    /**
     * Supprime les espaces aux extrémités et remplace les suites d'espaces blancs par un seul espace.
     *
     * @static
     * @method cleanSpaces
     * @param {string} text - Texte à nettoyer.
     * @returns {string} Texte avec espacement normalisé.
     *
     * @example <caption>Exemple 1 : Nettoyer des espaces multiples</caption>
     * console.log(NStr.cleanSpaces('  Bonjour    tout   le   monde  ')); // 'Bonjour tout le monde'
     *
     * @example <caption>Exemple 2 : Nettoyer des tabulations et retours à la ligne</caption>
     * console.log(NStr.cleanSpaces('Ligne 1\n\t  Ligne 2')); // 'Ligne 1 Ligne 2'
     */
    static cleanSpaces(text) {
        return NStr.#toText(text).replace(/\s+/g, ' ').trim();
    }

    /**
     * Supprime les accents et signes diacritiques. Les lettres sans décomposition Unicode (`œ`, `æ`, `ß`, `ø`, `ł`, `đ`, `ð`, `þ` et leurs majuscules) sont remplacées par leur équivalent latin usuel (`ß` devient `ss`, `ø` devient `o`).
     *
     * @static
     * @method removeAccents
     * @param {string} text - Texte accentué.
     * @returns {string} Texte sans accents.
     *
     * @example <caption>Exemple 1 : Retirer les accents français</caption>
     * console.log(NStr.removeAccents("À bientôt à l'école d'été")); // "A bientot a l'ecole d'ete"
     *
     * @example <caption>Exemple 2 : Remplacer les lettres sans décomposition</caption>
     * console.log(NStr.removeAccents('Cœur & Straße Øresund')); // 'Coeur & Strasse Oresund'
     */
    static removeAccents(text) {
        return NStr.#toText(text)
            .replace(/[œŒæÆßẞøØłŁđĐðÐþÞ]/g, (char) => NStr.#LETTER_MAP[char])
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '');
    }

    /**
     * Transforme un texte en identifiant d'URL (`slug`) en ASCII minuscule. Les caractères qui ne sont ni des lettres latines ni des chiffres servent de séparateurs ; un texte sans caractère latin donne `''`.
     *
     * @static
     * @method slugify
     * @param {string} text - Texte à convertir en slug.
     * @param {string} [separator='-'] - Séparateur (une chaîne vide ou non textuelle donne `'-'`).
     * @returns {string} Slug normalisé en minuscules.
     *
     * @example <caption>Exemple 1 : Générer un slug avec tirets</caption>
     * console.log(NStr.slugify("L'architecture NLib : 100% Hors-Ligne !"));
     * // 'l-architecture-nlib-100-hors-ligne'
     *
     * @example <caption>Exemple 2 : Générer un slug avec underscore '_'</caption>
     * console.log(NStr.slugify('Catégorie : Électronique & Audio', '_'));
     * // 'categorie_electronique_audio'
     */
    static slugify(text, separator = '-') {
        const sep = typeof separator === 'string' && separator !== '' ? separator : '-';
        return NStr.removeAccents(text)
            .toLowerCase()
            .split(/[^a-z0-9]+/)
            .filter((part) => part !== '')
            .join(sep);
    }

    /**
     * Échappe les caractères spéciaux HTML (`&`, `<`, `>`, `"`, `'`) en entités HTML.
     *
     * @static
     * @method escapeHtml
     * @param {string} text - Texte brut à échapper.
     * @returns {string} Texte avec entités HTML.
     *
     * @example <caption>Exemple 1 : Échapper une balise script</caption>
     * console.log(NStr.escapeHtml('<script>alert("XSS")</script>'));
     * // '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;'
     *
     * @example <caption>Exemple 2 : Échapper esperluettes et apostrophes</caption>
     * console.log(NStr.escapeHtml("L'eau & le feu")); // 'L&#39;eau &amp; le feu'
     */
    static escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };
        return NStr.#toText(text).replace(/[&<>"']/g, (ch) => map[ch]);
    }

    /**
     * Décode les entités HTML de base (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`). Les autres entités sont laissées telles quelles.
     *
     * @static
     * @method unescapeHtml
     * @param {string} text - Texte contenant des entités HTML.
     * @returns {string} Texte décodé.
     *
     * @example <caption>Exemple 1 : Décoder des balises échappées</caption>
     * console.log(NStr.unescapeHtml('&lt;div&gt;Test&lt;/div&gt;')); // '<div>Test</div>'
     *
     * @example <caption>Exemple 2 : Décoder guillemets et esperluettes</caption>
     * console.log(NStr.unescapeHtml('A &amp; B &quot;OK&quot;')); // 'A & B "OK"'
     */
    static unescapeHtml(text) {
        const map = {
            '&amp;': '&',
            '&lt;': '<',
            '&gt;': '>',
            '&quot;': '"',
            '&#39;': "'"
        };
        return NStr.#toText(text).replace(/&(amp|lt|gt|quot|#39);/g, (entity) => map[entity]);
    }

    // =========================================================================
    // Méthodes publiques — Découpage, Formatage & Extraction
    // =========================================================================

    /**
     * Découpe une chaîne en tableau de segments selon un séparateur. Une chaîne vide donne un tableau vide, et un séparateur qui n'est ni une chaîne ni une expression régulière vaut `' '`.
     *
     * @static
     * @method split
     * @param {string} text - Texte à découper.
     * @param {string|RegExp} [separator=' '] - Délimiteur de découpage.
     * @param {number} [limit] - Nombre maximal de segments à retourner (sans limite si omis).
     * @returns {string[]} Tableau contenant les segments découpés.
     *
     * @example <caption>Exemple 1 : Découper une liste séparée par des virgules</caption>
     * console.log(NStr.split('pomme,banane,orange', ',')); // ['pomme', 'banane', 'orange']
     *
     * @example <caption>Exemple 2 : Découper avec une limite maximale de segments</caption>
     * console.log(NStr.split('a-b-c-d', '-', 2)); // ['a', 'b']
     */
    static split(text, separator = ' ', limit) {
        const source = NStr.#toText(text);
        if (source === '') {
            return [];
        }
        const sep = typeof separator === 'string' || separator instanceof RegExp ? separator : ' ';
        const max = NStr.#toNumber(limit);
        return Number.isFinite(max)
            ? source.split(sep, Math.max(0, Math.trunc(max)))
            : source.split(sep);
    }

    /**
     * Découpe une chaîne selon un séparateur et retourne le segment situé à l'index entier demandé. Un index négatif se compte depuis la fin ; un index qui n'est pas un entier renvoie `defaultValue`.
     *
     * @static
     * @method splitAt
     * @param {string} text - Texte à découper.
     * @param {string|RegExp} separator - Délimiteur de découpage.
     * @param {number} index - Position entière du segment (positive depuis le début, négative depuis la fin).
     * @param {any} [defaultValue=null] - Valeur retournée si le segment n'existe pas.
     * @returns {string|any} Segment trouvé ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Récupérer un segment par index positif ou négatif</caption>
     * console.log(NStr.splitAt('2026-11-10', '-', 0));                 // '2026'
     * console.log(NStr.splitAt('packages/js/backend/NStr.js', '/', -1)); // 'NStr.js'
     *
     * @example <caption>Exemple 2 : Valeur par défaut pour un index hors limites ou non entier</caption>
     * console.log(NStr.splitAt('a:b', ':', 5, 'aucun'));   // 'aucun'
     * console.log(NStr.splitAt('a:b', ':', '1', 'aucun')); // 'aucun'
     */
    static splitAt(text, separator, index, defaultValue = null) {
        const parts = NStr.split(text, separator);
        if (parts.length === 0 || !Number.isInteger(index)) {
            return defaultValue;
        }
        const resolved = index < 0 ? parts.length + index : index;
        return resolved >= 0 && resolved < parts.length ? parts[resolved] : defaultValue;
    }

    /**
     * Insère un séparateur tous les `step` points de code dans une chaîne ou un nombre.
     *
     * @static
     * @method insertEvery
     * @param {string|number} text - Chaîne ou nombre à formater.
     * @param {number} [step=2] - Nombre de caractères par groupe (entier supérieur ou égal à 1).
     * @param {string} [separator=' '] - Texte inséré entre chaque groupe.
     * @param {boolean} [fromEnd=false] - Si `true`, regroupe en partant de la fin de la chaîne.
     * @returns {string} Chaîne formatée avec le séparateur répété.
     *
     * @example <caption>Exemple 1 : Grouper depuis la gauche</caption>
     * console.log(NStr.insertEvery('12003', 2, ' ')); // '12 00 3'
     * console.log(NStr.insertEvery('ABCD1234EFGH', 4, '-')); // 'ABCD-1234-EFGH'
     *
     * @example <caption>Exemple 2 : Grouper en partant de la droite</caption>
     * console.log(NStr.insertEvery('12003', 3, ' ', true)); // '12 003'
     */
    static insertEvery(text, step = 2, separator = ' ', fromEnd = false) {
        const chars = Array.from(NStr.#toText(text));
        const size = NStr.#toCount(step, 0);
        if (chars.length === 0 || size <= 0 || chars.length <= size) {
            return chars.join('');
        }
        const sep = typeof separator === 'string' ? separator : ' ';
        const groups = [];

        if (fromEnd) {
            for (let i = chars.length; i > 0; i -= size) {
                const start = Math.max(0, i - size);
                groups.unshift(chars.slice(start, i).join(''));
            }
        } else {
            for (let i = 0; i < chars.length; i += size) {
                groups.push(chars.slice(i, i + size).join(''));
            }
        }
        return groups.join(sep);
    }

    /**
     * Tronque une chaîne à `maxLength` points de code, suffixe compris. Si le suffixe n'est pas plus court que `maxLength`, il est lui-même tronqué pour respecter la limite.
     *
     * @static
     * @method truncate
     * @param {string} text - Texte à tronquer.
     * @param {number} maxLength - Longueur maximale totale, suffixe compris.
     * @param {string} [suffix='...'] - Suffixe ajouté en cas de troncature.
     * @returns {string} Texte tronqué, ou texte original s'il est déjà assez court.
     *
     * @example <caption>Exemple 1 : Troncature avec le suffixe par défaut</caption>
     * console.log(NStr.truncate('Documentation complète de NLib', 16)); // 'Documentation...'
     *
     * @example <caption>Exemple 2 : Suffixe plus long que la limite</caption>
     * console.log(NStr.truncate('abcdef', 2)); // '..'
     */
    static truncate(text, maxLength, suffix = '...') {
        const source = NStr.#toText(text);
        const end = suffix === null || suffix === undefined ? '...' : NStr.#toText(suffix);
        const max = NStr.#toCount(maxLength, 0);
        const units = Array.from(source);
        if (units.length <= max) {
            return source;
        }
        const suffixUnits = Array.from(end);
        if (suffixUnits.length >= max) {
            return suffixUnits.slice(0, max).join('');
        }
        return units.slice(0, max - suffixUnits.length).join('') + end;
    }

    /**
     * Complète une chaîne par la gauche jusqu'à la longueur souhaitée. Une longueur non finie ou trop grande renvoie la chaîne inchangée.
     *
     * @static
     * @method padStart
     * @param {string|number} text - Texte ou nombre à formater.
     * @param {number} length - Longueur finale souhaitée.
     * @param {string} [padChar=' '] - Caractère de remplissage.
     * @returns {string} Chaîne complétée à gauche.
     *
     * @example <caption>Exemple 1 : Formater un numéro avec des zéros en tête</caption>
     * console.log(NStr.padStart(42, 5, '0')); // '00042'
     *
     * @example <caption>Exemple 2 : Aligner un texte à droite</caption>
     * console.log(NStr.padStart('NLib', 8, ' ')); // '    NLib'
     */
    static padStart(text, length, padChar = ' ') {
        const source = NStr.#toText(text);
        const size = NStr.#toCount(length, 0);
        const fill = typeof padChar === 'string' && padChar !== '' ? padChar : ' ';
        if (!Number.isFinite(size)) {
            return source;
        }
        try {
            return source.padStart(size, fill);
        } catch {
            return source;
        }
    }

    /**
     * Complète une chaîne par la droite jusqu'à la longueur souhaitée. Une longueur non finie ou trop grande renvoie la chaîne inchangée.
     *
     * @static
     * @method padEnd
     * @param {string|number} text - Texte ou nombre à formater.
     * @param {number} length - Longueur finale souhaitée.
     * @param {string} [padChar=' '] - Caractère de remplissage.
     * @returns {string} Chaîne complétée à droite.
     *
     * @example <caption>Exemple 1 : Compléter avec des points</caption>
     * console.log(NStr.padEnd('Chargement', 13, '.')); // 'Chargement...'
     *
     * @example <caption>Exemple 2 : Aligner une colonne de texte</caption>
     * console.log(NStr.padEnd('ID', 6, ' ') + '| Nom'); // 'ID    | Nom'
     */
    static padEnd(text, length, padChar = ' ') {
        const source = NStr.#toText(text);
        const size = NStr.#toCount(length, 0);
        const fill = typeof padChar === 'string' && padChar !== '' ? padChar : ' ';
        if (!Number.isFinite(size)) {
            return source;
        }
        try {
            return source.padEnd(size, fill);
        } catch {
            return source;
        }
    }

    /**
     * Répète une chaîne un nombre donné de fois. Un nombre non fini, négatif ou trop grand donne `''`.
     *
     * @static
     * @method repeat
     * @param {string} text - Chaîne à répéter.
     * @param {number} count - Nombre de répétitions (entier positif ou nul).
     * @returns {string} Chaîne répétée.
     *
     * @example <caption>Exemple 1 : Créer une ligne de séparation</caption>
     * console.log(NStr.repeat('-', 10)); // '----------'
     *
     * @example <caption>Exemple 2 : Répéter un motif</caption>
     * console.log(NStr.repeat('ab', 3)); // 'ababab'
     */
    static repeat(text, count) {
        const source = NStr.#toText(text);
        const n = NStr.#toCount(count, 0);
        if (!Number.isFinite(n)) {
            return '';
        }
        try {
            return source.repeat(n);
        } catch {
            return '';
        }
    }

    /**
     * Inverse l'ordre des graphèmes d'une chaîne : un caractère suivi de ses accents combinants reste groupé. Sans `Intl.Segmenter`, l'inversion se fait par points de code.
     *
     * @static
     * @method reverse
     * @param {string} text - Texte à inverser.
     * @returns {string} Texte inversé.
     *
     * @example <caption>Exemple 1 : Inverser un mot</caption>
     * console.log(NStr.reverse('NLib')); // 'biLN'
     *
     * @example <caption>Exemple 2 : Conserver un accent décomposé</caption>
     * console.log(NStr.reverse('éa') === 'aé'); // true
     */
    static reverse(text) {
        const source = NStr.#toText(text);
        if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
            const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
            return Array.from(segmenter.segment(source), (part) => part.segment).reverse().join('');
        }
        return Array.from(source).reverse().join('');
    }

    /**
     * Remplace la première occurrence d'une sous-chaîne, ou la première correspondance d'une `RegExp`. Le remplacement textuel est littéral : `$&` et les autres motifs `$` ne sont pas interprétés. Une fonction de remplacement est appelée normalement.
     *
     * @static
     * @method replace
     * @param {string} text - Texte source.
     * @param {string|RegExp} search - Sous-chaîne ou expression régulière à remplacer.
     * @param {string|Function} replacement - Texte littéral ou fonction de remplacement.
     * @returns {string} Texte modifié.
     *
     * @example <caption>Exemple 1 : Remplacer la première occurrence</caption>
     * console.log(NStr.replace('a-b-c', '-', '_')); // 'a_b-c'
     *
     * @example <caption>Exemple 2 : Remplacer une correspondance RegExp par un texte littéral</caption>
     * console.log(NStr.replace('Version 1.2', /\d+/, '2')); // 'Version 2.2'
     */
    static replace(text, search, replacement) {
        const source = NStr.#toText(text);
        if (search === null || search === undefined) {
            return source;
        }
        const literal = typeof replacement === 'function' ? replacement : () => NStr.#toText(replacement);
        if (search instanceof RegExp) {
            return source.replace(search, literal);
        }
        const target = NStr.#toText(search);
        if (target === '') {
            return source;
        }
        const index = source.indexOf(target);
        if (index === -1) {
            return source;
        }
        const replacementText = typeof replacement === 'function'
            ? String(replacement(target, index, source))
            : NStr.#toText(replacement);
        return source.slice(0, index) + replacementText + source.slice(index + target.length);
    }

    /**
     * Remplace toutes les occurrences d'une sous-chaîne par un texte littéral.
     *
     * @static
     * @method replaceAll
     * @param {string} text - Texte source.
     * @param {string} search - Sous-chaîne à remplacer.
     * @param {string} replacement - Texte de remplacement, interprété littéralement.
     * @returns {string} Texte modifié.
     *
     * @example <caption>Exemple 1 : Remplacer un caractère partout</caption>
     * console.log(NStr.replaceAll('a-b-c', '-', '_')); // 'a_b_c'
     *
     * @example <caption>Exemple 2 : Supprimer toutes les occurrences d'une sous-chaîne</caption>
     * console.log(NStr.replaceAll('12 34 56', ' ', '')); // '123456'
     */
    static replaceAll(text, search, replacement) {
        const source = NStr.#toText(text);
        const target = NStr.#toText(search);
        if (target === '') {
            return source;
        }
        return source.split(target).join(NStr.#toText(replacement));
    }

    /**
     * Remplace les balises `{cle}` ou `{{cle}}` par les valeurs correspondantes d'un objet. Une clé absente ou sans valeur (`null`, `undefined`) laisse la balise intacte.
     *
     * @static
     * @method template
     * @param {string} text - Gabarit de texte contenant des balises `{cle}` ou `{{cle}}`.
     * @param {Object<string, any>|string} [data={}] - Dictionnaire des valeurs (objet ou chaîne JSON).
     * @returns {string} Texte interpolé.
     *
     * @example <caption>Exemple 1 : Interpolation avec accolades simples {cle}</caption>
     * const res = NStr.template('Serveur {host} lancé sur le port {port}', { host: 'localhost', port: 8080 });
     * console.log(res); // 'Serveur localhost lancé sur le port 8080'
     *
     * @example <caption>Exemple 2 : Interpolation avec doubles accolades {{cle}}</caption>
     * console.log(NStr.template('Bonjour {{utilisateur}} !', { utilisateur: 'Neta' })); // 'Bonjour Neta !'
     */
    static template(text, data = {}) {
        const source = NStr.#toText(text);
        const context = NStr.#parseOptions(data);
        if (Object.keys(context).length === 0) {
            return source;
        }
        return source.replace(/(?<!\{)\{\{\s*([a-zA-Z0-9_]+)\s*\}\}(?!\})|(?<!\{)\{\s*([a-zA-Z0-9_]+)\s*\}(?!\})/g, (match, doubleKey, singleKey) => {
            const key = doubleKey ?? singleKey;
            return Object.prototype.hasOwnProperty.call(context, key) && context[key] !== undefined && context[key] !== null
                ? NStr.#toText(context[key])
                : match;
        });
    }

    /**
     * Masque une chaîne avec un caractère de remplacement en conservant le début et la fin. La longueur est toujours conservée. Si les parties visibles couvrent tout le texte, la chaîne est entièrement masquée. Une option invalide prend sa valeur par défaut.
     *
     * @static
     * @method mask
     * @param {string|number} text - Chaîne ou nombre à masquer.
     * @param {Object|string} [options={}] - Options de masquage (objet ou chaîne JSON).
     * @param {number} [options.visibleStart=0] - Nombre de caractères laissés visibles au début.
     * @param {number} [options.visibleEnd=4] - Nombre de caractères laissés visibles à la fin.
     * @param {string} [options.maskChar='*'] - Caractère utilisé pour le masquage.
     * @returns {string} Chaîne masquée.
     *
     * @example <caption>Exemple 1 : Garder uniquement les 4 derniers caractères</caption>
     * console.log(NStr.mask('4532015112830366')); // '************0366'
     *
     * @example <caption>Exemple 2 : Début et fin visibles, caractère personnalisé</caption>
     * console.log(NStr.mask('70123456', { visibleStart: 2, visibleEnd: 2 })); // '70****56'
     * console.log(NStr.mask('SECRET2026', { visibleStart: 0, visibleEnd: 4, maskChar: '#' })); // '######2026'
     */
    static mask(text, options = {}) {
        const chars = Array.from(NStr.#toText(text));
        if (chars.length === 0) {
            return '';
        }
        const opts = NStr.#parseOptions(options);
        const startCount = NStr.#toCount(opts.visibleStart, 0);
        const endCount = NStr.#toCount(opts.visibleEnd, 4);
        const maskSymbol = typeof opts.maskChar === 'string' && opts.maskChar !== '' ? Array.from(opts.maskChar)[0] : '*';

        if (startCount + endCount >= chars.length) {
            return maskSymbol.repeat(chars.length);
        }

        const startPart = chars.slice(0, startCount).join('');
        const endPart = endCount > 0 ? chars.slice(chars.length - endCount).join('') : '';
        return startPart + maskSymbol.repeat(chars.length - startCount - endCount) + endPart;
    }

    /**
     * Compte les occurrences non chevauchantes d'une sous-chaîne. Une recherche vide donne `0`.
     *
     * @static
     * @method countOccurrences
     * @param {string} text - Texte dans lequel compter.
     * @param {string} subString - Sous-chaîne à dénombrer.
     * @param {Object|string|boolean} [options={}] - Options de comparaison.
     * @returns {number} Nombre d'occurrences trouvées.
     *
     * @example <caption>Exemple 1 : Compter une sous-chaîne</caption>
     * console.log(NStr.countOccurrences('banane', 'an')); // 2
     *
     * @example <caption>Exemple 2 : Occurrences non chevauchantes</caption>
     * console.log(NStr.countOccurrences('aaaa', 'aa')); // 2
     */
    static countOccurrences(text, subString, options = {}) {
        if (text === null || text === undefined || subString === null || subString === undefined) {
            return 0;
        }
        const target = NStr.#prepareComparison(subString, options);
        const source = NStr.#prepareComparison(text, options);
        if (target.length === 0 || source.length === 0) {
            return 0;
        }
        return source.split(target).length - 1;
    }

    /**
     * Compte les mots d'une chaîne, séparés par des espaces blancs.
     *
     * @static
     * @method wordCount
     * @param {string} text - Texte à analyser.
     * @returns {number} Nombre de mots.
     *
     * @example <caption>Exemple 1 : Phrase standard</caption>
     * console.log(NStr.wordCount('NLib est un écosystème universel')); // 5
     *
     * @example <caption>Exemple 2 : Chaîne vide ou composée d'espaces</caption>
     * console.log(NStr.wordCount('    ')); // 0
     */
    static wordCount(text) {
        const cleaned = NStr.cleanSpaces(text);
        if (cleaned.length === 0) {
            return 0;
        }
        return cleaned.split(' ').length;
    }

    /**
     * Génère une chaîne aléatoire à partir d'un alphabet. Les caractères sont tirés avec `crypto.getRandomValues` lorsqu'il est disponible, et avec `Math.random` sinon. La longueur est bornée à 4096 caractères ; une valeur non finie ou non numérique donne `''` ou la borne.
     *
     * @static
     * @method random
     * @param {number} [length=16] - Longueur de la chaîne (bornée à 4096).
     * @param {string} [charset='A-Za-z0-9'] - Alphabet utilisé (points de code).
     * @returns {string} Chaîne aléatoire générée.
     *
     * @example <caption>Exemple 1 : Générer un identifiant de 12 caractères</caption>
     * const code = NStr.random(12);
     * console.log(code.length); // 12
     *
     * @example <caption>Exemple 2 : Générer un code numérique à 6 chiffres</caption>
     * const pin = NStr.random(6, '0123456789');
     * console.log(pin.length); // 6
     */
    static random(length = 16, charset) {
        const size = Math.min(NStr.#toCount(length, 0), NStr.#MAX_RANDOM_LENGTH);
        const alphabet = typeof charset === 'string' ? Array.from(charset) : Array.from(NStr.#ALPHANUMERIC);
        if (!Number.isFinite(size) || size === 0 || alphabet.length === 0) {
            return '';
        }
        let result = '';
        for (let i = 0; i < size; i++) {
            result += alphabet[NStr.#secureRandomIndex(alphabet.length)];
        }
        return result;
    }

    // =========================================================================
    // Méthodes publiques — Identifiants (UUID / UID)
    // =========================================================================

    /**
     * Génère un identifiant unique universel au format UUID v4.
     *
     * @static
     * @method uuid
     * @returns {string} Chaîne UUID v4 en minuscules.
     *
     * @example <caption>Exemple 1 : Générer un UUID v4</caption>
     * const id = NStr.uuid();
     * console.log(id.length); // 36
     *
     * @example <caption>Exemple 2 : Vérifier la validité de l'UUID généré</caption>
     * console.log(NStr.isUuid(NStr.uuid())); // true
     */
    static uuid() {
        if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
            return globalThis.crypto.randomUUID();
        }
        const bytes = new Uint8Array(16);
        if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
            globalThis.crypto.getRandomValues(bytes);
        } else {
            for (let i = 0; i < 16; i++) {
                bytes[i] = Math.floor(Math.random() * 256);
            }
        }
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    }

    /**
     * Vérifie si une valeur est un UUID valide (versions 1 à 5). Les espaces situés aux extrémités sont ignorés.
     *
     * @static
     * @method isUuid
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si la chaîne est un UUID valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : UUID valide</caption>
     * console.log(NStr.isUuid('f47ac10b-58cc-4372-a567-0e02b2c3d479')); // true
     *
     * @example <caption>Exemple 2 : Chaîne non UUID</caption>
     * console.log(NStr.isUuid('12345')); // false
     */
    static isUuid(value) {
        if (!NStr.isString(value)) {
            return false;
        }
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(NStr.trim(value));
    }

    /**
     * Génère un identifiant court horodaté, suivi de caractères aléatoires (`random`). La partie aléatoire compte au moins 4 et au plus 4096 caractères. L'identifiant n'est pas garanti unique : pour une unicité forte, utiliser `uuid()`.
     *
     * @static
     * @method uid
     * @param {string} [prefix=''] - Préfixe optionnel.
     * @param {number} [randomLength=8] - Nombre de caractères aléatoires (entre 4 et 4096).
     * @returns {string} Identifiant court horodaté.
     *
     * @example <caption>Exemple 1 : Générer un ID court avec préfixe</caption>
     * console.log(NStr.uid('tx_')); // ex: 'tx_m3k9z1_a8f4k2p9'
     *
     * @example <caption>Exemple 2 : Longueur aléatoire minimale appliquée</caption>
     * console.log(NStr.uid('', 0).split('_')[1].length); // 4
     */
    static uid(prefix = '', randomLength = 8) {
        const timePart = Date.now().toString(36);
        const randLength = Math.min(Math.max(4, NStr.#toCount(randomLength, 8)), NStr.#MAX_RANDOM_LENGTH);
        const head = NStr.#toText(prefix);
        return `${head}${timePart}_${NStr.random(randLength)}`;
    }

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Convertit une valeur en texte sans jamais lever d'exception : `null`, `undefined` et `Symbol` donnent `''`.
     *
     * @static
     * @method #toText
     * @param {any} value - Valeur à convertir.
     * @returns {string} Texte obtenu.
     *
     * @example <caption>Exemple 1 : Nombre</caption>
     * // Interne : #toText(42) -> '42'
     *
     * @example <caption>Exemple 2 : Symbol</caption>
     * // Interne : #toText(Symbol('s')) -> ''
     */
    static #toText(value) {
        if (value === null || value === undefined || typeof value === 'symbol') {
            return '';
        }
        return String(value);
    }

    /**
     * Convertit une valeur en nombre sans jamais lever d'exception ; un `Symbol` ou une valeur non numérique donne `NaN`.
     *
     * @static
     * @method #toNumber
     * @param {any} value - Valeur à convertir.
     * @returns {number} Nombre obtenu, ou `NaN`.
     *
     * @example <caption>Exemple 1 : Chaîne numérique</caption>
     * // Interne : #toNumber('12') -> 12
     *
     * @example <caption>Exemple 2 : Symbol</caption>
     * // Interne : #toNumber(Symbol('s')) -> NaN
     */
    static #toNumber(value) {
        return typeof value === 'symbol' ? NaN : Number(value);
    }

    /**
     * Convertit une valeur en nombre d'éléments : entier positif ou nul, `fallback` si la valeur est absente ou non numérique. Une valeur infinie est conservée.
     *
     * @static
     * @method #toCount
     * @param {any} value - Valeur à convertir.
     * @param {number} fallback - Valeur retournée si la conversion échoue.
     * @returns {number} Entier positif ou nul, ou `fallback`.
     *
     * @example <caption>Exemple 1 : Valeur décimale</caption>
     * // Interne : #toCount(2.9, 0) -> 2
     *
     * @example <caption>Exemple 2 : Valeur absente</caption>
     * // Interne : #toCount(undefined, 4) -> 4
     */
    static #toCount(value, fallback) {
        const n = NStr.#toNumber(value);
        if (Number.isNaN(n)) {
            return fallback;
        }
        return Math.max(0, Math.trunc(n));
    }

    /**
     * Tire un entier uniforme entre `0` (inclus) et `maxExclusive` (exclu) avec `crypto.getRandomValues`, sans biais de modulo.
     *
     * @static
     * @method #secureRandomIndex
     * @param {number} maxExclusive - Borne supérieure exclue (entier positif).
     * @returns {number} Entier aléatoire.
     *
     * @example <caption>Exemple 1 : Indice dans un alphabet de 10 lettres</caption>
     * // Interne : #secureRandomIndex(10) -> entier entre 0 et 9
     *
     * @example <caption>Exemple 2 : Borne de 1</caption>
     * // Interne : #secureRandomIndex(1) -> 0
     */
    static #secureRandomIndex(maxExclusive) {
        const cryptoApi = globalThis.crypto;
        if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
            const range = 0x100000000;
            const limit = range - (range % maxExclusive);
            const buffer = new Uint32Array(1);
            let value;
            do {
                cryptoApi.getRandomValues(buffer);
                value = buffer[0];
            } while (value >= limit);
            return value % maxExclusive;
        }
        return Math.floor(Math.random() * maxExclusive);
    }

    /**
     * Normalise les points de code d'une chaîne pour la recherche : retire les accents et/ou met en minuscules, et garde pour chaque unité de code la position d'origine.
     *
     * @static
     * @method #fold
     * @param {string} text - Texte à normaliser.
     * @param {boolean} ignoreAccents - Retire les accents si `true`.
     * @param {boolean} caseInsensitive - Met en minuscules si `true`.
     * @returns {{text: string, origin: number[]}} Texte normalisé et position d'origine de chaque unité.
     *
     * @example <caption>Exemple 1 : Ligature ramenée à deux lettres</caption>
     * // Interne : #fold('œ', true, false) -> { text: 'oe', origin: [0, 0] }
     *
     * @example <caption>Exemple 2 : Casse seule</caption>
     * // Interne : #fold('AB', false, true) -> { text: 'ab', origin: [0, 1] }
     */
    static #fold(text, ignoreAccents, caseInsensitive) {
        let folded = '';
        const origin = [];
        let position = 0;
        for (const char of text) {
            let piece = char;
            if (ignoreAccents) {
                piece = NStr.removeAccents(piece);
            }
            if (caseInsensitive) {
                piece = piece.toLowerCase();
            }
            for (let unit = 0; unit < piece.length; unit++) {
                origin.push(position);
            }
            folded += piece;
            position += char.length;
        }
        return { text: folded, origin };
    }

    /**
     * Retourne le plus petit indice normalisé dont la position d'origine est au moins `from`.
     *
     * @static
     * @method #firstUnitAtLeast
     * @param {number[]} origin - Positions d'origine.
     * @param {number} from - Position d'origine minimale.
     * @param {number} length - Longueur normalisée, renvoyée si aucun indice ne convient.
     * @returns {number} Indice normalisé.
     *
     * @example <caption>Exemple 1 : Position trouvée</caption>
     * // Interne : #firstUnitAtLeast([0, 0, 1, 2], 1, 4) -> 2
     *
     * @example <caption>Exemple 2 : Position au-delà de la fin</caption>
     * // Interne : #firstUnitAtLeast([0, 1], 5, 2) -> 2
     */
    static #firstUnitAtLeast(origin, from, length) {
        for (let k = 0; k < origin.length; k++) {
            if (origin[k] >= from) {
                return k;
            }
        }
        return length;
    }

    /**
     * Retourne le plus grand indice normalisé dont la position d'origine ne dépasse pas `from`, ou `-1`.
     *
     * @static
     * @method #lastUnitAtMost
     * @param {number[]} origin - Positions d'origine.
     * @param {number} from - Position d'origine maximale.
     * @returns {number} Indice normalisé, ou `-1`.
     *
     * @example <caption>Exemple 1 : Dernier indice admissible</caption>
     * // Interne : #lastUnitAtMost([0, 0, 1, 2], 1) -> 2
     *
     * @example <caption>Exemple 2 : Aucun indice admissible</caption>
     * // Interne : #lastUnitAtMost([0, 1], -1) -> -1
     */
    static #lastUnitAtMost(origin, from) {
        let found = -1;
        for (let k = 0; k < origin.length; k++) {
            if (origin[k] <= from) {
                found = k;
            }
        }
        return found;
    }

    /**
     * Normalise un objet ou une chaîne JSON d'options.
     *
     * @static
     * @method #parseOptions
     * @param {Object|string} [options={}] - Options à analyser.
     * @returns {Object} Objet d'options.
     *
     * @example <caption>Exemple 1 : Objet d'options</caption>
     * // Interne : #parseOptions({ caseSensitive: false }) -> { caseSensitive: false }
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : #parseOptions('{"trim":true}') -> { trim: true }
     */
    static #parseOptions(options = {}) {
        if (typeof options === 'string') {
            try {
                const parsed = JSON.parse(options);
                return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
            } catch {
                return {};
            }
        }
        return options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    }

    /**
     * Prépare une chaîne pour la comparaison selon les options `trim`, `ignoreAccents`, `ignoreSpecialChars`, `ignoreSpaces` et `caseSensitive`.
     *
     * @static
     * @method #prepareComparison
     * @param {string} text - Texte à préparer.
     * @param {Object|string|boolean} [options={}] - Options, ou booléen `caseSensitive`.
     * @returns {string} Chaîne prête à être comparée.
     *
     * @example <caption>Exemple 1 : Normalisation avec options</caption>
     * // Interne : #prepareComparison('Éléphant !', { caseSensitive: false, ignoreSpecialChars: true }) -> 'elephant'
     *
     * @example <caption>Exemple 2 : Normalisation par défaut</caption>
     * // Interne : #prepareComparison('NLib') -> 'NLib'
     */
    static #prepareComparison(text, options = {}) {
        const opts = typeof options === 'boolean'
            ? { caseSensitive: options }
            : NStr.#parseOptions(options);

        let result = NStr.#toText(text);

        if (opts.trim === true) {
            result = result.trim();
        }
        if (opts.ignoreAccents === true || opts.ignoreSpecialChars === true) {
            result = NStr.removeAccents(result);
        }
        if (opts.ignoreSpecialChars === true) {
            result = result.replace(/[^a-zA-Z0-9]/g, '');
        } else if (opts.ignoreSpaces === true) {
            result = result.replace(/\s+/g, '');
        }
        if (opts.caseSensitive === false || opts.ignoreCase === true) {
            result = result.toLowerCase();
        }

        return result;
    }

    /**
     * Découpe une chaîne (`camelCase`, `PascalCase`, `snake_case`, `kebab-case`, phrase) en mots.
     *
     * @static
     * @method #splitWords
     * @param {string} text - Texte à découper.
     * @returns {string[]} Tableau de mots.
     *
     * @example <caption>Exemple 1 : Découpage d'un identifiant camelCase</caption>
     * // Interne : #splitWords('monTexteTest') -> ['mon', 'Texte', 'Test']
     *
     * @example <caption>Exemple 2 : Découpage d'une chaîne snake_case</caption>
     * // Interne : #splitWords('mon_texte_test') -> ['mon', 'texte', 'test']
     */
    static #splitWords(text) {
        const clean = NStr.removeAccents(NStr.#toText(text))
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            .replace(/[^a-zA-Z0-9]+/g, ' ')
            .trim();
        return clean ? clean.split(/\s+/) : [];
    }
}

export default NStr;
