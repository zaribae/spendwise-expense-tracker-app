import { Bell, CheckCircle2, Pause, Pencil, Play, Plus, Repeat, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { formatIDR, getCategoryMeta } from '../utils/categories';
import { getBillScheduleStatus, getCycleRangeForDate, parseCycleConfig, toMonthKey } from '../utils/cycle';

const BILL_CATEGORIES = ['Housing', 'Utilities', 'Entertainment', 'Education', 'Health', 'Insurance', 'Other'];
const INTERVAL_OPTIONS = [
    { value: '1', label: 'Tiap 1 bulan (Bulanan)' },
    { value: '2', label: 'Tiap 2 bulan' },
    { value: '3', label: 'Tiap 3 bulan' },
    { value: '4', label: 'Tiap 4 bulan' },
    { value: '6', label: 'Tiap 6 bulan' },
    { value: '12', label: 'Tiap 12 bulan (Tahunan)' },
];

export default function RecurringBills({ bills = [], assets = [], cycleConfig, onCreate, onUpdate, onPay, onDelete }) {
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingBillId, setEditingBillId] = useState(null);
    const [name, setName] = useState('');
    const [amount, setAmount] = useState('');
    const [dueDay, setDueDay] = useState('25');
    const [intervalMonths, setIntervalMonths] = useState('1');
    const [nextDueMonth, setNextDueMonth] = useState(() => {
        const d = new Date();
        return toMonthKey(d.getFullYear(), d.getMonth());
    });
    const [category, setCategory] = useState('Utilities');
    const [assetId, setAssetId] = useState(() => (assets[0]?.assetId || ''));

    const now = new Date();
    const cycleRange = useMemo(
        () => getCycleRangeForDate(now, cycleConfig || parseCycleConfig('1')),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [cycleConfig]
    );
    const activeCycleKey = cycleRange.cycleKey;

    const summary = useMemo(() => {
        let totalActive = 0;
        let totalUnpaid = 0;
        bills.forEach((b) => {
            if (!b.isActive) return;
            const status = getBillScheduleStatus(b, cycleRange, now);
            if (!status.isDueThisCycle) return;
            const amt = Number(b.amount || 0);
            totalActive += amt;
            if (!status.isPaidThisCycle) totalUnpaid += amt;
        });
        return { totalActive, totalUnpaid };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bills, cycleRange]);

    const sortedBills = useMemo(
        () => [...bills].sort((a, b) => getBillScheduleStatus(a, cycleRange, now).dueDate - getBillScheduleStatus(b, cycleRange, now).dueDate),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [bills, cycleRange]
    );

    const resetForm = () => {
        setEditingBillId(null);
        setName('');
        setAmount('');
        setDueDay('25');
        setIntervalMonths('1');
        setIsFormOpen(false);
    };

    const startEdit = (bill) => {
        setEditingBillId(bill.billId);
        setName(bill.name || '');
        setAmount(String(bill.amount || ''));
        setDueDay(String(bill.dueDay || '25'));
        const freq = Math.max(1, parseInt(bill.intervalMonths, 10) || 1);
        setIntervalMonths(String(freq));
        setNextDueMonth(bill.nextDueMonth || toMonthKey(now.getFullYear(), now.getMonth()));
        setCategory(bill.category || 'Utilities');
        setAssetId(bill.assetId || '');
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const amt = parseFloat(amount);
        const day = parseInt(dueDay, 10);
        const interval = parseInt(intervalMonths, 10) || 1;
        if (!name.trim() || Number.isNaN(amt) || amt <= 0 || Number.isNaN(day)) return;

        const payload = {
            name: name.trim(),
            amount: amt,
            dueDay: Math.min(31, Math.max(1, day)),
            intervalMonths: interval,
            nextDueMonth: interval > 1 ? nextDueMonth : '',
            category,
            assetId,
        };
        if (editingBillId) {
            onUpdate(editingBillId, payload);
        } else {
            onCreate(payload);
        }
        resetForm();
    };

    const confirmDelete = (billId) => {
        Swal.fire({
            title: 'Hapus Tagihan Rutin?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#C85A32',
            confirmButtonText: 'Ya, hapus!',
        }).then((res) => {
            if (res.isConfirmed) onDelete(billId);
        });
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Hero Summary */}
            <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white shadow-lg relative overflow-hidden">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />
                <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
                    <div>
                        <div className="flex items-center gap-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Tagihan Rutin Siklus Ini</p>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-emerald-100">
                                <Bell className="h-3 w-3" /> Telegram H-3 Aktif
                            </span>
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">{formatIDR(summary.totalUnpaid)}</h2>
                        <p className="text-xs text-emerald-100/80 mt-2 tabular-nums">
                            belum dibayar dari total komitmen {formatIDR(summary.totalActive)}/bulan
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => (isFormOpen ? resetForm() : setIsFormOpen(true))}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-sm shadow-sm transition-colors"
                    >
                        {isFormOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        <span>{isFormOpen ? 'Tutup Form' : 'Tambah Tagihan'}</span>
                    </button>
                </div>
            </div>

            {isFormOpen && (
                <form
                    onSubmit={handleSubmit}
                    className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-4 animate-fade-in"
                >
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                        {editingBillId ? 'Edit Tagihan Rutin' : 'Tambah Tagihan Rutin'}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Nama Tagihan</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Misal: Kos, WiFi Biznet, Spotify"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Nominal (Rp)</label>
                            <input
                                type="number"
                                min="1"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                placeholder="1500000"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Jatuh Tempo (Tgl)</label>
                            <input
                                type="number"
                                min="1"
                                max="31"
                                value={dueDay}
                                onChange={(e) => setDueDay(e.target.value)}
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Kategori</label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                            >
                                {BILL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Frekuensi</label>
                            <select
                                value={intervalMonths}
                                onChange={(e) => setIntervalMonths(e.target.value)}
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                            >
                                {INTERVAL_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>
                        {Number(intervalMonths) > 1 && (
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Jatuh Tempo Pertama</label>
                                <input
                                    type="month"
                                    value={nextDueMonth}
                                    onChange={(e) => setNextDueMonth(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                                    required
                                />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Dompet Default</label>
                            <select
                                value={assetId}
                                onChange={(e) => setAssetId(e.target.value)}
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                            >
                                <option value="">Tanpa dompet</option>
                                {assets.map((a) => <option key={a.assetId} value={a.assetId}>{a.name}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-sm font-bold transition-colors"
                        >
                            {editingBillId ? 'Simpan Perubahan' : 'Simpan Tagihan'}
                        </button>
                    </div>
                </form>
            )}

            {/* Bills Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sortedBills.length > 0 ? sortedBills.map((bill) => {
                    const meta = getCategoryMeta(bill.category, 'expense');
                    const Icon = meta.icon;
                    const { intervalMonths: freq, dueDate, isDueThisCycle, isPaidThisCycle, diffDays } = getBillScheduleStatus(bill, cycleRange, now);
                    const dueDateText = dueDate.toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        ...(freq > 1 ? { year: 'numeric' } : {}),
                    });
                    const dueLabel = isPaidThisCycle
                        ? 'Lunas Siklus Ini'
                        : !isDueThisCycle
                            ? 'Jadwal Mendatang'
                            : diffDays === 0
                                ? 'Jatuh Tempo Hari Ini'
                                : diffDays > 0
                                    ? `${diffDays} hari lagi`
                                    : `Telat ${Math.abs(diffDays)} hari`;

                    return (
                        <div
                            key={bill.billId}
                            className={`bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex flex-col justify-between gap-4 ${
                                !bill.isActive ? 'opacity-60' : ''
                            }`}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3">
                                    <div className={`p-2.5 rounded-xl ${meta.bg}`}>
                                        <Icon className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-stone-900 dark:text-stone-100">{bill.name}</h4>
                                        <p className="text-xs text-stone-400 dark:text-stone-500">
                                            Jatuh tempo {dueDateText}
                                            {freq > 1 ? ` • Tiap ${freq} bln` : ''}
                                            {' '}• {bill.category}
                                        </p>
                                    </div>
                                </div>
                                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    isPaidThisCycle
                                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                        : !isDueThisCycle
                                            ? 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                                            : diffDays <= 3
                                                ? 'bg-orange-100 dark:bg-orange-950 text-[#C85A32] dark:text-[#F08C69]'
                                                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                                }`}>
                                    {dueLabel}
                                </span>
                            </div>

                            <p className="text-2xl font-extrabold text-stone-900 dark:text-stone-50 tabular-nums">
                                {formatIDR(bill.amount)}
                            </p>

                            <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                                <button
                                    type="button"
                                    disabled={isPaidThisCycle || !bill.isActive}
                                    onClick={() => onPay(bill.billId, bill.assetId || null, activeCycleKey)}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                                        isPaidThisCycle
                                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 cursor-default'
                                            : 'bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white disabled:opacity-40'
                                    }`}
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {isPaidThisCycle ? 'Sudah Dibayar' : 'Bayar Sekarang'}
                                </button>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => startEdit(bill)}
                                        title="Edit Tagihan"
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onUpdate(bill.billId, { isActive: !bill.isActive })}
                                        title={bill.isActive ? 'Jeda Tagihan' : 'Aktifkan Tagihan'}
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                                    >
                                        {bill.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => confirmDelete(bill.billId)}
                                        aria-label="Delete bill"
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                }) : (
                    <div className="col-span-full py-14 text-center bg-white dark:bg-[#161A18] rounded-2xl border border-dashed border-stone-300 dark:border-stone-700">
                        <Repeat className="h-9 w-9 text-stone-400 mx-auto mb-2" />
                        <p className="text-sm font-bold text-stone-700 dark:text-stone-300">Belum ada tagihan rutin.</p>
                        <p className="text-xs text-stone-400 mt-1">Tambahkan kos, WiFi, atau langganan agar tidak terlewat.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
