import { Check, Copy, Plus, Receipt, Trash2, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { formatIDR } from '../utils/categories';
import { useToast } from './Toast';

export default function SplitBills({ splitBills = [], assets = [], onCreate, onToggleParticipant, onDelete }) {
    const { showToast } = useToast();
    const [filterStatus, setFilterStatus] = useState('OPEN');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [description, setDescription] = useState('');
    const [totalAmount, setTotalAmount] = useState('');
    const [participantsText, setParticipantsText] = useState('');
    const [includeSelf, setIncludeSelf] = useState(true);
    const [creditAssetId, setCreditAssetId] = useState(() => (assets[0]?.assetId || ''));

    const summary = useMemo(() => {
        let totalUnpaid = 0;
        let openCount = 0;
        let closedCount = 0;

        splitBills.forEach((b) => {
            const unpaidParticipants = (b.participants || []).filter((p) => p.status !== 'PAID');
            unpaidParticipants.forEach((p) => {
                totalUnpaid += Number(p.amountOwed || 0);
            });
            if (b.status === 'CLOSED' || unpaidParticipants.length === 0) closedCount += 1;
            else openCount += 1;
        });

        return { totalUnpaid, openCount, closedCount };
    }, [splitBills]);

    const filteredBills = useMemo(() => {
        if (filterStatus === 'ALL') return splitBills;
        return splitBills.filter((b) => (filterStatus === 'OPEN' ? b.status !== 'CLOSED' : b.status === 'CLOSED'));
    }, [splitBills, filterStatus]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const names = participantsText.split(',').map((s) => s.trim()).filter(Boolean);
        const amt = parseFloat(totalAmount);
        if (!description.trim() || Number.isNaN(amt) || amt <= 0 || names.length === 0) return;

        onCreate({
            description: description.trim(),
            totalAmount: amt,
            participants: names,
            includeSelf,
        });
        setDescription('');
        setTotalAmount('');
        setParticipantsText('');
        setIsFormOpen(false);
    };

    const handleCopyBill = async (bill) => {
        const unpaid = (bill.participants || []).filter((p) => p.status !== 'PAID');
        const lines = [
            `🧾 Patungan: ${bill.description}`,
            `Total: ${formatIDR(bill.totalAmount)} (${formatIDR(bill.amountPerPerson)}/orang)`,
            '',
            'Belum bayar:',
            ...(unpaid.length > 0 ? unpaid.map((p) => `• ${p.name}: ${formatIDR(p.amountOwed)}`) : ['Semua sudah lunas! 🎉']),
        ];
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            showToast('Tagihan disalin! Siap kirim ke WhatsApp/Telegram.');
        } catch {
            showToast('Gagal menyalin tagihan.', 'error');
        }
    };

    const confirmDelete = (splitId) => {
        Swal.fire({
            title: 'Hapus Split Bill?',
            text: 'Catatan patungan ini akan dihapus permanen.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#C85A32',
            confirmButtonText: 'Ya, hapus!',
        }).then((res) => {
            if (res.isConfirmed) onDelete(splitId);
        });
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Hero Summary */}
            <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white shadow-lg relative overflow-hidden">
                <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />
                <div className="flex flex-wrap items-start justify-between gap-4 relative z-10">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Total Piutang Aktif</p>
                        <h2 className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1">{formatIDR(summary.totalUnpaid)}</h2>
                        <p className="text-xs text-emerald-100/80 mt-2">
                            {summary.openCount} patungan aktif &bull; {summary.closedCount} selesai
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsFormOpen((v) => !v)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-bold text-sm shadow-sm transition-colors"
                    >
                        {isFormOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        <span>{isFormOpen ? 'Tutup Form' : 'Buat Patungan'}</span>
                    </button>
                </div>

                {assets.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs relative z-10">
                        <span className="text-emerald-100/80">Saat teman bayar, tambahkan ke dompet:</span>
                        <select
                            value={creditAssetId}
                            onChange={(e) => setCreditAssetId(e.target.value)}
                            className="px-2.5 py-1 rounded-lg bg-black/25 border border-white/15 text-white font-semibold outline-none"
                        >
                            <option value="" className="text-stone-900">Jangan ubah saldo</option>
                            {assets.map((a) => (
                                <option key={a.assetId} value={a.assetId} className="text-stone-900">
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* Inline Create Form */}
            {isFormOpen && (
                <form
                    onSubmit={handleSubmit}
                    className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-4 animate-fade-in"
                >
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">Buat Catatan Patungan Baru</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Keterangan</label>
                            <input
                                type="text"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Misal: Makan malam bareng"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Total Tagihan (Rp)</label>
                            <input
                                type="number"
                                min="1"
                                value={totalAmount}
                                onChange={(e) => setTotalAmount(e.target.value)}
                                placeholder="150000"
                                className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                                required
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
                            Nama Teman (pisahkan dengan koma)
                        </label>
                        <input
                            type="text"
                            value={participantsText}
                            onChange={(e) => setParticipantsText(e.target.value)}
                            placeholder="Andi, Budi, Citra"
                            className="w-full p-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                            required
                        />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-600 dark:text-stone-300 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={includeSelf}
                                onChange={(e) => setIncludeSelf(e.target.checked)}
                                className="h-4 w-4 accent-emerald-700 rounded"
                            />
                            Ikut patungan (total dibagi jumlah teman + saya)
                        </label>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-sm font-bold transition-colors"
                        >
                            Simpan Patungan
                        </button>
                    </div>
                </form>
            )}

            {/* Filter & List */}
            <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                        <Users className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                        Daftar Patungan
                    </h3>
                    <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                        {[
                            { id: 'OPEN', label: 'Aktif' },
                            { id: 'CLOSED', label: 'Lunas' },
                            { id: 'ALL', label: 'Semua' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilterStatus(tab.id)}
                                className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                                    filterStatus === tab.id
                                        ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                        : 'text-stone-600 dark:text-stone-300'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {filteredBills.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredBills.map((bill) => {
                            const isClosed = bill.status === 'CLOSED';
                            return (
                                <div
                                    key={bill.splitId}
                                    className="p-4 rounded-2xl bg-stone-50/70 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 flex flex-col justify-between gap-4"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <h4 className="font-bold text-stone-900 dark:text-stone-100">{bill.description}</h4>
                                            <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                                                Total {formatIDR(bill.totalAmount)} &bull; {formatIDR(bill.amountPerPerson)}/orang
                                            </p>
                                        </div>
                                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                            isClosed
                                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                                : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                        }`}>
                                            {isClosed ? 'Lunas' : 'Aktif'}
                                        </span>
                                    </div>

                                    <div className="space-y-2">
                                        {(bill.participants || []).map((p) => {
                                            const paid = p.status === 'PAID';
                                            return (
                                                <div key={p.name} className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-xl bg-white dark:bg-[#161A18] border border-stone-200/60 dark:border-stone-800">
                                                    <div>
                                                        <span className={`font-semibold ${paid ? 'line-through text-stone-400' : 'text-stone-800 dark:text-stone-200'}`}>
                                                            {p.name}
                                                        </span>
                                                        <span className="ml-2 text-stone-500 tabular-nums">{formatIDR(p.amountOwed)}</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => onToggleParticipant(bill.splitId, {
                                                            participantName: p.name,
                                                            status: paid ? 'UNPAID' : 'PAID',
                                                            creditAssetId: !paid ? creditAssetId : null,
                                                        })}
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                                                            paid
                                                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                                                                : 'bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white'
                                                        }`}
                                                    >
                                                        <Check className="h-3 w-3" />
                                                        {paid ? 'Lunas' : 'Tandai Lunas'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-stone-200/60 dark:border-stone-800">
                                        <button
                                            type="button"
                                            onClick={() => handleCopyBill(bill)}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                                        >
                                            <Copy className="h-3.5 w-3.5" />
                                            Salin Tagihan
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => confirmDelete(bill.splitId)}
                                            aria-label="Hapus patungan"
                                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="py-12 text-center">
                        <Receipt className="h-8 w-8 text-stone-400 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-stone-600 dark:text-stone-400">
                            Belum ada catatan patungan di kategori ini.
                        </p>
                        <p className="text-xs text-stone-400 dark:text-stone-500 mt-1">
                            Buat dari form di atas atau via Telegram Bot (contoh: &ldquo;makan 150k split sama Budi dan Andi&rdquo;).
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
