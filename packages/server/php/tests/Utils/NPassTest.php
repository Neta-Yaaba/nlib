<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NPass.php';

use NLib\Utils\NPass;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NPass::isValid('NLib#2026'), true, 'isValid default');
assertEqual(NPass::isValid('nlib2026'), false, 'isValid weak');
assertEqual(NPass::isValid('NLib2026', ['requireSpecial' => false]), true, 'isValid custom');

$evalStrong = NPass::evaluate('NLib@2026#Framework!');
assertEqual($evalStrong['isValid'], true, 'evaluate strong isValid');
assertEqual($evalStrong['level'], 'very-strong', 'evaluate strong level');

$evalWeak = NPass::evaluate('abc');
assertEqual($evalWeak['isValid'], false, 'evaluate weak isValid');
assertEqual($evalWeak['missingRules'], ['minLength', 'uppercase', 'number', 'special'], 'evaluate weak missingRules');

assertEqual(NPass::calculateEntropy('') === 0.0, true, 'entropy empty');
assertEqual(NPass::calculateEntropy('NLib#2026!') > 50, true, 'entropy strong');
assertEqual(NPass::isCommon('Azerty123'), true, 'isCommon true');
assertEqual(NPass::isCommon('k9#Lm2!pQ8@vX4'), false, 'isCommon false');

$pwd = NPass::generate(16);
assertEqual(strlen($pwd), 16, 'generate length');
assertEqual(NPass::isValid($pwd), true, 'generate valid');

$pin = NPass::generatePin(6);
assertEqual(preg_match('/^\d{6}$/', $pin) === 1, true, 'generatePin');

$hashed = NPass::hash('MonSecret#2026', ['iterations' => 10000]);
assertEqual(str_starts_with($hashed, '$pbkdf2-sha256$10000$'), true, 'hash format');
assertEqual(NPass::verify('MonSecret#2026', $hashed), true, 'verify valid');
assertEqual(NPass::verify('MauvaisSecret', $hashed), false, 'verify invalid');
assertEqual(NPass::timingSafeEquals('abc', 'abc'), true, 'timingSafeEquals true');
assertEqual(NPass::timingSafeEquals('abc', 'abd'), false, 'timingSafeEquals false');

echo "[OK] NPassTest (toutes les assertions passent)\n";
