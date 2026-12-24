// src/components/ShiftTransactionModal.js
import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

export default function ShiftTransactionModal({ transaction, onSave, onClose }) {
    const [formData, setFormData] = useState({ amount: '', type: 'IN', description: '' });

    useEffect(() => {
        if (transaction) {
            setFormData({
                amount: transaction.amount,
                type: transaction.type,
                description: transaction.description
            });
        }
    }, [transaction]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave({ ...formData, amount: parseFloat(formData.amount) });
    };

    return (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 animate-fade-in">
            <div className="bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-800 p-6 rounded-3xl shadow-2xl w-full max-w-md">
                <div className="flex justify-between items-center mb-5">
                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Edit Shift Transaction</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close modal"
                        className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Description</label>
                        <input
                            type="text"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            className="w-full p-3 border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                            required
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Amount (Rp)</label>
                            <input
                                type="number"
                                name="amount"
                                value={formData.amount}
                                onChange={handleChange}
                                className="w-full p-3 border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 rounded-xl tabular-nums focus:ring-2 focus:ring-emerald-600 outline-none"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Type</label>
                            <select
                                name="type"
                                value={formData.type}
                                onChange={handleChange}
                                className="w-full p-3 border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                            >
                                <option value="IN">Pemasukan</option>
                                <option value="OUT">Pengeluaran</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t border-stone-100 dark:border-stone-800">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl font-medium"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl font-bold"
                        >
                            Save
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
