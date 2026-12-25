import { computeCycleRecap, formatRecapShareText } from './cycleRecap';

describe('computeCycleRecap', () => {
    const cycleRange = {
        startDate: new Date(2026, 11, 23),
        endDate: new Date(2027, 0, 24),
    };
    const prevCycleRange = {
        startDate: new Date(2026, 10, 25),
        endDate: new Date(2026, 11, 22),
    };

    test('computes savings rate, deltas, top categories, peak day, and no-spend days', () => {
        const transactions = [
            { date: '2026-12-23', type: 'income', amount: 10000000, category: 'Income' },
            { date: '2026-12-23', type: 'expense', amount: 1000000, category: 'Housing' },
            { date: '2026-12-25', type: 'expense', amount: 3000000, category: 'Food' },
            { date: '2026-12-25', type: 'expense', amount: 500000, category: 'Transport' },
            // Previous cycle
            { date: '2026-11-25', type: 'income', amount: 10000000, category: 'Income' },
            { date: '2026-11-26', type: 'expense', amount: 7000000, category: 'Food' },
        ];

        const recap = computeCycleRecap({
            transactions,
            cycleRange,
            prevCycleRange,
            today: new Date(2026, 11, 26),
        });

        expect(recap.income).toBe(10000000);
        expect(recap.expenses).toBe(4500000);
        expect(recap.balance).toBe(5500000);
        expect(recap.savingsRate).toBe(55);
        expect(recap.prevSavingsRate).toBe(30);
        expect(recap.savingsRateDelta).toBe(25);
        expect(recap.badge).toBe('Super Saver');
        expect(recap.topCategories[0]).toEqual({ category: 'Food', total: 3000000, percent: 67 });
        expect(recap.peakDay).toEqual({ date: '2026-12-25', amount: 3500000 });
        // Elapsed Dec 23..26 = 4 days; Dec 24 & Dec 26 have 0 expense -> 2 no-spend days
        expect(recap.elapsedDays).toBe(4);
        expect(recap.noSpendDays).toBe(2);

        const share = formatRecapShareText(recap, '23 Des – 24 Jan');
        expect(share).toContain('Super Saver');
        expect(share).toContain('55%');
    });

    test('handles empty transactions cleanly', () => {
        const recap = computeCycleRecap({
            transactions: [],
            cycleRange,
            prevCycleRange,
            today: new Date(2026, 11, 23),
        });

        expect(recap.income).toBe(0);
        expect(recap.expenses).toBe(0);
        expect(recap.savingsRateDelta).toBeNull();
        expect(recap.expenseDeltaPct).toBeNull();
        expect(recap.peakDay).toBeNull();
        expect(recap.topCategories).toEqual([]);
        expect(recap.noSpendDays).toBe(1);
    });
});
