import {
    Activity,
    ArrowDownLeft,
    BookOpen,
    Car,
    Film,
    Home,
    MoreHorizontal,
    PiggyBank,
    ShieldAlert,
    ShoppingBag,
    TrendingUp,
    Utensils,
    Zap
} from 'lucide-react';

export const formatIDR = (value) => `Rp${new Intl.NumberFormat('id-ID').format(value || 0)}`;

const CATEGORY_MAP = {
    Food: {
        icon: Utensils,
        bg: 'bg-orange-50 dark:bg-orange-950/50 text-[#C85A32] dark:text-[#F08C69]',
    },
    Transport: {
        icon: Car,
        bg: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400',
    },
    Housing: {
        icon: Home,
        bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
    },
    Utilities: {
        icon: Zap,
        bg: 'bg-yellow-50 dark:bg-yellow-950/50 text-yellow-700 dark:text-yellow-400',
    },
    Entertainment: {
        icon: Film,
        bg: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-400',
    },
    Health: {
        icon: Activity,
        bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400',
    },
    Shopping: {
        icon: ShoppingBag,
        bg: 'bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-400',
    },
    Education: {
        icon: BookOpen,
        bg: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400',
    },
    Investment: {
        icon: TrendingUp,
        bg: 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400',
    },
    Savings: {
        icon: PiggyBank,
        bg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
    },
    'Emergency Fund': {
        icon: ShieldAlert,
        bg: 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300',
    },
    Income: {
        icon: ArrowDownLeft,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400',
    },
    Other: {
        icon: MoreHorizontal,
        bg: 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300',
    },
};

export function getCategoryMeta(category, type) {
    if (type === 'income') return CATEGORY_MAP.Income;
    return CATEGORY_MAP[category] || CATEGORY_MAP.Other;
}

const KEYWORD_CATEGORIES = [
    { category: 'Food', keywords: ['kopi', 'coffee', 'makan', 'bakso', 'nasi', 'snack', 'sarapan', 'lunch', 'dinner', 'cafe', 'minum', 'boba'] },
    { category: 'Transport', keywords: ['grab', 'gojek', 'ojek', 'bensin', 'parkir', 'tol', 'kereta', 'bus', 'uber', 'taxi'] },
    { category: 'Shopping', keywords: ['beli', 'baju', 'sepatu', 'shopee', 'tokopedia', 'lazada', 'belanja', 'mall'] },
    { category: 'Utilities', keywords: ['listrik', 'air', 'wifi', 'internet', 'pulsa', 'paket data', 'pln', 'pdam'] },
    { category: 'Health', keywords: ['obat', 'dokter', 'apotek', 'vitamin', 'klinik', 'rs', 'rumah sakit'] },
    { category: 'Entertainment', keywords: ['nonton', 'bioskop', 'netflix', 'spotify', 'game', 'steam', 'konser'] },
    { category: 'Housing', keywords: ['kos', 'kost', 'sewa', 'kontrakan', 'cicilan rumah'] },
    { category: 'Investment', keywords: ['saham', 'reksadana', 'crypto', 'emas', 'bibit', 'invest'] },
];

const INCOME_KEYWORDS = ['gaji', 'salary', 'bonus', 'thr', 'freelance', 'transfer masuk', 'dapat', 'income', 'komisi', 'dividen'];

export function parseQuickPreview(rawText) {
    const text = (rawText || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const match = lower.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k|m)?\b/);
    if (!match) return null;

    const num = parseFloat(match[1].replace(',', '.'));
    if (Number.isNaN(num) || num <= 0) return null;

    const unit = match[2];
    let multiplier = 1;
    if (unit === 'jt' || unit === 'juta' || unit === 'm') multiplier = 1000000;
    else if (unit === 'rb' || unit === 'ribu' || unit === 'k') multiplier = 1000;

    const amount = Math.round(num * multiplier);
    const isIncome = INCOME_KEYWORDS.some((kw) => lower.includes(kw));

    let category = isIncome ? 'Income' : 'Other';
    if (!isIncome) {
        const found = KEYWORD_CATEGORIES.find((entry) => entry.keywords.some((kw) => lower.includes(kw)));
        if (found) category = found.category;
    }

    const description = text.replace(match[0], '').trim() || text;

    return {
        amount,
        type: isIncome ? 'income' : 'expense',
        category,
        description,
    };
}
