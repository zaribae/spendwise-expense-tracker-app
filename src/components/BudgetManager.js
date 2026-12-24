// src/components/BudgetManager.js
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import Swal from 'sweetalert2';

const expenseCategories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other'];
const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;

export default function BudgetManager({ budgets, transactions, onSetBudget, onDeleteBudget, user }) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [editingCategory, setEditingCategory] = useState(null);
    const [editAmount, setEditAmount] = useState('');

    const payday = parseInt(user['custom:payday'] || '1', 10);

    const { cycleStartDate, cycleEndDate, cycleMonthString } = useMemo(() => {
        let year = currentDate.getFullYear();
        let month = currentDate.getMonth();

        let startDate, endDate;
        if (currentDate.getDate() >= payday) {
            startDate = new Date(year, month, payday);
            endDate = new Date(year, month + 1, payday - 1);
        } else {
            startDate = new Date(year, month - 1, payday);
            endDate = new Date(year, month, payday - 1);
        }

        const yyyymm = startDate.toISOString().slice(0, 7);

        return {
            cycleStartDate: startDate,
            cycleEndDate: endDate,
            cycleMonthString: yyyymm
        };
    }, [currentDate, payday]);

    const monthlyExpenses = useMemo(() => {
        const expenses = {};
        transactions
            .filter(t => {
                const transactionDate = new Date(t.date + 'T00:00:00Z');
                return t.type === 'expense' && transactionDate >= cycleStartDate && transactionDate <= cycleEndDate;
            })
            .forEach(t => {
                expenses[t.category] = (expenses[t.category] || 0) + t.amount;
            });
        return expenses;
    }, [transactions, cycleStartDate, cycleEndDate]);

    const handlePrevCycle = () => {
        setEditingCategory(null);
        setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() - 1, d.getDate()));
    };

    const handleNextCycle = () => {
        setEditingCategory(null);
        setCurrentDate(d => new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()));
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
        <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Budgeting</h2>
                    <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {formatDateRange(cycleStartDate, cycleEndDate)}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handlePrevCycle}
                        aria-label="Previous cycle"
                        className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleNextCycle}
                        aria-label="Next cycle"
                        className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {expenseCategories.map(category => {
                    const budget = budgets.find(b => b.monthCategory === `${cycleMonthString}-${category}`);
                    const spent = monthlyExpenses[category] || 0;
                    const rawPercentage = budget && budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
                    const percentage = Math.min(rawPercentage, 100);
                    const remaining = budget ? budget.amount - spent : 0;
                    const isEditing = editingCategory === category;

                    let progressBarColor = 'bg-emerald-600 dark:bg-emerald-500';
                    if (rawPercentage > 75) progressBarColor = 'bg-amber-500';
                    if (rawPercentage >= 100) progressBarColor = 'bg-[#C85A32] dark:bg-[#F08C69]';

                    return (
                        <div
                            key={category}
                            className="p-4 rounded-2xl bg-stone-50/70 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 flex flex-col justify-between gap-3"
                        >
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <span className="font-bold text-stone-900 dark:text-stone-100">{category}</span>
                                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                                        {formatIDR(spent)} / {budget ? formatIDR(budget.amount) : 'Not Set'}
                                    </p>
                                </div>
                                {budget && (
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md tabular-nums ${
                                        rawPercentage >= 100
                                            ? 'bg-orange-100 dark:bg-orange-950/60 text-[#C85A32] dark:text-[#F08C69]'
                                            : rawPercentage > 75
                                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    }`}>
                                        {Math.round(rawPercentage)}%
                                    </span>
                                )}
                            </div>

                            <div className="w-full bg-stone-200/80 dark:bg-stone-800 rounded-full h-2.5 overflow-hidden">
                                <div
                                    className={`${progressBarColor} h-2.5 rounded-full transition-all duration-500`}
                                    style={{ width: `${percentage}%` }}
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
                                        {budget
                                            ? (remaining < 0 ? `Overspent ${formatIDR(Math.abs(remaining))}` : `${formatIDR(remaining)} left`)
                                            : 'No budget limit set'}
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => startEditing(category, budget?.amount)}
                                            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                                        >
                                            {budget ? 'Edit' : 'Set Budget'}
                                        </button>
                                        {budget && (
                                            <button
                                                type="button"
                                                onClick={() => handleResetBudget(category)}
                                                className="font-semibold text-[#C85A32] dark:text-[#F08C69] hover:underline"
                                            >
                                                Reset
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
