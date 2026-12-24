// src/components/TransactionList.js
import { ChevronLeft, ChevronRight, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatIDR, getCategoryMeta } from '../utils/categories';
import TransactionModal from './TransactionModal';

const toYMD = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const formatGroupLabel = (dateStr) => {
    const todayStr = toYMD(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = toYMD(yesterday);

    if (dateStr === todayStr) return 'Hari Ini';
    if (dateStr === yesterdayStr) return 'Kemarin';
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

export default function TransactionList({ transactions, onAdd, onUpdate, onDelete }) {
    const [viewMode, setViewMode] = useState('recent');
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);

    const handlePrevDay = () => setSelectedDate(d => { const n = new Date(d); n.setDate(n.getDate() - 1); return n; });
    const handleNextDay = () => setSelectedDate(d => { const n = new Date(d); n.setDate(n.getDate() + 1); return n; });
    const handleGoToToday = () => setSelectedDate(new Date());

    const openAddModal = () => { setEditingTransaction(null); setIsModalOpen(true); };
    const openEditModal = (transaction) => { setEditingTransaction(transaction); setIsModalOpen(true); };
    const closeModal = () => { setIsModalOpen(false); setEditingTransaction(null); };

    const handleSave = (data, transactionId) => {
        if (transactionId) onUpdate(data, transactionId);
        else onAdd(data);
        closeModal();
    };

    const filteredByDate = useMemo(() => {
        const selectedDateString = toYMD(selectedDate);
        return transactions.filter(t => t.date === selectedDateString);
    }, [selectedDate, transactions]);

    const dayTotals = useMemo(() => {
        const income = filteredByDate.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const expense = filteredByDate.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        return { income, expense };
    }, [filteredByDate]);

    const groupedRecent = useMemo(() => {
        const recent = transactions.slice(0, 15);
        const groups = [];
        recent.forEach((t) => {
            const lastGroup = groups[groups.length - 1];
            if (lastGroup && lastGroup.date === t.date) {
                lastGroup.items.push(t);
            } else {
                groups.push({ date: t.date, items: [t] });
            }
        });
        return groups;
    }, [transactions]);

    const isToday = toYMD(selectedDate) === toYMD(new Date());

    const renderRow = (t) => {
        const meta = getCategoryMeta(t.category, t.type);
        const Icon = meta.icon;
        return (
            <div key={t.transactionId} className="group flex justify-between items-center py-3 px-2 -mx-2 rounded-xl hover:bg-stone-50 dark:hover:bg-[#0E1110]/60 transition-colors gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`p-2.5 rounded-xl shrink-0 ${meta.bg}`}>
                        <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                        <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">{t.description || t.category}</p>
                        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                            {t.category}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    <p className={`font-bold text-sm sm:text-base tabular-nums ${t.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                        {t.type === 'income' ? '+' : '-'}{formatIDR(t.amount)}
                    </p>
                    <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button
                            type="button"
                            onClick={() => openEditModal(t)}
                            aria-label="Edit transaction"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                            <Pencil className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => onDelete(t.transactionId)}
                            aria-label="Delete transaction"
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            {isModalOpen && <TransactionModal transaction={editingTransaction} onSave={handleSave} onClose={closeModal} selectedDate={toYMD(selectedDate)} />}
            <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-3">
                    <div className="flex items-center gap-3">
                        <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">Transactions</h3>
                        <div className="inline-flex p-0.5 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                            <button
                                type="button"
                                onClick={() => setViewMode('recent')}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                                    viewMode === 'recent'
                                        ? 'bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 shadow-sm'
                                        : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                Terbaru
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('daily')}
                                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                                    viewMode === 'daily'
                                        ? 'bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 shadow-sm'
                                        : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                Per Tanggal
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openAddModal}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
                    >
                        <Plus className="h-4 w-4" />
                        <span>Add Manually</span>
                    </button>
                </div>

                {viewMode === 'daily' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-stone-100 dark:border-stone-800">
                        <div>
                            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                                {new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(selectedDate)}
                            </p>
                            {filteredByDate.length > 0 && (
                                <div className="flex items-center gap-3 text-xs mt-1 tabular-nums">
                                    {dayTotals.income > 0 && (
                                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                            Masuk: +{formatIDR(dayTotals.income)}
                                        </span>
                                    )}
                                    {dayTotals.expense > 0 && (
                                        <span className="text-[#C85A32] dark:text-[#F08C69] font-semibold">
                                            Keluar: -{formatIDR(dayTotals.expense)}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={handlePrevDay}
                                aria-label="Previous day"
                                className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                            {!isToday && (
                                <button
                                    type="button"
                                    onClick={handleGoToToday}
                                    className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                                >
                                    Today
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleNextDay}
                                disabled={isToday}
                                aria-label="Next day"
                                className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors"
                            >
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                )}

                {viewMode === 'recent' ? (
                    groupedRecent.length > 0 ? (
                        <div className="space-y-5">
                            {groupedRecent.map((group) => (
                                <div key={group.date}>
                                    <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500 mb-2">
                                        {formatGroupLabel(group.date)}
                                    </p>
                                    <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                                        {group.items.map(renderRow)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10 flex flex-col items-center">
                            <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400 mb-3">
                                <Receipt className="h-6 w-6" />
                            </div>
                            <p className="text-sm font-medium text-stone-600 dark:text-stone-400">Belum ada transaksi tercatat.</p>
                        </div>
                    )
                ) : (
                    <div className="divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredByDate.length > 0 ? (
                            filteredByDate.map(renderRow)
                        ) : (
                            <div className="text-center py-10 flex flex-col items-center">
                                <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400 mb-3">
                                    <Receipt className="h-6 w-6" />
                                </div>
                                <p className="text-sm font-medium text-stone-600 dark:text-stone-400">No transactions for this day.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
