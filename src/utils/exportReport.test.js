import {
    buildCycleOptions,
    buildReportSummary,
    filterTransactionsForExport,
    generateCsvContent,
} from './exportReport';

describe('exportReport helpers', () => {
    const cfg = { payday: 25, adjustWeekend: false, overrides: { '2026-12': 23 } };

    test('builds active cycle first, previous cycles in reverse order, and ALL at the end', () => {
        const options = buildCycleOptions(cfg, 4, new Date(2026, 11, 28));
        expect(options).toHaveLength(5);
        expect(options[0].id).toBe('2026-12');
        expect(options[0].startStr).toBe('2026-12-23');
        expect(options[0].endStr).toBe('2027-01-24');
        expect(options[0].label).toContain('Siklus Aktif');

        expect(options[1].id).toBe('2026-11');
        expect(options[1].startStr).toBe('2026-11-25');
        expect(options[1].endStr).toBe('2026-12-22');

        expect(options[4]).toEqual({
            id: 'ALL',
            label: 'Semua Transaksi',
            startStr: null,
            endStr: null,
            fileSlug: 'Semua_Transaksi',
        });
    });

    test('filters transactions strictly within selected cycle and sorts newest-first', () => {
        const options = buildCycleOptions(cfg, 3, new Date(2026, 11, 28));
        const txs = [
            { transactionId: '1', date: '2026-12-22', type: 'expense', amount: 10000, category: 'Food' },
            { transactionId: '2', date: '2026-12-23', type: 'income', amount: 5000000, category: 'Income' },
            { transactionId: '3', date: '2026-12-28', type: 'expense', amount: 25000, category: 'Food' },
            { transactionId: '4', date: '2027-01-25', type: 'expense', amount: 30000, category: 'Food' },
        ];

        const active = filterTransactionsForExport(txs, options[0]);
        expect(active.map((t) => t.transactionId)).toEqual(['3', '2']);

        const all = filterTransactionsForExport(txs, options[options.length - 1]);
        expect(all.map((t) => t.transactionId)).toEqual(['4', '3', '2', '1']);
    });

    test('generates UTF-8 BOM CSV with summary, wallet name, escaped descriptions, and TOTAL row', () => {
        const txs = [
            { transactionId: '1', date: '2026-12-28', type: 'expense', category: 'Food', assetId: 'a1', description: 'Kopi, "Latte"', amount: 25000 },
            { transactionId: '2', date: '2026-12-23', type: 'income', category: 'Income', assetId: 'a1', description: 'Gaji', amount: 1000000 },
        ];
        const assets = [{ assetId: 'a1', name: 'Bank Mandiri' }];
        const csv = generateCsvContent({
            transactions: txs,
            assets,
            periodLabel: '23 Des 2026 – 24 Jan 2027',
            userName: 'Zari',
        });

        expect(csv.startsWith('\uFEFF')).toBe(true);
        expect(csv).toContain('Periode,23 Des 2026 – 24 Jan 2027');
        expect(csv).toContain('Total Pemasukan,1000000');
        expect(csv).toContain('Total Pengeluaran,25000');
        expect(csv).toContain('Sisa / Net,975000');
        expect(csv).toContain('Bank Mandiri');
        expect(csv).toContain('"Kopi, ""Latte"""');
        expect(csv).toContain(',TOTAL,1000000,25000');
    });

    test('computes summary breakdown accurately', () => {
        const summary = buildReportSummary([
            { type: 'income', amount: 1000000 },
            { type: 'expense', amount: 300000, category: 'Food' },
            { type: 'expense', amount: 100000, category: 'Transport' },
        ]);
        expect(summary.income).toBe(1000000);
        expect(summary.expenses).toBe(400000);
        expect(summary.net).toBe(600000);
        expect(summary.savingsRate).toBe(60);
        expect(summary.byCategory[0]).toEqual({ category: 'Food', amount: 300000, pct: 75 });
    });
});
