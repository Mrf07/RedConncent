import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { User, Lock, CreditCard, ShieldAlert, CheckCircle2, X, Building, AlertCircle } from 'lucide-react';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COMMON_BANKS = [
  'Bank Central Asia (BCA)',
  'Bank Mandiri',
  'Bank Negara Indonesia (BNI)',
  'Bank Rakyat Indonesia (BRI)',
  'Bank Permata',
  'CIMB Niaga',
  'Bank Danamon',
  'Bank Syariah Indonesia (BSI)',
  'Lainnya / Custom Bank',
];

export default function AccountSettingsModal({ isOpen, onClose }: AccountSettingsModalProps) {
  const { appUser, authFetch, refetchProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');

  // Profile & Bank Form State
  const [name, setName] = useState(appUser?.name || '');
  const [email, setEmail] = useState(appUser?.email || '');
  const [bankName, setBankName] = useState(appUser?.bankName || '');
  const [customBankName, setCustomBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState(appUser?.bankAccountNumber || '');
  const [bankAccountName, setBankAccountName] = useState(appUser?.bankAccountName || '');

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status & Loading State
  const [loading, setLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!isOpen || !appUser) return null;

  const isAdmin = appUser.role === 'admin';
  const hasSavedBankData = Boolean(appUser.bankName && appUser.bankAccountNumber);
  const isBankLocked = hasSavedBankData && !isAdmin;

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const selectedBank = bankName === 'Lainnya / Custom Bank' ? customBankName : bankName;

      const bodyData: any = {
        name,
        email: isAdmin ? email : undefined,
      };

      if (!isBankLocked) {
        bodyData.bankName = selectedBank;
        bodyData.bankAccountNumber = bankAccountNumber;
        bodyData.bankAccountName = bankAccountName;
      }

      const res = await authFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui profil.');
      }

      setSuccess('Profil berhasil diperbarui!');
      await refetchProfile();
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat menyimpan profil.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }

    if (newPassword.length < 4) {
      setError('Password baru minimal 4 karakter.');
      return;
    }

    setPassLoading(true);

    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui password.');
      }

      setSuccess('Password berhasil diubah!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refetchProfile();
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat mengubah password.');
    } finally {
      setPassLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/20 text-blue-300 rounded-xl">
              <User size={20} />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-100">Pengaturan Akun</h3>
              <p className="text-xs text-slate-400">Profil, Data Bank & Keamanan Password</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-700/60 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50/80 px-6 pt-3 gap-3 shrink-0">
          <button
            onClick={() => { setActiveTab('profile'); setError(''); setSuccess(''); }}
            className={`flex items-center gap-2 pb-3 px-1 text-xs font-semibold border-b-2 transition ${
              activeTab === 'profile'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <User size={15} />
            Profil & Data Bank
          </button>
          <button
            onClick={() => { setActiveTab('security'); setError(''); setSuccess(''); }}
            className={`flex items-center gap-2 pb-3 px-1 text-xs font-semibold border-b-2 transition ${
              activeTab === 'security'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Lock size={15} />
            Ganti Password
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              <span>{success}</span>
            </div>
          )}

          {activeTab === 'profile' ? (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              {/* Account Basic Info Section */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Building size={14} className="text-blue-600" /> Profil Pengguna
                  </span>
                  <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold uppercase">
                    Role: {appUser.role}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="Masukkan nama lengkap Anda"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-600">Alamat Email</label>
                    {!isAdmin && (
                      <span className="text-[10px] text-amber-600 font-medium flex items-center gap-1">
                        <Lock size={10} /> Hanya Admin yang bisa edit
                      </span>
                    )}
                  </div>
                  <input
                    type="email"
                    required={isAdmin}
                    disabled={!isAdmin}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-3.5 py-2 text-sm border rounded-lg focus:outline-none ${
                      isAdmin
                        ? 'bg-white border-slate-300 focus:ring-2 focus:ring-blue-500'
                        : 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  />
                  {!isAdmin && (
                    <p className="text-[11px] text-slate-400 mt-1">
                      Email akun Anda terkunci secara otomatis. Hubungi Administrator jika butuh perubahan email.
                    </p>
                  )}
                </div>
              </div>

              {/* Bank Transfer Details Section */}
              {isBankLocked ? (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <CreditCard size={15} className="text-slate-600" />
                      Data Bank untuk Pencairan Dana
                    </span>
                    <span className="text-[11px] bg-amber-100 text-amber-800 border border-amber-200/80 px-2.5 py-0.5 rounded-full font-semibold flex items-center gap-1">
                      <Lock size={11} /> Tersimpan & Terkunci
                    </span>
                  </div>

                  <div className="p-3 bg-amber-50/80 border border-amber-200/80 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
                    <Lock size={15} className="shrink-0 text-amber-700 mt-0.5" />
                    <div>
                      <p className="font-bold">Data Rekening Telah Tersimpan</p>
                      <p className="text-[11px] text-amber-800/90 mt-0.5 leading-relaxed">
                        Setelah data bank disimpan, Anda hanya dapat melihat informasi data rekening. Perubahan data bank hanya dapat dilakukan oleh <strong>Administrator</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[11px] text-slate-400 font-medium block">Nama Bank</span>
                      <span className="text-xs font-bold text-slate-900 mt-0.5 block">{appUser.bankName || '-'}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                      <span className="text-[11px] text-slate-400 font-medium block">Nomor Rekening</span>
                      <span className="text-xs font-bold text-slate-900 font-mono mt-0.5 block">{appUser.bankAccountNumber || '-'}</span>
                    </div>
                    <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs sm:col-span-2">
                      <span className="text-[11px] text-slate-400 font-medium block">Nama Pemilik Rekening</span>
                      <span className="text-xs font-bold text-slate-900 mt-0.5 block">{appUser.bankAccountName || appUser.name}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-200/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900 uppercase tracking-wider">
                      <CreditCard size={15} className="text-blue-600" />
                      Data Bank untuk Pencairan Dana
                    </div>
                    {isAdmin && (
                      <span className="text-[10px] bg-purple-100 text-purple-700 font-semibold px-2 py-0.5 rounded-full">
                        Admin Mode (Dapat Edit)
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-blue-700/80 leading-relaxed">
                    Data rekening ini digunakan oleh tim Finance untuk mentransfer dana pengajuan Cash Advance yang telah disetujui.
                  </p>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama Bank</label>
                    <select
                      value={COMMON_BANKS.includes(bankName) ? bankName : (bankName ? 'Lainnya / Custom Bank' : '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'Lainnya / Custom Bank') {
                          setBankName('Lainnya / Custom Bank');
                          setCustomBankName('');
                        } else {
                          setBankName(val);
                        }
                      }}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none mb-2"
                    >
                      <option value="">-- Pilih Bank --</option>
                      {COMMON_BANKS.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>

                    {(bankName === 'Lainnya / Custom Bank' || (!COMMON_BANKS.includes(bankName) && bankName !== '')) && (
                      <input
                        type="text"
                        placeholder="Tuliskan nama bank Anda (cth: Bank Syariah Indonesia / Jenius)"
                        value={bankName === 'Lainnya / Custom Bank' ? customBankName : bankName}
                        onChange={(e) => {
                          setBankName('Lainnya / Custom Bank');
                          setCustomBankName(e.target.value);
                        }}
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      placeholder="Contoh: 8830192831"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none tracking-wide font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama Pemilik Rekening</label>
                    <input
                      type="text"
                      placeholder="Nama sesuai pada buku tabungan / rekening"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>

                  {!isAdmin && (
                    <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200/70 font-medium">
                      ⚠️ <strong>Catatan Penting:</strong> Setelah data bank pertama kali disimpan, data rekening ini akan terkunci secara otomatis dan hanya dapat diubah oleh Administrator.
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 shadow-sm"
                >
                  {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 uppercase tracking-wider">
                  <ShieldAlert size={15} className="text-amber-500" />
                  Keamanan Sandi Akun
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Gunakan kombinasi kata sandi yang kuat untuk menjaga keamanan akun Cash Advance Anda.
                </p>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Password Saat Ini</label>
                  <input
                    type="password"
                    placeholder="Masukkan password lama Anda"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Password Baru</label>
                  <input
                    type="password"
                    required
                    placeholder="Minimal 4 karakter"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Konfirmasi Password Baru</label>
                  <input
                    type="password"
                    required
                    placeholder="Ulangi password baru Anda"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={passLoading}
                  className="px-5 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 shadow-sm"
                >
                  {passLoading ? 'Memproses...' : 'Ubah Password'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
