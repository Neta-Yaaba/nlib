<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de validation, normalisation, traitement et envoi d'adresses e-mail.
 *
 * @example <caption>Exemple 1 : Validation et normalisation</caption>
 * var_dump(NEmail::isValid('Contact@NLib.dev'));      // true
 * echo NEmail::normalize('  Contact@NLib.DEV ');     // 'contact@nlib.dev'
 *
 * @example <caption>Exemple 2 : Extraction et masquage</caption>
 * print_r(NEmail::parse('user+promo@mail.nlib.dev'));
 * echo NEmail::mask('contact@nlib.dev'); // 'co****t@nlib.dev'
 */
class NEmail
{
    /**
     * Normalise des options passées sous forme de tableau ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['stripPlusTag' => true])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"stripPlusTag":true}')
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
     * Vérifie si une valeur est une adresse e-mail valide.
     *
     * @param mixed $email Adresse e-mail à tester.
     * @return bool `true` si l'adresse est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Adresses valides</caption>
     * var_dump(NEmail::isValid('user@nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : Adresses invalides</caption>
     * var_dump(NEmail::isValid('user..name@nlib.dev')); // false
     */
    public static function isValid(mixed $email): bool
    {
        if (!is_string($email)) {
            return false;
        }
        $trimmed = trim($email);
        $len = strlen($trimmed);
        if ($len < 5 || $len > 254) {
            return false;
        }

        $atIndex = strpos($trimmed, '@');
        if ($atIndex === false || $atIndex === 0 || $atIndex !== strrpos($trimmed, '@')) {
            return false;
        }

        $local = substr($trimmed, 0, $atIndex);
        $domain = substr($trimmed, $atIndex + 1);
        $localLen = strlen($local);
        $domainLen = strlen($domain);

        if ($localLen === 0 || $localLen > 64 || $domainLen < 3 || $domainLen > 253) {
            return false;
        }
        if (str_starts_with($local, '.') || str_ends_with($local, '.') || str_contains($local, '..')) {
            return false;
        }
        if (str_starts_with($domain, '.') || str_ends_with($domain, '.') || str_contains($domain, '..')) {
            return false;
        }
        if (preg_match('/^[a-zA-Z0-9.!#$%&\'*+\/=?^_`{|}~-]+$/', $local) !== 1) {
            return false;
        }

        $domainParts = explode('.', $domain);
        if (count($domainParts) < 2) {
            return false;
        }
        foreach ($domainParts as $label) {
            $labelLen = strlen($label);
            if (
                $labelLen === 0 ||
                $labelLen > 63 ||
                str_starts_with($label, '-') ||
                str_ends_with($label, '-') ||
                preg_match('/^[a-zA-Z0-9-]+$/', $label) !== 1
            ) {
                return false;
            }
        }

        $tld = $domainParts[count($domainParts) - 1];
        return preg_match('/^[a-zA-Z]{2,}$/', $tld) === 1;
    }

    /**
     * Vérifie si une adresse e-mail appartient à un fournisseur gratuit.
     *
     * @param string $email Adresse e-mail à vérifier.
     * @param string[] $customProviders Domaines gratuits supplémentaires.
     * @return bool `true` si le domaine est un fournisseur gratuit, sinon `false`.
     *
     * @example <caption>Exemple 1 : Fournisseurs gratuits</caption>
     * var_dump(NEmail::isFreeProvider('jean@gmail.com')); // true
     *
     * @example <caption>Exemple 2 : Domaine professionnel</caption>
     * var_dump(NEmail::isFreeProvider('contact@nlib.dev')); // false
     */
    public static function isFreeProvider(string $email, array $customProviders = []): bool
    {
        $domain = self::getDomain($email);
        if ($domain === '') {
            return false;
        }

        $freeDomains = [
            'gmail.com', 'googlemail.com',
            'yahoo.com', 'yahoo.fr', 'yahoo.co.uk', 'ymail.com',
            'outlook.com', 'outlook.fr', 'hotmail.com', 'hotmail.fr', 'live.com', 'live.fr', 'msn.com',
            'icloud.com', 'me.com', 'mac.com',
            'proton.me', 'protonmail.com', 'pm.me',
            'aol.com', 'zoho.com', 'gmx.com', 'gmx.fr', 'mail.com', 'yandex.com',
            'orange.fr', 'wanadoo.fr', 'free.fr', 'sfr.fr', 'laposte.net', 'bbox.fr',
        ];

        if (in_array($domain, $freeDomains, true)) {
            return true;
        }

        foreach ($customProviders as $provider) {
            if (is_string($provider) && strtolower(trim($provider)) === $domain) {
                return true;
            }
        }
        return false;
    }

