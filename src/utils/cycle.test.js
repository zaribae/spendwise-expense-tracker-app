import {
    formatYMD,
    getCycleRangeByMonth,
    getCycleRangeForDate,
    getCycleStartDate,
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
});
