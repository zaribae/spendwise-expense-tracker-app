// src/components/CalendarView.js
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Flame, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatIDR, getCategoryMeta } from '../utils/categories';

const formatIDRShort = (value) => {
    if (value >= 1000000) return `Rp${(value / 1000000).toFixed(1).replace('.0', '')}jt`;
    if (value >= 1000) return `Rp${Math.round(value / 1000)}k`;
    return `Rp${value}`;
};

const formatMobileShort = (value) => {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1).replace('.0', '')}jt`;
    if (value >= 1000) return `${Math.round(value / 1000)}k`;
    return `${value}`;
};

export default function CalendarView({ transactions }) {
    const today = useMemo(() => new Date(), []);
    const [currentDate, setCurrentDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
    const [selectedDay, setSelectedDay] = useState(today.getDate());

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthName = currentDate.toLocaleString('default', { month: 'long' });
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const {
        dailyExpenses,
        dailyIncome,
        dailyTransactions,
        maxDailyExpense,
        monthExpense,
        monthIncome,
        peakDay,
        noSpendDays,
    } = useMemo(() => {
        const expMap = new Map();
        const incMap = new Map();
        const txMap = new Map();
        let maxExp = 0;
        let totExp = 0;
        let totInc = 0;

        transactions
            .filter(t => {
                const transactionDate = new Date(t.date + 'T00:00:00Z');
                return transactionDate.getUTCFullYear() === year && transactionDate.getUTCMonth() === month;
            })
            .forEach(t => {
                const day = new Date(t.date + 'T00:00:00Z').getUTCDate();
                const list = txMap.get(day) || [];
                list.push(t);
                txMap.set(day, list);

                if (t.type === 'expense') {
                    const updated = (expMap.get(day) || 0) + t.amount;
                    expMap.set(day, updated);
                    if (updated > maxExp) maxExp = updated;
                    totExp += t.amount;
                } else {
                    incMap.set(day, (incMap.get(day) || 0) + t.amount);
                    totInc += t.amount;
                }
            });

        let peak = null;
        expMap.forEach((amount, day) => {
            if (!peak || amount > peak.amount) {
                peak = { day, amount };
            }
        });

        const elapsedDaysInView = isCurrentMonth
            ? today.getDate()
            : (year < today.getFullYear() || (year === today.getFullYear() && month < today.getMonth()) ? daysInMonth : 0);

        let noSpend = 0;
        for (let d = 1; d <= elapsedDaysInView; d++) {
            if (!expMap.has(d)) noSpend += 1;
        }

        return {
            dailyExpenses: expMap,
            dailyIncome: incMap,
            dailyTransactions: txMap,
            maxDailyExpense: maxExp,
            monthExpense: totExp,
            monthIncome: totInc,
            peakDay: peak,
            noSpendDays: noSpend,
        };
    }, [transactions, year, month, isCurrentMonth, daysInMonth, today]);

    const handlePrevMonth = () => {
        const next = new Date(year, month - 1, 1);
        setCurrentDate(next);
        setSelectedDay(next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth() ? today.getDate() : 1);
    };

    const handleNextMonth = () => {
        const next = new Date(year, month + 1, 1);
        setCurrentDate(next);
        setSelectedDay(next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth() ? today.getDate() : 1);
    };

    const handleGoToToday = () => {
        setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
        setSelectedDay(today.getDate());
    };

    const getHeatmapBg = (expense) => {
        if (!expense || maxDailyExpense === 0) return 'bg-white dark:bg-[#161A18] hover:bg-stone-50 dark:hover:bg-stone-800/40';
        const ratio = expense / maxDailyExpense;
        if (ratio > 0.75) return 'bg-orange-100/90 dark:bg-orange-950/60 hover:bg-orange-100';
        if (ratio > 0.45) return 'bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100/70';
        if (ratio > 0.2) return 'bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-100/60';
        return 'bg-stone-50/90 dark:bg-stone-900/40 hover:bg-stone-100/80';
    };

    const activeDay = Math.min(selectedDay, daysInMonth);
    const activeDayTransactions = dailyTransactions.get(activeDay) || [];
    const activeDayExpense = dailyExpenses.get(activeDay) || 0;
    const activeDayIncome = dailyIncome.get(activeDay) || 0;
    const activeDateLabel = new Date(year, month, activeDay).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const calendarCells = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        calendarCells.push(
            <div key={`blank-${i}`} className="border border-stone-100 dark:border-stone-800/60 rounded-xl p-1 sm:p-1.5 h-14 sm:h-24 bg-stone-50/60 dark:bg-[#0E1110]/60" />
        );
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const expense = dailyExpenses.get(day);
        const hasIncome = (dailyIncome.get(day) || 0) > 0;
        const isToday = isCurrentMonth && today.getDate() === day;
        const isSelected = activeDay === day;
        const intensityPct = expense && maxDailyExpense > 0
            ? Math.max(18, Math.round((expense / maxDailyExpense) * 100))
            : 0;

        calendarCells.push(
            <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`relative overflow-hidden text-left border rounded-xl p-1 sm:p-2 h-14 sm:h-24 flex flex-col justify-between transition-all ${getHeatmapBg(expense)} ${
                    isSelected
                        ? 'border-emerald-700 dark:border-emerald-400 ring-2 ring-emerald-600/30'
                        : isToday
                            ? 'border-emerald-500/70 dark:border-emerald-600'
                            : 'border-stone-200/80 dark:border-stone-800'
                }`}
            >
                <div className="flex items-center justify-between w-full">
                    <span className={`text-[11px] sm:text-sm font-bold leading-none ${
                        isSelected || isToday ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-700 dark:text-stone-300'
                    }`}>
                        {day}
                    </span>
                    {hasIncome && (
                        <span title="Ada pemasukan" className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-emerald-500 shrink-0" />
                    )}
                </div>

                {expense > 0 && (
                    <div className="w-full text-center sm:text-right pb-0.5">
                        <p className="sm:hidden text-[10px] font-bold leading-none tracking-tight text-[#C85A32] dark:text-[#F08C69] tabular-nums">
                            {formatMobileShort(expense)}
                        </p>
                        <p className="hidden sm:block text-xs font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums truncate">
                            {formatIDRShort(expense)}
                        </p>
                    </div>
                )}

                {intensityPct > 0 && (
                    <div
                        className="absolute bottom-0 left-0 h-[3px] bg-[#C85A32]/75 dark:bg-[#F08C69]/80 rounded-r-full"
                        style={{ width: `${intensityPct}%` }}
                    />
                )}
            </button>
        );
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Monthly Insights Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#161A18] p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Arus Bulan Ini</p>
                    <p className="text-sm font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums mt-1.5">
                        Keluar: {formatIDR(monthExpense)}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                        Masuk: {formatIDR(monthIncome)}
                    </p>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-start justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Hari Terboros</p>
                        {peakDay ? (
                            <>
                                <p className="text-lg font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">
                                    {formatIDR(peakDay.amount)}
                                </p>
                                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                                    Tanggal {peakDay.day} {monthName}
                                </p>
                            </>
                        ) : (
                            <p className="text-sm text-stone-400 mt-2">Belum ada pengeluaran</p>
                        )}
                    </div>
                    <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#C85A32] dark:text-[#F08C69]">
                        <Flame className="h-4 w-4" />
                    </div>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-start justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Hari Hemat (No-Spend)</p>
                        <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                            {noSpendDays} <span className="text-sm font-semibold text-stone-500 dark:text-stone-400">hari</span>
                        </p>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <Sparkles className="h-4 w-4" />
                    </div>
                </div>
            </div>

            {/* Split Interactive Calendar + Day Detail Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-white dark:bg-[#161A18] p-3.5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                    <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                        <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">{monthName} {year}</h2>
                        <div className="flex items-center gap-2">
                            {!isCurrentMonth && (
                                <button
                                    type="button"
                                    onClick={handleGoToToday}
                                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                                >
                                    Hari Ini
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handlePrevMonth}
                                aria-label="Previous month"
                                className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleNextMonth}
                                aria-label="Next month"
                                className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[11px] sm:text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-2">
                        <div>Sun</div>
                        <div>Mon</div>
                        <div>Tue</div>
                        <div>Wed</div>
                        <div>Thu</div>
                        <div>Fri</div>
                        <div>Sat</div>
                    </div>
                    <div className="grid grid-cols-7 gap-1 sm:gap-2">
                        {calendarCells}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 pr-16 sm:pr-0 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-500 dark:text-stone-400">
                        <div className="flex items-center gap-1.5">
                            <span>Intensitas belanja:</span>
                            <span className="h-3 w-3 rounded bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700" />
                            <span className="h-3 w-3 rounded bg-amber-100/80 dark:bg-amber-950/50" />
                            <span className="h-3 w-3 rounded bg-orange-100 dark:bg-orange-950/60" />
                            <span className="h-3 w-3 rounded bg-orange-200 dark:bg-orange-900/70" />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span>Ada pemasukan</span>
                        </div>
                    </div>
                </div>

                {/* Selected Day Detail Panel */}
                <div className="lg:col-span-4 bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 flex flex-col">
                    <div className="flex items-center gap-2.5 pb-4 border-b border-stone-100 dark:border-stone-800">
                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                            <CalendarIcon className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Detail Tanggal</p>
                            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">{activeDateLabel}</h3>
                        </div>
                    </div>

                    {(activeDayIncome > 0 || activeDayExpense > 0) && (
                        <div className="grid grid-cols-2 gap-2.5 py-3 border-b border-stone-100 dark:border-stone-800">
                            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
                                <p className="text-[10px] font-bold uppercase text-emerald-700/80 dark:text-emerald-400">Masuk</p>
                                <p className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                                    +{formatIDR(activeDayIncome)}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-orange-50/70 dark:bg-orange-950/30">
                                <p className="text-[10px] font-bold uppercase text-[#C85A32]/80 dark:text-[#F08C69]">Keluar</p>
                                <p className="text-xs font-extrabold text-[#C85A32] dark:text-[#F08C69] tabular-nums mt-0.5">
                                    -{formatIDR(activeDayExpense)}
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800/80 pt-2">
                        {activeDayTransactions.length > 0 ? (
                            activeDayTransactions.map((t) => {
                                const meta = getCategoryMeta(t.category, t.type);
                                const Icon = meta.icon;
                                return (
                                    <div key={t.transactionId} className="py-3 flex items-center justify-between gap-2.5">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className={`p-2 rounded-xl shrink-0 ${meta.bg}`}>
                                                <Icon className="h-3.5 w-3.5" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                                                    {t.description || t.category}
                                                </p>
                                                <p className="text-[11px] text-stone-400 dark:text-stone-500">{t.category}</p>
                                            </div>
                                        </div>
                                        <span className={`text-xs font-bold tabular-nums shrink-0 ${
                                            t.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'
                                        }`}>
                                            {t.type === 'income' ? '+' : '-'}{formatIDR(t.amount)}
                                        </span>
                                    </div>
                                );
                            })
                        ) : (
                            <div className="py-12 text-center">
                                <Sparkles className="h-7 w-7 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                                <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">Hari Hemat!</p>
                                <p className="text-xs text-stone-400 dark:text-stone-500 mt-1">
                                    Tidak ada transaksi tercatat pada tanggal ini.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
