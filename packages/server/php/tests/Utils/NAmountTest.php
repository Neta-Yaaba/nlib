<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NAmount.php';

use NLib\Utils\NAmount;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NAmount::isValid(1500.50), true, 'isValid float');
assertEqual(NAmount::isValid('1 250,00 €'), true, 'isValid formatted string');
assertEqual(NAmount::isValid(-50), false, 'isValid negative rejected');
assertEqual(NAmount::isValid(-50, ['allowNegative' => true]), true, 'isValid negative allowed');
assertEqual(NAmount::isValid(0, ['allowZero' => false]), false, 'isValid zero rejected');

assertEqual(NAmount::parse('12 500,75 €'), 12500.75, 'parse FR currency');
assertEqual(NAmount::parse('$1,250.50'), 1250.5, 'parse US currency');
assertEqual(NAmount::parse('aucun', null), null, 'parse invalid fallback');

assertEqual(NAmount::equals(0.1 + 0.2, 0.3), true, 'equals float precision');
assertEqual(NAmount::equals(1500, '1 500,00 €'), true, 'equals number and string');

assertEqual(NAmount::toMinorUnits(19.99), 1999, 'toMinorUnits');
assertEqual(NAmount::fromMinorUnits(1999), 19.99, 'fromMinorUnits');

assertEqual(NAmount::add(19.99, 5.01), 25.0, 'add two numbers');
assertEqual(NAmount::add([10.10, 20.20, 30.30]), 60.6, 'add array');
assertEqual(NAmount::subtract(100, 19.99), 80.01, 'subtract');
assertEqual(NAmount::multiply(19.99, 3), 59.97, 'multiply');
assertEqual(NAmount::divide(100, 3), 33.33, 'divide');
assertEqual(NAmount::divide(100, 0), 0.0, 'divide by zero');

assertEqual(NAmount::allocate(100, 3), [33.34, 33.33, 33.33], 'allocate equal parts');
assertEqual(NAmount::allocate(250, [50, 30, 20]), [125.0, 75.0, 50.0], 'allocate ratios');

assertEqual(NAmount::taxAmount(150, 20), 30.0, 'taxAmount');
assertEqual(NAmount::addTax(100, 20), 120.0, 'addTax');
assertEqual(NAmount::extractTax(120, 20), ['ht' => 100.0, 'tax' => 20.0, 'ttc' => 120.0], 'extractTax');
assertEqual(NAmount::applyDiscount(200, 15), 170.0, 'applyDiscount');
assertEqual(NAmount::convert(100, 655.957, 0), 65596.0, 'convert');

assertEqual(NAmount::format(1250.5, 'EUR'), '1 250,50 €', 'format EUR');
assertEqual(NAmount::format(75000, 'XOF'), '75 000 FCFA', 'format XOF');
assertEqual(
    NAmount::format(1250.5, 'USD', [
        'thousandsSeparator' => ',',
        'decimalSeparator' => '.',
        'symbolPosition' => 'before'
    ]),
    '$1,250.50',
    'format USD'
);

echo "[OK] NAmountTest (toutes les assertions passent)\n";
