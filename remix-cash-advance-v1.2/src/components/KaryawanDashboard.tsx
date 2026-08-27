import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { CashAdvanceRequest } from '../types.ts';
import { 
  Plus, Loader2, CheckCircle2, Clock, XCircle, FileText, Info, Eye, Search, 
  Download, Pencil, Trash2, Calendar, Tag, Building2, Wallet, X
} from 'lucide-react';
import { generateCashAdvancePdf } from '../lib/pdfGenerator.ts';
import RequestDetailModal from './RequestDetailModal.tsx';
import ConfirmModal from './ConfirmModal.tsx';

export default function KaryawanDashboard() {
  const { authFetch } = useAuth();
  const [requests, setRequests] = useState<CashAdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'semua' | 'pending' | 'disetujui' | 'selesai' | 'ditolak'>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals state
  const [detailRequestId, setDetailRequestId] = useState<string | null>(null);
  const [editingRequest, setEditingRequest] = useState<CashAdvanceRequest | null>(null);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    title: '',
    amount: '',
    category: 'Operasional event',
    client: '',
    description: ''
  });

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
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleExportPdf = async (requestId: string) => {
    setExportingId(requestId);
    try {
      const res = await authFetch(`/api/requests/${requestId}/details`);
      if (res.ok) {
        const details = await res.json();
        await generateCashAdvancePdf(details);
      } else {
        alert("Gagal mengunduh detail PDF pengajuan.");
      }
    } catch (error) {
      console.error("Failed to generate PDF", error);
      alert("Terjadi kesalahan saat membuat PDF.");
    } finally {
      setExportingId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          amount: parseFloat(formData.amount),
          category: formData.category,
          client: formData.client || null,
          description: formData.description
        })
      });

      if (res.ok) {
        setShowCreateForm(false);
        setFormData({ title: '', amount: '', category: 'Operasional event', client: '', description: '' });
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || 'Gagal mengirim pengajuan.');
      }
    } catch (error: any) {
      console.error("Failed to submit request", error);
      setErrorMessage(error.message || 'Terjadi kesalahan server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRequest) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      const res = await authFetch(`/api/requests/${editingRequest.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          amount: parseFloat(formData.amount),
          category: formData.category,
          client: formData.client || null,
          description: formData.description
        })
      });

      if (res.ok) {
        setEditingRequest(null);
        setFormData({ title: '', amount: '', category: 'Operasional event', client: '', description: '' });
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || 'Gagal merubah pengajuan.');
      }
    } catch (error: any) {
      setErrorMessage(error.message || 'Terjadi kesalahan server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRequestId) return;
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/requests/${deletingRequestId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setDeletingRequestId(null);
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal menghapus pengajuan.');
      }
    } catch (error: any) {
      alert(error.message || 'Gagal menghapus pengajuan.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (req: CashAdvanceRequest) => {
    setEditingRequest(req);
    setFormData({
      title: req.title,
      amount: String(req.amount),
      category: req.category,
      client: req.client || '',
      description: req.description || ''
    });
    setErrorMessage('');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock size={13} /> Menunggu BOD
          </span>
        );
      case 'lolos_finance':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <CheckCircle2 size={13} /> Lolos BOD
          </span>
        );
      case 'diproses':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <Clock size={13} /> Diproses Finance
          </span>
        );
      case 'selesai':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={13} /> Selesai (Cair)
          </span>
        );
      case 'ditolak':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <XCircle size={13} /> Ditolak
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  const filteredRequests = requests.filter(req => {
    if (activeTab === 'pending' && req.status !== 'pending') return false;
    if (activeTab === 'disetujui' && req.status !== 'lolos_finance' && req.status !== 'diproses') return false;
    if (activeTab === 'selesai' && req.status !== 'selesai') return false;
    if (activeTab === 'ditolak' && req.status !== 'ditolak') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesCode = (req.requestCode || '').toLowerCase().includes(q);
      const matchesTitle = req.title.toLowerCase().includes(q);
      const matchesClient = (req.client || '').toLowerCase().includes(q);
      const matchesCat = (req.category || '').toLowerCase().includes(q);
      if (!matchesCode && !matchesTitle && !matchesClient && !matchesCat) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4 md:space-y-6">
      {/* 1. Page Title + Primary Action Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Pengajuan Saya</h2>
        </div>
        <button 
          onClick={() => {
            setShowCreateForm(!showCreateForm);
            setFormData({ title: '', amount: '', category: 'Operasional event', client: '', description: '' });
            setErrorMessage('');
          }}
          className="bg-slate-900 text-white hover:bg-slate-800 px-4 py-2.5 rounded-xl font-semibold text-sm shadow-xs transition flex items-center gap-2 shrink-0"
        >
          {showCreateForm ? (
            <>
              <X size={18} />
              Batal Form
            </>
          ) : (
            <>
              <Plus size={18} />
              Buat Pengajuan Baru
            </>
          )}
        </button>
      </div>

      {/* Form Modal / Collapsible Form */}
      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="bg-slate-50 p-4 md:p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
            <Wallet className="text-slate-900" size={20} />
            <h3 className="font-bold text-slate-900 text-base">Buat Pengajuan Cash Advance Baru</h3>
          </div>
          
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs font-medium">
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Project *</label>
              <input 
                required 
                type="text" 
                placeholder="Contoh: Festival Jajanan Bango" 
                value={formData.title} 
                onChange={e => setFormData({...formData, title: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900" 
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp) *</label>
              <input 
                required 
                type="number" 
                placeholder="500000" 
                value={formData.amount} 
                onChange={e => setFormData({...formData, amount: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900" 
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
              <select 
                value={formData.category} 
                onChange={e => setFormData({...formData, category: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900"
              >
                <option value="Operasional event">Operasional event</option>
                <option value="Operasional Kantor">Operasional Kantor</option>
                <option value="Entertainment Client">Entertainment Client</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Klien *</label>
              <input 
                required
                type="text" 
                placeholder="Nama Perusahaan Klien" 
                value={formData.client} 
                onChange={e => setFormData({...formData, client: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900" 
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi *</label>
              <textarea 
                required 
                rows={3} 
                placeholder="Jelaskan kebutuhan pengajuan secara detail..." 
                value={formData.description} 
                onChange={e => setFormData({...formData, description: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900" 
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button 
              type="button" 
              onClick={() => setShowCreateForm(false)} 
              className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium hover:bg-slate-100 text-slate-700"
            >
              Batal
            </button>
            <button 
              type="submit" 
              disabled={submitting} 
              className="bg-slate-900 text-white px-6 py-2 rounded-xl hover:bg-slate-800 transition font-semibold text-sm disabled:opacity-50 flex items-center gap-2"
            >
              {submitting && <Loader2 className="animate-spin" size={16} />}
              {submitting ? 'Mengirim...' : 'Submit Pengajuan'}
            </button>
          </div>
        </form>
      )}

      {/* 2. Full Width Search Bar & Category Filter Tabs */}
      <div className="space-y-4">
        <div className="relative w-full">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari kode pengajuan, judul, client, atau kategori..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200/90 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 bg-slate-100 rounded-full w-5 h-5 flex items-center justify-center"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex border-b border-slate-200/80 gap-2 overflow-x-auto scrollbar-none flex-nowrap text-xs font-medium pb-1 w-full">
          <button
            onClick={() => setActiveTab('semua')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'semua'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100/80'
            }`}
          >
            Semua ({requests.length})
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'pending'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'text-amber-800 hover:text-amber-900 bg-amber-50'
            }`}
          >
            Menunggu ({requests.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveTab('disetujui')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'disetujui'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-blue-800 hover:text-blue-900 bg-blue-50'
            }`}
          >
            Disetujui ({requests.filter(r => r.status === 'lolos_finance' || r.status === 'diproses').length})
          </button>
          <button
            onClick={() => setActiveTab('selesai')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'selesai'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-emerald-800 hover:text-emerald-900 bg-emerald-50'
            }`}
          >
            Selesai ({requests.filter(r => r.status === 'selesai').length})
          </button>
          <button
            onClick={() => setActiveTab('ditolak')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'ditolak'
                ? 'bg-red-600 text-white shadow-2xs'
                : 'text-red-800 hover:text-red-900 bg-red-50'
            }`}
          >
            Ditolak ({requests.filter(r => r.status === 'ditolak').length})
          </button>
        </div>
      </div>

      {/* 3. Cards List Layout */}
      {loading ? (
        <div className="p-12 flex justify-center items-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 gap-2">
          <Loader2 className="animate-spin text-slate-600" size={20} />
          <span className="text-xs font-semibold text-slate-600">Memuat data pengajuan...</span>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-12 text-center text-slate-500 text-sm space-y-2 bg-white rounded-2xl border border-slate-200/90">
          <Info size={36} className="mx-auto text-slate-300" />
          <p className="font-bold text-slate-800">Tidak ada pengajuan ditemukan.</p>
          <p className="text-xs text-slate-400">
            {activeTab === 'semua' ? 'Anda belum memiliki riwayat pengajuan cash advance.' : `Tidak ada pengajuan dengan filter "${activeTab}".`}
          </p>
        </div>
      ) : (
        <>
        <div className="space-y-4 md:hidden">
          {filteredRequests.map(req => (
            <div 
              key={req.id} 
              onClick={() => setDetailRequestId(req.id)}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 md:p-6 hover:border-slate-300 transition space-y-4 cursor-pointer"
            >
              {/* Card Header: Code & Status Badge */}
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

              {/* Card Main Info */}
              <div className="space-y-2">
                <h3 className="text-base font-extrabold text-slate-900 truncate">
                  {req.title}
                </h3>

                {/* Metadata Row: Nominal · Kategori · Client */}
                <div className="text-xs text-slate-500 truncate">
                  <span className="font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</span>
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

              {/* Card Footer Actions */}
              <div className="flex items-center justify-end pt-3 border-t border-slate-100 mt-2">
                <div className="flex items-center gap-1.5">
                  {/* Dokumen = PDF */}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleExportPdf(req.id); }}
                    disabled={exportingId === req.id}
                    className="inline-flex items-center gap-1 text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-3 py-1.5 rounded-xl font-semibold transition disabled:opacity-50"
                    title="Cetak PDF"
                  >
                    {exportingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                    <span className="hidden sm:inline">PDF</span>
                  </button>
                  {/* Pensil = Edit (Hanya pending) */}
                  {req.status === 'pending' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); openEditModal(req); }}
                      className="inline-flex items-center gap-1 text-xs text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 px-3 py-1.5 rounded-xl font-semibold transition"
                      title="Edit Pengajuan"
                    >
                      <Pencil size={14} />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                  )}
                  {/* Tempat Sampah = Hapus (Hanya pending) */}
                  {req.status === 'pending' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setDeletingRequestId(req.id); }}
                      className="inline-flex items-center gap-1 text-xs text-red-700 bg-red-50 hover:bg-red-100 border border-red-200/80 px-3 py-1.5 rounded-xl font-semibold transition"
                      title="Hapus Pengajuan"
                    >
                      <Trash2 size={14} />
                      <span className="hidden sm:inline">Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Kode</th>
                  <th className="p-4">Nama Project</th>
                  <th className="p-4">Nominal</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Klien</th>
                  <th className="p-4">Tanggal</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map(req => (
                  <tr key={req.id} className="hover:bg-slate-50/50 transition cursor-pointer group" onClick={() => setDetailRequestId(req.id)}>
                    <td className="p-4">
                      <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-md">{req.requestCode || req.id.slice(0, 8)}</span>
                    </td>
                    <td className="p-4 font-bold text-slate-900 truncate max-w-[200px]" title={req.title}>{req.title}</td>
                    <td className="p-4 font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-1 text-slate-700"><Tag size={12} className="text-slate-400" />{req.category}</span>
                    </td>
                    <td className="p-4">
                      {req.client ? <span className="inline-flex items-center gap-1 text-slate-700"><Building2 size={12} className="text-slate-400" />{req.client}</span> : '-'}
                    </td>
                    <td className="p-4 whitespace-nowrap text-xs font-medium text-slate-500">
                      {new Date(req.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="p-4 whitespace-nowrap">{getStatusBadge(req.status)}</td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1.5 opacity-80 group-hover:opacity-100 transition">
                        <button onClick={() => handleExportPdf(req.id)} disabled={exportingId === req.id} className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-lg border border-emerald-200/60 transition disabled:opacity-50" title="Cetak PDF">
                          {exportingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                        </button>
                        {req.status === 'pending' && (
                          <>
                            <button onClick={() => openEditModal(req)} className="text-amber-700 bg-amber-50 hover:bg-amber-100 p-1.5 rounded-lg border border-amber-200/60 transition" title="Edit"><Pencil size={14} /></button>
                            <button onClick={() => setDeletingRequestId(req.id)} className="text-red-700 bg-red-50 hover:bg-red-100 p-1.5 rounded-lg border border-red-200/60 transition" title="Hapus"><Trash2 size={14} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Edit Request Modal */}
      {editingRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Edit Pengajuan ({editingRequest.requestCode || editingRequest.id})</h3>
              <button onClick={() => setEditingRequest(null)} className="text-slate-400 hover:text-slate-600 font-bold text-lg">✕</button>
            </div>

            {errorMessage && (
              <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-xl text-xs font-medium">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Project *</label>
                  <input 
                    required 
                    type="text" 
                    value={formData.title} 
                    onChange={e => setFormData({...formData, title: e.target.value})} 
                    className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (Rp) *</label>
                  <input 
                    required 
                    type="number" 
                    value={formData.amount} 
                    onChange={e => setFormData({...formData, amount: e.target.value})} 
                    className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
                  <select 
                    value={formData.category} 
                    onChange={e => setFormData({...formData, category: e.target.value})} 
                    className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                  >
                    <option value="Operasional event">Operasional event</option>
                    <option value="Operasional Kantor">Operasional Kantor</option>
                    <option value="Entertainment Client">Entertainment Client</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Klien *</label>
                  <input 
                    required
                    type="text" 
                    value={formData.client} 
                    onChange={e => setFormData({...formData, client: e.target.value})} 
                    className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20" 
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi *</label>
                  <textarea 
                    required 
                    rows={3} 
                    value={formData.description} 
                    onChange={e => setFormData({...formData, description: e.target.value})} 
                    className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20" 
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setEditingRequest(null)} 
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={submitting} 
                  className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2 rounded-xl text-xs font-semibold transition disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting && <Loader2 size={14} className="animate-spin" />}
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingRequestId)}
        title="Hapus Pengajuan"
        message="Apakah Anda yakin ingin menghapus pengajuan ini? Tindakan ini tidak dapat dibatalkan."
        confirmText="Hapus Pengajuan"
        isDanger={true}
        loading={submitting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeletingRequestId(null)}
      />

      {/* Detail Modal */}
      <RequestDetailModal
        requestId={detailRequestId}
        isOpen={Boolean(detailRequestId)}
        onClose={() => setDetailRequestId(null)}
      />
    </div>
  );
}
