<?php

declare(strict_types=1);

namespace NLib\Utils;

/**
 * Utilitaire statique d'opérations cryptographiques, de hachage et d'encodage Base64.
 *
 * @example <caption>Exemple 1 : Hachage SHA-256 et encodage Base64</caption>
 * $hash = NCrypto::sha256('nlib-secret');
 * $b64 = NCrypto::encodeBase64('Bonjour NLib');
 * echo NCrypto::decodeBase64($b64); // 'Bonjour NLib'
 *
 * @example <caption>Exemple 2 : Chiffrement symétrique AES-256-CBC</caption>
 * $payload = NCrypto::encryptSymmetric('Données sensibles', 'MaCleSecrete');
 * $plain = NCrypto::decryptSymmetric($payload, 'MaCleSecrete');
 * echo $plain; // 'Données sensibles'
 */
class NCrypto
{
    /**
     * Clé locale AES-256-GCM en mémoire (32 octets).
     * @var string|null
     */
    private static ?string $localKey = null;

    /**
     * Vérifie si l'extension OpenSSL est disponible dans l'environnement PHP.
     *
     * @return bool `true` si OpenSSL est chargé, sinon `false`.
     *
     * @example <caption>Exemple 1 : Vérifier le support OpenSSL</caption>
     * if (NCrypto::isOpenSslAvailable()) {
     *     echo 'OpenSSL prêt.';
     * }
     *
     * @example <caption>Exemple 2 : Stocker l'état de disponibilité</caption>
     * $canEncrypt = NCrypto::isOpenSslAvailable();
     */
    public static function isOpenSslAvailable(): bool
    {
        return extension_loaded('openssl');
    }

    /**
     * Génère une chaîne d'octets aléatoires cryptographiquement sûrs.
     *
     * @param int $length Nombre d'octets à générer.
     * @return string Chaîne binaire aléatoire, ou `''` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Générer un vecteur de 16 octets</caption>
     * $iv = NCrypto::randomBytes(16);
     * echo strlen($iv); // 16
     *
     * @example <caption>Exemple 2 : Générer un sel encodé en Base64</caption>
     * $salt = NCrypto::bytesToBase64(NCrypto::randomBytes(32));
     */
    public static function randomBytes(int $length = 16): string
    {
        if ($length < 1) {
            return '';
        }
        try {
            return random_bytes($length);
        } catch (\Throwable) {
            return '';
        }
    }

    /**
     * Convertit une chaîne binaire d'octets en chaîne Base64.
     *
     * @param string $bytes Données binaires à encoder.
     * @return string Chaîne Base64, ou `''` si l'entrée est vide.
     *
     * @example <caption>Exemple 1 : Encoder des octets binaires</caption>
     * echo NCrypto::bytesToBase64('NLib'); // 'TkxpYg=='
     *
     * @example <caption>Exemple 2 : Entrée vide</caption>
     * echo NCrypto::bytesToBase64(''); // ''
     */
    public static function bytesToBase64(string $bytes): string
    {
        if ($bytes === '') {
            return '';
        }
        return base64_encode($bytes);
    }

    /**
     * Décode une chaîne Base64 en octets binaires.
     *
     * @param string $base64 Chaîne Base64 à décoder.
     * @return string Données binaires décodées, ou `''` si invalide.
     *
     * @example <caption>Exemple 1 : Décoder une chaîne Base64</caption>
     * echo NCrypto::base64ToBytes('TkxpYg=='); // 'NLib'
     *
     * @example <caption>Exemple 2 : Entrée invalide</caption>
     * echo strlen(NCrypto::base64ToBytes('###invalide###')); // 0
     */
    public static function base64ToBytes(string $base64): string
    {
        $cleaned = preg_replace('/\s+/', '', $base64);
        if (!is_string($cleaned) || $cleaned === '') {
            return '';
        }
        $decoded = base64_decode($cleaned, true);
        return $decoded === false ? '' : $decoded;
    }

