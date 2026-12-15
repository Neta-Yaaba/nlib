import { describe, it, assert } from '../../../index.js';
import { NButton, NDateTimePanel, NDateTimePicker, NDialog } from '../../../../index.js';

describe('NDateTimePicker (dom/components/frames/NDateTimePicker.js)', () => {
    it('hérite de NDialog, embarque NDateTimePanel et restitue la valeur sur Définir', async () => {
        let chosen = null;
        const picker = NDateTimePicker.create();
        await Promise.resolve();
        picker.setResponseFunction((val) => { chosen = val; })
            .setPickerType('datetime-local')
            .parseAndSetValue('2026-08-15T18:45:00');

        assert.equal(picker instanceof NDialog, true);
        assert.equal(NDateTimePicker.overlay, true);
        assert.equal(picker.hasClass('n-datetimepicker'), true);
        assert.equal(picker.getPanelTag() instanceof NDateTimePanel, true);
        assert.equal(picker.getDefineButtonTag() instanceof NButton, true);
        assert.equal(picker.getCancelButtonTag() instanceof NButton, true);
        assert.equal(picker.getValue(), '2026-08-15T18:45:00');

        let defineEvent = null;
        picker.on('define', (ev) => { defineEvent = ev?.detail ?? ev; });

        picker.getDefineButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(chosen, '2026-08-15T18:45:00');
        assert.equal(defineEvent.value, '2026-08-15T18:45:00');
        assert.equal(picker.isVisible(), false);

        // Activation via onActivate en mode date seule
        picker.show();
        picker.onActivate({
            postData: { type: 'date', value: '2026-12-31' }
        });
        assert.equal(picker.getPanelTag().getType(), NDateTimePanel.TYPES.DATE);
        assert.equal(picker.getValue(), '2026-12-31');

        let cancelled = false;
        picker.on('cancel', () => { cancelled = true; });
        picker.getCancelButtonTag().element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        assert.equal(cancelled, true);
        assert.equal(picker.isVisible(), false);

        assert.deepEqual(NDateTimePicker.canActivate(), { status: 'allow' });
        const created = NDateTimePicker.create({ type: 'time', value: '09:15:00' });
        await Promise.resolve();
        assert.equal(created instanceof NDateTimePicker, true);
        assert.equal(created.getValue(), '09:15:00');

        picker.destroy();
        created.destroy();
    });
});
