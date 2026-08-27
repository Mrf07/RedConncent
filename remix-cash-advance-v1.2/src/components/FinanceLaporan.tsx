import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { CashAdvanceRequest } from '../types.ts';
import { Loader2, ArrowLeft, Download, CheckCircle2, XCircle, Calendar, Filter, FileText } from 'lucide-react';
import * as XLSX from 'xlsx';

export default function FinanceLaporan({ onBack }: { onBack: () => void }) {
  const { authFetch } = useAuth();
  const [requests, setRequests] = useState<CashAdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [filterMode, setFilterMode] = useState<'bulanan' | 'tahunan'>('bulanan');
  
  // Default to current month/year
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());

  useEffect(() => {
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
    fetchRequests();
  }, [authFetch]);

  // Generate available years for filter based on data or current year
  const availableYears = useMemo(() => {
    const years = new Set<number>();
    years.add(currentDate.getFullYear());
    requests.forEach(r => {
      const date = new Date(r.createdAt);
      if (!isNaN(date.getTime())) {
        years.add(date.getFullYear());
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [requests]);

  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  // Filter and sort requests based on selection
  const { approvedRequests, rejectedRequests, totalDisetujui, totalDitolak } = useMemo(() => {
    let filtered = requests;

    if (filterMode === 'bulanan') {
      filtered = filtered.filter(r => {
        const d = new Date(r.createdAt);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      });
    } else {
      filtered = filtered.filter(r => {
        const d = new Date(r.createdAt);
        return d.getFullYear() === selectedYear;
      });
    }

    // Sort by created_at desc (newest first)
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const approved = filtered.filter(r => r.status === 'selesai');
    const rejected = filtered.filter(r => r.status === 'ditolak');

    const totalDisetujui = approved.reduce((sum, r) => sum + Number(r.amount), 0);
    const totalDitolak = rejected.reduce((sum, r) => sum + Number(r.amount), 0);

    return {
      approvedRequests: approved,
      rejectedRequests: rejected,
      totalDisetujui,
      totalDitolak
    };
  }, [requests, filterMode, selectedMonth, selectedYear]);

  const getPeriodLabel = () => {
    if (filterMode === 'bulanan') {
      return `${months[selectedMonth]} ${selectedYear}`;
    }
    return `${selectedYear}`;
  };

  const handleExportExcel = () => {
    const periodLabel = getPeriodLabel().replace(/\s+/g, '');
    const fileName = `Laporan-CashAdvance-${periodLabel}.xlsx`;

    const formatDataForExcel = (data: CashAdvanceRequest[]) => {
      let totalAmount = 0;
      const formatted = data.map(r => {
        const amt = Number(r.amount);
        totalAmount += amt;
        return {
          'ID Pengajuan': r.requestCode || r.id.slice(0, 8),
          'Nama Pemohon': r.userName || r.userId,
          'Klien': r.client || '-',
          'Nama Project': r.title,
          'Nominal': amt,
          'Tanggal Pengajuan': new Date(r.createdAt).toLocaleDateString('id-ID', {
            day: 'numeric', month: 'long', year: 'numeric'
          })
        };
      });

      // Add total row at the bottom if there is data
      if (formatted.length > 0) {
        formatted.push({
          'ID Pengajuan': 'TOTAL',
          'Nama Pemohon': '',
          'Klien': '',
          'Nama Project': '',
          'Nominal': totalAmount,
          'Tanggal Pengajuan': ''
        });
      }

      return formatted;
    };

    const approvedData = formatDataForExcel(approvedRequests);
    const rejectedData = formatDataForExcel(rejectedRequests);

    const wb = XLSX.utils.book_new();

    const wsDisetujui = XLSX.utils.json_to_sheet(approvedData);
    const wsDitolak = XLSX.utils.json_to_sheet(rejectedData);

    // Some simple column width formatting
    const wscols = [
      { wch: 15 }, // ID Pengajuan
      { wch: 25 }, // Nama Pemohon
      { wch: 20 }, // Klien
      { wch: 30 }, // Nama Project
      { wch: 15 }, // Nominal
      { wch: 20 }, // Tanggal Pengajuan
    ];
    wsDisetujui['!cols'] = wscols;
    wsDitolak['!cols'] = wscols;

    XLSX.utils.book_append_sheet(wb, wsDisetujui, 'Disetujui');
    XLSX.utils.book_append_sheet(wb, wsDitolak, 'Ditolak');

    XLSX.writeFile(wb, fileName);
  };

  const renderTable = (data: CashAdvanceRequest[], type: 'approved' | 'rejected') => {
    if (data.length === 0) {
      return (
        <div className="py-12 text-center border-t border-slate-100 bg-slate-50/50 rounded-b-2xl flex flex-col items-center gap-2">
          <FileText className="text-slate-300" size={32} />
          <p className="text-sm font-medium text-slate-500">Tidak ada data untuk periode ini.</p>
        </div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead>
            <tr className="bg-slate-50 border-y border-slate-100 text-slate-500 font-semibold text-xs tracking-wider">
              <th className="px-4 py-3 first:pl-6">ID Pengajuan</th>
              <th className="px-4 py-3">Nama Pemohon</th>
              <th className="px-4 py-3">Klien</th>
              <th className="px-4 py-3">Nama Project</th>
              <th className="px-4 py-3 text-right">Nominal</th>
              <th className="px-4 py-3 last:pr-6">Tanggal Pengajuan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map(req => (
              <tr key={req.id} className="hover:bg-slate-50/50 transition">
                <td className="px-4 py-3 first:pl-6 font-mono text-xs font-semibold text-slate-700">
                  {req.requestCode || req.id.slice(0, 8)}
                </td>
                <td className="px-4 py-3 text-slate-800 font-medium">
                  {req.userName || req.userId}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {req.client || <span className="text-slate-400 italic">-</span>}
                </td>
                <td className="px-4 py-3 text-slate-800">
                  {req.title}
                </td>
                <td className="px-4 py-3 text-right font-bold text-slate-900">
                  Rp {Number(req.amount).toLocaleString('id-ID')}
                </td>
                <td className="px-4 py-3 last:pr-6 text-slate-600 text-xs">
                  {new Date(req.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric', month: 'short', year: 'numeric'
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-slate-400 gap-3">
        <Loader2 className="animate-spin text-slate-600" size={32} />
        <p className="text-sm font-medium text-slate-600">Memuat laporan...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-white p-5 md:p-6 rounded-2xl border border-slate-200/90 shadow-2xs relative z-10">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition border border-slate-200/70 shrink-0 shadow-xs"
              title="Kembali ke Dasbor"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="flex items-center gap-2 text-slate-800">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-200">
                <FileText size={20} />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Laporan Cash Advance</h2>
                <p className="text-xs font-medium text-slate-500">Berdasarkan tanggal pengajuan (created at)</p>
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/70">
              <button
                onClick={() => setFilterMode('bulanan')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  filterMode === 'bulanan' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Bulanan
              </button>
              <button
                onClick={() => setFilterMode('tahunan')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  filterMode === 'tahunan' ? 'bg-white text-slate-900 shadow-sm border border-slate-200/50' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Tahunan
              </button>
            </div>
            
            <div className="flex items-center gap-2">
              {filterMode === 'bulanan' && (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="bg-white border border-slate-200/90 text-slate-800 text-xs font-semibold rounded-xl px-3 py-2 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs"
                >
                  {months.map((m, i) => (
                    <option key={i} value={i}>{m}</option>
                  ))}
                </select>
              )}
              
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-white border border-slate-200/90 text-slate-800 text-xs font-semibold rounded-xl px-3 py-2 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-xs"
              >
                {availableYears.map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        
        <div className="flex items-center justify-end shrink-0 pt-2 md:pt-0">
          <button
            onClick={handleExportExcel}
            className="w-full md:w-auto inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition shadow-xs"
          >
            <Download size={18} />
            Export ke Excel
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Disetujui Summary */}
        <div className="bg-white p-6 rounded-2xl border border-emerald-200/50 shadow-2xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full -mr-16 -mt-16 opacity-50 transition-transform group-hover:scale-110"></div>
          <div className="relative z-10 flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Disetujui & Ditransfer</p>
              <h3 className="text-2xl md:text-3xl font-black text-emerald-600">
                Rp {totalDisetujui.toLocaleString('id-ID')}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center shrink-0 border border-emerald-200/50 text-emerald-600">
              <CheckCircle2 size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-4 pt-4 border-t border-emerald-100/50 flex items-center gap-2 text-sm text-emerald-800 font-medium">
            <FileText size={16} className="text-emerald-500" />
            <span>{approvedRequests.length} Pengajuan</span>
          </div>
        </div>

        {/* Ditolak Summary */}
        <div className="bg-white p-6 rounded-2xl border border-rose-200/50 shadow-2xs relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-rose-50 rounded-bl-full -mr-16 -mt-16 opacity-50 transition-transform group-hover:scale-110"></div>
          <div className="relative z-10 flex items-start justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-rose-800 uppercase tracking-wider">Ditolak</p>
              <h3 className="text-xl md:text-2xl font-black text-rose-600">
                Rp {totalDitolak.toLocaleString('id-ID')}
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0 border border-rose-200/50 text-rose-600">
              <XCircle size={24} />
            </div>
          </div>
          <div className="relative z-10 mt-4 pt-4 border-t border-rose-100/50 flex items-center gap-2 text-sm text-rose-800 font-medium">
            <FileText size={16} className="text-rose-500" />
            <span>{rejectedRequests.length} Pengajuan</span>
          </div>
        </div>
      </div>

      {/* Tables Section */}
      <div className="space-y-6">
        {/* Disetujui */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-100">
              <CheckCircle2 size={16} />
            </div>
            <h3 className="font-extrabold text-slate-800 text-base">Disetujui & Ditransfer</h3>
            <span className="ml-auto bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full text-xs font-bold border border-slate-200/60">
              {approvedRequests.length} data
            </span>
          </div>
          {renderTable(approvedRequests, 'approved')}
        </div>

        {/* Ditolak */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600 border border-rose-100">
              <XCircle size={16} />
            </div>
            <h3 className="font-extrabold text-slate-800 text-base">Ditolak</h3>
            <span className="ml-auto bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full text-xs font-bold border border-slate-200/60">
              {rejectedRequests.length} data
            </span>
          </div>
          {renderTable(rejectedRequests, 'rejected')}
        </div>
      </div>
    </div>
  );
}
