import { describe, it, assert } from '../index.js';
import { NPass } from '../../index.js';

describe('NPass (utils/NPass.js)', () => {
    it('valide, évalue, calcule l\'entropie et détecte les mots de passe courants', () => {
        assert.equal(NPass.isValid('NLib#2026'), true);
        assert.equal(NPass.isValid('nlib2026'), false);
        assert.equal(NPass.isValid('NLib2026', { requireSpecial: false }), true);
        assert.equal(NPass.isValid('NLib2026', '{"requireSpecial":false}'), true);
        assert.equal(NPass.isValid(123456), false);

        const strong = NPass.evaluate('NLib@2026#Framework!');
        assert.equal(strong.isValid, true);
        assert.equal(strong.level, 'very-strong');
        assert.deepEqual(strong.missingRules, []);
        assert.ok(strong.score >= 85);

        const weak = NPass.evaluate('abc');
        assert.equal(weak.isValid, false);
        assert.deepEqual(weak.missingRules, ['minLength', 'uppercase', 'number', 'special']);

        assert.equal(NPass.calculateEntropy(''), 0);
        assert.ok(NPass.calculateEntropy('Abc123!@#xyz') > 0);
        assert.equal(NPass.isCommon('Azerty123'), true);
        assert.equal(NPass.isCommon('123456'), true);
        assert.equal(NPass.isCommon('k9#Lm2!pQ8@vX4'), false);
    });

    it('génère des mots de passe, des codes PIN et compare en temps constant', () => {
        const generated = NPass.generate(16);
        assert.equal(generated.length, 16);
        assert.equal(NPass.isValid(generated), true);

        const noSymbols = NPass.generate(12, '{"symbols":false,"excludeSimilar":true}');
        assert.equal(noSymbols.length, 12);
        assert.equal(/[0O1lI]/.test(noSymbols), false);

        const pin = NPass.generatePin(6);
        assert.equal(pin.length, 6);
        assert.equal(/^\d{6}$/.test(pin), true);

        assert.equal(NPass.timingSafeEquals('abc', 'abc'), true);
        assert.equal(NPass.timingSafeEquals('abc', 'abd'), false);
        assert.equal(NPass.timingSafeEquals('', ''), false);
    });

    it('hache et vérifie les mots de passe en PBKDF2-SHA256', async () => {
        const hashed = await NPass.hash('MonSuperMotDePasse!2026', { iterations: 1000 });
        if (hashed) {
            assert.equal(hashed.startsWith('$pbkdf2-sha256$1000$'), true);
            assert.equal(await NPass.verify('MonSuperMotDePasse!2026', hashed), true);
            assert.equal(await NPass.verify('MauvaisMotDePasse', hashed), false);
        }

        const fixedSalt = await NPass.hash('Secret#2026', '{"iterations":1000,"saltHex":"00112233445566778899aabbccddeeff"}');
        if (fixedSalt) {
            assert.equal(fixedSalt.includes('$00112233445566778899aabbccddeeff$'), true);
            assert.equal(await NPass.verify('Secret#2026', fixedSalt), true);
        }

        assert.equal(await NPass.verify('Secret#2026', 'format-invalide'), false);
    });
});
