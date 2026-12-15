import { describe, it, assert } from '../index.js';
import { NStr } from '../../index.js';

describe('NStr (utils/NStr.js)', () => {
    it('valide les chaînes et caractères alphanumériques', () => {
        assert.equal(NStr.isString('abc'), true);
        assert.equal(NStr.isString(new String('abc')), true);
        assert.equal(NStr.isString(123), false);
        assert.equal(NStr.isEmpty(''), true);
        assert.equal(NStr.isEmpty('   '), true);
        assert.equal(NStr.isEmpty(null), true);
        assert.equal(NStr.isEmpty(' a '), false);
        assert.equal(NStr.isAlphanumeric('NLib2026'), true);
        assert.equal(NStr.isAlphanumeric('NLib 2026!'), false);
    });

    it('compare, recherche et compte les occurrences avec options objet ou JSON', () => {
        assert.equal(NStr.equals('Éléphant', 'elephant', { caseSensitive: false, ignoreAccents: true }), true);
        assert.equal(NStr.equals('Éléphant #1 !', 'elephant 1', '{"caseSensitive":false,"ignoreSpecialChars":true}'), true);
        assert.equal(NStr.equals(null, 'a'), false);

        assert.equal(NStr.contains('Bonjour le monde', 'MONDE', { caseSensitive: false }), true);
        assert.equal(NStr.contains('Tel : +226 70-12-34-56', '701234', '{"ignoreSpecialChars":true}'), true);
        assert.equal(NStr.startsWith('Bonjour', 'bon', { caseSensitive: false }), true);
        assert.equal(NStr.endsWith('fichier.PDF', '.pdf', '{"caseSensitive":false}'), true);

        assert.equal(NStr.indexOf('Café crème', 'creme', { ignoreAccents: true }), 5);
        assert.equal(NStr.indexOf('a/b/c', '/', '{"last":true}'), 3);
        assert.equal(NStr.countOccurrences('Été, été, ETE', 'ete', '{"caseSensitive":false,"ignoreAccents":true}'), 3);
    });

    it('transforme la casse et nettoie les chaînes', () => {
        assert.equal(NStr.toUpper('nlib'), 'NLIB');
        assert.equal(NStr.toLower('NLIB'), 'nlib');
        assert.equal(NStr.capitalize('bONJOUR'), 'Bonjour');
        assert.equal(NStr.toTitleCase('jean pierre'), 'Jean Pierre');
        assert.equal(NStr.toCamelCase('user_first_name'), 'userFirstName');
        assert.equal(NStr.toPascalCase('user_first_name'), 'UserFirstName');
        assert.equal(NStr.toSnakeCase('userFirstName'), 'user_first_name');
        assert.equal(NStr.toKebabCase('userFirstName'), 'user-first-name');

        assert.equal(NStr.trim('///api/v1///', '/'), 'api/v1');
        assert.equal(NStr.cleanSpaces('  un   deux   trois  '), 'un deux trois');
        assert.equal(NStr.removeAccents('Cœur & Éléphant'), 'Coeur & Elephant');
        assert.equal(NStr.slugify('Facture N° 2026 - Édition'), 'facture-n-2026-edition');

        const escaped = NStr.escapeHtml('<script>"test"</script>');
        assert.equal(escaped, '&lt;script&gt;&quot;test&quot;&lt;/script&gt;');
        assert.equal(NStr.unescapeHtml(escaped), '<script>"test"</script>');
    });

    it('découpe, formate, interpole, masque et génère des chaînes', () => {
        assert.deepEqual(NStr.split('a-b-c', '-', 2), ['a', 'b']);
        assert.equal(NStr.splitAt('a/b/c/doc.pdf', '/', -1), 'doc.pdf');
        assert.equal(NStr.splitAt('a:b', ':', 5, 'aucun'), 'aucun');

        assert.equal(NStr.insertEvery('12345678', 4, ' '), '1234 5678');
        assert.equal(NStr.insertEvery('12003', 3, ' ', true), '12 003');
        assert.equal(NStr.truncate('Bonjour tout le monde', 10), 'Bonjour...');
        assert.equal(NStr.padStart('7', 3, '0'), '007');
        assert.equal(NStr.padEnd('A', 3, '_'), 'A__');
        assert.equal(NStr.repeat('ab', 3), 'ababab');
        assert.equal(NStr.reverse('abc'), 'cba');
        assert.equal(NStr.replace('a-b-c', '-', '_'), 'a_b-c');
        assert.equal(NStr.replace('Version 1.2', /\d+/, '2'), 'Version 2.2');
        assert.equal(NStr.replaceAll('a-b-c', '-', '_'), 'a_b_c');

        assert.equal(NStr.template('Salut {name} et {{other}}!', { name: 'Alice', other: 'Bob' }), 'Salut Alice et Bob!');
        assert.equal(NStr.template('Salut {name}!', '{"name":"Neta"}'), 'Salut Neta!');
        assert.equal(NStr.template('Invalide {name}} {{name}', { name: 'Alice' }), 'Invalide {name}} {{name}');

        assert.equal(NStr.mask('1234567890', { visibleStart: 2, visibleEnd: 2 }), '12******90');
        assert.equal(NStr.mask('SECRET2026', '{"visibleStart":0,"visibleEnd":4,"maskChar":"#"}'), '######2026');
        assert.equal(NStr.wordCount('Un deux trois'), 3);
        assert.equal(NStr.random(12).length, 12);
        assert.equal(NStr.random(6, ''), '');

        const id = NStr.uuid();
        assert.equal(id.length, 36);
        assert.equal(NStr.isUuid(id), true);
        assert.equal(NStr.isUuid('not-a-uuid'), false);
        assert.equal(NStr.isUuid(123), false);

        const uid = NStr.uid('usr_', 6);
        assert.equal(uid.startsWith('usr_'), true);
        assert.equal(typeof NStr.uid(), 'string');
    });

    it('fonctionne lorsque les méthodes sont appelées détachées de la classe', () => {
        const equals = NStr.equals;
        const slugify = NStr.slugify;
        const uid = NStr.uid;
        assert.equal(equals('a', 'a'), true);
        assert.equal(slugify('A B'), 'a-b');
        assert.equal(typeof uid('p_'), 'string');
    });

    it('ne lève jamais d\'exception sur un Symbol ou une valeur absente', () => {
        const sym = Symbol('s');
        assert.equal(NStr.truncate(sym, 3), '');
        assert.equal(NStr.padStart(sym, 3, sym), '   ');
        assert.equal(NStr.repeat(sym, 3), '');
        assert.deepEqual(NStr.split(sym, ','), []);
        assert.equal(NStr.splitAt('a,b', ',', sym, 'fb'), 'fb');
        assert.equal(NStr.slugify('abc', []), 'abc');
        assert.equal(NStr.slugify('abc', ''), 'abc');
        assert.equal(NStr.random(sym), '');
        assert.equal(NStr.indexOf(sym, 'a'), -1);
    });

    it('traite trim, truncate et mask sans dépasser les bornes', () => {
        assert.equal(NStr.trim('dxd', 'a-z'), 'dxd');
        assert.equal(NStr.trim('-x-', '-'), 'x');
        assert.equal(NStr.trim('[x]', '[]'), 'x');
        assert.equal(NStr.truncate('abcdef', 2), '..');
        assert.equal(NStr.truncate('😀😀😀', 2, ''), '😀😀');
        assert.equal(NStr.mask('1234', { visibleEnd: 4 }), '****');
        assert.equal(NStr.mask('12345', { visibleStart: 'x', visibleEnd: 2 }), '***45');
        assert.equal(NStr.mask('12345678', { visibleStart: 1, visibleEnd: 1, maskChar: '' }), '1******8');
    });

    it('renvoie les positions d\'origine dans indexOf', () => {
        assert.equal(NStr.indexOf('œuf', 'uf', { ignoreAccents: true }), 1);
        assert.equal(NStr.indexOf('İstanbul', 'stan', { caseSensitive: false }), 1);
        assert.equal(NStr.indexOf('abcabc', 'b', { fromIndex: 2 }), 4);
    });

    it('conserve le texte littéral dans replace et replaceAll', () => {
        assert.equal(NStr.replace('a', 'a', '$&'), '$&');
        assert.equal(NStr.replace('a', /a/, '$&'), '$&');
        assert.equal(NStr.replaceAll('a', 'a', '$&'), '$&');
    });

    it('inverse par graphème et garde les accents combinants', () => {
        assert.equal(NStr.reverse('éa'), 'aé');
        assert.equal(NStr.reverse('😀a'), 'a😀');
    });

    it('remplace les lettres sans décomposition et garde le slug en ASCII', () => {
        assert.equal(NStr.removeAccents('Cœur & Straße Øresund'), 'Coeur & Strasse Oresund');
        assert.equal(NStr.slugify('Øresund'), 'oresund');
        assert.equal(NStr.slugify('Привет'), '');
    });

    it('borne les tailles et ignore les comptes invalides', () => {
        assert.equal(NStr.random(Infinity).length, 4096);
        assert.equal(NStr.uid('', 0).split('_')[1].length, 4);
        assert.equal(NStr.repeat('a', -1), '');
        assert.equal(NStr.isUuid('  f47ac10b-58cc-4372-a567-0e02b2c3d479  '), true);
        assert.equal(NStr.equals(null, null), false);
    });
});
