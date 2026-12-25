import { Check, Plus, Target, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { formatIDR } from '../utils/categories';

const GOAL_CATEGORIES = ['Emergency Fund', 'Savings', 'Investment', 'Travel', 'Gadget', 'Housing', 'Education', 'Other'];

export default function SavingsGoals({ goals = [], assets = [], onCreate, onTopUp, onDelete }) {
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [name, setName] = useState('');
    const [targetAmount, setTargetAmount] = useState('');
    const [currentAmount, setCurrentAmount] = useState('');
    const [targetDate, setTargetDate] = useState('');
    const [category, setCategory] = useState('Savings');

    const [topUpGoalId, setTopUpGoalId] = useState(null);
    const [topUpAmount, setTopUpAmount] = useState('');
    const [sourceAssetId, setSourceAssetId] = useState(() => (assets[0]?.assetId || ''));

    const summary = useMemo(() => {
        const totalSaved = goals.reduce((s, g) => s + Number(g.currentAmount || 0), 0);
        const totalTarget = goals.reduce((s, g) => s + Number(g.targetAmount || 0), 0);
        const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;
        return { totalSaved, totalTarget, overallPct };
    }, [goals]);

    const handleCreate = (e) => {
        e.preventDefault();
        const target = parseFloat(targetAmount);
        if (!name.trim() || Number.isNaN(target) || target <= 0) return;

        onCreate({
            name: name.trim(),
            targetAmount: target,
            currentAmount: parseFloat(currentAmount) || 0,
            targetDate,
            category,
        });
        setName('');
        setTargetAmount('');
        setCurrentAmount('');
        setTargetDate('');
        setIsFormOpen(false);
    };

    const handleSaveTopUp = (goalId) => {
        const amt = parseFloat(topUpAmount);
        if (Number.isNaN(amt) || amt <= 0) return;
        onTopUp(goalId, { topUpAmount: amt, sourceAssetId: sourceAssetId || null });
        setTopUpGoalId(null);
        setTopUpAmount('');
    };

    const confirmDelete = (goalId) => {
        Swal.fire({
            title: 'Hapus Target Tabungan?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#C85A32',
            confirmButtonText: 'Ya, hapus!',
        }).then((res) => {
            if (res.isConfirmed) onDelete(goalId);
        });
    };

    const calcMonthlyNeed = (remaining, tDate) => {
        if (!tDate || remaining <= 0) return null;
        const now = new Date();
        const target = new Date(tDate + 'T00:00:00');
        const months = Math.max(1, (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth()) + 1);
        return Math.ceil(remaining / months);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Hero Summary */}
            <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white shadow-lg relative overflow-hidden">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />
                <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Total Dana Target Terkumpul</p>
                        <h2 className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">{formatIDR(summary.totalSaved)}</h2>
                        <p className="text-xs text-emerald-100/80 mt-2 tabular-nums">
                            dari target {formatIDR(summary.totalTarget)} ({summary.overallPct}%)
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsFormOpen((v) => !v)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-sm shadow-sm transition-colors"
                    >
                        {isFormOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        <span>{isFormOpen ? 'Tutup Form' : 'Target Baru'}</span>
                    </button>
                </div>
            </div>

            {isFormOpen && (
                <form
                    onSubmit={handleCreate}
                    className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-4 animate-fade-in"
                >
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">Buat Target Tabungan</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Nama Target</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Misal: Dana Darurat, Liburan Jepang"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Target Nominal (Rp)</label>
                            <input
                                type="number"
                                min="1"
                                value={targetAmount}
                                onChange={(e) => setTargetAmount(e.target.value)}
                                placeholder="10000000"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Saldo Awal (Rp)</label>
                            <input
                                type="number"
                                min="0"
                                value={currentAmount}
                                onChange={(e) => setCurrentAmount(e.target.value)}
                                placeholder="0"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Target Tanggal</label>
                                <input
                                    type="date"
                                    value={targetDate}
                                    onChange={(e) => setTargetDate(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Kategori</label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none"
                                >
                                    {GOAL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-sm font-bold transition-colors"
                        >
                            Simpan Target
                        </button>
                    </div>
                </form>
            )}

            {/* Goals Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {goals.length > 0 ? goals.map((goal) => {
                    const curr = Number(goal.currentAmount || 0);
                    const target = Number(goal.targetAmount || 1);
                    const pct = Math.min(100, Math.round((curr / target) * 100));
                    const remaining = Math.max(0, target - curr);
                    const monthlyNeed = calcMonthlyNeed(remaining, goal.targetDate);
                    const isToppingUp = topUpGoalId === goal.goalId;

                    return (
                        <div
                            key={goal.goalId}
                            className="bg-white dark:bg-[#161A18] p-5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex flex-col justify-between gap-4"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                        <Target className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-stone-900 dark:text-stone-100">{goal.name}</h4>
                                        <p className="text-xs text-stone-400 dark:text-stone-500">
                                            {goal.category} {goal.targetDate ? `• Target ${goal.targetDate}` : ''}
                                        </p>
                                    </div>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 tabular-nums">
                                    {pct}%
                                </span>
                            </div>

                            <div>
                                <div className="flex justify-between text-xs font-semibold mb-1.5 tabular-nums">
                                    <span className="text-stone-900 dark:text-stone-100">{formatIDR(curr)}</span>
                                    <span className="text-stone-400">{formatIDR(target)}</span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                                    <div className="h-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                                </div>
                                {monthlyNeed && (
                                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-2 tabular-nums">
                                        Rekomendasi sisihkan <strong className="text-emerald-700 dark:text-emerald-400">{formatIDR(monthlyNeed)}/siklus</strong>
                                    </p>
                                )}
                            </div>

                            {isToppingUp ? (
                                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                                    <div className="flex gap-2">
                                        <input
                                            type="number"
                                            min="1"
                                            autoFocus
                                            value={topUpAmount}
                                            onChange={(e) => setTopUpAmount(e.target.value)}
                                            placeholder="Nominal nabung (Rp)"
                                            className="flex-1 px-3 py-1.5 text-sm rounded-xl border border-emerald-500 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleSaveTopUp(goal.goalId)}
                                            aria-label="Confirm top up"
                                            className="p-2 rounded-xl bg-emerald-700 text-white"
                                        >
                                            <Check className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTopUpGoalId(null)}
                                            aria-label="Cancel top up"
                                            className="p-2 rounded-xl bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    {assets.length > 0 && (
                                        <select
                                            value={sourceAssetId}
                                            onChange={(e) => setSourceAssetId(e.target.value)}
                                            className="w-full px-3 py-1.5 text-xs rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200"
                                        >
                                            <option value="">Tanpa potong saldo dompet</option>
                                            {assets.map((a) => <option key={a.assetId} value={a.assetId}>Potong dari: {a.name}</option>)}
                                        </select>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-stone-800">
                                    <button
                                        type="button"
                                        onClick={() => { setTopUpGoalId(goal.goalId); setTopUpAmount(''); }}
                                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Tambah Dana
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => confirmDelete(goal.goalId)}
                                        aria-label="Delete goal"
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                }) : (
                    <div className="col-span-full py-14 text-center bg-white dark:bg-[#161A18] rounded-2xl border border-dashed border-stone-300 dark:border-stone-700">
                        <Target className="h-9 w-9 text-stone-400 mx-auto mb-2" />
                        <p className="text-sm font-bold text-stone-700 dark:text-stone-300">Belum ada target tabungan.</p>
                        <p className="text-xs text-stone-400 mt-1">Klik &ldquo;Target Baru&rdquo; untuk mulai menabung terarah.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
