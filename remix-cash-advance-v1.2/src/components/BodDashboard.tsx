import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { CashAdvanceRequest } from '../types.ts';
import { 
  Loader2, CheckCircle2, XCircle, Clock, CheckCircle, Search, FileText, 
  Eye, User, Tag, Building2, Calendar, ShieldCheck, Plus, Wallet
} from 'lucide-react';
import { generateCashAdvancePdf } from '../lib/pdfGenerator.ts';
import RequestDetailModal from './RequestDetailModal.tsx';

export default function BodDashboard() {
  const { authFetch, user: appUser } = useAuth();
  const [requests, setRequests] = useState<CashAdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'pending' | 'disetujui' | 'semua'>('pending');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State for Request Details
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  // Form states
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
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
        setFormData({ title: '', amount: '', category: 'Operasional event', client: '', description: '' });
        setShowCreateForm(false);
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || 'Gagal membuat pengajuan.');
      }
    } catch (error: any) {
      setErrorMessage(error.message || 'Terjadi kesalahan server.');
    } finally {
      setSubmitting(false);
    }
  };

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

  const handleAction = async (requestId: string, decision: 'approved' | 'rejected') => {
    setActionLoading(requestId);
    try {
      const res = await authFetch(`/api/approvals/${requestId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision })
      });
      if (res.ok) {
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal menyimpan keputusan.');
      }
    } catch (error) {
      console.error("Failed to submit decision", error);
      alert("Terjadi kesalahan saat memproses approval.");
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock size={13} /> Menunggu Review BOD
          </span>
        );
      case 'lolos_finance':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <CheckCircle2 size={13} /> Disetujui BOD (Ke Finance)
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
            <CheckCircle2 size={13} /> Selesai (Dana Cair)
          </span>
        );
      case 'ditolak':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <XCircle size={13} /> Ditolak
          </span>
        );
      default:
        return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  const getBodBadge = (bodOrder: number, decision: 'pending' | 'approved' | 'rejected') => {
    const baseClass = "flex-1 inline-flex justify-center items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold border";
    switch (decision) {
      case 'approved':
        return (
          <div key={bodOrder} className={`${baseClass} bg-emerald-50 text-emerald-700 border-emerald-200/60`} title="Disetujui">
            BOD {bodOrder} <CheckCircle2 size={12} />
          </div>
        );
      case 'rejected':
        return (
          <div key={bodOrder} className={`${baseClass} bg-red-50 text-red-700 border-red-200/60`} title="Ditolak">
            BOD {bodOrder} <XCircle size={12} />
          </div>
        );
      default:
        return (
          <div key={bodOrder} className={`${baseClass} bg-amber-50 text-amber-700 border-amber-200/60`} title="Tertunda">
            BOD {bodOrder} <Clock size={12} />
          </div>
        );
    }
  };

  const filteredRequests = requests.filter(r => {
    if (activeFilter === 'pending' && r.status !== 'pending') return false;
    if (activeFilter === 'disetujui' && r.status !== 'lolos_finance' && r.status !== 'diproses' && r.status !== 'selesai') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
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
      {/* 1. Title & Filter Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Dasbor Board of Directors</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 hidden md:block">Review persetujuan atau buat pengajuan baru</p>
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
              <XCircle size={18} />
              Batal
            </>
          ) : (
            <>
              <Plus size={18} />
              Buat Pengajuan Baru
            </>
          )}
        </button>
      </div>

        <div className="flex border-b border-slate-200/80 gap-2 text-xs font-medium pb-1 overflow-x-auto scrollbar-none flex-nowrap w-full">
          <button
            onClick={() => setActiveFilter('pending')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeFilter === 'pending'
                ? 'bg-amber-500 text-white shadow-2xs'
                : 'text-amber-800 hover:text-amber-900 bg-amber-50'
            }`}
          >
            Perlu Review ({requests.filter(r => r.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveFilter('disetujui')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeFilter === 'disetujui'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-emerald-800 hover:text-emerald-900 bg-emerald-50'
            }`}
          >
            Sudah Disetujui ({requests.filter(r => r.status === 'lolos_finance' || r.status === 'diproses' || r.status === 'selesai').length})
          </button>
          <button
            onClick={() => setActiveFilter('semua')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeFilter === 'semua'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100/80'
            }`}
          >
            Semua ({requests.length})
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
              <select 
                value={formData.category} 
                onChange={e => setFormData({...formData, category: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900"
              >
                <option value="Operasional event">Operasional event</option>
                <option value="Perjalanan dinas">Perjalanan dinas</option>
                <option value="Kasbon talangan">Kasbon talangan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Klien (Opsional)</label>
              <input 
                type="text" 
                placeholder="Nama Perusahaan Klien" 
                value={formData.client} 
                onChange={e => setFormData({...formData, client: e.target.value})} 
                className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900" 
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi Kebutuhan *</label>
            <textarea 
              required 
              rows={3} 
              placeholder="Jelaskan kebutuhan pengajuan secara detail..." 
              value={formData.description} 
              onChange={e => setFormData({...formData, description: e.target.value})} 
              className="w-full border border-slate-300 p-2.5 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-900"
            ></textarea>
          </div>

          <div className="pt-2 flex justify-end">
            <button 
              type="submit" 
              disabled={submitting}
              className="bg-slate-900 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-800 transition disabled:opacity-50 flex items-center gap-2 shadow-2xs"
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={16} />
                  Memproses...
                </>
              ) : (
                'Kirim Pengajuan'
              )}
            </button>
          </div>
        </form>
      )}

      {/* 2. Full Width Search Bar */}
      <div className="relative w-full">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Cari kode pengajuan, pemohon, judul, client, atau kategori..."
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

      {/* 3. Cards List Layout */}
      {loading ? (
        <div className="p-12 flex justify-center items-center bg-white rounded-2xl border border-slate-200/90 text-slate-400 gap-2">
          <Loader2 className="animate-spin text-slate-600" size={20} />
          <span className="text-xs font-semibold text-slate-600">Memuat data pengajuan BOD...</span>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-12 text-center text-slate-500 text-sm bg-white rounded-2xl border border-slate-200/90 space-y-2">
          <ShieldCheck size={36} className="mx-auto text-slate-300" />
          <p className="font-bold text-slate-800">Tidak ada pengajuan ditemukan.</p>
          <p className="text-xs text-slate-400">
            {activeFilter === 'pending' ? 'Tidak ada pengajuan yang membutuhkan persetujuan BOD saat ini.' : 'Tidak ada riwayat pengajuan.'}
          </p>
        </div>
      ) : (
        <>
        <div className="space-y-4 md:hidden">
          {filteredRequests.map(req => {
            const approvalsSummary = req.approvalsSummary || [
              { bodOrder: 1, decision: 'pending' },
              { bodOrder: 2, decision: 'pending' },
              { bodOrder: 3, decision: 'pending' }
            ];

            return (
              <div 
                key={req.id} 
                onClick={() => setSelectedRequestId(req.id)}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 md:p-6 hover:border-slate-300 transition space-y-4 cursor-pointer"
              >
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

                  {/* BOD 3 Persetujuan Badges Row */}
                  <div className="flex items-center gap-1.5 w-full">
                    {approvalsSummary.map(appr => getBodBadge(appr.bodOrder, appr.decision))}
                  </div>

                  {/* Metadata Row: Nominal · Pemohon · Kategori · Client */}
                  <div className="text-xs text-slate-500 truncate mt-2">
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

                {/* Footer: PDF + Persetujuan Buttons */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-2 gap-2">
                  {/* Dokumen = PDF */}
                  <button
                    onClick={(e) => { e.stopPropagation(); handleExportPdf(req.id); }}
                    disabled={exportingId === req.id}
                    className="inline-flex shrink-0 items-center justify-center text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 w-10 h-10 rounded-xl font-semibold transition disabled:opacity-50"
                    title="Cetak PDF"
                  >
                    {exportingId === req.id ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                  </button>
                  
                  {/* Prominent Clear Persetujuan Actions */}
                  {(req.status === 'pending' && (!approvalsSummary.find(a => a.bodOrder === appUser?.bodOrder) || approvalsSummary.find(a => a.bodOrder === appUser?.bodOrder)?.decision === 'pending')) && (
                    <div className="flex items-center gap-2 flex-1">
                      <button 
                        disabled={actionLoading === req.id}
                        onClick={(e) => { e.stopPropagation(); handleAction(req.id, 'rejected'); }}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-2 h-10 rounded-xl text-xs transition shadow-xs flex items-center justify-center disabled:opacity-50"
                      >
                        {actionLoading === req.id ? <Loader2 className="animate-spin" size={16} /> : 'Tolak'}
                      </button>
                      <button 
                        disabled={actionLoading === req.id}
                        onClick={(e) => { e.stopPropagation(); handleAction(req.id, 'approved'); }}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 h-10 rounded-xl text-xs transition shadow-xs flex items-center justify-center disabled:opacity-50"
                      >
                        {actionLoading === req.id ? <Loader2 className="animate-spin" size={16} /> : 'Setujui'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="hidden md:block bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Kode</th>
                  <th className="p-4">Nama Project</th>
                  <th className="p-4">Pemohon</th>
                  <th className="p-4">Nominal</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Klien</th>
                  <th className="p-4">Tanggal</th>
                  <th className="p-4">Status BOD</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map(req => {
                  const approvalsSummary = req.approvalsSummary || [
                    { bodOrder: 1, decision: 'pending' },
                    { bodOrder: 2, decision: 'pending' },
                    { bodOrder: 3, decision: 'pending' }
                  ];
                  
                  const currentBodStatus = req.approvalsSummary?.find(a => a.bodOrder === appUser?.bodOrder)?.decision;
                  const isTertundaCurrentBOD = currentBodStatus === 'pending' || !currentBodStatus;
                  const showActionButtons = req.status === 'pending' && isTertundaCurrentBOD;

                  return (
                    <tr key={req.id} className="hover:bg-slate-50/50 transition cursor-pointer group" onClick={() => setSelectedRequestId(req.id)}>
                      <td className="p-4">
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-md">{req.requestCode || req.id.slice(0, 8)}</span>
                      </td>
                      <td className="p-4 font-bold text-slate-900 truncate max-w-[150px]" title={req.title}>{req.title}</td>
                      <td className="p-4 font-semibold text-slate-800">{req.userName || req.userId}</td>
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
                      <td className="p-4">
                        <div className="flex gap-1.5">
                          {approvalsSummary.map(appr => getBodBadge(appr.bodOrder, appr.decision))}
                        </div>
                      </td>
                      <td className="p-4 whitespace-nowrap">{getStatusBadge(req.status)}</td>
                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handleExportPdf(req.id)} disabled={exportingId === req.id} className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-lg border border-emerald-200/60 transition disabled:opacity-50" title="Cetak PDF">
                            {exportingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                          </button>
                          {showActionButtons && (
                            <>
                              <button disabled={actionLoading === req.id} onClick={() => handleAction(req.id, 'approved')} className="text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg font-bold text-xs transition disabled:opacity-50">
                                {actionLoading === req.id ? '...' : 'Setujui'}
                              </button>
                              <button disabled={actionLoading === req.id} onClick={() => handleAction(req.id, 'rejected')} className="text-white bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg font-bold text-xs transition disabled:opacity-50">
                                {actionLoading === req.id ? '...' : 'Tolak'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Request Detail Modal */}
      <RequestDetailModal
        isOpen={Boolean(selectedRequestId)}
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
