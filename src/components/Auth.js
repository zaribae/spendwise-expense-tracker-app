// src/components/Auth.js
import { confirmSignUp, signIn, signUp } from 'aws-amplify/auth';
import { useState } from 'react';
import Swal from 'sweetalert2';

function AuthCard({ title, subtitle, children }) {
    return (
        <div className="bg-white dark:bg-[#161A18] shadow-xl shadow-stone-200/60 dark:shadow-none rounded-3xl p-7 sm:p-8 border border-stone-200/80 dark:border-stone-800">
            <div className="mb-6 flex justify-center">
                <div className="dark:bg-white/95 dark:px-3 dark:py-1 dark:rounded-xl">
                    <img
                        src="/images/logo.PNG"
                        alt="DompetHub Logo"
                        className="h-12 w-auto object-contain"
                    />
                </div>
            </div>
            <h2 className="text-2xl font-bold text-center text-stone-900 dark:text-stone-100">{title}</h2>
            {subtitle && (
                <p className="text-center text-sm text-stone-500 dark:text-stone-400 mt-1 mb-6">{subtitle}</p>
            )}
            {!subtitle && <div className="mb-6" />}
            {children}
        </div>
    );
}

function InputField({ label, type, value, onChange, required = false, placeholder = '' }) {
    return (
        <div className="mb-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1.5">
                {label}
            </label>
            <input
                className="w-full py-2.5 px-3.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-[#0E1110] text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-all"
                type={type}
                value={value}
                onChange={onChange}
                required={required}
                placeholder={placeholder}
            />
        </div>
    );
}

export function SignUpForm({ setAuthScreen }) {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [step, setStep] = useState(1);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSignUp = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await signUp({
                username: email,
                password,
                options: { userAttributes: { email, name } },
            });
            setStep(2);
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    const handleConfirmSignUp = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await confirmSignUp({ username: email, confirmationCode: code });
            Swal.fire({ icon: 'success', title: 'Registration Successful!', text: 'You can now sign in.' });
            setAuthScreen('signIn');
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    if (step === 2) {
        return (
            <AuthCard title="Confirm Your Account" subtitle={`A confirmation code has been sent to ${email}.`}>
                <form onSubmit={handleConfirmSignUp}>
                    <InputField label="Confirmation Code" type="text" value={code} onChange={(e) => setCode(e.target.value)} required />
                    {error && <p className="text-red-600 dark:text-red-400 text-sm mt-2">{error}</p>}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-xl disabled:opacity-50 mt-4 transition-colors shadow-sm"
                    >
                        {loading ? 'Confirming...' : 'Confirm Account'}
                    </button>
                </form>
            </AuthCard>
        );
    }

    return (
        <AuthCard title="Create an Account" subtitle="Mulai kelola keuanganmu dengan cerdas">
            <form onSubmit={handleSignUp}>
                <InputField label="Full Name" type="text" value={name} onChange={(e) => setName(e.target.value)} required />
                <InputField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <InputField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="At least 8 characters" />
                {error && <p className="text-red-600 dark:text-red-400 text-sm mt-2">{error}</p>}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-xl disabled:opacity-50 mt-4 transition-colors shadow-sm"
                >
                    {loading ? 'Creating...' : 'Create Account'}
                </button>
                <p className="text-center text-sm text-stone-600 dark:text-stone-400 mt-5">
                    Already have an account?{' '}
                    <button type="button" onClick={() => setAuthScreen('signIn')} className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                        Sign In
                    </button>
                </p>
            </form>
        </AuthCard>
    );
}

export function SignInForm({ setAuthScreen, onSignIn }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSignIn = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await signIn({ username: email, password });
            Swal.fire({ icon: 'success', title: 'Signed In!', timer: 1500, showConfirmButton: false });
            onSignIn();
        } catch (err) {
            setError(err.message);
        }
        setLoading(false);
    };

    return (
        <AuthCard title="Welcome Back" subtitle="Masuk ke catatan keuangan DompetHub">
            <form onSubmit={handleSignIn}>
                <InputField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <InputField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                {error && <p className="text-red-600 dark:text-red-400 text-sm mt-2">{error}</p>}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-xl disabled:opacity-50 mt-4 transition-colors shadow-sm"
                >
                    {loading ? 'Signing In...' : 'Sign In'}
                </button>
                <p className="text-center text-sm text-stone-600 dark:text-stone-400 mt-5">
                    Don&apos;t have an account?{' '}
                    <button type="button" onClick={() => setAuthScreen('signUp')} className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                        Sign Up
                    </button>
                </p>
            </form>
        </AuthCard>
    );
}
