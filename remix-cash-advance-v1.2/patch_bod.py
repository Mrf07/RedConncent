import os

with open("src/components/BodDashboard.tsx", "r") as f:
    content = f.read()

# Add imports
content = content.replace("Eye, User, Tag, Building2, Calendar, ShieldCheck", "Eye, User, Tag, Building2, Calendar, ShieldCheck, Plus, Wallet")

# Add state variables
state_vars = """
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
"""

content = content.replace("const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);", "const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);\n" + state_vars)

# Add handleCreateSubmit function
handle_create = """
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
"""

content = content.replace("const handleExportPdf = async", handle_create + "\n  const handleExportPdf = async")

# Replace Title & Filter Tabs
tabs_header = """
        <div>
          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Persetujuan Board of Directors</h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 hidden md:block">Review dan berikan persetujuan untuk pengajuan cash advance karyawan</p>
        </div>
"""

new_tabs_header = """
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full">
          <div>
            <h2 className="text-xl md:text-2xl font-extrabold text-slate-900 tracking-tight">Persetujuan Board of Directors</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 hidden md:block">Review persetujuan atau buat pengajuan baru</p>
          </div>
          
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-slate-800 transition flex items-center gap-2 shadow-2xs w-full sm:w-auto justify-center shrink-0"
          >
            {showCreateForm ? (
              <>
                <XCircle size={16} />
                Batal
              </>
            ) : (
              <>
                <Plus size={16} />
                Buat Pengajuan Baru
              </>
            )}
          </button>
        </div>
"""

content = content.replace(tabs_header, new_tabs_header)

# Insert the form UI after the title block and before tabs (or after tabs)
# It's better to put it right before "  {/* 2. Full Width Search Bar */}"
form_ui = """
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

"""

content = content.replace("{/* 2. Full Width Search Bar */}", form_ui + "      {/* 2. Full Width Search Bar */}")

with open("src/components/BodDashboard.tsx", "w") as f:
    f.write(content)