    /**
     * Encode une chaîne UTF-8 en Base64.
     *
     * @param string $text Texte à encoder.
     * @return string Chaîne Base64, ou `''` si l'entrée est vide.
     *
     * @example <caption>Exemple 1 : Encodage UTF-8</caption>
     * echo NCrypto::encodeBase64('NLib 🔒');
     *
     * @example <caption>Exemple 2 : Chaîne accentuée</caption>
     * echo NCrypto::encodeBase64('Sécurité'); // 'U8OpY3VyaXTDqQ=='
     */
    public static function encodeBase64(string $text): string
    {
        if ($text === '') {
            return '';
        }
        return base64_encode($text);
    }

    /**
     * Décode une chaîne Base64 en texte UTF-8 valide.
     *
     * @param string $base64 Chaîne Base64 à décoder.
     * @return string Texte décodé, ou `''` si le décodage ou la validation UTF-8 échoue.
     *
     * @example <caption>Exemple 1 : Décodage vers UTF-8</caption>
     * $encoded = NCrypto::encodeBase64('Bonjour');
     * echo NCrypto::decodeBase64($encoded); // 'Bonjour'
     *
     * @example <caption>Exemple 2 : Entrée invalide</caption>
     * echo NCrypto::decodeBase64('invalide!'); // ''
     */
    public static function decodeBase64(string $base64): string
    {
        $bytes = self::base64ToBytes($base64);
        if ($bytes === '') {
            return '';
        }
        if (preg_match('//u', $bytes) !== 1) {
            return '';
        }
        return $bytes;
    }

    /**
     * Calcule l'empreinte SHA-256 d'une donnée.
     *
     * @param mixed $data Donnée à hacher.
     * @param string $outputFormat Format de sortie (`'hex'`, `'base64'`, `'bytes'`).
     * @return string Empreinte au format demandé.
     *
     * @example <caption>Exemple 1 : Empreinte hexadécimale</caption>
     * $hex = NCrypto::sha256('nlib');
     * echo strlen($hex); // 64
     *
     * @example <caption>Exemple 2 : Empreinte binaire</caption>
     * $bytes = NCrypto::sha256('nlib', 'bytes');
     * echo strlen($bytes); // 32
     */
    public static function sha256(mixed $data, string $outputFormat = 'hex'): string
    {
        $input = $data === null ? '' : (string) $data;
        $raw = hash('sha256', $input, true);

        if ($outputFormat === 'bytes') {
            return $raw;
        }
        if ($outputFormat === 'base64') {
            return base64_encode($raw);
        }
        return bin2hex($raw);
    }

    /**
     * Normalise des options passées sous forme de tableau ou JSON.
     *
     * @param array|string $options Options brutes.
     * @return array<string, mixed> Options normalisées.
     *
     * @example <caption>Exemple 1 : Tableau associatif</caption>
     * // Interne : self::parseOptions(['modulusLength' => 2048])
     *
     * @example <caption>Exemple 2 : Chaîne JSON</caption>
     * // Interne : self::parseOptions('{"modulusLength":2048}')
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
     * Résout un chemin valide vers `openssl.cnf` si nécessaire pour la génération de clés RSA.
     *
     * @return string|null Chemin vers `openssl.cnf` ou `null`.
     *
     * @example <caption>Exemple 1 : Recherche de configuration OpenSSL</caption>
     * // Interne : self::resolveOpenSslConfig()
     *
     * @example <caption>Exemple 2 : Création d'un fichier minimal temporaire si absent</caption>
     * // Interne : retourne un chemin temporaire valide sous Windows
     */
    private static function resolveOpenSslConfig(): ?string
    {
        $envConf = getenv('OPENSSL_CONF');
        if (is_string($envConf) && $envConf !== '' && is_file($envConf)) {
            return $envConf;
        }

        $phpDir = dirname(PHP_BINARY);
        $candidates = [
            $phpDir . DIRECTORY_SEPARATOR . 'extras' . DIRECTORY_SEPARATOR . 'ssl' . DIRECTORY_SEPARATOR . 'openssl.cnf',
            $phpDir . DIRECTORY_SEPARATOR . 'openssl.cnf',
            dirname($phpDir) . DIRECTORY_SEPARATOR . 'extras' . DIRECTORY_SEPARATOR . 'ssl' . DIRECTORY_SEPARATOR . 'openssl.cnf',
        ];
        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        $tmpConf = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'nlib_openssl.cnf';
        if (!is_file($tmpConf)) {
            @file_put_contents($tmpConf, "[ req ]\ndistinguished_name = req_distinguished_name\n[ req_distinguished_name ]\n");
        }
        return is_file($tmpConf) ? $tmpConf : null;
    }

