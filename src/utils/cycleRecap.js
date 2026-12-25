import { formatIDR } from './categories';
import { formatYMD } from './cycle';

const DAY_MS = 24 * 60 * 60 * 1000;

function summarizeRange(transactions, range) {
    const startStr = formatYMD(range.startDate);
    const endStr = formatYMD(range.endDate);
    const items = transactions.filter((t) => t.date >= startStr && t.date <= endStr);

    let income = 0;
    let expenses = 0;
    const byCategory = {};
    const byDayExpense = {};

    items.forEach((t) => {
        const amt = Number(t.amount || 0);
        if (t.type === 'income') {
            income += amt;
        } else {
            expenses += amt;
            const cat = t.category || 'Other';
            byCategory[cat] = (byCategory[cat] || 0) + amt;
            byDayExpense[t.date] = (byDayExpense[t.date] || 0) + amt;
        }
    });

    const balance = income - expenses;
    const savingsRate = income > 0 ? Math.round((balance / income) * 100) : 0;

    return { income, expenses, balance, savingsRate, byCategory, byDayExpense, txCount: items.length };
}

export function computeCycleRecap({ transactions = [], cycleRange, prevCycleRange, today = new Date() }) {
    const curr = summarizeRange(transactions, cycleRange);
    const prev = prevCycleRange ? summarizeRange(transactions, prevCycleRange) : null;

    const savingsRateDelta = prev && prev.income > 0 ? curr.savingsRate - prev.savingsRate : null;
    const expenseDeltaPct =
        prev && prev.expenses > 0 ? Math.round(((curr.expenses - prev.expenses) / prev.expenses) * 100) : null;

    const topCategories = Object.entries(curr.byCategory)
        .map(([category, total]) => ({
            category,
            total,
            percent: curr.expenses > 0 ? Math.round((total / curr.expenses) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 3);

    const peakEntry = Object.entries(curr.byDayExpense).sort((a, b) => b[1] - a[1])[0];
    const peakDay = peakEntry ? { date: peakEntry[0], amount: peakEntry[1] } : null;

    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startMidnight = new Date(
        cycleRange.startDate.getFullYear(),
        cycleRange.startDate.getMonth(),
        cycleRange.startDate.getDate()
    );
    const endMidnight = new Date(
        cycleRange.endDate.getFullYear(),
        cycleRange.endDate.getMonth(),
        cycleRange.endDate.getDate()
    );

    let elapsedDays = 0;
    let noSpendDays = 0;
    if (todayMidnight >= startMidnight) {
        const capEnd = todayMidnight < endMidnight ? todayMidnight : endMidnight;
        elapsedDays = Math.round((capEnd - startMidnight) / DAY_MS) + 1;
        for (let i = 0; i < elapsedDays; i++) {
            const d = new Date(startMidnight.getFullYear(), startMidnight.getMonth(), startMidnight.getDate() + i);
            if (!curr.byDayExpense[formatYMD(d)]) noSpendDays += 1;
        }
    }

    let badge = 'Steady';
    if (curr.balance < 0) badge = 'Over Budget';
    else if (curr.savingsRate >= 40) badge = 'Super Saver';
    else if (curr.savingsRate >= 20) badge = 'On Track';

    return {
        income: curr.income,
        expenses: curr.expenses,
        balance: curr.balance,
        savingsRate: curr.savingsRate,
        txCount: curr.txCount,
        prevIncome: prev ? prev.income : 0,
        prevExpenses: prev ? prev.expenses : 0,
        prevSavingsRate: prev ? prev.savingsRate : 0,
        savingsRateDelta,
        expenseDeltaPct,
        topCategories,
        peakDay,
        elapsedDays,
        noSpendDays,
        badge,
    };
}

export function formatRecapShareText(recap, dateLabel) {
    const lines = [
        `📊 DompetHub Cycle Wrapped (${dateLabel})`,
        `Status: ${recap.badge} • Savings Rate: ${recap.savingsRate}%`,
        `💰 Pemasukan: ${formatIDR(recap.income)}`,
        `💸 Pengeluaran: ${formatIDR(recap.expenses)}`,
        `⚖️ Sisa Siklus: ${formatIDR(recap.balance)}`,
        `✨ Hari Hemat (No-Spend): ${recap.noSpendDays}/${recap.elapsedDays} hari`,
    ];
    if (recap.topCategories.length > 0) {
        const topStr = recap.topCategories.map((c) => `${c.category} (${c.percent}%)`).join(', ');
        lines.push(`🏆 Top Pengeluaran: ${topStr}`);
    }
    return lines.join('\n');
}
