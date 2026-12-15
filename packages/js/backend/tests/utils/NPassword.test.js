import { describe, it, assert } from '../index.js';
import { NPassword } from '../../index.js';
import { NCrypto } from '../../utils/NCrypto.js';

describe('NPassword (utils/NPassword.js)', () => {
    it('valide, évalue, calcule l\'entropie et détecte les mots de passe courants', () => {
        assert.equal(NPassword.isValid('NLib#2026'), true);
        assert.equal(NPassword.isValid('nlib2026'), false);
        assert.equal(NPassword.isValid('NLib2026', { requireSpecial: false }), true);
        assert.equal(NPassword.isValid('NLib2026', '{"requireSpecial":false}'), true);
        assert.equal(NPassword.isValid(123456), false);

        const strong = NPassword.evaluate('NLib@2026#Framework!');
        assert.equal(strong.isValid, true);
        assert.equal(strong.level, 'very-strong');
        assert.deepEqual(strong.missingRules, []);
        assert.ok(strong.score >= 85);

        const weak = NPassword.evaluate('abc');
        assert.equal(weak.isValid, false);
        assert.deepEqual(weak.missingRules, ['minLength', 'uppercase', 'number', 'special']);

        const empty = NPassword.evaluate('', {
            minLength: 0,
            requireUppercase: false,
            requireLowercase: false,
            requireNumber: false,
            requireSpecial: false
        });
        assert.deepEqual(empty.missingRules, ['nonEmpty']);
        assert.equal(empty.isValid, false);
        assert.equal(NPassword.isValid('', {
            minLength: 0,
            requireUppercase: false,
            requireLowercase: false,
            requireNumber: false,
            requireSpecial: false
        }), false);

        assert.equal(NPassword.calculateEntropy(''), 0);
        assert.ok(NPassword.calculateEntropy('Abc123!@#xyz') > 0);
        assert.ok(NPassword.calculateEntropy('aaaaaaaa') < NPassword.calculateEntropy('abcdefgh'));
        assert.equal(NPassword.isCommon('Azerty123'), true);
        assert.equal(NPassword.isCommon('123456'), true);
        assert.equal(NPassword.isCommon('Qwerty123!'), true);
        assert.equal(NPassword.isCommon('abc123'), true);
        assert.equal(NPassword.isCommon('k9#Lm2!pQ8@vX4'), false);
    });

    it('génère des mots de passe, des codes PIN et compare des chaînes', () => {
        const generated = NPassword.generate(16);
        if (generated !== null) {
            assert.equal(generated.length, 16);
            assert.equal(NPassword.isValid(generated), true);
        }

        const defaultLen = NPassword.generate('abc');
        if (defaultLen !== null) assert.equal(defaultLen.length, 16);

        const noSymbols = NPassword.generate(12, '{"symbols":false,"excludeSimilar":true}');
        if (noSymbols !== null) {
            assert.equal(noSymbols.length, 12);
            assert.equal(/[0O1lI]/.test(noSymbols), false);
        }

        const pin = NPassword.generatePin(6);
        if (pin !== null) {
            assert.equal(pin.length, 6);
            assert.equal(/^\d{6}$/.test(pin), true);
        }
        const defaultPin = NPassword.generatePin('abc');
        if (defaultPin !== null) assert.equal(defaultPin.length, 6);

        assert.equal(NPassword.timingSafeEquals('abc', 'abc'), true);
        assert.equal(NPassword.timingSafeEquals('abc', 'abd'), false);
        assert.equal(NPassword.timingSafeEquals('', ''), false);
    });

    it('échoue explicitement si la source cryptographique est indisponible', async () => {
        const originalIsWebCryptoAvailable = NCrypto.isWebCryptoAvailable;
        try {
            NCrypto.isWebCryptoAvailable = () => false;
            assert.equal(NPassword.generate(16), null);
            assert.equal(NPassword.generatePin(6), null);
            assert.equal(await NPassword.hash('Secret#2026'), null);
        } finally {
            NCrypto.isWebCryptoAvailable = originalIsWebCryptoAvailable;
        }
    });

    it('hache et vérifie les mots de passe en PBKDF2-SHA256', async () => {
        const hashed = await NPassword.hash('MonSuperMotDePasse!2026');
        assert.equal(hashed === 'MonSuperMotDePasse!2026', false);
        if (hashed !== null) {
            assert.equal(hashed.startsWith('$pbkdf2-sha256$600000$'), true);
            assert.equal(await NPassword.verify('MonSuperMotDePasse!2026', hashed), true);
            assert.equal(await NPassword.verify('MauvaisMotDePasse', hashed), false);
        }

        assert.equal(await NPassword.verify('Secret#2026', '$pbkdf2-sha256$500$0011$abcd'), false);
        assert.equal(await NPassword.verify('Secret#2026', 'format-invalide'), false);
        assert.equal(await NPassword.verify(
            'Secret#2026',
            `$pbkdf2-sha256$600000$${'11'.repeat(16)}$abcd`
        ), false);
        assert.equal(await NPassword.verify(
            'Secret#2026',
            `$pbkdf2-sha256$1000001$${'11'.repeat(16)}$${'aa'.repeat(32)}`
        ), false);
        assert.equal(await NPassword.hash(''), null);
    });
});
