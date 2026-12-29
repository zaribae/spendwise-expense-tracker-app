const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

const getDaysInMonth = (year, monthIndex) => new Date(year, monthIndex + 1, 0).getDate();

export const toMonthKey = (year, monthIndex) =>
    `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

export const formatYMD = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export function parseCycleConfig(raw) {
    const fallback = { payday: 1, adjustWeekend: false, overrides: {} };
    if (raw === undefined || raw === null || raw === '') return fallback;

    const str = String(raw).trim();
    if (/^\d+$/.test(str)) {
        return { payday: clamp(parseInt(str, 10), 1, 31), adjustWeekend: false, overrides: {} };
    }

    try {
        const parsed = JSON.parse(str);
        const payday = clamp(parseInt(parsed.p ?? parsed.payday ?? 1, 10) || 1, 1, 31);
        const adjustWeekend = Boolean(parsed.w ?? parsed.adjustWeekend);
        const rawOverrides = parsed.o ?? parsed.overrides ?? {};
        const overrides = {};
        if (rawOverrides && typeof rawOverrides === 'object') {
            Object.entries(rawOverrides).forEach(([k, v]) => {
                const day = parseInt(v, 10);
                if (/^\d{4}-\d{2}$/.test(k) && !Number.isNaN(day)) {
                    overrides[k] = clamp(day, 1, 31);
                }
            });
        }
        return { payday, adjustWeekend, overrides };
    } catch {
        return fallback;
    }
}

export function serializeCycleConfig(config) {
    const payday = clamp(parseInt(config?.payday ?? 1, 10) || 1, 1, 31);
    const adjustWeekend = Boolean(config?.adjustWeekend);
    const overrides = config?.overrides || {};
    const cleanOverrides = {};

    Object.entries(overrides).forEach(([k, v]) => {
        const day = parseInt(v, 10);
        if (/^\d{4}-\d{2}$/.test(k) && !Number.isNaN(day)) {
            cleanOverrides[k] = clamp(day, 1, 31);
        }
    });

    if (!adjustWeekend && Object.keys(cleanOverrides).length === 0) {
        return String(payday);
    }

    return JSON.stringify({
        p: payday,
        w: adjustWeekend ? 1 : 0,
        o: cleanOverrides,
    });
}

export function getCycleStartDate(year, monthIndex, config) {
    const { payday = 1, adjustWeekend = false, overrides = {} } = config || {};
    const key = toMonthKey(year, monthIndex);
    const maxDays = getDaysInMonth(year, monthIndex);

    if (overrides[key] !== undefined) {
        return new Date(year, monthIndex, clamp(overrides[key], 1, maxDays));
    }

    let day = clamp(payday, 1, maxDays);
    const candidate = new Date(year, monthIndex, day);

    if (adjustWeekend) {
        const weekday = candidate.getDay();
        if (weekday === 6) day = Math.max(1, day - 1);
        else if (weekday === 0) day = Math.max(1, day - 2);
    }

    return new Date(year, monthIndex, day);
}

export function getCycleRangeByMonth(year, monthIndex, config) {
    const startDate = getCycleStartDate(year, monthIndex, config);
    const nextMonthDate = new Date(year, monthIndex + 1, 1);
    const nextStartDate = getCycleStartDate(nextMonthDate.getFullYear(), nextMonthDate.getMonth(), config);
    const endDate = new Date(nextStartDate.getFullYear(), nextStartDate.getMonth(), nextStartDate.getDate() - 1);

    return {
        year,
        monthIndex,
        cycleKey: toMonthKey(year, monthIndex),
        startDate,
        endDate,
    };
}

export function getCycleRangeForDate(date, config) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const currentStart = getCycleStartDate(d.getFullYear(), d.getMonth(), config);

    if (d >= currentStart) {
        return getCycleRangeByMonth(d.getFullYear(), d.getMonth(), config);
    }

    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return getCycleRangeByMonth(prev.getFullYear(), prev.getMonth(), config);
}

export function getBillDueDateInCycle(dueDay, cycleRange) {
    const day = clamp(parseInt(dueDay, 10) || 1, 1, 31);
    const { startDate, endDate } = cycleRange;

    const startMax = getDaysInMonth(startDate.getFullYear(), startDate.getMonth());
    const inStartMonth = new Date(startDate.getFullYear(), startDate.getMonth(), clamp(day, 1, startMax));
    if (inStartMonth >= startDate && inStartMonth <= endDate) {
        return inStartMonth;
    }

    const endMax = getDaysInMonth(endDate.getFullYear(), endDate.getMonth());
    const inEndMonth = new Date(endDate.getFullYear(), endDate.getMonth(), clamp(day, 1, endMax));
    if (inEndMonth >= startDate && inEndMonth <= endDate) {
        return inEndMonth;
    }

    return new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
}

export function getDaysUntilDate(targetDate, fromDate = new Date()) {
    const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const targetUtc = Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    return Math.round((targetUtc - fromUtc) / 86400000);
}

export function getBillScheduleStatus(bill, cycleRange, today = new Date()) {
    const intervalMonths = Math.max(1, parseInt(bill?.intervalMonths, 10) || 1);
    const isPaidThisCycle = bill?.lastPaidMonth === cycleRange.cycleKey;
    let dueDate;
    let isDueThisCycle;

    if (intervalMonths > 1 && /^\d{4}-\d{2}$/.test(bill?.nextDueMonth || '')) {
        const [y, m] = bill.nextDueMonth.split('-').map((v) => parseInt(v, 10));
        const clampedDay = clamp(parseInt(bill?.dueDay, 10) || 1, 1, getDaysInMonth(y, m - 1));
        dueDate = new Date(y, m - 1, clampedDay);
        isDueThisCycle = dueDate <= cycleRange.endDate;
    } else {
        dueDate = getBillDueDateInCycle(bill?.dueDay, cycleRange);
        isDueThisCycle = true;
    }

    return {
        intervalMonths,
        dueDate,
        isDueThisCycle,
        isPaidThisCycle,
        diffDays: getDaysUntilDate(dueDate, today),
    };
}

export function getSafeDailySpend(freeCash, cycleEndDate, today = new Date()) {
    const daysRemaining = Math.max(1, getDaysUntilDate(cycleEndDate, today) + 1);
    const dailyAmount = freeCash > 0 ? Math.floor(freeCash / daysRemaining) : 0;
    return { daysRemaining, dailyAmount };
}
