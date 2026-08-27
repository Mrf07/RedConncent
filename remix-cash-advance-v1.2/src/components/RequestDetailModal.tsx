import React, { useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthContext.tsx';
import { CashAdvanceRequest, Persetujuan, FinanceAction } from '../types.ts';
import { generateCashAdvancePdf } from '../lib/pdfGenerator.ts';
import { 
  X, CreditCard, Copy, Check, FileText, User, Building, Calendar, 
  Clock, ShieldCheck, CheckCircle, XCircle, FileDown, AlertCircle, Eye, Wallet
} from 'lucide-react';

interface RequestDetailModalProps {
  requestId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

interface RequestDetailData {
  request: CashAdvanceRequest;
  approvals: (Persetujuan & { bodName?: string; bodOrder?: number })[];
  financeActions: (FinanceAction & { financeName?: string })[];
}

export default function RequestDetailModal({ requestId, isOpen, onClose }: RequestDetailModalProps) {
  const { authFetch } = useAuth();
  const [detailData, setDetailData] = useState<RequestDetailData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  useEffect(() => {
    if (isOpen && requestId) {
      fetchDetail();
    } else {
      setDetailData(null);
    }
  }, [isOpen, requestId]);

  const fetchDetail = async () => {
    if (!requestId) return;
    setLoading(true);
    setError('');
    try {
      const res = await authFetch(`/api/requests/${requestId}/details`);
      if (!res.ok) {
        throw new Error('Gagal mengambil detail pengajuan.');
      }
      const data = await res.json();
      setDetailData(data);
    } catch (err: any) {
      setError(err.message || 'Terjadi kesalahan saat memuat detail.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAccount = (accountNum: string) => {
    if (!accountNum) return;
    navigator.clipboard.writeText(accountNum);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = async () => {
    if (!detailData) return;
    setPdfGenerating(true);
    try {
      await generateCashAdvancePdf(detailData);
    } catch (err: any) {
      alert('Gagal mengunduh PDF: ' + err.message);
    } finally {
      setPdfGenerating(false);
    }
  };

  if (!isOpen) return null;

  const req = detailData?.request;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="bg-amber-100 text-amber-800 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5"><Clock size={13} /> Menunggu Persetujuan BOD</span>;
      case 'lolos_finance':
        return <span className="bg-blue-100 text-blue-800 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5"><ShieldCheck size={13} /> Disetujui BOD (Siap Diproses Finance)</span>;
      case 'diproses':
        return <span className="bg-purple-100 text-purple-800 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5"><Wallet size={13} /> Sedang Diproses Finance</span>;
      case 'selesai':
        return <span className="bg-emerald-100 text-emerald-800 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5"><CheckCircle size={13} /> Selesai / Dana Cair</span>;
      case 'ditolak':
        return <span className="bg-red-100 text-red-800 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5"><XCircle size={13} /> Ditolak</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 text-xs px-3 py-1 rounded-full font-semibold">{status}</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[95vh] md:max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-4 py-3 md:px-6 md:py-4 bg-slate-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="hidden sm:flex p-2 bg-blue-500/20 text-blue-300 rounded-xl">
              <FileText size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-sm md:text-base text-slate-100">Detail Pengajuan</h3>
                {req?.requestCode && (
                  <span className="bg-blue-600/60 text-blue-100 text-[10px] md:text-[11px] font-mono px-2 py-0.5 rounded-md font-semibold">
                    {req.requestCode}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 hidden md:block">Rincian Lengkap & Informasi Transfer Rekening Bank</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-700/60 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 md:p-6 overflow-y-auto space-y-4 md:space-y-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-3">
              <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-xs font-medium">Memuat detail pengajuan...</span>
            </div>
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs flex items-center gap-2">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : req ? (
            <>
              {/* Header Status & Amount Banner */}
              <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 flex flex-row items-center justify-between gap-3 pb-3.5 border-b border-slate-100 md:border-b-0">
                <div>
                  <span className="text-[10px] md:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Status Pengajuan</span>
                  {getStatusBadge(req.status)}
                </div>
                <div className="text-right">
                  <span className="text-[10px] md:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-0.5">Total Pengajuan</span>
                  <span className="text-lg md:text-2xl font-black text-blue-700 tracking-tight">
                    Rp {Number(req.amount).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>

              {/* Data Bank Pemohon (TRANSFER INFO BOX) */}
              <div className="md:bg-gradient-to-br md:from-blue-50 md:to-indigo-50/70 p-0 md:p-4 md:rounded-xl md:border md:border-blue-200/90 md:shadow-sm relative overflow-hidden pb-3.5 border-b border-slate-100 md:border-b-0">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5 text-[10px] md:text-xs font-bold text-slate-400 md:text-blue-900 uppercase tracking-wider">
                    <CreditCard size={14} className="text-blue-600 hidden md:inline" />
                    DATA BANK PEMOHON
                  </div>
                  <span className="bg-blue-600 text-white text-[9px] md:text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs hidden md:inline">
                    Khusus Tampilan Layar
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:gap-3 md:bg-white p-0 md:p-3.5 md:rounded-xl md:border md:border-blue-100 md:shadow-2xs mt-2 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Nama Bank</span>
                    <span className="font-bold text-slate-800 text-sm block mt-0.5">
                      {req.userBankName || 'Belum Diisi'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Nomor Rekening</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono font-extrabold text-blue-700 text-sm">
                        {req.userBankAccountNumber || '-'}
                      </span>
                      {req.userBankAccountNumber && (
                        <button
                           type="button"
                           onClick={() => handleCopyAccount(req.userBankAccountNumber!)}
                           className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition"
                           title="Salin Nomor Rekening"
                        >
                          {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Nama Pemilik Rekening</span>
                    <span className="font-semibold text-slate-800 text-xs block mt-0.5 truncate">
                      {req.userBankAccountName || req.userName || '-'}
                    </span>
                  </div>
                </div>

                <p className="text-[9px] md:text-[10px] text-blue-700/80 italic mt-2.5 flex items-center gap-1">
                  * Catatan: Data bank ini hanya ditampilkan untuk mempermudah transfer oleh tim Finance dan tidak disertakan saat cetak dokumen PDF.
                </p>
              </div>

              {/* Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Pemohon Info */}
                <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 pb-3.5 border-b border-slate-100 md:border-b-0 space-y-2 md:space-y-2.5">
                  <span className="text-[10px] md:text-xs font-bold text-slate-400 md:text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <User size={14} className="text-blue-600 hidden md:inline" /> INFORMASI PEMOHON
                  </span>
                  <div className="text-xs space-y-1.5">
                    <div className="flex justify-between py-1 border-b border-slate-200/60">
                      <span className="text-slate-500">Nama Pemohon:</span>
                      <span className="font-semibold text-slate-800">{req.userName || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200/60">
                      <span className="text-slate-500">Email:</span>
                      <span className="font-medium text-slate-800">{req.userEmail || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Jabatan:</span>
                      <span className="font-medium text-slate-800">{req.userPosition || 'Karyawan'}</span>
                    </div>
                  </div>
                </div>

                {/* Request Category & Client Info */}
                <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 pb-3.5 border-b border-slate-100 md:border-b-0 space-y-2 md:space-y-2.5">
                  <span className="text-[10px] md:text-xs font-bold text-slate-400 md:text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Building size={14} className="text-blue-600 hidden md:inline" /> KLASIFIKASI PENGAJUAN
                  </span>
                  <div className="text-xs space-y-1.5">
                    <div className="flex justify-between py-1 border-b border-slate-200/60">
                      <span className="text-slate-500">Kategori:</span>
                      <span className="font-semibold text-slate-800">{req.category}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-200/60">
                      <span className="text-slate-500">Klien / Project:</span>
                      <span className="font-medium text-slate-800">{req.client || '-'}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Tanggal Pengajuan:</span>
                      <span className="font-medium text-slate-800">
                        {new Date(req.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Title & Description */}
              <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 pb-3.5 border-b border-slate-100 md:border-b-0 space-y-2">
                <span className="text-[10px] md:text-xs font-bold text-slate-400 md:text-slate-700 uppercase tracking-wider block">
                  JUDUL & DESKRIPSI KEPERLUAN
                </span>
                <h4 className="font-bold text-slate-800 text-sm mt-1">{req.title}</h4>
                <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed md:bg-white p-0 md:p-3 md:rounded-lg md:border md:border-slate-200/60 mt-1">
                  {req.description}
                </p>
              </div>

              {/* BOD Persetujuan Timeline */}
              <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 pb-3.5 border-b border-slate-100 md:border-b-0 space-y-3">
                <span className="text-[10px] md:text-xs font-bold text-slate-400 md:text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-blue-600 hidden md:inline" /> RIWAYAT PERSETUJUAN BOD
                </span>

                {detailData.approvals && detailData.approvals.length > 0 ? (
                  <div className="space-y-2">
                    {detailData.approvals.map((appr, idx) => (
                      <div key={appr.id || idx} className="flex items-center justify-between md:bg-white p-2 md:p-2.5 rounded-lg md:border md:border-slate-200/70 text-xs border-b border-slate-100/50 last:border-b-0 md:border-b">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center font-bold text-[10px]">
                            {appr.bodOrder || idx + 1}
                          </span>
                          <div>
                            <span className="font-bold text-slate-800 block">{appr.bodName || `BOD Director ${appr.bodOrder}`}</span>
                            {appr.decidedAt && (
                              <span className="text-[10px] text-slate-400">
                                {new Date(appr.decidedAt).toLocaleString('id-ID')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          {appr.decision === 'approved' && (
                            <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <CheckCircle size={12} /> Disetujui
                            </span>
                          )}
                          {appr.decision === 'rejected' && (
                            <span className="bg-red-100 text-red-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <XCircle size={12} /> Ditolak
                            </span>
                          )}
                          {appr.decision === 'pending' && (
                            <span className="bg-amber-100 text-amber-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
                              <Clock size={12} /> Tertunda
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Belum ada riwayat persetujuan BOD.</p>
                )}
              </div>

              {/* Finance Action Record */}
              {detailData.financeActions && detailData.financeActions.length > 0 && (
                <div className="md:bg-slate-50 p-0 md:p-4 md:rounded-xl md:border md:border-slate-200/80 pb-3.5 border-b border-slate-100 md:border-b-0 space-y-2">
                  <span className="text-[10px] md:text-xs font-bold text-slate-400 md:text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Wallet size={14} className="text-blue-600 hidden md:inline" /> TINDAKAN & CATATAN FINANCE
                  </span>

                  <div className="space-y-2">
                    {detailData.financeActions.map((fin, idx) => (
                      <div key={fin.id || idx} className="md:bg-white p-2 md:p-3 rounded-lg md:border md:border-slate-200/70 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{fin.financeName || 'Tim Finance'}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(fin.processedAt).toLocaleString('id-ID')}
                          </span>
                        </div>
                        {fin.notes && (
                          <p className="text-slate-600 bg-slate-50 p-2 rounded border border-slate-100 italic">
                            "{fin.notes}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 md:px-6 md:py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!req || pdfGenerating}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-800 text-slate-100 hover:bg-slate-900 rounded-lg transition disabled:opacity-50"
          >
            <FileDown size={15} />
            {pdfGenerating ? 'Membuat PDF...' : 'Cetak Dokumen PDF'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-white text-slate-700 hover:bg-slate-100 border border-slate-300 rounded-lg transition"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
