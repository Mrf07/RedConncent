import os

with open("src/components/BodDashboard.tsx", "r") as f:
    content = f.read()

bad_str = """      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 w-full lg:w-auto">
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
        </div>"""

good_str = """      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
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
      </div>"""

content = content.replace(bad_str, good_str)

with open("src/components/BodDashboard.tsx", "w") as f:
    f.write(content)

