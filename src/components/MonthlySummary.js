// src/components/MonthlySummary.js
import { ArrowDownLeft, ArrowUpRight, Scale } from 'lucide-react';
import React from 'react';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;

export default function MonthlySummary({ stats }) {
    const summary = stats?.currentCycleSummary;

    if (!summary) {
        return null;
    }

    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString + 'T00:00:00Z');
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    };

    const isPositiveBalance = summary.balance >= 0;

    return (
        <div>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Current Cycle Summary</h2>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white dark:bg-[#161A18] border border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300">
                    {formatDate(summary.startDate)} – {formatDate(summary.endDate)}
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-start justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Income</p>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                            {formatIDR(summary.income)}
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <ArrowDownLeft className="h-5 w-5" />
                    </div>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-start justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Expenses</p>
                        <p className="mt-2 text-2xl font-extrabold text-[#C85A32] dark:text-[#F08C69] tabular-nums">
                            {formatIDR(summary.expenses)}
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-[#C85A32] dark:text-[#F08C69]">
                        <ArrowUpRight className="h-5 w-5" />
                    </div>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-start justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Balance</p>
                        <p className={`mt-2 text-2xl font-extrabold tabular-nums ${isPositiveBalance ? 'text-stone-900 dark:text-stone-100' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                            {formatIDR(summary.balance)}
                        </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                        <Scale className="h-5 w-5" />
                    </div>
                </div>
            </div>
        </div>
    );
}
