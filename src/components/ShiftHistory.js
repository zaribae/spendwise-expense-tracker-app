// src/components/ShiftHistory.js
import React, { useEffect, useState } from 'react';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;
const formatDate = (isoString) => new Date(isoString).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export default function ShiftHistory({ onApiCall }) {
    const [history, setHistory] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            setIsLoading(true);
            const data = await onApiCall('GET', '/shifts');
            setHistory(data || []);
            setIsLoading(false);
        };
        fetchHistory();
    }, [onApiCall]);

    if (isLoading) return <p className="text-sm text-stone-500 dark:text-stone-400">Loading shift history...</p>;

    return (
        <div className="bg-white dark:bg-[#161A18] p-5 sm:p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-4">Shift History</h2>
            <div className="space-y-4">
                {history.length > 0 ? history.map(shift => (
                    <div key={shift.shiftId} className="border border-stone-200/80 dark:border-stone-800 bg-stone-50/50 dark:bg-[#0E1110]/50 p-4 rounded-2xl">
                        <p className="font-bold text-base text-stone-900 dark:text-stone-100">Shift Started: {formatDate(shift.createdAt)}</p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 mb-3">Closed: {formatDate(shift.closedAt)}</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                            <StatCard title="Starting Cash" value={formatIDR(shift.startingCash)} />
                            <StatCard title="Expected" value={formatIDR(shift.expectedBalance)} />
                            <StatCard title="Physical" value={formatIDR(shift.physicalCash)} />
                            <StatCard title="Difference" value={formatIDR(shift.difference)} isDifference={true} />
                        </div>
                    </div>
                )) : <p className="text-center text-stone-500 dark:text-stone-400 py-8 text-sm">No closed shifts found.</p>}
            </div>
        </div>
    );
}

const StatCard = ({ title, value, isDifference = false }) => {
    const isZero = parseFloat(value.replace(/[^0-9-]/g, '')) === 0;
    let colorClass = 'text-stone-900 dark:text-stone-100';
    if (isDifference && !isZero) colorClass = 'text-[#C85A32] dark:text-[#F08C69]';
    if (isDifference && isZero) colorClass = 'text-emerald-700 dark:text-emerald-400';

    return (
        <div className="bg-white dark:bg-[#161A18] border border-stone-200/70 dark:border-stone-800 p-2.5 rounded-xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">{title}</p>
            <p className={`font-bold text-base tabular-nums mt-0.5 ${colorClass}`}>{value}</p>
        </div>
    );
};
