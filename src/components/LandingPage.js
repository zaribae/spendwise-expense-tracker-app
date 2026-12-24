// src/components/LandingPage.js
import { BarChart3, Moon, Plus, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTheme } from '../hooks/useTheme';
import { formatIDR, getCategoryMeta, parseQuickPreview } from '../utils/categories';
import Footer from './Footer';

const Feature = ({ icon: Icon, title, children }) => (
    <div className="flex items-start gap-4">
        <div className="flex-shrink-0 h-11 w-11 flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 rounded-xl">
            <Icon className="h-5 w-5" />
        </div>
        <div>
            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">{title}</h3>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">{children}</p>
        </div>
    </div>
);

const DEMO_PRESETS = ['beli kopi 15k', 'grab ke kantor 32k', 'gaji freelance 2.5jt'];

export default function LandingPage({ children }) {
    const { isDark, toggleTheme } = useTheme();
    const [simText, setSimText] = useState('beli kopi 15k');
    const [demoItems, setDemoItems] = useState([
        { id: 1, description: 'makan siang', category: 'Food', type: 'expense', amount: 35000 },
    ]);

    const parsed = useMemo(() => parseQuickPreview(simText), [simText]);
    const parsedMeta = parsed ? getCategoryMeta(parsed.category, parsed.type) : null;
    const ParsedIcon = parsedMeta?.icon;

    const handleAddDemo = (e) => {
        e.preventDefault();
        if (!parsed) return;
        setDemoItems((prev) => [{ id: Date.now(), ...parsed }, ...prev].slice(0, 3));
        setSimText('');
    };

    return (
        <div className="bg-[#F8F7F4] dark:bg-[#0E1110] min-h-screen flex flex-col transition-colors">
            <header className="py-4 bg-[#F8F7F4]/85 dark:bg-[#0E1110]/85 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
                    <div className="dark:bg-white/95 dark:px-2.5 dark:py-1 dark:rounded-xl transition-colors">
                        <img
                            src="/images/logo.PNG"
                            alt="DompetHub Logo"
                            className="h-11 w-auto object-contain"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={toggleTheme}
                        aria-label="Toggle dark mode"
                        className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shadow-sm"
                    >
                        {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-stone-700" />}
                    </button>
                </div>
            </header>

            <main className="flex-grow">
                <div className="max-w-7xl mx-auto py-12 lg:py-16 px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
                        <div className="lg:col-span-7 space-y-9">
                            <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 mb-5">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    AI-Powered Personal Finance
                                </span>
                                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-stone-900 dark:text-stone-50 tracking-tight leading-[1.1]">
                                    Track your spending, the{' '}
                                    <span className="font-display italic font-normal text-emerald-700 dark:text-emerald-400">
                                        smart
                                    </span>{' '}
                                    way.
                                </h1>
                                <p className="mt-5 text-lg text-stone-600 dark:text-stone-400 max-w-xl leading-relaxed">
                                    DompetHub uses AI to make logging your expenses and income as simple as sending a message. Get clear insights into your financial life.
                                </p>
                            </div>

                            {/* Interactive AI Simulator */}
                            <div className="bg-white dark:bg-[#161A18] border border-stone-200/90 dark:border-stone-800 rounded-2xl p-5 shadow-sm max-w-xl space-y-3.5">
                                <div className="flex items-center justify-between text-xs text-stone-400 dark:text-stone-500">
                                    <span className="font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                        Coba Simulator AI
                                    </span>
                                    <span>Ketik transaksi &amp; lihat hasilnya</span>
                                </div>

                                <form onSubmit={handleAddDemo} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={simText}
                                        onChange={(e) => setSimText(e.target.value)}
                                        placeholder='Ketik misal: "makan bakso 25k"...'
                                        className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-emerald-600"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!parsed}
                                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white text-xs font-semibold disabled:opacity-40 transition-colors"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Tambah
                                    </button>
                                </form>

                                <div className="flex flex-wrap gap-1.5">
                                    {DEMO_PRESETS.map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setSimText(preset)}
                                            className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-[#0E1110] text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-stone-800 hover:border-emerald-500 transition-colors"
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>

                                {parsed && ParsedIcon && (
                                    <div className="flex items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl px-3.5 py-2 border border-emerald-200/70 dark:border-emerald-800/50">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className={`p-1.5 rounded-lg ${parsedMeta.bg}`}>
                                                <ParsedIcon className="h-3.5 w-3.5" />
                                            </div>
                                            <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                                                {parsed.description} &bull; {parsed.category}
                                            </span>
                                        </div>
                                        <span className={`text-xs font-bold tabular-nums shrink-0 ${
                                            parsed.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'
                                        }`}>
                                            {parsed.type === 'income' ? '+' : '-'}{formatIDR(parsed.amount)}
                                        </span>
                                    </div>
                                )}

                                <div className="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-2">
                                    {demoItems.map((item) => {
                                        const meta = getCategoryMeta(item.category, item.type);
                                        const ItemIcon = meta.icon;
                                        return (
                                            <div key={item.id} className="flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
                                                    <div className={`p-1 rounded-md ${meta.bg}`}>
                                                        <ItemIcon className="h-3 w-3" />
                                                    </div>
                                                    <span className="font-medium">{item.description}</span>
                                                </div>
                                                <span className={`font-bold tabular-nums ${
                                                    item.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#C85A32] dark:text-[#F08C69]'
                                                }`}>
                                                    {item.type === 'income' ? '+' : '-'}{formatIDR(item.amount)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-6">
                                <Feature icon={Sparkles} title="AI-Powered Entry">
                                    Just type &ldquo;beli kopi 15k&rdquo; or &ldquo;gaji bulanan 5jt&rdquo;, and our AI will handle the rest. No more tedious forms.
                                </Feature>
                                <Feature icon={BarChart3} title="Visual Dashboards">
                                    Understand your spending habits with clear monthly and daily charts. See where your money is going at a glance.
                                </Feature>
                                <Feature icon={ShieldCheck} title="Secure & Private">
                                    Your financial data is yours alone. With secure cloud storage and private accounts, your information is always safe.
                                </Feature>
                            </div>
                        </div>

                        <div className="lg:col-span-5">
                            {children}
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