    /**
     * Vérifie si une adresse e-mail est une adresse professionnelle.
     *
     * @param string $email Adresse e-mail à tester.
     * @return bool `true` si l'adresse est valide, non gratuite et non jetable.
     *
     * @example <caption>Exemple 1 : Adresse professionnelle</caption>
     * var_dump(NEmail::isBusiness('direction@nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : Adresse grand public</caption>
     * var_dump(NEmail::isBusiness('perso@gmail.com')); // false
     */
    public static function isBusiness(string $email): bool
    {
        if (!self::isValid($email)) {
            return false;
        }
        return !self::isFreeProvider($email) && !self::isDisposable($email);
    }

    /**
     * Vérifie si une adresse e-mail provient d'un service jetable ou temporaire.
     *
     * @param string $email Adresse e-mail à tester.
     * @param string[] $customBlacklist Domaines jetables supplémentaires.
     * @return bool `true` si le domaine est jetable, sinon `false`.
     *
     * @example <caption>Exemple 1 : Adresse jetable</caption>
     * var_dump(NEmail::isDisposable('test@yopmail.com')); // true
     *
     * @example <caption>Exemple 2 : Adresse légitime</caption>
     * var_dump(NEmail::isDisposable('contact@nlib.dev')); // false
     */
    public static function isDisposable(string $email, array $customBlacklist = []): bool
    {
        $domain = self::getDomain($email);
        if ($domain === '') {
            return false;
        }

        $disposableDomains = [
            'yopmail.com', 'yopmail.fr', 'yopmail.net',
            'mailinator.com', 'guerrillamail.com', 'guerrillamail.net',
            '10minutemail.com', 'temp-mail.org', 'tempmail.com', 'tempmail.net',
            'trashmail.com', 'sharklasers.com', 'getnada.com', 'maildrop.cc',
            'dispostable.com', 'fakeinbox.com', 'throwawaymail.com', 'mohmal.com',
        ];

        if (in_array($domain, $disposableDomains, true)) {
            return true;
        }

        foreach ($customBlacklist as $item) {
            if (is_string($item) && strtolower(trim($item)) === $domain) {
                return true;
            }
        }
        return false;
    }

