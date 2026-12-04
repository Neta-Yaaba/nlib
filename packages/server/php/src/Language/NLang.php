<?php

namespace NLib\Language;

use NLib\Log\NLog;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire statique d'internationalisation (i18n) avec dictionnaire par défaut,
 * interpolation de paramètres et gestion du pluriel (`zero`, `one`, `other`).
 *
 * @example
 * NLang::init([
 *     'language' => 'fr',
 *     'defaults' => ['welcome' => 'Welcome {name}', 'save' => 'Save'],
 *     'languages' => [
 *         'fr' => ['welcome' => 'Bonjour {name}', 'save' => 'Enregistrer'],
 *         'en' => ['welcome' => 'Hello {name}'],
 *     ],
 * ]);
 * $msg = NLang::get('welcome', ['name' => 'Madi']); // 'Bonjour Madi'
 *
 * @example
 * NLang::addLanguage('fr', [
 *     'messages' => ['zero' => 'Aucun message', 'one' => '{count} message', 'other' => '{count} messages'],
 *     'auth' => ['login' => 'Connexion'],
 * ]);
 * $countMsg = NLang::get('messages', ['count' => 3]); // '3 messages'
 * $login = NLang::get('auth.login');                  // 'Connexion'
 */
class NLang
{
    private const DEFAULT_LANG = '0';

    /**
     * Code de la langue active.
     *
     * @var string
     */
    private static string $currentLanguage = 'fr';

    /**
     * Dictionnaires indexés par code de langue.
     *
     * @var array<string, array<string, mixed>>
     */
    private static array $dictionaries = [];

    /**
     * Ensemble des codes de langue autorisés (`null` si non restreint).
     *
     * @var array<int, string>|null
     */
    private static ?array $availableLanguages = null;

    /**
     * Initialise le moteur avec la langue active, les langues disponibles,
     * le dictionnaire par défaut et les dictionnaires fournis.
     *
     * @param array<string, mixed> $options Options (`language`, `availableLanguages`, `availables`, `defaults`, `languages`).
     * @return void
     *
     * @example
     * NLang::init([
     *     'language' => 'fr',
     *     'defaults' => ['save' => 'Save', 'cancel' => 'Cancel'],
     *     'languages' => ['fr' => ['save' => 'Enregistrer']],
     * ]);
     *
     * @example
     * NLang::init([
     *     'language' => 'en',
     *     'availableLanguages' => ['fr', 'en'],
     *     'languages' => ['fr' => ['save' => 'Enregistrer'], 'en' => ['save' => 'Save']],
     * ]);
     */
    public static function init(array $options = []): void
    {
        if (array_key_exists('availableLanguages', $options)) {
            self::setAvailableLanguages(is_array($options['availableLanguages']) ? $options['availableLanguages'] : null);
        } elseif (array_key_exists('availables', $options)) {
            self::setAvailableLanguages(is_array($options['availables']) ? $options['availables'] : null);
        }

        if (isset($options['defaults']) && is_array($options['defaults'])) {
            self::setDefaults($options['defaults']);
        }

        if (isset($options['languages']) && is_array($options['languages'])) {
            foreach ($options['languages'] as $code => $dict) {
                if (is_array($dict)) {
                    self::addLanguage((string) $code, $dict);
                }
            }
        }

        if (array_key_exists('language', $options)) {
            $norm = is_string($options['language']) ? self::normalizeLanguageCode($options['language']) : null;
            if ($norm !== null && (self::$availableLanguages === null || in_array($norm, self::$availableLanguages, true))) {
                self::$currentLanguage = $norm;
            } else {
                $fallback = 'fr';
                if (self::$availableLanguages !== null && count(self::$availableLanguages) > 0) {
                    $fallback = in_array('fr', self::$availableLanguages, true) ? 'fr' : self::$availableLanguages[0];
                }
                NLog::warn("NLang::init: Code de langue invalide ou indisponible, repli sur \"{$fallback}\".");
                self::$currentLanguage = $fallback;
            }
        }
    }

    /**
     * Retourne le code normalisé de la langue actuellement active.
     *
     * @return string Code de la langue active.
     *
     * @example
     * $lang = NLang::getLanguage(); // 'fr'
     *
     * @example
     * NLang::setLanguage('en');
     * $lang = NLang::getLanguage(); // 'en'
     */
    public static function getLanguage(): string
    {
        return self::$currentLanguage;
    }

