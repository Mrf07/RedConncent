import sys

with open('src/components/KaryawanDashboard.tsx', 'r') as f:
    lines = f.readlines()

start = -1
end = -1
for i, line in enumerate(lines):
    if '{/* Card Footer Actions: Toggle Menu */}' in line:
        start = i
    if '            </div>\n' == line and start != -1 and i > start + 30:
        if '          ))}' in lines[i+1]:
            end = i
            break

if start != -1 and end != -1:
    new_footer = """              {/* Card Footer Actions */}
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
"""
    lines[start:end+1] = [new_footer]
    with open('src/components/KaryawanDashboard.tsx', 'w') as f:
        f.writelines(lines)
    print("Replaced footer in KaryawanDashboard")
else:
    print(f"Not found: {start} {end}")
