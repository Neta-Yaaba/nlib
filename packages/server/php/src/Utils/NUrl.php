<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de gestion et traitement des URLs et paramètres de requête.
 *
 * @example <caption>Exemple 1 : Validation, analyse et extraction</caption>
 * var_dump(NUrl::isValid('https://api.nlib.dev/v1/users?page=2')); // true
 * var_dump(NUrl::isHttps('https://api.nlib.dev'));                 // true
 * echo NUrl::getDomain('https://api.nlib.dev:8080/v1');            // 'api.nlib.dev'
 *
 * @example <caption>Exemple 2 : Paramètres de requête et jointure</caption>
 * $url = NUrl::setQueryParams('https://nlib.dev/search', ['q' => 'sqlite', 'page' => 1]);
 * echo $url; // 'https://nlib.dev/search?q=sqlite&page=1'
 * echo NUrl::join('https://api.nlib.dev/', '/v1/', '/users/42/');
 */
class NUrl
{
    /**
     * Normalise des options passées sous forme de tableau ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['allowRelative' => true])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"stripHash":true}')
     */
    private static function parseOptions(array|string $options): array
    {
        if (is_array($options)) {
            return $options;
        }
        $decoded = json_decode($options, true);
        return is_array($decoded) ? $decoded : [];
    }

    /**
     * Décompose une URL brute (absolue ou relative) en structure interne.
     *
     * @param mixed $url Chaîne URL à analyser.
     * @return array<string, mixed>|null Composants internes ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : URL absolue</caption>
     * // Interne : self::toUrlParts('https://nlib.dev/api')
     *
     * @example <caption>Exemple 2 : URL relative</caption>
     * // Interne : self::toUrlParts('/api/users?id=1')
     */
    private static function toUrlParts(mixed $url): ?array
    {
        if (!is_string($url)) {
            return null;
        }
        $trimmed = trim($url);
        if ($trimmed === '') {
            return null;
        }

        $isAbs = self::isAbsolute($trimmed);
        $isRel = !$isAbs && (
            str_starts_with($trimmed, '/') ||
            str_starts_with($trimmed, '?') ||
            str_starts_with($trimmed, '#') ||
            str_starts_with($trimmed, './') ||
            str_starts_with($trimmed, '../')
        );

        if (!$isAbs && !$isRel) {
            return null;
        }

        $toParse = $isRel ? 'http://nlib.local' . (str_starts_with($trimmed, '/') ? $trimmed : '/' . ltrim($trimmed, './')) : $trimmed;
        $parts = @parse_url($toParse);
        if (!is_array($parts)) {
            return null;
        }

        $scheme = isset($parts['scheme']) ? strtolower($parts['scheme']) : '';
        $host = isset($parts['host']) ? strtolower($parts['host']) : '';
        if (!$isRel && ($scheme === '' || $host === '')) {
            return null;
        }

        $port = isset($parts['port']) ? (string) $parts['port'] : '';
        $hostWithPort = $port !== '' ? $host . ':' . $port : $host;
        $origin = $isRel ? '' : ($scheme . '://' . $hostWithPort);
        $pathname = $parts['path'] ?? '/';
        if ($pathname === '') {
            $pathname = '/';
        }
        $search = isset($parts['query']) && $parts['query'] !== '' ? '?' . $parts['query'] : '';
        $hash = isset($parts['fragment']) && $parts['fragment'] !== '' ? '#' . $parts['fragment'] : '';

        return [
            'protocol' => $isRel ? '' : $scheme,
            'origin' => $origin,
            'host' => $isRel ? '' : $hostWithPort,
            'hostname' => $isRel ? '' : $host,
            'port' => $isRel ? '' : $port,
            'pathname' => $pathname,
            'search' => $search,
            'hash' => $hash,
            'username' => $isRel ? '' : ($parts['user'] ?? ''),
            'password' => $isRel ? '' : ($parts['pass'] ?? ''),
            'isRelative' => $isRel,
        ];
    }

    /**
     * Reconstruit une chaîne URL à partir de ses parties internes.
     *
     * @param array<string, mixed> $parts Structure interne issue de `toUrlParts()`.
     * @return string URL reconstruite.
     *
     * @example <caption>Exemple 1 : URL absolue</caption>
     * // Interne : self::formatUrlParts($parts) -> 'https://nlib.dev/path?a=1'
     *
     * @example <caption>Exemple 2 : URL relative</caption>
     * // Interne : self::formatUrlParts($parts) -> '/path?a=1'
     */
    private static function formatUrlParts(array $parts): string
    {
        if ($parts['isRelative'] === true) {
            return $parts['pathname'] . $parts['search'] . $parts['hash'];
        }
        $auth = '';
        if ($parts['username'] !== '') {
            $auth = $parts['username'];
            if ($parts['password'] !== '') {
                $auth .= ':' . $parts['password'];
            }
            $auth .= '@';
        }
        return $parts['protocol'] . '://' . $auth . $parts['host'] . $parts['pathname'] . $parts['search'] . $parts['hash'];
    }

