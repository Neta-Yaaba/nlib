<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NStr.php';

use NLib\Utils\NStr;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NStr::isString('NLib'), true, 'isString true');
assertEqual(NStr::isString(123), false, 'isString false');
assertEqual(NStr::isEmpty('   '), true, 'isEmpty spaces');
assertEqual(NStr::isEmpty('NLib'), false, 'isEmpty false');

assertEqual(NStr::equals('NLib', 'nlib'), false, 'equals strict');
assertEqual(NStr::equals('Éléphant #1 !', 'elephant 1', ['caseSensitive' => false, 'ignoreSpecialChars' => true]), true, 'equals options');
assertEqual(NStr::contains('Écosystème NLib', 'ecosysteme', ['caseSensitive' => false, 'ignoreAccents' => true]), true, 'contains accents');
assertEqual(NStr::startsWith('Événement système', 'evenement', ['caseSensitive' => false, 'ignoreAccents' => true]), true, 'startsWith');
assertEqual(NStr::endsWith('IMAGE.PNG', '.png', ['caseSensitive' => false]), true, 'endsWith');
assertEqual(NStr::isEmail('contact@nlib.dev'), true, 'isEmail');
assertEqual(NStr::isAlphanumeric('NLib2026'), true, 'isAlphanumeric');
assertEqual(NStr::indexOf('a/b/c', '/', ['last' => true]), 3, 'indexOf last');

assertEqual(NStr::toUpper('nlib'), 'NLIB', 'toUpper');
assertEqual(NStr::toLower('NLIB'), 'nlib', 'toLower');
assertEqual(NStr::capitalize('BONJOUR MONDE'), 'Bonjour monde', 'capitalize');
assertEqual(NStr::toTitleCase('bienvenue dans nlib'), 'Bienvenue Dans Nlib', 'toTitleCase');
assertEqual(NStr::toCamelCase('user_first_name'), 'userFirstName', 'toCamelCase');
assertEqual(NStr::toPascalCase('n-data-table'), 'NDataTable', 'toPascalCase');
assertEqual(NStr::toSnakeCase('dateCreationCompte'), 'date_creation_compte', 'toSnakeCase');
assertEqual(NStr::toKebabCase('NWindowManager'), 'n-window-manager', 'toKebabCase');

assertEqual(NStr::trim('///api/v1/users///', '/'), 'api/v1/users', 'trim chars');
assertEqual(NStr::cleanSpaces("  Bonjour\n\t  NLib  "), 'Bonjour NLib', 'cleanSpaces');
assertEqual(NStr::removeAccents("À bientôt à l'école d'été"), "A bientot a l'ecole d'ete", 'removeAccents');
assertEqual(NStr::removeAccents('Cœur & Ça'), 'Coeur & Ca', 'removeAccents ligatures');
assertEqual(NStr::slugify("L'architecture NLib : 100% Hors-Ligne !"), 'l-architecture-nlib-100-hors-ligne', 'slugify');
assertEqual(NStr::escapeHtml("L'eau & <tag>"), 'L&#39;eau &amp; &lt;tag&gt;', 'escapeHtml');
assertEqual(NStr::unescapeHtml('A &amp; B &quot;OK&quot;'), 'A & B "OK"', 'unescapeHtml');

assertEqual(NStr::split('a-b-c-d', '-', 2), ['a', 'b'], 'split limit');
assertEqual(NStr::splitAt('packages/server/php/NStr.php', '/', -1), 'NStr.php', 'splitAt negative');
assertEqual(NStr::insertEvery('12003', 3, ' ', true), '12 003', 'insertEvery fromEnd');
assertEqual(NStr::truncate('Documentation complète de NLib', 16), 'Documentation...', 'truncate');
assertEqual(NStr::padStart(42, 5, '0'), '00042', 'padStart');
assertEqual(NStr::padEnd('ID', 6, ' '), 'ID    ', 'padEnd');
assertEqual(NStr::repeat('ab', 3), 'ababab', 'repeat');
assertEqual(NStr::reverse('NLib'), 'biLN', 'reverse');
assertEqual(NStr::replaceAll('a-b-c', '-', '_'), 'a_b_c', 'replaceAll');
assertEqual(NStr::template('Serveur {host}:{{port}}', ['host' => 'localhost', 'port' => 8080]), 'Serveur localhost:8080', 'template');
assertEqual(NStr::mask('4532015112830366'), '************0366', 'mask');
assertEqual(NStr::countOccurrences('Été, été, ETE', 'ete', ['caseSensitive' => false, 'ignoreAccents' => true]), 3, 'countOccurrences');
assertEqual(NStr::wordCount('NLib est un écosystème universel'), 5, 'wordCount');
assertEqual(strlen(NStr::random(12)), 12, 'random');

echo "[OK] NStrTest (toutes les assertions passent)\n";
