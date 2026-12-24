// src/components/TransactionHistory.js
import { LayoutList, Pencil, Search, Table as TableIcon, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { formatIDR, getCategoryMeta } from '../utils/categories';
import TransactionModal from './TransactionModal';

const ITEMS_PER_PAGE = 15;
const expenseCategories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other'];

const toYMD = (date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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

export default function TransactionHistory({ transactions, onUpdate, onDelete }) {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [filterMonth, setFilterMonth] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [quickPreset, setQuickPreset] = useState('all');
    const [sortBy, setSortBy] = useState('date-desc');
    const [viewMode, setViewMode] = useState('timeline');
    const [currentPage, setCurrentPage] = useState(1);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);

    const filteredTransactions = useMemo(() => {
        const now = new Date();
        const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const sevenDaysAgo = new Date(now);
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        const sevenDaysStr = toYMD(sevenDaysAgo);

        const list = transactions
            .filter(t => filterMonth ? t.date.startsWith(filterMonth) : true)
            .filter(t => filterType === 'all' ? true : t.type === filterType)
            .filter(t => filterCategory ? t.category === filterCategory : true)
            .filter(t => {
                if (quickPreset === 'month') return t.date.startsWith(currentMonthPrefix);
                if (quickPreset === '7days') return t.date >= sevenDaysStr;
                if (quickPreset === 'big') return t.amount >= 100000;
                return true;
            })
            .filter(t =>
                t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category.toLowerCase().includes(searchTerm.toLowerCase())
            );

        return [...list].sort((a, b) => {
            if (sortBy === 'amount-desc') return b.amount - a.amount;
            if (sortBy === 'amount-asc') return a.amount - b.amount;
            return new Date(b.date) - new Date(a.date);
        });
    }, [transactions, searchTerm, filterType, filterMonth, filterCategory, quickPreset, sortBy]);

    const summaryStats = useMemo(() => {
        const income = filteredTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
        const expense = filteredTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
        const count = filteredTransactions.length;
        const average = count > 0 ? Math.round((income + expense) / count) : 0;

        const catTotals = {};
        filteredTransactions
            .filter(t => t.type === 'expense')
            .forEach(t => {
                catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
            });
        const topCategory = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';

        return { income, expense, net: income - expense, count, average, topCategory };
    }, [filteredTransactions]);

    const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE);
    const paginatedTransactions = filteredTransactions.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const groupedTimeline = useMemo(() => {
        const groups = [];
        paginatedTransactions.forEach((t) => {
            const last = groups[groups.length - 1];
            if (last && last.date === t.date) {
                last.items.push(t);
            } else {
                groups.push({ date: t.date, items: [t] });
            }
        });
        return groups.map((g) => {
            const dayIncome = g.items.filter(i => i.type === 'income').reduce((s, i) => s + i.amount, 0);
            const dayExpense = g.items.filter(i => i.type === 'expense').reduce((s, i) => s + i.amount, 0);
            return { ...g, dayIncome, dayExpense };
        });
    }, [paginatedTransactions]);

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

    const resetFilters = () => {
        setFilterMonth('');
        setFilterCategory('');
        setSearchTerm('');
        setFilterType('all');
        setQuickPreset('all');
        setSortBy('date-desc');
        setCurrentPage(1);
    };

    const FilterButton = ({ type, children }) => (
        <button
            type="button"
            onClick={() => { setFilterType(type); setCurrentPage(1); }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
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
            <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 animate-fade-in space-y-5">
                {/* Header & Toggles */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Transaction History</h2>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 tabular-nums">
                            Menampilkan {summaryStats.count} transaksi
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                            <FilterButton type="all">All</FilterButton>
                            <FilterButton type="income">Income</FilterButton>
                            <FilterButton type="expense">Expense</FilterButton>
                        </div>
                        <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                            <button
                                type="button"
                                onClick={() => setViewMode('timeline')}
                                aria-label="Timeline view"
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                    viewMode === 'timeline'
                                        ? 'bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 shadow-sm'
                                        : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                <LayoutList className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Timeline</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                aria-label="Table view"
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                    viewMode === 'table'
                                        ? 'bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 shadow-sm'
                                        : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                <TableIcon className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Tabel</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Quick Preset Chips + Sort */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { id: 'all', label: 'Semua' },
                            { id: 'month', label: 'Bulan Ini' },
                            { id: '7days', label: '7 Hari Terakhir' },
                            { id: 'big', label: '> Rp100rb' },
                        ].map((chip) => (
                            <button
                                key={chip.id}
                                type="button"
                                onClick={() => { setQuickPreset(chip.id); setCurrentPage(1); }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                    quickPreset === chip.id
                                        ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                                        : 'bg-stone-100 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-stone-800 hover:border-emerald-500'
                                }`}
                            >
                                {chip.label}
                            </button>
                        ))}
                    </div>

                    <select
                        value={sortBy}
                        onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                        aria-label="Sort transactions"
                        className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-700 dark:text-stone-200 outline-none cursor-pointer"
                    >
                        <option value="date-desc">Urut: Terbaru</option>
                        <option value="amount-desc">Urut: Nominal Terbesar</option>
                        <option value="amount-asc">Urut: Nominal Terkecil</option>
                    </select>
                </div>

                {/* Search & Detailed Filters */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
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
                            onClick={resetFilters}
                            className="w-full py-2.5 px-3 text-sm font-medium rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                        >
                            Reset
                        </button>
                    </div>
                </div>

                {/* Mini Insight Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-stone-50 dark:bg-[#0E1110] rounded-2xl border border-stone-200/70 dark:border-stone-800">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Net Cashflow</p>
                        <p className={`text-lg font-extrabold tabular-nums mt-0.5 ${summaryStats.net >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                            {summaryStats.net >= 0 ? '+' : '-'}{formatIDR(Math.abs(summaryStats.net))}
                        </p>
                    </div>
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Masuk / Keluar</p>
                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">+{formatIDR(summaryStats.income)}</p>
                        <p className="text-xs font-bold text-[#C85A32] dark:text-[#F08C69] tabular-nums">-{formatIDR(summaryStats.expense)}</p>
                    </div>
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Rata-rata / Transaksi</p>
                        <p className="text-lg font-extrabold text-stone-900 dark:text-stone-100 tabular-nums mt-0.5">{formatIDR(summaryStats.average)}</p>
                    </div>
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Kategori Terbesar</p>
                        <p className="text-lg font-extrabold text-stone-900 dark:text-stone-100 mt-0.5 truncate">{summaryStats.topCategory}</p>
                    </div>
                </div>

                {/* Timeline or Table Content */}
                {viewMode === 'timeline' ? (
                    groupedTimeline.length > 0 ? (
                        <div className="space-y-5">
                            {groupedTimeline.map((group) => (
                                <div key={group.date}>
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-1 border-b border-stone-100 dark:border-stone-800">
                                        <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                                            {formatGroupLabel(group.date)}
                                        </span>
                                        <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                                            {group.dayIncome > 0 && (
                                                <span className="text-emerald-700 dark:text-emerald-400">+{formatIDR(group.dayIncome)}</span>
                                            )}
                                            {group.dayExpense > 0 && (
                                                <span className="text-[#C85A32] dark:text-[#F08C69]">-{formatIDR(group.dayExpense)}</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="divide-y divide-stone-100 dark:divide-stone-800/70">
                                        {group.items.map((t) => {
                                            const meta = getCategoryMeta(t.category, t.type);
                                            const Icon = meta.icon;
                                            return (
                                                <div key={t.transactionId} className="group flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-xl hover:bg-stone-50 dark:hover:bg-[#0E1110]/60 transition-colors">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className={`p-2.5 rounded-xl shrink-0 ${meta.bg}`}>
                                                            <Icon className="h-4 w-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">{t.description}</p>
                                                            <span className="text-xs font-medium text-stone-400 dark:text-stone-500">{t.category}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 shrink-0">
                                                        <span className={`text-sm sm:text-base font-bold tabular-nums ${t.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                                                            {t.type === 'income' ? '+' : '-'}{formatIDR(t.amount)}
                                                        </span>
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
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-12 text-stone-500 dark:text-stone-400 text-sm">
                            No transactions found.
                        </div>
                    )
                ) : (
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
                )}

                {totalPages > 1 && (
                    <div className="flex justify-between items-center pt-4 border-t border-stone-100 dark:border-stone-800">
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