    /**
     * Vérifie si la valeur fournie est une URL valide.
     *
     * @param mixed $url Valeur à tester.
     * @param array|string $options Options (`allowedProtocols`, `allowRelative`, `requireTld`).
     * @return bool `true` si l'URL est valide selon les critères, sinon `false`.
     *
     * @example <caption>Exemple 1 : URLs HTTP/HTTPS valides</caption>
     * var_dump(NUrl::isValid('https://nlib.dev/docs'));     // true
     * var_dump(NUrl::isValid('http://localhost:3000/api')); // true
     *
     * @example <caption>Exemple 2 : URL relative avec allowRelative</caption>
     * var_dump(NUrl::isValid('/api/users'));                            // false
     * var_dump(NUrl::isValid('/api/users', ['allowRelative' => true])); // true
     */
    public static function isValid(mixed $url, array|string $options = []): bool
    {
        if (!is_string($url) || trim($url) === '') {
            return false;
        }
        $opts = self::parseOptions($options);
        $allowRelative = ($opts['allowRelative'] ?? false) === true;
        $parts = self::toUrlParts($url);
        if ($parts === null) {
            return false;
        }
        if ($parts['isRelative'] === true) {
            return $allowRelative;
        }

        $allowedProtocols = ['http', 'https'];
        if (isset($opts['allowedProtocols']) && is_array($opts['allowedProtocols'])) {
            $allowedProtocols = [];
            foreach ($opts['allowedProtocols'] as $p) {
                if (is_string($p) && trim($p) !== '') {
                    $allowedProtocols[] = rtrim(strtolower(trim($p)), ':');
                }
            }
        }

        if ($allowedProtocols !== [] && !in_array($parts['protocol'], $allowedProtocols, true)) {
            return false;
        }

        $requireTld = ($opts['requireTld'] ?? true) !== false;
        if ($requireTld) {
            $host = $parts['hostname'];
            $isLocal = $host === 'localhost' || $host === '127.0.0.1' || $host === '[::1]';
            $isIpv4 = preg_match('/^(\d{1,3}\.){3}\d{1,3}$/', $host) === 1;
            $hasTld = str_contains($host, '.') && !str_starts_with($host, '.') && !str_ends_with($host, '.');
            if (!$isLocal && !$isIpv4 && !$hasTld) {
                return false;
            }
        }

        return true;
    }

    /**
     * Vérifie si une URL utilise un protocole sécurisé (`https` ou `wss`).
     *
     * @param string $url URL à tester.
     * @return bool `true` si le protocole est `https` ou `wss`, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL HTTPS sécurisée</caption>
     * var_dump(NUrl::isHttps('https://nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : URL HTTP non chiffrée</caption>
     * var_dump(NUrl::isHttps('http://nlib.dev')); // false
     */
    public static function isHttps(string $url): bool
    {
        $parts = self::toUrlParts($url);
        if ($parts === null || $parts['isRelative'] === true) {
            return false;
        }
        return $parts['protocol'] === 'https' || $parts['protocol'] === 'wss';
    }

    /**
     * Vérifie si l'URL est absolue (commence par un schéma avec `://`).
     *
     * @param mixed $url URL à tester.
     * @return bool `true` si l'URL est absolue, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL absolue</caption>
     * var_dump(NUrl::isAbsolute('https://nlib.dev/v1')); // true
     *
     * @example <caption>Exemple 2 : Chemin relatif</caption>
     * var_dump(NUrl::isAbsolute('/v1/users')); // false
     */
    public static function isAbsolute(mixed $url): bool
    {
        if (!is_string($url)) {
            return false;
        }
        return preg_match('/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//', trim($url)) === 1;
    }

    /**
     * Vérifie si l'URL est relative (ne contient pas de schéma/protocole).
     *
     * @param mixed $url URL à tester.
     * @return bool `true` si l'URL est relative, sinon `false`.
     *
     * @example <caption>Exemple 1 : URL relative</caption>
     * var_dump(NUrl::isRelative('/dashboard/settings')); // true
     *
     * @example <caption>Exemple 2 : URL absolue</caption>
     * var_dump(NUrl::isRelative('https://nlib.dev')); // false
     */
    public static function isRelative(mixed $url): bool
    {
        if (!is_string($url) || trim($url) === '') {
            return false;
        }
        return !self::isAbsolute($url);
    }

