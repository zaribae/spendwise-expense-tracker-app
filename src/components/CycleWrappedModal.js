import { ChevronLeft, ChevronRight, Copy, Flame, Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatIDR, getCategoryMeta } from '../utils/categories';
import { getCycleRangeByMonth, getCycleRangeForDate, parseCycleConfig } from '../utils/cycle';
import { computeCycleRecap, formatRecapShareText } from '../utils/cycleRecap';
import { useToast } from './Toast';

export default function CycleWrappedModal({ isOpen, onClose, transactions = [], cycleConfig }) {
    const { showToast } = useToast();
    const [offset, setOffset] = useState(0);

    useEffect(() => {
        if (isOpen) setOffset(0);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const cfg = useMemo(() => cycleConfig || parseCycleConfig('1'), [cycleConfig]);

    const { recap, dateLabel } = useMemo(() => {
        const base = getCycleRangeForDate(new Date(), cfg);
        const targetAnchor = new Date(base.year, base.monthIndex + offset, 1);
        const prevAnchor = new Date(base.year, base.monthIndex + offset - 1, 1);

        const currRange = getCycleRangeByMonth(targetAnchor.getFullYear(), targetAnchor.getMonth(), cfg);
        const prevRange = getCycleRangeByMonth(prevAnchor.getFullYear(), prevAnchor.getMonth(), cfg);

        const computed = computeCycleRecap({
            transactions,
            cycleRange: currRange,
            prevCycleRange: prevRange,
        });

        const fmt = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
        const label = `${fmt(currRange.startDate)} – ${fmt(currRange.endDate)} ${currRange.endDate.getFullYear()}`;

        return { recap: computed, dateLabel: label };
    }, [cfg, offset, transactions]);

    if (!isOpen) return null;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(formatRecapShareText(recap, dateLabel));
            showToast('Ringkasan siklus disalin ke clipboard.');
        } catch {
            showToast('Gagal menyalin ringkasan.', 'error');
        }
    };

    const badgeColor =
        recap.badge === 'Super Saver'
            ? 'bg-emerald-400/20 text-emerald-200 border-emerald-300/30'
            : recap.badge === 'Over Budget'
                ? 'bg-orange-400/25 text-orange-200 border-orange-300/30'
                : 'bg-white/15 text-white border-white/20';

    const peakDateLabel = recap.peakDay
        ? new Date(recap.peakDay.date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
        : '-';

    return (
        <div
            className="fixed inset-0 z-50 bg-stone-950/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
            onClick={onClose}
        >
            <div
                className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#161A18] rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Hero Header */}
                <div className="p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white relative overflow-hidden">
                    <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />

                    <div className="flex items-center justify-between gap-2 mb-5 relative z-10">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-emerald-300" />
                            <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                                Cycle Wrapped
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setOffset((o) => o - 1)}
                                aria-label="Previous cycle recap"
                                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setOffset((o) => Math.min(0, o + 1))}
                                disabled={offset === 0}
                                aria-label="Next cycle recap"
                                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 transition-colors"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Close cycle recap"
                                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 ml-1 transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 relative z-10">
                        <div>
                            <p className="text-sm font-medium text-emerald-100/80">{dateLabel}</p>
                            <div className="flex items-baseline gap-3 mt-1">
                                <span className="text-4xl sm:text-5xl font-extrabold tabular-nums">
                                    {recap.savingsRate}%
                                </span>
                                <span className="text-xs font-semibold text-emerald-200/90">Savings Rate</span>
                            </div>
                        </div>
                        <div className="text-right space-y-1.5">
                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${badgeColor}`}>
                                {recap.badge}
                            </span>
                            {recap.savingsRateDelta !== null && (
                                <p className="text-xs font-semibold text-emerald-100/90 tabular-nums">
                                    {recap.savingsRateDelta >= 0 ? '+' : ''}
                                    {recap.savingsRateDelta}% vs siklus lalu
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-black/20 border border-white/10 relative z-10">
                        <div>
                            <p className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Pemasukan</p>
                            <p className="text-xs sm:text-sm font-bold tabular-nums mt-0.5 truncate">{formatIDR(recap.income)}</p>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Pengeluaran</p>
                            <p className="text-xs sm:text-sm font-bold text-orange-200 tabular-nums mt-0.5 truncate">{formatIDR(recap.expenses)}</p>
                        </div>
                        <div>
                            <p className="text-[10px] uppercase tracking-wider text-emerald-200/75 font-semibold">Sisa</p>
                            <p className="text-xs sm:text-sm font-bold text-emerald-200 tabular-nums mt-0.5 truncate">{formatIDR(recap.balance)}</p>
                        </div>
                    </div>
                </div>

                {/* Body Insights */}
                <div className="p-6 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Hari Hemat</p>
                            <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                                {recap.noSpendDays} <span className="text-xs font-semibold text-stone-500">/ {recap.elapsedDays} hr</span>
                            </p>
                        </div>

                        <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 flex items-start justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Hari Terboros</p>
                                <p className="text-base font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                                    {recap.peakDay ? formatIDR(recap.peakDay.amount) : '-'}
                                </p>
                                <p className="text-[11px] text-stone-500 dark:text-stone-400">{peakDateLabel}</p>
                            </div>
                            <Flame className="h-4 w-4 text-[#C85A32] dark:text-[#F08C69] shrink-0" />
                        </div>

                        <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 flex items-start justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Tren Belanja</p>
                                <p className={`text-base font-extrabold tabular-nums mt-1 ${
                                    recap.expenseDeltaPct === null
                                        ? 'text-stone-500'
                                        : recap.expenseDeltaPct <= 0
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-[#C85A32] dark:text-[#F08C69]'
                                }`}>
                                    {recap.expenseDeltaPct === null
                                        ? 'Belum ada pembanding'
                                        : `${recap.expenseDeltaPct > 0 ? '+' : ''}${recap.expenseDeltaPct}%`}
                                </p>
                                <p className="text-[11px] text-stone-500 dark:text-stone-400">vs siklus lalu</p>
                            </div>
                            {recap.expenseDeltaPct !== null && recap.expenseDeltaPct <= 0
                                ? <TrendingDown className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                                : <TrendingUp className="h-4 w-4 text-[#C85A32] dark:text-[#F08C69] shrink-0" />}
                        </div>
                    </div>

                    {/* Top 3 Categories */}
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3">
                            Top Pengeluaran Siklus Ini
                        </h3>
                        {recap.topCategories.length > 0 ? (
                            <div className="space-y-3">
                                {recap.topCategories.map((cat) => {
                                    const meta = getCategoryMeta(cat.category, 'expense');
                                    const Icon = meta.icon;
                                    return (
                                        <div key={cat.category} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-sm">
                                                <div className="flex items-center gap-2.5">
                                                    <div className={`p-1.5 rounded-lg ${meta.bg}`}>
                                                        <Icon className="h-3.5 w-3.5" />
                                                    </div>
                                                    <span className="font-semibold text-stone-900 dark:text-stone-100">{cat.category}</span>
                                                </div>
                                                <span className="font-bold text-stone-800 dark:text-stone-200 tabular-nums text-xs sm:text-sm">
                                                    {formatIDR(cat.total)} <span className="text-stone-400">({cat.percent}%)</span>
                                                </span>
                                            </div>
                                            <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                                                <div className="h-1.5 rounded-full bg-[#C85A32] dark:bg-[#F08C69]" style={{ width: `${cat.percent}%` }} />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-sm text-stone-400 dark:text-stone-500 py-3">Belum ada pengeluaran pada siklus ini.</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-100 text-xs font-semibold transition-colors"
                        >
                            <Copy className="h-3.5 w-3.5" />
                            Salin Ringkasan
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold transition-colors"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