    /**
     * Génère une paire de clés asymétriques RSA-OAEP au format PEM.
     *
     * @param array|string $options Options (`modulusLength`: `2048`|`3072`|`4096`).
     * @return array{publicKey: string, privateKey: string}|null Paire PEM `{ publicKey, privateKey }` ou `null`.
     *
     * @example <caption>Exemple 1 : Génération avec les paramètres par défaut</caption>
     * $pair = NCrypto::generateKeyPair();
     *
     * @example <caption>Exemple 2 : Génération 2048 bits</caption>
     * $pair = NCrypto::generateKeyPair(['modulusLength' => 2048]);
     */
    public static function generateKeyPair(array|string $options = []): ?array
    {
        if (!self::isOpenSslAvailable()) {
            return null;
        }

        $opts = self::parseOptions($options);
        $modulusLength = isset($opts['modulusLength']) ? (int) $opts['modulusLength'] : 4096;
        if (!in_array($modulusLength, [2048, 3072, 4096], true)) {
            return null;
        }

        $config = [
            'private_key_bits' => $modulusLength,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ];

        $res = @openssl_pkey_new($config);
        if ($res === false) {
            $cnf = self::resolveOpenSslConfig();
            if ($cnf !== null) {
                $config['config'] = $cnf;
                $res = @openssl_pkey_new($config);
            }
        }
        if ($res === false) {
            return null;
        }

        $privateKeyPem = '';
        $exportArgs = isset($config['config']) ? ['config' => $config['config']] : [];
        if (!@openssl_pkey_export($res, $privateKeyPem, null, $exportArgs)) {
            return null;
        }

        $details = @openssl_pkey_get_details($res);
        $publicKeyPem = is_array($details) && isset($details['key']) ? (string) $details['key'] : '';
        if ($privateKeyPem === '' || $publicKeyPem === '') {
            return null;
        }

        return [
            'publicKey' => $publicKeyPem,
            'privateKey' => $privateKeyPem,
        ];
    }

    /**
     * Exporte une clé publique RSA au format PEM SPKI.
     *
     * @param mixed $publicKey Clé publique (`OpenSSLAsymmetricKey` ou chaîne PEM).
     * @return string Clé formatée en PEM, ou `''` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Exporter une ressource OpenSSL</caption>
     * $pub = NCrypto::importPublicKeyFromPem($pair['publicKey']);
     * echo NCrypto::exportPublicKeyToPem($pub);
     *
     * @example <caption>Exemple 2 : Clé invalide</caption>
     * echo NCrypto::exportPublicKeyToPem(null); // ''
     */
    public static function exportPublicKeyToPem(mixed $publicKey): string
    {
        if (!self::isOpenSslAvailable() || $publicKey === null || $publicKey === '') {
            return '';
        }
        if (is_string($publicKey)) {
            $key = @openssl_pkey_get_public($publicKey);
            if ($key === false) {
                return '';
            }
            $details = @openssl_pkey_get_details($key);
            return is_array($details) && isset($details['key']) ? (string) $details['key'] : '';
        }
        if ($publicKey instanceof \OpenSSLAsymmetricKey) {
            $details = @openssl_pkey_get_details($publicKey);
            return is_array($details) && isset($details['key']) ? (string) $details['key'] : '';
        }
        return '';
    }

    /**
     * Importe une clé publique RSA depuis une chaîne PEM SPKI.
     *
     * @param string $pemKey Clé publique au format PEM.
     * @return \OpenSSLAsymmetricKey|null Clé publique importée, ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Importer une clé publique PEM</caption>
     * $pubKey = NCrypto::importPublicKeyFromPem($pemString);
     *
     * @example <caption>Exemple 2 : Importer puis chiffrer</caption>
     * $serverKey = NCrypto::importPublicKeyFromPem($serverPem);
     * if ($serverKey !== null) { $encrypted = NCrypto::encrypt('Ping', $serverKey); }
     */
    public static function importPublicKeyFromPem(string $pemKey): ?\OpenSSLAsymmetricKey
    {
        if (!self::isOpenSslAvailable() || trim($pemKey) === '') {
            return null;
        }
        $key = @openssl_pkey_get_public($pemKey);
        return $key instanceof \OpenSSLAsymmetricKey ? $key : null;
    }

