// src/components/BudgetManager.js
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, ShieldCheck, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { formatIDR, getCategoryMeta } from '../utils/categories';
import { formatYMD, getCycleRangeByMonth, getCycleRangeForDate, parseCycleConfig } from '../utils/cycle';

const expenseCategories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other'];
const DAY_MS = 24 * 60 * 60 * 1000;

export default function BudgetManager({ budgets, transactions, onSetBudget, onDeleteBudget, cycleConfig, onUpdateSettings }) {
    const cfg = useMemo(() => cycleConfig || parseCycleConfig('1'), [cycleConfig]);
    const initialCycle = useMemo(() => getCycleRangeForDate(new Date(), cfg), [cfg]);

    const [viewedMonth, setViewedMonth] = useState({ year: initialCycle.year, monthIndex: initialCycle.monthIndex });
    const [editingCategory, setEditingCategory] = useState(null);
    const [editAmount, setEditAmount] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [isEditingCycleDay, setIsEditingCycleDay] = useState(false);
    const [cycleDayInput, setCycleDayInput] = useState('');

    const { startDate: cycleStartDate, endDate: cycleEndDate, cycleKey: cycleMonthString } = useMemo(
        () => getCycleRangeByMonth(viewedMonth.year, viewedMonth.monthIndex, cfg),
        [viewedMonth.year, viewedMonth.monthIndex, cfg]
    );

    const { remainingDays, cyclePacePercent } = useMemo(() => {
        const now = new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startMidnight = new Date(cycleStartDate.getFullYear(), cycleStartDate.getMonth(), cycleStartDate.getDate());
        const endMidnight = new Date(cycleEndDate.getFullYear(), cycleEndDate.getMonth(), cycleEndDate.getDate());

        const total = Math.max(1, Math.round((endMidnight - startMidnight) / DAY_MS) + 1);
        const elapsed = Math.min(total, Math.max(0, Math.round((todayMidnight - startMidnight) / DAY_MS) + 1));
        const remaining = Math.max(0, Math.round((endMidnight - todayMidnight) / DAY_MS) + 1);
        const pace = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));

        return { remainingDays: remaining, cyclePacePercent: pace };
    }, [cycleStartDate, cycleEndDate]);

    const monthlyExpenses = useMemo(() => {
        const expenses = {};
        const startStr = formatYMD(cycleStartDate);
        const endStr = formatYMD(cycleEndDate);
        transactions
            .filter(t => t.type === 'expense' && t.date >= startStr && t.date <= endStr)
            .forEach(t => {
                expenses[t.category] = (expenses[t.category] || 0) + t.amount;
            });
        return expenses;
    }, [transactions, cycleStartDate, cycleEndDate]);

    const { activeItems, unsetCategories, heroSummary } = useMemo(() => {
        const active = [];
        const unset = [];
        let totalBudget = 0;
        let totalSpent = 0;

        expenseCategories.forEach((category) => {
            const budget = budgets.find(b => b.monthCategory === `${cycleMonthString}-${category}`);
            const spent = monthlyExpenses[category] || 0;
            if (budget) {
                const rawPct = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
                active.push({ category, budget, spent, rawPct, remaining: budget.amount - spent });
                totalBudget += budget.amount;
                totalSpent += spent;
            } else {
                unset.push({ category, spent });
            }
        });

        active.sort((a, b) => b.rawPct - a.rawPct);
        const totalRemaining = totalBudget - totalSpent;
        const safePerDay = remainingDays > 0 && totalRemaining > 0 ? Math.floor(totalRemaining / remainingDays) : 0;
        const overallPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

        return {
            activeItems: active,
            unsetCategories: unset,
            heroSummary: { totalBudget, totalSpent, totalRemaining, safePerDay, overallPct }
        };
    }, [budgets, cycleMonthString, monthlyExpenses, remainingDays]);

    const filteredActiveItems = useMemo(() => {
        if (statusFilter === 'warning') return activeItems.filter(i => i.rawPct > 75 && i.rawPct < 100);
        if (statusFilter === 'over') return activeItems.filter(i => i.rawPct >= 100);
        return activeItems;
    }, [activeItems, statusFilter]);

    const handlePrevCycle = () => {
        setEditingCategory(null);
        setIsEditingCycleDay(false);
        const prev = new Date(viewedMonth.year, viewedMonth.monthIndex - 1, 1);
        setViewedMonth({ year: prev.getFullYear(), monthIndex: prev.getMonth() });
    };

    const handleNextCycle = () => {
        setEditingCategory(null);
        setIsEditingCycleDay(false);
        const next = new Date(viewedMonth.year, viewedMonth.monthIndex + 1, 1);
        setViewedMonth({ year: next.getFullYear(), monthIndex: next.getMonth() });
    };

    const handleSaveCycleOverride = () => {
        const day = parseInt(cycleDayInput, 10);
        if (Number.isNaN(day) || day < 1 || day > 31 || !onUpdateSettings) return;
        onUpdateSettings({
            ...cfg,
            overrides: { ...(cfg.overrides || {}), [cycleMonthString]: day },
        });
        setIsEditingCycleDay(false);
    };

    const handleClearCycleOverride = () => {
        if (!onUpdateSettings) return;
        const nextOverrides = { ...(cfg.overrides || {}) };
        delete nextOverrides[cycleMonthString];
        onUpdateSettings({ ...cfg, overrides: nextOverrides });
        setIsEditingCycleDay(false);
    };

    const startEditing = (category, currentAmount) => {
        setEditingCategory(category);
        setEditAmount(currentAmount ? String(currentAmount) : '');
    };

    const cancelEditing = () => {
        setEditingCategory(null);
        setEditAmount('');
    };

    const saveInlineBudget = (category) => {
        const parsed = parseFloat(editAmount);
        if (Number.isNaN(parsed) || parsed < 0) return;
        onSetBudget({
            month: cycleMonthString,
            category,
            amount: parsed,
        });
        cancelEditing();
    };

    const handleResetBudget = (category) => {
        const monthCategory = `${cycleMonthString}-${category}`;
        Swal.fire({
            title: 'Reset Budget?',
            text: `This will remove the budget for ${category} for this cycle.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Yes, reset it!',
            confirmButtonColor: '#C85A32',
        }).then((result) => {
            if (result.isConfirmed) {
                onDeleteBudget(monthCategory);
            }
        });
    };

    const formatDateRange = (start, end) => {
        const startDay = start.getDate();
        const startMonth = start.toLocaleString('default', { month: 'short' });
        const endDay = end.getDate();
        const endMonth = end.toLocaleString('default', { month: 'short' });
        const year = start.getFullYear();
        return `${startDay} ${startMonth} – ${endDay} ${endMonth} ${year}`;
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Hero Budget Cockpit Card */}
            <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white shadow-lg relative overflow-hidden">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />

                <div className="flex flex-wrap items-center justify-between gap-3 mb-5 relative z-10">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Smart Budget Cockpit</p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                            <p className="text-sm font-semibold text-emerald-100">
                                {formatDateRange(cycleStartDate, cycleEndDate)}
                            </p>
                            {onUpdateSettings && !isEditingCycleDay && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCycleDayInput(String(cycleStartDate.getDate()));
                                        setIsEditingCycleDay(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-emerald-100 transition-colors"
                                >
                                    <Pencil className="h-3 w-3" />
                                    Ubah tgl mulai
                                </button>
                            )}
                        </div>
                        {isEditingCycleDay && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                <span className="text-xs text-emerald-100">Mulai tgl:</span>
                                <input
                                    type="number"
                                    min="1"
                                    max="31"
                                    value={cycleDayInput}
                                    onChange={(e) => setCycleDayInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveCycleOverride();
                                        if (e.key === 'Escape') setIsEditingCycleDay(false);
                                    }}
                                    className="w-16 px-2 py-1 text-xs rounded-lg bg-white text-stone-900 font-bold tabular-nums outline-none"
                                />
                                <button type="button" onClick={handleSaveCycleOverride} aria-label="Save cycle day" className="p-1 rounded-lg bg-emerald-400 text-emerald-950 font-bold">
                                    <Check className="h-3.5 w-3.5" />
                                </button>
                                {cfg.overrides?.[cycleMonthString] !== undefined && (
                                    <button type="button" onClick={handleClearCycleOverride} className="px-2 py-1 text-[11px] rounded-lg bg-white/15 text-white hover:bg-white/25">
                                        Reset Default
                                    </button>
                                )}
                                <button type="button" onClick={() => setIsEditingCycleDay(false)} aria-label="Cancel cycle edit" className="p-1 rounded-lg bg-white/10 text-white">
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrevCycle}
                            aria-label="Previous cycle"
                            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={handleNextCycle}
                            aria-label="Next cycle"
                            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div className="mb-5 relative z-10">
                    <p className="text-xs text-emerald-200/80 font-medium">Sisa Total Budget</p>
                    <div className="flex flex-wrap items-baseline gap-3 mt-1">
                        <h2 className={`text-3xl sm:text-4xl font-extrabold tabular-nums ${heroSummary.totalRemaining < 0 ? 'text-orange-300' : 'text-white'}`}>
                            {heroSummary.totalBudget > 0 ? formatIDR(heroSummary.totalRemaining) : 'Belum Diatur'}
                        </h2>
                        {heroSummary.totalBudget > 0 && (
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 tabular-nums">
                                {heroSummary.overallPct}% terpakai &bull; Pace {cyclePacePercent}%
                            </span>
                        )}
                    </div>

                    {heroSummary.totalBudget > 0 && (
                        <div className="relative w-full h-2.5 bg-black/25 rounded-full mt-3 overflow-visible">
                            <div
                                className={`h-2.5 rounded-full transition-all duration-500 ${
                                    heroSummary.overallPct >= 100
                                        ? 'bg-orange-400'
                                        : heroSummary.overallPct > 75
                                            ? 'bg-amber-400'
                                            : 'bg-emerald-300'
                                }`}
                                style={{ width: `${Math.min(heroSummary.overallPct, 100)}%` }}
                            />
                            <div
                                title={`Posisi hari siklus (${cyclePacePercent}%)`}
                                className="absolute -top-1 bottom-0 h-4 w-0.5 bg-white/90 rounded-full"
                                style={{ left: `${cyclePacePercent}%` }}
                            />
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-black/20 border border-white/10 relative z-10">
                    <div>
                        <p className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Total Budget</p>
                        <p className="text-base font-bold tabular-nums mt-0.5">{formatIDR(heroSummary.totalBudget)}</p>
                    </div>
                    <div>
                        <p className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">Total Terpakai</p>
                        <p className="text-base font-bold tabular-nums mt-0.5 text-orange-200">{formatIDR(heroSummary.totalSpent)}</p>
                    </div>
                    <div>
                        <p className="text-[11px] uppercase tracking-wider text-emerald-200/70 font-semibold">
                            Batas Aman / Hari ({remainingDays} hr)
                        </p>
                        <p className="text-base font-bold tabular-nums mt-0.5 text-emerald-300">
                            {formatIDR(heroSummary.safePerDay)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Active Budgets Section */}
            <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 space-y-5">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div>
                        <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                            Kategori Aktif ({activeItems.length})
                        </h3>
                        <p className="text-xs text-stone-400 dark:text-stone-500 mt-0.5">
                            Garis vertikal tipis menandakan posisi hari dalam siklus ({cyclePacePercent}%)
                        </p>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                        {[
                            { id: 'all', label: 'Semua' },
                            { id: 'warning', label: 'Waspada' },
                            { id: 'over', label: 'Overbudget' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                                    statusFilter === tab.id
                                        ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                        : 'text-stone-600 dark:text-stone-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {filteredActiveItems.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredActiveItems.map(({ category, budget, spent, rawPct, remaining }) => {
                            const meta = getCategoryMeta(category, 'expense');
                            const Icon = meta.icon;
                            const percentage = Math.min(rawPct, 100);
                            const isEditing = editingCategory === category;

                            let progressBarColor = 'bg-emerald-600 dark:bg-emerald-500';
                            if (rawPct > 75) progressBarColor = 'bg-amber-500';
                            if (rawPct >= 100) progressBarColor = 'bg-[#C85A32] dark:bg-[#F08C69]';

                            return (
                                <div
                                    key={category}
                                    className="p-4 rounded-2xl bg-stone-50/70 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 flex flex-col justify-between gap-3"
                                >
                                    <div className="flex justify-between items-start gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={`p-2 rounded-xl shrink-0 ${meta.bg}`}>
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <span className="font-bold text-stone-900 dark:text-stone-100 block truncate">{category}</span>
                                                <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                                                    {formatIDR(spent)} / {formatIDR(budget.amount)}
                                                </p>
                                            </div>
                                        </div>
                                        <span className={`text-xs font-bold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                                            rawPct >= 100
                                                ? 'bg-orange-100 dark:bg-orange-950/60 text-[#C85A32] dark:text-[#F08C69]'
                                                : rawPct > 75
                                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                        }`}>
                                            {Math.round(rawPct)}%
                                        </span>
                                    </div>

                                    <div className="relative w-full bg-stone-200/80 dark:bg-stone-800 rounded-full h-2.5 overflow-visible">
                                        <div
                                            className={`${progressBarColor} h-2.5 rounded-full transition-all duration-500`}
                                            style={{ width: `${percentage}%` }}
                                        />
                                        <div
                                            title={`Pace siklus (${cyclePacePercent}%)`}
                                            className="absolute -top-0.5 h-3.5 w-0.5 bg-stone-600/70 dark:bg-stone-300/70 rounded-full"
                                            style={{ left: `${cyclePacePercent}%` }}
                                        />
                                    </div>

                                    {isEditing ? (
                                        <div className="flex items-center gap-2 pt-1">
                                            <input
                                                type="number"
                                                min="0"
                                                autoFocus
                                                value={editAmount}
                                                onChange={(e) => setEditAmount(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') saveInlineBudget(category);
                                                    if (e.key === 'Escape') cancelEditing();
                                                }}
                                                placeholder="Limit Rp..."
                                                className="flex-1 px-3 py-1.5 text-sm rounded-xl border border-emerald-500 bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => saveInlineBudget(category)}
                                                aria-label="Save budget"
                                                className="p-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
                                            >
                                                <Check className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={cancelEditing}
                                                aria-label="Cancel budget edit"
                                                className="p-1.5 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex justify-between items-center text-xs">
                                            <span className={`font-medium tabular-nums ${remaining < 0 ? 'text-[#C85A32] dark:text-[#F08C69] font-semibold' : 'text-stone-500 dark:text-stone-400'}`}>
                                                {remaining < 0 ? `Overspent ${formatIDR(Math.abs(remaining))}` : `${formatIDR(remaining)} left`}
                                            </span>
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => startEditing(category, budget.amount)}
                                                    className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetBudget(category)}
                                                    className="font-semibold text-[#C85A32] dark:text-[#F08C69] hover:underline"
                                                >
                                                    Reset
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="py-10 text-center rounded-2xl bg-stone-50/70 dark:bg-[#0E1110] border border-dashed border-stone-200 dark:border-stone-800">
                        <ShieldCheck className="h-8 w-8 text-emerald-700 dark:text-emerald-400 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                            {activeItems.length === 0 ? 'Belum ada kategori budget yang diatur.' : 'Tidak ada kategori di filter ini.'}
                        </p>
                    </div>
                )}

                {/* Unset Categories Compact Chips */}
                {unsetCategories.length > 0 && (
                    <div className="pt-4 border-t border-stone-100 dark:border-stone-800">
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-3">
                            Belum Diatur ({unsetCategories.length}) — klik untuk tambah limit
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {unsetCategories.map(({ category, spent }) => {
                                const isEditingThis = editingCategory === category;
                                if (isEditingThis) {
                                    return (
                                        <div key={category} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-emerald-500">
                                            <span className="text-xs font-bold text-stone-700 dark:text-stone-200">{category}:</span>
                                            <input
                                                type="number"
                                                min="0"
                                                autoFocus
                                                value={editAmount}
                                                onChange={(e) => setEditAmount(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') saveInlineBudget(category);
                                                    if (e.key === 'Escape') cancelEditing();
                                                }}
                                                placeholder="Rp..."
                                                className="w-24 px-2 py-0.5 text-xs rounded-lg bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                                            />
                                            <button type="button" onClick={() => saveInlineBudget(category)} aria-label="Save budget" className="p-1 rounded-md bg-emerald-700 text-white">
                                                <Check className="h-3 w-3" />
                                            </button>
                                            <button type="button" onClick={cancelEditing} aria-label="Cancel budget" className="p-1 rounded-md bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    );
                                }
                                return (
                                    <button
                                        key={category}
                                        type="button"
                                        onClick={() => startEditing(category, '')}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 border border-stone-200/80 dark:border-stone-800 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        <span>{category}</span>
                                        {spent > 0 && (
                                            <span className="text-[11px] text-[#C85A32] dark:text-[#F08C69] tabular-nums">
                                                ({formatIDR(spent)})
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
