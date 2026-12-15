import { describe, it, assert } from '../index.js';
import { NEmail } from '../../index.js';

describe('NEmail (utils/NEmail.js)', () => {
    it('valide, classifie et vérifie le domaine (isValid, isFreeProvider, isDisposable, isBusiness, hasDomain)', () => {
        assert.equal(NEmail.isValid('contact@nlib.dev'), true);
        assert.equal(NEmail.isValid('prenom.nom+tag@sub.co.uk'), true);
        assert.equal(NEmail.isValid('user..name@nlib.dev'), false);
        assert.equal(NEmail.isValid('invalide@@test'), false);
        assert.equal(NEmail.isValid('user@domaine'), false);
        assert.equal(NEmail.isValid(' user@nlib.dev '), false);
        assert.equal(NEmail.isValid(null), false);

        assert.equal(NEmail.isFreeProvider('user@gmail.com'), true);
        assert.equal(NEmail.isFreeProvider('a@customfree.org', ['customfree.org']), true);
        assert.equal(NEmail.isFreeProvider('a@foo.org', 'foo.org'), true);
        assert.equal(NEmail.isFreeProvider('a@x.gmail.com'), false);
        assert.equal(NEmail.isFreeProvider('contact@nlib.dev'), false);

        assert.equal(NEmail.isDisposable('temp@yopmail.com'), true);
        assert.equal(NEmail.isDisposable('a@x.yopmail.com'), true);
        assert.equal(NEmail.isDisposable('a@trash.org', ['trash.org']), true);
        assert.equal(NEmail.isDisposable('a@x.trash.org', 'trash.org'), true);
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
        assert.equal(NEmail.equals(null, 'a@b.co'), false);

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
        assert.equal(NEmail.parse(' Client+VIP@Boutique.FR ').tag, 'vip');

        assert.equal(NEmail.getLocalPart('User+VIP@Test.fr'), 'user+vip');
        assert.equal(NEmail.getLocalPart('User+VIP@Test.fr', true), 'user');
        assert.equal(NEmail.getDomain('User@Test.FR'), 'test.fr');
        assert.equal(NEmail.getTld('User@Test.FR'), 'fr');
    });

    it('masque une adresse sans casser les caractères Unicode', () => {
        assert.equal(NEmail.mask('contact@nlib.dev'), 'co****t@nlib.dev');
        assert.equal(NEmail.mask('contact@nlib.dev', { maskDomain: true }), 'co****t@n***.dev');
        assert.equal(NEmail.mask('contact@nlib.dev', '{"maskChar":"#","visibleStart":1,"visibleEnd":1}'), 'c#####t@nlib.dev');
        assert.equal(NEmail.mask('ab@x.co'), 'a*@x.co');
        assert.equal(NEmail.mask('x@mail.nlib.co.uk', { maskDomain: true }), 'x*@m***.n***.c*.uk');
        assert.equal(NEmail.mask('contact@nlib.dev', { visibleStart: 0, visibleEnd: 0 }), 'c******@nlib.dev');

        const emojiMask = NEmail.mask('contact@nlib.dev', { maskChar: '😀' });
        assert.equal(emojiMask, 'co😀😀😀😀t@nlib.dev');
    });

    it('formate un nom d\'affichage sans jamais injecter de retour à la ligne', () => {
        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'Support NLib'), 'Support NLib <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'NLib, Support'), '"NLib, Support" <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('support@nlib.dev', 'NLib\\Support'), '"NLib\\\\Support" <support@nlib.dev>');
        assert.equal(NEmail.formatDisplay('  Support@NLib.dev '), 'support@nlib.dev');
        assert.equal(NEmail.formatDisplay('a@b.co', 'Bob\r\nBcc: z@z.zz'), '"Bob Bcc: z@z.zz" <a@b.co>');
        assert.equal(NEmail.formatDisplay(null, 'X'), '');
        assert.equal(NEmail.formatDisplay(42), '');
        assert.equal(NEmail.formatDisplay('pas un email', 'X'), '');
    });

    it('extrait les adresses d\'un texte sans les tronquer', () => {
        assert.deepEqual(
            NEmail.extractFromText('Écrivez à A@test.com ou b@test.org et encore a@test.com'),
            ['a@test.com', 'b@test.org']
        );
        assert.deepEqual(
            NEmail.extractFromText('a@test.com et a@test.com', false),
            ['a@test.com', 'a@test.com']
        );
        assert.deepEqual(NEmail.extractFromText('Contactez dev@nlib.dev ou sales@nlib.dev.'), ['dev@nlib.dev', 'sales@nlib.dev']);
        assert.deepEqual(NEmail.extractFromText('éric@x.com'), []);
        assert.deepEqual(NEmail.extractFromText('josé.dupont@x.fr'), []);
    });

    it('fonctionne lorsque les méthodes sont appelées détachées de la classe', () => {
        const normalize = NEmail.normalize;
        const formatDisplay = NEmail.formatDisplay;
        const isValid = NEmail.isValid;
        assert.equal(normalize('  A@B.co '), 'a@b.co');
        assert.equal(formatDisplay('a@b.co', 'X'), 'X <a@b.co>');
        assert.equal(isValid('a@b.co'), true);
    });
});