    /**
     * Vérifie si deux URLs partagent la même origine (`protocol + hostname + port`).
     *
     * @param string $urlA Première URL.
     * @param string $urlB Seconde URL.
     * @return bool `true` si les deux URLs ont la même origine, sinon `false`.
     *
     * @example <caption>Exemple 1 : Même origine</caption>
     * var_dump(NUrl::isSameOrigin('https://nlib.dev/a', 'https://nlib.dev/b?x=1')); // true
     *
     * @example <caption>Exemple 2 : Origines différentes</caption>
     * var_dump(NUrl::isSameOrigin('https://nlib.dev', 'https://api.nlib.dev')); // false
     */
    public static function isSameOrigin(string $urlA, string $urlB): bool
    {
        $a = self::toUrlParts($urlA);
        $b = self::toUrlParts($urlB);
        if ($a === null || $b === null || $a['isRelative'] === true || $b['isRelative'] === true) {
            return false;
        }
        return $a['origin'] === $b['origin'];
    }

    /**
     * Compare deux URLs après normalisation.
     *
     * @param string $urlA Première URL.
     * @param string $urlB Seconde URL.
     * @param array|string $options Options de normalisation.
     * @return bool `true` si les deux URLs sont équivalentes, sinon `false`.
     *
     * @example <caption>Exemple 1 : Paramètres de requête dans un ordre différent</caption>
     * var_dump(NUrl::equals('https://nlib.dev/items?b=2&a=1', 'https://nlib.dev/items/?a=1&b=2')); // true
     *
     * @example <caption>Exemple 2 : Ignorer l'ancre #hash</caption>
     * var_dump(NUrl::equals('https://nlib.dev/docs#intro', 'https://nlib.dev/docs', ['stripHash' => true])); // true
     */
    public static function equals(string $urlA, string $urlB, array|string $options = []): bool
    {
        $normA = self::normalize($urlA, $options);
        $normB = self::normalize($urlB, $options);
        return $normA !== '' && $normB !== '' && $normA === $normB;
    }

    /**
     * Décompose une URL en un tableau structuré contenant ses composants, ou retourne `null` si invalide.
     *
     * @param string $url URL à analyser.
     * @return array<string, mixed>|null Composants détaillés ou `null`.
     *
     * @example <caption>Exemple 1 : URL complète</caption>
     * $info = NUrl::parse('https://api.nlib.dev:8443/v1/users?role=admin#top');
     *
     * @example <caption>Exemple 2 : URL relative</caption>
     * $rel = NUrl::parse('/articles?page=3');
     */
    public static function parse(string $url): ?array
    {
        $parts = self::toUrlParts($url);
        if ($parts === null) {
            return null;
        }
        return [
            'href' => self::formatUrlParts($parts),
            'protocol' => $parts['protocol'],
            'origin' => $parts['origin'],
            'host' => $parts['host'],
            'hostname' => $parts['hostname'],
            'port' => $parts['port'],
            'pathname' => $parts['pathname'],
            'search' => $parts['search'],
            'query' => self::parseQueryString($parts['search']),
            'hash' => ltrim($parts['hash'], '#'),
            'username' => $parts['username'],
            'password' => $parts['password'],
            'isRelative' => $parts['isRelative'],
        ];
    }

    /**
     * Extrait le protocole sans les deux-points (`'https'`, `'http'`), ou `''` si relatif ou invalide.
     *
     * @param string $url URL cible.
     * @return string Protocole en minuscules ou `''`.
     *
     * @example <caption>Exemple 1 : Extraire le protocole</caption>
     * echo NUrl::getProtocol('https://nlib.dev'); // 'https'
     *
     * @example <caption>Exemple 2 : Chemin relatif</caption>
     * echo NUrl::getProtocol('/chemin/local'); // ''
     */
    public static function getProtocol(string $url): string
    {
        return self::parse($url)['protocol'] ?? '';
    }

    /**
     * Extrait le nom de domaine (`hostname`, sans le port) d'une URL.
     *
     * @param string $url URL cible.
     * @param bool $stripWww Retire le préfixe `'www.'` si `true`.
     * @return string Nom de domaine ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le domaine</caption>
     * echo NUrl::getDomain('https://www.nlib.dev:8080/docs'); // 'www.nlib.dev'
     *
     * @example <caption>Exemple 2 : Sans le préfixe www.</caption>
     * echo NUrl::getDomain('https://www.nlib.dev/docs', true); // 'nlib.dev'
     */
    public static function getDomain(string $url, bool $stripWww = false): string
    {
        $hostname = self::parse($url)['hostname'] ?? '';
        if ($hostname === '') {
            return '';
        }
        return $stripWww ? (string) preg_replace('/^www\./i', '', $hostname) : $hostname;
    }

