import express from "express";
import path from "path";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { google } from "googleapis";
import { repo, userGoogleTokens } from "./src/db/index.ts";

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-cash-advance-key-2026";

function getGoogleClientId(): string {
  return process.env.CLIENT_ID || process.env.GOOGLE_CLIENT_ID || process.env.OAUTH_CLIENT_ID || "";
}

function getGoogleClientSecret(): string {
  return process.env.CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || process.env.OAUTH_CLIENT_SECRET || "";
}

function getRedirectUri(req: express.Request): string {
  if (process.env.APP_URL) {
    const appUrl = process.env.APP_URL.replace(/\/$/, '');
    return `${appUrl}/api/auth/google/callback`;
  }
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  return `${proto}://${host}/api/auth/google/callback`;
}

function getOAuth2Client(req: express.Request) {
  return new google.auth.OAuth2(
    getGoogleClientId(),
    getGoogleClientSecret(),
    getRedirectUri(req)
  );
}

async function sendGmailNotification(userId: string, toEmail: string, subject: string, htmlContent: string) {
  try {
    const tokens = await repo.getUserGoogleTokens(userId);
    if (!tokens) {
      console.log(`[Gmail AutoNotify] No Google tokens stored for user ${userId}. Skipping auto-email.`);
      return false;
    }

    const oauth2Client = new google.auth.OAuth2(getGoogleClientId(), getGoogleClientSecret());
    oauth2Client.setCredentials(tokens);

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
    const utf8Subject = `=?utf-8?B?${Buffer.from(subject).toString('base64')}?=`;
    const messageParts = [
      `To: ${toEmail}`,
      `Subject: ${utf8Subject}`,
      `Content-Type: text/html; charset=utf-8`,
      `MIME-Version: 1.0`,
      ``,
      htmlContent
    ];
    const message = messageParts.join('\n');
    const encodedMessage = Buffer.from(message)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });

    console.log(`[Gmail AutoNotify] Successfully sent notification email to ${toEmail}`);
    return true;
  } catch (err: any) {
    console.error(`[Gmail AutoNotify] Failed to send email to ${toEmail}:`, err.message);
    return false;
  }
}

function generateToken(payload: object): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + 86400 * 7 })).toString("base64url");
  const signature = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}

