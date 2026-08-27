import sys

with open('src/components/FinanceDashboard.tsx', 'r') as f:
    lines = f.readlines()

start = -1
end = -1
for i, line in enumerate(lines):
    if '            return (' in line or '          {filteredRequests.map(req => (' in line:
        start = i
    if '            </div>' in line and start != -1:
        if '          ))}' in lines[i+1]:
            end = i
            break

new_card = """          {filteredRequests.map(req => (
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
"""

if start != -1 and end != -1:
    lines[start:end+1] = [new_card]
    with open('src/components/FinanceDashboard.tsx', 'w') as f:
        f.writelines(lines)
    print("Replaced card in FinanceDashboard")
else:
    print(f"Not found: {start} {end}")