    /**
     * Chiffre une donnée à l'aide d'une clé publique RSA (OAEP SHA-1 ou hybride AES-256-CBC).
     *
     * @param mixed $data Donnée à chiffrer.
     * @param mixed $publicKey Clé publique RSA (`string` PEM ou `OpenSSLAsymmetricKey`).
     * @return array<string, string> Charge chiffrée (`{ type, data }` ou `{ type, key, iv, data }`), ou `[]` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Chiffrer un message court</caption>
     * $payload = NCrypto::encrypt('Message confidentiel', $pair['publicKey']);
     * echo $payload['type']; // 'asymmetric'
     *
     * @example <caption>Exemple 2 : Chiffrer un objet volumineux</caption>
     * $payload = NCrypto::encrypt(['token' => str_repeat('x', 300)], $pair['publicKey']);
     * echo $payload['type']; // 'hybrid'
     */
    public static function encrypt(mixed $data, mixed $publicKey = null): array
    {
        if ($data === null || $data === '' || !self::isOpenSslAvailable() || $publicKey === null || $publicKey === '') {
            return [];
        }

        $keyRes = is_string($publicKey) ? @openssl_pkey_get_public($publicKey) : $publicKey;
        if (!($keyRes instanceof \OpenSSLAsymmetricKey)) {
            return [];
        }

        $plainText = is_string($data) ? $data : (string) json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (strlen($plainText) <= 190) {
            $encrypted = '';
            if (!@openssl_public_encrypt($plainText, $encrypted, $keyRes, OPENSSL_PKCS1_OAEP_PADDING)) {
                return [];
            }
            return [
                'type' => 'asymmetric',
                'data' => base64_encode($encrypted),
            ];
        }

        $aesKey = self::randomBytes(32);
        $iv = self::randomBytes(16);
        if (strlen($aesKey) !== 32 || strlen($iv) !== 16) {
            return [];
        }

        $encryptedData = @openssl_encrypt($plainText, 'aes-256-cbc', $aesKey, OPENSSL_RAW_DATA, $iv);
        if ($encryptedData === false) {
            return [];
        }

        $encryptedKey = '';
        if (!@openssl_public_encrypt($aesKey, $encryptedKey, $keyRes, OPENSSL_PKCS1_OAEP_PADDING)) {
            return [];
        }

        return [
            'type' => 'hybrid',
            'key' => base64_encode($encryptedKey),
            'iv' => base64_encode($iv),
            'data' => base64_encode($encryptedData),
        ];
    }

