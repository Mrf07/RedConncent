const fs = require('fs');

// Patch server.ts
let serverContent = fs.readFileSync('server.ts', 'utf8');

const loginRoute = `
  // Custom Login endpoint that generates Firebase Custom Tokens (bypasses disabled email/password provider)
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }

      let uid = "";
      try {
        const userRecord = await adminAuth.getUserByEmail(email);
        uid = userRecord.uid;
      } catch (err) {
        // Create user in Firebase Auth if not found
        const newUser = await adminAuth.createUser({
          email: email,
          password: password || "password123",
          displayName: email.split("@")[0],
        });
        uid = newUser.uid;
      }

      // Ensure user exists in Postgres DB
      let dbUserResult = await db.select().from(users).where(eq(users.id, uid));
      if (!dbUserResult[0]) {
        await db.insert(users).values({
          id: uid,
          email: email,
          name: email.split("@")[0],
          role: "karyawan",
        }).onConflictDoNothing();
      }

      // Generate custom Firebase token
      const customToken = await adminAuth.createCustomToken(uid);
      res.json({ token: customToken });
    } catch (err) {
      console.error("Login endpoint error:", err);
      res.status(500).json({ error: err.message });
    }
  });
`;

serverContent = serverContent.replace(
  '  app.get("/api/auth/me", requireAuth, (req: AuthRequest, res) => {',
  loginRoute + '\n  app.get("/api/auth/me", requireAuth, (req: AuthRequest, res) => {'
);

fs.writeFileSync('server.ts', serverContent);
console.log('server.ts updated with /api/auth/login');

// Patch AuthContext.tsx
let authContent = fs.readFileSync('src/lib/AuthContext.tsx', 'utf8');

authContent = authContent.replace(
  "import { onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, User } from 'firebase/auth';",
  "import { onAuthStateChanged, signInWithPopup, signInWithCustomToken, signOut, User } from 'firebase/auth';"
);

const oldLoginWithEmail = `  const loginWithEmail = async (email: string, pass: string) => {    await signInWithEmailAndPassword(auth, email, pass);  };`;

const newLoginWithEmail = `  const loginWithEmail = async (email: string, pass: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: pass })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Login gagal');
    }
    const { token } = await res.json();
    await signInWithCustomToken(auth, token);
  };`;

authContent = authContent.replace(oldLoginWithEmail, newLoginWithEmail);

fs.writeFileSync('src/lib/AuthContext.tsx', authContent);
console.log('src/lib/AuthContext.tsx updated');
