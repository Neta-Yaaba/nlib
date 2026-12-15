import { describe, it, assert } from '../index.js';
import { NPhone } from '../../index.js';

describe('NPhone (utils/NPhone.js)', () => {
    it('nettoie et valide les numéros (clean, isValid, isE164)', () => {
        assert.equal(NPhone.clean('00226 70-12-34-56'), '+22670123456');
        assert.equal(NPhone.clean('+33 6 12 34 56 78', false), '33612345678');
        assert.equal(NPhone.clean(''), '');
        assert.equal(NPhone.clean(1234567.9), '');

        assert.equal(NPhone.isValid('+226 70 12 34 56'), true);
        assert.equal(NPhone.isValid('70 12 34 56'), true);
        assert.equal(NPhone.isValid('70abc56'), false);
        assert.equal(NPhone.isValid('+226аб70123456'), false);
        assert.equal(NPhone.isValid('++22670123456'), false);
        assert.equal(NPhone.isValid(1234567.9), false);
        assert.equal(NPhone.isValid('70 12 34 56', { requireCountryCode: true }), false);
        assert.equal(NPhone.isValid('+226 70 12 34 56', '{"countryCode":"226","requireCountryCode":true}'), true);
        assert.equal(NPhone.isValid('+999 70 12 34 56', { requireCountryCode: true }), false);
        assert.equal(NPhone.isValid('+33 6 12 34 56 78', { countryCode: '226' }), false);

        assert.equal(NPhone.isE164('+22670123456'), true);
        assert.equal(NPhone.isE164('+226 70 12 34 56'), false);
        assert.equal(NPhone.isE164('22670123456'), false);
        assert.equal(NPhone.isE164('+123456'), true);
    });

    it('normalise et compare (toE164, toNational, equals)', () => {
        assert.equal(NPhone.toE164('70 12 34 56', '226'), '+22670123456');
        assert.equal(NPhone.toE164('06 12 34 56 78', '33'), '+33612345678');
        assert.equal(NPhone.toE164('00221 77 123 45 67'), '+221771234567');
        assert.equal(NPhone.toE164('123'), '');
        assert.equal(NPhone.toE164('70 12 34 56'), '');
        assert.equal(NPhone.toE164('abc22670123456', '226'), '');
        assert.equal(NPhone.toE164('+99970123456'), '');
        assert.equal(NPhone.toE164('70 12 34 56', '999'), '');

        assert.equal(NPhone.toNational('+22670123456', '226'), '70123456');
        assert.equal(NPhone.toNational('+33612345678', '33', '0'), '0612345678');
        assert.equal(NPhone.toNational('abc22670123456', '226'), '');

        assert.equal(NPhone.getCountryCode('+226 70 12 34 56'), '226');
        assert.equal(NPhone.getCountryCode('0033 6 12 34 56 78'), '33');
        assert.equal(NPhone.getCountryCode('+1 212 555 0199'), '1');
        assert.equal(NPhone.getCountryCode('70 12 34 56'), '');
        assert.equal(NPhone.clean(-70123456), '');

        assert.equal(NPhone.equals('00226 70 12 34 56', '+226-70-12-34-56'), true);
        assert.equal(NPhone.equals('70123456', '+226 70 12 34 56', '226'), true);
        assert.equal(NPhone.equals('abc', '+22670123456'), false);
        assert.equal(NPhone.getCountryCode('+226abc70123456'), '');
    });

    it('formate, masque et génère les liens (format, mask, toTelUri, toWhatsAppUrl)', () => {
        assert.equal(NPhone.format('70123456'), '70 12 34 56');
        assert.equal(NPhone.format('+22670123456', { countryCode: '226', separator: ' ' }), '+226 70 12 34 56');
        assert.equal(NPhone.format('70123456', '{"groupSize":4,"separator":"-"}'), '7012-3456');
        assert.equal(NPhone.format('12345678', { groupSize: 1e100 }), '12345678');
        assert.equal(NPhone.format('abc12345678'), '');

        assert.equal(NPhone.mask('+22670123456'), '+226******56');
        assert.equal(NPhone.mask('70123456', '{"visibleStart":2,"visibleEnd":2,"maskChar":"#"}'), '70####56');

        assert.equal(NPhone.toTelUri('+226 70 12 34 56'), 'tel:+22670123456');
        assert.equal(NPhone.toTelUri('+226 70 12 34 56', 'sms'), 'sms:+22670123456');
        assert.equal(NPhone.toTelUri('abc22670123456'), '');
        assert.equal(NPhone.toWhatsAppUrl('+226 70 12 34 56'), 'https://wa.me/22670123456');
        assert.equal(NPhone.toWhatsAppUrl('00226 70 12 34 56'), 'https://wa.me/22670123456');
        assert.equal(NPhone.toWhatsAppUrl('+123456'), '');
        assert.equal(NPhone.toWhatsAppUrl('70 12 34 56'), '');
        assert.equal(NPhone.toWhatsAppUrl('abc22670123456'), '');
        assert.equal(
            NPhone.toWhatsAppUrl('+226 70 12 34 56', 'Bonjour NLib !'),
            'https://wa.me/22670123456?text=Bonjour%20NLib%20!'
        );
        assert.equal(NPhone.toWhatsAppUrl('123'), '');
    });
});
