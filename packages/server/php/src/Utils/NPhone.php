<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique de validation, normalisation et formatage des numéros de téléphone.
 *
 * @example <caption>Exemple 1 : Validation et normalisation E.164</caption>
 * var_dump(NPhone::isValid('+226 70 12 34 56'));    // true
 * echo NPhone::toE164('70 12 34 56', '226');        // '+22670123456'
 * echo NPhone::toE164('0033 6 12 34 56 78');        // '+33612345678'
 *
 * @example <caption>Exemple 2 : Formatage, masquage et WhatsApp</caption>
 * echo NPhone::format('70123456', ['groupSize' => 2]); // '70 12 34 56'
 * echo NPhone::mask('+22670123456');                   // '+226******56'
 */
class NPhone
{
    /**
     * Normalise des options passées sous forme de tableau ou de chaîne JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Tableau associatif.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['minLength' => 8])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"requireCountryCode":true}')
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
     * Nettoie un numéro de téléphone en conservant uniquement les chiffres et éventuellement le signe `'+'`.
     *
     * @param string|int|float $phone Numéro à nettoyer.
     * @param bool $keepPlus Conserve le signe `'+'` initial si `true`.
     * @return string Numéro nettoyé, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Nettoyer avec '+'</caption>
     * echo NPhone::clean('00226 (70) 12-34-56'); // '+22670123456'
     *
     * @example <caption>Exemple 2 : Chiffres uniquement</caption>
     * echo NPhone::clean('+33 6 12 34 56 78', false); // '33612345678'
     */
    public static function clean(string|int|float $phone, bool $keepPlus = true): string
    {
        if (is_int($phone) || is_float($phone)) {
            if (!is_finite((float) $phone)) {
                return '';
            }
            return (string) (int) abs($phone);
        }

        $str = trim($phone);
        if ($str === '') {
            return '';
        }
        if (str_starts_with($str, '00')) {
            $str = '+' . substr($str, 2);
        }
        $hasPlus = str_starts_with($str, '+');
        $digits = (string) preg_replace('/\D/', '', $str);
        if ($digits === '') {
            return '';
        }
        return ($keepPlus && $hasPlus) ? '+' . $digits : $digits;
    }

    /**
     * Vérifie si une valeur est un numéro de téléphone valide.
     *
     * @param mixed $phone Numéro à tester.
     * @param array|string $options Options (`minLength`, `maxLength`, `requireCountryCode`, `countryCode`).
     * @return bool `true` si le numéro est valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Validation standard</caption>
     * var_dump(NPhone::isValid('+226 70 12 34 56')); // true
     *
     * @example <caption>Exemple 2 : Avec indicatif obligatoire</caption>
     * var_dump(NPhone::isValid('70 12 34 56', ['requireCountryCode' => true])); // false
     * var_dump(NPhone::isValid('+226 70 12 34 56', ['countryCode' => '226']));  // true
     */
    public static function isValid(mixed $phone, array|string $options = []): bool
    {
        if (!is_string($phone) && !is_int($phone) && !is_float($phone)) {
            return false;
        }
        $rawStr = trim((string) $phone);
        if ($rawStr === '' || preg_match('/[a-zA-Z]/', $rawStr) === 1) {
            return false;
        }

        $cleaned = self::clean($rawStr, true);
        if ($cleaned === '') {
            return false;
        }

        $opts = self::parseOptions($options);
        if (($opts['requireCountryCode'] ?? false) === true && !str_starts_with($cleaned, '+')) {
            return false;
        }

        $digits = (string) preg_replace('/\D/', '', $cleaned);
        $len = strlen($digits);
        $minLength = max(3, (int) ($opts['minLength'] ?? 7));
        $maxLength = max($minLength, (int) ($opts['maxLength'] ?? 15));

        if ($len < $minLength || $len > $maxLength) {
            return false;
        }

        $rawCountryCode = isset($opts['countryCode']) && is_string($opts['countryCode'])
            ? trim($opts['countryCode'])
            : (isset($opts['countryCode']) && is_int($opts['countryCode']) ? (string) $opts['countryCode'] : '');
        if ($rawCountryCode !== '') {
            $cc = (string) preg_replace('/\D/', '', $rawCountryCode);
            if ($cc !== '' && !str_starts_with($digits, $cc)) {
                return false;
            }
        }

        return true;
    }

    /**
     * Vérifie si un numéro est au format international E.164 strict.
     *
     * @param mixed $phone Numéro à tester.
     * @return bool `true` si le numéro respecte le format E.164, sinon `false`.
     *
     * @example <caption>Exemple 1 : Format E.164 valide</caption>
     * var_dump(NPhone::isE164('+22670123456')); // true
     *
     * @example <caption>Exemple 2 : Formats non conformes</caption>
     * var_dump(NPhone::isE164('+226 70 12 34 56')); // false
     * var_dump(NPhone::isE164('22670123456'));      // false
     */
    public static function isE164(mixed $phone): bool
    {
        if (!is_string($phone)) {
            return false;
        }
        return preg_match('/^\+[1-9]\d{6,14}$/', $phone) === 1;
    }

