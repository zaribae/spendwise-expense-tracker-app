// src/components/CalendarView.js
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useMemo, useState } from 'react';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;

const formatIDRShort = (value) => {
    if (value >= 1000000) {
        return `Rp${(value / 1000000).toFixed(1).replace('.0', '')}jt`;
    }
    if (value >= 1000) {
        return `Rp${Math.round(value / 1000)}k`;
    }
    return `Rp${value}`;
};

export default function CalendarView({ transactions }) {
    const [currentDate, setCurrentDate] = useState(new Date());

    const { dailyExpenses, maxDailyExpense, monthTotal } = useMemo(() => {
        const expensesMap = new Map();
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        let max = 0;
        let total = 0;

        transactions
            .filter(t => {
                const transactionDate = new Date(t.date + 'T00:00:00Z');
                return t.type === 'expense' &&
                    transactionDate.getUTCFullYear() === year &&
                    transactionDate.getUTCMonth() === month;
            })
            .forEach(t => {
                const transactionDate = new Date(t.date + 'T00:00:00Z');
                const day = transactionDate.getUTCDate();
                const updated = (expensesMap.get(day) || 0) + t.amount;
                expensesMap.set(day, updated);
                if (updated > max) max = updated;
                total += t.amount;
            });

        return { dailyExpenses: expensesMap, maxDailyExpense: max, monthTotal: total };
    }, [transactions, currentDate]);

    const handlePrevMonth = () => {
        setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));
    };

    const getHeatmapBg = (expense) => {
        if (!expense || maxDailyExpense === 0) return 'bg-white dark:bg-[#161A18]';
        const ratio = expense / maxDailyExpense;
        if (ratio > 0.75) return 'bg-orange-100/90 dark:bg-orange-950/60';
        if (ratio > 0.45) return 'bg-orange-50 dark:bg-orange-950/40';
        if (ratio > 0.2) return 'bg-amber-50/70 dark:bg-amber-950/25';
        return 'bg-stone-50/80 dark:bg-stone-900/40';
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthName = currentDate.toLocaleString('default', { month: 'long' });

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const calendarDays = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        calendarDays.push(
            <div key={`blank-${i}`} className="border border-stone-100 dark:border-stone-800/60 rounded-xl p-2 h-24 sm:h-28 bg-stone-50/60 dark:bg-[#0E1110]/60" />
        );
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const expense = dailyExpenses.get(day);
        const today = new Date();
        const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;

        calendarDays.push(
            <div
                key={day}
                className={`border rounded-xl p-2 h-24 sm:h-28 flex flex-col transition-colors ${getHeatmapBg(expense)} ${
                    isToday
                        ? 'border-emerald-600 dark:border-emerald-500 ring-1 ring-emerald-600/30'
                        : 'border-stone-200/80 dark:border-stone-800'
                }`}
            >
                <div className="flex items-center justify-between">
                    <span className={`text-xs sm:text-sm font-bold ${isToday ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-700 dark:text-stone-300'}`}>
                        {day}
                    </span>
                    {isToday && (
                        <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            Today
                        </span>
                    )}
                </div>
                {expense > 0 && (
                    <div className="mt-auto text-right">
                        <p className="sm:hidden text-[11px] font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums">
                            {formatIDRShort(expense)}
                        </p>
                        <p className="hidden sm:block text-xs font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums">
                            {formatIDR(expense)}
                        </p>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">{monthName} {year}</h2>
                    <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
                        Total pengeluaran bulan ini:{' '}
                        <span className="font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums">{formatIDR(monthTotal)}</span>
                    </p>
                </div>
                <div className="flex items-center gap-2">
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

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-2">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {calendarDays}
            </div>
        </div>
    );
}
