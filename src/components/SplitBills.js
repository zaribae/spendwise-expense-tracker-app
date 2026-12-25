import { Camera, Check, Copy, Loader2, Plus, Receipt, Sparkles, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import { formatIDR } from '../utils/categories';
import { calculateItemizedSplit } from '../utils/splitReceipt';
import { useToast } from './Toast';

function compressImageToBase64(file, maxDim = 1280) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.75));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

export default function SplitBills({ splitBills = [], assets = [], onCreate, onParseReceipt, onToggleParticipant, onDelete }) {
    const { showToast } = useToast();
    const [filterStatus, setFilterStatus] = useState('OPEN');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [createMode, setCreateMode] = useState('EQUAL');
    const [description, setDescription] = useState('');
    const [totalAmount, setTotalAmount] = useState('');
    const [participantsText, setParticipantsText] = useState('');
    const [includeSelf, setIncludeSelf] = useState(true);
    const [creditAssetId, setCreditAssetId] = useState(() => (assets[0]?.assetId || ''));

    // AI Receipt Scan state
    const [receiptImage, setReceiptImage] = useState('');
    const [receiptNote, setReceiptNote] = useState('');
    const [isScanning, setIsScanning] = useState(false);
    const [people, setPeople] = useState(['Saya']);
    const [newPersonName, setNewPersonName] = useState('');
    const [scannedItems, setScannedItems] = useState([]);
    const [tax, setTax] = useState('0');
    const [service, setService] = useState('0');
    const [discount, setDiscount] = useState('0');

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

    const itemizedCalc = useMemo(
        () => calculateItemizedSplit({
            items: scannedItems,
            tax: Number(tax || 0),
            service: Number(service || 0),
            discount: Number(discount || 0),
        }),
        [scannedItems, tax, service, discount]
    );

    const handleImageSelect = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const b64 = await compressImageToBase64(file);
            setReceiptImage(b64);
        } catch {
            showToast('Gagal membaca gambar struk.', 'error');
        }
    };

    const handleScanReceipt = async () => {
        if (!onParseReceipt || (!receiptImage && !receiptNote.trim())) return;
        setIsScanning(true);
        try {
            const res = await onParseReceipt({ imageBase64: receiptImage, note: receiptNote.trim() });
            if (res?.storeName) setDescription(res.storeName);
            const extractedPeople = Array.from(new Set(['Saya', ...(res?.participants || [])]));
            setPeople(extractedPeople);
            setScannedItems(
                (res?.items || []).map((it, idx) => ({
                    id: `${Date.now()}-${idx}`,
                    name: it.name || '',
                    price: String(it.price || 0),
                    assignedTo: Array.isArray(it.suggestedAssignees) ? it.suggestedAssignees : [],
                }))
            );
            setTax(String(res?.tax || 0));
            setService(String(res?.service || 0));
            setDiscount(String(res?.discount || 0));
            showToast('Struk berhasil dipindai! Klik nama teman di tiap item.');
        } catch {
            // toast handled by handleApiCall
        } finally {
            setIsScanning(false);
        }
    };

    const addPerson = () => {
        const name = newPersonName.trim();
        if (!name || people.includes(name)) return;
        setPeople((prev) => [...prev, name]);
        setNewPersonName('');
    };

    const toggleItemAssignee = (itemId, person) => {
        setScannedItems((prev) => prev.map((it) => {
            if (it.id !== itemId) return it;
            const has = it.assignedTo.includes(person);
            return {
                ...it,
                assignedTo: has ? it.assignedTo.filter((p) => p !== person) : [...it.assignedTo, person],
            };
        }));
    };

    const handleItemizedSubmit = (e) => {
        e.preventDefault();
        const friendsBreakdown = itemizedCalc.breakdown.filter((b) => b.name.toLowerCase() !== 'saya' && b.total > 0);
        if (!description.trim() || itemizedCalc.grandTotal <= 0 || friendsBreakdown.length === 0) return;

        onCreate({
            description: description.trim(),
            totalAmount: itemizedCalc.grandTotal,
            participants: friendsBreakdown.map((b) => ({
                name: b.name,
                amountOwed: b.total,
                items: b.items,
            })),
        });
        setDescription('');
        setReceiptImage('');
        setReceiptNote('');
        setPeople(['Saya']);
        setScannedItems([]);
        setTax('0');
        setService('0');
        setDiscount('0');
        setIsFormOpen(false);
    };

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
        const perPersonSuffix = bill.splitMode !== 'ITEMIZED' && Number(bill.amountPerPerson) > 0
            ? ` (${formatIDR(bill.amountPerPerson)}/orang)`
            : ' (Per Item)';
        const lines = [
            `🧾 Patungan: ${bill.description || 'Split Bill'}`,
            `Total: ${formatIDR(bill.totalAmount)}${perPersonSuffix}`,
            '',
            'Belum bayar:',
            ...(unpaid.length > 0
                ? unpaid.map((p) => {
                    const itemNote = Array.isArray(p.items) && p.items.length > 0 ? ` [${p.items.join(', ')}]` : '';
                    return `• ${p.name}: ${formatIDR(p.amountOwed)}${itemNote}`;
                })
                : ['Semua sudah lunas! 🎉']),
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
                <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-5 animate-fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">Buat Catatan Patungan Baru</h3>
                        <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                            <button
                                type="button"
                                onClick={() => setCreateMode('EQUAL')}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                    createMode === 'EQUAL'
                                        ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                        : 'text-stone-600 dark:text-stone-300'
                                }`}
                            >
                                Bagi Rata
                            </button>
                            <button
                                type="button"
                                onClick={() => setCreateMode('SCAN')}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                                    createMode === 'SCAN'
                                        ? 'bg-emerald-800 text-white dark:bg-emerald-600 shadow-sm'
                                        : 'text-stone-600 dark:text-stone-300'
                                }`}
                            >
                                <Sparkles className="h-3.5 w-3.5" /> Scan Struk AI
                            </button>
                        </div>
                    </div>

                    {createMode === 'EQUAL' ? (
                        <form onSubmit={handleSubmit} className="space-y-4">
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
                    ) : (
                        <form onSubmit={handleItemizedSubmit} className="space-y-5">
                            {/* Upload & AI Scan */}
                            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-[#0E1110] border border-dashed border-stone-300 dark:border-stone-700 space-y-3">
                                <div className="flex flex-wrap items-center gap-3">
                                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-200 cursor-pointer hover:border-emerald-600">
                                        <Camera className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                                        <span>{receiptImage ? 'Ganti Foto Struk' : 'Upload Foto Struk'}</span>
                                        <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                                    </label>
                                    {receiptImage && (
                                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                            Foto siap dipindai ✓
                                        </span>
                                    )}
                                </div>
                                <textarea
                                    rows={2}
                                    value={receiptNote}
                                    onChange={(e) => setReceiptNote(e.target.value)}
                                    placeholder="Catatan opsional untuk AI (contoh: Budi pesan ramen & ocha, Andi gyoza, saya kopi)"
                                    className="w-full p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-xs text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={isScanning || (!receiptImage && !receiptNote.trim())}
                                        onClick={handleScanReceipt}
                                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-bold disabled:opacity-40 transition-colors"
                                    >
                                        {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                                        <span>{isScanning ? 'Memindai Struk...' : 'Scan Struk dengan AI'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setScannedItems((prev) => [...prev, { id: `${Date.now()}`, name: '', price: '', assignedTo: [] }])}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-white dark:hover:bg-[#161A18]"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Tambah Item Manual
                                    </button>
                                </div>
                            </div>

                            {/* Keterangan & Peserta */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Keterangan / Nama Resto</label>
                                    <input
                                        type="text"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="Misal: Ramen Ya"
                                        className="w-full p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-sm text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Tambah Peserta</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={newPersonName}
                                            onChange={(e) => setNewPersonName(e.target.value)}
                                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPerson(); } }}
                                            placeholder="Nama teman..."
                                            className="flex-1 p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-sm text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                        />
                                        <button
                                            type="button"
                                            onClick={addPerson}
                                            className="px-3 rounded-xl bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-xs font-bold"
                                        >
                                            <UserPlus className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                        {people.map((p) => (
                                            <span key={p} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                                                {p}
                                                {p !== 'Saya' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setPeople((prev) => prev.filter((x) => x !== p));
                                                            setScannedItems((prev) => prev.map((it) => ({ ...it, assignedTo: it.assignedTo.filter((x) => x !== p) })));
                                                        }}
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                )}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Item Assignment List */}
                            {scannedItems.length > 0 && (
                                <div className="space-y-2.5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                                        Klik nama untuk assign item (bisa pilih &gt;1 orang jika patungan):
                                    </p>
                                    {scannedItems.map((it) => (
                                        <div key={it.id} className="p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800 space-y-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={it.name}
                                                    onChange={(e) => setScannedItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)))}
                                                    placeholder="Nama menu"
                                                    className="flex-1 p-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-xs font-semibold text-stone-900 dark:text-stone-100"
                                                />
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={it.price}
                                                    onChange={(e) => setScannedItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, price: e.target.value } : x)))}
                                                    placeholder="Harga"
                                                    className="w-28 p-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-xs tabular-nums text-stone-900 dark:text-stone-100"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setScannedItems((prev) => prev.filter((x) => x.id !== it.id))}
                                                    className="p-1.5 text-stone-400 hover:text-red-500"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                {people.map((person) => {
                                                    const selected = it.assignedTo.includes(person);
                                                    return (
                                                        <button
                                                            key={person}
                                                            type="button"
                                                            onClick={() => toggleItemAssignee(it.id, person)}
                                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                                                selected
                                                                    ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                                                                    : 'bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300'
                                                            }`}
                                                        >
                                                            {person}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}

                                    {/* Tax / Service / Discount */}
                                    <div className="grid grid-cols-3 gap-3 pt-2">
                                        <div>
                                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">Pajak (Rp)</label>
                                            <input type="number" min="0" value={tax} onChange={(e) => setTax(e.target.value)} className="w-full p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-xs tabular-nums" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">Service (Rp)</label>
                                            <input type="number" min="0" value={service} onChange={(e) => setService(e.target.value)} className="w-full p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-xs tabular-nums" />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-bold uppercase text-stone-400 mb-1">Diskon (Rp)</label>
                                            <input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full p-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-xs tabular-nums" />
                                        </div>
                                    </div>

                                    {/* Live Summary */}
                                    <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 space-y-1.5">
                                        <div className="flex items-center justify-between text-xs font-bold text-emerald-950 dark:text-emerald-200">
                                            <span>Ringkasan (+ Pajak/Service proporsional)</span>
                                            <span className="tabular-nums">Total: {formatIDR(itemizedCalc.grandTotal)}</span>
                                        </div>
                                        {itemizedCalc.unassignedCount > 0 && (
                                            <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                                {itemizedCalc.unassignedCount} item belum di-assign ke siapa pun.
                                            </p>
                                        )}
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {itemizedCalc.breakdown.map((b) => (
                                                <span key={b.name} className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#161A18] text-xs font-semibold text-stone-800 dark:text-stone-200 tabular-nums border border-stone-200/70 dark:border-stone-800">
                                                    {b.name}: {formatIDR(b.total)}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={!description.trim() || itemizedCalc.breakdown.filter((b) => b.name.toLowerCase() !== 'saya' && b.total > 0).length === 0}
                                    className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-sm font-bold disabled:opacity-40 transition-colors"
                                >
                                    Simpan Patungan Per Item
                                </button>
                            </div>
                        </form>
                    )}
                </div>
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
                                            <h4 className="font-bold text-stone-900 dark:text-stone-100">{bill.description || 'Patungan'}</h4>
                                            <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums mt-0.5">
                                                Total {formatIDR(bill.totalAmount)} &bull; {bill.splitMode === 'ITEMIZED' || !Number(bill.amountPerPerson) ? 'Per Item' : `${formatIDR(bill.amountPerPerson)}/orang`}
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
                                                    <div className="min-w-0">
                                                        <span className={`font-semibold ${paid ? 'line-through text-stone-400' : 'text-stone-800 dark:text-stone-200'}`}>
                                                            {p.name}
                                                        </span>
                                                        <span className="ml-2 text-stone-500 tabular-nums">{formatIDR(p.amountOwed)}</span>
                                                        {Array.isArray(p.items) && p.items.length > 0 && (
                                                            <p className="text-[10px] text-stone-400 dark:text-stone-500 truncate">{p.items.join(', ')}</p>
                                                        )}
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
