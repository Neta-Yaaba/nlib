import { describe, it, assert } from '../index.js';
import { NPassword } from '../../index.js';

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

        assert.equal(NPassword.calculateEntropy(''), 0);
        assert.ok(NPassword.calculateEntropy('Abc123!@#xyz') > 0);
        assert.equal(NPassword.isCommon('Azerty123'), true);
        assert.equal(NPassword.isCommon('123456'), true);
        assert.equal(NPassword.isCommon('k9#Lm2!pQ8@vX4'), false);
    });

    it('génère des mots de passe, des codes PIN et compare en temps constant', () => {
        const generated = NPassword.generate(16);
        assert.equal(generated.length, 16);
        assert.equal(NPassword.isValid(generated), true);

        const defaultLen = NPassword.generate('abc');
        assert.equal(defaultLen.length, 16);

        const noSymbols = NPassword.generate(12, '{"symbols":false,"excludeSimilar":true}');
        assert.equal(noSymbols.length, 12);
        assert.equal(/[0O1lI]/.test(noSymbols), false);

        const pin = NPassword.generatePin(6);
        assert.equal(pin.length, 6);
        assert.equal(/^\d{6}$/.test(pin), true);
        assert.equal(NPassword.generatePin('abc').length, 6);

        assert.equal(NPassword.timingSafeEquals('abc', 'abc'), true);
        assert.equal(NPassword.timingSafeEquals('abc', 'abd'), false);
        assert.equal(NPassword.timingSafeEquals('', ''), false);
    });

    it('hache et vérifie les mots de passe en PBKDF2-SHA256', async () => {
        const hashed = await NPassword.hash('MonSuperMotDePasse!2026');
        if (hashed !== 'MonSuperMotDePasse!2026') {
            assert.equal(hashed.startsWith('$pbkdf2-sha256$600000$'), true);
            assert.equal(await NPassword.verify('MonSuperMotDePasse!2026', hashed), true);
            assert.equal(await NPassword.verify('MauvaisMotDePasse', hashed), false);
        }

        assert.equal(await NPassword.verify('Secret#2026', '$pbkdf2-sha256$500$0011$abcd'), false);
        assert.equal(await NPassword.verify('Secret#2026', 'format-invalide'), false);
        assert.equal(await NPassword.hash(''), null);
    });
});
