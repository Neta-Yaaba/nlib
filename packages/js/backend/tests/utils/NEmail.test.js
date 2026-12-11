import { describe, it, assert } from '../index.js';
import { NEmail } from '../../index.js';

describe('NEmail (utils/NEmail.js)', () => {
    it('valide, classifie et vérifie le domaine (isValid, isFreeProvider, isDisposable, isBusiness, hasDomain)', () => {
        assert.equal(NEmail.isValid('contact@nlib.dev'), true);
        assert.equal(NEmail.isValid('prenom.nom+tag@sub.co.uk'), true);
        assert.equal(NEmail.isValid('user..name@nlib.dev'), false);
        assert.equal(NEmail.isValid('invalide@@test'), false);
        assert.equal(NEmail.isValid('user@domaine'), false);

        assert.equal(NEmail.isFreeProvider('user@gmail.com'), true);
        assert.equal(NEmail.isFreeProvider('a@customfree.org', ['customfree.org']), true);
        assert.equal(NEmail.isFreeProvider('contact@nlib.dev'), false);

        assert.equal(NEmail.isDisposable('temp@yopmail.com'), true);
        assert.equal(NEmail.isDisposable('a@trash.org', ['trash.org']), true);
        assert.equal(NEmail.isDisposable('contact@nlib.dev'), false);

        assert.equal(NEmail.isBusiness('direction@nlib.dev'), true);
        assert.equal(NEmail.isBusiness('perso@gmail.com'), false);

        assert.equal(NEmail.hasDomain('dev@nlib.dev', 'nlib.dev'), true);
        assert.equal(NEmail.hasDomain('admin@sub.nlib.dev', 'nlib.dev', true), true);
        assert.equal(NEmail.hasDomain('admin@sub.nlib.dev', 'nlib.dev', false), false);
    });

    it('normalise, compare et décompose les adresses (normalize, equals, parse, getLocalPart, getDomain, getTld)', () => {
        assert.equal(NEmail.normalize('  Jean.Dupont@NLib.DEV  '), 'jean.dupont@nlib.dev');
        assert.equal(NEmail.normalize('User+Tag@Gmail.com', { stripPlusTag: true }), 'user@gmail.com');
        assert.equal(
            NEmail.normalize('jean.dupont+promo@googlemail.com', '{"stripPlusTag":true,"stripGmailDots":true}'),
            'jeandupont@gmail.com'
        );
        assert.equal(NEmail.normalize('invalide'), '');

        assert.equal(NEmail.equals('Contact@NLib.dev', '  contact@nlib.dev '), true);
        assert.equal(NEmail.equals('User+1@Gmail.com', 'user@gmail.com', { stripPlusTag: true }), true);

        const parsed = NEmail.parse('Client+VIP@Boutique.FR');
        assert.deepEqual(parsed, {
            email: 'client+vip@boutique.fr',
            local: 'client+vip',
            baseLocal: 'client',
            tag: 'vip',
            domain: 'boutique.fr',
            tld: 'fr'
        });
        assert.equal(NEmail.parse('invalide@'), null);

        assert.equal(NEmail.getLocalPart('User+VIP@Test.fr'), 'user+vip');
        assert.equal(NEmail.getLocalPart('User+VIP@Test.fr', true), 'user');
        assert.equal(NEmail.getDomain('User@Test.FR'), 'test.fr');
        assert.equal(NEmail.getTld('User@Test.FR'), 'fr');
    });

    it('masque, formate et extrait les adresses (mask, formatDisplay, extractFromText)', () => {
        assert.equal(NEmail.mask('contact@nlib.dev'), 'co****t@nlib.dev');
        assert.equal(NEmail.mask('contact@nlib.dev', { maskDomain: true }), 'co****t@n***.dev');
        assert.equal(NEmail.mask('contact@nlib.dev', '{"maskChar":"#","visibleStart":1,"visibleEnd":1}'), 'c#####t@nlib.dev');

        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'Support NLib'), 'Support NLib <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'NLib, Support'), '"NLib, Support" <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'NLib\\Support'), '"NLib\\\\Support" <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('  Support@NLib.dev '), 'support@nlib.dev');

        assert.deepEqual(
            NEmail.extractFromText('Écrivez à A@test.com ou b@test.org et encore a@test.com'),
            ['a@test.com', 'b@test.org']
        );
        assert.deepEqual(
            NEmail.extractFromText('a@test.com et a@test.com', false),
            ['a@test.com', 'a@test.com']
        );
    });
});
