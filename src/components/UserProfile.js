// src/components/UserProfile.js
import { get, post } from 'aws-amplify/api';
import { fetchAuthSession } from 'aws-amplify/auth';
import { CalendarClock, Download, Send, User } from 'lucide-react';
import { useMemo, useState } from 'react';
import Swal from 'sweetalert2';

export default function UserProfile({ user, onUpdateSettings }) {
    const [payday, setPayday] = useState(user['custom:payday'] || '1');
    const [isExporting, setIsExporting] = useState(false);

    const { cycleStartDate, cycleEndDate } = useMemo(() => {
        const now = new Date();
        let year = now.getFullYear();
        let month = now.getMonth();

        let startDate, endDate;
        if (now.getDate() >= payday) {
            startDate = new Date(year, month, payday);
            endDate = new Date(year, month + 1, payday - 1);
        } else {
            startDate = new Date(year, month - 1, payday);
            endDate = new Date(year, month, payday - 1);
        }
        return { cycleStartDate: startDate, cycleEndDate: endDate };
    }, [payday]);

    const handleSecureExport = async () => {
        setIsExporting(true);
        try {
            const session = await fetchAuthSession();
            const authToken = session.tokens?.idToken?.toString();

            const response = await get({
                apiName: 'ExpenseTrackerAPI',
                path: '/transactions/export',
                options: { headers: { Authorization: authToken } }
            }).response;

            const data = await response.body.json();

            if (data.downloadUrl) {
                const a = document.createElement('a');
                a.href = data.downloadUrl;
                a.setAttribute('download', '');
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);

                Swal.fire('Berhasil!', 'Laporan transaksi Anda sedang diunduh.', 'success');
            } else {
                throw new Error("Download URL not found in response");
            }
        } catch (error) {
            console.error("Export Error:", error);
            Swal.fire('Error', 'Gagal mengekspor data. Silakan coba lagi.', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    const handleConnectTelegram = async () => {
        try {
            const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
            const response = await post({
                apiName: 'ExpenseTrackerAPI',
                path: '/telegram/generate-code',
                options: { headers: { Authorization: authToken } }
            }).response;

            const data = await response.body.json();

            Swal.fire({
                title: 'Connect Telegram',
                html: `
                <p>Send this command to our Telegram Bot:</p>
                <h2 style="font-size: 2em; font-weight: bold; margin: 10px 0;">/start ${data.code}</h2>
                <a href="https://t.me/dompethub_bot" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #047857; color: white; padding: 10px 20px; border-radius: 10px; text-decoration: none; font-weight: bold;">
                    Open Telegram App
                </a>
            `,
                icon: 'info'
            });
        } catch (e) {
            console.error(e);
            Swal.fire('Error', 'Could not generate code', 'error');
        }
    };

    const formatDate = (date) => {
        return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const handleSaveSettings = () => {
        onUpdateSettings({ payday: parseInt(payday, 10) });
    };

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center gap-3 mb-5">
                    <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                        <User className="h-5 w-5" />
                    </div>
                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">User Profile</h2>
                </div>
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Full Name</label>
                        <p className="mt-1 text-base font-semibold text-stone-900 dark:text-stone-100">{user.name}</p>
                    </div>
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Email</label>
                        <p className="mt-1 text-base font-medium text-stone-700 dark:text-stone-300">{user.email}</p>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <CalendarClock className="h-5 w-5" />
                    </div>
                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Financial Settings</h2>
                </div>
                <p className="text-sm text-stone-500 dark:text-stone-400 mb-4">
                    Set the day your financial month starts (e.g., your payday).
                </p>
                <div className="flex flex-wrap items-center gap-3">
                    <label className="text-sm font-medium text-stone-700 dark:text-stone-300">Cycle Start Day:</label>
                    <input
                        type="number"
                        min="1"
                        max="31"
                        value={payday}
                        onChange={e => setPayday(e.target.value)}
                        className="w-20 p-2.5 border border-stone-200 dark:border-stone-700 rounded-xl bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 tabular-nums focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                    <button
                        type="button"
                        onClick={handleSaveSettings}
                        className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
                    >
                        Save
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                        <Send className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Telegram Bot</h2>
                    </div>
                </div>
                <p className="text-sm text-stone-500 dark:text-stone-400 mb-5">
                    Connect your account to log expenses and ask your AI Advisor directly via Telegram chat.
                </p>
                <button
                    type="button"
                    onClick={handleConnectTelegram}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white text-sm font-semibold transition-colors shadow-sm"
                >
                    <Send className="h-4 w-4" />
                    Connect Telegram
                </button>
            </div>

            <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                        <Download className="h-5 w-5" />
                    </div>
                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">Export Transactions</h2>
                </div>
                <p className="text-sm text-stone-500 dark:text-stone-400 mb-4">
                    Download your transaction history for the current budget cycle.
                </p>
                <button
                    type="button"
                    onClick={handleSecureExport}
                    disabled={isExporting}
                    className="px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-all inline-flex items-center gap-2 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white disabled:opacity-50"
                >
                    <Download className="h-4 w-4" />
                    {isExporting ? 'Memproses di Server...' : 'Download CSV Laporan'}
                </button>
                <p className="text-xs text-stone-400 dark:text-stone-500 mt-3 tabular-nums">
                    Cycle Range: {formatDate(cycleStartDate)} – {formatDate(cycleEndDate)}
                </p>
            </div>
        </div>
    );
}
