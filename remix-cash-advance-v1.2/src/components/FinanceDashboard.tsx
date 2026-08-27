import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { CashAdvanceRequest } from '../types.ts';
import { 
  Loader2, CheckCircle2, Clock, XCircle, Search, FileText, Eye, CreditCard, 
  User, Tag, Building2, Calendar, Banknote
} from 'lucide-react';
import { generateCashAdvancePdf } from '../lib/pdfGenerator.ts';
import RequestDetailModal from './RequestDetailModal.tsx';

export default function FinanceDashboard() {
  const { authFetch } = useAuth();
  const [requests, setRequests] = useState<CashAdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'siap' | 'diproses' | 'selesai' | 'semua'>('siap');

  // Modal State for Request Details
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const fetchRequests = async () => {
    try {
      const res = await authFetch('/api/requests');
      if (res.ok) {
        const data = await res.json();
        setRequests(data.filter((r: CashAdvanceRequest) => r.status !== "pending"));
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

  const handleStatusUpdate = async (requestId: string, newStatus: string) => {
    setActionLoading(requestId);
    try {
      const res = await authFetch(`/api/finance/${requestId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchRequests();
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.error || 'Gagal mengubah status pengajuan.');
      }
    } catch (error) {
      console.error("Failed to update status", error);
      alert("Terjadi kesalahan saat memproses status.");
    } finally {
      setActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'lolos_finance':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            <CheckCircle2 size={13} /> Lolos BOD (Siap Cair)
          </span>
        );
      case 'diproses':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <Clock size={13} /> Diproses Pencairan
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
            <XCircle size={13} /> Ditolak Finance
          </span>
        );
      default:
        return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  const filteredRequests = requests.filter(req => {
    if (activeTab === 'siap' && req.status !== 'lolos_finance') return false;
    if (activeTab === 'diproses' && req.status !== 'diproses') return false;
    if (activeTab === 'selesai' && req.status !== 'selesai') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesCode = (req.requestCode || '').toLowerCase().includes(q);
      const matchesTitle = req.title.toLowerCase().includes(q);
      const matchesClient = (req.client || '').toLowerCase().includes(q);
      const matchesUser = (req.userName || '').toLowerCase().includes(q) || (req.userEmail || '').toLowerCase().includes(q);
      const matchesCat = (req.category || '').toLowerCase().includes(q);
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
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Dasbor Finance</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 hidden md:block">Verifikasi dan eksekusi pencairan dana pengajuan yang telah disetujui BOD</p>
        </div>

        <div className="flex border-b border-slate-200/80 gap-2 text-xs font-medium pb-1 overflow-x-auto scrollbar-none flex-nowrap w-full">
          <button
            onClick={() => setActiveTab('siap')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'siap'
                ? 'bg-purple-600 text-white shadow-2xs'
                : 'text-purple-800 hover:text-purple-900 bg-purple-50'
            }`}
          >
            Siap Cair ({requests.filter(r => r.status === 'lolos_finance').length})
          </button>
          <button
            onClick={() => setActiveTab('diproses')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'diproses'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-blue-800 hover:text-blue-900 bg-blue-50'
            }`}
          >
            Diproses ({requests.filter(r => r.status === 'diproses').length})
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
            onClick={() => setActiveTab('semua')}
            className={`px-3.5 py-2 rounded-xl transition whitespace-nowrap font-semibold ${
              activeTab === 'semua'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100/80'
            }`}
          >
            Semua ({requests.length})
          </button>
        </div>
      </div>

      {/* 2. Full Width Search Bar */}
      <div className="relative w-full">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          placeholder="Cari kode pengajuan, pemohon, judul, client, atau rekening..."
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
          <span className="text-xs font-semibold text-slate-600">Memuat data pencairan finance...</span>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-12 text-center text-slate-500 text-sm bg-white rounded-2xl border border-slate-200/90 space-y-2">
          <Banknote size={36} className="mx-auto text-slate-300" />
          <p className="font-bold text-slate-800">Tidak ada pengajuan ditemukan.</p>
          <p className="text-xs text-slate-400">
            {activeTab === 'siap' ? 'Belum ada pengajuan baru yang disetujui BOD untuk dicairkan.' : 'Tidak ada data pencairan.'}
          </p>
        </div>
      ) : (
        <>
        <div className="space-y-4 md:hidden">
          {filteredRequests.map(req => (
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
                
                {/* Prominent Action Buttons */}
                <div className="flex items-center gap-2 flex-1 justify-end">
                  {req.status === 'lolos_finance' && (
                    <button
                      disabled={actionLoading === req.id}
                      onClick={(e) => { e.stopPropagation(); handleStatusUpdate(req.id, 'diproses'); }}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-2 h-10 rounded-xl text-xs transition shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {actionLoading === req.id ? <Loader2 size={14} className="animate-spin" /> : <Clock size={14} />}
                      Proses Pencairan
                    </button>
                  )}
                  {req.status === 'diproses' && (
                    <button
                      disabled={actionLoading === req.id}
                      onClick={(e) => { e.stopPropagation(); handleStatusUpdate(req.id, 'selesai'); }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 h-10 rounded-xl text-xs transition shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {actionLoading === req.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                      Tandai Cair (Selesai)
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
                  <th className="p-4">Judul</th>
                  <th className="p-4">Pemohon</th>
                  <th className="p-4">Nominal</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Klien</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map(req => (
                  <tr key={req.id} className="hover:bg-slate-50/50 transition cursor-pointer group" onClick={() => setSelectedRequestId(req.id)}>
                    <td className="p-4">
                      <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200/80 px-2.5 py-1 rounded-md">{req.requestCode || req.id.slice(0, 8)}</span>
                    </td>
                    <td className="p-4 font-bold text-slate-900 truncate max-w-[200px]" title={req.title}>{req.title}</td>
                    <td className="p-4 font-semibold text-slate-800">{req.userName || req.userId}</td>
                    <td className="p-4 font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-1 text-slate-700"><Tag size={12} className="text-slate-400" />{req.category}</span>
                    </td>
                    <td className="p-4">
                      {req.client ? <span className="inline-flex items-center gap-1 text-slate-700"><Building2 size={12} className="text-slate-400" />{req.client}</span> : '-'}
                    </td>
                    <td className="p-4 whitespace-nowrap">{getStatusBadge(req.status)}</td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-2">
                        <button onClick={() => handleExportPdf(req.id)} disabled={exportingId === req.id} className="text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1.5 rounded-lg border border-emerald-200/60 transition disabled:opacity-50" title="Cetak PDF">
                          {exportingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                        </button>
                        {req.status === 'lolos_finance' && (
                          <button
                            disabled={actionLoading === req.id}
                            onClick={() => handleStatusUpdate(req.id, 'diproses')}
                            className="text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg font-bold text-xs transition disabled:opacity-50"
                          >
                            {actionLoading === req.id ? '...' : 'Proses'}
                          </button>
                        )}
                        {req.status === 'diproses' && (
                          <button
                            disabled={actionLoading === req.id}
                            onClick={() => handleStatusUpdate(req.id, 'selesai')}
                            className="text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg font-bold text-xs transition disabled:opacity-50"
                          >
                            {actionLoading === req.id ? '...' : 'Cair'}
                          </button>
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

      {/* Request Detail Modal */}
      <RequestDetailModal
        isOpen={Boolean(selectedRequestId)}
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
      />
    </div>
  );
}
