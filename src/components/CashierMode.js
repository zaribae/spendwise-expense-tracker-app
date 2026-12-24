/// src/components/CashierMode.js
import { Minus, Pencil, Plus, Store, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import ShiftHistory from './ShiftHistory';
import ShiftTransactionModal from './ShiftTransactionModal';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;

export default function CashierMode({ onApiCall }) {
    const [activeShift, setActiveShift] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [view, setView] = useState('active');

    const fetchActiveShift = useCallback(async () => {
        setIsLoading(true);
        const data = await onApiCall('GET', '/shifts/active');
        setActiveShift(data);
        setIsLoading(false);
    }, [onApiCall]);

    useEffect(() => {
        if (view === 'active') {
            fetchActiveShift();
        }
    }, [view, fetchActiveShift]);

    const handleStartShift = async (startingCashValue) => {
        const parsed = parseFloat(startingCashValue);
        if (Number.isNaN(parsed) || parsed < 0) return;
        await onApiCall('POST', '/shifts', { startingCash: parsed });
        fetchActiveShift();
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Mode Kasir</h2>
                <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#161A18] border border-stone-200/80 dark:border-stone-800">
                    <button
                        type="button"
                        onClick={() => setView('active')}
                        className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all ${
                            view === 'active'
                                ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                : 'text-stone-600 dark:text-stone-300'
                        }`}
                    >
                        Sesi Aktif
                    </button>
                    <button
                        type="button"
                        onClick={() => setView('history')}
                        className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-all ${
                            view === 'history'
                                ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                : 'text-stone-600 dark:text-stone-300'
                        }`}
                    >
                        Riwayat Sesi
                    </button>
                </div>
            </div>

            {view === 'active' && (
                isLoading ? <p className="text-sm text-stone-500 dark:text-stone-400">Loading cashier session...</p> :
                    !activeShift ? <StartShiftScreen onStart={handleStartShift} /> :
                        <ActiveShiftDashboard shift={activeShift} onApiCall={onApiCall} onRefresh={fetchActiveShift} />
            )}
            {view === 'history' && <ShiftHistory onApiCall={onApiCall} />}
        </div>
    );
}

const StartShiftScreen = ({ onStart }) => {
    const [startingCash, setStartingCash] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!startingCash) return;
        onStart(startingCash);
    };

    return (
        <div className="text-center bg-white dark:bg-[#161A18] p-8 sm:p-10 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800 flex flex-col items-center">
            <div className="h-14 w-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
                <Store className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Tidak Ada Sesi Aktif</h2>
            <p className="text-stone-500 dark:text-stone-400 mt-2 mb-6 max-w-sm text-sm">
                Masukkan modal awal di laci kasir untuk memulai sesi pencatatan baru.
            </p>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 w-full max-w-md">
                <input
                    type="number"
                    min="0"
                    value={startingCash}
                    onChange={(e) => setStartingCash(e.target.value)}
                    placeholder="Modal Awal (Rp), misal: 500000"
                    className="flex-1 px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums focus:ring-2 focus:ring-emerald-600 outline-none"
                    required
                />
                <button
                    type="submit"
                    className="px-6 py-3 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors shadow-sm whitespace-nowrap"
                >
                    Mulai Sesi Baru
                </button>
            </form>
        </div>
    );
};

