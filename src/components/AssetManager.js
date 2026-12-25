import { get } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import {
    ArrowDownRight,
    ArrowLeftRight,
    ArrowUpRight,
    Bitcoin,
    Building2,
    Car,
    Check,
    Coins,
    Eye,
    EyeOff,
    Home,
    Landmark,
    LayoutGrid,
    Package,
    Pencil,
    Plus,
    Smartphone,
    TrendingUp,
    Wallet,
    X
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Swal from 'sweetalert2';
import { useTheme } from '../hooks/useTheme';
import { toMonthKey } from '../utils/cycle';
import AssetHistoryChart from './AssetHistory';

const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;
const assetCategories = ['Cash', 'Bank', 'E-Wallet', 'Investment', 'Stock', 'Crypto', 'Property', 'Vehicle', 'Gold', 'Other'];
const COLORS = ['#047857', '#0D9488', '#D97706', '#C85A32', '#6366F1', '#DB2777', '#65A30D', '#14B8A6', '#F59E0B', '#78716C'];

const LIQUID_CATS = ['Cash', 'Bank', 'E-Wallet'];
const INVEST_CATS = ['Investment', 'Stock', 'Crypto', 'Gold'];

const getCategoryIcon = (category) => {
    switch (category) {
        case 'Cash': return Wallet;
        case 'Bank': return Building2;
        case 'E-Wallet': return Smartphone;
        case 'Investment': return TrendingUp;
        case 'Stock': return Landmark;
        case 'Crypto': return Bitcoin;
        case 'Property': return Home;
        case 'Vehicle': return Car;
        case 'Gold': return Coins;
        default: return Package;
    }
};

export default function AssetManager({ assets, onAdd, onUpdate, onDelete, onTransfer }) {
    const { isDark } = useTheme();
    const [isFormVisible, setIsFormVisible] = useState(false);
    const [isTransferOpen, setIsTransferOpen] = useState(false);
    const [transferData, setTransferData] = useState({ fromAssetId: '', toAssetId: '', amount: '', adminFee: '', note: '' });
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [formData, setFormData] = useState({ name: '', amount: '', category: 'Cash', description: '' });
    const [netWorthHistory, setNetWorthHistory] = useState([]);
    const [isTrendLoading, setIsTrendLoading] = useState(false);
    const [activeFilter, setActiveFilter] = useState('Semua');
    const [hideBalance, setHideBalance] = useState(false);
    const [quickEditId, setQuickEditId] = useState(null);
    const [quickEditAmount, setQuickEditAmount] = useState('');

    const displayAmount = (val) => (hideBalance ? 'Rp ••••••' : formatIDR(val));

    const totalNetWorth = useMemo(() => assets.reduce((sum, a) => sum + Number(a.amount || 0), 0), [assets]);

    const liquidityBuckets = useMemo(() => {
        const buckets = [
            { label: 'Uang Cair', hint: 'Cash, Bank, E-Wallet', total: 0, count: 0, accent: 'text-emerald-700 dark:text-emerald-400' },
            { label: 'Investasi', hint: 'Saham, Crypto, Emas', total: 0, count: 0, accent: 'text-teal-700 dark:text-teal-400' },
            { label: 'Aset Tetap', hint: 'Properti, Kendaraan', total: 0, count: 0, accent: 'text-amber-700 dark:text-amber-400' },
        ];

        assets.forEach((a) => {
            const amt = Number(a.amount || 0);
            if (LIQUID_CATS.includes(a.category)) {
                buckets[0].total += amt;
                buckets[0].count += 1;
            } else if (INVEST_CATS.includes(a.category)) {
                buckets[1].total += amt;
                buckets[1].count += 1;
            } else {
                buckets[2].total += amt;
                buckets[2].count += 1;
            }
        });

        return buckets;
    }, [assets]);

    useEffect(() => {
        const fetchTotalHistory = async () => {
            if (!assets || assets.length === 0) {
                const currentMonthStr = new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
                setNetWorthHistory([{ date: currentMonthStr, totalAmount: totalNetWorth }]);
                return;
            }

            setIsTrendLoading(true);
            try {
                const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();

                const historyPromises = assets.map(async (asset) => {
                    try {
                        const response = await get({
                            apiName: 'ExpenseTrackerAPI',
                            path: `/assets/${asset.assetId}/history`,
                            options: { headers: { Authorization: authToken } }
                        }).response;
                        const data = await response.body.json();
                        return data.map(item => ({ ...item, assetId: asset.assetId }));
                    } catch (err) {
                        console.error(`Gagal mengambil riwayat untuk aset ${asset.assetId}`, err);
                        return [];
                    }
                });

                const historyResults = await Promise.all(historyPromises);
                const rawHistory = historyResults.flat();

                const monthlyAssetMap = {};
                rawHistory.sort((a, b) => new Date(a.date) - new Date(b.date));

                rawHistory.forEach(item => {
                    const monthKey = item.date.substring(0, 7);
                    if (!monthlyAssetMap[monthKey]) {
                        monthlyAssetMap[monthKey] = {};
                    }
                    monthlyAssetMap[monthKey][item.assetId] = Number(item.amount);
                });

                const processedHistory = Object.keys(monthlyAssetMap).map(monthKey => {
                    const assetsInMonth = monthlyAssetMap[monthKey];
                    const monthTotal = Object.values(assetsInMonth).reduce((sum, val) => sum + val, 0);

                    const [year, month] = monthKey.split('-');
                    const dateObj = new Date(year, month - 1);
                    const formattedDate = dateObj.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

                    return {
                        monthKey,
                        date: formattedDate,
                        totalAmount: monthTotal
                    };
                });

                const now = new Date();
                const currentMonthKey = toMonthKey(now.getFullYear(), now.getMonth());
                const hasCurrentMonth = processedHistory.some(h => h.monthKey === currentMonthKey);

                if (!hasCurrentMonth) {
                    const currentFormatted = new Date().toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
                    processedHistory.push({
                        monthKey: currentMonthKey,
                        date: currentFormatted,
                        totalAmount: totalNetWorth
                    });
                } else {
                    processedHistory[processedHistory.length - 1].totalAmount = totalNetWorth;
                }

                setNetWorthHistory(processedHistory);

            } catch (error) {
                console.error("Error mengagregasi riwayat net worth:", error);
            } finally {
                setIsTrendLoading(false);
            }
        };

        fetchTotalHistory();
    }, [assets, totalNetWorth]);

    const chartData = useMemo(() => {
        const grouped = {};
        assets.forEach(a => {
            grouped[a.category] = (grouped[a.category] || 0) + a.amount;
        });
        return Object.keys(grouped).map(k => ({ name: k, value: grouped[k] }));
    }, [assets]);

    const sortedChartData = useMemo(() => {
        return [...chartData].sort((a, b) => b.value - a.value).slice(0, 3);
    }, [chartData]);

    const trend = useMemo(() => {
        if (netWorthHistory.length === 0 || totalNetWorth === 0) return null;
        if (netWorthHistory.length === 1) {
            return { diff: 0, percent: 0, isPositive: true };
        }
        const previousMonthValue = netWorthHistory[netWorthHistory.length - 2].totalAmount;
        if (previousMonthValue === 0) return null;

        const diff = totalNetWorth - previousMonthValue;
        const percent = (diff / previousMonthValue) * 100;

        return {
            diff,
            percent: Math.abs(percent),
            isPositive: diff >= 0
        };
    }, [netWorthHistory, totalNetWorth]);

    const availableFilters = ['Semua', ...Array.from(new Set(assets.map(a => a.category)))];

    const filteredAssets = useMemo(() => {
        let filtered = activeFilter === 'Semua' ? assets : assets.filter(a => a.category === activeFilter);
        return [...filtered].sort((a, b) => b.amount - a.amount);
    }, [assets, activeFilter]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const payload = { ...formData, amount: parseFloat(formData.amount) };
        if (selectedAsset) {
            onUpdate(payload, selectedAsset.assetId);
        } else {
            onAdd(payload);
        }
        closeForm();
    };

    const handleQuickSave = (e, asset) => {
        e.stopPropagation();
        const parsed = parseFloat(quickEditAmount);
        if (Number.isNaN(parsed) || parsed < 0) return;
        onUpdate(
            {
                name: asset.name,
                category: asset.category,
                description: asset.description || '',
                amount: parsed,
            },
            asset.assetId
        );
        setQuickEditId(null);
        setQuickEditAmount('');
    };

    const handleAssetClick = (asset) => {
        if (quickEditId === asset.assetId) return;
        setSelectedAsset(asset);
        setFormData({ name: asset.name, amount: asset.amount, category: asset.category, description: asset.description });
        setIsFormVisible(true);
    };

    const closeForm = () => {
        setIsFormVisible(false);
        setSelectedAsset(null);
        setFormData({ name: '', amount: '', category: 'Cash', description: '' });
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Delete Asset?',
            text: "This will remove this asset and its history.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#C85A32',
            confirmButtonText: 'Yes, delete it!'
        }).then((result) => {
            if (result.isConfirmed) {
                onDelete(id);
                closeForm();
            }
        });
    };

    const getCategoryColor = (cat) => COLORS[assetCategories.indexOf(cat) % COLORS.length];
    const tooltipStyle = {
        borderRadius: '12px',
        border: isDark ? '1px solid #292E2B' : '1px solid #E7E5E4',
        backgroundColor: isDark ? '#161A18' : '#FFFFFF',
        color: isDark ? '#F5F5F4' : '#1C1917',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Top Summary & Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-3xl p-6 md:p-8 shadow-lg bg-gradient-to-br from-[#0B3D2C] via-[#0F5132] to-[#0A2E21] text-white flex flex-col justify-between relative overflow-hidden">
                    <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />

                    <div className="flex flex-wrap justify-between items-start gap-3 mb-6 relative z-10">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                <p className="text-xs font-bold text-emerald-200/80 uppercase tracking-wider">Total Net Worth</p>
                                <button
                                    type="button"
                                    onClick={() => setHideBalance((prev) => !prev)}
                                    aria-label="Toggle balance visibility"
                                    title={hideBalance ? 'Tampilkan Saldo' : 'Sembunyikan Saldo'}
                                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 transition-colors"
                                >
                                    {hideBalance ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                </button>
                            </div>
                            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight tabular-nums">
                                {displayAmount(totalNetWorth)}
                            </h2>

                            {isTrendLoading ? (
                                <div className="inline-flex items-center gap-2 mt-3 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-emerald-100 animate-pulse">
                                    <span className="w-3.5 h-3.5 border-2 border-emerald-200/40 border-t-white rounded-full animate-spin" />
                                    <span>Menghitung tren...</span>
                                </div>
                            ) : trend && (
                                <div className={`inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full text-xs font-semibold tabular-nums ${
                                    trend.isPositive
                                        ? 'bg-emerald-400/20 text-emerald-100'
                                        : 'bg-orange-400/25 text-orange-200'
                                }`}>
                                    {trend.isPositive ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                                    <span>{trend.isPositive ? '+' : ''}{hideBalance ? '••••' : formatIDR(trend.diff)} ({trend.percent.toFixed(1)}%)</span>
                                </div>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {onTransfer && assets.length >= 2 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTransferData({
                                            fromAssetId: assets[0]?.assetId || '',
                                            toAssetId: assets[1]?.assetId || '',
                                            amount: '',
                                            adminFee: '',
                                            note: '',
                                        });
                                        setIsTransferOpen(true);
                                    }}
                                    className="px-3.5 py-2 whitespace-nowrap bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-xl font-bold transition-all flex items-center gap-2 text-sm"
                                >
                                    <ArrowLeftRight size={16} /> Transfer
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => { setIsFormVisible(true); setSelectedAsset(null); setFormData({ name: '', amount: '', category: 'Cash', description: '' }); }}
                                className="px-4 py-2 whitespace-nowrap bg-white text-emerald-950 hover:bg-emerald-50 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2 text-sm"
                            >
                                <Plus size={18} /> Tambah Aset
                            </button>
                        </div>
                    </div>

                    <div className="h-40 w-full mt-2 -mx-2 relative z-10">
                        {netWorthHistory.length > 1 ? (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={netWorthHistory} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6EE7B7" stopOpacity={0.45} />
                                            <stop offset="95%" stopColor="#6EE7B7" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="date" hide />
                                    <YAxis domain={['auto', 'auto']} hide />
                                    <Tooltip
                                        formatter={(value) => (hideBalance ? 'Rp ••••••' : formatIDR(value))}
                                        labelFormatter={(l) => l}
                                        contentStyle={tooltipStyle}
                                    />
                                    <Area type="monotone" dataKey="totalAmount" stroke="#6EE7B7" strokeWidth={2.5} fillOpacity={1} fill="url(#colorTotal)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="h-full flex items-center justify-center text-emerald-100/70 text-sm font-medium bg-black/20 rounded-2xl border border-dashed border-white/15 mx-2 px-4 text-center">
                                Grafik pertumbuhan akan muncul setelah ada pembaruan nilai aset bulan depan.
                            </div>
                        )}
                    </div>
                </div>

                {/* Asset Allocation Card */}
                <div className="lg:col-span-1 bg-white dark:bg-[#161A18] p-6 md:p-7 rounded-3xl shadow-sm border border-stone-200/80 dark:border-stone-800 flex flex-col">
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 mb-4 flex items-center gap-2">
                        <LayoutGrid size={18} className="text-emerald-700 dark:text-emerald-400" /> Alokasi Aset
                    </h3>
                    <div className="flex-1 min-h-[180px] relative">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={58}
                                    outerRadius={78}
                                    paddingAngle={4}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {chartData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[assetCategories.indexOf(entry.name) % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value) => (hideBalance ? 'Rp ••••••' : formatIDR(value))} contentStyle={tooltipStyle} />
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <span className="text-[11px] text-stone-400 dark:text-stone-500 font-bold uppercase tracking-wider">Aset Top</span>
                            <span className="text-sm font-bold text-stone-800 dark:text-stone-100">{sortedChartData.length > 0 ? sortedChartData[0].name : '-'}</span>
                        </div>
                    </div>
                    <div className="mt-4 space-y-2.5">
                        {sortedChartData.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center text-sm">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[assetCategories.indexOf(item.name) % COLORS.length] }} />
                                    <span className="text-stone-600 dark:text-stone-300 font-medium">{item.name}</span>
                                </div>
                                <span className="font-bold text-stone-900 dark:text-stone-100 tabular-nums">
                                    {totalNetWorth > 0 ? ((item.value / totalNetWorth) * 100).toFixed(1) : '0.0'}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Liquidity Breakdown Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {liquidityBuckets.map((bucket) => {
                    const pct = totalNetWorth > 0 ? ((bucket.total / totalNetWorth) * 100).toFixed(0) : 0;
                    return (
                        <div key={bucket.label} className="bg-white dark:bg-[#161A18] p-4 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">{bucket.label}</p>
                                <p className={`text-lg font-extrabold tabular-nums mt-1 ${bucket.accent}`}>
                                    {displayAmount(bucket.total)}
                                </p>
                                <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 truncate">{bucket.hint}</p>
                            </div>
                            <div className="text-right shrink-0">
                                <span className="inline-block px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-xs font-bold text-stone-700 dark:text-stone-200 tabular-nums">
                                    {pct}%
                                </span>
                                <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1">{bucket.count} akun</p>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Bottom Asset List */}
            <div>
                <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-hide">
                    {availableFilters.map(filter => (
                        <button
                            key={filter}
                            type="button"
                            onClick={() => setActiveFilter(filter)}
                            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                                activeFilter === filter
                                    ? 'bg-emerald-900 text-white dark:bg-emerald-600 shadow-sm'
                                    : 'bg-white dark:bg-[#161A18] text-stone-600 dark:text-stone-300 border border-stone-200/80 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/60'
                            }`}
                        >
                            {filter}
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredAssets.length > 0 ? filteredAssets.map(asset => {
                        const color = getCategoryColor(asset.category);
                        const Icon = getCategoryIcon(asset.category);
                        const percentage = totalNetWorth > 0 ? ((asset.amount / totalNetWorth) * 100).toFixed(1) : 0;
                        const updateDate = new Date(asset.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                        const isQuickEditing = quickEditId === asset.assetId;

                        return (
                            <div
                                key={asset.assetId}
                                onClick={() => handleAssetClick(asset)}
                                className="bg-white dark:bg-[#161A18] rounded-2xl p-5 border border-stone-200/80 dark:border-stone-800 shadow-sm hover:shadow-md hover:border-emerald-400 dark:hover:border-emerald-700 transition-all cursor-pointer group flex flex-col h-full relative overflow-hidden"
                            >
                                <div className="absolute top-0 inset-x-0 h-1" style={{ backgroundColor: color }} />

                                <div className="flex justify-between items-start mb-4 pt-1">
                                    <div className="flex items-center gap-3.5">
                                        <div className="p-3 rounded-xl text-white shadow-sm transition-transform group-hover:scale-105" style={{ backgroundColor: color }}>
                                            <Icon size={20} strokeWidth={2.2} />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-stone-900 dark:text-stone-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors leading-tight">
                                                {asset.name}
                                            </h3>
                                            <span className="text-xs font-semibold text-stone-400 dark:text-stone-500">{asset.category}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setQuickEditId(asset.assetId);
                                            setQuickEditAmount(String(asset.amount));
                                        }}
                                        aria-label={`Quick update ${asset.name}`}
                                        title="Update Saldo Cepat"
                                        className="p-1.5 rounded-lg text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-stone-100 dark:hover:bg-stone-800 sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                                    >
                                        <Pencil size={15} />
                                    </button>
                                </div>

                                <div className="mb-5 flex-grow">
                                    {isQuickEditing ? (
                                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                            <input
                                                type="number"
                                                min="0"
                                                autoFocus
                                                value={quickEditAmount}
                                                onChange={(e) => setQuickEditAmount(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleQuickSave(e, asset);
                                                    if (e.key === 'Escape') setQuickEditId(null);
                                                }}
                                                className="flex-1 px-3 py-1.5 text-base font-bold rounded-xl border border-emerald-500 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={(e) => handleQuickSave(e, asset)}
                                                aria-label="Save quick balance"
                                                className="p-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white"
                                            >
                                                <Check size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setQuickEditId(null);
                                                }}
                                                aria-label="Cancel quick balance"
                                                className="p-2 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300"
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>
                                    ) : (
                                        <p className="text-2xl font-extrabold text-stone-900 dark:text-stone-50 tracking-tight tabular-nums">
                                            {displayAmount(asset.amount)}
                                        </p>
                                    )}
                                </div>

                                <div className="mt-auto">
                                    <div className="flex justify-between items-center text-xs font-semibold text-stone-500 dark:text-stone-400 mb-2 tabular-nums">
                                        <span>Porsi: {percentage}%</span>
                                        <span className="font-medium text-stone-400 dark:text-stone-500">{updateDate}</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${percentage}%`, backgroundColor: color }} />
                                    </div>
                                </div>
                            </div>
                        );
                    }) : (
                        <div className="col-span-full py-16 text-center bg-white dark:bg-[#161A18] rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 flex flex-col items-center justify-center">
                            <div className="p-4 bg-stone-100 dark:bg-stone-800 rounded-full mb-3">
                                <Wallet size={30} className="text-stone-400" />
                            </div>
                            <p className="text-stone-800 dark:text-stone-200 font-bold text-lg">Tidak ada aset ditemukan.</p>
                            <p className="text-stone-500 dark:text-stone-400 text-sm mt-1">Ubah filter atau tambahkan aset baru untuk mulai melacak.</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Transfer Antar Dompet Modal */}
            {isTransferOpen && (
                <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 animate-fade-in" onClick={() => setIsTransferOpen(false)}>
                    <div className="bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-800 rounded-3xl shadow-2xl w-full max-w-md p-6 sm:p-7" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                                <ArrowLeftRight className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                                Transfer Antar Dompet
                            </h3>
                            <button type="button" onClick={() => setIsTransferOpen(false)} className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const amt = parseFloat(transferData.amount);
                                const fee = parseFloat(transferData.adminFee || '0');
                                if (!transferData.fromAssetId || !transferData.toAssetId || transferData.fromAssetId === transferData.toAssetId || Number.isNaN(amt) || amt <= 0) return;
                                onTransfer({
                                    fromAssetId: transferData.fromAssetId,
                                    toAssetId: transferData.toAssetId,
                                    amount: amt,
                                    adminFee: Number.isNaN(fee) ? 0 : fee,
                                    note: transferData.note,
                                });
                                setIsTransferOpen(false);
                            }}
                            className="space-y-4"
                        >
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Dari Dompet</label>
                                <select
                                    value={transferData.fromAssetId}
                                    onChange={(e) => setTransferData((p) => ({ ...p, fromAssetId: e.target.value }))}
                                    className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 outline-none"
                                >
                                    {assets.map((a) => <option key={a.assetId} value={a.assetId}>{a.name} ({formatIDR(a.amount)})</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Ke Dompet</label>
                                <select
                                    value={transferData.toAssetId}
                                    onChange={(e) => setTransferData((p) => ({ ...p, toAssetId: e.target.value }))}
                                    className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 outline-none"
                                >
                                    {assets.map((a) => <option key={a.assetId} value={a.assetId}>{a.name} ({formatIDR(a.amount)})</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Nominal (Rp)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={transferData.amount}
                                        onChange={(e) => setTransferData((p) => ({ ...p, amount: e.target.value }))}
                                        placeholder="100000"
                                        className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 tabular-nums outline-none focus:ring-2 focus:ring-emerald-600"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Biaya Admin</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={transferData.adminFee}
                                        onChange={(e) => setTransferData((p) => ({ ...p, adminFee: e.target.value }))}
                                        placeholder="0"
                                        className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 tabular-nums outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">Catatan (opsional)</label>
                                <input
                                    type="text"
                                    value={transferData.note}
                                    onChange={(e) => setTransferData((p) => ({ ...p, note: e.target.value }))}
                                    placeholder="Top up e-wallet"
                                    className="w-full p-3 rounded-xl bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                className="w-full py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white font-bold text-sm transition-colors"
                            >
                                Transfer Sekarang
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Form & History */}
            {isFormVisible && (
                <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4 animate-fade-in">
                    <div className="bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row">
                        <div className="p-6 sm:p-8 md:w-1/2 flex flex-col overflow-y-auto">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-2xl font-bold text-stone-900 dark:text-stone-100">{selectedAsset ? 'Detail Aset' : 'Aset Baru'}</h3>
                                <button type="button" onClick={closeForm} className="md:hidden text-stone-400 hover:text-stone-600 dark:hover:text-stone-200">
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-5 flex-grow">
                                <div>
                                    <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Nama Aset / Bank</label>
                                    <input
                                        name="name"
                                        value={formData.name}
                                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Contoh: BCA Tabungan"
                                        className="w-full p-3.5 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all font-medium"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Saldo Saat Ini (Rp)</label>
                                    <input
                                        name="amount"
                                        type="number"
                                        value={formData.amount}
                                        onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                        placeholder="0"
                                        className="w-full p-3.5 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all font-bold text-xl text-emerald-700 dark:text-emerald-400 tabular-nums"
                                        required
                                    />
                                    {selectedAsset && <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-2">✨ Menyimpan nominal baru akan otomatis mencatat riwayat hari ini.</p>}
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Kategori</label>
                                        <select
                                            name="category"
                                            value={formData.category}
                                            onChange={e => setFormData({ ...formData, category: e.target.value })}
                                            className="w-full p-3.5 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all cursor-pointer font-medium"
                                        >
                                            {assetCategories.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">Catatan</label>
                                        <input
                                            name="description"
                                            value={formData.description}
                                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                                            placeholder="Opsional"
                                            className="w-full p-3.5 bg-stone-50 dark:bg-[#0E1110] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="pt-6 mt-auto flex gap-3 border-t border-stone-100 dark:border-stone-800">
                                    {selectedAsset && (
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(selectedAsset.assetId)}
                                            className="px-5 py-3 text-[#C85A32] dark:text-[#F08C69] hover:bg-orange-50 dark:hover:bg-orange-950/40 rounded-xl transition-all font-bold"
                                        >
                                            Hapus
                                        </button>
                                    )}
                                    <button
                                        type="submit"
                                        className="flex-grow px-6 py-3 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white rounded-xl shadow-sm transition-all font-bold"
                                    >
                                        {selectedAsset ? 'Simpan Perubahan' : 'Buat Aset'}
                                    </button>
                                </div>
                            </form>
                        </div>

                        <div className="bg-stone-50 dark:bg-[#0E1110] p-6 sm:p-8 md:w-1/2 border-t md:border-t-0 md:border-l border-stone-200 dark:border-stone-800 flex flex-col relative">
                            <button
                                type="button"
                                onClick={closeForm}
                                className="absolute top-6 right-6 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hidden md:block bg-white dark:bg-[#161A18] p-2 rounded-full border border-stone-200 dark:border-stone-700 shadow-sm transition-all"
                            >
                                <X className="h-4 w-4" />
                            </button>

                            {selectedAsset ? (
                                <div className="flex-grow flex flex-col justify-center">
                                    <AssetHistoryChart
                                        assetId={selectedAsset.assetId}
                                        assetName={selectedAsset.name}
                                        color={getCategoryColor(selectedAsset.category)}
                                    />
                                </div>
                            ) : (
                                <div className="flex-grow flex flex-col justify-center items-center text-center p-8 opacity-75">
                                    <TrendingUp className="h-12 w-12 text-emerald-700 dark:text-emerald-400 mb-4" />
                                    <h4 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-2">Lacak Pertumbuhan</h4>
                                    <p className="text-stone-500 dark:text-stone-400 max-w-xs text-sm">
                                        Setelah aset dibuat, grafik riwayat nilai aset akan ditampilkan di sini setiap kali Anda memperbarui saldonya.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