    /**
     * Modifie la langue active si le code est valide et enregistré.
     *
     * @param string $code Nouveau code de langue BCP 47 (`'fr'`, `'en'`, etc.).
     * @return bool `true` si la langue active a été modifiée, sinon `false`.
     *
     * @example
     * NLang::setLanguage('en');
     *
     * @example
     * NLang::setLanguage('fr');
     */
    public static function setLanguage(string $code): bool
    {
        $norm = self::normalizeLanguageCode($code);
        if ($norm === null) {
            NLog::error("NLang::setLanguage: Code de langue invalide \"{$code}\".");
            return false;
        }
        if (self::$availableLanguages !== null && !in_array($norm, self::$availableLanguages, true)) {
            NLog::warn("NLang::setLanguage: La langue \"{$norm}\" n'est pas disponible.");
            return false;
        }
        if (!isset(self::$dictionaries[$norm])) {
            NLog::warn("NLang::setLanguage: La langue \"{$norm}\" n'est pas enregistrée.");
            return false;
        }

        self::$currentLanguage = $norm;
        return true;
    }

    /**
     * Définit la liste des codes de langue disponibles (`null` pour lever la restriction).
     *
     * @param array<int, string>|null $codes Liste de codes BCP 47 ou `null`.
     * @return void
     *
     * @example
     * NLang::setAvailableLanguages(['fr', 'en', 'es']);
     *
     * @example
     * NLang::setAvailableLanguages(null);
     */
    public static function setAvailableLanguages(?array $codes): void
    {
        if ($codes === null) {
            self::$availableLanguages = null;
            return;
        }

        $normalized = [];
        foreach ($codes as $code) {
            if (!is_string($code)) {
                continue;
            }
            $norm = self::normalizeLanguageCode($code);
            if ($norm !== null && !in_array($norm, $normalized, true)) {
                $normalized[] = $norm;
            }
        }
        self::$availableLanguages = $normalized;
    }

    /**
     * Retourne la liste des codes de langue disponibles (ou enregistrés si aucune liste explicite n'est définie).
     *
     * @return array<int, string> Codes de langue disponibles.
     *
     * @example
     * NLang::setAvailableLanguages(['fr', 'en']);
     * $langs = NLang::getAvailableLanguages(); // ['fr', 'en']
     *
     * @example
     * NLang::setAvailableLanguages(null);
     * $langs = NLang::getAvailableLanguages();
     */
    public static function getAvailableLanguages(): array
    {
        if (self::$availableLanguages !== null) {
            return self::$availableLanguages;
        }
        return self::getLanguages();
    }

    /**
     * Indique si une liste explicite de langues disponibles est configurée.
     *
     * @return bool `true` si une liste explicite est définie, sinon `false`.
     *
     * @example
     * NLang::setAvailableLanguages(['fr', 'en']);
     * $has = NLang::hasAvailableLanguages(); // true
     *
     * @example
     * NLang::setAvailableLanguages(null);
     * $has = NLang::hasAvailableLanguages(); // false
     */
    public static function hasAvailableLanguages(): bool
    {
        return self::$availableLanguages !== null;
    }

    /**
     * Vérifie si un code de langue est valide et disponible.
     *
     * @param string $code Code de langue BCP 47.
     * @return bool `true` si disponible, sinon `false`.
     *
     * @example
     * NLang::setAvailableLanguages(['fr', 'en']);
     * $ok = NLang::isLanguageAvailable('en'); // true
     *
     * @example
     * $ok = NLang::isLanguageAvailable('de'); // false
     */
    public static function isLanguageAvailable(string $code): bool
    {
        $norm = self::normalizeLanguageCode($code);
        if ($norm === null) {
            return false;
        }
        if (self::$availableLanguages !== null) {
            return in_array($norm, self::$availableLanguages, true);
        }
        return self::hasLanguage($norm);
    }