const ActiveShiftDashboard = ({ shift, onApiCall, onRefresh }) => {
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [editingTransaction, setEditingTransaction] = useState(null);

    const summary = useMemo(() => {
        const cashIn = shift.transactions.filter(t => t.type === 'IN').reduce((sum, t) => sum + t.amount, 0);
        const cashOut = shift.transactions.filter(t => t.type === 'OUT').reduce((sum, t) => sum + t.amount, 0);
        const expectedBalance = shift.startingCash + cashIn - cashOut;
        return { cashIn, cashOut, expectedBalance };
    }, [shift]);

    const handleAddTransaction = async (type) => {
        if (!amount || !description) return;
        await onApiCall('POST', `/shifts/${shift.shiftId}/transactions`, {
            amount: parseFloat(amount),
            type,
            description
        });
        setDescription('');
        setAmount('');
        onRefresh();
    };

    const handleSaveEdit = async (formData) => {
        await onApiCall('PUT', `/shifts/${shift.shiftId}/transactions/${editingTransaction.transactionId}`, formData);
        setEditingTransaction(null);
        onRefresh();
    };

    const handleDelete = (transactionId) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#C85A32',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                await onApiCall('DELETE', `/shifts/${shift.shiftId}/transactions/${transactionId}`);
                onRefresh();
                Swal.fire('Deleted!', 'Transaction has been deleted.', 'success');
            }
        });
    };

    const handleCloseShift = async () => {
        const { value: physicalCashStr } = await Swal.fire({
            title: 'Tutup Sesi & Rekonsiliasi',
            input: 'number',
            inputLabel: 'Jumlah Uang Fisik di Laci (Rp)',
            inputPlaceholder: 'Hitung dan masukkan jumlah akhir',
            showCancelButton: true,
            confirmButtonText: 'Konfirmasi & Tutup',
            confirmButtonColor: '#047857',
            inputValidator: (v) => !v && 'Anda harus memasukkan jumlah fisik!'
        });

        if (physicalCashStr) {
            const physicalCash = parseFloat(physicalCashStr);
            const difference = physicalCash - summary.expectedBalance;

            await onApiCall('PUT', `/shifts/${shift.shiftId}/close`, {
                physicalCash,
                expectedBalance: summary.expectedBalance,
                difference
            });

            Swal.fire({
                title: 'Sesi Ditutup!',
                html: `Saldo Seharusnya: <b>${formatIDR(summary.expectedBalance)}</b><br/>
                       Uang Fisik: <b>${formatIDR(physicalCash)}</b><br/>
                       Selisih: <b class="${difference === 0 ? 'text-emerald-500' : 'text-red-600'}">${formatIDR(difference)}</b>`,
                icon: difference === 0 ? 'success' : 'warning'
            });
            onRefresh();
        }
    };

    return (
        <>
            {editingTransaction && (
                <ShiftTransactionModal
                    transaction={editingTransaction}
                    onSave={handleSaveEdit}
                    onClose={() => setEditingTransaction(null)}
                />
            )}
            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <SummaryCard title="Modal Awal" value={formatIDR(shift.startingCash)} />
                    <SummaryCard title="Total Pemasukan" value={formatIDR(summary.cashIn)} color="emerald" />
                    <SummaryCard title="Total Pengeluaran" value={formatIDR(summary.cashOut)} color="terracotta" />
                    <SummaryCard title="Saldo Seharusnya" value={formatIDR(summary.expectedBalance)} color="highlight" isLarge />
                </div>

                <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                    <h3 className="font-bold text-lg text-stone-900 dark:text-stone-100 mb-4">Pencatatan Cepat</h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            value={amount}
                            onChange={e => setAmount(e.target.value)}
                            type="number"
                            placeholder="Jumlah (Rp)"
                            className="p-3 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 flex-1 tabular-nums focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                        <input
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            type="text"
                            placeholder="Keterangan"
                            className="p-3 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 flex-1 focus:ring-2 focus:ring-emerald-600 outline-none"
                        />
                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                onClick={() => handleAddTransaction('IN')}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors whitespace-nowrap"
                            >
                                <Plus className="h-4 w-4" /> Masuk
                            </button>
                            <button
                                type="button"
                                onClick={() => handleAddTransaction('OUT')}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 bg-[#C85A32] hover:bg-[#B24E2A] text-white font-bold rounded-xl transition-colors whitespace-nowrap"
                            >
                                <Minus className="h-4 w-4" /> Keluar
                            </button>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                    <h3 className="font-bold text-lg text-stone-900 dark:text-stone-100 mb-4">Transaksi Sesi Ini</h3>
                    <div className="divide-y divide-stone-100 dark:divide-stone-800">
                        {shift.transactions.slice().reverse().map(t => (
                            <div key={t.transactionId} className="flex justify-between items-center py-3">
                                <span className="text-stone-800 dark:text-stone-200 font-medium">{t.description}</span>
                                <div className="flex items-center gap-3">
                                    <span className={`font-bold tabular-nums ${t.type === 'IN' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'}`}>
                                        {t.type === 'IN' ? '+' : '-'}{formatIDR(t.amount)}
                                    </span>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setEditingTransaction(t)}
                                            aria-label="Edit shift transaction"
                                            className="p-1.5 rounded-lg text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(t.transactionId)}
                                            aria-label="Delete shift transaction"
                                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="text-center">
                    <button
                        type="button"
                        onClick={handleCloseShift}
                        className="px-6 py-3 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold rounded-xl hover:bg-stone-800 dark:hover:bg-white transition-colors shadow-sm"
                    >
                        Tutup Sesi &amp; Rekonsiliasi
                    </button>
                </div>
            </div>
        </>
    );
};

const SummaryCard = ({ title, value, color = 'neutral', isLarge = false }) => {
    const colorClasses = {
        neutral: 'bg-white dark:bg-[#161A18] text-stone-900 dark:text-stone-100 border-stone-200/80 dark:border-stone-800',
        emerald: 'bg-white dark:bg-[#161A18] text-emerald-700 dark:text-emerald-400 border-stone-200/80 dark:border-stone-800',
        terracotta: 'bg-white dark:bg-[#161A18] text-[#C85A32] dark:text-[#F08C69] border-stone-200/80 dark:border-stone-800',
        highlight: 'bg-emerald-900 dark:bg-emerald-700 text-white border-emerald-900 dark:border-emerald-700',
    };
    return (
        <div className={`${colorClasses[color]} p-4 rounded-2xl border shadow-sm`}>
            <p className={`text-xs font-bold uppercase tracking-wider ${color === 'highlight' ? 'text-emerald-200' : 'text-stone-400 dark:text-stone-500'}`}>
                {title}
            </p>
            <p className={`${isLarge ? 'text-2xl' : 'text-xl'} font-extrabold tabular-nums mt-1.5`}>{value}</p>
        </div>
    );
};
