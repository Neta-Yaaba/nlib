import { describe, it, assert } from '../index.js';
import { NAmount } from '../../index.js';

describe('NAmount (utils/NAmount.js)', () => {
    it('valide les montants avec isValid()', () => {
        assert.equal(NAmount.isValid('1500.50'), true);
        assert.equal(NAmount.isValid('1 250,00 €'), true);
        assert.equal(NAmount.isValid('0'), true);
        assert.equal(NAmount.isValid('0', { allowZero: false }), false);
        assert.equal(NAmount.isValid('-50'), false);
        assert.equal(NAmount.isValid('-50', { allowNegative: true }), true);
        assert.equal(NAmount.isValid('invalide'), false);
        assert.equal(NAmount.isValid(1500), false);
    });

    it('analyse les chaînes monétaires avec parse()', () => {
        assert.equal(NAmount.parse('12 500,75 €'), 12500.75);
        assert.equal(NAmount.parse('250 000 FCFA'), 250000);
        assert.equal(NAmount.parse('$1,250.50'), 1250.5);
        assert.equal(NAmount.parse('1.250,50 €'), 1250.5);
        assert.equal(NAmount.parse('aucun', null), null);
        assert.equal(NAmount.parse(42, -1), -1);
    });

    it('formate les montants et devises avec format()', () => {
        assert.equal(NAmount.format(1250.5, '€'), '1 250,50 €');
        assert.equal(NAmount.format(75000, 'FCFA', { decimals: 0 }), '75 000 FCFA');
        assert.equal(NAmount.format(1250.5, '$', {
            thousandsSeparator: ',',
            decimalSeparator: '.',
            symbolPosition: 'before'
        }), '$1,250.50');
        assert.equal(NAmount.format(10, '', { showPlusSign: true }), '+10,00');
        assert.equal(NAmount.format(-10, '€'), '-10,00 €');
        assert.equal(NAmount.format('1 250,50 €', '€'), '1 250,50 €');
        assert.equal(NAmount.format('invalide', '€'), '');
    });
});