    /**
     * Extrait le chemin (`pathname`) d'une URL.
     *
     * @param string $url URL cible.
     * @return string Chemin de l'URL ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le chemin</caption>
     * echo NUrl::getPath('https://nlib.dev/v1/users?id=10'); // '/v1/users'
     *
     * @example <caption>Exemple 2 : URL racine</caption>
     * echo NUrl::getPath('https://nlib.dev'); // '/'
     */
    public static function getPath(string $url): string
    {
        return self::parse($url)['pathname'] ?? '';
    }

    /**
     * Découpe le chemin (`pathname`) d'une URL en un tableau de segments décodés.
     *
     * @param string $url URL ou chemin à découper.
     * @return string[] Tableau des segments du chemin.
     *
     * @example <caption>Exemple 1 : Extraire les segments</caption>
     * print_r(NUrl::getPathSegments('https://nlib.dev/api/v1/users/42/')); // ['api', 'v1', 'users', '42']
     *
     * @example <caption>Exemple 2 : URL racine</caption>
     * print_r(NUrl::getPathSegments('https://nlib.dev/')); // []
     */
    public static function getPathSegments(string $url): array
    {
        $pathname = self::getPath($url);
        if ($pathname === '') {
            return [];
        }
        $segments = array_values(array_filter(explode('/', $pathname), static fn (string $s): bool => $s !== ''));
        return array_map(static fn (string $s): string => rawurldecode($s), $segments);
    }

    /**
     * Extrait l'ancre (`hash` sans le `'#'`) d'une URL.
     *
     * @param string $url URL cible.
     * @return string Valeur du hash ou `''`.
     *
     * @example <caption>Exemple 1 : Extraire l'ancre</caption>
     * echo NUrl::getHash('https://nlib.dev/guide#installation'); // 'installation'
     *
     * @example <caption>Exemple 2 : URL sans ancre</caption>
     * echo NUrl::getHash('https://nlib.dev/guide'); // ''
     */
    public static function getHash(string $url): string
    {
        return self::parse($url)['hash'] ?? '';
    }

    /**
     * Convertit une chaîne de requête ou une URL complète en tableau associatif clé-valeur.
     *
     * @param string $queryOrUrl Chaîne de requête ou URL complète.
     * @return array<string, string|string[]> Paramètres décodés.
     *
     * @example <caption>Exemple 1 : Analyser les paramètres d'une URL</caption>
     * print_r(NUrl::parseQueryString('https://nlib.dev/search?q=nlib&lang=fr')); // ['q' => 'nlib', 'lang' => 'fr']
     *
     * @example <caption>Exemple 2 : Paramètres multiples</caption>
     * print_r(NUrl::parseQueryString('?tag=js&tag=php')); // ['tag' => ['js', 'php']]
     */
    public static function parseQueryString(string $queryOrUrl): array
    {
        $searchPart = trim($queryOrUrl);
        if ($searchPart === '') {
            return [];
        }
        $hashIdx = strpos($searchPart, '#');
        if ($hashIdx !== false) {
            $searchPart = substr($searchPart, 0, $hashIdx);
        }
        $qIdx = strpos($searchPart, '?');
        if ($qIdx !== false) {
            $searchPart = substr($searchPart, $qIdx + 1);
        } elseif (str_contains($searchPart, '://') || str_starts_with($searchPart, '/')) {
            return [];
        }

        $searchPart = ltrim($searchPart, '?');
        if ($searchPart === '') {
            return [];
        }

        $result = [];
        foreach (explode('&', $searchPart) as $pair) {
            if ($pair === '') {
                continue;
            }
            $eqPos = strpos($pair, '=');
            if ($eqPos === false) {
                $key = urldecode($pair);
                $val = '';
            } else {
                $key = urldecode(substr($pair, 0, $eqPos));
                $val = urldecode(substr($pair, $eqPos + 1));
            }

            if (array_key_exists($key, $result)) {
                if (is_array($result[$key])) {
                    $result[$key][] = $val;
                } else {
                    $result[$key] = [$result[$key], $val];
                }
            } else {
                $result[$key] = $val;
            }
        }
        return $result;
    }

