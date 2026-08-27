import React, { createContext, useContext, useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/gmail.readonly');
provider.addScope('https://www.googleapis.com/auth/gmail.send');

export type AppUser = {
  id: string;
  name: string;
  email: string;
  role: 'karyawan' | 'bod' | 'finance' | 'admin';
  bodOrder: number | null;
  position?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  createdAt: string;
};

interface AuthContextType {
  user: AppUser | null;
  appUser: AppUser | null;
  loading: boolean;
  gmailConnected: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authFetch: (url: string, options?: RequestInit) => Promise<Response>;
  checkGmailStatus: () => Promise<boolean>;
  refetchProfile: () => Promise<any>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [gmailConnected, setGmailConnected] = useState(false);

  const authFetch = async (url: string, options: RequestInit = {}) => {
    const token = localStorage.getItem('app_token');
    const headers = {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    return fetch(url, { ...options, headers });
  };

  const checkGmailStatus = async (): Promise<boolean> => {
    try {
      const res = await authFetch('/api/gmail/status');
      if (res.ok) {
        const data = await res.json();
        setGmailConnected(data.connected);
        return data.connected;
      }
    } catch (e) {
      console.error('Check Gmail status error:', e);
    }
    setGmailConnected(false);
    return false;
  };

  const fetchProfile = async (token: string) => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setAppUser(data);
        checkGmailStatus();
        return data;
      } else {
        localStorage.removeItem('app_token');
        setAppUser(null);
      }
    } catch (e) {
      console.error(e);
      localStorage.removeItem('app_token');
      setAppUser(null);
    }
  };

  useEffect(() => {
    // Check if token in URL from OAuth redirect
    const urlParams = new URLSearchParams(window.location.search);
    const tokenParam = urlParams.get('token');
    if (tokenParam) {
      localStorage.setItem('app_token', tokenParam);
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const token = localStorage.getItem('app_token');
    if (token) {
      fetchProfile(token).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: pass })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Login gagal');
    }
    const data = await res.json();
    localStorage.setItem('app_token', data.token);
    setAppUser(data.user);
    checkGmailStatus();
  };

  const registerWithEmail = async (email: string, pass: string) => {
    await loginWithEmail(email, pass);
  };

  const loginWithGoogle = async (): Promise<void> => {
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      const user = result.user;

      if (!accessToken || !user.email) {
        throw new Error("Gagal mendapatkan akses dari Google.");
      }

      // Check if user is already logged in and we're just connecting Gmail
      const currentToken = localStorage.getItem('app_token');
      let stateUserId = null;
      if (currentToken && appUser) {
        stateUserId = appUser.id;
      }

      const res = await fetch('/api/auth/google/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          name: user.displayName || '',
          access_token: accessToken,
          stateUserId
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Gagal login melalui server.');
      }

      const { token, user: dbUser } = await res.json();
      localStorage.setItem('app_token', token);
      setAppUser(dbUser);
      setGmailConnected(true);
    } catch (err: any) {
      console.error('Firebase Auth Error:', err);
      throw new Error(err.message || 'Gagal login menggunakan akun Google.');
    }
  };

  const logout = async () => {
    localStorage.removeItem('app_token');
    setAppUser(null);
    setGmailConnected(false);
  };

  const refetchProfile = async () => {
    const token = localStorage.getItem('app_token');
    if (token) {
      return await fetchProfile(token);
    }
  };

  return (
    <AuthContext.Provider value={{
      user: appUser,
      appUser,
      loading,
      gmailConnected,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      logout,
      authFetch,
      checkGmailStatus,
      refetchProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