    /**
     * Résout un code de langue (exact ou langue de base) vers un code disponible.
     *
     * @param string $code Code de langue BCP 47 (`'fr-FR'`, `'en-US'`, etc.).
     * @param array<string, mixed>|null $candidates Dictionnaires candidats si aucune liste explicite n'est définie.
     * @return string|null Code normalisé disponible ou `null`.
     *
     * @example
     * NLang::setAvailableLanguages(['fr', 'en']);
     * $resolved = NLang::resolveAvailableLanguage('fr-FR'); // 'fr'
     *
     * @example
     * $resolved = NLang::resolveAvailableLanguage('en-US', ['fr' => [], 'en' => []]); // 'en'
     */
    public static function resolveAvailableLanguage(string $code, ?array $candidates = null): ?string
    {
        $norm = self::normalizeLanguageCode($code);
        if ($norm === null) {
            return null;
        }

        $base = str_contains($norm, '-') ? explode('-', $norm)[0] : null;

        if (self::$availableLanguages !== null) {
            if (in_array($norm, self::$availableLanguages, true)) {
                return $norm;
            }
            if ($base !== null && in_array($base, self::$availableLanguages, true)) {
                return $base;
            }
            return null;
        }

        if ($candidates !== null) {
            $candidateList = [];
            foreach (array_keys($candidates) as $key) {
                $keyNorm = self::normalizeLanguageCode((string) $key);
                if ($keyNorm !== null) {
                    $candidateList[] = $keyNorm;
                }
            }
            if (in_array($norm, $candidateList, true)) {
                return $norm;
            }
            if ($base !== null && in_array($base, $candidateList, true)) {
                return $base;
            }
            return null;
        }

        if (self::hasLanguage($norm)) {
            return $norm;
        }
        if ($base !== null && self::hasLanguage($base)) {
            return $base;
        }
        return null;
    }

    /**
     * Retourne la liste des codes de langues enregistrés.
     *
     * @return array<int, string> Codes des langues enregistrées.
     *
     * @example
     * $langs = NLang::getLanguages(); // ['fr', 'en']
     *
     * @example
     * $count = count(NLang::getLanguages());
     */
    public static function getLanguages(): array
    {
        return array_values(array_filter(
            array_keys(self::$dictionaries),
            static fn (string $code): bool => $code !== self::DEFAULT_LANG
        ));
    }

    /**
     * Vérifie si une langue est enregistrée dans le dictionnaire.
     *
     * @param string $code Code de langue BCP 47.
     * @return bool `true` si enregistrée, sinon `false`.
     *
     * @example
     * $hasFr = NLang::hasLanguage('fr');
     *
     * @example
     * $hasZz = NLang::hasLanguage('zz'); // false
     */
    public static function hasLanguage(string $code): bool
    {
        $norm = self::normalizeLanguageCode($code);
        return $norm !== null && isset(self::$dictionaries[$norm]);
    }

    /**
     * Enregistre ou remplace le dictionnaire d'expressions par défaut utilisé en secours.
     *
     * @param array<string, mixed> $dictionary Dictionnaire par défaut.
     * @return void
     *
     * @example
     * NLang::setDefaults(['save' => 'Enregistrer', 'welcome' => 'Bonjour {name}']);
     *
     * @example
     * NLang::setDefaults(['auth' => ['login' => 'Connexion']]);
     */
    public static function setDefaults(array $dictionary = []): void
    {
        self::$dictionaries[self::DEFAULT_LANG] = $dictionary;
    }

    /**
     * Retourne le dictionnaire d'expressions par défaut.
     *
     * @return array<string, mixed> Dictionnaire par défaut.
     *
     * @example
     * $defaults = NLang::getDefaults();
     *
     * @example
     * $saveLabel = NLang::getDefaults()['save'] ?? '';
     */
    public static function getDefaults(): array
    {
        return self::$dictionaries[self::DEFAULT_LANG] ?? [];
    }

    /**
     * Ajoute ou remplace le dictionnaire d'une langue en mémoire.
     *
     * @param string $code Code de langue BCP 47 (`'fr'`, `'en-US'`, etc.).
     * @param array<string, mixed> $dictionary Dictionnaire clé-valeur (peut être imbriqué).
     * @return bool `true` si enregistré, sinon `false`.
     *
     * @example
     * NLang::addLanguage('fr', ['save' => 'Enregistrer', 'cancel' => 'Annuler']);
     *
     * @example
     * NLang::addLanguage('fr', ['auth' => ['login' => 'Connexion']]);
     */
    public static function addLanguage(string $code, array $dictionary = []): bool
    {
        $norm = self::normalizeLanguageCode($code);
        if ($norm === null) {
            NLog::error("NLang::addLanguage: Code de langue invalide \"{$code}\".");
            return false;
        }
        if (self::$availableLanguages !== null && !in_array($norm, self::$availableLanguages, true)) {
            NLog::warn("NLang::addLanguage: La langue \"{$norm}\" n'est pas dans la liste des langues disponibles.");
            return false;
        }

        self::$dictionaries[$norm] = $dictionary;
        return true;
    }

