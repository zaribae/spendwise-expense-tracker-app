import { post } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { ArrowRight, Sparkles, Wallet, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import awsConfig from '../config.js';
import { formatIDR, getCategoryMeta, parseQuickPreview } from '../utils/categories';
import { useToast } from './Toast';

const EXAMPLE_CHIPS = ['beli kopi 15k', 'makan siang 35k', 'gaji bulanan 5jt'];

export default function QuickAddPalette({ isOpen, onClose, assets = [], onTransactionAdded }) {
    const { showToast } = useToast();
    const [text, setText] = useState('');
    const [selectedAssetId, setSelectedAssetId] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            if (!selectedAssetId && assets.length > 0) {
                setSelectedAssetId(assets[0].assetId);
            }
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [isOpen, assets, selectedAssetId]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const preview = useMemo(() => parseQuickPreview(text), [text]);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!text.trim() || loading) return;

        setLoading(true);
        try {
            const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
            await post({
                apiName: 'ExpenseTrackerAPI',
                path: '/process-text',
                options: {
                    headers: {
                        Authorization: authToken,
                        'x-api-key': awsConfig.API.REST.ExpenseTrackerAPI.apiKey,
                    },
                    body: {
                        text,
                        assetId: selectedAssetId,
                    },
                },
            }).response;

            setText('');
            onTransactionAdded();
            showToast(selectedAssetId ? 'Transaksi dicatat & saldo dompet diperbarui.' : 'Transaksi berhasil dicatat.');
            onClose();
        } catch (err) {
            if (err.response && err.response.status === 429) {
                showToast('Terlalu banyak permintaan, coba beberapa saat lagi.', 'error');
            } else {
                showToast('AI gagal memproses transaksi tersebut.', 'error');
            }
        }
        setLoading(false);
    };

    const previewMeta = preview ? getCategoryMeta(preview.category, preview.type) : null;
    const PreviewIcon = previewMeta?.icon;

    return (
        <div
            className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 p-4 animate-fade-in"
            onClick={onClose}
        >
            <div
                className="w-full max-w-xl bg-white dark:bg-[#161A18] rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-[#0E1110]/50">
                    <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                        <span className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                            AI Quick Entry
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold rounded bg-stone-200/70 dark:bg-stone-800 text-stone-500 dark:text-stone-400">
                            ESC
                        </kbd>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close quick add"
                            className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                            ref={inputRef}
                            type="text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder='Ketik natural, misal: "beli kopi 15k" atau "gaji 5jt"...'
                            className="flex-grow px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:ring-2 focus:ring-emerald-600 outline-none"
                            required
                        />
                        <button
                            type="submit"
                            disabled={loading || !text.trim()}
                            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold disabled:opacity-50 transition-colors"
                        >
                            <span>{loading ? 'Proses...' : 'Catat'}</span>
                            {!loading && <ArrowRight className="h-4 w-4" />}
                        </button>
                    </div>

                    {preview && PreviewIcon && (
                        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200/80 dark:border-stone-800">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className={`p-2 rounded-lg shrink-0 ${previewMeta.bg}`}>
                                    <PreviewIcon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                                        {preview.description}
                                    </p>
                                    <p className="text-[11px] text-stone-400 dark:text-stone-500">
                                        Pratinjau &bull; {preview.category}
                                    </p>
                                </div>
                            </div>
                            <span className={`text-sm font-bold tabular-nums shrink-0 ${
                                preview.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'
                            }`}>
                                {preview.type === 'income' ? '+' : '-'}{formatIDR(preview.amount)}
                            </span>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {EXAMPLE_CHIPS.map((example) => (
                                <button
                                    key={example}
                                    type="button"
                                    onClick={() => setText(example)}
                                    className="text-xs px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-stone-800 hover:border-emerald-500 transition-colors"
                                >
                                    {example}
                                </button>
                            ))}
                        </div>

                        {assets.length > 0 && (
                            <div className="flex items-center gap-1.5">
                                <Wallet className="h-3.5 w-3.5 text-stone-400" />
                                <select
                                    value={selectedAssetId}
                                    onChange={(e) => setSelectedAssetId(e.target.value)}
                                    aria-label="Wallet or Account"
                                    className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 outline-none"
                                >
                                    <option value="">Tanpa Dompet</option>
                                    {assets.map(asset => (
                                        <option key={asset.assetId} value={asset.assetId}>
                                            {asset.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
