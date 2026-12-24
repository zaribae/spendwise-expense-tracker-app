// src/components/TransactionList.js
import { ChevronLeft, ChevronRight, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import TransactionModal from './TransactionModal';

const toYMD = (date) => {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export default function TransactionList({ transactions, onAdd, onUpdate, onDelete }) {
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

    const handleDelete = (transactionId) => onDelete(transactionId);

    const filteredTransactions = useMemo(() => {
        const selectedDateString = toYMD(selectedDate);
        return transactions.filter(t => t.date === selectedDateString);
    }, [selectedDate, transactions]);

    const isToday = toYMD(selectedDate) === toYMD(new Date());

    return (
        <>
            {isModalOpen && <TransactionModal transaction={editingTransaction} onSave={handleSave} onClose={closeModal} selectedDate={toYMD(selectedDate)} />}
            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-3">
                    <div>
                        <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">Daily Transactions</h3>
                        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                            {new Intl.DateTimeFormat('en-US', { dateStyle: 'full' }).format(selectedDate)}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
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
                        <button
                            type="button"
                            onClick={openAddModal}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Add Manually</span>
                        </button>
                    </div>
                </div>

                <div className="divide-y divide-stone-100 dark:divide-stone-800">
                    {filteredTransactions.length > 0 ? (
                        filteredTransactions.map(t => (
                            <div key={t.transactionId} className="flex justify-between items-center py-3.5 px-2 -mx-2 rounded-xl hover:bg-stone-50 dark:hover:bg-[#0E1110]/60 transition-colors gap-3">
                                <div className="min-w-0">
                                    <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">{t.description || t.category}</p>
                                    <span className="inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                                        {t.category}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                    <p className={`font-bold text-base sm:text-lg tabular-nums ${t.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                                        {t.type === 'income' ? '+' : '-'}Rp{new Intl.NumberFormat('id-ID').format(t.amount)}
                                    </p>
                                    <div className="flex items-center gap-1">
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
                                            onClick={() => handleDelete(t.transactionId)}
                                            aria-label="Delete transaction"
                                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="text-center py-10 flex flex-col items-center">
                            <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-400 mb-3">
                                <Receipt className="h-6 w-6" />
                            </div>
                            <p className="text-sm font-medium text-stone-600 dark:text-stone-400">No transactions for this day.</p>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
