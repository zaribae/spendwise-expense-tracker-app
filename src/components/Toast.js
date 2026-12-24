import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext({
    showToast: () => {},
});

const VARIANT_STYLES = {
    success: {
        icon: CheckCircle2,
        classes: 'border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300',
    },
    error: {
        icon: AlertCircle,
        classes: 'border-orange-200 dark:border-orange-800/80 text-[#C85A32] dark:text-[#F08C69]',
    },
    info: {
        icon: Info,
        classes: 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200',
    },
};

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);

    const removeToast = useCallback((id) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const showToast = useCallback((message, variant = 'success') => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts((prev) => [...prev, { id, message, variant }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3200);
    }, []);

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
                {toasts.map((toast) => {
                    const style = VARIANT_STYLES[toast.variant] || VARIANT_STYLES.info;
                    const Icon = style.icon;
                    return (
                        <div
                            key={toast.id}
                            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-[#161A18] border shadow-lg animate-fade-in ${style.classes}`}
                        >
                            <Icon className="h-4 w-4 shrink-0" />
                            <p className="text-sm font-medium text-stone-800 dark:text-stone-100 flex-1">{toast.message}</p>
                            <button
                                type="button"
                                onClick={() => removeToast(toast.id)}
                                aria-label="Dismiss notification"
                                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    return useContext(ToastContext);
}
