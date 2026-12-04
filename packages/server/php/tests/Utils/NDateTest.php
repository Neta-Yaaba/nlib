<?php

declare(strict_types=1);

require_once __DIR__ . '/../../src/Utils/NDate.php';

use NLib\Utils\NDate;

function assertEqual(mixed $actual, mixed $expected, string $label): void
{
    if ($actual !== $expected) {
        fwrite(STDERR, "[FAIL] {$label} -> attendu: " . var_export($expected, true) . ', reçu: ' . var_export($actual, true) . PHP_EOL);
        exit(1);
    }
}

assertEqual(strlen(NDate::now()), 19, 'now length');
assertEqual(strlen(NDate::nowDate()), 10, 'nowDate length');
assertEqual(strlen(NDate::nowTime()), 8, 'nowTime length');
assertEqual(NDate::timestamp() > 100000000000, true, 'timestamp ms');
assertEqual(NDate::timestamp(true) > 1000000000, true, 'timestamp s');

$d = NDate::create(2026, 11, 10, 14, 30, 45, 42);
assertEqual(NDate::format($d, 'DD/MM/YYYY HH:mm:ss.SSS'), '10/11/2026 14:30:45.042', 'create + format');
assertEqual(NDate::toSql('10/11/2026 14:30:00'), '2026-11-10 14:30:00', 'toSql datetime');
assertEqual(NDate::toSql('10/11/2026 14:30:00', false), '2026-11-10', 'toSql date');
assertEqual(str_ends_with(NDate::toIso($d), 'Z'), true, 'toIso');

assertEqual(NDate::isValid('2026-11-10'), true, 'isValid valid');
assertEqual(NDate::isValid('2026-02-31'), false, 'isValid invalid');
assertEqual(NDate::isLeapYear(2024), true, 'isLeapYear 2024');
assertEqual(NDate::isLeapYear(2026), false, 'isLeapYear 2026');
assertEqual(NDate::isWeekend('2026-11-14'), true, 'isWeekend');
assertEqual(NDate::isWeekday('2026-11-10'), true, 'isWeekday');
assertEqual(NDate::isToday(new \DateTimeImmutable()), true, 'isToday');
assertEqual(NDate::isPast('2026-11-05', '2026-11-10'), true, 'isPast');
assertEqual(NDate::isFuture('2026-11-15', '2026-11-10'), true, 'isFuture');
assertEqual(NDate::equals('2026-11-10 08:00:00', '2026-11-10 22:30:00', ['ignoreTime' => true]), true, 'equals ignoreTime');
assertEqual(NDate::isBefore('2026-11-01', '2026-11-10'), true, 'isBefore');
assertEqual(NDate::isAfter('2026-11-15', '2026-11-10'), true, 'isAfter');
assertEqual(NDate::isBetween('2026-11-10', '2026-11-01', '2026-11-30'), true, 'isBetween inclusive');
assertEqual(NDate::isBetween('2026-11-01', '2026-11-01', '2026-11-30', false), false, 'isBetween exclusive');

assertEqual(NDate::getYear('2026-11-10'), 2026, 'getYear');
assertEqual(NDate::getMonth('2026-11-10'), 11, 'getMonth');
assertEqual(NDate::getDay('2026-11-10'), 10, 'getDay');
assertEqual(NDate::getDayOfWeek('2026-11-15'), 7, 'getDayOfWeek Sunday');
assertEqual(NDate::getHours('2026-11-10 14:35:20'), 14, 'getHours');
assertEqual(NDate::getMinutes('2026-11-10 14:35:20'), 35, 'getMinutes');
assertEqual(NDate::getSeconds('2026-11-10 14:35:20'), 20, 'getSeconds');
assertEqual(NDate::daysInMonth(2024, 2), 29, 'daysInMonth leap');

assertEqual(NDate::format(NDate::addYears('2026-11-10', 5), 'YYYY-MM-DD'), '2031-11-10', 'addYears');
assertEqual(NDate::format(NDate::addMonths('2026-01-31', 1), 'YYYY-MM-DD'), '2026-02-28', 'addMonths end of month');
assertEqual(NDate::format(NDate::addDays('2026-11-10', -15), 'YYYY-MM-DD'), '2026-10-26', 'addDays');
assertEqual(NDate::toSql(NDate::addHours('2026-11-10 01:00:00', -2)), '2026-11-09 23:00:00', 'addHours');
assertEqual(NDate::toSql(NDate::addMinutes('2026-11-10 14:30:00', 45)), '2026-11-10 15:15:00', 'addMinutes');
assertEqual(NDate::toSql(NDate::addSeconds('2026-11-10 14:00:00', 90)), '2026-11-10 14:01:30', 'addSeconds');

assertEqual(NDate::toSql(NDate::startOfDay('2026-11-10 18:45:12')), '2026-11-10 00:00:00', 'startOfDay');
assertEqual(NDate::toSql(NDate::endOfDay('2026-11-10 09:15:00')), '2026-11-10 23:59:59', 'endOfDay');
assertEqual(NDate::format(NDate::startOfMonth('2026-02-15'), 'YYYY-MM-DD'), '2026-02-01', 'startOfMonth');
assertEqual(NDate::format(NDate::endOfMonth('2024-02-05'), 'YYYY-MM-DD'), '2024-02-29', 'endOfMonth');
assertEqual(NDate::toSql(NDate::startOfYear('2026-11-10')), '2026-01-01 00:00:00', 'startOfYear');
assertEqual(NDate::toSql(NDate::endOfYear('2026-11-10')), '2026-12-31 23:59:59', 'endOfYear');

assertEqual(NDate::diffInSeconds('2026-11-10 14:00:00', '2026-11-10 14:02:30'), 150, 'diffInSeconds');
assertEqual(NDate::diffInMinutes('2026-11-10 15:30:00', '2026-11-10 14:00:00', false), -90, 'diffInMinutes signed');
assertEqual(NDate::diffInHours('2026-11-10 00:00:00', '2026-11-12 00:00:00'), 48, 'diffInHours');
assertEqual(NDate::diffInDays('2026-11-01', '2026-11-10'), 9, 'diffInDays');
assertEqual(NDate::getAge('1995-06-15', '2026-11-10'), 31, 'getAge past birthday');
assertEqual(NDate::getAge('1995-12-25', '2026-11-10'), 30, 'getAge upcoming birthday');

echo "[OK] NDateTest (toutes les assertions passent)\n";
