import sys

with open('src/components/AdminDashboard.tsx', 'r') as f:
    content = f.read()

# Current table start:
table_start = '            ) : (\n              <div className="overflow-x-auto">\n                <table className="w-full text-left border-collapse">'

# Find where it ends:
table_end_target = '                      </tr>\n                    ))}\n                  </tbody>\n                </table>\n              </div>\n            )}\n          </div>'

new_reqs_render = """            ) : (
              <>
              <div className="space-y-4 md:hidden p-4">
                {filteredRequests.map(req => (
                  <div key={req.id} className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 hover:border-slate-300 transition space-y-4">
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
                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 mt-2">
                      <button
                        onClick={() => handleExportPdf(req.id)}
                        disabled={exportingPdfId === req.id}
                        className="p-2 text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition disabled:opacity-50"
                        title="Export PDF"
                      >
                        {exportingPdfId === req.id ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                      </button>
                      <button
                        onClick={() => handleOpenEditRequest(req)}
                        className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition"
                        title="Edit / Override Detail & Status"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        onClick={() => setDeletingRequest(req)}
                        className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition"
                        title="Hapus Pengajuan"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      <th className="p-4">Kode</th>
                      <th className="p-4">Nama Project</th>
                      <th className="p-4">Pemohon</th>
                      <th className="p-4">Nominal</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-center">Aksi Override</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRequests.map(req => (
                      <tr key={req.id} className="hover:bg-slate-50 transition">
                        <td className="p-4 font-mono text-xs font-semibold text-slate-600">{req.requestCode || req.id.slice(0, 8)}</td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-900 truncate max-w-[200px]" title={req.title}>{req.title}</div>
                          <div className="text-xs text-slate-400">{req.category} {req.client ? ` • Klien: ${req.client}` : ''}</div>
                        </td>
                        <td className="p-4 text-xs text-slate-800">
                          <div className="font-medium">{req.userName || req.userId}</div>
                          <div className="text-slate-400">{req.userEmail || ''}</div>
                        </td>
                        <td className="p-4 font-bold text-slate-900">Rp {Number(req.amount).toLocaleString('id-ID')}</td>
                        <td className="p-4 whitespace-nowrap">
                          {getStatusBadge(req.status)}
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleExportPdf(req.id)}
                              disabled={exportingPdfId === req.id}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition flex items-center gap-1 disabled:opacity-50"
                              title="Export PDF"
                            >
                              {exportingPdfId === req.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} PDF
                            </button>
                            <button
                              onClick={() => handleOpenEditRequest(req)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 transition flex items-center gap-1"
                              title="Edit / Override Detail & Status"
                            >
                              <Edit3 size={14} /> Edit
                            </button>
                            <button
                              onClick={() => setDeletingRequest(req)}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition"
                              title="Hapus Pengajuan"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>"""

start_idx = content.find(table_start)
end_idx = content.find(table_end_target) + len(table_end_target)

if start_idx != -1 and end_idx != -1 and content.find(table_end_target) != -1:
    content = content[:start_idx] + new_reqs_render + content[end_idx:]
    with open('src/components/AdminDashboard.tsx', 'w') as f:
        f.write(content)
    print("Replaced admin requests")
else:
    print(f"Not found: start_idx={start_idx}, end_idx={end_idx}")

