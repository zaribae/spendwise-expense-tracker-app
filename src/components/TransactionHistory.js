// src/components/TransactionHistory.js
import { Pencil, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getCategoryMeta } from '../utils/categories';
import TransactionModal from './TransactionModal';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;
const ITEMS_PER_PAGE = 10;

const expenseCategories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other'];

export default function TransactionHistory({ transactions, onUpdate, onDelete }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [filterMonth, setFilterMonth] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);

    const filteredTransactions = useMemo(() => {
        return transactions
            .filter(t => filterMonth ? t.date.startsWith(filterMonth) : true)
            .filter(t => filterType === 'all' ? true : t.type === filterType)
            .filter(t => filterCategory ? t.category === filterCategory : true)
            .filter(t =>
                t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category.toLowerCase().includes(searchTerm.toLowerCase())
            );
    }, [transactions, searchTerm, filterType, filterMonth, filterCategory]);

    const summaryStats = useMemo(() => {
        const income = filteredTransactions
            .filter(t => t.type === 'income')
            .reduce((sum, t) => sum + t.amount, 0);

        const expense = filteredTransactions
            .filter(t => t.type === 'expense')
            .reduce((sum, t) => sum + t.amount, 0);

        return { income, expense, count: filteredTransactions.length };
    }, [filteredTransactions]);

    const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE);
    const paginatedTransactions = filteredTransactions.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const openEditModal = (transaction) => {
        setEditingTransaction(transaction);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingTransaction(null);
    };

    const handleSave = (data, transactionId) => {
        onUpdate(data, transactionId);
        closeModal();
    };

    const FilterButton = ({ type, children }) => (
        <button
            type="button"
            onClick={() => { setFilterType(type); setCurrentPage(1); }}
            className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all ${
                filterType === type
                    ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                    : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
            }`}
        >
            {children}
        </button>
    );

    return (
        <>
            {isModalOpen && (
                <TransactionModal
                    transaction={editingTransaction}
                    onSave={handleSave}
                    onClose={closeModal}
                    selectedDate={editingTransaction?.date}
                />
            )}
            <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 animate-fade-in">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                    <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Transaction History</h2>
                    <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                        <FilterButton type="all">All</FilterButton>
                        <FilterButton type="income">Income</FilterButton>
                        <FilterButton type="expense">Expense</FilterButton>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-6">
                    <div className="md:col-span-5 relative">
                        <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            placeholder="Search description or category..."
                            value={searchTerm}
                            onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                            className="w-full pl-10 pr-3 py-2.5 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                    </div>
                    <div className="md:col-span-3">
                        <input
                            type="month"
                            value={filterMonth}
                            onChange={e => { setFilterMonth(e.target.value); setCurrentPage(1); }}
                            className="w-full p-2.5 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                    </div>
                    <div className="md:col-span-2">
                        <select
                            value={filterCategory}
                            onChange={e => { setFilterCategory(e.target.value); setCurrentPage(1); }}
                            className="w-full p-2.5 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-emerald-600 outline-none cursor-pointer"
                        >
                            <option value="">All Categories</option>
                            {expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                        </select>
                    </div>
                    <div className="md:col-span-2">
                        <button
                            type="button"
                            onClick={() => { setFilterMonth(''); setFilterCategory(''); setSearchTerm(''); setCurrentPage(1); }}
                            className="w-full py-2.5 px-3 text-sm font-medium rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                            Reset
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 p-4 bg-stone-50 dark:bg-[#0E1110] rounded-2xl border border-stone-200/70 dark:border-stone-800">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Total Transactions</p>
                        <p className="text-xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-1">{summaryStats.count}</p>
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Total Income</p>
                        <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">{formatIDR(summaryStats.income)}</p>
                    </div>
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Total Expense</p>
                        <p className="text-xl font-extrabold text-[#C85A32] dark:text-[#F08C69] tabular-nums mt-1">{formatIDR(summaryStats.expense)}</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-stone-200 dark:divide-stone-800">
                        <thead>
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">Date</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">Description</th>
                                <th className="px-4 py-3 text-left text-xs font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">Category</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">Amount</th>
                                <th className="px-4 py-3 text-right text-xs font-bold text-stone-400 dark:text-stone-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
                            {paginatedTransactions.length > 0 ? paginatedTransactions.map(t => {
                                const meta = getCategoryMeta(t.category, t.type);
                                const Icon = meta.icon;
                                return (
                                <tr key={t.transactionId} className="hover:bg-stone-50/80 dark:hover:bg-[#0E1110]/60 transition-colors">
                                    <td className="px-4 py-3.5 whitespace-nowrap text-sm text-stone-500 dark:text-stone-400 tabular-nums">{t.date}</td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-stone-900 dark:text-stone-100">{t.description}</td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium ${meta.bg}`}>
                                            <Icon className="h-3.5 w-3.5" />
                                            {t.category}
                                        </span>
                                    </td>
                                    <td className={`px-4 py-3.5 whitespace-nowrap text-sm text-right font-bold tabular-nums ${t.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                                        {t.type === 'income' ? '+' : '-'}{formatIDR(t.amount)}
                                    </td>
                                    <td className="px-4 py-3.5 whitespace-nowrap text-sm text-right">
                                        <div className="inline-flex items-center gap-1">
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
                                    </td>
                                </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan="5" className="text-center py-10 text-stone-500 dark:text-stone-400 text-sm">
                                        No transactions found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {totalPages > 1 && (
                    <div className="flex justify-between items-center mt-5 pt-4 border-t border-stone-100 dark:border-stone-800">
                        <button
                            type="button"
                            onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                            disabled={currentPage === 1}
                            className="px-4 py-2 text-sm font-medium bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors"
                        >
                            Previous
                        </button>
                        <span className="text-sm text-stone-500 dark:text-stone-400 tabular-nums">
                            Page {currentPage} of {totalPages}
                        </span>
                        <button
                            type="button"
                            onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            className="px-4 py-2 text-sm font-medium bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors"
                        >
                            Next
                        </button>
                    </div>
                )}
            </div>
        </>
    );
}