    /**
     * Convertit un numéro de téléphone au format E.164.
     *
     * @param string|int|float $phone Numéro à convertir.
     * @param string|int $defaultCountryCode Indicatif pays par défaut.
     * @param bool $stripLeadingZero Retire un `'0'` initial sur un numéro local si `true`.
     * @return string Numéro au format E.164, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro local avec indicatif</caption>
     * echo NPhone::toE164('70 12 34 56', '226');   // '+22670123456'
     * echo NPhone::toE164('06 12 34 56 78', '33'); // '+33612345678'
     *
     * @example <caption>Exemple 2 : Préfixe 00</caption>
     * echo NPhone::toE164('00221 77 123 45 67'); // '+221771234567'
     */
    public static function toE164(string|int|float $phone, string|int $defaultCountryCode = '', bool $stripLeadingZero = true): string
    {
        $cleaned = self::clean($phone, true);
        if ($cleaned === '') {
            return '';
        }

        $cc = (string) preg_replace('/\D/', '', (string) $defaultCountryCode);

        if (str_starts_with($cleaned, '+')) {
            return self::isE164($cleaned) ? $cleaned : '';
        }

        $digits = $cleaned;
        if ($cc !== '' && !str_starts_with($digits, $cc)) {
            if ($stripLeadingZero && str_starts_with($digits, '0')) {
                $digits = substr($digits, 1);
            }
            $digits = $cc . $digits;
        }

        $candidate = '+' . $digits;
        return self::isE164($candidate) ? $candidate : '';
    }

    /**
     * Extrait le numéro national en retirant l'indicatif pays.
     *
     * @param string|int|float $phone Numéro complet.
     * @param string|int $countryCode Indicatif pays à retirer.
     * @param string $nationalPrefix Préfixe national à ajouter en tête.
     * @return string Numéro national, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro national simple</caption>
     * echo NPhone::toNational('+226 70 12 34 56', '226'); // '70123456'
     *
     * @example <caption>Exemple 2 : Avec préfixe national</caption>
     * echo NPhone::toNational('+33612345678', '33', '0'); // '0612345678'
     */
    public static function toNational(string|int|float $phone, string|int $countryCode = '', string $nationalPrefix = ''): string
    {
        $digits = self::clean($phone, false);
        if ($digits === '') {
            return '';
        }
        $cc = (string) preg_replace('/\D/', '', (string) $countryCode);
        $local = $digits;
        if ($cc !== '' && str_starts_with($local, $cc) && strlen($local) > strlen($cc)) {
            $local = substr($local, strlen($cc));
        }
        if ($nationalPrefix !== '' && !str_starts_with($local, $nationalPrefix)) {
            $local = $nationalPrefix . $local;
        }
        return $local;
    }

    /**
     * Compare deux numéros de téléphone après normalisation.
     *
     * @param string|int|float $phoneA Premier numéro.
     * @param string|int|float $phoneB Second numéro.
     * @param string|int $defaultCountryCode Indicatif pays par défaut.
     * @return bool `true` si les deux numéros sont équivalents, sinon `false`.
     *
     * @example <caption>Exemple 1 : Deux formats internationaux</caption>
     * var_dump(NPhone::equals('00226 70 12 34 56', '+226-70-12-34-56')); // true
     *
     * @example <caption>Exemple 2 : Numéro local et international</caption>
     * var_dump(NPhone::equals('70 12 34 56', '+22670123456', '226')); // true
     */
    public static function equals(string|int|float $phoneA, string|int|float $phoneB, string|int $defaultCountryCode = ''): bool
    {
        if (!self::isValid($phoneA) || !self::isValid($phoneB)) {
            return false;
        }
        if ($defaultCountryCode !== '' && $defaultCountryCode !== 0) {
            $e164A = self::toE164($phoneA, $defaultCountryCode);
            $e164B = self::toE164($phoneB, $defaultCountryCode);
            if ($e164A !== '' && $e164B !== '') {
                return $e164A === $e164B;
            }
        }
        $digitsA = self::clean($phoneA, false);
        $digitsB = self::clean($phoneB, false);
        return $digitsA !== '' && $digitsA === $digitsB;
    }

