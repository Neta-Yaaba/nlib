<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NCrypto.php';

use NLib\Utils\NCrypto;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NCrypto::isOpenSslAvailable(), true, 'isOpenSslAvailable');
assertEqual(strlen(NCrypto::randomBytes(16)), 16, 'randomBytes 16');
assertEqual(NCrypto::randomBytes(0), '', 'randomBytes invalid');

$b64 = NCrypto::encodeBase64('Sécurité NLib 🔒');
assertEqual(NCrypto::decodeBase64($b64), 'Sécurité NLib 🔒', 'encode/decodeBase64 UTF-8');
assertEqual(NCrypto::decodeBase64('###invalide###'), '', 'decodeBase64 invalid');
assertEqual(NCrypto::bytesToBase64('NLib'), 'TkxpYg==', 'bytesToBase64');
assertEqual(NCrypto::base64ToBytes('TkxpYg=='), 'NLib', 'base64ToBytes');

$hex = NCrypto::sha256('nlib');
assertEqual(strlen($hex), 64, 'sha256 hex length');
assertEqual(strlen(NCrypto::sha256('nlib', 'bytes')), 32, 'sha256 bytes length');
assertEqual(NCrypto::sha256('nlib', 'base64'), NCrypto::bytesToBase64(NCrypto::sha256('nlib', 'bytes')), 'sha256 base64');

$sym = NCrypto::encryptSymmetric('Données secrètes', 'MaCleSecrete');
assertEqual(is_array($sym) && $sym['type'] === 'aes-256-cbc', true, 'encryptSymmetric structure');
assertEqual(NCrypto::decryptSymmetric($sym, 'MaCleSecrete'), 'Données secrètes', 'decryptSymmetric');
assertEqual(NCrypto::decryptSymmetric($sym, 'MauvaiseCle'), '', 'decryptSymmetric wrong key');

$local = NCrypto::encryptLocal(['userId' => 7, 'role' => 'admin']);
assertEqual($local !== '', true, 'encryptLocal non-empty');
assertEqual(NCrypto::decryptLocal($local), '{"userId":7,"role":"admin"}', 'decryptLocal');
assertEqual(NCrypto::decryptLocal('invalide'), '', 'decryptLocal invalid');

$pair = NCrypto::generateKeyPair(['modulusLength' => 2048]);
assertEqual(is_array($pair) && str_contains($pair['publicKey'], 'BEGIN PUBLIC KEY'), true, 'generateKeyPair');

$pubKey = NCrypto::importPublicKeyFromPem($pair['publicKey']);
assertEqual($pubKey instanceof \OpenSSLAsymmetricKey, true, 'importPublicKeyFromPem');
assertEqual(str_contains(NCrypto::exportPublicKeyToPem($pubKey), 'BEGIN PUBLIC KEY'), true, 'exportPublicKeyToPem');

$shortEnc = NCrypto::encrypt('Ping NLib', $pubKey);
assertEqual($shortEnc['type'] ?? '', 'asymmetric', 'encrypt asymmetric type');
assertEqual(NCrypto::decrypt($shortEnc, $pair['privateKey']), 'Ping NLib', 'decrypt asymmetric');

$longData = ['token' => str_repeat('a', 300), 'id' => 42];
$hybridEnc = NCrypto::encrypt($longData, $pair['publicKey']);
assertEqual($hybridEnc['type'] ?? '', 'hybrid', 'encrypt hybrid type');
assertEqual(NCrypto::decrypt(json_encode($hybridEnc), $pair['privateKey']), json_encode($longData), 'decrypt hybrid');

echo "[OK] NCryptoTest (toutes les assertions passent)\n";
