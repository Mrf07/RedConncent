import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/AuthContext';
import { Mail, Send, RefreshCw, CheckCircle2, AlertCircle, Sparkles, Inbox, X } from 'lucide-react';

interface GmailMessage {
  id: string;
  snippet: string;
  subject: string;
  from: string;
  date: string;
}

export default function GmailWidget() {
  const { authFetch, gmailConnected, checkGmailStatus, loginWithGoogle, appUser } = useAuth();
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showInboxModal, setShowInboxModal] = useState(false);
  const [isDismissed, setIsDismissed] = useState(() => localStorage.getItem('gmail_widget_dismissed') === 'true');

  // Form state for sending email
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('Notifikasi Cash Advance');
  const [body, setBody] = useState(`Halo,\n\nIni adalah notifikasi terkait pengajuan Cash Advance.\n\nTerima kasih,\n${appUser?.name || 'Sistem Cash Advance'}`);
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const fetchMessages = async () => {
    if (!gmailConnected) return;
    setLoadingMessages(true);
    try {
      const res = await authFetch('/api/gmail/messages');
      if (res.ok) {
        const data = await res.json();
        if (data.messages) {
          setMessages(data.messages);
        }
      }
    } catch (err) {
      console.error('Fetch Gmail messages error:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (gmailConnected) {
      fetchMessages();
    }
  }, [gmailConnected]);

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSendStatus(null);
    try {
      const res = await authFetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: recipient,
          subject,
          body: body.replace(/\n/g, '<br/>'),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setSendStatus({ type: 'success', msg: data.message || 'Email berhasil dikirim via Gmail!' });
        setTimeout(() => {
          setShowSendModal(false);
          setSendStatus(null);
          setRecipient('');
        }, 2000);
      } else {
        setSendStatus({ type: 'error', msg: data.error || 'Gagal mengirim email.' });
      }
    } catch (err: any) {
      setSendStatus({ type: 'error', msg: err.message || 'Gagal terhubung ke server.' });
    } finally {
      setSending(false);
    }
  };

  if (isDismissed) return null;

  return (
    <>
      <div className="relative bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-white p-3 md:p-4 rounded-xl border border-blue-100 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4 pr-10 md:pr-12">
      <div className="flex items-center gap-2 md:gap-3">
        <div className="w-8 h-8 md:w-10 md:h-10 rounded-lg md:rounded-xl bg-white border border-blue-200/80 shadow-sm flex items-center justify-center text-red-500 shrink-0">
          <svg className="w-4 h-4 md:w-5 md:h-5" viewBox="0 0 24 24">
            <path fill="#EA4335" d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L24 5.457z" />
            <path fill="#34A853" d="M0 19.366c0 .904.732 1.636 1.636 1.636h3.818V11.73L0 5.457v13.909z" />
            <path fill="#4A154B" d="M12 14.28L18.545 9.3V3.818L12 8.79 5.455 3.818V9.3L12 14.28z" />
            <path fill="#FBBC04" d="M18.545 3.818l3.819 2.909C23.364 7.48 24 8.57 24 9.728v2.002L18.545 7.02V3.818z" />
            <path fill="#C5221F" d="M5.455 3.818L1.636 6.727C.636 7.48 0 8.57 0 9.728v2.002l5.455-4.71V3.818z" />
          </svg>
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold text-slate-800 text-sm">Integrasi Google & Gmail</h4>
            {gmailConnected ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] md:text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Terhubung
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] md:text-[11px] font-medium bg-amber-100 text-amber-700">
                Belum Terhubung
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 hidden md:block">
            {gmailConnected
              ? `Terautentikasi dengan akun ${appUser?.email}. Notifikasi otomatis aktif.`
              : 'Hubungkan akun Google Anda untuk mengaktifkan notifikasi Gmail otomatis.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
        {gmailConnected ? (
          <>
            <button
              onClick={() => {
                setRecipient(appUser?.email || '');
                setShowSendModal(true);
              }}
              className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition shadow-sm"
            >
              <Send size={13} />
              Kirim Email
            </button>
            <button
              onClick={() => {
                setShowInboxModal(true);
                fetchMessages();
              }}
              className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-medium transition shadow-sm"
            >
              <Inbox size={13} />
              Cek Gmail
            </button>
          </>
        ) : (
          <button
            onClick={() => loginWithGoogle()}
            className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium transition shadow-sm"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Hubungkan Akun Google
          </button>
        )}
      </div>

      <button
        onClick={() => {
          setIsDismissed(true);
          localStorage.setItem('gmail_widget_dismissed', 'true');
        }}
        className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100/50 transition"
        title="Sembunyikan Banner"
      >
        <X size={16} />
      </button>
    </div>

      {/* MODAL: Send Email via Gmail */}
      {showSendModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-150">
            <button
              onClick={() => setShowSendModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <Mail size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 text-base">Kirim Email Notifikasi Gmail</h3>
                <p className="text-xs text-slate-500">Menggunakan akun Gmail terhubung</p>
              </div>
            </div>

            {sendStatus && (
              <div className={`p-3 rounded-lg mb-4 text-xs font-medium flex items-center gap-2 ${
                sendStatus.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
              }`}>
                {sendStatus.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                {sendStatus.msg}
              </div>
            )}

            <form onSubmit={handleSendEmail} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Penerima Email</label>
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="tujuan@perusahaan.com"
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Subjek Email</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Isi Pesan</label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSendModal(false)}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
                >
                  {sending ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      Mengirim...
                    </>
                  ) : (
                    <>
                      <Send size={13} />
                      Kirim via Gmail
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Gmail Message Inbox Preview */}
      {showInboxModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in duration-150 max-h-[85vh] flex flex-col">
            <button
              onClick={() => setShowInboxModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
            >
              <X size={18} />
            </button>

            <div className="flex items-center justify-between mb-4 border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                  <Inbox size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">Kotak Masuk Gmail</h3>
                  <p className="text-xs text-slate-500">Pesan dan notifikasi terbaru</p>
                </div>
              </div>
              <button
                onClick={fetchMessages}
                disabled={loadingMessages}
                className="p-2 text-slate-500 hover:text-blue-600 hover:bg-slate-50 rounded-lg transition"
                title="Muat Ulang Pesan"
              >
                <RefreshCw size={15} className={loadingMessages ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2.5 pr-1 flex-1">
              {loadingMessages ? (
                <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                  <RefreshCw size={20} className="animate-spin text-blue-500" />
                  Memuat pesan dari Gmail...
                </div>
              ) : messages.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Tidak ada pesan terkait Cash Advance ditemukan di Gmail Anda.
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className="p-3 bg-slate-50 hover:bg-blue-50/50 rounded-xl border border-slate-100 transition">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-xs text-slate-800 truncate">{msg.subject}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">{msg.date ? new Date(msg.date).toLocaleDateString('id-ID') : ''}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mb-1 truncate">Dari: {msg.from}</p>
                    <p className="text-xs text-slate-600 line-clamp-2 bg-white/70 p-2 rounded-lg border border-slate-200/50">{msg.snippet}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
