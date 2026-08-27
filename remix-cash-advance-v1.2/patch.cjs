const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const target = `// Vite middleware for development`;
const replacement = `
  // Finance update request status
  app.post("/api/finance/:id/status", requireAuth, async (req, res) => {
    try {
      const user = req.dbUser;
      if (user.role !== 'finance') return res.status(403).json({error: 'Forbidden'});
      
      const reqId = req.params.id;
      const { status } = req.body; 
      
      const result = await withAuth(user.id, user.role, async (tx) => {
        return tx.update(cashAdvanceRequests)
          .set({ status })
          .where(eq(cashAdvanceRequests.id, reqId))
          .returning();
      });
      res.json(result[0] || null);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin update user
  app.post("/api/admin/users/:id", requireAuth, async (req, res) => {
    try {
      const user = req.dbUser;
      if (user.role !== 'admin') return res.status(403).json({error: 'Forbidden'});
      
      const targetUserId = req.params.id;
      const { role, bodOrder } = req.body; 
      
      const result = await withAuth(user.id, user.role, async (tx) => {
        return tx.update(users)
          .set({ role, bodOrder: bodOrder ? parseInt(bodOrder) : null })
          .where(eq(users.id, targetUserId))
          .returning();
      });
      res.json(result[0] || null);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin get users
  app.get("/api/admin/users", requireAuth, async (req, res) => {
    try {
      const user = req.dbUser;
      if (user.role !== 'admin') return res.status(403).json({error: 'Forbidden'});
      
      const results = await withAuth(user.id, user.role, async (tx) => {
        return tx.select().from(users);
      });
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development`;

content = content.replace(target, replacement);

const approvalFix = `
      const { decision } = req.body; // 'approved' or 'rejected'
      const result = await withAuth(user.id, user.role, async (tx) => {
        const appr = await tx.update(approvals)
          .set({ decision })
          .where(eq(approvals.id, approvalId))
          .returning();
      });
      res.json(result[0] || null);
`;

const approvalReplacement = `
      const { decision } = req.body; // 'approved' or 'rejected'
      const result = await withAuth(user.id, user.role, async (tx) => {
        const appr = await tx.update(approvals)
          .set({ decision, decidedAt: new Date() })
          .where(eq(approvals.id, approvalId))
          .returning();
          
        if (appr[0]) {
           const newStatus = decision === 'approved' ? 'lolos_finance' : 'ditolak';
           await tx.update(cashAdvanceRequests)
             .set({ status: newStatus })
             .where(eq(cashAdvanceRequests.id, appr[0].requestId));
        }
        return appr;
      });
      res.json(result[0] || null);
`;

content = content.replace(approvalFix, approvalReplacement);
fs.writeFileSync('server.ts', content);