    /**
     * Sérialise un tableau associatif de paramètres en chaîne de requête URL encodée.
     *
     * @param array|string $params Paramètres (tableau ou chaîne JSON).
     * @param bool $prefixQuestionMark Préfixe par `'?'` si non vide et `true`.
     * @return string Chaîne de requête encodée.
     *
     * @example <caption>Exemple 1 : Sérialiser en Query String</caption>
     * echo NUrl::stringifyQueryParams(['q' => 'nlib framework', 'page' => 2]); // 'q=nlib+framework&page=2'
     *
     * @example <caption>Exemple 2 : Avec le préfixe '?'</caption>
     * echo NUrl::stringifyQueryParams(['active' => true], true); // '?active=true'
     */
    public static function stringifyQueryParams(array|string $params, bool $prefixQuestionMark = false): string
    {
        $obj = is_array($params) ? $params : (json_decode($params, true) ?: null);
        if (!is_array($obj)) {
            return '';
        }

        $pairs = [];
        foreach ($obj as $key => $val) {
            if ($val === null) {
                continue;
            }
            $encKey = urlencode((string) $key);
            if (is_array($val)) {
                foreach ($val as $item) {
                    if ($item !== null) {
                        $strItem = is_bool($item) ? ($item ? 'true' : 'false') : (string) $item;
                        $pairs[] = $encKey . '=' . urlencode($strItem);
                    }
                }
            } else {
                $strVal = is_bool($val) ? ($val ? 'true' : 'false') : (string) $val;
                $pairs[] = $encKey . '=' . urlencode($strVal);
            }
        }

        $str = implode('&', $pairs);
        if ($str === '') {
            return '';
        }
        return $prefixQuestionMark ? '?' . $str : $str;
    }

    /**
     * Récupère la valeur d'un paramètre de requête spécifique dans une URL.
     *
     * @param string $url URL cible.
     * @param string $paramName Nom du paramètre.
     * @param mixed $fallback Valeur retournée si absent.
     * @return mixed Valeur du paramètre ou `$fallback`.
     *
     * @example <caption>Exemple 1 : Paramètre existant</caption>
     * echo NUrl::getQueryParam('https://nlib.dev/items?id=42', 'id'); // '42'
     *
     * @example <caption>Exemple 2 : Paramètre absent</caption>
     * echo NUrl::getQueryParam('https://nlib.dev/items', 'page', '1'); // '1'
     */
    public static function getQueryParam(string $url, string $paramName, mixed $fallback = null): mixed
    {
        if ($paramName === '') {
            return $fallback;
        }
        $query = self::parseQueryString($url);
        return array_key_exists($paramName, $query) ? $query[$paramName] : $fallback;
    }

    /**
     * Ajoute, met à jour ou supprime (`null`) des paramètres de requête dans une URL.
     *
     * @param string $url URL initiale (absolue ou relative).
     * @param array|string $params Paramètres à définir (tableau ou JSON).
     * @return string Nouvelle URL avec paramètres mis à jour.
     *
     * @example <caption>Exemple 1 : Ajouter et modifier</caption>
     * echo NUrl::setQueryParams('https://nlib.dev/users?page=1', ['page' => 2, 'limit' => 20]);
     *
     * @example <caption>Exemple 2 : Sur une URL relative</caption>
     * echo NUrl::setQueryParams('/api/items', ['sort' => 'asc']); // '/api/items?sort=asc'
     */
    public static function setQueryParams(string $url, array|string $params): string
    {
        $parts = self::toUrlParts($url);
        $obj = is_array($params) ? $params : (json_decode($params, true) ?: null);
        if ($parts === null || !is_array($obj)) {
            return $url;
        }

        $query = self::parseQueryString($parts['search']);
        foreach ($obj as $key => $val) {
            if ($val === null) {
                unset($query[$key]);
            } else {
                $query[$key] = $val;
            }
        }

        $parts['search'] = self::stringifyQueryParams($query, true);
        return self::formatUrlParts($parts);
    }

    /**
     * Supprime un ou plusieurs paramètres de requête d'une URL.
     *
     * @param string $url URL initiale.
     * @param string|string[] $paramNames Nom du paramètre (ou tableau de noms) à supprimer.
     * @return string URL nettoyée.
     *
     * @example <caption>Exemple 1 : Supprimer un paramètre</caption>
     * echo NUrl::removeQueryParams('https://nlib.dev/page?token=secret&id=5', 'token');
     *
     * @example <caption>Exemple 2 : Supprimer plusieurs paramètres</caption>
     * echo NUrl::removeQueryParams('https://nlib.dev/page?utm_source=x&id=1', ['utm_source']);
     */
    public static function removeQueryParams(string $url, string|array $paramNames): string
    {
        $parts = self::toUrlParts($url);
        if ($parts === null) {
            return '';
        }
        $query = self::parseQueryString($parts['search']);
        $names = is_array($paramNames) ? $paramNames : [$paramNames];
        foreach ($names as $name) {
            if (is_string($name)) {
                unset($query[$name]);
            }
        }
        $parts['search'] = self::stringifyQueryParams($query, true);
        return self::formatUrlParts($parts);
    }

