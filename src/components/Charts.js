// src/components/Charts.js
import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../hooks/useTheme';

const COLORS = ['#047857', '#C85A32', '#D97706', '#0D9488', '#6366F1', '#DB2777', '#65A30D', '#78716C'];
const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;

const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white dark:bg-[#161A18] px-3 py-2 border border-stone-200 dark:border-stone-700 rounded-xl shadow-lg text-sm">
                {label && <p className="text-stone-900 dark:text-stone-100 font-semibold mb-1">{label}</p>}
                {payload.map((pld, index) => (
                    <div key={index} className="tabular-nums font-medium" style={{ color: pld.color }}>
                        {`${pld.name}: ${formatIDR(pld.value)}`}
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

export function MonthlyStats({ stats }) {
    const { isDark } = useTheme();
    const cycleSummaries = stats?.cycleSummaries || [];
    const [currentCycleIndex, setCurrentCycleIndex] = useState(0);

    const handlePrevCycle = () => {
        if (currentCycleIndex < cycleSummaries.length - 1) {
            setCurrentCycleIndex(currentCycleIndex + 1);
        }
    };

    const handleNextCycle = () => {
        if (currentCycleIndex > 0) {
            setCurrentCycleIndex(currentCycleIndex - 1);
        }
    };

    const formatDateRange = (startStr, endStr) => {
        const start = new Date(startStr + 'T00:00:00Z');
        const end = new Date(endStr + 'T00:00:00Z');
        return `${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} - ${end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    };

    const selectedCycle = cycleSummaries[currentCycleIndex];
    const pieData = selectedCycle?.categoryBreakdown || [];
    const cycleLabel = selectedCycle ? formatDateRange(selectedCycle.startDate, selectedCycle.endDate) : 'No Data';

    if (cycleSummaries.length === 0) {
        return <p className="text-center text-stone-500 dark:text-stone-400 p-8">No transaction data to display charts.</p>;
    }

    const barChartData = cycleSummaries.map(cycle => ({
        name: `${new Date(cycle.startDate + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
        Income: cycle.income,
        Expenses: cycle.expenses
    })).reverse();

    const tickColor = isDark ? '#A8A29E' : '#57534E';
    const gridColor = isDark ? '#292E2B' : '#E7E5E4';

    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3">
                <h3 className="text-base font-semibold text-stone-700 dark:text-stone-300 mb-4">Income vs. Expenses per Cycle</h3>
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={barChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                        <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatIDR} tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} width={90} />
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(120,113,108,0.08)' }} />
                        <Legend wrapperStyle={{ fontSize: '13px', color: tickColor }} />
                        <Bar dataKey="Income" fill="#10B981" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Expenses" fill="#D96B43" radius={[6, 6, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="lg:col-span-2">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="text-base font-semibold text-stone-700 dark:text-stone-300">Expense Breakdown</h3>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handlePrevCycle}
                            disabled={currentCycleIndex >= cycleSummaries.length - 1}
                            aria-label="Previous cycle"
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={handleNextCycle}
                            disabled={currentCycleIndex === 0}
                            aria-label="Next cycle"
                            className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 transition-colors"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>
                <p className="text-center font-semibold text-emerald-700 dark:text-emerald-400 mb-2 text-xs uppercase tracking-wider">{cycleLabel}</p>
                <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                        <Pie
                            data={pieData}
                            dataKey="total"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={80}
                            paddingAngle={2}
                            stroke="none"
                            labelLine={false}
                            label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                                const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                                const x = cx + radius * Math.cos(-midAngle * Math.PI / 180);
                                const y = cy + radius * Math.sin(-midAngle * Math.PI / 180);
                                return percent > 0.06 ? (
                                    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600">
                                        {`${(percent * 100).toFixed(0)}%`}
                                    </text>
                                ) : null;
                            }}
                        >
                            {pieData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />
                        <Legend wrapperStyle={{ fontSize: '12px', color: tickColor }} />
                    </PieChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
