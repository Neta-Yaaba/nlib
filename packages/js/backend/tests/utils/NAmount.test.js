import { describe, it, assert } from '../index.js';
import { NAmount } from '../../utils/NAmount.js';

describe('NAmount (utils/NAmount.js)', () => {
    it('valide les montants avec isValid()', () => {
        assert.equal(NAmount.isValid('1500.50'), true);
        assert.equal(NAmount.isValid('1 250,00 €'), true);
        assert.equal(NAmount.isValid('0'), true);
        assert.equal(NAmount.isValid('0', { allowZero: false }), false);
        assert.equal(NAmount.isValid('-50'), false);
        assert.equal(NAmount.isValid('-50', { allowNegative: true }), true);
        assert.equal(NAmount.isValid('(50 €)', { allowNegative: true }), true);
        assert.equal(NAmount.isValid('invalide'), false);
        assert.equal(NAmount.isValid(1500), false);
        assert.equal(NAmount.isValid('10', null), true);
    });

    it('rejette avec isValid() les chaînes qui ne sont pas des montants', () => {
        assert.equal(NAmount.isValid('12/05/2024'), false);
        assert.equal(NAmount.isValid('2024-01-15'), false);
        assert.equal(NAmount.isValid('+33 6 12 34 56 78'), false);
        assert.equal(NAmount.isValid('abc12def'), false);
        assert.equal(NAmount.isValid('Total: 15 articles'), false);
        assert.equal(NAmount.isValid('12.5.3'), false);
        assert.equal(NAmount.isValid('1e3'), false);
        assert.equal(NAmount.isValid('--5'), false);
        assert.equal(NAmount.isValid('€5€'), false);
        assert.equal(NAmount.isValid('5,'), false);
        assert.equal(NAmount.isValid(''), false);
        assert.equal(NAmount.isValid('€'), false);
    });

    it('analyse les chaînes monétaires avec parse()', () => {
        assert.equal(NAmount.parse('12 500,75 €'), 12500.75);
        assert.equal(NAmount.parse('250 000 FCFA'), 250000);
        assert.equal(NAmount.parse('$1,250.50'), 1250.5);
        assert.equal(NAmount.parse('1.250,50 €'), 1250.5);
        assert.equal(NAmount.parse('EUR 99,90'), 99.9);
        assert.equal(NAmount.parse('1 250,50 €'), 1250.5);
        assert.equal(NAmount.parse('aucun', null), null);
        assert.equal(NAmount.parse('aucun'), 0);
        assert.equal(NAmount.parse(42, -1), -1);
        assert.equal(NAmount.parse(null, null), null);
    });

    it('gère les séparateurs multiples et les formes ambiguës dans parse()', () => {
        assert.equal(NAmount.parse('1.250.000'), 1250000);
        assert.equal(NAmount.parse('1,250,000'), 1250000);
        assert.equal(NAmount.parse('1 250 000'), 1250000);
        assert.equal(NAmount.parse('1,234,567.89'), 1234567.89);
        assert.equal(NAmount.parse('1.234.567,89'), 1234567.89);
        assert.equal(NAmount.parse('1 234,5'), 1234.5);
        assert.equal(NAmount.parse('1,250'), 1.25);
        assert.equal(NAmount.parse('1.250'), 1.25);
        assert.equal(NAmount.parse(',5'), 0.5);
        assert.equal(NAmount.parse('12.5.3', null), null);
        assert.equal(NAmount.parse('1 25', null), null);
        assert.equal(NAmount.parse('1e3', null), null);
        assert.equal(NAmount.parse('9'.repeat(400), null), null);
    });

    it('gère les signes et les négatifs comptables dans parse()', () => {
        assert.equal(NAmount.parse('-50'), -50);
        assert.equal(NAmount.parse('+50'), 50);
        assert.equal(NAmount.parse('-€5'), -5);
        assert.equal(NAmount.parse('€-5'), -5);
        assert.equal(NAmount.parse('1 500 €-'), -1500);
        assert.equal(NAmount.parse('(1 500)'), -1500);
        assert.equal(NAmount.parse('(1 500,00 €)'), -1500);
        assert.equal(NAmount.parse('(-5)', null), null);
        assert.equal(NAmount.parse('-5-', null), null);
        assert.equal(NAmount.parse('+-5', null), null);
        assert.equal(Object.is(NAmount.parse('-0'), 0), true);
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
        assert.equal(NAmount.format(0, '', { showPlusSign: true }), '0,00');
        assert.equal(NAmount.format(-10, '€'), '-10,00 €');
        assert.equal(NAmount.format(-10, '$', { symbolPosition: 'before' }), '-$10,00');
        assert.equal(NAmount.format('1 250,50 €', '€'), '1 250,50 €');
        assert.equal(NAmount.format('invalide', '€'), '');
        assert.equal(NAmount.format(NaN), '');
        assert.equal(NAmount.format(Infinity), '');
        assert.equal(NAmount.format(1234.5, ' € '), '1 234,50 €');
        assert.equal(NAmount.format(1234, '', { thousandsSeparator: '' }), '1234,00');
    });

    it('arrondit les demis en s\'éloignant de zéro, de façon symétrique', () => {
        assert.equal(NAmount.format(10.555), '10,56');
        assert.equal(NAmount.format(-10.555), '-10,56');
        assert.equal(NAmount.format(1.005), '1,01');
        assert.equal(NAmount.format(-1.005), '-1,01');
        assert.equal(NAmount.format(2.135), '2,14');
        assert.equal(NAmount.format(2.175), '2,18');
        assert.equal(NAmount.format(2.385), '2,39');
        assert.equal(NAmount.format(2.5, '', { decimals: 0 }), '3');
        assert.equal(NAmount.format(-2.5, '', { decimals: 0 }), '-3');
        assert.equal(NAmount.format(1500.6, '', { decimals: 0 }), '1 501');
        assert.equal(NAmount.format(0.1 + 0.2), '0,30');
        assert.equal(NAmount.format(-0.001), '0,00');
        assert.equal(NAmount.format(1e-7), '0,00');
    });

    it('normalise decimals sans lever d\'exception', () => {
        assert.equal(NAmount.format(1.5, '', { decimals: -1 }), '2');
        assert.equal(NAmount.format(1, '', { decimals: 101 }).startsWith('1,'), true);
        assert.equal(NAmount.format(1, '', { decimals: NaN }), '1,00');
        assert.equal(NAmount.format(1, '', { decimals: null }), '1,00');
        assert.equal(NAmount.format(1, '', { decimals: '0' }), '1,00');
        assert.equal(NAmount.format(1.239, '', { decimals: 2.9 }), '1,24');
        assert.equal(NAmount.format(1, '', { decimals: 3 }), '1,000');
        assert.equal(NAmount.format(1, 5, null), '1,00');
        assert.equal(NAmount.format(1, '', 'texte'), '1,00');
    });

    it('insère les séparateurs tels quels et refuse les montants hors plage précise', () => {
        assert.equal(NAmount.format(1234567, '', { thousandsSeparator: '$&' }), '1$&234$&567,00');
        assert.equal(NAmount.format(1234567, '', { thousandsSeparator: '$1', decimalSeparator: '$$' }), '1$1234$1567$$00');
        assert.equal(NAmount.format(1e21), '');
        assert.equal(NAmount.format(1e14), '');
        assert.equal(NAmount.format(1e14, '', { decimals: 0 }), '100 000 000 000 000');
    });

    it('fonctionne depuis une sous-classe ou une méthode détachée', () => {
        class MyAmount extends NAmount {}
        const { format, parse, isValid } = NAmount;

        assert.equal(MyAmount.format(1250.5, '€'), '1 250,50 €');
        assert.equal(MyAmount.parse('1 250,50 €'), 1250.5);
        assert.equal(MyAmount.isValid('1 250,50 €'), true);
        assert.equal(format(1250.5, '€'), '1 250,50 €');
        assert.equal(parse('1 250,50 €'), 1250.5);
        assert.equal(isValid('1 250,50 €'), true);
    });

    it('relit avec parse() ce que produit format()', () => {
        const amounts = [0, 1, 12.5, 1250.5, 999999.99, -42.1, 1000000];
        for (const amount of amounts) {
            assert.equal(NAmount.parse(NAmount.format(amount, '€')), amount);
            assert.equal(NAmount.parse(NAmount.format(amount, '$', {
                thousandsSeparator: ',',
                decimalSeparator: '.',
                symbolPosition: 'before'
            })), amount);
        }
    });
});
