import { describe, it, assert } from '../index.js';
import { NAmount } from '../../index.js';

describe('NAmount (utils/NAmount.js)', () => {
    it('valide, analyse et compare les montants avec isValid(), parse() et equals()', () => {
        assert.equal(NAmount.isValid(125.5), true);
        assert.equal(NAmount.isValid('1 250,00 €'), true);
        assert.equal(NAmount.isValid(-50), false);
        assert.equal(NAmount.isValid(-50, { allowNegative: true }), true);
        assert.equal(NAmount.isValid(-50, '{"allowNegative":true}'), true);
        assert.equal(NAmount.isValid(0, { allowZero: false }), false);
        assert.equal(NAmount.isValid('invalide'), false);

        assert.equal(NAmount.parse('12 500,75 €'), 12500.75);
        assert.equal(NAmount.parse('250 000 FCFA'), 250000);
        assert.equal(NAmount.parse('$1,250.50'), 1250.5);
        assert.equal(NAmount.parse('aucun', null), null);

        assert.equal(NAmount.equals(0.1 + 0.2, 0.3), true);
        assert.equal(NAmount.equals(1500, '1 500,00 €'), true);
        assert.equal(NAmount.equals(10.004, 10.001, 2), true);
    });

    it('convertit entre unités majeures et sous-unités avec toMinorUnits() et fromMinorUnits()', () => {
        assert.equal(NAmount.toMinorUnits(19.99), 1999);
        assert.equal(NAmount.toMinorUnits('1 250,50 €'), 125050);
        assert.equal(NAmount.fromMinorUnits(1999), 19.99);
        assert.equal(NAmount.fromMinorUnits(15500, 3), 15.5);
    });

    it('effectue les opérations arithmétiques et la répartition avec allocate()', () => {
        assert.equal(NAmount.add(0.1, 0.2), 0.3);
        assert.equal(NAmount.add(19.99, 5.01), 25);
        assert.equal(NAmount.add([10.10, 20.20, 30.30]), 60.6);
        assert.equal(NAmount.subtract(100, 19.99), 80.01);
        assert.equal(NAmount.subtract('5 000 FCFA', '1 250 FCFA', 0), 3750);
        assert.equal(NAmount.multiply(19.99, 3), 59.97);
        assert.equal(NAmount.divide(100, 4), 25);
        assert.equal(NAmount.divide(100, 3), 33.33);
        assert.equal(NAmount.divide(100, 0), 0);

        assert.deepEqual(NAmount.allocate(100, 3), [33.34, 33.33, 33.33]);
        assert.deepEqual(NAmount.allocate(250, [50, 30, 20]), [125, 75, 50]);
        assert.deepEqual(NAmount.allocate(100, 0), []);
    });

    it('calcule la TVA, les remises et les conversions de devises', () => {
        assert.equal(NAmount.taxAmount(150, 20), 30);
        assert.equal(NAmount.taxAmount(10000, 18, 0), 1800);
        assert.equal(NAmount.addTax(100, 20), 120);
        assert.equal(NAmount.addTax(50000, 18, 0), 59000);

        assert.deepEqual(NAmount.extractTax(120, 20), { ht: 100, tax: 20, ttc: 120 });
        assert.deepEqual(NAmount.extractTax(118, 18), { ht: 100, tax: 18, ttc: 118 });
        assert.deepEqual(NAmount.extractTax(100, -100), { ht: 0, tax: 100, ttc: 100 });

        assert.equal(NAmount.applyDiscount(200, 15), 170);
        assert.equal(NAmount.applyDiscount(99.90, 25), 74.93);
        assert.equal(NAmount.convert(100, 655.957, 0), 65596);
        assert.equal(NAmount.convert(250, 0.92, 2), 230);
    });

    it('formate les montants et devises avec format()', () => {
        assert.equal(NAmount.format(1250.5, 'EUR'), '1 250,50 €');
        assert.equal(NAmount.format(75000, 'XOF'), '75 000 FCFA');
        assert.equal(NAmount.format(1250.5, 'USD', {
            thousandsSeparator: ',',
            decimalSeparator: '.',
            symbolPosition: 'before',
            showPlusSign: true
        }), '+$1,250.50');
        assert.equal(NAmount.format(1000, 'EUR', '{"decimals":0}'), '1 000 €');
        assert.equal(NAmount.format('invalide', 'EUR'), '');
    });
});