    /**
     * Formate un numéro de téléphone par groupes de chiffres.
     *
     * @param string|int|float $phone Numéro à formater.
     * @param array|string $options Options (`groupSize`, `separator`, `countryCode`).
     * @return string Numéro formaté, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Groupement par paires</caption>
     * echo NPhone::format('70123456'); // '70 12 34 56'
     *
     * @example <caption>Exemple 2 : Avec indicatif pays détaché</caption>
     * echo NPhone::format('+22670123456', ['countryCode' => '226', 'separator' => ' ']); // '+226 70 12 34 56'
     */
    public static function format(string|int|float $phone, array|string $options = []): string
    {
        $cleaned = self::clean($phone, true);
        if ($cleaned === '') {
            return '';
        }

        $opts = self::parseOptions($options);
        $groupSize = max(1, (int) ($opts['groupSize'] ?? 2));
        $separator = isset($opts['separator']) && is_string($opts['separator']) ? $opts['separator'] : ' ';
        $rawCountryCode = isset($opts['countryCode']) ? (string) $opts['countryCode'] : '';
        $cc = (string) preg_replace('/\D/', '', $rawCountryCode);

        $prefix = '';
        $digits = (string) preg_replace('/\D/', '', $cleaned);

        if ($cc !== '' && str_starts_with($digits, $cc) && strlen($digits) > strlen($cc)) {
            $prefix = '+' . $cc;
            $digits = substr($digits, strlen($cc));
        } elseif (str_starts_with($cleaned, '+')) {
            $prefix = '+';
        }

        $grouped = implode($separator, str_split($digits, $groupSize));
        if (strlen($prefix) > 1) {
            return $prefix . $separator . $grouped;
        }
        return $prefix . $grouped;
    }

    /**
     * Masque partiellement un numéro de téléphone pour l'affichage.
     *
     * @param string|int|float $phone Numéro à masquer.
     * @param array|string $options Options (`maskChar`, `visibleStart`, `visibleEnd`).
     * @return string Numéro masqué, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Numéro international</caption>
     * echo NPhone::mask('+22670123456'); // '+226******56'
     *
     * @example <caption>Exemple 2 : Options personnalisées</caption>
     * echo NPhone::mask('70123456', ['visibleStart' => 2, 'visibleEnd' => 2]); // '70****56'
     */
    public static function mask(string|int|float $phone, array|string $options = []): string
    {
        $cleaned = self::clean($phone, true);
        if ($cleaned === '') {
            return '';
        }

        $opts = self::parseOptions($options);
        $rawMaskChar = isset($opts['maskChar']) && is_string($opts['maskChar']) ? $opts['maskChar'] : '*';
        $maskChar = $rawMaskChar !== '' ? $rawMaskChar[0] : '*';
        $visibleStart = max(0, (int) ($opts['visibleStart'] ?? 4));
        $visibleEnd = max(0, (int) ($opts['visibleEnd'] ?? 2));

        $len = strlen($cleaned);
        if ($len <= $visibleStart + $visibleEnd) {
            return str_repeat($maskChar, $len);
        }

        $start = substr($cleaned, 0, $visibleStart);
        $end = $visibleEnd > 0 ? substr($cleaned, $len - $visibleEnd) : '';
        $hiddenCount = $len - $visibleStart - $visibleEnd;

        return $start . str_repeat($maskChar, $hiddenCount) . $end;
    }

    /**
     * Génère un lien URI `tel:` ou `sms:` à partir d'un numéro de téléphone.
     *
     * @param string|int|float $phone Numéro de téléphone.
     * @param string $scheme Protocole URI (`'tel'` ou `'sms'`).
     * @return string Lien URI, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Lien d'appel</caption>
     * echo NPhone::toTelUri('+226 70 12 34 56'); // 'tel:+22670123456'
     *
     * @example <caption>Exemple 2 : Lien SMS</caption>
     * echo NPhone::toTelUri('+226 70 12 34 56', 'sms'); // 'sms:+22670123456'
     */
    public static function toTelUri(string|int|float $phone, string $scheme = 'tel'): string
    {
        $cleaned = self::clean($phone, true);
        if ($cleaned === '') {
            return '';
        }
        $protocol = $scheme === 'sms' ? 'sms' : 'tel';
        return $protocol . ':' . $cleaned;
    }

    /**
     * Génère une URL WhatsApp (`https://wa.me/...`) avec un message optionnel.
     *
     * @param string|int|float $phone Numéro de téléphone.
     * @param string $message Message pré-rempli optionnel.
     * @return string URL WhatsApp, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Lien simple</caption>
     * echo NPhone::toWhatsAppUrl('+226 70 12 34 56'); // 'https://wa.me/22670123456'
     *
     * @example <caption>Exemple 2 : Avec message</caption>
     * echo NPhone::toWhatsAppUrl('+226 70 12 34 56', 'Bonjour NLib !');
     */
    public static function toWhatsAppUrl(string|int|float $phone, string $message = ''): string
    {
        $digits = self::clean($phone, false);
        if ($digits === '' || strlen($digits) < 7) {
            return '';
        }
        $baseUrl = 'https://wa.me/' . $digits;
        if (trim($message) !== '') {
            return $baseUrl . '?text=' . rawurlencode($message);
        }
        return $baseUrl;
    }
}
