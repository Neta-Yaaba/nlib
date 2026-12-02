import { describe, it, assert } from '../../../index.js';
import { NButton, NDateTimePicker, NInputDateTime, NInputText } from '../../../../index.js';

describe('NInputDateTime (dom/components/inputs/NInputDateTime.js)', () => {
    it('hérite de NInputText, gère le bouton calendrier et NDateTimePicker', () => {
        const dt = new NInputDateTime({
            label: 'Rendez-vous',
            value: '2026-09-15T14:30'
        });

        assert.equal(dt instanceof NInputText, true);
        assert.equal(dt.hasClass('n-inputdatetime'), true);
        assert.equal(dt.getInputType(), 'datetime-local');
        assert.equal(dt.getValue(), '2026-09-15T14:30');
        assert.equal(dt.getInputValue(), '2026-09-15T14:30');
        assert.equal(dt.getCalendarButtonTag() instanceof NButton, true);

        // Ouverture autonome du NDateTimePicker au clic et validation
        const picker = dt.onCalendarButtonClick();
        assert.equal(picker instanceof NDateTimePicker, true);
        picker.onActivate({ postData: { type: 'datetime-local', value: '2026-10-20T09:15:00' } });
        picker.onDefineClick();
        assert.equal(dt.getValue(), '2026-10-20T09:15:00');
        assert.equal(dt.getInputValue(), '2026-10-20T09:15');

        picker.destroy();
        dt.destroy();
        assert.equal(dt.isDestroyed, true);
    });
});
