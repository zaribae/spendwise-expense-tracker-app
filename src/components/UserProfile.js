// src/components/UserProfile.js
import { post } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { CalendarClock, Download, FileSpreadsheet, Plus, Send, Trash2, User } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { getCycleRangeForDate, parseCycleConfig, toMonthKey } from '../utils/cycle';
import {
    buildCycleOptions,
    downloadCsvReport,
    downloadExcelReport,
    filterTransactionsForExport,
} from '../utils/exportReport';

export default function UserProfile({ user, cycleConfig, transactions = [], assets = [], onUpdateSettings }) {
    const initialConfig = useMemo(
        () => cycleConfig || parseCycleConfig(user['custom:payday']),
        [cycleConfig, user]
    );

    const [payday, setPayday] = useState(String(initialConfig.payday));
    const [adjustWeekend, setAdjustWeekend] = useState(initialConfig.adjustWeekend);
    const [overrides, setOverrides] = useState(initialConfig.overrides);
    const [overrideMonth, setOverrideMonth] = useState(() => {
        const now = new Date();
        return toMonthKey(now.getFullYear(), now.getMonth());
    });
    const [overrideDay, setOverrideDay] = useState('');
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        setPayday(String(initialConfig.payday));
        setAdjustWeekend(initialConfig.adjustWeekend);
        setOverrides(initialConfig.overrides);
    }, [initialConfig]);

    const draftConfig = useMemo(() => ({
        payday: parseInt(payday, 10) || 1,
        adjustWeekend,
        overrides,
    }), [payday, adjustWeekend, overrides]);

    const { startDate: cycleStartDate, endDate: cycleEndDate } = useMemo(
        () => getCycleRangeForDate(new Date(), draftConfig),
        [draftConfig]
    );

    const cycleOptions = useMemo(() => buildCycleOptions(draftConfig, 12), [draftConfig]);
    const [selectedCycleId, setSelectedCycleId] = useState(() => cycleOptions[0]?.id || 'ALL');

    useEffect(() => {
        if (!cycleOptions.some((o) => o.id === selectedCycleId)) {
            setSelectedCycleId(cycleOptions[0]?.id || 'ALL');
        }
    }, [cycleOptions, selectedCycleId]);

    const selectedCycleOption = useMemo(
        () => cycleOptions.find((o) => o.id === selectedCycleId) || cycleOptions[0],
        [cycleOptions, selectedCycleId]
    );

    const exportTransactions = useMemo(
        () => filterTransactionsForExport(transactions, selectedCycleOption),
        [transactions, selectedCycleOption]
    );

    const handleExport = async (format) => {
        if (exportTransactions.length === 0) return;
        setIsExporting(true);
        try {
            const payload = {
                transactions: exportTransactions,
                assets,
                periodLabel: selectedCycleOption?.label || 'Semua Transaksi',
                userName: user?.name || '',
                fileName: `DompetHub_${selectedCycleOption?.fileSlug || 'Laporan'}.${format}`,
            };
            if (format === 'xlsx') {
                await downloadExcelReport(payload);
            } else {
                downloadCsvReport(payload);
            }
            Swal.fire('Berhasil!', `Laporan ${format.toUpperCase()} (${exportTransactions.length} transaksi) berhasil diunduh.`, 'success');
        } catch (error) {
            console.error('Export Error:', error);
            Swal.fire('Error', 'Gagal mengekspor data. Silakan coba lagi.', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    const handleConnectTelegram = async () => {
        try {
            const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
            const response = await post({
                apiName: 'ExpenseTrackerAPI',
                path: '/telegram/generate-code',
                options: { headers: { Authorization: authToken } }
            }).response;

            const data = await response.body.json();

            Swal.fire({
                title: 'Connect Telegram',
                html: `
                <p>Send this command to our Telegram Bot:</p>
                <h2 style="font-size: 2em; font-weight: bold; margin: 10px 0;">/start ${data.code}</h2>
                <a href="https://t.me/dompethub_bot" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #047857; color: white; padding: 10px 20px; border-radius: 10px; text-decoration: none; font-weight: bold;">
                    Open Telegram App
                </a>
            `,
                icon: 'info'
            });
        } catch (e) {
            console.error(e);
            Swal.fire('Error', 'Could not generate code', 'error');
        }
    };

    const formatDate = (date) => {
        return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleAddOverride = () => {
        const day = parseInt(overrideDay, 10);
        if (!overrideMonth || Number.isNaN(day) || day < 1 || day > 31) return;
        setOverrides((prev) => ({ ...prev, [overrideMonth]: day }));
        setOverrideDay('');
    };

    const handleRemoveOverride = (monthKey) => {
        setOverrides((prev) => {
            const next = { ...prev };
            delete next[monthKey];
            return next;
        });
    };

    const handleSaveSettings = () => {
        const pendingDay = parseInt(overrideDay, 10);
        if (overrideMonth && !Number.isNaN(pendingDay) && pendingDay >= 1 && pendingDay <= 31) {
            const mergedOverrides = { ...overrides, [overrideMonth]: pendingDay };
            setOverrides(mergedOverrides);
            setOverrideDay('');
            onUpdateSettings({ ...draftConfig, overrides: mergedOverrides });
            return;
        }
        onUpdateSettings(draftConfig);
    };

    const sortedOverrides = Object.entries(overrides).sort((a, b) => b[0].localeCompare(a[0]));

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start animate-fade-in">
            <div className="space-y-6">
                <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                    <div className="flex items-center gap-3 mb-5">
                        <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                            <User className="h-5 w-5" />
                        </div>
                        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">User Profile</h2>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Full Name</label>
                            <p className="mt-1 text-base font-semibold text-stone-900 dark:text-stone-100">{user.name}</p>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Email</label>
                            <p className="mt-1 text-base font-medium text-stone-700 dark:text-stone-300">{user.email}</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                            <Send className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Telegram Bot</h2>
                        </div>
                    </div>
                    <p className="text-sm text-stone-500 dark:text-stone-400 mb-5">
                        Connect your account to log expenses and ask your AI Advisor directly via Telegram chat.
                    </p>
                    <button
                        type="button"
                        onClick={handleConnectTelegram}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white text-sm font-semibold transition-colors shadow-sm"
                    >
                        <Send className="h-4 w-4" />
                        Connect Telegram
                    </button>
                </div>
            </div>

            <div className="space-y-6">
                <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 space-y-5">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <CalendarClock className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Financial Settings</h2>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                            Siklus aktif: <span className="font-semibold text-emerald-700 dark:text-emerald-400">{formatDate(cycleStartDate)} – {formatDate(cycleEndDate)}</span>
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="text-sm font-medium text-stone-700 dark:text-stone-300">Tanggal Gajian Default:</label>
                    <input
                        type="number"
                        min="1"
                        max="31"
                        value={payday}
                        onChange={e => setPayday(e.target.value)}
                        className="w-20 p-2 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                </div>

                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                    <input
                        type="checkbox"
                        checked={adjustWeekend}
                        onChange={(e) => setAdjustWeekend(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-emerald-700 rounded"
                    />
                    <span className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                        <strong className="block text-stone-900 dark:text-stone-100">Majukan ke Jumat jika jatuh di Sabtu/Minggu</strong>
                        Otomatis geser tanggal gajian ke hari Jumat sebelumnya saat akhir pekan.
                    </span>
                </label>

                <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                        Override Bulan Tertentu
                    </p>
                    <div className="flex items-center gap-2">
                        <input
                            type="month"
                            value={overrideMonth}
                            onChange={(e) => setOverrideMonth(e.target.value)}
                            className="flex-1 p-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                        />
                        <input
                            type="number"
                            min="1"
                            max="31"
                            placeholder="Tgl"
                            value={overrideDay}
                            onChange={(e) => setOverrideDay(e.target.value)}
                            className="w-16 p-2 text-xs border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                        />
                        <button
                            type="button"
                            onClick={handleAddOverride}
                            aria-label="Add cycle override"
                            className="p-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800"
                        >
                            <Plus className="h-4 w-4" />
                        </button>
                    </div>

                    {sortedOverrides.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {sortedOverrides.map(([monthKey, day]) => (
                                <span
                                    key={monthKey}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 tabular-nums"
                                >
                                    {monthKey}: Tgl {day}
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveOverride(monthKey)}
                                        aria-label={`Remove override ${monthKey}`}
                                        className="text-emerald-700/70 hover:text-red-600"
                                    >
                                        <Trash2 className="h-3 w-3" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                <button
                    type="button"
                    onClick={handleSaveSettings}
                    className="w-full px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
                >
                    Simpan Pengaturan Siklus
                </button>
            </div>

            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 space-y-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                        <Download className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Export Transactions</h2>
                        <p className="text-xs text-stone-400 dark:text-stone-500">
                            Unduh laporan keuangan per siklus dalam format Excel (.xlsx) atau CSV.
                        </p>
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
                        Pilih Periode Siklus
                    </label>
                    <select
                        value={selectedCycleId}
                        onChange={(e) => setSelectedCycleId(e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-sm font-medium text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                    >
                        {cycleOptions.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                    <p className="text-xs text-stone-400 dark:text-stone-500 mt-1.5 tabular-nums">
                        {exportTransactions.length} transaksi ditemukan pada periode ini
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                        type="button"
                        onClick={() => handleExport('xlsx')}
                        disabled={isExporting || exportTransactions.length === 0}
                        className="px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all inline-flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-45"
                    >
                        <FileSpreadsheet className="h-4 w-4" />
                        {isExporting ? 'Menyiapkan...' : 'Excel (.xlsx)'}
                    </button>
                    <button
                        type="button"
                        onClick={() => handleExport('csv')}
                        disabled={isExporting || exportTransactions.length === 0}
                        className="px-4 py-2.5 rounded-xl font-semibold text-sm transition-all inline-flex items-center justify-center gap-2 border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#0E1110] text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-45"
                    >
                        <Download className="h-4 w-4" />
                        CSV (.csv)
                    </button>
                </div>
            </div>
            </div>
        </div>
    );
}