    /**
     * Déchiffre une charge produite par `encrypt()` à l'aide d'une clé privée RSA.
     *
     * @param array|string $encryptedPayload Charge chiffrée (tableau associatif ou JSON).
     * @param mixed $privateKey Clé privée RSA (`string` PEM ou `OpenSSLAsymmetricKey`).
     * @return string Texte déchiffré, ou `''` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Déchiffrer un tableau</caption>
     * $clearText = NCrypto::decrypt($payload, $pair['privateKey']);
     *
     * @example <caption>Exemple 2 : Déchiffrer une chaîne JSON</caption>
     * $clearText = NCrypto::decrypt(json_encode($payload), $pair['privateKey']);
     */
    public static function decrypt(array|string $encryptedPayload, mixed $privateKey = null): string
    {
        if (!self::isOpenSslAvailable() || $privateKey === null || $privateKey === '') {
            return '';
        }

        $payload = is_string($encryptedPayload) ? json_decode($encryptedPayload, true) : $encryptedPayload;
        if (!is_array($payload) || empty($payload['data']) || empty($payload['type'])) {
            return '';
        }

        $keyRes = is_string($privateKey) ? @openssl_pkey_get_private($privateKey) : $privateKey;
        if (!($keyRes instanceof \OpenSSLAsymmetricKey)) {
            return '';
        }

        if ($payload['type'] === 'hybrid') {
            if (empty($payload['key']) || empty($payload['iv'])) {
                return '';
            }
            $encryptedKey = self::base64ToBytes((string) $payload['key']);
            $iv = self::base64ToBytes((string) $payload['iv']);
            $encryptedData = self::base64ToBytes((string) $payload['data']);
            if ($encryptedKey === '' || strlen($iv) !== 16 || $encryptedData === '') {
                return '';
            }

            $aesKey = '';
            if (!@openssl_private_decrypt($encryptedKey, $aesKey, $keyRes, OPENSSL_PKCS1_OAEP_PADDING)) {
                return '';
            }

            $decrypted = @openssl_decrypt($encryptedData, 'aes-256-cbc', $aesKey, OPENSSL_RAW_DATA, $iv);
            return $decrypted === false ? '' : $decrypted;
        }

        if ($payload['type'] === 'asymmetric') {
            $cipher = self::base64ToBytes((string) $payload['data']);
            if ($cipher === '') {
                return '';
            }
            $decrypted = '';
            if (!@openssl_private_decrypt($cipher, $decrypted, $keyRes, OPENSSL_PKCS1_OAEP_PADDING)) {
                return '';
            }
            return $decrypted;
        }

        return '';
    }

    /**
     * Chiffre une donnée en AES-256-CBC à partir d'une clé secrète.
     *
     * @param mixed $data Donnée à chiffrer.
     * @param string $secretKey Clé secrète partagée.
     * @return array{type: string, iv: string, data: string}|null Charge chiffrée, ou `null` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Chiffrer une chaîne</caption>
     * $res = NCrypto::encryptSymmetric('Secret', 'MotDePasseFort');
     *
     * @example <caption>Exemple 2 : Chiffrer un JSON sérialisé</caption>
     * $res = NCrypto::encryptSymmetric(json_encode(['id' => 10]), 'ClePartagee');
     */
    public static function encryptSymmetric(mixed $data, string $secretKey): ?array
    {
        if ($data === null || $secretKey === '' || !self::isOpenSslAvailable()) {
            return null;
        }

        $keyBytes = self::sha256($secretKey, 'bytes');
        $iv = self::randomBytes(16);
        if (strlen($keyBytes) !== 32 || strlen($iv) !== 16) {
            return null;
        }

        $plain = is_string($data) ? $data : (string) $data;
        $encrypted = @openssl_encrypt($plain, 'aes-256-cbc', $keyBytes, OPENSSL_RAW_DATA, $iv);
        if ($encrypted === false) {
            return null;
        }

        return [
            'type' => 'aes-256-cbc',
            'iv' => base64_encode($iv),
            'data' => base64_encode($encrypted),
        ];
    }

    /**
     * Déchiffre une charge produite par `encryptSymmetric()`.
     *
     * @param array|string $payload Charge chiffrée (tableau associatif ou JSON).
     * @param string $secretKey Clé secrète partagée.
     * @return string Texte déchiffré, ou `''` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Déchiffrement depuis un tableau</caption>
     * $plain = NCrypto::decryptSymmetric($encryptedObj, 'MotDePasseFort');
     *
     * @example <caption>Exemple 2 : Déchiffrement depuis une chaîne JSON</caption>
     * $plain = NCrypto::decryptSymmetric(json_encode($encryptedObj), 'MotDePasseFort');
     */
    public static function decryptSymmetric(array|string $payload, string $secretKey): string
    {
        if ($secretKey === '' || !self::isOpenSslAvailable()) {
            return '';
        }

        $parsed = is_string($payload) ? json_decode($payload, true) : $payload;
        if (
            !is_array($parsed) ||
            ($parsed['type'] ?? '') !== 'aes-256-cbc' ||
            empty($parsed['iv']) ||
            !isset($parsed['data'])
        ) {
            return '';
        }

        $keyBytes = self::sha256($secretKey, 'bytes');
        $iv = self::base64ToBytes((string) $parsed['iv']);
        $cipher = self::base64ToBytes((string) $parsed['data']);
        if (strlen($keyBytes) !== 32 || strlen($iv) !== 16 || $cipher === '') {
            return '';
        }

        $decrypted = @openssl_decrypt($cipher, 'aes-256-cbc', $keyBytes, OPENSSL_RAW_DATA, $iv);
        return $decrypted === false ? '' : $decrypted;
    }

