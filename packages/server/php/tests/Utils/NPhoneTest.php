<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NPhone.php';

use NLib\Utils\NPhone;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NPhone::clean('00226 (70) 12-34-56'), '+22670123456', 'clean keepPlus');
assertEqual(NPhone::clean('+33 6 12 34 56 78', false), '33612345678', 'clean digits only');

assertEqual(NPhone::isValid('+226 70 12 34 56'), true, 'isValid intl');
assertEqual(NPhone::isValid('70 12 34 56', ['requireCountryCode' => true]), false, 'isValid requireCountryCode');
assertEqual(NPhone::isValid('+226 70 12 34 56', ['countryCode' => '226']), true, 'isValid countryCode');
assertEqual(NPhone::isValid('abc123456'), false, 'isValid letters');

assertEqual(NPhone::isE164('+22670123456'), true, 'isE164 valid');
assertEqual(NPhone::isE164('+226 70 12 34 56'), false, 'isE164 spaces');
assertEqual(NPhone::toE164('70 12 34 56', '226'), '+22670123456', 'toE164 local');
assertEqual(NPhone::toE164('06 12 34 56 78', '33'), '+33612345678', 'toE164 strip zero');
assertEqual(NPhone::toNational('+33612345678', '33', '0'), '0612345678', 'toNational');
assertEqual(NPhone::equals('70 12 34 56', '+22670123456', '226'), true, 'equals local vs intl');

assertEqual(NPhone::format('70123456'), '70 12 34 56', 'format pairs');
assertEqual(NPhone::format('+22670123456', ['countryCode' => '226', 'separator' => ' ']), '+226 70 12 34 56', 'format countryCode');
assertEqual(NPhone::mask('+22670123456'), '+226******56', 'mask');
assertEqual(NPhone::toTelUri('+226 70 12 34 56', 'sms'), 'sms:+22670123456', 'toTelUri');
assertEqual(NPhone::toWhatsAppUrl('+226 70 12 34 56', 'Bonjour NLib !'), 'https://wa.me/22670123456?text=Bonjour%20NLib%20%21', 'toWhatsAppUrl');

echo "[OK] NPhoneTest (toutes les assertions passent)\n";