    /**
     * Assemble une URL de base et des segments de chemin en normalisant les séparateurs `/`.
     *
     * @param mixed ...$segments Base URL et segments de chemin à joindre.
     * @return string URL ou chemin joint.
     *
     * @example <caption>Exemple 1 : Joindre une base et plusieurs segments</caption>
     * echo NUrl::join('https://api.nlib.dev/', '/v1/', '/users/', 'profile'); // 'https://api.nlib.dev/v1/users/profile'
     *
     * @example <caption>Exemple 2 : Joindre des chemins relatifs</caption>
     * echo NUrl::join('/assets/', '/images/', 'logo.png'); // '/assets/images/logo.png'
     */
    public static function join(mixed ...$segments): string
    {
        $valid = [];
        foreach ($segments as $s) {
            if (is_string($s) && trim($s) !== '') {
                $valid[] = trim($s);
            }
        }
        if ($valid === []) {
            return '';
        }

        $first = $valid[0];
        $hasLeadingSlash = str_starts_with($first, '/');
        $prefix = '';
        $cleanedParts = [];

        if (preg_match('/^([a-zA-Z][a-zA-Z\d+\-.]*:\/\/)(.*)$/', $first, $m) === 1) {
            $prefix = $m[1];
            $restFirst = trim($m[2], '/');
            if ($restFirst !== '') {
                $cleanedParts[] = $restFirst;
            }
        } else {
            $cleanedFirst = trim($first, '/');
            if ($cleanedFirst !== '') {
                $cleanedParts[] = $cleanedFirst;
            }
        }

        $count = count($valid);
        for ($i = 1; $i < $count; $i++) {
            $part = trim($valid[$i], '/');
            if ($part !== '') {
                $cleanedParts[] = $part;
            }
        }

        $joined = implode('/', $cleanedParts);
        if ($prefix !== '') {
            return $prefix . $joined;
        }
        return $hasLeadingSlash ? '/' . $joined : $joined;
    }

    /**
     * Construit une URL complète à partir d'un tableau de configuration.
     *
     * @param array|string $parts Composants (`base`, `protocol`, `hostname`, `port`, `path`, `query`, `hash`).
     * @return string URL complète construite.
     *
     * @example <caption>Exemple 1 : Construire depuis base, path, query et hash</caption>
     * echo NUrl::build(['base' => 'https://api.nlib.dev', 'path' => ['v1', 'products'], 'query' => ['limit' => 10], 'hash' => 'results']);
     *
     * @example <caption>Exemple 2 : Construire depuis protocol, hostname et port</caption>
     * echo NUrl::build(['protocol' => 'http', 'hostname' => 'localhost', 'port' => 8080, 'path' => '/health']);
     */
    public static function build(array|string $parts = []): string
    {
        $cfg = is_array($parts) ? $parts : (json_decode($parts, true) ?: null);
        if (!is_array($cfg)) {
            return '';
        }

        $baseStr = '';
        if (isset($cfg['base']) && is_string($cfg['base']) && trim($cfg['base']) !== '') {
            $baseStr = trim($cfg['base']);
        } elseif (isset($cfg['hostname']) && is_string($cfg['hostname']) && trim($cfg['hostname']) !== '') {
            $proto = (string) preg_replace('/:\/\/?$/', '', (string) ($cfg['protocol'] ?? 'https'));
            $host = trim($cfg['hostname']);
            $port = !empty($cfg['port']) ? ':' . $cfg['port'] : '';
            $baseStr = $proto . '://' . $host . $port;
        }

        $pathVal = $cfg['path'] ?? '';
        $pathSegments = is_array($pathVal) ? $pathVal : [$pathVal];
        $fullUrl = $baseStr !== '' ? self::join($baseStr, ...$pathSegments) : self::join(...$pathSegments);
        if ($fullUrl === '') {
            return '';
        }

        if (!empty($cfg['query'])) {
            $queryObj = is_array($cfg['query']) ? $cfg['query'] : (json_decode((string) $cfg['query'], true) ?: null);
            if (is_array($queryObj)) {
                $fullUrl = self::setQueryParams($fullUrl, $queryObj);
            }
        }

        if (isset($cfg['hash']) && is_string($cfg['hash']) && trim($cfg['hash']) !== '') {
            $cleanHash = ltrim(trim($cfg['hash']), '#');
            $fullUrl = explode('#', $fullUrl, 2)[0] . '#' . $cleanHash;
        }

        return $fullUrl;
    }

