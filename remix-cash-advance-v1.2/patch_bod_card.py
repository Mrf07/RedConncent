import sys

with open('src/components/BodDashboard.tsx', 'r') as f:
    content = f.read()

# Replace getBodBadge
old_badge = """  const getBodBadge = (bodOrder: number, decision: 'pending' | 'approved' | 'rejected') => {
    switch (decision) {
      case 'approved':
        return (
          <span key={bodOrder} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 size={12} /> BOD {bodOrder}: Disetujui
          </span>
        );
      case 'rejected':
        return (
          <span key={bodOrder} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-red-100 text-red-800 border border-red-200">
            <XCircle size={12} /> BOD {bodOrder}: Ditolak
          </span>
        );
      default:
        return (
          <span key={bodOrder} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
            <Clock size={12} /> BOD {bodOrder}: Pending
          </span>
        );
    }
  };"""

new_badge = """  const getBodBadge = (bodOrder: number, decision: 'pending' | 'approved' | 'rejected') => {
    const baseClass = "flex-1 inline-flex justify-center items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold border";
    switch (decision) {
      case 'approved':
        return (
          <div key={bodOrder} className={`${baseClass} bg-emerald-50 text-emerald-700 border-emerald-200/60`} title="Disetujui">
            BOD {bodOrder} <CheckCircle2 size={12} />
          </div>
        );
      case 'rejected':
        return (
          <div key={bodOrder} className={`${baseClass} bg-red-50 text-red-700 border-red-200/60`} title="Ditolak">
            BOD {bodOrder} <XCircle size={12} />
          </div>
        );
      default:
        return (
          <div key={bodOrder} className={`${baseClass} bg-amber-50 text-amber-700 border-amber-200/60`} title="Pending">
            BOD {bodOrder} <Clock size={12} />
          </div>
        );
    }
  };"""

content = content.replace(old_badge, new_badge)

# Replace table logic back
old_table_logic = """                  // Just show action buttons if req.status === 'pending'
                  const showActionButtons = req.status === 'pending';"""

new_table_logic = """                  const currentBodStatus = req.approvalsSummary?.find(a => a.bodOrder === appUser?.bodOrder)?.decision;
                  const isPendingCurrentBOD = currentBodStatus === 'pending' || !currentBodStatus;
                  const showActionButtons = req.status === 'pending' && isPendingCurrentBOD;"""

content = content.replace(old_table_logic, new_table_logic)

# Re-write the file
with open('src/components/BodDashboard.tsx', 'w') as f:
    f.write(content)
print("Updated badge and table logic.")
