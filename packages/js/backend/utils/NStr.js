/**
 * @file NStr.js
 * @module @nlib/js-backend/utils/NStr
 * @description Classe utilitaire statique pour la manipulation, la validation, le nettoyage et le formatage des chaînes de caractères.
 */

/**
 * @class NStr
 * @classdesc Utilitaire statique de traitement, validation et formatage de chaînes de caractères.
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
    // Méthodes publiques — Vérifications (Validation)
    // =========================================================================

    /**
     * Vérifie si la valeur fournie est une chaîne de caractères (`string`).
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
     * console.log(NStr.isEmpty(''));      // true
     * console.log(NStr.isEmpty('   '));   // true
     * console.log(NStr.isEmpty(null));    // true
     *
     * @example <caption>Exemple 2 : Chaîne contenant du texte</caption>
     * console.log(NStr.isEmpty('NLib'));  // false
     */
    static isEmpty(text) {
        if (text === null || text === undefined) {
            return true;
        }
        return String(text).trim().length === 0;
    }

    /**
     * Vérifie si deux chaînes de caractères sont égales selon les options de comparaison fournies.
     *
     * @static
     * @method equals
     * @param {string} textA - Première chaîne à comparer.
     * @param {string} textB - Deuxième chaîne à comparer.
     * @param {Object|string|boolean} [options={}] - Options de comparaison (objet, JSON ou booléen `caseSensitive`).
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules.
     * @param {boolean} [options.ignoreSpecialChars=false] - Si `true`, ignore les caractères spéciaux, ponctuations et espaces.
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
        const a = this.#prepareComparison(textA, options);
        const b = this.#prepareComparison(textB, options);
        return a === b;
    }

    /**
     * Vérifie si une chaîne contient une sous-chaîne donnée selon les options de comparaison fournies.
     *
     * @static
     * @method contains
     * @param {string} text - Texte source dans lequel chercher.
     * @param {string} search - Sous-chaîne recherchée.
     * @param {Object|string|boolean} [options={}] - Options de comparaison (objet, JSON ou booléen `caseSensitive`).
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules.
     * @param {boolean} [options.ignoreSpecialChars=false] - Si `true`, ignore les caractères spéciaux, ponctuations et espaces.
     * @param {boolean} [options.ignoreAccents=false] - Si `true`, ignore les accents et signes diacritiques.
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
        const source = this.#prepareComparison(text, options);
        const target = this.#prepareComparison(search, options);
        if (target.length === 0) {
            return false;
        }
        return source.includes(target);
    }

    /**
     * Vérifie si une chaîne commence par un préfixe donné selon les options de comparaison fournies.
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
        const source = this.#prepareComparison(text, options);
        const target = this.#prepareComparison(prefix, options);
        if (target.length === 0) {
            return false;
        }
        return source.startsWith(target);
    }

    /**
     * Vérifie si une chaîne se termine par un suffixe donné selon les options de comparaison fournies.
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
        const source = this.#prepareComparison(text, options);
        const target = this.#prepareComparison(suffix, options);
        if (target.length === 0) {
            return false;
        }
        return source.endsWith(target);
    }

    /**
     * Vérifie si une chaîne contient uniquement des caractères alphanumériques (lettres non accentuées et chiffres).
     *
     * @static
     * @method isAlphanumeric
     * @param {string} text - Chaîne à tester.
     * @returns {boolean} `true` si la chaîne est alphanumérique et non vide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaîne alphanumérique valide</caption>
     * console.log(NStr.isAlphanumeric('NLib2026')); // true
     *
     * @example <caption>Exemple 2 : Chaîne contenant des symboles ou espaces</caption>
     * console.log(NStr.isAlphanumeric('NLib 2026!')); // false
     */
    static isAlphanumeric(text) {
        const source = String(text ?? '');
        return /^[a-zA-Z0-9]+$/.test(source);
    }

    /**
     * Retourne la position (index) de la première ou dernière occurrence d'une sous-chaîne dans un texte,
     * ou `-1` si elle n'est pas trouvée.
     *
     * @static
     * @method indexOf
     * @param {string} text - Texte dans lequel chercher.
     * @param {string} search - Sous-chaîne recherchée.
     * @param {Object|string} [options={}] - Options de recherche.
     * @param {boolean} [options.caseSensitive=true] - Si `false`, ignore la différence majuscules/minuscules.
     * @param {boolean} [options.ignoreAccents=false] - Si `true`, ignore les accents.
     * @param {number} [options.fromIndex] - Position à partir de laquelle démarrer la recherche.
     * @param {boolean} [options.last=false] - Si `true`, recherche la dernière occurrence (`lastIndexOf`).
     * @returns {number} Index de l'occurrence trouvée, ou `-1` si absente.
     *
     * @example <caption>Exemple 1 : Recherche standard et insensible à la casse</caption>
     * console.log(NStr.indexOf('Architecture NLib', 'NLib')); // 13
     * console.log(NStr.indexOf('Un Éléphant', 'elephant', { caseSensitive: false, ignoreAccents: true })); // 3
     *
     * @example <caption>Exemple 2 : Recherche de la dernière occurrence</caption>
     * console.log(NStr.indexOf('a/b/c', '/', { last: true })); // 3
     */
    static indexOf(text, search, options = {}) {
        if (text === null || text === undefined || search === null || search === undefined) {
            return -1;
        }
        const opts = this.#parseOptions(options);
        let source = String(text);
        let target = String(search);

        if (opts.ignoreAccents === true) {
            source = this.removeAccents(source);
            target = this.removeAccents(target);
        }
        if (opts.caseSensitive === false || opts.ignoreCase === true) {
            source = source.toLowerCase();
            target = target.toLowerCase();
        }

        const rawFromIndex = Number(opts.fromIndex);
        const hasFromIndex = opts.fromIndex !== undefined && Number.isFinite(rawFromIndex);
        if (opts.last === true) {
            return hasFromIndex
                ? source.lastIndexOf(target, rawFromIndex)
                : source.lastIndexOf(target);
        }
        return hasFromIndex
            ? source.indexOf(target, rawFromIndex)
            : source.indexOf(target);
    }

    // =========================================================================
    // Méthodes publiques — Transformations de Casse (Case Conversion)
    // =========================================================================

    /**
     * Convertit tous les caractères d'une chaîne en majuscules.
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
        return String(text ?? '').toUpperCase();
    }

    /**
     * Convertit tous les caractères d'une chaîne en minuscules.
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
        return String(text ?? '').toLowerCase();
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
        const source = String(text ?? '');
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
        const source = String(text ?? '').toLowerCase();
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
        const words = this.#splitWords(text);
        return words
            .map((word, index) => (index === 0 ? word.toLowerCase() : this.capitalize(word)))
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
        const words = this.#splitWords(text);
        return words.map((word) => this.capitalize(word)).join('');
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
        return this.#splitWords(text).map((w) => w.toLowerCase()).join('_');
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
        return this.#splitWords(text).map((w) => w.toLowerCase()).join('-');
    }

    // =========================================================================
    // Méthodes publiques — Nettoyage & Normalisation
    // =========================================================================

    /**
     * Supprime les espaces (ou une liste de caractères spécifiques) au début et à la fin d'une chaîne.
     *
     * @static
     * @method trim
     * @param {string} text - Texte à nettoyer.
     * @param {string|null} [chars=null] - Caractères spécifiques à retirer aux extrémités (`null` pour les espaces).
     * @returns {string} Texte nettoyé.
     *
     * @example <caption>Exemple 1 : Suppression des espaces aux extrémités</caption>
     * console.log(NStr.trim('   NLib   ')); // 'NLib'
     *
     * @example <caption>Exemple 2 : Suppression de barres obliques '/'</caption>
     * console.log(NStr.trim('///api/v1/users///', '/')); // 'api/v1/users'
     */
    static trim(text, chars = null) {
        const source = String(text ?? '');
        if (!chars) {
            return source.trim();
        }
        const escaped = String(chars).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`^[${escaped}]+|[${escaped}]+$`, 'g');
        return source.replace(regex, '');
    }

    /**
     * Supprime les espaces aux extrémités et remplace les suites d'espaces multiples par un seul espace.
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
        return String(text ?? '').replace(/\s+/g, ' ').trim();
    }

    /**
     * Supprime les accents, ligatures (`œ`, `æ`) et signes diacritiques d'une chaîne.
     *
     * @static
     * @method removeAccents
     * @param {string} text - Texte accentué.
     * @returns {string} Texte sans accents.
     *
     * @example <caption>Exemple 1 : Retirer les accents français</caption>
     * console.log(NStr.removeAccents("À bientôt à l'école d'été")); // "A bientot a l'ecole d'ete"
     *
     * @example <caption>Exemple 2 : Normaliser les ligatures</caption>
     * console.log(NStr.removeAccents('Cœur & Ça')); // 'Coeur & Ca'
     */
    static removeAccents(text) {
        return String(text ?? '')
            .replace(/œ/g, 'oe')
            .replace(/Œ/g, 'OE')
            .replace(/æ/g, 'ae')
            .replace(/Æ/g, 'AE')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    /**
     * Transforme un texte en identifiant d'URL (`slug`) sans accents ni caractères spéciaux.
     *
     * @static
     * @method slugify
     * @param {string} text - Texte à convertir en slug.
     * @param {string} [separator='-'] - Caractère séparateur.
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
        const sep = String(separator || '-');
        const escapedSep = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return this.removeAccents(text)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, sep)
            .replace(new RegExp(`^${escapedSep}+|${escapedSep}+$`, 'g'), '');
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
        return String(text ?? '').replace(/[&<>"']/g, (ch) => map[ch]);
    }

    /**
     * Décode les entités HTML de base (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`).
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
        return String(text ?? '').replace(/&(amp|lt|gt|quot|#39);/g, (entity) => map[entity]);
    }

    // =========================================================================
    // Méthodes publiques — Découpage, Formatage & Extraction
    // =========================================================================

    /**
     * Découpe une chaîne de caractères en un tableau de sous-chaînes selon un séparateur donné.
     *
     * @static
     * @method split
     * @param {string} text - Texte à découper.
     * @param {string|RegExp} [separator=' '] - Délimiteur de découpage.
     * @param {number} [limit] - Nombre maximal d'éléments à retourner.
     * @returns {string[]} Tableau contenant les segments découpés.
     *
     * @example <caption>Exemple 1 : Découper une liste séparée par des virgules</caption>
     * console.log(NStr.split('pomme,banane,orange', ',')); // ['pomme', 'banane', 'orange']
     *
     * @example <caption>Exemple 2 : Découper avec une limite maximale de segments</caption>
     * console.log(NStr.split('a-b-c-d', '-', 2)); // ['a', 'b']
     */
    static split(text, separator = ' ', limit = undefined) {
        const source = String(text ?? '');
        if (source === '') {
            return [];
        }
        return limit !== undefined
            ? source.split(separator, limit)
            : source.split(separator);
    }

    /**
     * Découpe une chaîne selon un séparateur et retourne l'élément situé à l'index demandé.
     *
     * @static
     * @method splitAt
     * @param {string} text - Texte à découper.
     * @param {string|RegExp} separator - Délimiteur de découpage.
     * @param {number} index - Position de l'élément souhaité (positif depuis le début, négatif depuis la fin).
     * @param {any} [defaultValue=null] - Valeur retournée si l'index n'existe pas.
     * @returns {string|any} L'élément trouvé à l'index donné ou `defaultValue`.
     *
     * @example <caption>Exemple 1 : Récupérer un élément par son index positif ou négatif</caption>
     * console.log(NStr.splitAt('2026-11-10', '-', 0)); // '2026'
     * console.log(NStr.splitAt('packages/js/backend/NStr.js', '/', -1)); // 'NStr.js'
     *
     * @example <caption>Exemple 2 : Valeur par défaut lorsque l'index est hors limites</caption>
     * console.log(NStr.splitAt('a:b', ':', 5, 'aucun')); // 'aucun'
     */
    static splitAt(text, separator, index, defaultValue = null) {
        const parts = this.split(text, separator);
        if (parts.length === 0) {
            return defaultValue;
        }
        const idx = Number(index);
        if (Number.isNaN(idx)) {
            return defaultValue;
        }
        const resolvedIndex = idx < 0 ? parts.length + idx : idx;
        return resolvedIndex >= 0 && resolvedIndex < parts.length
            ? parts[resolvedIndex]
            : defaultValue;
    }

    /**
     * Insère un texte de manière répétée tous les `step` caractères dans une chaîne.
     *
     * @static
     * @method insertEvery
     * @param {string|number} text - Chaîne ou nombre à formater.
     * @param {number} [step=2] - Nombre de caractères par groupe avant chaque insertion (entier >= 1).
     * @param {string} [separator=' '] - Caractère ou texte à insérer entre chaque groupe.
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
        const chars = Array.from(String(text ?? ''));
        const size = Math.floor(Number(step) || 0);
        if (chars.length === 0 || size <= 0 || chars.length <= size) {
            return chars.join('');
        }
        const sep = String(separator ?? ' ');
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
     * Tronque une chaîne à une longueur maximale donnée et ajoute un suffixe si elle dépasse cette longueur.
     *
     * @static
     * @method truncate
     * @param {string} text - Texte à tronquer.
     * @param {number} maxLength - Longueur maximale totale (incluant la taille du suffixe).
     * @param {string} [suffix='...'] - Suffixe ajouté en cas de troncature.
     * @returns {string} Texte tronqué ou texte original s'il est déjà assez court.
     *
     * @example <caption>Exemple 1 : Troncature avec le suffixe par défaut</caption>
     * console.log(NStr.truncate('Documentation complète de NLib', 16)); // 'Documentation...'
     *
     * @example <caption>Exemple 2 : Troncature avec un suffixe personnalisé</caption>
     * console.log(NStr.truncate('Texte très long à couper', 12, ' [suite]')); // 'Text [suite]'
     */
    static truncate(text, maxLength, suffix = '...') {
        const source = String(text ?? '');
        const end = String(suffix ?? '...');
        const maxLen = Math.max(0, Math.floor(Number(maxLength) || 0));
        if (source.length <= maxLen) {
            return source;
        }
        const sliceLength = Math.max(0, maxLen - end.length);
        return source.slice(0, sliceLength) + end;
    }

    /**
     * Complète une chaîne par la gauche jusqu'à atteindre la longueur souhaitée.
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
        const len = Math.max(0, Math.floor(Number(length) || 0));
        try {
            return String(text ?? '').padStart(len, String(padChar || ' '));
        } catch {
            return String(text ?? '');
        }
    }

    /**
     * Complète une chaîne par la droite jusqu'à atteindre la longueur souhaitée.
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
        const len = Math.max(0, Math.floor(Number(length) || 0));
        try {
            return String(text ?? '').padEnd(len, String(padChar || ' '));
        } catch {
            return String(text ?? '');
        }
    }

    /**
     * Répète une chaîne un nombre donné de fois.
     *
     * @static
     * @method repeat
     * @param {string} text - Chaîne à répéter.
     * @param {number} count - Nombre de répétitions (entier >= 0).
     * @returns {string} Chaîne répétée.
     *
     * @example <caption>Exemple 1 : Créer une ligne de séparation</caption>
     * console.log(NStr.repeat('-', 10)); // '----------'
     *
     * @example <caption>Exemple 2 : Répéter un motif</caption>
     * console.log(NStr.repeat('ab', 3)); // 'ababab'
     */
    static repeat(text, count) {
        const n = Math.max(0, Math.floor(Number(count) || 0));
        try {
            return String(text ?? '').repeat(n);
        } catch {
            return '';
        }
    }

    /**
     * Inverse l'ordre des caractères d'une chaîne en respectant les caractères Unicode.
     *
     * @static
     * @method reverse
     * @param {string} text - Texte à inverser.
     * @returns {string} Texte inversé.
     *
     * @example <caption>Exemple 1 : Inverser un mot</caption>
     * console.log(NStr.reverse('NLib')); // 'biLN'
     *
     * @example <caption>Exemple 2 : Vérifier un palindrome</caption>
     * console.log(NStr.reverse('radar') === 'radar'); // true
     */
    static reverse(text) {
        return Array.from(String(text ?? '')).reverse().join('');
    }

    /**
     * Remplace la première occurrence d'une sous-chaîne (ou correspondance `RegExp`) par une autre.
     *
     * @static
     * @method replace
     * @param {string} text - Texte source.
     * @param {string|RegExp} search - Sous-chaîne ou expression régulière à remplacer.
     * @param {string|Function} replacement - Chaîne ou fonction de remplacement.
     * @returns {string} Texte modifié.
     *
     * @example <caption>Exemple 1 : Remplacer la première occurrence</caption>
     * console.log(NStr.replace('a-b-c', '-', '_')); // 'a_b-c'
     *
     * @example <caption>Exemple 2 : Remplacer avec une expression régulière</caption>
     * console.log(NStr.replace('Version 1.2', /\d+/, '2')); // 'Version 2.2'
     */
    static replace(text, search, replacement) {
        const source = String(text ?? '');
        if (search === null || search === undefined) {
            return source;
        }
        if (search instanceof RegExp) {
            return typeof replacement === 'function'
                ? source.replace(search, replacement)
                : source.replace(search, String(replacement ?? ''));
        }
        const target = String(search);
        if (target === '') {
            return source;
        }
        if (typeof replacement === 'function') {
            return source.replace(target, replacement);
        }
        const idx = source.indexOf(target);
        if (idx === -1) {
            return source;
        }
        return source.slice(0, idx) + String(replacement ?? '') + source.slice(idx + target.length);
    }

    /**
     * Remplace toutes les occurrences d'une sous-chaîne par une autre.
     *
     * @static
     * @method replaceAll
     * @param {string} text - Texte source.
     * @param {string} search - Sous-chaîne à remplacer.
     * @param {string} replacement - Chaîne de remplacement.
     * @returns {string} Texte modifié.
     *
     * @example <caption>Exemple 1 : Remplacer un caractère partout</caption>
     * console.log(NStr.replaceAll('a-b-c', '-', '_')); // 'a_b_c'
     *
     * @example <caption>Exemple 2 : Supprimer toutes les occurrences d'une sous-chaîne</caption>
     * console.log(NStr.replaceAll('12 34 56', ' ', '')); // '123456'
     */
    static replaceAll(text, search, replacement) {
        const source = String(text ?? '');
        const target = String(search ?? '');
        if (target === '') {
            return source;
        }
        return source.split(target).join(String(replacement ?? ''));
    }

    /**
     * Remplace les balises `{cle}` ou `{{cle}}` dans un texte par les valeurs correspondantes d'un objet.
     *
     * @static
     * @method template
     * @param {string} text - Gabarit de texte contenant des balises `{cle}` ou `{{cle}}`.
     * @param {Object<string, any>|string} [data={}] - Dictionnaire des valeurs à injecter (objet ou JSON).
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
        const source = String(text ?? '');
        const context = this.#parseOptions(data);
        if (Object.keys(context).length === 0) {
            return source;
        }
        return source.replace(/(?<!\{)\{\{\s*([a-zA-Z0-9_]+)\s*\}\}(?!\})|(?<!\{)\{\s*([a-zA-Z0-9_]+)\s*\}(?!\})/g, (match, doubleKey, singleKey) => {
            const key = doubleKey ?? singleKey;
            return Object.prototype.hasOwnProperty.call(context, key) && context[key] !== undefined && context[key] !== null
                ? String(context[key])
                : match;
        });
    }

    /**
     * Masque une partie d'une chaîne avec un caractère de remplacement tout en conservant le début et/ou la fin.
     *
     * @static
     * @method mask
     * @param {string|number} text - Chaîne ou nombre à masquer.
     * @param {Object|string} [options={}] - Options de masquage.
     * @param {number} [options.visibleStart=0] - Nombre de caractères laissés visibles au début.
     * @param {number} [options.visibleEnd=4] - Nombre de caractères laissés visibles à la fin.
     * @param {string} [options.maskChar='*'] - Caractère utilisé pour le masquage.
     * @returns {string} Chaîne masquée.
     *
     * @example <caption>Exemple 1 : Garder uniquement les 4 derniers caractères</caption>
     * console.log(NStr.mask('4532015112830366')); // '************0366'
     *
     * @example <caption>Exemple 2 : Garder début et fin avec caractère personnalisé</caption>
     * console.log(NStr.mask('70123456', { visibleStart: 2, visibleEnd: 2 })); // '70****56'
     * console.log(NStr.mask('SECRET2026', { visibleStart: 0, visibleEnd: 4, maskChar: '#' })); // '######2026'
     */
    static mask(text, options = {}) {
        const chars = Array.from(String(text ?? ''));
        if (chars.length === 0) {
            return '';
        }
        const opts = this.#parseOptions(options);
        const startCount = Math.max(0, Math.floor(Number(opts.visibleStart ?? 0)));
        const endCount = Math.max(0, Math.floor(Number(opts.visibleEnd ?? 4)));
        const maskSymbol = String(opts.maskChar || '*').charAt(0) || '*';

        if (startCount + endCount >= chars.length) {
            return chars.join('');
        }

        const startPart = chars.slice(0, startCount).join('');
        const endPart = endCount > 0 ? chars.slice(chars.length - endCount).join('') : '';
        const maskedLength = chars.length - startCount - endCount;

        return startPart + maskSymbol.repeat(maskedLength) + endPart;
    }

    /**
     * Compte le nombre d'occurrences d'une sous-chaîne dans un texte selon les options fournies.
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
     * @example <caption>Exemple 2 : Compter en ignorant la casse et les accents</caption>
     * console.log(NStr.countOccurrences('Été, été, ETE', 'ete', {
     *     caseSensitive: false,
     *     ignoreAccents: true
     * })); // 3
     */
    static countOccurrences(text, subString, options = {}) {
        if (text === null || text === undefined || subString === null || subString === undefined) {
            return 0;
        }
        const source = this.#prepareComparison(text, options);
        const target = this.#prepareComparison(subString, options);
        if (target.length === 0 || source.length === 0) {
            return 0;
        }
        return source.split(target).length - 1;
    }

    /**
     * Compte le nombre de mots présents dans une chaîne de caractères.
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
        const cleaned = this.cleanSpaces(text);
        if (cleaned.length === 0) {
            return 0;
        }
        return cleaned.split(' ').length;
    }

    /**
     * Génère une chaîne aléatoire de la longueur demandée à partir d'un alphabet donné.
     *
     * @static
     * @method random
     * @param {number} [length=16] - Longueur de la chaîne à générer.
     * @param {string} [charset='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'] - Alphabet utilisé.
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
    static random(length = 16, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
        const size = Math.max(0, Math.floor(Number(length) || 0));
        const chars = String(charset ?? 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
        if (size === 0 || chars.length === 0) {
            return '';
        }
        let result = '';
        for (let i = 0; i < size; i++) {
            const randomIndex = Math.floor(Math.random() * chars.length);
            result += chars.charAt(randomIndex);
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
     * Vérifie si une valeur est un UUID valide (versions 1 à 5).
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
        if (!this.isString(value)) {
            return false;
        }
        return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(this.trim(value));
    }

    /**
     * Génère un identifiant court unique horodaté avec préfixe optionnel.
     *
     * @static
     * @method uid
     * @param {string} [prefix=''] - Préfixe optionnel.
     * @param {number} [randomLength=8] - Nombre de caractères aléatoires après l'horodatage.
     * @returns {string} Identifiant court unique.
     *
     * @example <caption>Exemple 1 : Générer un ID court avec préfixe</caption>
     * console.log(NStr.uid('tx_')); // ex: 'tx_m3k9z1_a8f4k2p9'
     *
     * @example <caption>Exemple 2 : Générer un ID court sans préfixe</caption>
     * console.log(typeof NStr.uid()); // 'string'
     */
    static uid(prefix = '', randomLength = 8) {
        const timePart = Date.now().toString(36);
        const rawLen = Number(randomLength);
        const randLen = Number.isFinite(rawLen) ? Math.max(4, Math.trunc(rawLen)) : 8;
        const randPart = this.random(randLen);
        return prefix ? `${prefix}${timePart}_${randPart}` : `${timePart}_${randPart}`;
    }

    // =========================================================================
    // Méthodes privées (Découpage et normalisation interne)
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
     * Normalise une chaîne selon les options de comparaison (`caseSensitive`, `ignoreSpecialChars`,
     * `ignoreAccents`, `ignoreSpaces`, `trim`).
     *
     * @static
     * @private
     * @method #prepareComparison
     * @param {string} text - Texte à préparer.
     * @param {Object|string|boolean} [options={}] - Objet d'options (ou booléen `caseSensitive`).
     * @returns {string} Chaîne prête à être comparée.
     *
     * @example <caption>Exemple 1 : Normalisation avec options</caption>
     * // this.#prepareComparison('Éléphant !', { caseSensitive: false, ignoreSpecialChars: true }) -> 'elephant'
     *
     * @example <caption>Exemple 2 : Normalisation standard par défaut</caption>
     * // this.#prepareComparison('NLib') -> 'NLib'
     */
    static #prepareComparison(text, options = {}) {
        const opts = typeof options === 'boolean'
            ? { caseSensitive: options }
            : this.#parseOptions(options);

        let result = String(text ?? '');

        if (opts.trim === true) {
            result = result.trim();
        }
        if (opts.ignoreAccents === true || opts.ignoreSpecialChars === true) {
            result = this.removeAccents(result);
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
     * Découpe une chaîne (`camelCase`, `PascalCase`, `snake_case`, `kebab-case`, phrase) en tableau de mots.
     *
     * @static
     * @private
     * @method #splitWords
     * @param {string} text - Texte à découper.
     * @returns {string[]} Tableau de mots.
     *
     * @example <caption>Exemple 1 : Découpage d'un identifiant camelCase</caption>
     * // this.#splitWords('monTexteTest') -> ['mon', 'Texte', 'Test']
     *
     * @example <caption>Exemple 2 : Découpage d'une chaîne snake_case</caption>
     * // this.#splitWords('mon_texte_test') -> ['mon', 'texte', 'test']
     */
    static #splitWords(text) {
        const clean = this.removeAccents(String(text ?? ''))
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
            .replace(/[^a-zA-Z0-9]+/g, ' ')
            .trim();
        return clean ? clean.split(/\s+/) : [];
    }
}

export default NStr;

