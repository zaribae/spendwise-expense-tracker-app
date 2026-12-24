import { get, post } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { ArrowRight, Sparkles, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import awsConfig from '../config.js';

const EXAMPLE_CHIPS = ['beli kopi 15k', 'makan siang 35k', 'gaji bulanan 5jt'];

export default function AddTransactionForm({ onTransactionAdded }) {
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [assets, setAssets] = useState([]);
    const [selectedAssetId, setSelectedAssetId] = useState('');

    useEffect(() => {
        const fetchAssets = async () => {
            try {
                const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
                const response = await get({
                    apiName: 'ExpenseTrackerAPI',
                    path: '/assets',
                    options: { headers: { Authorization: authToken } }
                }).response;
                const data = await response.body.json();
                setAssets(data || []);
                if (data && data.length > 0) setSelectedAssetId(data[0].assetId);
            } catch (error) {
                console.error("Error fetching assets:", error);
            }
        };
        fetchAssets();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!text.trim()) {
            Swal.fire({ icon: 'error', title: 'Oops...', text: 'Please enter a transaction.' });
            return;
        }

        if (assets.length > 0 && !selectedAssetId) {
            const result = await Swal.fire({
                title: 'No Wallet Selected',
                text: "You haven't selected a wallet. This transaction won't update your asset balances. Continue?",
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Yes, continue',
                cancelButtonText: 'No, let me select'
            });
            if (!result.isConfirmed) return;
        }

        setLoading(true);
        try {
            const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
            const requestOptions = {
                headers: {
                    Authorization: authToken,
                    'x-api-key': awsConfig.API.REST.ExpenseTrackerAPI.apiKey
                },
                body: {
                    text: text,
                    assetId: selectedAssetId
                }
            };

            await post({ apiName: 'ExpenseTrackerAPI', path: '/process-text', options: requestOptions }).response;

            setText('');
            onTransactionAdded();
            Swal.fire({
                icon: 'success',
                title: 'Transaction Added!',
                text: selectedAssetId ? 'Asset balance updated.' : 'Transaction saved.',
                timer: 2000,
                showConfirmButton: false
            });
        } catch (err) {
            if (err.response && err.response.status === 429) {
                Swal.fire({ icon: 'warning', title: 'Too Many Requests', text: 'Please wait a moment before trying again.' });
            } else {
                Swal.fire({ icon: 'error', title: 'Failed', text: 'The AI could not process this transaction.' });
            }
        }
        setLoading(false);
    };

    return (
        <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-xs font-bold">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Quick Entry
                    </span>
                    <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
                        Catat Transaksi
                    </h2>
                </div>

                {assets.length > 0 && (
                    <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-stone-400 shrink-0" />
                        <select
                            value={selectedAssetId}
                            onChange={(e) => setSelectedAssetId(e.target.value)}
                            aria-label="Wallet or Account"
                            className="text-sm font-medium px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 focus:ring-2 focus:ring-emerald-600 outline-none cursor-pointer"
                        >
                            <option value="">Tanpa Dompet</option>
                            {assets.map(asset => (
                                <option key={asset.assetId} value={asset.assetId}>
                                    {asset.name} ({asset.category})
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder='Ketik natural, misal: "beli kopi 15k" atau "gaji 5jt"...'
                        className="flex-grow w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:ring-2 focus:ring-emerald-600 dark:focus:ring-emerald-500 focus:outline-none transition-all"
                        required
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold py-3 px-6 rounded-xl disabled:opacity-50 transition-colors shadow-sm whitespace-nowrap"
                    >
                        <span>{loading ? 'Processing...' : 'Catat'}</span>
                        {!loading && <ArrowRight className="h-4 w-4" />}
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-xs text-stone-400 dark:text-stone-500">Contoh:</span>
                    {EXAMPLE_CHIPS.map((example) => (
                        <button
                            key={example}
                            type="button"
                            onClick={() => setText(example)}
                            className="text-xs px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-stone-800 hover:border-emerald-400 dark:hover:border-emerald-700 hover:text-emerald-800 dark:hover:text-emerald-300 transition-colors"
                        >
                            {example}
                        </button>
                    ))}
                </div>
            </form>
        </div>
    );
}
