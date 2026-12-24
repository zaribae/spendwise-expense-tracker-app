// src/components/Header.js
import { LogOut, Moon, Sparkles, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

export default function Header({ user, onSignOut, onOpenQuickAdd }) {
    const { isDark, toggleTheme } = useTheme();

    return (
        <header className="sticky top-0 z-40 bg-[#F8F7F4]/85 dark:bg-[#0E1110]/85 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800 transition-colors">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    <div className="flex items-center gap-3">
                        <div className="dark:bg-white/95 dark:px-2.5 dark:py-1 dark:rounded-xl transition-colors">
                            <img
                                src="/images/logo.PNG"
                                alt="DompetHub Logo"
                                className="h-10 sm:h-11 w-auto object-contain"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        {onOpenQuickAdd && (
                            <button
                                type="button"
                                onClick={onOpenQuickAdd}
                                className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-sm"
                            >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>Catat AI</span>
                                <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-white/15 text-emerald-100">Ctrl+K</kbd>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label="Toggle dark mode"
                            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                            className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shadow-sm"
                        >
                            {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-stone-700" />}
                        </button>

                        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#161A18] border border-stone-200/80 dark:border-stone-800 text-sm text-stone-600 dark:text-stone-300">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span className="font-medium truncate max-w-[160px]">
                                {user.name || user.username}
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={onSignOut}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-[#161A18] text-stone-700 dark:text-stone-200 hover:border-red-300 hover:text-red-600 dark:hover:border-red-800 dark:hover:text-red-400 text-sm font-medium transition-colors shadow-sm"
                        >
                            <LogOut className="h-4 w-4" />
                            <span className="hidden sm:inline">Sign Out</span>
                        </button>
                    </div>
                </div>
            </div>
        </header>
    );
}
