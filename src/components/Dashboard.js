// src/components/Dashboard.js
import { del, get, post, put } from 'aws-amplify/api';
import { fetchAuthSession, signOut, updateUserAttribute } from 'aws-amplify/auth';
import {
    Calendar,
    History,
    LayoutDashboard,
    Menu,
    PieChart,
    Plus,
    Repeat,
    Send,
    Sparkles,
    Store,
    Target,
    User,
    Users,
    Wallet,
    X
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';

import { parseCycleConfig, serializeCycleConfig } from '../utils/cycle';
import AIChat from './AIChat';
import AssetManager from './AssetManager';
import BudgetManager from './BudgetManager';
import CalendarView from './CalendarView';
import CashierMode from './CashierMode';
import { MonthlyStats } from './Charts';
import CycleWrappedModal from './CycleWrappedModal';
import Footer from './Footer';
import Header from './Header';
import OverviewCockpit from './OverviewCockpit';
import QuickAddPalette from './QuickAddPalette';
import RecurringBills from './RecurringBills';
import SavingsGoals from './SavingsGoals';
import SplitBills from './SplitBills';
import { useToast } from './Toast';
import TransactionHistory from './TransactionHistory';
import TransactionList from './TransactionList';
import UserProfile from './UserProfile';

const NAV_GROUPS = [
    {
        label: 'Utama',
        items: [
            { id: 'overview', name: 'Overview', icon: LayoutDashboard },
            { id: 'history', name: 'History', icon: History },
            { id: 'calendar', name: 'Calendar', icon: Calendar },
        ]
    },
    {
        label: 'Perencanaan',
        items: [
            { id: 'budget', name: 'Budgeting', icon: PieChart },
            { id: 'assets', name: 'Assets', icon: Wallet },
            { id: 'goals', name: 'Goals', icon: Target },
            { id: 'bills', name: 'Tagihan Rutin', icon: Repeat },
        ]
    },
    {
        label: 'Alat & Akun',
        items: [
            { id: 'splits', name: 'Split Bills', icon: Users },
            { id: 'cashier', name: 'Mode Kasir', icon: Store },
            { id: 'advisor', name: 'AI Advisor', icon: Sparkles },
            { id: 'profile', name: 'Profile', icon: User },
        ]
    }
];

export default function Dashboard({ user }) {
    const { showToast } = useToast();
    const [transactions, setTransactions] = useState([]);
    const [budgets, setBudgets] = useState([]);
    const [assets, setAssets] = useState([]);
    const [splitBills, setSplitBills] = useState([]);
    const [goals, setGoals] = useState([]);
    const [bills, setBills] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('overview');
    const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
    const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
    const [isRecapOpen, setIsRecapOpen] = useState(false);
    const [cycleConfig, setCycleConfig] = useState(() => parseCycleConfig(user['custom:payday']));

    const [chatMessages, setChatMessages] = useState([
        { role: 'assistant', content: 'Hello! I am your AI Financial Advisor. Ask me anything about your spending!' }
    ]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsQuickAddOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const handleSignOut = async () => {
        try {
            await signOut();
            showToast('Signed out');
            window.location.reload();
        } catch (error) {
            console.error('Error signing out: ', error);
        }
    };

    const getAuthToken = async () => {
        const authToken = (await fetchAuthSession()).tokens?.idToken?.toString();
        if (!authToken) throw new Error("User ID token not found.");
        return authToken;
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const authToken = await getAuthToken();
            const requestOptions = { headers: { Authorization: authToken } };
            const safeGet = (path, fallback) =>
                get({ apiName: 'ExpenseTrackerAPI', path, options: requestOptions }).response
                    .then(r => r.body.json())
                    .catch(() => fallback);

            const [transData, statsData, budgetData, assetData, splitData, goalData, billData] = await Promise.all([
                safeGet('/transactions', []),
                safeGet('/stats', null),
                safeGet('/budgets', []),
                safeGet('/assets', []),
                safeGet('/split-bills', []),
                safeGet('/goals', []),
                safeGet('/recurring-bills', []),
            ]);
            if (Array.isArray(transData)) setTransactions(transData.sort((a, b) => new Date(b.date) - new Date(a.date)));
            else setTransactions([]);
            if (statsData && typeof statsData === 'object') setStats(statsData);
            else setStats(null);
            if (Array.isArray(budgetData)) setBudgets(budgetData);
            else setBudgets([]);
            if (Array.isArray(assetData)) setAssets(assetData);
            else setAssets([]);
            setSplitBills(Array.isArray(splitData) ? splitData : []);
            setGoals(Array.isArray(goalData) ? goalData : []);
            setBills(Array.isArray(billData) ? billData : []);
        } catch (error) {
            console.error("Error fetching data:", error);
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleAddTransaction = async (transactionData) => {
        try {
            const authToken = await getAuthToken();
            await post({ apiName: 'ExpenseTrackerAPI', path: '/transactions', options: { headers: { Authorization: authToken }, body: transactionData } }).response;
            fetchData();
            showToast('Transaksi berhasil ditambahkan.');
        } catch (error) {
            showToast('Gagal menambahkan transaksi.', 'error');
        }
    };

    const handleUpdateTransaction = async (transactionData, transactionId) => {
        try {
            const authToken = await getAuthToken();
            await put({ apiName: 'ExpenseTrackerAPI', path: `/transactions/${transactionId}`, options: { headers: { Authorization: authToken }, body: transactionData } }).response;
            fetchData();
            showToast('Transaksi berhasil diperbarui.');
        } catch (error) {
            showToast('Gagal memperbarui transaksi.', 'error');
        }
    };

    const handleDeleteTransaction = async (transactionId) => {
        Swal.fire({
            title: 'Are you sure?',
            text: "You won't be able to revert this!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#047857',
            cancelButtonColor: '#C85A32',
            confirmButtonText: 'Yes, delete it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const authToken = await getAuthToken();
                    await del({ apiName: 'ExpenseTrackerAPI', path: `/transactions/${transactionId}`, options: { headers: { Authorization: authToken } } }).response;
                    fetchData();
                    showToast('Transaksi dihapus.');
                } catch (error) {
                    showToast('Gagal menghapus transaksi.', 'error');
                }
            }
        });
    };

    const handleSetBudget = async (budgetData) => {
        try {
            const authToken = await getAuthToken();
            await post({
                apiName: 'ExpenseTrackerAPI',
                path: '/budgets',
                options: { headers: { Authorization: authToken }, body: budgetData }
            }).response;
            fetchData();
            showToast('Budget berhasil disimpan.');
        } catch (error) {
            console.error("Error setting budget:", error);
            showToast('Gagal menyimpan budget.', 'error');
        }
    };

    const handleUpdateSettings = async (settings) => {
        try {
            const normalized = parseCycleConfig(serializeCycleConfig(settings));
            const serialized = serializeCycleConfig(normalized);
            await updateUserAttribute({
                userAttribute: {
                    attributeKey: 'custom:payday',
                    value: serialized
                }
            });
            setCycleConfig(normalized);
            fetchData();
            showToast('Siklus budget berhasil diperbarui.');
        } catch (error) {
            console.error("Error updating settings:", error);
            showToast('Gagal menyimpan pengaturan.', 'error');
        }
    };

    const handleDeleteBudget = async (monthCategory) => {
        try {
            const authToken = await getAuthToken();
            await del({
                apiName: 'ExpenseTrackerAPI',
                path: `/budgets/${monthCategory}`,
                options: { headers: { Authorization: authToken } }
            }).response;
            fetchData();
            showToast('Budget di-reset.');
        } catch (error) {
            console.error("Error deleting budget:", error);
            showToast('Gagal me-reset budget.', 'error');
        }
    };

    const handleApiCall = async (method, path, body = null) => {
        try {
            const authToken = await getAuthToken();
            const options = { headers: { Authorization: authToken } };
            if (body) options.body = body;

            const operation = method.toLowerCase() === 'get' ? get({ apiName: 'ExpenseTrackerAPI', path, options }) :
                method.toLowerCase() === 'post' ? post({ apiName: 'ExpenseTrackerAPI', path, options }) :
                    method.toLowerCase() === 'put' ? put({ apiName: 'ExpenseTrackerAPI', path, options }) :
                        del({ apiName: 'ExpenseTrackerAPI', path, options });

            const response = await operation.response;
            return response.body.json();
        } catch (error) {
            console.error(`API call failed for ${method} ${path}:`, error);
            showToast('Terjadi kesalahan saat menghubungi server.', 'error');
            throw error;
        }
    };

    const handleAddAsset = async (data) => {
        try {
            const authToken = await getAuthToken();
            await post({ apiName: 'ExpenseTrackerAPI', path: '/assets', options: { headers: { Authorization: authToken }, body: data } }).response;
            fetchData();
            showToast('Aset berhasil ditambahkan.');
        } catch (e) {
            showToast('Gagal menambahkan aset.', 'error');
        }
    };

    const handleUpdateAsset = async (data, id) => {
        try {
            const authToken = await getAuthToken();
            await put({ apiName: 'ExpenseTrackerAPI', path: `/assets/${id}`, options: { headers: { Authorization: authToken }, body: data } }).response;
            fetchData();
            showToast('Aset diperbarui.');
        } catch (e) {
            showToast('Gagal memperbarui aset.', 'error');
        }
    };

    const handleDeleteAsset = async (id) => {
        try {
            const authToken = await getAuthToken();
            await del({ apiName: 'ExpenseTrackerAPI', path: `/assets/${id}`, options: { headers: { Authorization: authToken } } }).response;
            fetchData();
            showToast('Aset dihapus.');
        } catch (e) {
            showToast('Gagal menghapus aset.', 'error');
        }
    };

    const handleTransferAsset = async (payload) => {
        try {
            await handleApiCall('POST', '/assets/transfer', payload);
            fetchData();
            showToast('Transfer antar dompet berhasil.');
        } catch (e) { /* handled */ }
    };

    const handleCreateSplitBill = async (payload) => {
        try {
            await handleApiCall('POST', '/split-bills', payload);
            fetchData();
            showToast('Patungan berhasil dibuat.');
        } catch (e) { /* handled */ }
    };

    const handleParseReceipt = async (payload) => {
        return handleApiCall('POST', '/split-bills', { action: 'parse_receipt', ...payload });
    };

    const handleToggleSplitParticipant = async (splitId, payload) => {
        try {
            await handleApiCall('PUT', `/split-bills/${splitId}`, payload);
            fetchData();
            showToast('Status patungan diperbarui.');
        } catch (e) { /* handled */ }
    };

    const handleDeleteSplitBill = async (splitId) => {
        try {
            await handleApiCall('DELETE', `/split-bills/${splitId}`);
            fetchData();
            showToast('Patungan dihapus.');
        } catch (e) { /* handled */ }
    };

    const handleCreateGoal = async (payload) => {
        try {
            await handleApiCall('POST', '/goals', payload);
            fetchData();
            showToast('Target tabungan dibuat.');
        } catch (e) { /* handled */ }
    };

    const handleTopUpGoal = async (goalId, payload) => {
        try {
            await handleApiCall('PUT', `/goals/${goalId}`, payload);
            fetchData();
            showToast('Dana tabungan ditambahkan.');
        } catch (e) { /* handled */ }
    };

    const handleDeleteGoal = async (goalId) => {
        try {
            await handleApiCall('DELETE', `/goals/${goalId}`);
            fetchData();
            showToast('Target dihapus.');
        } catch (e) { /* handled */ }
    };

    const handleCreateBill = async (payload) => {
        try {
            await handleApiCall('POST', '/recurring-bills', payload);
            fetchData();
            showToast('Tagihan rutin ditambahkan.');
        } catch (e) { /* handled */ }
    };

    const handleUpdateBill = async (billId, payload) => {
        try {
            await handleApiCall('PUT', `/recurring-bills/${billId}`, payload);
            fetchData();
            showToast('Tagihan rutin diperbarui.');
        } catch (e) { /* handled */ }
    };

    const handlePayBill = async (billId, assetId, cycleKey) => {
        try {
            await handleApiCall('PUT', `/recurring-bills/${billId}`, { action: 'pay', assetId, cycleKey });
            fetchData();
            showToast('Tagihan dibayar & dicatat ke transaksi.');
        } catch (e) { /* handled */ }
    };

    const handleDeleteBill = async (billId) => {
        try {
            await handleApiCall('DELETE', `/recurring-bills/${billId}`);
            fetchData();
            showToast('Tagihan rutin dihapus.');
        } catch (e) { /* handled */ }
    };

    const selectTab = (tabId) => {
        setActiveTab(tabId);
        setIsMoreMenuOpen(false);
    };

    return (
        <div className="bg-[#F8F7F4] dark:bg-[#0E1110] min-h-screen flex flex-col transition-colors">
            <Header user={user} onSignOut={handleSignOut} onOpenQuickAdd={() => setIsQuickAddOpen(true)} />

            <QuickAddPalette
                isOpen={isQuickAddOpen}
                onClose={() => setIsQuickAddOpen(false)}
                assets={assets}
                onTransactionAdded={fetchData}
            />

            <CycleWrappedModal
                isOpen={isRecapOpen}
                onClose={() => setIsRecapOpen(false)}
                transactions={transactions}
                cycleConfig={cycleConfig}
            />

            <div className="max-w-7xl w-full mx-auto flex-grow px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-10">
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Desktop Sticky Sidebar */}
                    <aside className="hidden lg:block w-60 shrink-0">
                        <div className="sticky top-24 bg-white dark:bg-[#161A18] p-3.5 rounded-2xl border border-stone-200/80 dark:border-stone-800 shadow-sm space-y-5">
                            {NAV_GROUPS.map((group) => (
                                <div key={group.label}>
                                    <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                                        {group.label}
                                    </p>
                                    <div className="space-y-1">
                                        {group.items.map((item) => {
                                            const Icon = item.icon;
                                            const isActive = activeTab === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => selectTab(item.id)}
                                                    className={`flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                                        isActive
                                                            ? 'bg-emerald-900 text-white dark:bg-emerald-600 shadow-sm'
                                                            : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70 hover:text-stone-900 dark:hover:text-white'
                                                    }`}
                                                >
                                                    <Icon className="h-4 w-4 shrink-0" />
                                                    <span>{item.name}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </aside>

                    {/* Main Content Area */}
                    <main className="flex-1 min-w-0">
                        {activeTab === 'overview' && (
                            <div className="space-y-6 animate-fade-in">
                                <OverviewCockpit
                                    stats={stats}
                                    assets={assets}
                                    budgets={budgets}
                                    transactions={transactions}
                                    bills={bills}
                                    cycleConfig={cycleConfig}
                                    onOpenQuickAdd={() => setIsQuickAddOpen(true)}
                                    onOpenRecap={() => setIsRecapOpen(true)}
                                    onNavigate={selectTab}
                                />

                                <div className="bg-white dark:bg-[#161A18] p-6 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-800">
                                    <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 mb-4">Financial Charts</h2>
                                    {loading ? (
                                        <p className="text-sm text-stone-500 dark:text-stone-400 py-8 text-center">Loading charts...</p>
                                    ) : !stats ? (
                                        <p className="text-sm text-stone-500 dark:text-stone-400 py-8 text-center">No data.</p>
                                    ) : (
                                        <MonthlyStats stats={stats} />
                                    )}
                                </div>

                                <TransactionList
                                    transactions={transactions}
                                    onAdd={handleAddTransaction}
                                    onUpdate={handleUpdateTransaction}
                                    onDelete={handleDeleteTransaction}
                                />

                                {/* Editorial Telegram Banner */}
                                <div className="bg-white dark:bg-[#161A18] border border-stone-200/80 dark:border-stone-800 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                                    <div className="flex items-center gap-4">
                                        <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-center shrink-0">
                                            <Send className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                                        </div>
                                        <div>
                                            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                                                DompetHub Telegram Bot
                                            </h3>
                                            <p className="text-sm text-stone-500 dark:text-stone-400 mt-0.5">
                                                Catat transaksi &amp; tanya AI Advisor langsung dari chat Telegram Anda.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => selectTab('profile')}
                                        className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white text-sm font-semibold whitespace-nowrap transition-colors"
                                    >
                                        Connect Now
                                    </button>
                                </div>
                            </div>
                        )}
                        {activeTab === 'cashier' && <CashierMode onApiCall={handleApiCall} />}
                        {activeTab === 'calendar' && <CalendarView transactions={transactions} />}
                        {activeTab === 'history' && (
                            <TransactionHistory
                                transactions={transactions}
                                onUpdate={handleUpdateTransaction}
                                onDelete={handleDeleteTransaction}
                            />
                        )}
                        {activeTab === 'budget' && (
                            <BudgetManager
                                budgets={budgets}
                                transactions={transactions}
                                onSetBudget={handleSetBudget}
                                onDeleteBudget={handleDeleteBudget}
                                cycleConfig={cycleConfig}
                                onUpdateSettings={handleUpdateSettings}
                            />
                        )}
                        {activeTab === 'assets' && (
                            <AssetManager
                                assets={assets}
                                onAdd={handleAddAsset}
                                onUpdate={handleUpdateAsset}
                                onDelete={handleDeleteAsset}
                                onTransfer={handleTransferAsset}
                            />
                        )}
                        {activeTab === 'goals' && (
                            <SavingsGoals
                                goals={goals}
                                assets={assets}
                                onCreate={handleCreateGoal}
                                onTopUp={handleTopUpGoal}
                                onDelete={handleDeleteGoal}
                            />
                        )}
                        {activeTab === 'bills' && (
                            <RecurringBills
                                bills={bills}
                                assets={assets}
                                cycleConfig={cycleConfig}
                                onCreate={handleCreateBill}
                                onUpdate={handleUpdateBill}
                                onPay={handlePayBill}
                                onDelete={handleDeleteBill}
                            />
                        )}
                        {activeTab === 'splits' && (
                            <SplitBills
                                splitBills={splitBills}
                                assets={assets}
                                onCreate={handleCreateSplitBill}
                                onParseReceipt={handleParseReceipt}
                                onToggleParticipant={handleToggleSplitParticipant}
                                onDelete={handleDeleteSplitBill}
                            />
                        )}
                        {activeTab === 'advisor' && (
                            <AIChat
                                messages={chatMessages}
                                setMessages={setChatMessages}
                            />
                        )}
                        {activeTab === 'profile' && (
                            <UserProfile
                                user={user}
                                cycleConfig={cycleConfig}
                                transactions={transactions}
                                assets={assets}
                                onUpdateSettings={handleUpdateSettings}
                            />
                        )}
                    </main>
                </div>
            </div>

            {/* Mobile More Drawer */}
            {isMoreMenuOpen && (
                <div className="lg:hidden fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm flex items-end" onClick={() => setIsMoreMenuOpen(false)}>
                    <div
                        className="w-full bg-white dark:bg-[#161A18] rounded-t-3xl p-5 border-t border-stone-200 dark:border-stone-800 shadow-2xl animate-fade-in"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-sm font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">Menu Lainnya</span>
                            <button
                                type="button"
                                onClick={() => setIsMoreMenuOpen(false)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pb-4">
                            {[
                                { id: 'goals', name: 'Goals', icon: Target },
                                { id: 'bills', name: 'Tagihan Rutin', icon: Repeat },
                                { id: 'splits', name: 'Split Bills', icon: Users },
                                { id: 'calendar', name: 'Calendar', icon: Calendar },
                                { id: 'cashier', name: 'Mode Kasir', icon: Store },
                                { id: 'advisor', name: 'AI Advisor', icon: Sparkles },
                                { id: 'profile', name: 'Profile', icon: User },
                            ].map((item) => {
                                const Icon = item.icon;
                                const isActive = activeTab === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => selectTab(item.id)}
                                        className={`flex items-center gap-3 p-3.5 rounded-2xl border text-sm font-semibold transition-all ${
                                            isActive
                                                ? 'bg-emerald-900 text-white border-emerald-900 dark:bg-emerald-600 dark:border-emerald-600'
                                                : 'bg-stone-50 dark:bg-[#0E1110] text-stone-700 dark:text-stone-200 border-stone-200/80 dark:border-stone-800'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4 shrink-0" />
                                        <span>{item.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile Bottom Navigation Bar */}
            <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#161A18]/95 backdrop-blur-md border-t border-stone-200/80 dark:border-stone-800 px-2 py-1.5">
                <div className="max-w-md mx-auto grid grid-cols-5 items-center">
                    {[
                        { id: 'overview', name: 'Overview', icon: LayoutDashboard },
                        { id: 'history', name: 'History', icon: History },
                    ].map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => selectTab(item.id)}
                                className={`flex flex-col items-center justify-center py-1.5 text-[11px] font-medium transition-colors ${
                                    isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                <Icon className="h-5 w-5 mb-0.5" />
                                <span>{item.name}</span>
                            </button>
                        );
                    })}

                    <div className="flex justify-center">
                        <button
                            type="button"
                            onClick={() => setIsQuickAddOpen(true)}
                            aria-label="Quick Add Transaction"
                            className="h-11 w-11 -mt-4 rounded-2xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-lg flex items-center justify-center transition-transform active:scale-95"
                        >
                            <Plus className="h-5 w-5" />
                        </button>
                    </div>

                    {[
                        { id: 'budget', name: 'Budget', icon: PieChart },
                        { id: 'assets', name: 'Assets', icon: Wallet },
                    ].map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => selectTab(item.id)}
                                className={`flex flex-col items-center justify-center py-1.5 text-[11px] font-medium transition-colors ${
                                    isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-500 dark:text-stone-400'
                                }`}
                            >
                                <Icon className="h-5 w-5 mb-0.5" />
                                <span>{item.name}</span>
                            </button>
                        );
                    })}
                </div>
                <button
                    type="button"
                    onClick={() => setIsMoreMenuOpen(true)}
                    aria-label="More navigation options"
                    className="absolute right-2 -top-11 px-3 py-1.5 rounded-full bg-white dark:bg-[#161A18] border border-stone-200 dark:border-stone-700 shadow-md flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200"
                >
                    <Menu className="h-3.5 w-3.5" />
                    <span>More</span>
                </button>
            </nav>

            <div className="hidden lg:block">
                <Footer />
            </div>
        </div>
    );
}
