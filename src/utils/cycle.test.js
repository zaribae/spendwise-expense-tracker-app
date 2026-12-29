import {
    formatYMD,
    getBillDueDateInCycle,
    getBillScheduleStatus,
    getCycleRangeByMonth,
    getCycleRangeForDate,
    getCycleStartDate,
    getDaysUntilDate,
    getSafeDailySpend,
    parseCycleConfig,
    serializeCycleConfig,
} from './cycle';

describe('cycle config & date calculations', () => {
    test('parses legacy numeric string and defaults cleanly', () => {
        expect(parseCycleConfig(undefined)).toEqual({ payday: 1, adjustWeekend: false, overrides: {} });
        expect(parseCycleConfig('23')).toEqual({ payday: 23, adjustWeekend: false, overrides: {} });
        expect(parseCycleConfig('{"p":25,"w":1,"o":{"2026-12":23}}')).toEqual({
            payday: 25,
            adjustWeekend: true,
            overrides: { '2026-12': 23 },
        });
    });

    test('serializes legacy integer when simple, compact JSON when flexible', () => {
        expect(serializeCycleConfig({ payday: 25, adjustWeekend: false, overrides: {} })).toBe('25');
        const json = serializeCycleConfig({ payday: 25, adjustWeekend: true, overrides: { '2026-12': 23 } });
        expect(parseCycleConfig(json)).toEqual({
            payday: 25,
            adjustWeekend: true,
            overrides: { '2026-12': 23 },
        });
    });

    test('handles Dec 23 override followed by Jan 25 default seamlessly', () => {
        const cfg = { payday: 25, adjustWeekend: true, overrides: { '2026-12': 23 } };

        const decCycle = getCycleRangeByMonth(2026, 11, cfg);
        expect(formatYMD(decCycle.startDate)).toBe('2026-12-23');
        expect(formatYMD(decCycle.endDate)).toBe('2027-01-24');

        const janCycle = getCycleRangeByMonth(2027, 0, cfg);
        expect(formatYMD(janCycle.startDate)).toBe('2027-01-25');
        expect(formatYMD(janCycle.endDate)).toBe('2027-02-24');

        // Date inside Dec cycle (e.g. Jan 10, 2027) resolves to Dec 2026 cycle
        const activeOnJan10 = getCycleRangeForDate(new Date(2027, 0, 10), cfg);
        expect(activeOnJan10.cycleKey).toBe('2026-12');
    });

    test('shifts Saturday/Sunday payday to Friday when adjustWeekend is true', () => {
        // 2026-10-25 is Sunday -> shifts to Friday 2026-10-23
        const cfg = { payday: 25, adjustWeekend: true, overrides: {} };
        expect(formatYMD(getCycleStartDate(2026, 9, cfg))).toBe('2026-10-23');
    });

    test('clamps payday 31 to February last day', () => {
        const cfg = { payday: 31, adjustWeekend: false, overrides: {} };
        expect(formatYMD(getCycleStartDate(2026, 1, cfg))).toBe('2026-02-28');
    });

    test('resolves bill due date inside active payday cycle across month boundary', () => {
        const decCycle = {
            cycleKey: '2026-12',
            startDate: new Date(2026, 11, 25),
            endDate: new Date(2027, 0, 24),
        };
        const dueJan2 = getBillDueDateInCycle(2, decCycle);
        expect(formatYMD(dueJan2)).toBe('2027-01-02');
        expect(getDaysUntilDate(dueJan2, new Date(2026, 11, 26))).toBe(7);

        const dueDec25 = getBillDueDateInCycle(25, decCycle);
        expect(formatYMD(dueDec25)).toBe('2026-12-25');
        expect(getDaysUntilDate(dueDec25, new Date(2026, 11, 26))).toBe(-1);

        const calCycle = {
            cycleKey: '2026-12',
            startDate: new Date(2026, 11, 1),
            endDate: new Date(2026, 11, 31),
        };
        expect(formatYMD(getBillDueDateInCycle(2, calCycle))).toBe('2026-12-02');

        const febCycle = {
            cycleKey: '2026-02',
            startDate: new Date(2026, 1, 25),
            endDate: new Date(2026, 2, 24),
        };
        expect(formatYMD(getBillDueDateInCycle(31, febCycle))).toBe('2026-02-28');

        const shortenedCycle = {
            cycleKey: '2026-12',
            startDate: new Date(2026, 11, 25),
            endDate: new Date(2027, 0, 22),
        };
        expect(formatYMD(getBillDueDateInCycle(24, shortenedCycle))).toBe('2027-01-22');
    });

    test('computes multi-month bill schedule status accurately', () => {
        const decCycle = {
            cycleKey: '2026-12',
            startDate: new Date(2026, 11, 23),
            endDate: new Date(2027, 0, 24),
        };
        const today = new Date(2026, 11, 30);

        const monthly = getBillScheduleStatus({ dueDay: 2, lastPaidMonth: '' }, decCycle, today);
        expect(monthly.isDueThisCycle).toBe(true);
        expect(formatYMD(monthly.dueDate)).toBe('2027-01-02');
        expect(monthly.diffDays).toBe(3);

        const futureQuarterly = getBillScheduleStatus(
            { dueDay: 2, intervalMonths: 3, nextDueMonth: '2027-03', lastPaidMonth: '2026-12' },
            decCycle,
            today
        );
        expect(futureQuarterly.isDueThisCycle).toBe(false);
        expect(formatYMD(futureQuarterly.dueDate)).toBe('2027-03-02');
        expect(futureQuarterly.isPaidThisCycle).toBe(true);

        const dueQuarterly = getBillScheduleStatus(
            { dueDay: 2, intervalMonths: 3, nextDueMonth: '2027-01', lastPaidMonth: '' },
            decCycle,
            today
        );
        expect(dueQuarterly.isDueThisCycle).toBe(true);
        expect(formatYMD(dueQuarterly.dueDate)).toBe('2027-01-02');
        expect(dueQuarterly.diffDays).toBe(3);
    });

    test('computes safe daily spend based on remaining days in cycle', () => {
        const endDate = new Date(2027, 0, 24);
        const res = getSafeDailySpend(2500000, endDate, new Date(2026, 11, 30));
        expect(res.daysRemaining).toBe(26);
        expect(res.dailyAmount).toBe(Math.floor(2500000 / 26));

        const lastDay = getSafeDailySpend(100000, endDate, endDate);
        expect(lastDay.daysRemaining).toBe(1);
        expect(lastDay.dailyAmount).toBe(100000);

        const negative = getSafeDailySpend(-50000, endDate, new Date(2026, 11, 30));
        expect(negative.dailyAmount).toBe(0);
    });
});