    /**
     * Supprime une langue et ses traductions (hors langue active).
     *
     * @param string $code Code de langue à supprimer.
     * @return bool `true` si supprimée, sinon `false`.
     *
     * @example
     * NLang::addLanguage('es', ['save' => 'Guardar']);
     * $ok = NLang::removeLanguage('es'); // true
     *
     * @example
     * $ok = NLang::removeLanguage('de'); // false
     */
    public static function removeLanguage(string $code): bool
    {
        $norm = self::normalizeLanguageCode($code);
        if ($norm === null) {
            NLog::error("NLang::removeLanguage: Code de langue invalide \"{$code}\".");
            return false;
        }
        if ($norm === self::$currentLanguage) {
            NLog::warn("NLang::removeLanguage: La langue active \"{$norm}\" ne peut pas être supprimée.");
            return false;
        }
        if (!isset(self::$dictionaries[$norm])) {
            return false;
        }

        unset(self::$dictionaries[$norm]);
        return true;
    }

    /**
     * Récupère une expression traduite (`'save'`, `'user.create'` ou `['user', 'create']`)
     * avec support du pluriel (`zero`, `one`, `other`), repli sur le dictionnaire par défaut
     * et interpolation `{param}`.
     *
     * @param string|array<int, string> $key Identifiant ou chemin de traduction.
     * @param array<string, mixed> $params Paramètres dynamiques à interpoler.
     * @param array<string, mixed>|string $optionsOrDefault Expression par défaut ou options (`default`, `countParam`, `language`, `fallback`, `missingBehavior`).
     * @return string Chaîne traduite.
     *
     * @example
     * $label = NLang::get('user.create');
     *
     * @example
     * $msg = NLang::get('welcome', ['name' => 'Madi'], 'Bonjour {name}');
     */
    public static function get(string|array $key, array $params = [], array|string $optionsOrDefault = []): string
    {
        $isDefaultStr = is_string($optionsOrDefault);
        $opts = !$isDefaultStr && is_array($optionsOrDefault) ? $optionsOrDefault : [];
        $defaultExpr = $isDefaultStr
            ? $optionsOrDefault
            : (isset($opts['default']) && is_string($opts['default']) ? $opts['default'] : null);
        $missingBehavior = isset($opts['missingBehavior']) && is_string($opts['missingBehavior']) && $opts['missingBehavior'] !== ''
            ? $opts['missingBehavior']
            : 'key';
        $countParam = isset($opts['countParam']) && is_string($opts['countParam']) && NStr::trim($opts['countParam']) !== ''
            ? NStr::trim($opts['countParam'])
            : 'count';

        $isValidKey = is_array($key)
            ? count($key) > 0
            : (NStr::trim($key) !== '');
        if (!$isValidKey) {
            return $missingBehavior === 'empty' ? '' : (is_string($key) ? $key : '');
        }

        $cleanKey = is_array($key) ? $key : NStr::trim($key);
        $keyLabel = is_array($cleanKey) ? implode('.', $cleanKey) : $cleanKey;
        $optLang = isset($opts['language']) && is_string($opts['language']) ? $opts['language'] : '';
        $targetLang = $optLang !== ''
            ? (self::normalizeLanguageCode($optLang) ?? self::$currentLanguage)
            : self::$currentLanguage;

        $currentDict = self::$dictionaries[$targetLang] ?? null;
        $currentVal = self::resolveKey($currentDict, $cleanKey, $params, $countParam);
        if ($currentVal !== null) {
            return self::interpolate($currentVal, $params);
        }

        if (($opts['fallback'] ?? true) !== false) {
            $defaultDict = self::$dictionaries[self::DEFAULT_LANG] ?? null;
            $defaultVal = self::resolveKey($defaultDict, $cleanKey, $params, $countParam);
            if ($defaultVal !== null) {
                return self::interpolate($defaultVal, $params);
            }
        }

        if ($defaultExpr !== null) {
            return self::interpolate($defaultExpr, $params);
        }

        return $missingBehavior === 'empty' ? '' : $keyLabel;
    }

    /**
     * Libère les dictionnaires et réinitialise l'état interne de `NLang`.
     *
     * @return void
     *
     * @example
     * NLang::destroy();
     *
     * @example
     * NLang::destroy();
     * NLang::init(['language' => 'en']);
     */
    public static function destroy(): void
    {
        self::$dictionaries = [];
        self::$availableLanguages = null;
        self::$currentLanguage = 'fr';
    }