    /**
     * Normalise une URL (casse du domaine, slash final, tri des paramètres de requête, suppression optionnelle du hash ou de la query).
     *
     * @param string $url URL à normaliser.
     * @param array|string $options Options (`stripTrailingSlash`, `stripHash`, `stripQuery`, `sortQuery`).
     * @return string URL normalisée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Normaliser le slash final et trier la Query String</caption>
     * echo NUrl::normalize('HTTPS://NLib.DEV/api/users/?z=2&a=1'); // 'https://nlib.dev/api/users?a=1&z=2'
     *
     * @example <caption>Exemple 2 : Retirer la Query String et le Hash</caption>
     * echo NUrl::normalize('https://nlib.dev/page/?ref=mail#top', ['stripQuery' => true, 'stripHash' => true]); // 'https://nlib.dev/page'
     */
    public static function normalize(string $url, array|string $options = []): string
    {
        $parts = self::toUrlParts($url);
        if ($parts === null) {
            return '';
        }
        $opts = self::parseOptions($options);
        $stripTrailingSlash = ($opts['stripTrailingSlash'] ?? true) !== false;
        $stripHash = ($opts['stripHash'] ?? false) === true;
        $stripQuery = ($opts['stripQuery'] ?? false) === true;
        $sortQuery = ($opts['sortQuery'] ?? true) !== false;

        if ($stripTrailingSlash && strlen($parts['pathname']) > 1) {
            $parts['pathname'] = rtrim($parts['pathname'], '/');
            if ($parts['pathname'] === '') {
                $parts['pathname'] = '/';
            }
        }
        if ($stripQuery) {
            $parts['search'] = '';
        } elseif ($sortQuery && $parts['search'] !== '') {
            $query = self::parseQueryString($parts['search']);
            ksort($query, SORT_STRING);
            $parts['search'] = self::stringifyQueryParams($query, true);
        }
        if ($stripHash) {
            $parts['hash'] = '';
        }

        return self::formatUrlParts($parts);
    }

    /**
     * Encode une chaîne de caractères (ou composant d'URL) au format RFC 3986.
     *
     * @param string|int|float|null $value Texte ou valeur à encoder.
     * @return string Chaîne encodée.
     *
     * @example <caption>Exemple 1 : Caractères spéciaux</caption>
     * echo NUrl::encode('a&b=c?d/e'); // 'a%26b%3Dc%3Fd%2Fe'
     *
     * @example <caption>Exemple 2 : Parenthèses et apostrophes</caption>
     * echo NUrl::encode("l'été (2026)"); // 'l%27%C3%A9t%C3%A9%20%282026%29'
     */
    public static function encode(string|int|float|null $value): string
    {
        if ($value === null) {
            return '';
        }
        return rawurlencode((string) $value);
    }

    /**
     * Décode une chaîne encodée pour l'URL (gère aussi `'+'` issu des formulaires).
     *
     * @param string $encodedValue Chaîne encodée à décoder.
     * @return string Chaîne décodée.
     *
     * @example <caption>Exemple 1 : Composant d'URL</caption>
     * echo NUrl::decode('a%26b%3Dc%3Fd%2Fe'); // 'a&b=c?d/e'
     *
     * @example <caption>Exemple 2 : Chaîne avec '+'</caption>
     * echo NUrl::decode('Bonjour+le+monde'); // 'Bonjour le monde'
     */
    public static function decode(string $encodedValue): string
    {
        if ($encodedValue === '') {
            return '';
        }
        return urldecode($encodedValue);
    }

    /**
     * Encode une chaîne de texte en Base64URL (RFC 4648 §5).
     *
     * @param string|int|float|null $text Texte ou valeur à encoder.
     * @return string Jeton Base64URL.
     *
     * @example <caption>Exemple 1 : Encoder un texte</caption>
     * echo NUrl::encodeBase64Url('user:42|role:admin'); // 'dXNlcjo0Mnxyb2xlOmFkbWlu'
     *
     * @example <caption>Exemple 2 : Encoder puis décoder</caption>
     * echo NUrl::decodeBase64Url(NUrl::encodeBase64Url('https://nlib.dev/?a=1'));
     */
    public static function encodeBase64Url(string|int|float|null $text): string
    {
        if ($text === null || $text === '') {
            return '';
        }
        return rtrim(strtr(base64_encode((string) $text), '+/', '-_'), '=');
    }

    /**
     * Décode une chaîne Base64URL (RFC 4648 §5) en texte UTF-8.
     *
     * @param string $base64Url Jeton Base64URL à décoder.
     * @return string Texte décodé, ou `''` si le jeton est invalide.
     *
     * @example <caption>Exemple 1 : Décoder un jeton Base64URL</caption>
     * echo NUrl::decodeBase64Url('dXNlcjo0Mnxyb2xlOmFkbWlu'); // 'user:42|role:admin'
     *
     * @example <caption>Exemple 2 : Jeton invalide</caption>
     * echo NUrl::decodeBase64Url('***invalide***'); // ''
     */
    public static function decodeBase64Url(string $base64Url): string
    {
        $trimmed = trim($base64Url);
        if ($trimmed === '') {
            return '';
        }
        $b64 = strtr($trimmed, '-_', '+/');
        $padLen = (4 - (strlen($b64) % 4)) % 4;
        if ($padLen > 0) {
            $b64 .= str_repeat('=', $padLen);
        }
        $decoded = base64_decode($b64, true);
        return $decoded === false ? '' : $decoded;
    }

