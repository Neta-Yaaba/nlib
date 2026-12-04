<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de traitement, validation et formatage de chaînes de caractères.
 *
 * @example <caption>Exemple 1 : Nettoyage d'accents et génération d'un slug d'URL</caption>
 * $sansAccents = NStr::removeAccents('Écosystème Universel Événement');
 * $slug = NStr::slugify('Écosystème Universel Événement !');
 * echo $sansAccents; // 'Ecosysteme Universel Evenement'
 * echo $slug;        // 'ecosysteme-universel-evenement'
 *
 * @example <caption>Exemple 2 : Conversion de casse et interpolation</caption>
 * echo NStr::toCamelCase('date_creation_utilisateur'); // 'dateCreationUtilisateur'
 * echo NStr::template('Bonjour {nom}, {nb} messages.', ['nom' => 'Neta', 'nb' => 5]);
 */
class NStr
{
    /**
     * Normalise les options passées sous forme de tableau, JSON ou booléen.
     *
     * @param array|string|bool $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Booléen caseSensitive</caption>
     * // Interne : self::parseOptions(false) -> ['caseSensitive' => false]
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"ignoreAccents":true}')
     */
    private static function parseOptions(array|string|bool $options): array
    {
        if (is_bool($options)) {
            return ['caseSensitive' => $options];
        }
        if (is_array($options)) {
            return $options;
        }
        $decoded = json_decode($options, true);
        return is_array($decoded) ? $decoded : [];
    }

