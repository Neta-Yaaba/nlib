import { describe, it, assert } from '../../../index.js';
import { NInput, NInputSelect, NInputSelectDateTime } from '../../../../index.js';

describe('NInputSelectDateTime (dom/components/inputs/NInputSelectDateTime.js)', () => {
    it('hérite de NInput, gère les 6 NInputSelect et les modes date/time/datetime', () => {
        const dt = new NInputSelectDateTime({
            label: 'Rendez-vous',
            inputType: 'datetime',
            value: '2026-09-15 14:30:45'
        });

        assert.equal(dt instanceof NInput, true);
        assert.equal(dt.hasClass('n-inputselectdatetime'), true);
        assert.equal(dt.getInputType(), 'datetime');
        assert.equal(dt.getInputSelectYearTag() instanceof NInputSelect, true);
        assert.equal(dt.getInputSelectMonthTag() instanceof NInputSelect, true);
        assert.equal(dt.getInputSelectDayTag() instanceof NInputSelect, true);
        assert.equal(dt.getInputSelectHourTag() instanceof NInputSelect, true);
        assert.equal(dt.getInputSelectMinuteTag() instanceof NInputSelect, true);
        assert.equal(dt.getInputSelectSecondTag() instanceof NInputSelect, true);

        assert.equal(dt.getValue(), '2026-09-15 14:30:45');
        assert.equal(dt.getInputSelectYearTag().getValue(), '2026');
        assert.equal(dt.getInputSelectMonthTag().getValue(), '09');
        assert.equal(dt.getInputSelectDayTag().getValue(), '15');
        assert.equal(dt.getInputSelectHourTag().getValue(), '14');
        assert.equal(dt.getInputSelectMinuteTag().getValue(), '30');
        assert.equal(dt.getInputSelectSecondTag().getValue(), '45');

        // Mise à jour via un sous-sélecteur => reconstruction de la valeur
        dt.getInputSelectDayTag().setValue('20');
        assert.equal(dt.getValue(), '2026-09-20 14:30:45');

        // Mode date seule
        dt.setInputType('date');
        assert.equal(dt.getInputSelectYearTag().isShow(), true);
        assert.equal(dt.getInputSelectHourTag().isShow(), false);
        assert.equal(dt.buildValue(), '2026-09-20');

        // Mode time seul
        dt.setInputType('time');
        assert.equal(dt.getInputSelectYearTag().isShow(), false);
        assert.equal(dt.getInputSelectHourTag().isShow(), true);
        assert.equal(dt.buildValue(), '14:30:45');

        // Réinitialisation
        dt.reset();
        assert.equal(dt.getValue(), null);
        assert.equal(dt.getInputSelectHourTag().getValue(), null);

        dt.destroy();
        assert.equal(dt.isDestroyed, true);
    });
});
