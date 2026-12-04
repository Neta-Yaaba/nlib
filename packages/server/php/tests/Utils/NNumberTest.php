<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NNumber.php';

use NLib\Utils\NNumber;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(NNumber::isNumber(42), true, 'isNumber int');
assertEqual(NNumber::isNumber('42'), false, 'isNumber string');
assertEqual(NNumber::isNumeric('42.75'), true, 'isNumeric string');
assertEqual(NNumber::isNumeric('abc'), false, 'isNumeric invalid');
assertEqual(NNumber::isInteger(25), true, 'isInteger int');
assertEqual(NNumber::isFloat(3.14), true, 'isFloat');
assertEqual(NNumber::isEven(4), true, 'isEven');
assertEqual(NNumber::isOdd(-5), true, 'isOdd');
assertEqual(NNumber::isPositive(0, true), true, 'isPositive zero');
assertEqual(NNumber::isNegative(-5), true, 'isNegative');
assertEqual(NNumber::isBetween(15, 10, 20, false), true, 'isBetween exclusive');
assertEqual(NNumber::equals(0.1 + 0.2, 0.3, 1e-9), true, 'equals tolerance');

assertEqual(NNumber::toInt('FF', 0, 16), 255, 'toInt hex');
assertEqual(NNumber::toFloat('12,75'), 12.75, 'toFloat comma');
assertEqual(NNumber::clamp(120, 0, 100), 100, 'clamp');
assertEqual(NNumber::round(19.995, 2), 20.0, 'round');
assertEqual(NNumber::floor(3.149, 2), 3.14, 'floor');
assertEqual(NNumber::ceil(3.141, 2), 3.15, 'ceil');

assertEqual(NNumber::percentage(45, 60), 75.0, 'percentage');
assertEqual(NNumber::percentageOf(15, 200), 30.0, 'percentageOf');
assertEqual(NNumber::sum([100, 250, 50]), 400, 'sum');
assertEqual(NNumber::average([10, 11, 13], 2), 11.33, 'average');
assertEqual(NNumber::min([45, 12, 89, 3]), 3, 'min');
assertEqual(NNumber::max([45, 12, 89, 3]), 89, 'max');
assertEqual(NNumber::isBetween(NNumber::randomInt(1, 6), 1, 6), true, 'randomInt');
assertEqual(NNumber::isBetween(NNumber::randomFloat(10, 50, 2), 10, 50), true, 'randomFloat');

assertEqual(NNumber::format(1250000), '1 250 000', 'format int');
assertEqual(NNumber::format(1250000.5, ['decimals' => 2]), '1 250 000,50', 'format FR');
assertEqual(NNumber::formatBytes(1572864), '1.5 Mo', 'formatBytes');
assertEqual(NNumber::pad(42, 5), '00042', 'pad');

echo "[OK] NNumberTest (toutes les assertions passent)\n";