    /**
     * Résout une clé simple, pointée ou en tableau dans un dictionnaire donné,
     * en sélectionnant la forme plurielle (`zero`, `one`, `other`) si la valeur est un tableau associatif.
     *
     * @param array<string, mixed>|null $dict Dictionnaire cible.
     * @param string|array<int, string> $key Clé ou chemin.
     * @param array<string, mixed> $params Paramètres contenant éventuellement le compteur.
     * @param string $countParam Nom du paramètre numérique pour le pluriel.
     * @return string|null Valeur textuelle résolue ou `null`.
     *
     * @example
     * // Résout 'user.create' dans ['user' => ['create' => 'Créer']] -> 'Créer'.
     *
     * @example
     * // Résout ['messages' => ['one' => '1 msg', 'other' => '{count} msgs']] avec count=3 -> '{count} msgs'.
     */
    private static function resolveKey(?array $dict, string|array $key, array $params = [], string $countParam = 'count'): ?string
    {
        if (!is_array($dict)) {
            return null;
        }

        $sentinel = new \stdClass();
        $val = $sentinel;

        if (is_array($key)) {
            $val = NJson::get($dict, $key, $sentinel);
        } else {
            if (array_key_exists($key, $dict)) {
                $val = $dict[$key];
            } elseif (str_contains($key, '.')) {
                $val = NJson::get($dict, explode('.', $key), $sentinel);
            }
        }

        if ($val === $sentinel) {
            return null;
        }

        if (is_array($val)) {
            $rawCount = $params[$countParam] ?? null;
            if ($rawCount !== null && $rawCount !== '' && is_numeric($rawCount)) {
                $num = (float) $rawCount;
                if ($num == 0.0 && isset($val['zero'])) {
                    $val = $val['zero'];
                } elseif (($num == 1.0 || $num == 0.0) && isset($val['one'])) {
                    $val = $val['one'];
                } elseif (isset($val['other'])) {
                    $val = $val['other'];
                }
            } elseif (isset($val['other'])) {
                $val = $val['other'];
            }
        }

        if (is_string($val)) {
            return $val;
        }
        if (is_int($val) || is_float($val)) {
            return (string) $val;
        }
        if (is_bool($val)) {
            return $val ? 'true' : 'false';
        }

        return null;
    }

    /**
     * Valide et normalise un code de langue selon les conventions BCP 47.
     *
     * @param string $code Code de langue brut.
     * @return string|null Code normalisé ou `null` si invalide.
     *
     * @example
     * // 'fr_fr' -> 'fr-FR'
     *
     * @example
     * // '123' -> null
     */
    private static function normalizeLanguageCode(string $code): ?string
    {
        $cleaned = str_replace('_', '-', NStr::trim($code));
        if (!preg_match('/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/', $cleaned)) {
            return null;
        }

        $parts = explode('-', $cleaned);
        $formatted = [];
        foreach ($parts as $idx => $part) {
            if ($idx === 0) {
                $formatted[] = NStr::toLower($part);
            } elseif (strlen($part) === 4 && ctype_alpha($part)) {
                $formatted[] = strtoupper($part[0]) . NStr::toLower(substr($part, 1));
            } elseif (strlen($part) === 2 && ctype_alpha($part)) {
                $formatted[] = strtoupper($part);
            } else {
                $formatted[] = NStr::toLower($part);
            }
        }

        return implode('-', $formatted);
    }

    /**
     * Remplace en une passe les paramètres `{param}` dans une chaîne traduite.
     *
     * @param string $template Modèle de traduction.
     * @param array<string, mixed> $params Paramètres dynamiques.
     * @return string Chaîne interpolée.
     *
     * @example
     * // ('Bonjour {name}', ['name' => 'Madi']) -> 'Bonjour Madi'
     *
     * @example
     * // ('Enregistrer', []) -> 'Enregistrer'
     */
    private static function interpolate(string $template, array $params = []): string
    {
        if (!str_contains($template, '{')) {
            return $template;
        }

        return (string) preg_replace_callback('/\{([a-zA-Z0-9_.-]+)\}/', static function (array $matches) use ($params): string {
            $paramName = $matches[1];
            if (!array_key_exists($paramName, $params) || $params[$paramName] === null) {
                return $matches[0];
            }
            $val = $params[$paramName];
            if (is_string($val) || is_int($val) || is_float($val)) {
                return (string) $val;
            }
            if (is_bool($val)) {
                return $val ? 'true' : 'false';
            }
            return $matches[0];
        }, $template);
    }
}
