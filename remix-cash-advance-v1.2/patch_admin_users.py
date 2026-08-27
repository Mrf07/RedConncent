import sys

with open('src/components/AdminDashboard.tsx', 'r') as f:
    content = f.read()

# Current table start:
table_start = '<div className="overflow-x-auto">'

# Find where it ends:
table_end_target = '                      </tr>\n                    ))}\n                  </tbody>\n                </table>\n              </div>'

new_users_render = """              <>
              <div className="space-y-4 md:hidden p-4">
                {filteredUsers.map(u => (
                  <div key={u.id} className="bg-white border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div>
                        <div className="font-bold text-slate-900 text-sm truncate">{u.name}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">ID: {u.id}</div>
                      </div>
                      <div className="text-xs text-slate-600 font-mono truncate">{u.email}</div>
                      <div>
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold capitalize ${
                            u.role === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                            u.role === 'bod' ? 'bg-amber-100 text-amber-800 border border-amber-200' :
                            u.role === 'finance' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' :
                            'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {u.role}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => handleOpenEditUser(u)} className="p-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition" title="Edit User">
                        <Edit3 size={16} />
                      </button>
                      <button onClick={() => handleOpenResetPassword(u)} className="p-2 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-xl transition" title="Reset Password">
                        <Key size={16} />
                      </button>
                      <button onClick={() => setDeletingUser(u)} className="p-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition" title="Hapus User">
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
                      <th className="p-4">Pengguna</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Role</th>
                      <th className="p-4 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50 transition">
                        <td className="p-4">
                          <div className="font-semibold text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-400 font-mono">ID: {u.id}</div>
                        </td>
                        <td className="p-4 text-slate-600 text-xs font-mono">{u.email}</td>
                        <td className="p-4">
                          <button 
                            onClick={() => handleOpenEditUser(u)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize transition hover:opacity-80 ${
                            u.role === 'admin' ? 'bg-purple-100 text-purple-800 border border-purple-200/60' :
                            u.role === 'bod' ? 'bg-amber-100 text-amber-800 border border-amber-200/60' :
                            u.role === 'finance' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/60' :
                            'bg-slate-100 text-slate-700 border border-slate-200/60'
                          }`}>
                            {u.role} {u.role === 'bod' && u.bodOrder ? `(${u.bodOrder})` : ''}
                          </button>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button onClick={() => handleOpenResetPassword(u)} className="p-1.5 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-lg transition" title="Reset Password">
                              <Key size={14} />
                            </button>
                            <button onClick={() => handleOpenEditUser(u)} className="p-1.5 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition" title="Edit User">
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => setDeletingUser(u)} className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition" title="Hapus User">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>"""

start_idx = content.find(table_start)
end_idx = content.find(table_end_target) + len(table_end_target)

if start_idx != -1 and end_idx != -1 and content.find(table_end_target) != -1:
    content = content[:start_idx] + new_users_render + content[end_idx:]
    with open('src/components/AdminDashboard.tsx', 'w') as f:
        f.write(content)
    print("Replaced users render in AdminDashboard")
else:
    print("Not found")

