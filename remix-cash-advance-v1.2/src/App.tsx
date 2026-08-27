import React, { useState, useEffect } from 'react';
import { useAuth } from './lib/AuthContext.tsx';
import KaryawanDashboard from './components/KaryawanDashboard.tsx';
import BodDashboard from './components/BodDashboard.tsx';
import FinanceDashboard from './components/FinanceDashboard.tsx';
import FinanceLaporan from './components/FinanceLaporan.tsx';
import AdminDashboard from './components/AdminDashboard.tsx';
import GmailWidget from './components/GmailWidget.tsx';
import AccountSettingsModal from './components/AccountSettingsModal.tsx';
import SideRays from './components/SideRays.tsx';
import { LogOut, ShieldCheck, Mail, Settings, User, Wallet, Menu, X, CreditCard, FileText } from 'lucide-react';

function LoginForm() {
  const { loginWithEmail, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(err.message || 'Gagal login menggunakan akun Google.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-zinc-900 p-4 overflow-hidden">
      {/* Background Animated Rays */}
      <div className="absolute inset-0 w-full h-full pointer-events-none z-0">
        <SideRays
          speed={2.5}
          rayColor1="#EF4444"
          rayColor2="#96c8ff"
          intensity={2}
          spread={2}
          origin="top-right"
          tilt={0}
          saturation={1.5}
          blend={0.75}
          falloff={1.6}
          opacity={1.0}
        />
      </div>

      <div className="relative bg-white p-5 sm:p-8 rounded-2xl shadow-xl w-full max-w-md border border-slate-100 z-10">
        <div className="text-center mb-4 sm:mb-6">
          <img 
            src="/logo.jpeg" 
            alt="Red Connect" 
            className="h-24 sm:h-36 mx-auto mb-2 sm:mb-3 object-contain" 
          />
          <h2 className="text-xl sm:text-2xl font-bold text-slate-800">Sistem Cash Advance</h2>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-lg mb-4 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Google OAuth Login Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleLoading || loading}
          className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-700 font-medium py-2.5 sm:py-3 px-4 rounded-xl border border-slate-300 shadow-sm transition disabled:opacity-50 mb-4 sm:mb-5 group"
        >
          {googleLoading ? (
            <span className="text-xs text-slate-500 font-medium animate-pulse">Menghubungkan ke Google...</span>
          ) : (
            <>
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span className="text-sm font-semibold text-slate-800">Masuk / Daftar dengan Google</span>
            </>
          )}
        </button>

        <div className="relative flex items-center justify-center my-4">
          <div className="border-t border-slate-200 w-full"></div>
          <span className="bg-white px-3 text-[11px] uppercase tracking-wider text-slate-400 font-medium absolute">
            atau dengan Email
          </span>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Email Perusahaan / Akun</label>
            <input 
              type="email" 
              placeholder="email@perusahaan.com" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              className="w-full border border-slate-300 p-2 sm:p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" 
              required 
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1 uppercase tracking-wider">Password</label>
            <input 
              type="password" 
              placeholder="••••••••" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              className="w-full border border-slate-300 p-2 sm:p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white" 
              required 
            />
          </div>
          <button 
            type="submit" 
            disabled={loading || googleLoading}
            className="bg-blue-600 text-white py-2 sm:py-2.5 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 mt-1 shadow-sm text-sm"
          >
            {loading ? 'Sedang masuk...' : 'Masuk dengan Email'}
          </button>
        </form>

        <p className="text-[11px] text-center text-slate-400 mt-5">
          Login Google otomatis mendaftarkan akun baru atau menghubungkan ke akun yang sesuai.
        </p>

        <div className="mt-6 pt-4 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-400 font-medium">
            Developed by <span className="font-bold text-slate-700">MRFStudio</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function Dasbor() {
  const { appUser, logout } = useAuth();
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeView, setActiveView] = useState<'dashboard' | 'laporan'>('dashboard');

  useEffect(() => {
    const path = window.location.pathname;
    if (path === '/finance/laporan' && appUser?.role === 'finance') {
      setActiveView('laporan');
    } else {
      setActiveView('dashboard');
    }
    
    const handlePopState = () => {
      const p = window.location.pathname;
      if (p === '/finance/laporan' && appUser?.role === 'finance') {
        setActiveView('laporan');
      } else {
        setActiveView('dashboard');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [appUser]);

  const navigateTo = (view: 'dashboard' | 'laporan', path: string) => {
    window.history.pushState({}, '', path);
    setActiveView(view);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-3 md:p-8 text-slate-800">
      <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
        {/* Top Navigation Header */}
        <header className="bg-white px-5 py-4 rounded-2xl shadow-xs border border-slate-200/90 flex justify-between items-center relative z-30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Wallet size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <button onClick={() => navigateTo('dashboard', '/')} className="text-xl font-extrabold text-slate-900 tracking-tight hover:opacity-80 transition cursor-pointer">CashAdvance</button>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                  appUser?.role === 'admin' ? 'bg-purple-100 text-purple-700 border border-purple-200' :
                  appUser?.role === 'finance' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' :
                  appUser?.role === 'bod' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                  'bg-blue-100 text-blue-700 border border-blue-200'
                }`}>
                  {appUser?.role} {appUser?.bodOrder ? `(BOD ${appUser.bodOrder})` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* 3-line Toggle Menu Button */}
          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition border border-slate-200 flex items-center justify-center cursor-pointer shadow-xs"
              title="Menu Pengguna"
              aria-label="Toggle Menu"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            {/* Dropdown Popover Menu */}
            {menuOpen && (
              <>
                {/* Backdrop overlay to close menu when clicking outside */}
                <div 
                  className="fixed inset-0 z-40 bg-slate-900/10 backdrop-blur-[1px]" 
                  onClick={() => setMenuOpen(false)} 
                />

                <div className="absolute right-0 mt-2.5 w-80 sm:w-88 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-50 divide-y divide-slate-100 animate-in fade-in slide-in-from-top-2 duration-150">
                  {/* Urutan 1: Nama (Huruf Kapital & Ukuran Lebih Besar), Email, Data Bank */}
                  <div className="pb-3.5">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">
                      Masuk sebagai
                    </p>
                    <h2 className="text-lg font-black text-slate-900 uppercase tracking-wide break-words">
                      {appUser?.name}
                    </h2>
                    <p className="text-xs text-slate-500 font-medium break-all mt-0.5">
                      {appUser?.email}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-start gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/70">
                      <CreditCard size={16} className="text-blue-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-600">
                        <span className="font-bold text-slate-700 block">Data Rekening Bank:</span>
                        {appUser?.bankName ? (
                          <div className="mt-0.5 leading-relaxed">
                            <span className="font-bold text-blue-700">{appUser.bankName}</span> • <span className="font-mono text-slate-800">{appUser.bankAccountNumber || '-'}</span>
                            {appUser.bankAccountName && (
                              <div className="text-slate-500 text-[11px]">a/n {appUser.bankAccountName}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-600 italic">Belum diisi (Klik Pengaturan Akun)</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Laporan Khusus Finance */}
                  {appUser?.role === 'finance' && (
                    <div className="py-2 border-b border-slate-100">
                      <button
                        onClick={() => {
                          setMenuOpen(false);
                          navigateTo('laporan', '/finance/laporan');
                        }}
                        className="w-full flex items-center gap-3 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100/90 p-2.5 rounded-xl transition text-left cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200/60">
                          <FileText size={16} />
                        </div>
                        <span className="font-semibold text-slate-800">Laporan</span>
                      </button>
                    </div>
                  )}

                  {/* Urutan 2: Pengaturan Akun */}
                  <div className="py-2">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setShowSettingsModal(true);
                      }}
                      className="w-full flex items-center gap-3 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100/90 p-2.5 rounded-xl transition text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200/60">
                        <Settings size={16} />
                      </div>
                      <span className="font-semibold text-slate-800">Pengaturan Akun</span>
                    </button>
                  </div>

                  {/* Urutan 3: Keluar */}
                  <div className="pt-2">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-3 text-xs font-semibold text-red-600 hover:bg-red-50 p-2.5 rounded-xl transition text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0 border border-red-200/50">
                        <LogOut size={16} />
                      </div>
                      <span className="font-bold">Keluar</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Modal Pengaturan Akun */}
        <AccountSettingsModal
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
        />

        {/* Widget Integrasi Gmail & Google */}
        <GmailWidget />

        {/* Dasbor Peran Dinamis */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3 md:p-6">
          {activeView === 'laporan' && appUser?.role === 'finance' ? (
            <FinanceLaporan onBack={() => navigateTo('dashboard', '/')} />
          ) : (
            <>
              {(appUser?.role === 'karyawan' || appUser?.role === 'employee' as any) && <KaryawanDashboard />}
              {appUser?.role === 'bod' && <BodDashboard />}
              {appUser?.role === 'finance' && <FinanceDashboard />}
              {appUser?.role === 'admin' && <AdminDashboard />}
            </>
          )}
        </div>

        {/* Footer Kredit Pengembang */}
        <footer className="pt-4 pb-6 text-center border-t border-slate-200/60 mt-8">
          <p className="text-xs text-slate-400 font-medium">
            Sistem Cash Advance • Developed with ❤️ by <span className="font-semibold text-slate-600">MRFStudio</span>
          </p>
        </footer>
      </div>
    </div>
  );
}

export default function App() {
  const { appUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-slate-50 text-slate-400 gap-3">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-xs font-medium">Memuat Aplikasi...</span>
      </div>
    );
  }
  if (!appUser) {
    return <LoginForm />;
  }
  return <Dasbor />;
}