    /**
     * Vérifie si une adresse e-mail appartient à un ou plusieurs domaines autorisés.
     *
     * @param string $email Adresse e-mail à vérifier.
     * @param string|string[] $allowedDomains Domaine ou liste de domaines autorisés.
     * @param bool $allowSubdomains Accepte les sous-domaines si `true`.
     * @return bool `true` si le domaine correspond, sinon `false`.
     *
     * @example <caption>Exemple 1 : Domaine exact</caption>
     * var_dump(NEmail::hasDomain('dev@nlib.dev', 'nlib.dev')); // true
     *
     * @example <caption>Exemple 2 : Sous-domaines</caption>
     * var_dump(NEmail::hasDomain('dev@team.nlib.dev', 'nlib.dev', true)); // true
     */
    public static function hasDomain(string $email, string|array $allowedDomains, bool $allowSubdomains = false): bool
    {
        $domain = self::getDomain($email);
        if ($domain === '') {
            return false;
        }
        $list = is_array($allowedDomains) ? $allowedDomains : [$allowedDomains];
        foreach ($list as $item) {
            if (!is_string($item)) {
                continue;
            }
            $target = ltrim(strtolower(trim($item)), '@');
            if ($target === '') {
                continue;
            }
            if ($domain === $target) {
                return true;
            }
            if ($allowSubdomains && str_ends_with($domain, '.' . $target)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Normalise une adresse e-mail.
     *
     * @param string $email Adresse e-mail à normaliser.
     * @param array|string $options Options (`stripPlusTag`, `stripGmailDots`).
     * @return string Adresse e-mail normalisée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Normalisation standard</caption>
     * echo NEmail::normalize('  Jean.Dupont@NLib.DEV  '); // 'jean.dupont@nlib.dev'
     *
     * @example <caption>Exemple 2 : Normalisation canonique Gmail</caption>
     * echo NEmail::normalize('jean.dupont+promo@gmail.com', ['stripPlusTag' => true, 'stripGmailDots' => true]); // 'jeandupont@gmail.com'
     */
    public static function normalize(string $email, array|string $options = []): string
    {
        if (!self::isValid($email)) {
            return '';
        }
        $trimmed = strtolower(trim($email));
        $atIndex = strpos($trimmed, '@');
        $local = substr($trimmed, 0, (int) $atIndex);
        $domain = substr($trimmed, (int) $atIndex + 1);

        $opts = self::parseOptions($options);

        if (($opts['stripPlusTag'] ?? false) === true) {
            $plusIndex = strpos($local, '+');
            if ($plusIndex !== false && $plusIndex > 0) {
                $local = substr($local, 0, $plusIndex);
            }
        }

        if (($opts['stripGmailDots'] ?? false) === true && ($domain === 'gmail.com' || $domain === 'googlemail.com')) {
            $local = str_replace('.', '', $local);
            $domain = 'gmail.com';
        }

        return $local . '@' . $domain;
    }

    /**
     * Compare deux adresses e-mail après normalisation.
     *
     * @param string $emailA Première adresse e-mail.
     * @param string $emailB Seconde adresse e-mail.
     * @param array|string $options Options de normalisation.
     * @return bool `true` si les adresses sont équivalentes, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison insensible à la casse</caption>
     * var_dump(NEmail::equals('Contact@NLib.dev', '  contact@nlib.dev ')); // true
     *
     * @example <caption>Exemple 2 : Ignorer le +tag</caption>
     * var_dump(NEmail::equals('user+test@nlib.dev', 'user@nlib.dev', ['stripPlusTag' => true])); // true
     */
    public static function equals(string $emailA, string $emailB, array|string $options = []): bool
    {
        $normA = self::normalize($emailA, $options);
        $normB = self::normalize($emailB, $options);
        if ($normA === '' || $normB === '') {
            return false;
        }
        return $normA === $normB;
    }

    /**
     * Décompose une adresse e-mail en ses différents composants.
     *
     * @param string $email Adresse e-mail à analyser.
     * @return array{email: string, local: string, baseLocal: string, tag: string|null, domain: string, tld: string}|null Composants ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Adresse avec sous-adressage (+tag)</caption>
     * print_r(NEmail::parse('Client+Facture@Boutique.fr'));
     *
     * @example <caption>Exemple 2 : Adresse invalide</caption>
     * var_dump(NEmail::parse('invalide@')); // null
     */
    public static function parse(string $email): ?array
    {
        if (!self::isValid($email)) {
            return null;
        }
        $normalized = self::normalize($email);
        [$local, $domain] = explode('@', $normalized, 2);
        $plusIndex = strpos($local, '+');
        $baseLocal = $plusIndex !== false ? substr($local, 0, $plusIndex) : $local;
        $tag = $plusIndex !== false ? substr($local, $plusIndex + 1) : null;
        $domainParts = explode('.', $domain);
        $tld = $domainParts[count($domainParts) - 1];

        return [
            'email' => $normalized,
            'local' => $local,
            'baseLocal' => $baseLocal,
            'tag' => $tag,
            'domain' => $domain,
            'tld' => $tld,
        ];
    }

    /**
     * Extrait la partie locale d'une adresse e-mail.
     *
     * @param string $email Adresse e-mail cible.
     * @param bool $stripPlusTag Retire le suffixe `+tag` si `true`.
     * @return string Partie locale, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Partie locale complète</caption>
     * echo NEmail::getLocalPart('admin+alerte@nlib.dev'); // 'admin+alerte'
     *
     * @example <caption>Exemple 2 : Sans le +tag</caption>
     * echo NEmail::getLocalPart('admin+alerte@nlib.dev', true); // 'admin'
     */
    public static function getLocalPart(string $email, bool $stripPlusTag = false): string
    {
        $parsed = self::parse($email);
        if ($parsed === null) {
            return '';
        }
        return $stripPlusTag ? $parsed['baseLocal'] : $parsed['local'];
    }

    /**
     * Extrait le nom de domaine d'une adresse e-mail.
     *
     * @param string $email Adresse e-mail cible.
     * @return string Domaine en minuscules, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le domaine</caption>
     * echo NEmail::getDomain('contact@NLib.dev'); // 'nlib.dev'
     *
     * @example <caption>Exemple 2 : Adresse invalide</caption>
     * echo NEmail::getDomain('sans-domaine'); // ''
     */
    public static function getDomain(string $email): string
    {
        $parsed = self::parse($email);
        return $parsed !== null ? $parsed['domain'] : '';
    }

    /**
     * Extrait l'extension de premier niveau (TLD) d'une adresse e-mail.
     *
     * @param string $email Adresse e-mail cible.
     * @return string Extension TLD, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Extraire le TLD</caption>
     * echo NEmail::getTld('info@entreprise.sn'); // 'sn'
     *
     * @example <caption>Exemple 2 : Domaine invalide</caption>
     * echo NEmail::getTld('info@entreprise'); // ''
     */
    public static function getTld(string $email): string
    {
        $parsed = self::parse($email);
        return $parsed !== null ? $parsed['tld'] : '';
    }

    /**
     * Masque partiellement une adresse e-mail pour l'affichage.
     *
     * @param string $email Adresse e-mail à masquer.
     * @param array|string $options Options (`maskChar`, `visibleStart`, `visibleEnd`, `maskDomain`).
     * @return string Adresse masquée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Masquage de la partie locale</caption>
     * echo NEmail::mask('contact@nlib.dev'); // 'co****t@nlib.dev'
     *
     * @example <caption>Exemple 2 : Masquage incluant le domaine</caption>
     * echo NEmail::mask('contact@nlib.dev', ['maskDomain' => true]); // 'co****t@n***.dev'
     */
    public static function mask(string $email, array|string $options = []): string
    {
        $parsed = self::parse($email);
        if ($parsed === null) {
            return '';
        }

        $opts = self::parseOptions($options);
        $rawMaskChar = isset($opts['maskChar']) && is_string($opts['maskChar']) ? $opts['maskChar'] : '*';
        $maskChar = $rawMaskChar !== '' ? $rawMaskChar[0] : '*';
        $visibleStart = max(1, (int) ($opts['visibleStart'] ?? 2));
        $visibleEnd = max(0, (int) ($opts['visibleEnd'] ?? 1));
        $maskDomain = ($opts['maskDomain'] ?? false) === true;

        $local = $parsed['local'];
        $localLen = strlen($local);
        if ($localLen <= 2) {
            $maskedLocal = $local[0] . $maskChar;
        } elseif ($localLen <= $visibleStart + $visibleEnd) {
            $maskedLocal = $local[0] . str_repeat($maskChar, $localLen - 1);
        } else {
            $start = substr($local, 0, $visibleStart);
            $end = $visibleEnd > 0 ? substr($local, $localLen - $visibleEnd) : '';
            $middleLen = $localLen - $visibleStart - $visibleEnd;
            $maskedLocal = $start . str_repeat($maskChar, $middleLen) . $end;
        }

        if (!$maskDomain) {
            return $maskedLocal . '@' . $parsed['domain'];
        }

        $lastDot = (int) strrpos($parsed['domain'], '.');
        $domainName = substr($parsed['domain'], 0, $lastDot);
        $tld = substr($parsed['domain'], $lastDot + 1);
        $domainLen = strlen($domainName);
        $maskedDomainName = $domainLen <= 1
            ? $maskChar
            : $domainName[0] . str_repeat($maskChar, $domainLen - 1);

        return $maskedLocal . '@' . $maskedDomainName . '.' . $tld;
    }

    /**
     * Formate une adresse e-mail avec un nom d'affichage optionnel.
     *
     * @param string $email Adresse e-mail.
     * @param string $displayName Nom d'affichage associé.
     * @return string Adresse formatée, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Avec nom d'affichage</caption>
     * echo NEmail::formatDisplay('support@nlib.dev', 'Support NLib'); // 'Support NLib <support@nlib.dev>'
     *
     * @example <caption>Exemple 2 : Sans nom d'affichage</caption>
     * echo NEmail::formatDisplay('  Support@NLib.dev '); // 'support@nlib.dev'
     */
    public static function formatDisplay(string $email, string $displayName = ''): string
    {
        $normalized = self::normalize($email);
        if ($normalized === '') {
            return '';
        }
        $cleanName = trim((string) preg_replace('/[\r\n]+/', ' ', $displayName));
        if ($cleanName === '') {
            return $normalized;
        }
        $escaped = str_replace('"', '\\"', $cleanName);
        if (preg_match('/[,<>@;:\\\\"]/', $escaped) === 1) {
            return '"' . $escaped . '" <' . $normalized . '>';
        }
        return $escaped . ' <' . $normalized . '>';
    }

    /**
     * Extrait les adresses e-mail valides présentes dans un texte.
     *
     * @param string $text Texte source.
     * @param bool $unique Dédoublonne les résultats si `true`.
     * @return string[] Liste des adresses e-mail extraites.
     *
     * @example <caption>Exemple 1 : Extraire plusieurs adresses</caption>
     * print_r(NEmail::extractFromText('Contactez dev@nlib.dev ou sales@nlib.dev.'));
     *
     * @example <caption>Exemple 2 : Dédoublonnage</caption>
     * print_r(NEmail::extractFromText('Écrire à INFO@nlib.dev et info@nlib.dev'));
     */
    public static function extractFromText(string $text, bool $unique = true): array
    {
        if ($text === '') {
            return [];
        }
        if (preg_match_all('/[a-zA-Z0-9.!#$%&\'*+\/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/', $text, $matches) === false) {
            return [];
        }
        $results = [];
        $seen = [];

        foreach ($matches[0] as $raw) {
            $candidate = rtrim($raw, '.');
            if (self::isValid($candidate)) {
                $normalized = self::normalize($candidate);
                if (!$unique || !isset($seen[$normalized])) {
                    $seen[$normalized] = true;
                    $results[] = $normalized;
                }
            }
        }
        return $results;
    }

    /**
     * Envoie un e-mail HTML multipart avec pièces jointes optionnelles via `mail()`.
     * Retourne `-1` si l'adresse destinataire est invalide, `-2` si l'adresse expéditeur est invalide,
     * sinon le booléen retourné par `mail()`.
     *
     * @param string $to Adresse e-mail du destinataire.
     * @param string $subject Sujet de l'e-mail.
     * @param string $message Corps HTML du message.
     * @param string $senderEmail Adresse e-mail de l'expéditeur.
     * @param string $senderName Nom d'affichage de l'expéditeur.
     * @param string[] $files Liste des chemins de fichiers à joindre.
     * @return int|bool `-1` (destinataire invalide), `-2` (expéditeur invalide), ou résultat de `mail()`.
     *
     * @example <caption>Exemple 1 : Envoi d'un e-mail simple</caption>
     * $res = NEmail::sendMail('client@nlib.dev', 'Bienvenue', '<p>Bonjour</p>', 'noreply@nlib.dev', 'NLib');
     *
     * @example <caption>Exemple 2 : Envoi avec pièce jointe</caption>
     * $res = NEmail::sendMail('client@nlib.dev', 'Facture', '<p>Voir PJ</p>', 'factures@nlib.dev', 'Facturation', ['/tmp/facture.pdf']);
     */
    public static function sendMail(
        string $to,
        string $subject,
        string $message,
        string $senderEmail,
        string $senderName = '',
        array $files = []
    ): int|bool {
        if (!self::isValid($to)) {
            return -1;
        }
        if (!self::isValid($senderEmail)) {
            return -2;
        }

        $cleanTo = self::normalize($to);
        $cleanSender = self::normalize($senderEmail);
        $cleanSubject = trim((string) preg_replace('/[\r\n]+/', ' ', $subject));
        $encodedSubject = preg_match('/[^\x20-\x7E]/', $cleanSubject) === 1
            ? '=?UTF-8?B?' . base64_encode($cleanSubject) . '?='
            : $cleanSubject;

        $from = self::formatDisplay($cleanSender, $senderName);
        $semiRand = md5((string) microtime(true));
        $mimeBoundary = '==Multipart_Boundary_x' . $semiRand . 'x';

        $headers = "From: {$from}\r\n";
        $headers .= "MIME-Version: 1.0\r\n";
        $headers .= "Content-Type: multipart/mixed; boundary=\"{$mimeBoundary}\"\r\n";

        $messageBody = "--{$mimeBoundary}\r\n"
            . "Content-Type: text/html; charset=\"UTF-8\"\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($message)) . "\r\n";

        foreach ($files as $file) {
            if (is_string($file) && is_file($file)) {
                $fileName = str_replace(['"', "\r", "\n"], '', basename($file));
                $fileSize = (int) filesize($file);
                $rawData = file_get_contents($file);
                if ($rawData === false) {
                    continue;
                }
                $fileData = chunk_split(base64_encode($rawData));

                $messageBody .= "--{$mimeBoundary}\r\n"
                    . "Content-Type: application/octet-stream; name=\"{$fileName}\"\r\n"
                    . "Content-Description: {$fileName}\r\n"
                    . "Content-Disposition: attachment; filename=\"{$fileName}\"; size={$fileSize};\r\n"
                    . "Content-Transfer-Encoding: base64\r\n\r\n"
                    . $fileData . "\r\n";
            } else {
                error_log("NEmail::sendMail : Le fichier '" . (string) $file . "' n'est pas valide ou n'existe pas.");
            }
        }

        $messageBody .= "--{$mimeBoundary}--";

        $returnPath = '-f' . $cleanSender;
        return @mail($cleanTo, $encodedSubject, $messageBody, $headers, $returnPath);
    }
}
