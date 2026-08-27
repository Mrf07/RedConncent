import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { AppUser, CashAdvanceRequest } from '../types.ts';
import { 
  Users, 
  FileText, 
  Plus, 
  Edit3, 
  Trash2, 
  Loader2, 
  Search, 
  Download, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  ShieldAlert,
  X,
  Key,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Lock,
  Check,
  MoreVertical
} from 'lucide-react';
import ConfirmModal from './ConfirmModal.tsx';
import { generateCashAdvancePdf } from '../lib/pdfGenerator.ts';

export default function AdminDashboard() {
  const { authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<'users' | 'requests'>('users');

  // User State
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<AppUser | null>(null);
  const [userFormSubmitting, setUserFormSubmitting] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [activeActionMenu, setActiveActionMenu] = useState<string | null>(null);

  // Reset Password Modal State
  const [resetPasswordUser, setResetPasswordUser] = useState<AppUser | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showResetPasswordVisible, setShowResetPasswordVisible] = useState(false);
  const [resetPasswordSubmitting, setResetPasswordSubmitting] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState('');
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState('');

  const [userFormData, setUserFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'karyawan' as AppUser['role'],
    bodOrder: '',
    position: '',
    bankName: '',
    bankAccountNumber: '',
    bankAccountName: ''
  });

  // Request State
  const [requests, setRequests] = useState<CashAdvanceRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [searchRequestQuery, setSearchRequestQuery] = useState('');
  const [requestStatusFilter, setRequestStatusFilter] = useState<string>('semua');
  const [editingRequest, setEditingRequest] = useState<CashAdvanceRequest | null>(null);
  const [deletingRequest, setDeletingRequest] = useState<CashAdvanceRequest | null>(null);
  const [requestFormSubmitting, setRequestFormSubmitting] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const [requestFormData, setRequestFormData] = useState({
    title: '',
    amount: '',
    category: 'Operasional event',
    client: '',
    description: '',
    status: 'pending' as CashAdvanceRequest['status']
  });

  // Fetch Users
  const fetchUsers = async () => {
    try {
      const res = await authFetch('/api/admin/users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (error) {
      console.error("Failed to fetch users", error);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Fetch Requests
  const fetchRequests = async () => {
    try {
      const res = await authFetch('/api/requests');
      if (res.ok) {
        const data = await res.json();
        setRequests(data);
      }
    } catch (error) {
      console.error("Failed to fetch requests", error);
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchRequests();
  }, []);

  // --- USER HANDLERS ---
  const handleOpenAddUser = () => {
    setEditingUser(null);
    setUserFormData({
      name: '',
      email: '',
      password: '',
      role: 'karyawan',
      bodOrder: '',
      position: '',
      bankName: '',
      bankAccountNumber: '',
      bankAccountName: ''
    });
    setUserFormError('');
    setShowAddUserModal(true);
  };

  const handleOpenEditUser = (u: AppUser) => {
    setEditingUser(u);
    setUserFormData({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      bodOrder: u.bodOrder ? u.bodOrder.toString() : '',
      position: u.position || '',
      bankName: u.bankName || '',
      bankAccountNumber: u.bankAccountNumber || '',
      bankAccountName: u.bankAccountName || ''
    });
    setUserFormError('');
    setShowAddUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormSubmitting(true);
    setUserFormError('');

    try {
      const endpoint = editingUser ? `/api/admin/users/${editingUser.id}` : '/api/admin/users';
      const method = editingUser ? 'PUT' : 'POST';

      const payload: any = {
        name: userFormData.name,
        email: userFormData.email,
        role: userFormData.role,
        bodOrder: userFormData.role === 'bod' ? userFormData.bodOrder : null,
        position: userFormData.position || null,
        bankName: userFormData.bankName,
        bankAccountNumber: userFormData.bankAccountNumber,
        bankAccountName: userFormData.bankAccountName
      };

      if (userFormData.password && userFormData.password.trim()) {
        payload.password = userFormData.password.trim();
      }

      const res = await authFetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setShowAddUserModal(false);
        setEditingUser(null);
        fetchUsers();
      } else {
        const err = await res.json().catch(() => ({}));
        setUserFormError(err.error || 'Gagal menyimpan data user.');
      }
    } catch (error: any) {
      setUserFormError(error.message || 'Terjadi kesalahan server.');
    } finally {
      setUserFormSubmitting(false);
    }
  };

  // --- RESET PASSWORD HANDLERS ---
  const handleOpenResetPassword = (u: AppUser) => {
    setResetPasswordUser(u);
    setNewPasswordInput('');
    setShowResetPasswordVisible(false);
    setResetPasswordError('');
    setResetPasswordSuccess('');
  };

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let pass = '';
    for (let i = 0; i < 8; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPasswordInput(pass);
    setShowResetPasswordVisible(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordUser) return;
    if (!newPasswordInput || newPasswordInput.trim().length < 4) {
      setResetPasswordError('Password baru minimal 4 karakter.');
      return;
    }

    setResetPasswordSubmitting(true);
    setResetPasswordError('');
    setResetPasswordSuccess('');

    try {
      const res = await authFetch(`/api/admin/users/${resetPasswordUser.id}/reset-password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: newPasswordInput.trim() })
      });

      if (res.ok) {
        setResetPasswordSuccess(`Password untuk ${resetPasswordUser.name} berhasil diperbarui.`);
        setTimeout(() => {
          setResetPasswordUser(null);
          setNewPasswordInput('');
          setResetPasswordSuccess('');
          fetchUsers();
        }, 1800);
      } else {
        const err = await res.json().catch(() => ({}));
        setResetPasswordError(err.error || 'Gagal mereset password.');
      }
    } catch (error: any) {
      setResetPasswordError(error.message || 'Terjadi kesalahan server.');
    } finally {
      setResetPasswordSubmitting(false);
    }
  };

  const handleDeleteUserConfirm = async () => {
    if (!deletingUser) return;
    setUserFormSubmitting(true);
    try {
      const res = await authFetch(`/api/admin/users/${deletingUser.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setDeletingUser(null);
        fetchUsers();
        fetchRequests();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Gagal menghapus user.');
      }
    } catch (error) {
      console.error("Failed to delete user", error);
    } finally {
      setUserFormSubmitting(false);
    }
  };

  // --- REQUEST HANDLERS ---
  const handleOpenEditRequest = (req: CashAdvanceRequest) => {
    setEditingRequest(req);
    setRequestFormData({
      title: req.title,
      amount: req.amount.toString(),
      category: req.category,
      client: req.client || '',
      description: req.description,
      status: req.status
    });
  };

  const handleSaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest) return;
    setRequestFormSubmitting(true);

    try {
      const res = await authFetch(`/api/admin/requests/${editingRequest.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: requestFormData.title,
          amount: parseFloat(requestFormData.amount),
          category: requestFormData.category,
          client: requestFormData.client || null,
          description: requestFormData.description,
          status: requestFormData.status
        })
      });

      if (res.ok) {
        setEditingRequest(null);
        fetchRequests();
      } else {
        alert("Gagal memperbarui pengajuan.");
      }
    } catch (error) {
      console.error("Failed to update request", error);
    } finally {
      setRequestFormSubmitting(false);
    }
  };

  const handleDeleteRequestConfirm = async () => {
    if (!deletingRequest) return;
    setRequestFormSubmitting(true);
    try {
      const res = await authFetch(`/api/admin/requests/${deletingRequest.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setDeletingRequest(null);
        fetchRequests();
      } else {
        alert("Gagal menghapus pengajuan.");
      }
    } catch (error) {
      console.error("Failed to delete request", error);
    } finally {
      setRequestFormSubmitting(false);
    }
  };

  const handleExportPdf = async (requestId: string) => {
    setExportingPdfId(requestId);
    try {
      const res = await authFetch(`/api/requests/${requestId}/details`);
      if (res.ok) {
        const details = await res.json();
        await generateCashAdvancePdf(details);
      } else {
        alert("Gagal mengunduh PDF.");
      }
    } catch (error) {
      console.error("Failed to export PDF", error);
    } finally {
      setExportingPdfId(null);
    }
  };

  // Status badges
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800"><Clock size={12} /> Menunggu BOD</span>;
      case 'lolos_finance':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800"><CheckCircle2 size={12} /> Disetujui BOD</span>;
      case 'diproses':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800"><Clock size={12} /> Diproses Finance</span>;
      case 'selesai':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800"><CheckCircle2 size={12} /> Selesai</span>;
      case 'ditolak':
        return <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800"><XCircle size={12} /> Ditolak</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100">{status}</span>;
    }
  };

  // Filtered Users
  const filteredUsers = users.filter(u => {
    if (!searchUserQuery.trim()) return true;
    const q = searchUserQuery.toLowerCase().trim();
    return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q);
  });

  // Filtered Requests
  const filteredRequests = requests.filter(r => {
    if (requestStatusFilter !== 'semua' && r.status !== requestStatusFilter) return false;

    if (searchRequestQuery.trim()) {
      const q = searchRequestQuery.toLowerCase().trim();
      const matchesCode = (r.requestCode || '').toLowerCase().includes(q);
      const matchesTitle = r.title.toLowerCase().includes(q);
      const matchesClient = (r.client || '').toLowerCase().includes(q);
      const matchesUser = (r.userName || '').toLowerCase().includes(q) || (r.userEmail || '').toLowerCase().includes(q);
      const matchesCat = (r.category || '').toLowerCase().includes(q);
      if (!matchesCode && !matchesTitle && !matchesClient && !matchesUser && !matchesCat) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Panel Administrator</h2>
        </div>
      </div>

      {/* Main Sub Navigation Tabs */}
      <div className="flex border-b border-slate-200/80 gap-2 text-xs font-semibold pb-1 overflow-x-auto scrollbar-none flex-nowrap w-full">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'users'
              ? 'bg-slate-900 text-white shadow-2xs font-bold'
              : 'text-slate-600 hover:text-slate-900 bg-slate-100/80'
          }`}
        >
          <Users size={16} />
          Manajemen User ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'requests'
              ? 'bg-slate-900 text-white shadow-2xs font-bold'
              : 'text-slate-600 hover:text-slate-900 bg-slate-100/80'
          }`}
        >
          <FileText size={16} />
          Seluruh Pengajuan ({requests.length})
        </button>
      </div>

      {/* --- TAB 1: USERS MANAGEMENT --- */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
            {/* Search Users */}
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, email, atau role user..."
                value={searchUserQuery}
                onChange={e => setSearchUserQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
              {searchUserQuery && (
                <button
                  onClick={() => setSearchUserQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Add User Button */}
            <button
              onClick={handleOpenAddUser}
              className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-blue-700 transition shadow-xs shrink-0"
            >
              <Plus size={16} /> Tambah User Baru
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
            {loadingUsers ? (
              <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">Tidak ada user ditemukan.</div>
            ) : (
                            <>
              <div className="space-y-4 md:hidden p-4">
                {filteredUsers.map(u => (
                  <div key={u.id} className="bg-white border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div>
                        <div className="font-bold text-slate-900 text-sm truncate">{u.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">ID: {u.id}</div>
                      </div>
                      <div className="text-xs text-slate-600 font-mono truncate">{u.email}</div>
                      <div>
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold capitalize ${
                            u.role === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                            u.role === 'bod' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                            u.role === 'finance' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                            'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {u.role}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => handleOpenEditUser(u)} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition" title="Edit User">
                        <Edit3 size={16} />
                      </button>
                      <button onClick={() => handleOpenResetPassword(u)} className="p-2 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-xl transition" title="Reset Password">
                        <Key size={16} />
                      </button>
                      <button onClick={() => setDeletingUser(u)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition" title="Hapus User">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <th className="p-4">Pengguna</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Role</th>
                      <th className="p-4 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50 transition">
                        <td className="p-4">
                          <div className="font-semibold text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-400 font-mono">ID: {u.id}</div>
                        </td>
                        <td className="p-4 text-slate-600 text-xs font-mono">{u.email}</td>
                        <td className="p-4">
                          <button 
                            onClick={() => handleOpenEditUser(u)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize transition hover:opacity-80 ${
                            u.role === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-200/60' :
                            u.role === 'bod' ? 'bg-amber-100 text-amber-800 border border-amber-200/60' :
                            u.role === 'finance' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/60' :
                            'bg-slate-100 text-slate-700 border border-slate-200/60'
                          }`}>
                            {u.role} {u.role === 'bod' && u.bodOrder ? `(${u.bodOrder})` : ''}
                          </button>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleOpenResetPassword(u)} className="p-1.5 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-lg transition" title="Reset Password">
                              <Key size={14} />
                            </button>
                            <button onClick={() => handleOpenEditUser(u)} className="p-1.5 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition" title="Edit User">
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => setDeletingUser(u)} className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition" title="Hapus User">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* --- TAB 2: REQUESTS MANAGEMENT --- */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
            {/* Search Requests */}
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari kode, judul, pemohon, client..."
                value={searchRequestQuery}
                onChange={e => setSearchRequestQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
              />
              {searchRequestQuery && (
                <button
                  onClick={() => setSearchRequestQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Filter Status */}
            <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-medium overflow-x-auto scrollbar-none flex-nowrap w-full">
              {['semua', 'pending', 'lolos_finance', 'diproses', 'selesai', 'ditolak'].map(st => (
                <button
                  key={st}
                  onClick={() => setRequestStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap capitalize ${
                    requestStatusFilter === st ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'semua' ? 'Semua Status' : st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
            {loadingRequests ? (
              <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
            ) : filteredRequests.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">Tidak ada pengajuan ditemukan.</div>
            ) : (
              <>
              <div className="space-y-4 md:hidden p-4">
                {filteredRequests.map(req => (
                  <div key={req.id} className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 hover:border-slate-300 transition space-y-4">
                    {/* Header: Code & Main Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-md">
                          {req.requestCode || req.id.slice(0, 8)}
                        </span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="text-xs text-slate-500 font-medium">
                          {new Date(req.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>
                      <div>
                        {getStatusBadge(req.status)}
                      </div>
                    </div>

                    {/* Content: Title & Metadata */}
                    <div className="space-y-2">
                      <h3 className="text-base font-extrabold text-slate-900 truncate">
                        {req.title}
                      </h3>

                      {/* Metadata Row: Nominal · Pemohon · Kategori · Client */}
                      <div className="text-xs text-slate-500 truncate">
                        <span className="font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-semibold text-slate-700">{req.userName || req.userId}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span>{req.category}</span>
                        {req.client && (
                          <>
                            <span className="mx-1.5 text-slate-300">·</span>
                            <span>{req.client}</span>
                          </>
                        )}
                      </div>
                      
                      {/* Description Snippet */}
                      {req.description && (
                        <p className="text-xs text-slate-500 truncate mt-1">
                          {req.description}
                        </p>
                      )}
                    </div>
                    
                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 mt-2">
                      <button
                        onClick={() => handleExportPdf(req.id)}
                        disabled={exportingPdfId === req.id}
                        className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition disabled:opacity-50"
                        title="Export PDF"
                      >
                        {exportingPdfId === req.id ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                      </button>
                      <button
                        onClick={() => handleOpenEditRequest(req)}
                        className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition"
                        title="Edit / Override Detail & Status"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        onClick={() => setDeletingRequest(req)}
                        className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition"
                        title="Hapus Pengajuan"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <th className="p-4">Kode</th>
                      <th className="p-4">Nama Project</th>
                      <th className="p-4">Pemohon</th>
                      <th className="p-4">Nominal</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-center">Aksi Override</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRequests.map(req => (
                      <tr key={req.id} className="hover:bg-slate-50 transition">
                        <td className="p-4 font-mono text-xs font-semibold text-slate-600">{req.requestCode || req.id.slice(0, 8)}</td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-900 truncate max-w-[200px]" title={req.title}>{req.title}</div>
                          <div className="text-xs text-slate-400">{req.category} {req.client ? ` • Klien: ${req.client}` : ''}</div>
                        </td>
                        <td className="p-4 text-xs text-slate-800">
                          <div className="font-medium">{req.userName || req.userId}</div>
                          <div className="text-slate-400">{req.userEmail || ''}</div>
                        </td>
                        <td className="p-4 font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</td>
                        <td className="p-4 whitespace-nowrap">
                          {getStatusBadge(req.status)}
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleExportPdf(req.id)}
                              disabled={exportingPdfId === req.id}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition flex items-center gap-1 disabled:opacity-50"
                              title="Export PDF"
                            >
                              {exportingPdfId === req.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} PDF
                            </button>
                            <button
                              onClick={() => handleOpenEditRequest(req)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition flex items-center gap-1"
                              title="Edit / Override Detail & Status"
                            >
                              <Edit3 size={14} /> Edit
                            </button>
                            <button
                              onClick={() => setDeletingRequest(req)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition"
                              title="Hapus Pengajuan"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* --- MODAL ADD / EDIT USER --- */}
      {(showAddUserModal || editingUser) && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingUser ? 'Edit User' : 'Tambah User Baru'}
              </h3>
              <button
                onClick={() => { setShowAddUserModal(false); setEditingUser(null); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            {userFormError && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs">
                {userFormError}
              </div>
            )}

            <form onSubmit={handleSaveUser} className="space-y-4 text-xs font-medium text-slate-700">
              <div>
                <label className="block mb-1">Nama Lengkap *</label>
                <input
                  required
                  type="text"
                  placeholder="Nama Pengguna"
                  value={userFormData.name}
                  onChange={e => setUserFormData({ ...userFormData, name: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block mb-1">Email *</label>
                <input
                  required
                  type="email"
                  placeholder="email@perusahaan.com"
                  value={userFormData.email}
                  onChange={e => setUserFormData({ ...userFormData, email: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium">
                  {editingUser ? 'Set / Reset Password (Opsional)' : 'Password Login (Opsional)'}
                </label>
                <input
                  type="text"
                  placeholder={editingUser ? "Ketik jika ingin mereset password..." : "Ketik password akun..."}
                  value={userFormData.password}
                  onChange={e => setUserFormData({ ...userFormData, password: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {editingUser ? 'Kosongkan jika tidak ingin mereset password.' : 'Admin dapat menentukan password awal user di sini.'}
                </p>
              </div>

              <div>
                <label className="block mb-1">Role *</label>
                <select
                  value={userFormData.role}
                  onChange={e => setUserFormData({ ...userFormData, role: e.target.value as any })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="karyawan">Karyawan</option>
                  <option value="bod">BOD (Board of Directors)</option>
                  <option value="finance">Finance</option>
                  <option value="admin">Admin System</option>
                </select>
              </div>

              {userFormData.role === 'bod' && (
                <div>
                  <label className="block mb-1">Urutan BOD (e.g. 1 untuk BOD 1)</label>
                  <input
                    type="number"
                    placeholder="1"
                    value={userFormData.bodOrder}
                    onChange={e => setUserFormData({ ...userFormData, bodOrder: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block mb-1">Jabatan</label>
                <input
                  type="text"
                  placeholder="Contoh: Project Coordinator, Staff Marketing, dst"
                  value={userFormData.position}
                  onChange={e => setUserFormData({ ...userFormData, position: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-3 border-t space-y-3">
                <label className="block text-xs font-bold uppercase text-slate-500 tracking-wider">
                  Data Rekening Bank
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama Bank</label>
                    <input
                      type="text"
                      placeholder="Cth: BCA, Mandiri, BRI"
                      value={userFormData.bankName}
                      onChange={e => setUserFormData({ ...userFormData, bankName: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Rekening</label>
                    <input
                      type="text"
                      placeholder="Cth: 8830192831"
                      value={userFormData.bankAccountNumber}
                      onChange={e => setUserFormData({ ...userFormData, bankAccountNumber: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama Pemilik Rekening</label>
                    <input
                      type="text"
                      placeholder="Atas nama pada rekening"
                      value={userFormData.bankAccountName}
                      onChange={e => setUserFormData({ ...userFormData, bankAccountName: e.target.value })}
                      className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => { setShowAddUserModal(false); setEditingUser(null); }}
                  className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={userFormSubmitting}
                  className="px-5 py-2 rounded-lg text-sm bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50 flex items-center gap-2"
                >
                  {userFormSubmitting && <Loader2 size={16} className="animate-spin" />}
                  {editingUser ? 'Simpan Perubahan' : 'Simpan User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL RESET PASSWORD USER --- */}
      {resetPasswordUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-start border-b pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Reset Password User
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {resetPasswordUser.name} ({resetPasswordUser.email})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setResetPasswordUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="bg-amber-50 border border-amber-200/80 p-3 rounded-xl text-xs text-amber-800 flex items-start gap-2">
              <Lock size={16} className="shrink-0 mt-0.5 text-amber-700" />
              <div>
                <span className="font-bold">Akses Admin:</span> Anda dapat membuat/mengganti password untuk akun ini secara langsung tanpa perlu mengetahui password lamanya. User dapat langsung login menggunakan password baru ini.
              </div>
            </div>

            {resetPasswordError && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs font-medium">
                {resetPasswordError}
              </div>
            )}

            {resetPasswordSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2">
                <Check size={18} className="text-emerald-600 shrink-0" />
                <span>{resetPasswordSuccess}</span>
              </div>
            )}

            <form onSubmit={handleResetPasswordSubmit} className="space-y-4 text-xs font-medium text-slate-700">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-bold text-slate-800">Password Baru *</label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={12} />
                    Acak Password
                  </button>
                </div>

                <div className="relative">
                  <input
                    required
                    type={showResetPasswordVisible ? 'text' : 'password'}
                    placeholder="Masukkan password baru..."
                    value={newPasswordInput}
                    onChange={e => setNewPasswordInput(e.target.value)}
                    className="w-full pl-3 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPasswordVisible(!showResetPasswordVisible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showResetPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Minimal 4 karakter. Pastikan mencatat atau mengomunikasikan password ini kepada user.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResetPasswordUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordSubmitting || !newPasswordInput}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition flex items-center gap-1.5 disabled:opacity-50 shadow-xs cursor-pointer"
                >
                  {resetPasswordSubmitting && <Loader2 size={14} className="animate-spin" />}
                  Simpan Password Baru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL EDIT / OVERRIDE REQUEST --- */}
      {editingRequest && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-100 max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <span className="font-mono text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                  {editingRequest.requestCode || editingRequest.id}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">Override / Edit Pengajuan</h3>
              </div>
              <button
                onClick={() => setEditingRequest(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRequest} className="space-y-4 text-xs font-medium text-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block mb-1">Nama Project *</label>
                  <input
                    required
                    type="text"
                    value={requestFormData.title}
                    onChange={e => setRequestFormData({ ...requestFormData, title: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block mb-1">Nominal (Rp) *</label>
                  <input
                    required
                    type="number"
                    value={requestFormData.amount}
                    onChange={e => setRequestFormData({ ...requestFormData, amount: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block mb-1">Kategori *</label>
                  <input
                    required
                    type="text"
                    value={requestFormData.category}
                    onChange={e => setRequestFormData({ ...requestFormData, category: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block mb-1">Klien *</label>
                  <input
                    required
                    type="text"
                    value={requestFormData.client}
                    onChange={e => setRequestFormData({ ...requestFormData, client: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 font-bold text-blue-700">Override Status Pengajuan *</label>
                <select
                  value={requestFormData.status}
                  onChange={e => setRequestFormData({ ...requestFormData, status: e.target.value as any })}
                  className="w-full p-2.5 border border-blue-300 rounded-lg text-sm bg-blue-50/50 font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="pending">pending (Menunggu Persetujuan BOD)</option>
                  <option value="lolos_finance">lolos_finance (Disetujui BOD, ke Finance)</option>
                  <option value="diproses">diproses (Diproses Pencairan Finance)</option>
                  <option value="selesai">selesai (Dana Cair)</option>
                  <option value="ditolak">ditolak (Ditolak)</option>
                </select>
              </div>

              <div>
                <label className="block mb-1">Deskripsi *</label>
                <textarea
                  required
                  rows={3}
                  value={requestFormData.description}
                  onChange={e => setRequestFormData({ ...requestFormData, description: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setEditingRequest(null)}
                  className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={requestFormSubmitting}
                  className="px-5 py-2 rounded-lg text-sm bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50 flex items-center gap-2"
                >
                  {requestFormSubmitting && <Loader2 size={16} className="animate-spin" />}
                  Simpan Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CONFIRMATION DIALOG FOR USER DELETION --- */}
      <ConfirmModal
        isOpen={!!deletingUser}
        title="Konfirmasi Hapus User"
        message={`Yakin ingin menghapus user "${deletingUser?.name}" (${deletingUser?.email})? Seluruh data terkait user ini akan ikut terhapus.`}
        confirmText="Yakin, Hapus User"
        cancelText="Batal"
        loading={userFormSubmitting}
        onConfirm={handleDeleteUserConfirm}
        onClose={() => setDeletingUser(null)}
      />

      {/* --- CONFIRMATION DIALOG FOR REQUEST DELETION --- */}
      <ConfirmModal
        isOpen={!!deletingRequest}
        title="Konfirmasi Hapus Pengajuan"
        message={`Yakin ingin menghapus pengajuan "${deletingRequest?.requestCode || deletingRequest?.title}"? Data tidak dapat dikembalikan.`}
        confirmText="Yakin, Hapus Pengajuan"
        cancelText="Batal"
        loading={requestFormSubmitting}
        onConfirm={handleDeleteRequestConfirm}
        onClose={() => setDeletingRequest(null)}
      />
    </div>
  );
}
