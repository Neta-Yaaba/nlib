import { describe, it, assert } from '../index.js';
import { NNumber } from '../../index.js';

describe('NNumber (utils/NNumber.js)', () => {
    it('valide, compare et convertit les nombres', () => {
        assert.equal(NNumber.isNumber(42), true);
        assert.equal(NNumber.isNumber(NaN), false);
        assert.equal(NNumber.isNumeric('1250.50'), true);
        assert.equal(NNumber.isNumeric('abc'), false);
        assert.equal(NNumber.isNumeric('12abc'), false);
        assert.equal(NNumber.isNumeric('0xFF'), false);
        assert.equal(NNumber.isNumeric(0xFF), true);
        assert.equal(NNumber.isNumeric('42,75'), true);
        assert.equal(NNumber.isInteger(10), true);
        assert.equal(NNumber.isInteger(10.5), false);
        assert.equal(NNumber.isFloat(10.5), true);
        assert.equal(NNumber.isFloat(10), false);

        assert.equal(NNumber.isEven(4), true);
        assert.equal(NNumber.isEven(4.5), false);
        assert.equal(NNumber.isOdd(5), true);
        assert.equal(NNumber.isPositive(5), true);
        assert.equal(NNumber.isPositive(0), false);
        assert.equal(NNumber.isPositive(0, true), true);
        assert.equal(NNumber.isNegative(-3), true);
        assert.equal(NNumber.isNegative(0, true), true);
        assert.equal(NNumber.isBetween(5, 1, 10), true);
        assert.equal(NNumber.isBetween(1, 1, 10, false), false);
        assert.equal(NNumber.equals(0.1 + 0.2, 0.3, 1e-9), true);
        assert.equal(NNumber.equals(Infinity, Infinity), true);
        assert.equal(NNumber.equals(NaN, NaN), false);

        assert.equal(NNumber.toInt('42', 0), 42);
        assert.equal(NNumber.toInt('42px', -1), -1);
        assert.equal(NNumber.toInt('FF', 0, 16), 255);
        assert.equal(NNumber.toFloat('1250,75'), 1250.75);
        assert.equal(NNumber.toFloat('erreur', -1), -1);
    });

    it('convertit en entier de façon stricte dans toInt', () => {
        assert.equal(NNumber.toInt('1 250', 0), 1250);
        assert.equal(NNumber.toInt('12.9', 0), 12);
        assert.equal(NNumber.toInt('-7', 0), -7);
        assert.equal(NNumber.toInt(12.9), 12);
        assert.equal(NNumber.toInt(Infinity, -1), -1);
        assert.equal(NNumber.toInt('12abc', -1), -1);
        assert.equal(NNumber.toInt('', -1), -1);
        assert.equal(NNumber.toInt(null, -1), -1);
        assert.equal(NNumber.toInt('0xFF', -1), -1);
        assert.equal(NNumber.toInt('0xFF', 0, 16), 0);
        assert.equal(NNumber.toInt('zz', -1, 36), 1295);
        assert.equal(NNumber.toInt('12', -1, 1), -1);
        assert.equal(NNumber.toInt('12', -1, 2.5), -1);
    });

    it('lit les séparateurs français et anglais dans toFloat', () => {
        assert.equal(NNumber.toFloat('1 250,75'), 1250.75);
        assert.equal(NNumber.toFloat('1.250,5'), 1250.5);
        assert.equal(NNumber.toFloat('1,250.5'), 1250.5);
        assert.equal(NNumber.toFloat('1,000,000'), 1000000);
        assert.equal(NNumber.toFloat('12abc', -1), -1);
        assert.equal(NNumber.toFloat('0xFF', -1), -1);
        assert.equal(NNumber.toFloat('1.250.000', -1), -1);
    });

    it('effectue les arrondis, bornage, pourcentages, statistiques et tirages aléatoires', () => {
        assert.equal(NNumber.clamp(150, 0, 100), 100);
        assert.equal(NNumber.clamp(-5, 0, 100), 0);
        assert.equal(NNumber.round(3.14159, 2), 3.14);
        assert.equal(NNumber.round(-1.005, 2), -1.01);
        assert.equal(NNumber.round(8.345, 2), 8.35);
        assert.equal(NNumber.round(19.995, 2), 20);
        assert.equal(NNumber.round(1, 400), 1);
        assert.equal(NNumber.round('abc'), 0);
        assert.equal(NNumber.floor(3.987, 2), 3.98);
        assert.equal(NNumber.floor(0.57, 2), 0.57);
        assert.equal(NNumber.floor(4.35, 2), 4.35);
        assert.equal(NNumber.ceil(3.111, 2), 3.12);
        assert.equal(NNumber.ceil(1.1, 1), 1.1);
        assert.equal(NNumber.floor('abc', 2), 0);

        assert.equal(NNumber.percentage(25, 200), 12.5);
        assert.equal(NNumber.percentage(10, 0), 0);
        assert.equal(NNumber.percentage(10, 'abc'), 0);
        assert.equal(NNumber.percentageOf(20, 500), 100);

        assert.equal(NNumber.sum([10, 20, 30]), 60);
        assert.equal(NNumber.sum([]), 0);
        assert.equal(NNumber.sum([10, 'abc', null, '5']), 15);
        assert.equal(NNumber.average([10, 11, 13], 2), 11.33);
        assert.equal(NNumber.average([10, 'abc']), 10);
        assert.equal(NNumber.average(['abc']), 0);
        assert.equal(NNumber.min([5, 2, 9]), 2);
        assert.equal(NNumber.min([null, 5]), 5);
        assert.equal(NNumber.min(['']), null);
        assert.equal(NNumber.min([]), null);
        assert.equal(NNumber.max([45, 12, 89, 3]), 89);
        assert.equal(NNumber.max([true, 0, '-4']), 0);
        assert.equal(NNumber.max([]), null);

        const ri = NNumber.randomInt(5, 10);
        assert.equal(ri >= 5 && ri <= 10, true);
        assert.equal(NNumber.randomInt(0, Infinity), 0);
        assert.equal(NNumber.randomInt(1.2, 1.8), 0);
        const rf = NNumber.randomFloat(1, 2, 2);
        assert.equal(rf >= 1 && rf <= 2, true);
        assert.equal(NNumber.randomFloat(1.001, 1.002, 2), 0);
    });

    it('formate les nombres, les tailles en octets et les zéros en tête', () => {
        assert.equal(NNumber.format(1250000), '1 250 000');
        assert.equal(NNumber.format(1250000.5, { decimals: 2 }), '1 250 000,50');
        assert.equal(NNumber.format(10, { decimals: 150 }).length, 103);
        assert.equal(
            NNumber.format(1250000.5, '{"decimals":2,"thousandsSeparator":",","decimalSeparator":"."}'),
            '1,250,000.50'
        );
        assert.equal(NNumber.format(-0.001, { decimals: 2 }), '0,00');
        assert.equal(NNumber.format(1000, { thousandsSeparator: '$&' }), '1$&000');
        assert.equal(NNumber.format(1e21), '1 000 000 000 000 000 000 000');
        assert.equal(NNumber.formatBytes(0), '0 o');
        assert.equal(NNumber.formatBytes(1048576), '1 Mo');
        assert.equal(NNumber.formatBytes(1572864), '1,5 Mo');
        assert.equal(NNumber.formatBytes(1024 ** 3), '1 Go');
        assert.equal(NNumber.formatBytes(1024 ** 3 - 1), '1 Go');
        assert.equal(NNumber.formatBytes(Infinity), '0 o');
        assert.equal(NNumber.pad(7, 3), '007');
        assert.equal(NNumber.pad(-42, 4), '-0042');
        assert.equal(NNumber.pad(1e21), '1000000000000000000000');
        assert.equal(NNumber.pad(1, 1e9).length, 1000);
    });

    it('fonctionne lorsque les méthodes sont appelées détachées de la classe', () => {
        const isNumeric = NNumber.isNumeric;
        const format = NNumber.format;
        const round = NNumber.round;
        assert.equal(isNumeric('42'), true);
        assert.equal(format(1000), '1 000');
        assert.equal(round(2.5), 3);
    });
});
