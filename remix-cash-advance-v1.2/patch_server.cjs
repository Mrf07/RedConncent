const fs = require('fs');

const serverCode = `import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { requireAuth, AuthRequest } from "./src/middleware/auth.ts";
import { adminAuth } from "./src/lib/firebase-admin.ts";
import { db, withAuth } from "./src/db/index.ts";
import { cashAdvanceRequests, approvals, financeActions, users } from "./src/db/schema.ts";
import { eq, desc, asc, and } from "drizzle-orm";

async function startServer() {
  const app = express();
  const PORT = 3000;
  app.use(express.json());

  // Helper to seed test accounts
  async function seedTestUsers() {
    const testAccounts = [
      { email: 'karyawan@test.com', password: 'password123', name: 'Karyawan Test', role: 'karyawan', bodOrder: null },
      { email: 'bod1@test.com', password: 'password123', name: 'BOD 1', role: 'bod', bodOrder: 1 },
      { email: 'bod2@test.com', password: 'password123', name: 'BOD 2', role: 'bod', bodOrder: 2 },
      { email: 'bod3@test.com', password: 'password123', name: 'BOD 3', role: 'bod', bodOrder: 3 },
      { email: 'finance@test.com', password: 'password123', name: 'Finance Test', role: 'finance', bodOrder: null },
      { email: 'admin@test.com', password: 'password123', name: 'Admin Test', role: 'admin', bodOrder: null },
    ];

    const results = [];
    for (const acc of testAccounts) {
      let uid = '';
      try {
        const userRecord = await adminAuth.getUserByEmail(acc.email);
        uid = userRecord.uid;
      } catch (err) {
        // User not found, create in Firebase Auth
        const newUser = await adminAuth.createUser({
          email: acc.email,
          password: acc.password,
          displayName: acc.name,
        });
        uid = newUser.uid;
      }

      // Upsert in PostgreSQL users table
      const dbUser = await db.insert(users).values({
        id: uid,
        email: acc.email,
        name: acc.name,
        role: acc.role as any,
        bodOrder: acc.bodOrder,
      }).onConflictDoUpdate({
        target: users.id,
        set: {
          name: acc.name,
          role: acc.role as any,
          bodOrder: acc.bodOrder,
        }
      }).returning();

      results.push(dbUser[0]);
    }
    return results;
  }

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Seed endpoint
  app.post("/api/seed", async (req, res) => {
    try {
      const seeded = await seedTestUsers();
      res.json({ success: true, users: seeded });
    } catch (err) {
      console.error("Seed error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/auth/me", requireAuth, (req: AuthRequest, res) => {
    res.json(req.dbUser);
  });

  // Get current user's requests / or all depending on role
  app.get("/api/requests", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const results = await withAuth(user.id, user.role, async (tx) => {
        if (user.role === 'karyawan') {
          return tx.select().from(cashAdvanceRequests).where(eq(cashAdvanceRequests.userId, user.id)).orderBy(desc(cashAdvanceRequests.createdAt));
        } else if (user.role === 'finance') {
          // Finance sees requests that are approved by BOD or beyond
          return tx.select().from(cashAdvanceRequests).orderBy(desc(cashAdvanceRequests.createdAt));
        }
        return tx.select().from(cashAdvanceRequests).orderBy(desc(cashAdvanceRequests.createdAt));
      });
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create request
  app.post("/api/requests", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const { title, amount, category, client, description } = req.body;
      const result = await withAuth(user.id, user.role, async (tx) => {
        const reqs = await tx.insert(cashAdvanceRequests).values({
          userId: user.id,
          title,
          amount,
          category,
          client: client || null,
          description
        }).returning();

        const createdReq = reqs[0];

        // Automatically create approval entries for BOD users
        const bodUsers = await tx.select().from(users).where(eq(users.role, 'bod')).orderBy(asc(users.bodOrder));
        for (const bodUser of bodUsers) {
          await tx.insert(approvals).values({
            requestId: createdReq.id,
            bodUserId: bodUser.id,
            decision: 'pending'
          });
        }

        return reqs;
      });
      res.json(result[0]);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update request (only if pending and owned by karyawan)
  app.put("/api/requests/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const reqId = req.params.id;
      const { title, amount, category, client, description } = req.body;
      const result = await withAuth(user.id, user.role, async (tx) => {
        return tx.update(cashAdvanceRequests)
          .set({ title, amount, category, client, description })
          .where(and(eq(cashAdvanceRequests.id, reqId), eq(cashAdvanceRequests.userId, user.id)))
          .returning();
      });
      res.json(result[0] || null);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/requests/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const reqId = req.params.id;
      const result = await withAuth(user.id, user.role, async (tx) => {
        return tx.delete(cashAdvanceRequests)
          .where(and(eq(cashAdvanceRequests.id, reqId), eq(cashAdvanceRequests.userId, user.id)))
          .returning();
      });
      res.json({ success: true, deleted: result[0] });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get approvals for a request
  app.get("/api/requests/:id/approvals", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      const reqId = req.params.id;
      const results = await withAuth(user.id, user.role, async (tx) => {
        return tx.select().from(approvals).where(eq(approvals.requestId, reqId));
      });
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // BOD Approve/reject request
  app.post("/api/approvals/:requestId", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'bod' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Only BOD or Admin can approve' });
      }

      const requestId = req.params.requestId;
      const { decision } = req.body; // 'approved' or 'rejected'

      const result = await withAuth(user.id, user.role, async (tx) => {
        // Upsert or update approval for this BOD user
        let existing = await tx.select().from(approvals).where(
          and(eq(approvals.requestId, requestId), eq(approvals.bodUserId, user.id))
        );

        let appr;
        if (existing.length > 0) {
          appr = await tx.update(approvals)
            .set({ decision, decidedAt: new Date() })
            .where(eq(approvals.id, existing[0].id))
            .returning();
        } else {
          appr = await tx.insert(approvals).values({
            requestId,
            bodUserId: user.id,
            decision,
            decidedAt: new Date()
          }).returning();
        }

        // Update main request status
        const newStatus = decision === 'approved' ? 'lolos_finance' : 'ditolak';
        await tx.update(cashAdvanceRequests)
          .set({ status: newStatus })
          .where(eq(cashAdvanceRequests.id, requestId));

        return appr;
      });

      res.json(result[0] || null);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Finance update request status
  app.post("/api/finance/:id/status", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'finance' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Only Finance or Admin can perform finance actions' });
      }

      const reqId = req.params.id;
      const { status } = req.body;

      const result = await withAuth(user.id, user.role, async (tx) => {
        // Log finance action
        await tx.insert(financeActions).values({
          requestId: reqId,
          financeUserId: user.id,
          status: status === 'diproses' ? 'proses' : status === 'ditolak' ? 'ditolak' : 'pending',
          notes: req.body.notes || null,
        });

        return tx.update(cashAdvanceRequests)
          .set({ status })
          .where(eq(cashAdvanceRequests.id, reqId))
          .returning();
      });

      res.json(result[0] || null);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin update user
  app.post("/api/admin/users/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

      const targetUserId = req.params.id;
      const { role, bodOrder } = req.body;

      const result = await withAuth(user.id, user.role, async (tx) => {
        return tx.update(users)
          .set({ role, bodOrder: bodOrder ? parseInt(bodOrder) : null })
          .where(eq(users.id, targetUserId))
          .returning();
      });
      res.json(result[0] || null);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin get users
  app.get("/api/admin/users", requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });

      const results = await withAuth(user.id, user.role, async (tx) => {
        return tx.select().from(users).orderBy(asc(users.name));
      });
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Automatically seed on startup to ensure test users exist
  try {
    console.log("Seeding test users...");
    await seedTestUsers();
    console.log("Test users seeded successfully.");
  } catch (e) {
    console.error("Failed auto seed on start:", e);
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(\`Server running on http://localhost:\${PORT}\`);
  });
}

startServer();
`;

fs.writeFileSync('server.ts', serverCode);
console.log("server.ts updated!");
