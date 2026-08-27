import sys

with open('src/components/FinanceDashboard.tsx', 'r') as f:
    content = f.read()

content = content.replace(
    '<div className="space-y-4">', 
    '<>\\n        <div className="space-y-4 md:hidden">'
)

table_code = """          ))}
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
        </>"""

content = content.replace("          ))}\n        </div>", table_code)

with open('src/components/FinanceDashboard.tsx', 'w') as f:
    f.write(content)

