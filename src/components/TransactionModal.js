import { get } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';

const expenseCategories = ['Food', 'Transport', 'Housing', 'Utilities', 'Entertainment', 'Health', 'Shopping', 'Education', 'Investment', 'Savings', 'Emergency Fund', 'Other'];

export default function TransactionModal({ transaction, onSave, onClose, selectedDate }) {
    const [formData, setFormData] = useState({
        amount: '',
        type: 'expense',
        category: 'Food',
        description: '',
        date: selectedDate,
        assetId: ''
    });

    const [assets, setAssets] = useState([]);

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
            } catch (error) {
                console.error("Error fetching assets:", error);
            }
        };
        fetchAssets();
    }, []);

    useEffect(() => {
        if (transaction) {
            setFormData({
                amount: transaction.amount,
                type: transaction.type,
                category: transaction.category,
                description: transaction.description,
                date: transaction.date,
                assetId: transaction.assetId || ''
            });
        } else {
            setFormData(prev => ({
                ...prev,
                date: selectedDate,
                assetId: assets.length > 0 ? assets[0].assetId : ''
            }));
        }
    }, [transaction, selectedDate, assets]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            ...formData,
            amount: parseFloat(formData.amount),
            assetId: formData.assetId || null
        };
        onSave(dataToSave, transaction?.transactionId);
    };

    return (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 animate-fade-in">
            <div className="bg-white dark:bg-[#161A18] p-6 sm:p-8 rounded-3xl shadow-2xl w-full max-w-lg border border-stone-200 dark:border-stone-800">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                        {transaction ? 'Edit' : 'Add'} Transaction
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Type</label>
                            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-[#0E1110] border border-stone-200/70 dark:border-stone-800">
                                <button
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, type: 'expense' }))}
                                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                                        formData.type === 'expense'
                                            ? 'bg-white dark:bg-[#161A18] text-[#C85A32] dark:text-[#F08C69] shadow-sm'
                                            : 'text-stone-500 dark:text-stone-400'
                                    }`}
                                >
                                    Expense
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, type: 'income' }))}
                                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                                        formData.type === 'income'
                                            ? 'bg-white dark:bg-[#161A18] text-emerald-700 dark:text-emerald-400 shadow-sm'
                                            : 'text-stone-500 dark:text-stone-400'
                                    }`}
                                >
                                    Income
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Wallet / Account</label>
                            <select
                                name="assetId"
                                value={formData.assetId}
                                onChange={handleChange}
                                className="w-full p-2.5 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all cursor-pointer"
                            >
                                <option value="">-- None --</option>
                                {assets.map(asset => (
                                    <option key={asset.assetId} value={asset.assetId}>
                                        {asset.name} ({asset.category})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Amount (Rp)</label>
                        <div className="relative">
                            <span className="absolute left-4 top-3.5 text-stone-400 font-semibold">Rp</span>
                            <input
                                name="amount"
                                type="number"
                                value={formData.amount}
                                onChange={handleChange}
                                className={`w-full p-3 pl-11 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all font-bold text-xl tabular-nums ${
                                    formData.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'
                                }`}
                                required
                                placeholder="0"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Description</label>
                        <input
                            type="text"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            className="w-full p-3 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
                            required
                            placeholder="What is this for?"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Category</label>
                            <select
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                className="w-full p-3 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all cursor-pointer disabled:opacity-50"
                                disabled={formData.type === 'income'}
                            >
                                {formData.type === 'income' ? <option>Income</option> : expenseCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Date</label>
                            <input
                                type="date"
                                name="date"
                                value={formData.date}
                                onChange={handleChange}
                                className="w-full p-3 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all cursor-pointer"
                                required
                            />
                        </div>
                    </div>

                    <div className="pt-5 flex justify-end gap-3 border-t border-stone-100 dark:border-stone-800">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-2.5 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl shadow-sm transition-all font-bold"
                        >
                            {transaction ? 'Update Transaction' : 'Save Transaction'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
