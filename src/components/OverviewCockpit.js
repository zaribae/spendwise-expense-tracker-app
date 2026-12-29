import { ArrowDownLeft, ArrowRight, ArrowUpRight, PieChart, Sparkles, Wallet } from 'lucide-react';
import { useMemo } from 'react';
import { formatIDR } from '../utils/categories';
import { formatYMD, getBillScheduleStatus, getCycleRangeForDate, getSafeDailySpend, parseCycleConfig } from '../utils/cycle';

export default function OverviewCockpit({
    stats,
    assets = [],
    budgets = [],
    transactions = [],
    bills = [],
    cycleConfig,
    onOpenQuickAdd,
    onOpenRecap,
    onNavigate,
}) {
    const summary = stats?.currentCycleSummary;
    const totalNetWorth = useMemo(
        () => assets.reduce((sum, a) => sum + Number(a.amount || 0), 0),
        [assets]
    );
    const topWallets = useMemo(
        () => [...assets].sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0)).slice(0, 3),
        [assets]
    );

    const budgetWatchlist = useMemo(() => {
        const cfg = cycleConfig || parseCycleConfig('1');
        const { startDate, endDate, cycleKey } = getCycleRangeForDate(new Date(), cfg);
        const startStr = formatYMD(startDate);
        const endStr = formatYMD(endDate);
        const spentByCategory = {};

        transactions
            .filter((t) => t.type === 'expense' && t.date >= startStr && t.date <= endStr)
            .forEach((t) => {
                spentByCategory[t.category] = (spentByCategory[t.category] || 0) + t.amount;
            });

        return budgets
            .filter((b) => b.monthCategory?.startsWith(`${cycleKey}-`) && b.amount > 0)
            .map((b) => {
                const category = b.category || b.monthCategory.slice(8);
                const spent = spentByCategory[category] || 0;
                const percent = Math.round((spent / b.amount) * 100);
                return { category, spent, limit: b.amount, percent };
            })
            .sort((a, b) => b.percent - a.percent)
            .slice(0, 3);
    }, [budgets, transactions, cycleConfig]);

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString + 'T00:00:00Z');
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    };

    const income = summary?.income || 0;
    const expenses = summary?.expenses || 0;
    const balance = summary?.balance ?? (income - expenses);
    const savingsRate = income > 0 ? Math.max(0, Math.round(((income - expenses) / income) * 100)) : 0;

    const activeCycleRange = useMemo(
        () => getCycleRangeForDate(new Date(), cycleConfig || parseCycleConfig('1')),
        [cycleConfig]
    );

    const unpaidBillsTotal = useMemo(() => {
        const now = new Date();
        return bills
            .filter((b) => {
                if (!b.isActive) return false;
                const status = getBillScheduleStatus(b, activeCycleRange, now);
                return status.isDueThisCycle && !status.isPaidThisCycle;
            })
            .reduce((s, b) => s + Number(b.amount || 0), 0);
    }, [bills, activeCycleRange]);
    const freeCash = balance - unpaidBillsTotal;
    const { daysRemaining, dailyAmount: safeDailySpend } = getSafeDailySpend(freeCash, activeCycleRange.endDate);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hero Balance & AI Quick-Entry Card */}
            <div className="lg:col-span-7 rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white shadow-lg flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />

                <div className="flex flex-wrap items-center justify-between gap-2 mb-6 relative z-10">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                            Sisa Siklus Ini
                        </p>
                        {summary && (
                            <p className="text-xs text-emerald-100/70 mt-0.5">
                                {formatDate(summary.startDate)} – {formatDate(summary.endDate)}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 border border-white/15 text-emerald-100">
                            Savings Rate: <span className="tabular-nums font-bold">{savingsRate}%</span>
                        </span>
                        {onOpenRecap && (
                            <button
                                type="button"
                                onClick={onOpenRecap}
                                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/20 hover:bg-white/30 border border-white/20 text-white transition-colors"
                            >
                                <Sparkles className="h-3 w-3" />
                                Recap
                            </button>
                        )}
                    </div>
                </div>

                <div className="mb-6 relative z-10">
                    <h2 className={`text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight tabular-nums ${balance < 0 ? 'text-orange-300' : 'text-white'}`}>
                        {formatIDR(balance)}
                    </h2>
                    {unpaidBillsTotal > 0 && (
                        <p className="text-xs text-emerald-100/80 mt-2 tabular-nums">
                            Dana Bebas setelah tagihan rutin ({formatIDR(unpaidBillsTotal)}):{' '}
                            <strong className={freeCash >= 0 ? 'text-emerald-200' : 'text-orange-300'}>{formatIDR(freeCash)}</strong>
                        </p>
                    )}
                    <p className="text-xs text-emerald-100/75 mt-1.5 tabular-nums">
                        {safeDailySpend > 0 ? (
                            <>
                                Aman belanja: <strong className="text-white">{formatIDR(safeDailySpend)}/hari</strong> &bull; {daysRemaining} hari tersisa
                            </>
                        ) : (
                            <>{daysRemaining} hari menuju gajian berikutnya</>
                        )}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-6 p-3.5 rounded-2xl bg-black/20 border border-white/10 relative z-10">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-emerald-400/15 text-emerald-300">
                            <ArrowDownLeft className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Income</p>
                            <p className="text-sm sm:text-base font-bold tabular-nums truncate">{formatIDR(income)}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-orange-400/15 text-orange-300">
                            <ArrowUpRight className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Expenses</p>
                            <p className="text-sm sm:text-base font-bold tabular-nums truncate">{formatIDR(expenses)}</p>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onOpenQuickAdd}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-sm transition-all shadow-sm relative z-10 group"
                >
                    <span className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-emerald-700" />
                        Catat Transaksi AI (contoh: &ldquo;beli kopi 15k&rdquo;)
                    </span>
                    <span className="flex items-center gap-2">
                        <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold rounded bg-stone-100 text-stone-500">
                            Ctrl+K
                        </kbd>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                </button>
            </div>

            {/* Right Bento Stack: Wallets + Budget Watchlist */}
            <div className="lg:col-span-5 flex flex-col gap-5">
                {/* Wallets & Net Worth */}
                <div className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <Wallet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">Dompet &amp; Net Worth</h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigate('assets')}
                            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                            Lihat Semua
                        </button>
                    </div>

                    <p className="text-2xl font-extrabold text-stone-900 dark:text-stone-50 tabular-nums mb-3">
                        {formatIDR(totalNetWorth)}
                    </p>

                    {topWallets.length > 0 ? (
                        <div className="space-y-2">
                            {topWallets.map((asset) => (
                                <div key={asset.assetId} className="flex items-center justify-between text-xs py-1.5 border-t border-stone-100 dark:border-stone-800/80">
                                    <span className="font-medium text-stone-600 dark:text-stone-300 truncate pr-2">
                                        {asset.name} <span className="text-stone-400 dark:text-stone-500">({asset.category})</span>
                                    </span>
                                    <span className="font-bold text-stone-900 dark:text-stone-100 tabular-nums shrink-0">
                                        {formatIDR(asset.amount)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-stone-400 dark:text-stone-500">Belum ada aset terdaftar.</p>
                    )}
                </div>

                {/* Budget Watchlist */}
                <div className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex-1 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <PieChart className="h-4 w-4 text-[#C85A32] dark:text-[#F08C69]" />
                            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">Budget Watchlist</h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => onNavigate('budget')}
                            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                            Kelola Budget
                        </button>
                    </div>

                    {budgetWatchlist.length > 0 ? (
                        <div className="space-y-3">
                            {budgetWatchlist.map((b) => {
                                const barColor = b.percent >= 100
                                    ? 'bg-[#C85A32] dark:bg-[#F08C69]'
                                    : b.percent > 75
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-600 dark:bg-emerald-500';
                                return (
                                    <div key={b.category} className="space-y-1">
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="font-semibold text-stone-700 dark:text-stone-200">{b.category}</span>
                                            <span className="tabular-nums font-bold text-stone-600 dark:text-stone-300">{b.percent}%</span>
                                        </div>
                                        <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                                            <div className={`${barColor} h-1.5 rounded-full`} style={{ width: `${Math.min(b.percent, 100)}%` }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-xs text-stone-400 dark:text-stone-500">
                            Belum ada limit budget untuk siklus ini. Atur di menu Budgeting.
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}
