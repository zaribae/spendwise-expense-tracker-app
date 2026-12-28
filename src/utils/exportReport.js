import { formatYMD, getCycleRangeByMonth, getCycleRangeForDate, parseCycleConfig } from './cycle';

const ID_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const formatShortId = (date, includeYear = false) => {
    const base = `${date.getDate()} ${ID_MONTHS[date.getMonth()]}`;
    return includeYear ? `${base} ${date.getFullYear()}` : base;
};

export function buildCycleOptions(cycleConfig, count = 12, now = new Date()) {
    const cfg = cycleConfig || parseCycleConfig('1');
    const active = getCycleRangeForDate(now, cfg);
    const options = [];

    for (let i = 0; i < count; i += 1) {
        const ref = new Date(active.year, active.monthIndex - i, 1);
        const range = getCycleRangeByMonth(ref.getFullYear(), ref.getMonth(), cfg);
        const rangeText = `${formatShortId(range.startDate)} – ${formatShortId(range.endDate, true)}`;
        options.push({
            id: range.cycleKey,
            label: i === 0 ? `Siklus Aktif (${rangeText})` : rangeText,
            startStr: formatYMD(range.startDate),
            endStr: formatYMD(range.endDate),
            fileSlug: range.cycleKey,
        });
    }

    options.push({
        id: 'ALL',
        label: 'Semua Transaksi',
        startStr: null,
        endStr: null,
        fileSlug: 'Semua_Transaksi',
    });

    return options;
}

