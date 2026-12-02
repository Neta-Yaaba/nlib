import { describe, it, assert } from '../../../index.js';
import { NDetail, NTag } from '../../../../index.js';
import { NLang } from '../../../../../backend/index.js';

describe('NDetail (dom/components/panels/NDetail.js)', () => {
    it('hérite de NTag, gère titre, valeur et les modes de présentation', () => {
        const detail = new NDetail({
            title: 'Nom',
            value: 'Jean Dupont'
        });

        assert.equal(detail instanceof NTag, true);
        assert.equal(detail.hasClass('n-detail'), true);
        assert.equal(detail.hasClass('n-detail--line'), true);
        assert.equal(detail.getType(), NDetail.TYPES.LINE);
        assert.equal(detail.getTitle(), 'Nom');
        assert.equal(detail.getValue(), 'Jean Dupont');
        assert.equal(detail.getTitleTag().hasClass('n-detail__title'), true);
        assert.equal(detail.getValueTag().hasClass('n-detail__value'), true);

        detail.setType(NDetail.TYPES.LINE_DOUBLE, true);
        assert.equal(detail.getType(), 'line-double');
        assert.equal(detail.isAutoChangeToLineDouble(), true);
        assert.equal(detail.hasClass('n-detail--line-double'), true);
        assert.equal(detail.hasClass('n-detail--auto'), true);
        assert.equal(detail.hasClass('n-detail--line'), false);

        detail.setType(3);
        assert.equal(detail.getType(), 'line-equal');
        assert.equal(detail.hasClass('n-detail--line-equal'), true);
        assert.equal(detail.hasClass('n-detail--auto'), false);

        detail.destroy();
        assert.equal(detail.isDestroyed, true);
    });

    it('supporte la traduction du titre et de la valeur via setTitleTextId / setValueTextId', async () => {
        await NLang.init({
            language: 'fr',
            fallback: 'en',
            languages: {
                fr: { label: 'Statut', active: 'Actif' },
                en: { label: 'Status', active: 'Active' }
            }
        });

        const detail = new NDetail({
            titleTextId: 'label',
            valueTextId: 'active'
        });

        assert.equal(detail.getTitle(), 'Statut');
        assert.equal(detail.getValue(), 'Actif');
        assert.equal(detail.getTitleTextId(), 'label');
        assert.equal(detail.getValueTextId(), 'active');
        assert.equal(detail.getTitleTag().hasClass('n-lang'), true);
        assert.equal(detail.getValueTag().hasClass('n-lang'), true);

        NLang.setLanguage('en');
        detail.applyLanguage();
        assert.equal(detail.getTitle(), 'Status');
        assert.equal(detail.getValue(), 'Active');

        detail.setTitle('Fixe');
        assert.equal(detail.getTitleTextId(), null);
        assert.equal(detail.getTitleTag().hasClass('n-lang'), false);

        detail.destroy();
    });
});
