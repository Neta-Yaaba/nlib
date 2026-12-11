import { describe, it, assert } from '../index.js';
import { NDate } from '../../index.js';

describe('NDate (utils/NDate.js)', () => {
    it('génère la date courante et crée/convertit des dates (now, nowDate, nowTime, timestamp, create, toDate)', () => {
        assert.equal(typeof NDate.now(), 'string');
        assert.equal(NDate.now('YYYY-MM-DD').length, 10);
        assert.equal(NDate.now('YYYY-MM-DD', false).length, 10);
        assert.equal(NDate.nowDate('YYYY-MM-DD').length, 10);
        assert.equal(NDate.nowTime('HH:mm').length, 5);
        assert.equal(typeof NDate.timestamp(), 'number');
        assert.equal(NDate.timestamp(true) < NDate.timestamp(), true);

        const created = NDate.create(2026, 11, 10, 14, 30, 45);
        assert.equal(NDate.toSql(created), '2026-11-10 14:30:45');

        const fromFr = NDate.toDate('10/11/2026');
        assert.equal(NDate.format(fromFr, 'YYYY-MM-DD'), '2026-11-10');
        assert.equal(NDate.toDate('2026-02-31'), null);
        assert.equal(NDate.toDate('2026-11-10 25:99:00'), null);
        assert.equal(NDate.toDate('10/11/2026 24:00:00'), null);
        assert.equal(NDate.toDate(null), null);
    });

    it('valide et compare les dates (isValid, isLeapYear, isWeekend, isWeekday, isToday, isPast, isFuture, equals, isBefore, isAfter, isBetween)', () => {
        assert.equal(NDate.isValid('2026-11-10'), true);
        assert.equal(NDate.isValid('2026-02-31'), false);
        assert.equal(NDate.isLeapYear(2024), true);
        assert.equal(NDate.isLeapYear(2026), false);

        assert.equal(NDate.isWeekend('2026-11-14'), true);
        assert.equal(NDate.isWeekend('2026-11-10'), false);
        assert.equal(NDate.isWeekday('2026-11-10'), true);
        assert.equal(NDate.isWeekday('2026-11-15'), false);

        assert.equal(NDate.isToday(new Date()), true);
        assert.equal(NDate.isToday('2000-01-01'), false);
        assert.equal(NDate.isPast('2020-01-01', '2026-01-01'), true);
        assert.equal(NDate.isFuture('2030-01-01', '2026-01-01'), true);

        const d1 = NDate.create(2026, 5, 15, 14, 30, 0);
        const d2 = NDate.create(2026, 5, 15, 16, 30, 0);
        assert.equal(NDate.equals(d1, d2), false);
        assert.equal(NDate.equals(d1, d2, { ignoreTime: true }), true);
        assert.equal(NDate.equals(d1, d2, '{"ignoreTime":true}'), true);

        assert.equal(NDate.isBefore('2026-11-01', '2026-11-10'), true);
        assert.equal(NDate.isAfter('2026-11-15', '2026-11-10'), true);
        assert.equal(NDate.isBetween('2026-11-10', '2026-11-01', '2026-11-30'), true);
        assert.equal(NDate.isBetween('2026-11-01', '2026-11-01', '2026-11-30', false), false);
    });

    it('extrait les composants (getYear, getMonth, getDay, getDayOfWeek, getHours, getMinutes, getSeconds, daysInMonth)', () => {
        const d = NDate.toDate('2026-11-10 15:30:45');
        assert.equal(NDate.getYear(d), 2026);
        assert.equal(NDate.getMonth(d), 11);
        assert.equal(NDate.getDay(d), 10);
        assert.equal(NDate.getDayOfWeek(d), 2);
        assert.equal(NDate.getDayOfWeek('2026-11-15'), 7);
        assert.equal(NDate.getHours(d), 15);
        assert.equal(NDate.getMinutes(d), 30);
        assert.equal(NDate.getSeconds(d), 45);
        assert.equal(NDate.daysInMonth(2024, 2), 29);
        assert.equal(NDate.daysInMonth('2026-11-10'), 30);
    });

    it('effectue les ajouts, bornes de périodes, écarts, âge et formatage', () => {
        assert.equal(NDate.format(NDate.addYears('2026-11-10', 2), 'YYYY-MM-DD'), '2028-11-10');
        assert.equal(NDate.format(NDate.addMonths('2026-01-31', 1), 'YYYY-MM-DD'), '2026-02-28');
        assert.equal(NDate.format(NDate.addDays('2026-11-10', 10), 'DD/MM/YYYY'), '20/11/2026');
        assert.equal(NDate.toSql(NDate.addHours('2026-11-10 10:00:00', 5)), '2026-11-10 15:00:00');
        assert.equal(NDate.addHours('2026-11-10 10:00:00', '2'), null);
        assert.equal(NDate.toSql(NDate.addMinutes('2026-11-10 14:30:00', 45)), '2026-11-10 15:15:00');
        assert.equal(NDate.addMinutes('2026-11-10 14:30:00', '30'), null);
        assert.equal(NDate.toSql(NDate.addSeconds('2026-11-10 14:00:00', 90)), '2026-11-10 14:01:30');

        assert.equal(NDate.toSql(NDate.startOfDay('2026-11-10 18:45:12')), '2026-11-10 00:00:00');
        assert.equal(NDate.toSql(NDate.endOfDay('2026-11-10 09:15:00')), '2026-11-10 23:59:59');
        assert.equal(NDate.format(NDate.startOfMonth('2026-11-18'), 'YYYY-MM-DD'), '2026-11-01');
        assert.equal(NDate.format(NDate.endOfMonth('2024-02-05'), 'YYYY-MM-DD'), '2024-02-29');
        assert.equal(NDate.format(NDate.startOfYear('2026-07-14'), 'DD/MM/YYYY'), '01/01/2026');
        assert.equal(NDate.format(NDate.endOfYear('2026-03-01'), 'DD/MM/YYYY'), '31/12/2026');

        assert.equal(NDate.diffInSeconds('2026-11-10 14:00:00', '2026-11-10 14:02:30'), 150);
        assert.equal(NDate.diffInMinutes('2026-11-10 14:00:00', '2026-11-10 15:30:00'), 90);
        assert.equal(NDate.diffInHours('2026-11-10 08:00:00', '2026-11-10 20:00:00'), 12);
        assert.equal(NDate.diffInDays('2026-11-01', '2026-11-10'), 9);
        assert.equal(NDate.getAge('1995-12-25', '2026-11-10'), 30);

        assert.equal(NDate.toSql('10/11/2026 14:30:00', false), '2026-11-10');
        assert.equal(NDate.toIso('2026-11-10').startsWith('2026-11-'), true);
        assert.equal(NDate.toIso('invalide'), '');
    });
});