export function filterTransactionsForExport(transactions = [], option) {
    const filtered = !option || option.id === 'ALL'
        ? [...transactions]
        : transactions.filter((t) => t.date >= option.startStr && t.date <= option.endStr);

    return filtered.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function buildReportSummary(transactions = []) {
    let income = 0;
    let expenses = 0;
    const catMap = {};

    transactions.forEach((t) => {
        const amt = Number(t.amount || 0);
        if (t.type === 'income') {
            income += amt;
        } else {
            expenses += amt;
            const cat = t.category || 'Other';
            catMap[cat] = (catMap[cat] || 0) + amt;
        }
    });

    const net = income - expenses;
    const savingsRate = income > 0 ? Math.max(0, Math.round((net / income) * 100)) : 0;
    const byCategory = Object.entries(catMap)
        .map(([category, amount]) => ({
            category,
            amount,
            pct: expenses > 0 ? Math.round((amount / expenses) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

    return { income, expenses, net, savingsRate, txCount: transactions.length, byCategory };
}

const escapeCsv = (val) => {
    const str = String(val ?? '');
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const resolveAssetMap = (assets = []) => {
    const map = {};
    assets.forEach((a) => {
        if (a?.assetId) map[a.assetId] = a.name;
    });
    return map;
};

export function generateCsvContent({ transactions = [], assets = [], periodLabel = '', userName = '' }) {
    const assetMap = resolveAssetMap(assets);
    const summary = buildReportSummary(transactions);
    const exportedAt = formatYMD(new Date());

    const rows = [
        ['Laporan Keuangan DompetHub'],
        ['Nama', userName || '-'],
        ['Periode', periodLabel || '-'],
        ['Tanggal Export', exportedAt],
        ['Total Pemasukan', summary.income],
        ['Total Pengeluaran', summary.expenses],
        ['Sisa / Net', summary.net],
        ['Savings Rate', `${summary.savingsRate}%`],
        [],
        ['No', 'Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Deskripsi', 'Pemasukan (Rp)', 'Pengeluaran (Rp)'],
        ...transactions.map((t, idx) => {
            const isIncome = t.type === 'income';
            const amt = Number(t.amount || 0);
            return [
                idx + 1,
                t.date || '-',
                isIncome ? 'Pemasukan' : 'Pengeluaran',
                t.category || '-',
                assetMap[t.assetId] || '-',
                t.description || '-',
                isIncome ? amt : 0,
                isIncome ? 0 : amt,
            ];
        }),
        ['', '', '', '', '', 'TOTAL', summary.income, summary.expenses],
    ];

    return `\uFEFF${rows.map((r) => r.map(escapeCsv).join(',')).join('\r\n')}`;
}

export function downloadCsvReport({ transactions = [], assets = [], periodLabel, userName, fileName }) {
    const csv = generateCsvContent({ transactions, assets, periodLabel, userName });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'DompetHub_Laporan.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

const THIN_BORDER = {
    top: { style: 'thin', color: { rgb: 'E7E5E4' } },
    bottom: { style: 'thin', color: { rgb: 'E7E5E4' } },
    left: { style: 'thin', color: { rgb: 'E7E5E4' } },
    right: { style: 'thin', color: { rgb: 'E7E5E4' } },
};
const IDR_FMT = '"Rp"#,##0';

const styleCell = (ws, r, c, style) => {
    // eslint-disable-next-line no-use-before-define
    const ref = XLSX_ENCODE_CELL({ r, c });
    if (ws[ref]) ws[ref].s = style;
};

let XLSX_ENCODE_CELL = null;

export async function downloadExcelReport({ transactions = [], assets = [], periodLabel = '', userName = '', fileName }) {
    const mod = await import('xlsx-js-style');
    const XLSX = mod.default || mod;
    XLSX_ENCODE_CELL = XLSX.utils.encode_cell;

    const assetMap = resolveAssetMap(assets);
    const summary = buildReportSummary(transactions);

    const bannerStyle = {
        font: { bold: true, sz: 14, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '0F5132' } },
        alignment: { vertical: 'center', horizontal: 'left' },
    };
    const headerStyle = {
        font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '0F5132' } },
        border: THIN_BORDER,
        alignment: { vertical: 'center', horizontal: 'center' },
    };
    const labelStyle = {
        font: { bold: true, sz: 10, color: { rgb: '44403C' } },
        fill: { fgColor: { rgb: 'F5F5F4' } },
        border: THIN_BORDER,
    };

    // Sheet 1: Ringkasan Siklus
    const summaryRows = [
        ['LAPORAN KEUANGAN DOMPETHUB', '', ''],
        ['Nama', userName || '-', ''],
        ['Periode', periodLabel || '-', ''],
        ['Tanggal Export', formatYMD(new Date()), ''],
        ['Total Transaksi', summary.txCount, ''],
        [],
        ['RINGKASAN KEUANGAN', 'Nominal', 'Keterangan'],
        ['Total Pemasukan', summary.income, ''],
        ['Total Pengeluaran', summary.expenses, ''],
        ['Sisa / Net', summary.net, `Savings Rate ${summary.savingsRate}%`],
        [],
        ['BREAKDOWN PENGELUARAN', 'Total (Rp)', 'Porsi'],
        ...summary.byCategory.map((c) => [c.category, c.amount, `${c.pct}%`]),
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
    wsSummary['!cols'] = [{ wch: 28 }, { wch: 22 }, { wch: 20 }];
    wsSummary['!rows'] = [{ hpt: 28 }];

    for (let c = 0; c < 3; c += 1) {
        styleCell(wsSummary, 0, c, bannerStyle);
        styleCell(wsSummary, 6, c, headerStyle);
        styleCell(wsSummary, 11, c, headerStyle);
    }
    [1, 2, 3, 4].forEach((r) => {
        styleCell(wsSummary, r, 0, labelStyle);
        styleCell(wsSummary, r, 1, { border: THIN_BORDER });
    });
    [7, 8, 9].forEach((r) => {
        styleCell(wsSummary, r, 0, labelStyle);
        styleCell(wsSummary, r, 1, {
            numFmt: IDR_FMT,
            font: { bold: true, color: { rgb: r === 8 ? 'C85A32' : '0F5132' } },
            border: THIN_BORDER,
        });
        styleCell(wsSummary, r, 2, { border: THIN_BORDER, alignment: { horizontal: 'center' } });
    });
    summary.byCategory.forEach((_, idx) => {
        const r = 12 + idx;
        const bg = idx % 2 === 0 ? 'FFFFFF' : 'F8F7F4';
        styleCell(wsSummary, r, 0, { fill: { fgColor: { rgb: bg } }, border: THIN_BORDER });
        styleCell(wsSummary, r, 1, { fill: { fgColor: { rgb: bg } }, border: THIN_BORDER, numFmt: IDR_FMT });
        styleCell(wsSummary, r, 2, { fill: { fgColor: { rgb: bg } }, border: THIN_BORDER, alignment: { horizontal: 'center' } });
    });

    // Sheet 2: Detail Transaksi
    const txHeaders = ['No', 'Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Deskripsi', 'Pemasukan (Rp)', 'Pengeluaran (Rp)'];
    const txRows = [
        txHeaders,
        ...transactions.map((t, idx) => {
            const isIncome = t.type === 'income';
            const amt = Number(t.amount || 0);
            return [
                idx + 1,
                t.date || '-',
                isIncome ? 'Pemasukan' : 'Pengeluaran',
                t.category || '-',
                assetMap[t.assetId] || '-',
                t.description || '-',
                isIncome ? amt : 0,
                isIncome ? 0 : amt,
            ];
        }),
        ['', '', '', '', '', 'TOTAL', summary.income, summary.expenses],
    ];

    const wsTx = XLSX.utils.aoa_to_sheet(txRows);
    wsTx['!cols'] = [
        { wch: 6 },
        { wch: 13 },
        { wch: 14 },
        { wch: 16 },
        { wch: 18 },
        { wch: 36 },
        { wch: 18 },
        { wch: 18 },
    ];

    for (let c = 0; c < txHeaders.length; c += 1) {
        styleCell(wsTx, 0, c, headerStyle);
    }
    transactions.forEach((t, idx) => {
        const r = idx + 1;
        const bg = idx % 2 === 0 ? 'FFFFFF' : 'F8F7F4';
        const isIncome = t.type === 'income';
        for (let c = 0; c < txHeaders.length; c += 1) {
            const cellStyle = { fill: { fgColor: { rgb: bg } }, border: THIN_BORDER };
            if (c === 0 || c === 1 || c === 2) cellStyle.alignment = { horizontal: 'center' };
            if (c === 2) cellStyle.font = { bold: true, color: { rgb: isIncome ? '0F5132' : 'C85A32' } };
            if (c === 6 || c === 7) {
                cellStyle.numFmt = IDR_FMT;
                cellStyle.font = { color: { rgb: c === 6 && isIncome ? '0F5132' : (c === 7 && !isIncome ? 'C85A32' : 'A8A29E') } };
            }
            styleCell(wsTx, r, c, cellStyle);
        }
    });

    const totalRowIdx = transactions.length + 1;
    for (let c = 0; c < txHeaders.length; c += 1) {
        const s = {
            font: { bold: true, color: { rgb: '1C1917' } },
            fill: { fgColor: { rgb: 'ECFDF5' } },
            border: THIN_BORDER,
        };
        if (c === 6 || c === 7) s.numFmt = IDR_FMT;
        styleCell(wsTx, totalRowIdx, c, s);
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan Siklus');
    XLSX.utils.book_append_sheet(wb, wsTx, 'Detail Transaksi');
    XLSX.writeFile(wb, fileName || 'DompetHub_Laporan.xlsx');
}