function verifyToken(token: string): any {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const expectedSig = crypto.createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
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
  const PORT = process.env.PORT || 3000;
  app.use(express.json());

  // Helper to seed test accounts
  async function seedTestUsers() {
    await repo.seedUsers();
  }

  // Auth Middleware
  const requireAuth = async (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Tidak diizinkan: Token tidak ditemukan" });
    }
    const token = authHeader.split("Bearer ")[1];
    const decoded = verifyToken(token);
    if (!decoded || !decoded.uid) {
      return res.status(401).json({ error: "Tidak diizinkan: Token tidak valid" });
    }

    const dbUser = await repo.getUserById(decoded.uid);
    if (!dbUser) {
      return res.status(401).json({ error: "Tidak diizinkan: Pengguna tidak ditemukan" });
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
      const allUsers = await repo.getAllUsers();
      res.json({ success: true, users: allUsers });
    } catch (err: any) {
      console.error("Seed error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Login endpoint (Strict: Reject unregistered emails)
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email wajib diisi" });
      }

      const cleanEmail = email.trim().toLowerCase();
      const dbUser = await repo.getUserByEmail(cleanEmail);

      if (!dbUser) {
        return res.status(401).json({
          error: "Email tidak terdaftar. Akses hanya dapat dilakukan oleh akun yang telah terdaftar oleh Administrator."
        });
      }

      // Verify password (falls back to '1234' if not set in DB yet)
      const expectedPassword = dbUser.password || '1234';
      if (!password || password !== expectedPassword) {
        return res.status(401).json({ error: "Password yang Anda masukkan salah." });
      }

      const token = generateToken({ uid: dbUser.id, email: dbUser.email, role: dbUser.role });
      res.json({ token, user: dbUser });
    } catch (err: any) {
      console.error("Login endpoint error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Google OAuth Firebase Verification Endpoint
  app.post("/api/auth/google/firebase", async (req, res) => {
    try {
      const { email, name, access_token, stateUserId } = req.body;
      if (!email || !access_token) {
        return res.status(400).json({ error: "Email dan access_token dibutuhkan" });
      }

      const cleanEmail = email.trim().toLowerCase();
      let dbUser = await repo.getUserByEmail(cleanEmail);

      if (!dbUser) {
        // Auto-register via Google
        const domain = cleanEmail.split("@")[1] || "";
        let initialRole: 'karyawan' | 'finance' | 'admin' = 'karyawan';
        if (domain === 'admin.com') initialRole = 'admin';
        if (domain === 'finance.com') initialRole = 'finance';

        dbUser = await repo.createUser({
          email: cleanEmail,
          password: 'google-oauth', 
          name: name || cleanEmail.split("@")[0],
          role: initialRole,
          position: initialRole === 'admin' ? 'Administrator' : initialRole === 'finance' ? 'Finance Staff' : 'Karyawan',
        });
      }

      // Persist tokens
      const tokens = { access_token };
      await repo.saveUserGoogleTokens(dbUser.id, tokens as any);
      if (stateUserId) {
        await repo.saveUserGoogleTokens(stateUserId, tokens as any);
      }

      const targetUser = stateUserId ? (await repo.getUserById(stateUserId)) || dbUser : dbUser;
      const appToken = generateToken({ uid: targetUser.id, email: targetUser.email, role: targetUser.role });

      res.json({ token: appToken, user: targetUser });
    } catch (err: any) {
      console.error("Google Firebase verify error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Google OAuth URL Endpoint
  app.get("/api/auth/google/url", (req, res) => {
    const clientId = getGoogleClientId();
    const clientSecret = getGoogleClientSecret();
    if (!clientId || !clientSecret) {
      return res.status(500).json({ error: "Google OAuth credentials (CLIENT_ID / CLIENT_SECRET) belum dikonfigurasi di server." });
    }
    const oauth2Client = getOAuth2Client(req);
    const scopes = [
      "https://www.googleapis.com/auth/userinfo.profile",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/gmail.readonly",
      "https://www.googleapis.com/auth/gmail.send",
    ];

    let stateObj: any = {};
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = verifyToken(token);
        if (decoded && decoded.uid) {
          stateObj.userId = decoded.uid;
        }
      } catch (e) {}
    }
    if (req.query.userId) {
      stateObj.userId = req.query.userId as string;
    }

    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: scopes,
      state: Object.keys(stateObj).length > 0 ? Buffer.from(JSON.stringify(stateObj)).toString('base64') : undefined,
    });
    res.json({ url });
  });

  // Google OAuth Callback Endpoint
  app.get("/api/auth/google/callback", async (req, res) => {
    try {
      const code = req.query.code as string;
      if (!code) {
        return res.status(400).send("Kode otorisasi Google tidak ditemukan.");
      }

      let stateUserId: string | null = null;
      if (req.query.state) {
        try {
          const parsedState = JSON.parse(Buffer.from(req.query.state as string, 'base64').toString('utf8'));
          if (parsedState && parsedState.userId) {
            stateUserId = parsedState.userId;
          }
        } catch (e) {
          console.error('Failed to parse OAuth state:', e);
        }
      }

      const oauth2Client = getOAuth2Client(req);
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);

      const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      const email = userInfo.data.email;
      const name = userInfo.data.name || email?.split("@")[0] || "Pengguna Google";

      if (!email) {
        return res.status(400).send("Gagal mendapatkan email dari akun Google.");
      }

      const cleanEmail = email.trim().toLowerCase();
      let dbUser = await repo.getUserByEmail(cleanEmail);

      if (!dbUser) {
        let initialRole: 'karyawan' | 'bod' | 'finance' | 'admin' = 'karyawan';
        if (cleanEmail.includes('admin')) initialRole = 'admin';
        else if (cleanEmail.includes('finance')) initialRole = 'finance';
        else if (cleanEmail.includes('bod')) initialRole = 'bod';

        dbUser = await repo.createUser({
          email: cleanEmail,
          name,
          role: initialRole,
          bodOrder: initialRole === 'bod' ? 1 : null,
          position: initialRole === 'admin' ? 'Administrator' : initialRole === 'finance' ? 'Finance Staff' : 'Karyawan',
        });
      }

      // Persist tokens in DB & Memory
      await repo.saveUserGoogleTokens(dbUser.id, tokens);
      if (stateUserId) {
        await repo.saveUserGoogleTokens(stateUserId, tokens);
      }

      const targetUser = stateUserId ? (await repo.getUserById(stateUserId)) || dbUser : dbUser;
      const appToken = generateToken({ uid: targetUser.id, email: targetUser.email, role: targetUser.role });

      res.send(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Otentikasi Google Berhasil</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
              .card { background: white; padding: 32px; border-radius: 16px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1); text-align: center; max-width: 400px; width: 90%; }
              .icon { width: 56px; height: 56px; background: #dcfce7; color: #15803d; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 28px; font-weight: bold; }
              h2 { margin: 0 0 8px; color: #0f172a; font-size: 20px; font-weight: 700; }
              p { margin: 0; color: #64748b; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="icon">✓</div>
              <h2>Otentikasi Google Berhasil!</h2>
              <p>Terhubung sebagai <strong>${cleanEmail}</strong>.<br/>Menghubungkan akun Anda...</p>
            </div>
            <script>
              const payload = {
                type: 'GOOGLE_AUTH_SUCCESS',
                token: ${JSON.stringify(appToken)},
                user: ${JSON.stringify(targetUser)}
              };
              if (window.opener) {
                window.opener.postMessage(payload, '*');
                setTimeout(() => window.close(), 1200);
              } else {
                window.location.href = '/?token=' + encodeURIComponent("${appToken}");
              }
            </script>
          </body>
        </html>
      `);
    } catch (err: any) {
      console.error("Google OAuth callback error:", err);
      res.status(500).send(`Terjadi kesalahan otentikasi Google: ${err.message}`);
    }
  });

  // Gmail Status Endpoint
  app.get("/api/gmail/status", requireAuth, async (req: any, res: any) => {
    const user = req.dbUser;
    const tokens = await repo.getUserGoogleTokens(user.id);
    if (!tokens) {
      return res.json({ connected: false });
    }
    res.json({ connected: true, email: user.email });
  });

  // Gmail Messages Endpoint
  app.get("/api/gmail/messages", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser;
      const tokens = await repo.getUserGoogleTokens(user.id);
      if (!tokens) {
        return res.status(400).json({ error: "Akun Gmail belum terhubung. Silakan login dengan Google." });
      }

      const oauth2Client = new google.auth.OAuth2(getGoogleClientId(), getGoogleClientSecret());
      oauth2Client.setCredentials(tokens);

      const gmail = google.gmail({ version: "v1", auth: oauth2Client });
      const listRes = await gmail.users.messages.list({
        userId: "me",
        maxResults: 6,
      });

      const messages = listRes.data.messages || [];
      const detailedMessages = await Promise.all(
        messages.map(async (msg) => {
          const details = await gmail.users.messages.get({
            userId: "me",
            id: msg.id!,
            format: "metadata",
            metadataHeaders: ["Subject", "From", "Date"],
          });
          const headers = details.data.payload?.headers || [];
          const subject = headers.find((h) => h.name === "Subject")?.value || "(Tanpa Subjek)";
          const from = headers.find((h) => h.name === "From")?.value || "";
          const date = headers.find((h) => h.name === "Date")?.value || "";
          return {
            id: msg.id,
            snippet: details.data.snippet,
            subject,
            from,
            date,
          };
        })
      );

      res.json({ success: true, messages: detailedMessages });
    } catch (err: any) {
      console.error("Gmail fetch error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // Send Email via Gmail Endpoint
  app.post("/api/gmail/send", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser;
      const { to, subject, body } = req.body;
      if (!to || !subject || !body) {
        return res.status(400).json({ error: "Penerima, subjek, dan isi pesan wajib diisi" });
      }

      const success = await sendGmailNotification(user.id, to, subject, `<div style="font-family: sans-serif; padding: 16px; border: 1px solid #e2e8f0; border-radius: 8px;">${body}</div>`);
      if (success) {
        res.json({ success: true, message: `Email berhasil dikirim ke ${to} via Gmail` });
      } else {
        res.status(400).json({ error: "Gagal mengirim email via Gmail. Pastikan Anda login menggunakan Google." });
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get current user profile
  app.get("/api/auth/me", requireAuth, async (req: any, res: any) => {
    // Re-fetch fresh user profile from DB
    const freshUser = await repo.getUserById(req.dbUser.id);
    res.json(freshUser || req.dbUser);
  });

  // Update profile endpoint (Name, Email by Admin only, Bank details)
  app.put("/api/auth/profile", requireAuth, async (req: any, res: any) => {
    try {
      const currentUser = req.dbUser;
      const { name, email, bankName, bankAccountNumber, bankAccountName } = req.body;

      const updatePayload: any = {};

      if (name !== undefined && name.trim()) {
        updatePayload.name = name.trim();
      }

      // Bank lock rule: If bank data is already saved, regular users cannot edit bank details. Only Admin can update bank details.
      const hasSavedBank = Boolean(currentUser.bankName && currentUser.bankAccountNumber);
      const isUpdatingBank =
        (bankName !== undefined && bankName !== currentUser.bankName) ||
        (bankAccountNumber !== undefined && bankAccountNumber !== currentUser.bankAccountNumber) ||
        (bankAccountName !== undefined && bankAccountName !== currentUser.bankAccountName);

      if (hasSavedBank && isUpdatingBank && currentUser.role !== 'admin') {
        return res.status(403).json({
          error: "Data bank Anda telah tersimpan dan terkunci. Perubahan data bank hanya dapat dilakukan oleh Administrator."
        });
      }

      if (bankName !== undefined) updatePayload.bankName = bankName ? bankName.trim() : null;
      if (bankAccountNumber !== undefined) updatePayload.bankAccountNumber = bankAccountNumber ? bankAccountNumber.trim() : null;
      if (bankAccountName !== undefined) updatePayload.bankAccountName = bankAccountName ? bankAccountName.trim() : null;

      // Email update check: only admin can update email address!
      if (email !== undefined && email.trim().toLowerCase() !== currentUser.email.toLowerCase()) {
        if (currentUser.role !== 'admin') {
          return res.status(403).json({ error: "Hanya Admin yang memiliki hak akses untuk mengubah alamat email." });
        }

        // Check if email already taken
        const existing = await repo.getUserByEmail(email.trim());
        if (existing && existing.id !== currentUser.id) {
          return res.status(400).json({ error: "Alamat email tersebut sudah digunakan oleh akun lain." });
        }
        updatePayload.email = email.trim().toLowerCase();
      }

      const updatedUser = await repo.updateUser(currentUser.id, updatePayload);
      res.json({ success: true, user: updatedUser, message: "Profil berhasil diperbarui." });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Change password endpoint
  app.put("/api/auth/change-password", requireAuth, async (req: any, res: any) => {
    try {
      const currentUser = req.dbUser;
      const { currentPassword, newPassword } = req.body;

      if (!newPassword || newPassword.trim().length < 4) {
        return res.status(400).json({ error: "Password baru minimal 4 karakter." });
      }

      // Verify current password (falls back to '1234' if not set in DB yet)
      const expectedCurrentPassword = currentUser.password || '1234';
      if (!currentPassword || currentPassword !== expectedCurrentPassword) {
        return res.status(400).json({ error: "Password saat ini tidak sesuai." });
      }

      const updated = await repo.updateUser(currentUser.id, { password: newPassword.trim() });
      res.json({ success: true, message: "Password berhasil diperbarui." });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get requests filtered by role
  app.get("/api/requests", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      const results = await repo.getRequests(user);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get request details for PDF export
  app.get("/api/requests/:id/details", requireAuth, async (req: any, res: any) => {
    try {
      const reqData = await repo.getRequestDetails(req.params.id);
      if (!reqData) {
        return res.status(404).json({ error: "Pengajuan tidak ditemukan" });
      }
      res.json(reqData);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get user list
  app.get("/api/users", requireAuth, async (req: any, res: any) => {
    try {
      const results = await repo.getAllUsers();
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
      const created = await repo.createRequest(user.id, {
        title,
        amount: parseFloat(amount),
        category,
        client,
        description,
      });
      res.json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update request by owner
  app.put("/api/requests/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      const { title, amount, category, client, description } = req.body;
      const updated = await repo.updateRequest(req.params.id, user.id, {
        title,
        amount: amount !== undefined ? parseFloat(amount) : undefined,
        category,
        client,
        description,
      }, user.role === 'admin');
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete request by owner
  app.delete("/api/requests/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      const deleted = await repo.deleteRequest(req.params.id, user.id, user.role === 'admin');
      res.json({ success: true, deleted });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Get approvals for a request
  app.get("/api/requests/:id/approvals", requireAuth, async (req: any, res: any) => {
    try {
      const results = await repo.getApprovals(req.params.id);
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
        return res.status(403).json({ error: 'Hanya BOD atau Admin yang dapat menyetujui' });
      }
      const { decision } = req.body;
      const result = await repo.submitPersetujuan(req.params.requestId, user.id, decision);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Finance update request status
  app.post("/api/finance/:id/status", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'finance' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Hanya Finance atau Admin yang dapat melakukan aksi keuangan' });
      }
      const { status, notes } = req.body;
      const result = await repo.submitFinanceAction(req.params.id, user.id, status, notes);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin get users
  app.get("/api/admin/users", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });
      const results = await repo.getAllUsers();
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin create user
  app.post("/api/admin/users", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });

      const { name, email, role, bodOrder, position, bankName, bankAccountNumber, bankAccountName, password } = req.body;
      if (!name || !email || !role) {
        return res.status(400).json({ error: 'Nama, Email, dan Role wajib diisi' });
      }

      const cleanEmail = email.trim().toLowerCase();
      const existing = await repo.getUserByEmail(cleanEmail);
      if (existing) {
        return res.status(400).json({ error: 'Email sudah terdaftar' });
      }

      const created = await repo.createUser({
        name,
        email: cleanEmail,
        role,
        bodOrder: role === 'bod' && bodOrder ? parseInt(bodOrder) : null,
        position: position || null,
        bankName: bankName ? bankName.trim() : null,
        bankAccountNumber: bankAccountNumber ? bankAccountNumber.trim() : null,
        bankAccountName: bankAccountName ? bankAccountName.trim() : null,
        password: password && password.trim() ? password.trim() : null,
      });

      res.json(created);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin edit user
  app.put("/api/admin/users/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });

      const targetUserId = req.params.id;
      const { name, email, role, bodOrder, position, bankName, bankAccountNumber, bankAccountName, password } = req.body;

      const updated = await repo.updateUser(targetUserId, {
        ...(name ? { name: name.trim() } : {}),
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        ...(password && password.trim() ? { password: password.trim() } : {}),
        role,
        bodOrder: role === 'bod' && bodOrder ? parseInt(bodOrder) : null,
        position: position !== undefined ? (position ? position.trim() : null) : undefined,
        ...(bankName !== undefined ? { bankName: bankName ? bankName.trim() : null } : {}),
        ...(bankAccountNumber !== undefined ? { bankAccountNumber: bankAccountNumber ? bankAccountNumber.trim() : null } : {}),
        ...(bankAccountName !== undefined ? { bankAccountName: bankAccountName ? bankAccountName.trim() : null } : {}),
      });

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin reset user password directly (without old password)
  app.put("/api/admin/users/:id/reset-password", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses khusus Administrator' });

      const targetUserId = req.params.id;
      const { newPassword } = req.body;

      if (!newPassword || newPassword.trim().length < 4) {
        return res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
      }

      const updated = await repo.updateUser(targetUserId, { password: newPassword.trim() });
      res.json({ success: true, message: 'Password user berhasil di-reset.', user: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin delete user
  app.delete("/api/admin/users/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });

      const targetUserId = req.params.id;
      if (targetUserId === user.id) {
        return res.status(400).json({ error: 'Tidak dapat menghapus akun Anda sendiri' });
      }

      const deleted = await repo.deleteUser(targetUserId);
      res.json({ success: true, deleted });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin override/update request details & status
  app.put("/api/admin/requests/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });

      const reqId = req.params.id;
      const { title, amount, category, client, description, status } = req.body;

      const updated = await repo.updateRequest(reqId, user.id, {
        ...(title ? { title } : {}),
        ...(amount !== undefined ? { amount: parseFloat(amount) } : {}),
        ...(category ? { category } : {}),
        client: client !== undefined ? client : null,
        ...(description ? { description } : {}),
        ...(status ? { status } : {}),
      }, true);

      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Admin delete request
  app.delete("/api/admin/requests/:id", requireAuth, async (req: any, res: any) => {
    try {
      const user = req.dbUser!;
      if (user.role !== 'admin') return res.status(403).json({ error: 'Akses ditolak' });

      const deleted = await repo.deleteRequest(req.params.id, user.id, true);
      res.json({ success: true, deleted });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Seed test users on startup
  try {
    console.log("Seeding test users...");
    await seedTestUsers();
    console.log("Test users initialized successfully.");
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