    /**
     * Obfusque un identifiant ou texte sous forme de jeton Base64URL avec somme de contrôle liée à une clé (`salt`).
     *
     * @param int|string $idOrValue Identifiant ou texte à masquer.
     * @param string $salt Clé secrète de mélange.
     * @return string Jeton obfusqué, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Masquer un ID numérique</caption>
     * $maskedId = NUrl::encodeId(42, 'mon-secret');
     * echo NUrl::decodeId($maskedId, 'mon-secret', true); // 42
     *
     * @example <caption>Exemple 2 : Masquer une clé composite</caption>
     * $token = NUrl::encodeId('facture:2026:105', 'mon-secret');
     */
    public static function encodeId(int|string $idOrValue, string $salt = 'nlib-url-key'): string
    {
        $rawStr = (string) $idOrValue;
        if ($rawStr === '') {
            return '';
        }
        $keyStr = $salt !== '' ? $salt : 'nlib-url-key';
        $keyLen = strlen($keyStr);

        $checksum = 0x5a3c;
        for ($i = 0; $i < $keyLen; $i++) {
            $checksum = ((($checksum << 5) - $checksum) + ord($keyStr[$i])) & 0xffff;
        }
        $payloadLen = strlen($rawStr);
        for ($i = 0; $i < $payloadLen; $i++) {
            $checksum = ((($checksum << 5) - $checksum) + ord($rawStr[$i])) & 0xffff;
        }

        $combined = chr(($checksum >> 8) & 0xff) . chr($checksum & 0xff) . $rawStr;
        $totalLen = strlen($combined);
        for ($i = 0; $i < $totalLen; $i++) {
            $k = ord($keyStr[$i % $keyLen]) ^ (($i * 31 + 17) & 0xff);
            $combined[$i] = chr(ord($combined[$i]) ^ $k);
        }

        return self::encodeBase64Url($combined);
    }

    /**
     * Décode et vérifie l'intégrité d'un identifiant ou texte obfusqué avec `encodeId()`.
     *
     * @param string $token Jeton obfusqué extrait de l'URL.
     * @param string $salt Clé secrète utilisée lors de l'appel à `encodeId()`.
     * @param bool $asNumber Convertit le résultat en entier/flottant s'il est numérique et `true`.
     * @return string|int|float|null Valeur originale décodée, ou `null` si invalide ou altéré.
     *
     * @example <caption>Exemple 1 : Décoder un ID numérique</caption>
     * $token = NUrl::encodeId(42, 'mon-secret');
     * echo NUrl::decodeId($token, 'mon-secret', true); // 42
     *
     * @example <caption>Exemple 2 : Mauvais secret</caption>
     * var_dump(NUrl::decodeId($token, 'autre-secret')); // null
     */
    public static function decodeId(string $token, string $salt = 'nlib-url-key', bool $asNumber = false): string|int|float|null
    {
        if (trim($token) === '') {
            return null;
        }
        $combined = self::decodeBase64Url($token);
        $totalLen = strlen($combined);
        if ($totalLen < 3) {
            return null;
        }

        $keyStr = $salt !== '' ? $salt : 'nlib-url-key';
        $keyLen = strlen($keyStr);
        for ($i = 0; $i < $totalLen; $i++) {
            $k = ord($keyStr[$i % $keyLen]) ^ (($i * 31 + 17) & 0xff);
            $combined[$i] = chr(ord($combined[$i]) ^ $k);
        }

        $extractedChecksum = (ord($combined[0]) << 8) | ord($combined[1]);
        $payload = substr($combined, 2);
        $payloadLen = strlen($payload);

        $expectedChecksum = 0x5a3c;
        for ($i = 0; $i < $keyLen; $i++) {
            $expectedChecksum = ((($expectedChecksum << 5) - $expectedChecksum) + ord($keyStr[$i])) & 0xffff;
        }
        for ($i = 0; $i < $payloadLen; $i++) {
            $expectedChecksum = ((($expectedChecksum << 5) - $expectedChecksum) + ord($payload[$i])) & 0xffff;
        }

        if ($extractedChecksum !== $expectedChecksum) {
            return null;
        }

        if ($asNumber) {
            if (!is_numeric($payload)) {
                return null;
            }
            return str_contains($payload, '.') ? (float) $payload : (int) $payload;
        }

        return $payload;
    }
}
