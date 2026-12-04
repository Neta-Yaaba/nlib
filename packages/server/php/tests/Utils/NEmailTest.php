<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NEmail.php';

use NLib\Utils\NEmail;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NEmail::isValid('user@nlib.dev'), true, 'isValid valid');
assertEqual(NEmail::isValid('prenom.nom+tag@sub.co.uk'), true, 'isValid sub');
assertEqual(NEmail::isValid('user..name@nlib.dev'), false, 'isValid double dot');
assertEqual(NEmail::isValid('user@domaine'), false, 'isValid no TLD');

assertEqual(NEmail::isFreeProvider('jean@gmail.com'), true, 'isFreeProvider gmail');
assertEqual(NEmail::isFreeProvider('contact@nlib.dev'), false, 'isFreeProvider pro');
assertEqual(NEmail::isDisposable('test@yopmail.com'), true, 'isDisposable');
assertEqual(NEmail::isBusiness('direction@nlib.dev'), true, 'isBusiness true');
assertEqual(NEmail::isBusiness('perso@gmail.com'), false, 'isBusiness false');
assertEqual(NEmail::hasDomain('dev@team.nlib.dev', 'nlib.dev', false), false, 'hasDomain exact');
assertEqual(NEmail::hasDomain('dev@team.nlib.dev', 'nlib.dev', true), true, 'hasDomain sub');

assertEqual(NEmail::normalize('  Jean.Dupont@NLib.DEV  '), 'jean.dupont@nlib.dev', 'normalize');
assertEqual(
    NEmail::normalize('jean.dupont+promo@gmail.com', ['stripPlusTag' => true, 'stripGmailDots' => true]),
    'jeandupont@gmail.com',
    'normalize gmail'
);
assertEqual(NEmail::equals('user+test@nlib.dev', 'user@nlib.dev', ['stripPlusTag' => true]), true, 'equals');

$parsed = NEmail::parse('Client+Facture@Boutique.fr');
assertEqual($parsed['baseLocal'] ?? '', 'client', 'parse baseLocal');
assertEqual($parsed['tag'] ?? '', 'facture', 'parse tag');
assertEqual(NEmail::getLocalPart('admin+alerte@nlib.dev', true), 'admin', 'getLocalPart');
assertEqual(NEmail::getDomain('contact@NLib.dev'), 'nlib.dev', 'getDomain');
assertEqual(NEmail::getTld('info@entreprise.sn'), 'sn', 'getTld');

assertEqual(NEmail::mask('contact@nlib.dev'), 'co****t@nlib.dev', 'mask local');
assertEqual(NEmail::mask('contact@nlib.dev', ['maskDomain' => true]), 'co****t@n***.dev', 'mask domain');
assertEqual(NEmail::formatDisplay('support@nlib.dev', 'Support NLib'), 'Support NLib <support@nlib.dev>', 'formatDisplay');
assertEqual(
    NEmail::extractFromText('Écrivez à INFO@nlib.dev, info@nlib.dev ou dev@nlib.dev.'),
    ['info@nlib.dev', 'dev@nlib.dev'],
    'extractFromText'
);

assertEqual(NEmail::sendMail('invalide', 'Sujet', '<p>Hi</p>', 'sender@nlib.dev', 'Sender'), -1, 'sendMail invalid to');
assertEqual(NEmail::sendMail('dest@nlib.dev', 'Sujet', '<p>Hi</p>', 'invalide', 'Sender'), -2, 'sendMail invalid sender');
assertEqual(is_bool(NEmail::sendMail('dest@nlib.dev', 'Sujet', '<p>Hi</p>', 'sender@nlib.dev', 'Sender')), true, 'sendMail returns bool');

echo "[OK] NEmailTest (toutes les assertions passent)\n";