    /**
     * Définit la clé locale utilisée par `encryptLocal()` et `decryptLocal()`.
     *
     * @param string|null $secret Clé secrète (hachée en SHA-256 sur 32 octets), ou `null` pour réinitialiser.
     * @return void
     *
     * @example <caption>Exemple 1 : Configurer une clé locale fixe</caption>
     * NCrypto::setLocalKey('ma-cle-serveur-secrete');
     *
     * @example <caption>Exemple 2 : Réinitialiser la clé locale</caption>
     * NCrypto::setLocalKey(null);
     */
    public static function setLocalKey(?string $secret): void
    {
        if ($secret === null || $secret === '') {
            self::$localKey = null;
            return;
        }
        self::$localKey = self::sha256($secret, 'bytes');
    }

    /**
     * Retourne ou génère la clé locale AES-256-GCM en mémoire.
     *
     * @return string Clé binaire de 32 octets, ou `''` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Obtenir la clé locale</caption>
     * // Interne : self::getOrCreateLocalKey()
     *
     * @example <caption>Exemple 2 : Réutilisation automatique</caption>
     * // Interne : retourne la même clé durant la requête
     */
    private static function getOrCreateLocalKey(): string
    {
        if (self::$localKey === null) {
            $generated = self::randomBytes(32);
            if (strlen($generated) !== 32) {
                return '';
            }
            self::$localKey = $generated;
        }
        return self::$localKey;
    }

    /**
     * Chiffre localement une donnée en AES-256-GCM.
     *
     * @param mixed $data Donnée à chiffrer localement.
     * @return string Chaîne Base64 chiffrée, ou `''` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Chiffrer un tableau localement</caption>
     * $token = NCrypto::encryptLocal(['userId' => 7, 'role' => 'admin']);
     *
     * @example <caption>Exemple 2 : Chiffrer une chaîne</caption>
     * $cipher = NCrypto::encryptLocal('Préférences confidentielles');
     */
    public static function encryptLocal(mixed $data): string
    {
        if ($data === null || $data === '' || !self::isOpenSslAvailable()) {
            return '';
        }

        $key = self::getOrCreateLocalKey();
        $iv = self::randomBytes(12);
        if (strlen($key) !== 32 || strlen($iv) !== 12) {
            return '';
        }

        $plain = is_string($data) ? $data : (string) json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $tag = '';
        $cipher = @openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, '', 16);
        if ($cipher === false || strlen($tag) !== 16) {
            return '';
        }

        return base64_encode("\x04" . $iv . $cipher . $tag);
    }

    /**
     * Déchiffre une donnée produite par `encryptLocal()`.
     *
     * @param string $encryptedData Chaîne Base64 chiffrée.
     * @return string Texte déchiffré, ou `''` en cas d'erreur.
     *
     * @example <caption>Exemple 1 : Déchiffrer un JSON</caption>
     * $raw = NCrypto::decryptLocal($token);
     * $obj = $raw !== '' ? json_decode($raw, true) : null;
     *
     * @example <caption>Exemple 2 : Déchiffrer une chaîne</caption>
     * $text = NCrypto::decryptLocal($cipher);
     */
    public static function decryptLocal(string $encryptedData): string
    {
        if ($encryptedData === '' || !self::isOpenSslAvailable()) {
            return '';
        }

        $combined = self::base64ToBytes($encryptedData);
        if (strlen($combined) < 30 || ord($combined[0]) !== 0x04) {
            return '';
        }

        $key = self::getOrCreateLocalKey();
        if (strlen($key) !== 32) {
            return '';
        }

        $iv = substr($combined, 1, 12);
        $tag = substr($combined, -16);
        $cipher = substr($combined, 13, -16);

        $decrypted = @openssl_decrypt($cipher, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag);
        return $decrypted === false ? '' : $decrypted;
    }
}
