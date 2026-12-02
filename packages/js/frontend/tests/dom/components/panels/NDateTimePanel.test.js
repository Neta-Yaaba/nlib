import { describe, it, assert } from '../../../index.js';
import { NDateTimePanel, NTag } from '../../../../index.js';

describe('NDateTimePanel (dom/components/panels/NDateTimePanel.js)', () => {
    it('gère les types date, time et datetime ainsi que la sélection de valeurs', () => {
        const panel = new NDateTimePanel({
            type: NDateTimePanel.TYPES.DATETIME,
            value: '2026-05-15 14:30:45'
        });

        assert.equal(panel instanceof NTag, true);
        assert.equal(panel.hasClass('n-datetimepanel'), true);
        assert.equal(panel.hasClass('n-datetimepanel--datetime'), true);
        assert.equal(panel.getDateSectionTag().isShow(), true);
        assert.equal(panel.getTimeSectionTag().isShow(), true);
        assert.equal(panel.getDateValue(), '2026-05-15');
        assert.equal(panel.getTimeValue(), '14:30:45');
        assert.equal(panel.getValue(), '2026-05-15 14:30:45');

        // Bascule en mode date seule
        panel.setType(NDateTimePanel.TYPES.DATE);
        assert.equal(panel.getDateSectionTag().isShow(), true);
        assert.equal(panel.getTimeSectionTag().isShow(), false);
        assert.equal(panel.getValue(), '2026-05-15');

        // Sélection d'un jour et événement dateselect
        let dateEvent = null;
        panel.on('dateselect', (ev) => { dateEvent = ev?.detail ?? ev; });
        panel.onDayClick(20);
        assert.equal(panel.getValue(), '2026-05-20');
        assert.equal(dateEvent.date, '2026-05-20');

        // Bascule en mode heure seule et sélection
        panel.setType(NDateTimePanel.TYPES.TIME);
        assert.equal(panel.getDateSectionTag().isShow(), false);
        assert.equal(panel.getTimeSectionTag().isShow(), true);
        panel.onHourClick(9).onMinuteClick(15).onSecondClick(5);
        assert.equal(panel.getValue(), '09:15:05');

        panel.destroy();
        assert.equal(panel.isDestroyed, true);
    });
});