    /**
     * Découpe une chaîne UTF-8 en tableau de caractères.
     *
     * @param string $text Chaîne à découper.
     * @return string[] Tableau de caractères.
     *
     * @example <caption>Exemple 1 : Chaîne ASCII</caption>
     * // Interne : self::utf8Chars('abc') -> ['a', 'b', 'c']
     *
     * @example <caption>Exemple 2 : Chaîne UTF-8</caption>
     * // Interne : self::utf8Chars('Été') -> ['É', 't', 'é']
     */
    private static function utf8Chars(string $text): array
    {
        if ($text === '') {
            return [];
        }
        $chars = preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY);
        return is_array($chars) ? $chars : str_split($text);
    }

    /**
     * Normalise une chaîne selon les options de comparaison (`caseSensitive`, `ignoreSpecialChars`, `ignoreAccents`, `ignoreSpaces`, `trim`).
     *
     * @param mixed $text Texte à préparer.
     * @param array|string|bool $options Options de comparaison.
     * @return string Chaîne prête à être comparée.
     *
     * @example <caption>Exemple 1 : Normalisation avec options</caption>
     * // Interne : self::prepareComparison('Éléphant !', ['caseSensitive' => false, 'ignoreSpecialChars' => true]) -> 'elephant'
     *
     * @example <caption>Exemple 2 : Normalisation par défaut</caption>
     * // Interne : self::prepareComparison('NLib') -> 'NLib'
     */
    private static function prepareComparison(mixed $text, array|string|bool $options = []): string
    {
        $opts = self::parseOptions($options);
        $result = (string) ($text ?? '');

        if (($opts['trim'] ?? false) === true) {
            $result = trim($result);
        }
        if (($opts['ignoreAccents'] ?? false) === true || ($opts['ignoreSpecialChars'] ?? false) === true) {
            $result = self::removeAccents($result);
        }
        if (($opts['ignoreSpecialChars'] ?? false) === true) {
            $result = (string) preg_replace('/[^a-zA-Z0-9]/', '', $result);
        } elseif (($opts['ignoreSpaces'] ?? false) === true) {
            $result = (string) preg_replace('/\s+/', '', $result);
        }
        if (($opts['caseSensitive'] ?? true) === false || ($opts['ignoreCase'] ?? false) === true) {
            $result = self::toLower($result);
        }

        return $result;
    }

    /**
     * Découpe une chaîne (`camelCase`, `PascalCase`, `snake_case`, `kebab-case`, phrase) en tableau de mots.
     *
     * @param mixed $text Texte à découper.
     * @return string[] Tableau de mots.
     *
     * @example <caption>Exemple 1 : camelCase</caption>
     * // Interne : self::splitWords('monTexteTest') -> ['mon', 'Texte', 'Test']
     *
     * @example <caption>Exemple 2 : snake_case</caption>
     * // Interne : self::splitWords('mon_texte_test') -> ['mon', 'texte', 'test']
     */
    private static function splitWords(mixed $text): array
    {
        $clean = self::removeAccents((string) ($text ?? ''));
        $clean = (string) preg_replace('/([a-z0-9])([A-Z])/', '$1 $2', $clean);
        $clean = (string) preg_replace('/([A-Z]+)([A-Z][a-z])/', '$1 $2', $clean);
        $clean = trim((string) preg_replace('/[^a-zA-Z0-9]+/', ' ', $clean));
        if ($clean === '') {
            return [];
        }
        $parts = preg_split('/\s+/', $clean);
        return is_array($parts) ? $parts : [];
    }

    /**
     * Vérifie si la valeur fournie est une chaîne de caractères (`string`).
     *
     * @param mixed $value Valeur à tester.
     * @return bool `true` si `$value` est une chaîne, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaîne valide</caption>
     * var_dump(NStr::isString('NLib')); // true
     *
     * @example <caption>Exemple 2 : Entier ou null</caption>
     * var_dump(NStr::isString(123)); // false
     */
    public static function isString(mixed $value): bool
    {
        return is_string($value);
    }

    /**
     * Vérifie si une chaîne est vide, `null` ou composée uniquement d'espaces blancs.
     *
     * @param mixed $text Texte à vérifier.
     * @return bool `true` si le texte est vide ou ne contient que des espaces, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes vides</caption>
     * var_dump(NStr::isEmpty('   ')); // true
     * var_dump(NStr::isEmpty(null));  // true
     *
     * @example <caption>Exemple 2 : Chaîne non vide</caption>
     * var_dump(NStr::isEmpty('NLib')); // false
     */
    public static function isEmpty(mixed $text): bool
    {
        if ($text === null) {
            return true;
        }
        return trim((string) $text) === '';
    }

    /**
     * Vérifie si deux chaînes sont égales selon les options de comparaison fournies.
     *
     * @param mixed $textA Première chaîne à comparer.
     * @param mixed $textB Deuxième chaîne à comparer.
     * @param array|string|bool $options Options de comparaison.
     * @return bool `true` si les deux chaînes sont égales, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison stricte</caption>
     * var_dump(NStr::equals('NLib', 'nlib')); // false
     *
     * @example <caption>Exemple 2 : Insensible à la casse et aux accents</caption>
     * var_dump(NStr::equals('Éléphant #1 !', 'elephant 1', ['caseSensitive' => false, 'ignoreSpecialChars' => true])); // true
     */
    public static function equals(mixed $textA, mixed $textB, array|string|bool $options = []): bool
    {
        if ($textA === null || $textB === null) {
            return false;
        }
        return self::prepareComparison($textA, $options) === self::prepareComparison($textB, $options);
    }

    /**
     * Vérifie si une chaîne contient une sous-chaîne donnée selon les options fournies.
     *
     * @param mixed $text Texte source.
     * @param mixed $search Sous-chaîne recherchée.
     * @param array|string|bool $options Options de comparaison.
     * @return bool `true` si `$search` est trouvé dans `$text`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Recherche sensible à la casse</caption>
     * var_dump(NStr::contains('Architecture NLib', 'NLib')); // true
     *
     * @example <caption>Exemple 2 : Recherche insensible aux accents</caption>
     * var_dump(NStr::contains('Écosystème NLib', 'ecosysteme', ['caseSensitive' => false, 'ignoreAccents' => true])); // true
     */
    public static function contains(mixed $text, mixed $search, array|string|bool $options = []): bool
    {
        if ($text === null || $search === null) {
            return false;
        }
        $source = self::prepareComparison($text, $options);
        $target = self::prepareComparison($search, $options);
        if ($target === '') {
            return false;
        }
        return str_contains($source, $target);
    }

    /**
     * Vérifie si une chaîne commence par un préfixe donné selon les options fournies.
     *
     * @param mixed $text Texte source.
     * @param mixed $prefix Préfixe recherché.
     * @param array|string|bool $options Options de comparaison.
     * @return bool `true` si `$text` commence par `$prefix`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérification standard</caption>
     * var_dump(NStr::startsWith('NObject.php', 'NObject')); // true
     *
     * @example <caption>Exemple 2 : Sans tenir compte de la casse ni des accents</caption>
     * var_dump(NStr::startsWith('Événement système', 'evenement', ['caseSensitive' => false, 'ignoreAccents' => true])); // true
     */
    public static function startsWith(mixed $text, mixed $prefix, array|string|bool $options = []): bool
    {
        if ($text === null || $prefix === null) {
            return false;
        }
        $source = self::prepareComparison($text, $options);
        $target = self::prepareComparison($prefix, $options);
        if ($target === '') {
            return false;
        }
        return str_starts_with($source, $target);
    }

    /**
     * Vérifie si une chaîne se termine par un suffixe donné selon les options fournies.
     *
     * @param mixed $text Texte source.
     * @param mixed $suffix Suffixe recherché.
     * @param array|string|bool $options Options de comparaison.
     * @return bool `true` si `$text` se termine par `$suffix`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Extension de fichier</caption>
     * var_dump(NStr::endsWith('NStr.php', '.php')); // true
     *
     * @example <caption>Exemple 2 : Insensible à la casse</caption>
     * var_dump(NStr::endsWith('IMAGE.PNG', '.png', ['caseSensitive' => false])); // true
     */
    public static function endsWith(mixed $text, mixed $suffix, array|string|bool $options = []): bool
    {
        if ($text === null || $suffix === null) {
            return false;
        }
        $source = self::prepareComparison($text, $options);
        $target = self::prepareComparison($suffix, $options);
        if ($target === '') {
            return false;
        }
        return str_ends_with($source, $target);
    }

    /**
     * Vérifie si une chaîne correspond au format d'une adresse e-mail valide.
     *
     * @param mixed $text Chaîne à tester.
     * @return bool `true` si le format e-mail est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : E-mail valide</caption>
     * var_dump(NStr::isEmail('contact@nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : E-mail invalide</caption>
     * var_dump(NStr::isEmail('contact@nlib')); // false
     */
    public static function isEmail(mixed $text): bool
    {
        $source = trim((string) ($text ?? ''));
        return preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/', $source) === 1;
    }

    /**
     * Vérifie si une chaîne contient uniquement des caractères alphanumériques (lettres non accentuées et chiffres).
     *
     * @param mixed $text Chaîne à tester.
     * @return bool `true` si la chaîne est alphanumérique et non vide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaîne alphanumérique</caption>
     * var_dump(NStr::isAlphanumeric('NLib2026')); // true
     *
     * @example <caption>Exemple 2 : Chaîne avec espace</caption>
     * var_dump(NStr::isAlphanumeric('NLib 2026!')); // false
     */
    public static function isAlphanumeric(mixed $text): bool
    {
        $source = (string) ($text ?? '');
        return preg_match('/^[a-zA-Z0-9]+$/', $source) === 1;
    }

    /**
     * Retourne la position de la première ou dernière occurrence d'une sous-chaîne, ou `-1` si absente.
     *
     * @param mixed $text Texte dans lequel chercher.
     * @param mixed $search Sous-chaîne recherchée.
     * @param array|string $options Options (`caseSensitive`, `ignoreAccents`, `fromIndex`, `last`).
     * @return int Index trouvé (en caractères), ou `-1` si absent.
     *
     * @example <caption>Exemple 1 : Recherche standard et insensible à la casse</caption>
     * echo NStr::indexOf('Architecture NLib', 'NLib'); // 13
     *
     * @example <caption>Exemple 2 : Dernière occurrence</caption>
     * echo NStr::indexOf('a/b/c', '/', ['last' => true]); // 3
     */
    public static function indexOf(mixed $text, mixed $search, array|string $options = []): int
    {
        if ($text === null || $search === null) {
            return -1;
        }
        $opts = self::parseOptions($options);
        $source = (string) $text;
        $target = (string) $search;

        if (($opts['ignoreAccents'] ?? false) === true) {
            $source = self::removeAccents($source);
            $target = self::removeAccents($target);
        }
        if (($opts['caseSensitive'] ?? true) === false || ($opts['ignoreCase'] ?? false) === true) {
            $source = self::toLower($source);
            $target = self::toLower($target);
        }

        $hasMb = function_exists('mb_strpos');
        $fromIndex = isset($opts['fromIndex']) ? (int) $opts['fromIndex'] : 0;

        if (($opts['last'] ?? false) === true) {
            $pos = $hasMb
                ? mb_strrpos($source, $target, $fromIndex, 'UTF-8')
                : strrpos($source, $target, $fromIndex);
            return $pos === false ? -1 : $pos;
        }

        $pos = $hasMb
            ? mb_strpos($source, $target, $fromIndex, 'UTF-8')
            : strpos($source, $target, $fromIndex);
        return $pos === false ? -1 : $pos;
    }

    /**
     * Convertit tous les caractères d'une chaîne en majuscules.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte en majuscules.
     *
     * @example <caption>Exemple 1 : Conversion simple</caption>
     * echo NStr::toUpper('nlib'); // 'NLIB'
     *
     * @example <caption>Exemple 2 : Valeur null</caption>
     * echo NStr::toUpper(null); // ''
     */
    public static function toUpper(mixed $text): string
    {
        $source = (string) ($text ?? '');
        return function_exists('mb_strtoupper') ? mb_strtoupper($source, 'UTF-8') : strtoupper($source);
    }

    /**
     * Convertit tous les caractères d'une chaîne en minuscules.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte en minuscules.
     *
     * @example <caption>Exemple 1 : Conversion simple</caption>
     * echo NStr::toLower('NLIB'); // 'nlib'
     *
     * @example <caption>Exemple 2 : Normalisation d'e-mail</caption>
     * echo NStr::toLower('Admin@Domaine.COM'); // 'admin@domaine.com'
     */
    public static function toLower(mixed $text): string
    {
        $source = (string) ($text ?? '');
        return function_exists('mb_strtolower') ? mb_strtolower($source, 'UTF-8') : strtolower($source);
    }

    /**
     * Met la première lettre de la chaîne en majuscule et le reste en minuscules.
     *
     * @param mixed $text Texte à formater.
     * @return string Texte avec initiale majuscule.
     *
     * @example <caption>Exemple 1 : Mot en minuscules</caption>
     * echo NStr::capitalize('bonjour'); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Chaîne en majuscules</caption>
     * echo NStr::capitalize('BONJOUR MONDE'); // 'Bonjour monde'
     */
    public static function capitalize(mixed $text): string
    {
        $source = (string) ($text ?? '');
        if ($source === '') {
            return '';
        }
        $chars = self::utf8Chars($source);
        $first = self::toUpper($chars[0]);
        $rest = self::toLower(implode('', array_slice($chars, 1)));
        return $first . $rest;
    }

    /**
     * Met la première lettre de chaque mot en majuscule.
     *
     * @param mixed $text Phrase ou groupe de mots à formater.
     * @return string Texte en Title Case.
     *
     * @example <caption>Exemple 1 : Formater un titre</caption>
     * echo NStr::toTitleCase('bienvenue dans nlib'); // 'Bienvenue Dans Nlib'
     *
     * @example <caption>Exemple 2 : Formater un nom</caption>
     * echo NStr::toTitleCase('JEAN PIERRE'); // 'Jean Pierre'
     */
    public static function toTitleCase(mixed $text): string
    {
        $source = self::toLower($text);
        return (string) preg_replace_callback(
            '/(?:^|\s|-|_)\S/u',
            static fn (array $m): string => self::toUpper($m[0]),
            $source
        );
    }

    /**
     * Convertit une chaîne en `camelCase`.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte au format `camelCase`.
     *
     * @example <caption>Exemple 1 : Depuis du snake_case</caption>
     * echo NStr::toCamelCase('user_first_name'); // 'userFirstName'
     *
     * @example <caption>Exemple 2 : Depuis du kebab-case</caption>
     * echo NStr::toCamelCase('background-color-primary'); // 'backgroundColorPrimary'
     */
    public static function toCamelCase(mixed $text): string
    {
        $words = self::splitWords($text);
        $out = [];
        foreach ($words as $index => $word) {
            $out[] = $index === 0 ? self::toLower($word) : self::capitalize($word);
        }
        return implode('', $out);
    }

    /**
     * Convertit une chaîne en `PascalCase`.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte au format `PascalCase`.
     *
     * @example <caption>Exemple 1 : Depuis du kebab-case</caption>
     * echo NStr::toPascalCase('n-data-table'); // 'NDataTable'
     *
     * @example <caption>Exemple 2 : Depuis une phrase</caption>
     * echo NStr::toPascalCase('service utilisateur'); // 'ServiceUtilisateur'
     */
    public static function toPascalCase(mixed $text): string
    {
        return implode('', array_map([self::class, 'capitalize'], self::splitWords($text)));
    }

    /**
     * Convertit une chaîne en `snake_case`.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte au format `snake_case`.
     *
     * @example <caption>Exemple 1 : Depuis du camelCase</caption>
     * echo NStr::toSnakeCase('dateCreationCompte'); // 'date_creation_compte'
     *
     * @example <caption>Exemple 2 : Depuis une phrase</caption>
     * echo NStr::toSnakeCase('Code Postal Client'); // 'code_postal_client'
     */
    public static function toSnakeCase(mixed $text): string
    {
        return implode('_', array_map([self::class, 'toLower'], self::splitWords($text)));
    }

    /**
     * Convertit une chaîne en `kebab-case`.
     *
     * @param mixed $text Texte à convertir.
     * @return string Texte au format `kebab-case`.
     *
     * @example <caption>Exemple 1 : Depuis du camelCase</caption>
     * echo NStr::toKebabCase('backgroundColor'); // 'background-color'
     *
     * @example <caption>Exemple 2 : Depuis du PascalCase</caption>
     * echo NStr::toKebabCase('NWindowManager'); // 'n-window-manager'
     */
    public static function toKebabCase(mixed $text): string
    {
        return implode('-', array_map([self::class, 'toLower'], self::splitWords($text)));
    }

    /**
     * Supprime les espaces (ou une liste de caractères spécifiques) aux extrémités d'une chaîne.
     *
     * @param mixed $text Texte à nettoyer.
     * @param string|null $chars Caractères spécifiques à retirer (`null` pour les espaces).
     * @return string Texte nettoyé.
     *
     * @example <caption>Exemple 1 : Suppression des espaces</caption>
     * echo NStr::trim('   NLib   '); // 'NLib'
     *
     * @example <caption>Exemple 2 : Suppression de '/'</caption>
     * echo NStr::trim('///api/v1/users///', '/'); // 'api/v1/users'
     */
    public static function trim(mixed $text, ?string $chars = null): string
    {
        $source = (string) ($text ?? '');
        return $chars === null || $chars === '' ? trim($source) : trim($source, $chars);
    }

    /**
     * Supprime les espaces aux extrémités et réduit les suites d'espaces multiples à un seul espace.
     *
     * @param mixed $text Texte à nettoyer.
     * @return string Texte avec espacement normalisé.
     *
     * @example <caption>Exemple 1 : Espaces multiples</caption>
     * echo NStr::cleanSpaces('  Bonjour    tout   le   monde  '); // 'Bonjour tout le monde'
     *
     * @example <caption>Exemple 2 : Tabulations et retours à la ligne</caption>
     * echo NStr::cleanSpaces("Ligne 1\n\t  Ligne 2"); // 'Ligne 1 Ligne 2'
     */
    public static function cleanSpaces(mixed $text): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', (string) ($text ?? '')));
    }

    /**
     * Supprime les accents, ligatures (`œ`, `æ`) et signes diacritiques d'une chaîne.
     *
     * @param mixed $text Texte accentué.
     * @return string Texte sans accents.
     *
     * @example <caption>Exemple 1 : Retirer les accents français</caption>
     * echo NStr::removeAccents("À bientôt à l'école d'été"); // "A bientot a l'ecole d'ete"
     *
     * @example <caption>Exemple 2 : Normaliser les ligatures</caption>
     * echo NStr::removeAccents('Cœur & Ça'); // 'Coeur & Ca'
     */
    public static function removeAccents(mixed $text): string
    {
        $source = strtr((string) ($text ?? ''), [
            'œ' => 'oe', 'Œ' => 'OE', 'æ' => 'ae', 'Æ' => 'AE',
        ]);

        if (class_exists(\Normalizer::class)) {
            $normalized = \Normalizer::normalize($source, \Normalizer::FORM_D);
            if (is_string($normalized)) {
                return (string) preg_replace('/\p{Mn}/u', '', $normalized);
            }
        }

        return strtr($source, [
            'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a',
            'À' => 'A', 'Á' => 'A', 'Â' => 'A', 'Ã' => 'A', 'Ä' => 'A', 'Å' => 'A',
            'ç' => 'c', 'Ç' => 'C',
            'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e',
            'È' => 'E', 'É' => 'E', 'Ê' => 'E', 'Ë' => 'E',
            'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
            'Ì' => 'I', 'Í' => 'I', 'Î' => 'I', 'Ï' => 'I',
            'ñ' => 'n', 'Ñ' => 'N',
            'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o', 'ø' => 'o',
            'Ò' => 'O', 'Ó' => 'O', 'Ô' => 'O', 'Õ' => 'O', 'Ö' => 'O', 'Ø' => 'O',
            'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u',
            'Ù' => 'U', 'Ú' => 'U', 'Û' => 'U', 'Ü' => 'U',
            'ý' => 'y', 'ÿ' => 'y', 'Ý' => 'Y', 'Ÿ' => 'Y',
        ]);
    }

    /**
     * Transforme un texte en identifiant d'URL (`slug`) sans accents ni caractères spéciaux.
     *
     * @param mixed $text Texte à convertir en slug.
     * @param string $separator Caractère séparateur.
     * @return string Slug normalisé en minuscules.
     *
     * @example <caption>Exemple 1 : Slug avec tirets</caption>
     * echo NStr::slugify("L'architecture NLib : 100% Hors-Ligne !"); // 'l-architecture-nlib-100-hors-ligne'
     *
     * @example <caption>Exemple 2 : Slug avec underscore</caption>
     * echo NStr::slugify('Catégorie : Électronique & Audio', '_'); // 'categorie_electronique_audio'
     */
    public static function slugify(mixed $text, string $separator = '-'): string
    {
        $sep = $separator !== '' ? $separator : '-';
        $escapedSep = preg_quote($sep, '/');
        $clean = strtolower(self::removeAccents($text));
        $replaced = (string) preg_replace('/[^a-z0-9]+/', $sep, $clean);
        return (string) preg_replace("/^{$escapedSep}+|{$escapedSep}+$/", '', $replaced);
    }

    /**
     * Échappe les caractères spéciaux HTML (`&`, `<`, `>`, `"`, `'`) en entités HTML.
     *
     * @param mixed $text Texte brut à échapper.
     * @return string Texte avec entités HTML.
     *
     * @example <caption>Exemple 1 : Échapper une balise script</caption>
     * echo NStr::escapeHtml('<script>alert("XSS")</script>');
     *
     * @example <caption>Exemple 2 : Esperluettes et apostrophes</caption>
     * echo NStr::escapeHtml("L'eau & le feu"); // 'L&#39;eau &amp; le feu'
     */
    public static function escapeHtml(mixed $text): string
    {
        return strtr((string) ($text ?? ''), [
            '&' => '&amp;',
            '<' => '&lt;',
            '>' => '&gt;',
            '"' => '&quot;',
            "'" => '&#39;',
        ]);
    }

    /**
     * Décode les entités HTML de base (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`).
     *
     * @param mixed $text Texte contenant des entités HTML.
     * @return string Texte décodé.
     *
     * @example <caption>Exemple 1 : Décoder des balises</caption>
     * echo NStr::unescapeHtml('&lt;div&gt;Test&lt;/div&gt;'); // '<div>Test</div>'
     *
     * @example <caption>Exemple 2 : Décoder guillemets</caption>
     * echo NStr::unescapeHtml('A &amp; B &quot;OK&quot;'); // 'A & B "OK"'
     */
    public static function unescapeHtml(mixed $text): string
    {
        return strtr((string) ($text ?? ''), [
            '&amp;' => '&',
            '&lt;' => '<',
            '&gt;' => '>',
            '&quot;' => '"',
            '&#39;' => "'",
        ]);
    }

    /**
     * Découpe une chaîne de caractères en un tableau de sous-chaînes selon un séparateur donné.
     *
     * @param mixed $text Texte à découper.
     * @param string $separator Délimiteur de découpage.
     * @param int|null $limit Nombre maximal d'éléments à retourner.
     * @return string[] Tableau contenant les segments découpés.
     *
     * @example <caption>Exemple 1 : Liste séparée par des virgules</caption>
     * print_r(NStr::split('pomme,banane,orange', ',')); // ['pomme', 'banane', 'orange']
     *
     * @example <caption>Exemple 2 : Avec limite</caption>
     * print_r(NStr::split('a-b-c-d', '-', 2)); // ['a', 'b']
     */
    public static function split(mixed $text, string $separator = ' ', ?int $limit = null): array
    {
        $source = (string) ($text ?? '');
        if ($source === '') {
            return [];
        }
        if ($separator === '') {
            $chars = self::utf8Chars($source);
            return $limit !== null ? array_slice($chars, 0, max(0, $limit)) : $chars;
        }
        if ($limit !== null) {
            return $limit <= 0 ? [] : array_slice(explode($separator, $source), 0, $limit);
        }
        return explode($separator, $source);
    }

    /**
     * Découpe une chaîne selon un séparateur et retourne l'élément situé à l'index demandé.
     *
     * @param mixed $text Texte à découper.
     * @param string $separator Délimiteur de découpage.
     * @param int $index Position de l'élément souhaité (positif ou négatif).
     * @param mixed $defaultValue Valeur retournée si l'index n'existe pas.
     * @return mixed L'élément trouvé ou `$defaultValue`.
     *
     * @example <caption>Exemple 1 : Index positif et négatif</caption>
     * echo NStr::splitAt('2026-11-10', '-', 0); // '2026'
     * echo NStr::splitAt('packages/server/php/NStr.php', '/', -1); // 'NStr.php'
     *
     * @example <caption>Exemple 2 : Index hors limites</caption>
     * echo NStr::splitAt('a:b', ':', 5, 'aucun'); // 'aucun'
     */
    public static function splitAt(mixed $text, string $separator, int $index, mixed $defaultValue = null): mixed
    {
        $parts = self::split($text, $separator);
        $len = count($parts);
        if ($len === 0) {
            return $defaultValue;
        }
        $resolved = $index < 0 ? $len + $index : $index;
        return ($resolved >= 0 && $resolved < $len) ? $parts[$resolved] : $defaultValue;
    }

    /**
     * Insère un texte de manière répétée tous les `$step` caractères dans une chaîne.
     *
     * @param string|int|float $text Chaîne ou nombre à formater.
     * @param int $step Nombre de caractères par groupe.
     * @param string $separator Texte inséré entre chaque groupe.
     * @param bool $fromEnd Regroupe en partant de la fin si `true`.
     * @return string Chaîne formatée.
     *
     * @example <caption>Exemple 1 : Depuis la gauche</caption>
     * echo NStr::insertEvery('12003', 2, ' '); // '12 00 3'
     *
     * @example <caption>Exemple 2 : Depuis la droite</caption>
     * echo NStr::insertEvery('12003', 3, ' ', true); // '12 003'
     */
    public static function insertEvery(string|int|float $text, int $step = 2, string $separator = ' ', bool $fromEnd = false): string
    {
        $chars = self::utf8Chars((string) $text);
        $len = count($chars);
        if ($len === 0 || $step <= 0 || $len <= $step) {
            return implode('', $chars);
        }

        $groups = [];
        if ($fromEnd) {
            for ($i = $len; $i > 0; $i -= $step) {
                $start = max(0, $i - $step);
                array_unshift($groups, implode('', array_slice($chars, $start, $i - $start)));
            }
        } else {
            for ($i = 0; $i < $len; $i += $step) {
                $groups[] = implode('', array_slice($chars, $i, $step));
            }
        }
        return implode($separator, $groups);
    }

    /**
     * Tronque une chaîne à une longueur maximale donnée et ajoute un suffixe si elle dépasse cette longueur.
     *
     * @param mixed $text Texte à tronquer.
     * @param int $maxLength Longueur maximale totale (incluant le suffixe).
     * @param string $suffix Suffixe ajouté en cas de troncature.
     * @return string Texte tronqué ou original.
     *
     * @example <caption>Exemple 1 : Troncature par défaut</caption>
     * echo NStr::truncate('Documentation complète de NLib', 16); // 'Documentation...'
     *
     * @example <caption>Exemple 2 : Suffixe personnalisé</caption>
     * echo NStr::truncate('Texte très long à couper', 12, ' [suite]'); // 'Text [suite]'
     */
    public static function truncate(mixed $text, int $maxLength, string $suffix = '...'): string
    {
        $chars = self::utf8Chars((string) ($text ?? ''));
        if (count($chars) <= $maxLength) {
            return implode('', $chars);
        }
        $endChars = self::utf8Chars($suffix);
        $sliceLen = max(0, $maxLength - count($endChars));
        return implode('', array_slice($chars, 0, $sliceLen)) . $suffix;
    }

    /**
     * Complète une chaîne par la gauche jusqu'à atteindre la longueur souhaitée.
     *
     * @param string|int|float $text Texte ou nombre à formater.
     * @param int $length Longueur finale souhaitée.
     * @param string $padChar Caractère de remplissage.
     * @return string Chaîne complétée à gauche.
     *
     * @example <caption>Exemple 1 : Zéros en tête</caption>
     * echo NStr::padStart(42, 5, '0'); // '00042'
     *
     * @example <caption>Exemple 2 : Aligner à droite</caption>
     * echo NStr::padStart('NLib', 8, ' '); // '    NLib'
     */
    public static function padStart(string|int|float $text, int $length, string $padChar = ' '): string
    {
        $pad = $padChar !== '' ? $padChar : ' ';
        return str_pad((string) $text, max(0, $length), $pad, STR_PAD_LEFT);
    }

    /**
     * Complète une chaîne par la droite jusqu'à atteindre la longueur souhaitée.
     *
     * @param string|int|float $text Texte ou nombre à formater.
     * @param int $length Longueur finale souhaitée.
     * @param string $padChar Caractère de remplissage.
     * @return string Chaîne complétée à droite.
     *
     * @example <caption>Exemple 1 : Compléter avec des points</caption>
     * echo NStr::padEnd('Chargement', 13, '.'); // 'Chargement...'
     *
     * @example <caption>Exemple 2 : Aligner une colonne</caption>
     * echo NStr::padEnd('ID', 6, ' '); // 'ID    '
     */
    public static function padEnd(string|int|float $text, int $length, string $padChar = ' '): string
    {
        $pad = $padChar !== '' ? $padChar : ' ';
        return str_pad((string) $text, max(0, $length), $pad, STR_PAD_RIGHT);
    }

    /**
     * Répète une chaîne un nombre donné de fois.
     *
     * @param mixed $text Chaîne à répéter.
     * @param int $count Nombre de répétitions (>= 0).
     * @return string Chaîne répétée.
     *
     * @example <caption>Exemple 1 : Ligne de séparation</caption>
     * echo NStr::repeat('-', 10); // '----------'
     *
     * @example <caption>Exemple 2 : Motif</caption>
     * echo NStr::repeat('ab', 3); // 'ababab'
     */
    public static function repeat(mixed $text, int $count): string
    {
        return str_repeat((string) ($text ?? ''), max(0, $count));
    }

    /**
     * Inverse l'ordre des caractères d'une chaîne en respectant Unicode.
     *
     * @param mixed $text Texte à inverser.
     * @return string Texte inversé.
     *
     * @example <caption>Exemple 1 : Inverser un mot</caption>
     * echo NStr::reverse('NLib'); // 'biLN'
     *
     * @example <caption>Exemple 2 : Palindrome</caption>
     * var_dump(NStr::reverse('radar') === 'radar'); // true
     */
    public static function reverse(mixed $text): string
    {
        return implode('', array_reverse(self::utf8Chars((string) ($text ?? ''))));
    }

    /**
     * Remplace toutes les occurrences d'une sous-chaîne par une autre.
     *
     * @param mixed $text Texte source.
     * @param mixed $search Sous-chaîne à remplacer.
     * @param mixed $replacement Chaîne de remplacement.
     * @return string Texte modifié.
     *
     * @example <caption>Exemple 1 : Remplacer un caractère</caption>
     * echo NStr::replaceAll('a-b-c', '-', '_'); // 'a_b_c'
     *
     * @example <caption>Exemple 2 : Supprimer les espaces</caption>
     * echo NStr::replaceAll('12 34 56', ' ', ''); // '123456'
     */
    public static function replaceAll(mixed $text, mixed $search, mixed $replacement): string
    {
        $source = (string) ($text ?? '');
        $target = (string) ($search ?? '');
        if ($target === '') {
            return $source;
        }
        return str_replace($target, (string) ($replacement ?? ''), $source);
    }

    /**
     * Remplace les balises `{cle}` ou `{{cle}}` dans un texte par les valeurs correspondantes.
     *
     * @param mixed $text Gabarit de texte.
     * @param array|string $data Dictionnaire des valeurs (tableau associatif ou JSON).
     * @return string Texte interpolé.
     *
     * @example <caption>Exemple 1 : Accolades simples {cle}</caption>
     * echo NStr::template('Serveur {host}:{port}', ['host' => 'localhost', 'port' => 8080]);
     *
     * @example <caption>Exemple 2 : Doubles accolades {{cle}}</caption>
     * echo NStr::template('Bonjour {{utilisateur}} !', ['utilisateur' => 'Neta']);
     */
    public static function template(mixed $text, array|string $data = []): string
    {
        $source = (string) ($text ?? '');
        $context = is_array($data) ? $data : (json_decode($data, true) ?: []);
        if (!is_array($context) || $context === []) {
            return $source;
        }

        return (string) preg_replace_callback(
            '/(?<!\{)\{\{\s*([a-zA-Z0-9_]+)\s*\}\}(?!\})|(?<!\{)\{\s*([a-zA-Z0-9_]+)\s*\}(?!\})/',
            static function (array $matches) use ($context): string {
                $key = ($matches[1] !== '' ? $matches[1] : ($matches[2] ?? ''));
                if ($key !== '' && array_key_exists($key, $context) && $context[$key] !== null) {
                    return (string) $context[$key];
                }
                return $matches[0];
            },
            $source
        );
    }

    /**
     * Masque une partie d'une chaîne tout en conservant le début et/ou la fin.
     *
     * @param string|int|float $text Chaîne ou nombre à masquer.
     * @param array|string $options Options (`visibleStart`, `visibleEnd`, `maskChar`).
     * @return string Chaîne masquée.
     *
     * @example <caption>Exemple 1 : Garder les 4 derniers caractères</caption>
     * echo NStr::mask('4532015112830366'); // '************0366'
     *
     * @example <caption>Exemple 2 : Début, fin et caractère personnalisé</caption>
     * echo NStr::mask('SECRET2026', ['visibleStart' => 0, 'visibleEnd' => 4, 'maskChar' => '#']); // '######2026'
     */
    public static function mask(string|int|float $text, array|string $options = []): string
    {
        $chars = self::utf8Chars((string) $text);
        $len = count($chars);
        if ($len === 0) {
            return '';
        }

        $opts = self::parseOptions($options);
        $startCount = max(0, (int) ($opts['visibleStart'] ?? 0));
        $endCount = max(0, (int) ($opts['visibleEnd'] ?? 4));
        $rawMask = isset($opts['maskChar']) && is_string($opts['maskChar']) && $opts['maskChar'] !== ''
            ? $opts['maskChar']
            : '*';
        $maskSymbol = self::utf8Chars($rawMask)[0];

        if ($startCount + $endCount >= $len) {
            return implode('', $chars);
        }

        $startPart = implode('', array_slice($chars, 0, $startCount));
        $endPart = $endCount > 0 ? implode('', array_slice($chars, $len - $endCount)) : '';
        $maskedLength = $len - $startCount - $endCount;

        return $startPart . str_repeat($maskSymbol, $maskedLength) . $endPart;
    }

    /**
     * Compte le nombre d'occurrences d'une sous-chaîne dans un texte selon les options fournies.
     *
     * @param mixed $text Texte dans lequel compter.
     * @param mixed $subString Sous-chaîne à dénombrer.
     * @param array|string|bool $options Options de comparaison.
     * @return int Nombre d'occurrences trouvées.
     *
     * @example <caption>Exemple 1 : Compter une sous-chaîne</caption>
     * echo NStr::countOccurrences('banane', 'an'); // 2
     *
     * @example <caption>Exemple 2 : Sans tenir compte de la casse ni des accents</caption>
     * echo NStr::countOccurrences('Été, été, ETE', 'ete', ['caseSensitive' => false, 'ignoreAccents' => true]); // 3
     */
    public static function countOccurrences(mixed $text, mixed $subString, array|string|bool $options = []): int
    {
        if ($text === null || $subString === null) {
            return 0;
        }
        $source = self::prepareComparison($text, $options);
        $target = self::prepareComparison($subString, $options);
        if ($source === '' || $target === '') {
            return 0;
        }
        return substr_count($source, $target);
    }

    /**
     * Compte le nombre de mots présents dans une chaîne de caractères.
     *
     * @param mixed $text Texte à analyser.
     * @return int Nombre de mots.
     *
     * @example <caption>Exemple 1 : Phrase standard</caption>
     * echo NStr::wordCount('NLib est un écosystème universel'); // 5
     *
     * @example <caption>Exemple 2 : Chaîne vide</caption>
     * echo NStr::wordCount('    '); // 0
     */
    public static function wordCount(mixed $text): int
    {
        $cleaned = self::cleanSpaces($text);
        if ($cleaned === '') {
            return 0;
        }
        return count(explode(' ', $cleaned));
    }

    /**
     * Génère une chaîne aléatoire de la longueur demandée à partir d'un alphabet donné.
     *
     * @param int $length Longueur de la chaîne à générer.
     * @param string $charset Alphabet utilisé.
     * @return string Chaîne aléatoire générée.
     *
     * @example <caption>Exemple 1 : Identifiant de 12 caractères</caption>
     * echo strlen(NStr::random(12)); // 12
     *
     * @example <caption>Exemple 2 : Code numérique à 6 chiffres</caption>
     * echo strlen(NStr::random(6, '0123456789')); // 6
     */
    public static function random(
        int $length = 16,
        string $charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    ): string {
        $size = max(0, $length);
        if ($size === 0 || $charset === '') {
            return '';
        }
        $chars = self::utf8Chars($charset);
        $maxIdx = count($chars) - 1;
        $result = '';
        for ($i = 0; $i < $size; $i++) {
            $result .= $chars[random_int(0, $maxIdx)];
        }
        return $result;
    }
}
