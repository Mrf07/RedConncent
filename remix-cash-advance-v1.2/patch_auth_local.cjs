const fs = require('fs');

const serverTsCode = `import express from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { db, withAuth } from "./src/db/index.ts";
import { cashAdvanceRequests, approvals, financeActions, users } from "./src/db/schema.ts";
import { eq, desc, asc, and } from "drizzle-orm";

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-cash-advance-key-2026";

function generateToken(payload: object): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + 86400 * 7 })).toString("base64url");
  const signature = crypto.createHmac("sha256", JWT_SECRET).update(\`\${header}.\${body}\`).digest("base64url");
  return \`\${header}.\${body}.\${signature}\`;
}

function verifyToken(token: string): any {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const expectedSig = crypto.createHmac("sha256", JWT_SECRET).update(\`\${header}.\${body}\`).digest("base64url");
    if (signature !== expectedSig) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;
  app.use(express.json());

  // Seed default test accounts directly in PostgreSQL
  async function seedTestUsers() {
    const defaultUsers = [
      { id: 'usr-admin-test', email: 'admin@test.com', name: 'Admin Utama', role: 'admin', bodOrder: null },
      { id: 'usr-admin-2', email: 'admin@admin.com', name: 'Super Admin', role: 'admin', bodOrder: null },
      { id: 'usr-karyawan-1', email: 'karyawan@test.com', name: 'Karyawan Test', role: 'karyawan', bodOrder: null },
      { id: 'usr-bod-1', email: 'bod1@test.com', name: 'BOD 1', role: 'bod', bodOrder: 1 },
      { id: 'usr-bod-2', email: 'bod2@test.com', name: 'BOD 2', role: 'bod', bodOrder: 2 },
      { id: 'usr-bod-3', email: 'bod3@test.com', name: 'BOD 3', role: 'bod', bodOrder: 3 },
      { id: 'usr-finance-1', email: 'finance@test.com', name: 'Finance Test', role: 'finance', bodOrder: null },
    ];

    for (const u of defaultUsers) {
      await db.insert(users).values({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role as any,
        bodOrder: u.bodOrder,
      }).onConflictDoUpdate({
        target: users.id,
        set: {
          name: u.name,
          role: u.role as any,
          bodOrder: u.bodOrder,
        }
      });
    }
  }

  // Middleware Auth
  const requireAuth = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Missing token" });
    }
    const token = authHeader.split("Bearer ")[1];
    const decoded = verifyToken(token);
    if (!decoded || !decoded.uid) {
      return res.status(401).json({ error: "Unauthorized: Invalid token" });
    }

    const userResults = await db.select().from(users).where(eq(users.id, decoded.uid));
    const dbUser = userResults[0];
    if (!dbUser) {
      return res.status(401).json({ error: "Unauthorized: User not found" });
    }

    req.dbUser = dbUser;
    next();
  };

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Seed endpoint
  app.post("/api/seed", async (req, res) => {
    try {
      await seedTestUsers();
      const allUsers = await db.select().from(users);
      res.json({ success: true, users: allUsers });
    } catch (err: any) {
      console.error("Seed error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Login / Register endpoint
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }

      const cleanEmail = email.trim().toLowerCase();
      let userResults = await db.select().from(users).where(eq(users.email, cleanEmail));
      let dbUser = userResults[0];

      if (!dbUser) {
        // Automatically set admin role if email contains 'admin'
        let initialRole: 'karyawan' | 'bod' | 'finance' | 'admin' = 'karyawan';
        if (cleanEmail.includes('admin')) initialRole = 'admin';
        else if (cleanEmail.includes('finance')) initialRole = 'finance';
        else if (cleanEmail.includes('bod')) initialRole = 'bod';

        const userId = 'usr-' + crypto.randomBytes(6).toString('hex');
        const namePart = cleanEmail.split('@')[0];
        const formattedName = namePart.charAt(0).toUpperCase() + namePart.slice(1);

        const inserted = await db.insert(users).values({
          id: userId,
          email: cleanEmail,
          name: formattedName,
          role: initialRole,
        }).returning();

        dbUser = inserted[0];
      }

      const token = generateToken({ uid: dbUser.id, email: dbUser.email, role: dbUser.role });
      res.json({ token, user: dbUser });
    } catch (err: any) {
      console.error("Login endpoint error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get current user profile
  app.get("/api/auth/me", requireAuth, (req: any, res: any) => {
    res.json(req.dbUser);
  });

  // Get current user's requests / or all depending on role
  app.get("/api/requests", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      const results = await withAuth(user.id, user.role, async (tx) => {
        if (user.role === 'karyawan') {
          return tx.select().from(cashAdvanceRequests).where(eq(cashAdvanceRequests.userId, user.id)).orderBy(desc(cashAdvanceRequests.createdAt));
        } else if (user.role === 'finance') {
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
  app.post("/api/requests", requireAuth, async (req: any, res: any) => {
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

  // Update request
  app.put("/api/requests/:id", requireAuth, async (req: any, res: any) => {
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

  app.delete("/api/requests/:id", requireAuth, async (req: any, res: any) => {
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
  app.get("/api/requests/:id/approvals", requireAuth, async (req: any, res: any) => {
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
  app.post("/api/approvals/:requestId", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'bod' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Only BOD or Admin can approve' });
      }

      const requestId = req.params.requestId;
      const { decision } = req.body;

      const result = await withAuth(user.id, user.role, async (tx) => {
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
  app.post("/api/finance/:id/status", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'finance' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Only Finance or Admin can perform finance actions' });
      }

      const reqId = req.params.id;
      const { status } = req.body;

      const result = await withAuth(user.id, user.role, async (tx) => {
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
  app.post("/api/admin/users/:id", requireAuth, async (req: any, res: any) => {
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
  app.get("/api/admin/users", requireAuth, async (req: any, res: any) => {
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

  // Seed default users on startup
  try {
    console.log("Seeding test users into PostgreSQL...");
    await seedTestUsers();
    console.log("Test users seeded successfully into PostgreSQL!");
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

fs.writeFileSync('server.ts', serverTsCode);
console.log('Updated server.ts with robust local SQL auth & seeding');
