import { get } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { useEffect, useState } from 'react';
import {
    Area, AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis, YAxis
} from 'recharts';
import { useTheme } from '../hooks/useTheme';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(value)}`;
const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

export default function AssetHistoryChart({ assetId, assetName, color = '#047857' }) {
    const { isDark } = useTheme();
    const [historyData, setHistoryData] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            if (!assetId) return;
            setLoading(true);
            try {
                const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
                const response = await get({
                    apiName: 'ExpenseTrackerAPI',
                    path: `/assets/${assetId}/history`,
                    options: { headers: { Authorization: authToken } }
                }).response;
                const data = await response.body.json();
                setHistoryData(data);
            } catch (error) {
                console.error("Error fetching asset history:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, [assetId]);

    if (loading) return <div className="h-64 flex items-center justify-center text-stone-500 dark:text-stone-400 animate-pulse text-sm">Loading history...</div>;
    if (historyData.length < 2) return <div className="h-64 flex items-center justify-center text-stone-500 dark:text-stone-400 italic text-sm text-center px-4">Not enough data to show history trend. Update this asset&apos;s value to build history.</div>;

    const tickColor = isDark ? '#A8A29E' : '#57534E';
    const gridColor = isDark ? '#292E2B' : '#E7E5E4';

    return (
        <div className="bg-white dark:bg-[#161A18] p-4 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
            <h4 className="text-base font-bold text-stone-900 dark:text-stone-100 mb-4">History: {assetName}</h4>
            <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={historyData}>
                        <defs>
                            <linearGradient id={`color-${assetId}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={color} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                        <XAxis
                            dataKey="date"
                            tickFormatter={formatDate}
                            tick={{ fontSize: 12, fill: tickColor }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            tickFormatter={formatIDR}
                            tick={{ fontSize: 12, fill: tickColor }}
                            axisLine={false}
                            tickLine={false}
                            width={80}
                        />
                        <Tooltip
                            formatter={(value) => [`Rp${new Intl.NumberFormat('id-ID').format(value)}`, 'Value']}
                            labelFormatter={(label) => new Date(label).toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            contentStyle={{
                                borderRadius: '0.75rem',
                                border: isDark ? '1px solid #292E2B' : '1px solid #E7E5E4',
                                backgroundColor: isDark ? '#161A18' : '#FFFFFF',
                                color: isDark ? '#F5F5F4' : '#1C1917',
                                boxShadow: '0 4px 12px rgb(0 0 0 / 0.1)'
                            }}
                        />
                        <Area type="monotone" dataKey="amount" stroke={color} strokeWidth={2.5} fillOpacity={1} fill={`url(#color-${assetId})`} />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
