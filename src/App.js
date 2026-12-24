// src/App.js
import { Amplify } from 'aws-amplify';
import { fetchUserAttributes, getCurrentUser } from 'aws-amplify/auth';
import React, { useCallback, useEffect, useState } from 'react';
import awsConfig from './config';

import { SignInForm, SignUpForm } from './components/Auth';
import Dashboard from './components/Dashboard';
import LandingPage from './components/LandingPage';
import { ToastProvider } from './components/Toast';
import { ThemeProvider } from './hooks/useTheme';

Amplify.configure(awsConfig);

function AppContent() {
  const [user, setUser] = useState(null);
  const [authScreen, setAuthScreen] = useState('signIn');
  const [loading, setLoading] = useState(true);

  const checkUser = useCallback(async () => {
    setLoading(true);
    try {
      const { userId, username } = await getCurrentUser();
      const attributes = await fetchUserAttributes();
      setUser({ userId, username, ...attributes });
    } catch (error) {
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkUser();
  }, [checkUser]);

  if (loading) {
    return (
      <div className="bg-[#F8F7F4] dark:bg-[#0E1110] min-h-screen flex flex-col items-center justify-center gap-3 text-stone-600 dark:text-stone-300">
        <div className="h-8 w-8 rounded-full border-2 border-emerald-700 dark:border-emerald-400 border-t-transparent animate-spin" />
        <p className="text-sm font-medium tracking-wide">Memuat DompetHub...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingPage>
        {authScreen === 'signIn' ? (
          <SignInForm setAuthScreen={setAuthScreen} onSignIn={checkUser} />
        ) : (
          <SignUpForm setAuthScreen={setAuthScreen} />
        )}
      </LandingPage>
    );
  }

  return <Dashboard user={user} />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ThemeProvider>
  );
}
