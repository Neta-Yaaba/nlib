import { describe, it, assert } from '../index.js';
import { NNumber } from '../../index.js';

describe('NNumber (utils/NNumber.js)', () => {
    it('valide, compare et convertit les nombres', () => {
        assert.equal(NNumber.isNumber(42), true);
        assert.equal(NNumber.isNumber(NaN), false);
        assert.equal(NNumber.isNumeric('1250.50'), true);
        assert.equal(NNumber.isNumeric('abc'), false);
        assert.equal(NNumber.isInteger(10), true);
        assert.equal(NNumber.isInteger(10.5), false);
        assert.equal(NNumber.isFloat(10.5), true);
        assert.equal(NNumber.isFloat(10), false);

        assert.equal(NNumber.isEven(4), true);
        assert.equal(NNumber.isOdd(5), true);
        assert.equal(NNumber.isPositive(5), true);
        assert.equal(NNumber.isPositive(0), false);
        assert.equal(NNumber.isPositive(0, true), true);
        assert.equal(NNumber.isNegative(-3), true);
        assert.equal(NNumber.isNegative(0, true), true);
        assert.equal(NNumber.isBetween(5, 1, 10), true);
        assert.equal(NNumber.isBetween(1, 1, 10, false), false);
        assert.equal(NNumber.equals(0.1 + 0.2, 0.3, 1e-9), true);

        assert.equal(NNumber.toInt('42px', 0), 42);
        assert.equal(NNumber.toInt('FF', 0, 16), 255);
        assert.equal(NNumber.toFloat('1250,75'), 1250.75);
        assert.equal(NNumber.toFloat('erreur', -1), -1);
    });

    it('effectue les arrondis, bornage, pourcentages, statistiques et tirages aléatoires', () => {
        assert.equal(NNumber.clamp(150, 0, 100), 100);
        assert.equal(NNumber.clamp(-5, 0, 100), 0);
        assert.equal(NNumber.round(3.14159, 2), 3.14);
        assert.equal(NNumber.round(-1.005, 2), -1.01);
        assert.equal(NNumber.round('abc'), 0);
        assert.equal(NNumber.floor(3.987, 2), 3.98);
        assert.equal(NNumber.ceil(3.111, 2), 3.12);

        assert.equal(NNumber.percentage(25, 200), 12.5);
        assert.equal(NNumber.percentage(10, 0), 0);
        assert.equal(NNumber.percentageOf(20, 500), 100);

        assert.equal(NNumber.sum([10, 20, 30]), 60);
        assert.equal(NNumber.sum([]), 0);
        assert.equal(NNumber.average([10, 11, 13], 2), 11.33);
        assert.equal(NNumber.min([5, 2, 9]), 2);
        assert.equal(NNumber.min([5, 'abc', 2]), 2);
        assert.equal(NNumber.min([]), null);
        assert.equal(NNumber.max([5, 2, 9]), 9);
        assert.equal(NNumber.max(['abc']), null);
        assert.equal(NNumber.max([]), null);

        const ri = NNumber.randomInt(5, 10);
        assert.equal(ri >= 5 && ri <= 10, true);
        const rf = NNumber.randomFloat(1, 2, 2);
        assert.equal(rf >= 1 && rf <= 2, true);
    });

    it('formate les nombres, les tailles en octets et les zéros en tête', () => {
        assert.equal(NNumber.format(1250000), '1 250 000');
        assert.equal(NNumber.format(1250000.5, { decimals: 2 }), '1 250 000,50');
        assert.equal(NNumber.format(10, { decimals: 150 }).startsWith('10,'), true);
        assert.equal(
            NNumber.format(1250000.5, '{"decimals":2,"thousandsSeparator":",","decimalSeparator":"."}'),
            '1,250,000.50'
        );
        assert.equal(NNumber.formatBytes(0), '0 o');
        assert.equal(NNumber.formatBytes(1048576), '1 Mo');
        assert.equal(NNumber.pad(7, 3), '007');
        assert.equal(NNumber.pad(-42, 4), '-0042');
    });
});
