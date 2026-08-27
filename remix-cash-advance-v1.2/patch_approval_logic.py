import os

with open("src/db/index.ts", "r") as f:
    content = f.read()

bad_pg_logic = """        const newStatus = decision === 'approved' ? 'lolos_finance' : 'ditolak';
        await dbInstance.update(cashAdvanceRequests)
          .set({ status: newStatus, updatedAt: new Date() })
          .where(eq(cashAdvanceRequests.id, requestId));"""

new_pg_logic = """        const allApprs = await dbInstance
          .select({ decision: approvals.decision, bodOrder: users.bodOrder })
          .from(approvals)
          .leftJoin(users, eq(approvals.bodUserId, users.id))
          .where(eq(approvals.requestId, requestId));
        
        let bod1 = 'pending';
        let bod2 = 'pending';
        let bod3 = 'pending';
        
        for (const a of allApprs) {
          if (a.bodOrder === 1) bod1 = a.decision;
          if (a.bodOrder === 2) bod2 = a.decision;
          if (a.bodOrder === 3) bod3 = a.decision;
        }
        
        let evaluatedStatus = 'pending';
        if (bod3 === 'approved') {
          evaluatedStatus = 'lolos_finance';
        } else if (bod3 === 'rejected') {
          evaluatedStatus = 'ditolak';
        } else {
          if (bod1 === 'approved' && bod2 === 'approved') {
            evaluatedStatus = 'lolos_finance';
          } else if (bod1 === 'rejected' || bod2 === 'rejected') {
            evaluatedStatus = 'ditolak';
          }
        }

        await dbInstance.update(cashAdvanceRequests)
          .set({ status: evaluatedStatus as any, updatedAt: new Date() })
          .where(eq(cashAdvanceRequests.id, requestId));"""

bad_memory_logic = """    const req = memoryRequests.find(r => r.id === requestId);
    if (req) {
      req.status = decision === 'approved' ? 'lolos_finance' : 'ditolak';
      req.updatedAt = new Date();
    }"""

new_memory_logic = """    const req = memoryRequests.find(r => r.id === requestId);
    if (req) {
      const relatedApprs = memoryPersetujuans.filter(a => a.requestId === requestId);
      let bod1 = 'pending';
      let bod2 = 'pending';
      let bod3 = 'pending';
      
      for (const a of relatedApprs) {
        const u = memoryUsers.find(user => user.id === a.bodUserId);
        if (u) {
          if (u.bodOrder === 1) bod1 = a.decision;
          if (u.bodOrder === 2) bod2 = a.decision;
          if (u.bodOrder === 3) bod3 = a.decision;
        }
      }
      
      let evaluatedStatus = 'pending';
      if (bod3 === 'approved') {
        evaluatedStatus = 'lolos_finance';
      } else if (bod3 === 'rejected') {
        evaluatedStatus = 'ditolak';
      } else {
        if (bod1 === 'approved' && bod2 === 'approved') {
          evaluatedStatus = 'lolos_finance';
        } else if (bod1 === 'rejected' || bod2 === 'rejected') {
          evaluatedStatus = 'ditolak';
        }
      }

      req.status = evaluatedStatus as any;
      req.updatedAt = new Date();
    }"""

content = content.replace(bad_pg_logic, new_pg_logic)
content = content.replace(bad_memory_logic, new_memory_logic)

with open("src/db/index.ts", "w") as f:
    f.write(content)

print("Logic updated")
