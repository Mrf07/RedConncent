import { drizzle } from 'drizzle-orm/node-postgres';
import { sql, eq, desc, asc, and } from 'drizzle-orm';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { users, cashAdvanceRequests, approvals, financeActions } from './schema.ts';
import * as dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

let pool: Pool | null = null;
let dbInstance: ReturnType<typeof drizzle> | null = null;
let isPgConnected = false;

export const userGoogleTokens = new Map<string, any>();

if (process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME) {
  try {
    pool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD || '',
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 3000,
    });

    pool.on('error', (err) => {
      console.warn('PostgreSQL pool connection error:', err.message);
      isPgConnected = false;
    });

    dbInstance = drizzle(pool, { schema });
  } catch (err) {
    console.warn('Failed to initialize PostgreSQL pool, falling back to in-memory store:', err);
  }
}

// Auto-create and migrate database tables if connected to PostgreSQL
async function safeExecute(query: ReturnType<typeof sql>) {
  if (!dbInstance) return;
  try {
    await dbInstance.execute(query);
  } catch (err: any) {
    console.warn('Migration query executed with warning:', err.message);
  }
}

async function ensureTablesExist() {
  if (!dbInstance) return;
  try {
    await safeExecute(sql`
      DO $$ BEGIN
        CREATE TYPE role AS ENUM ('karyawan', 'bod', 'finance', 'admin');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await safeExecute(sql`
      DO $$ BEGIN
        CREATE TYPE status AS ENUM ('pending', 'ditolak', 'lolos_finance', 'diproses', 'selesai');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await safeExecute(sql`
      DO $$ BEGIN
        CREATE TYPE decision AS ENUM ('pending', 'approved', 'rejected');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await safeExecute(sql`
      DO $$ BEGIN
        CREATE TYPE finance_action_status AS ENUM ('proses', 'ditolak', 'pending');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // Ensure Users Table
    await safeExecute(sql`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        role role NOT NULL DEFAULT 'karyawan',
        bod_order INTEGER,
        position TEXT,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      );
    `);

    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS bod_order INTEGER;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS position TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_name TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_account_number TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_account_name TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS password TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_tokens TEXT;`);
    await safeExecute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();`);

    // Ensure Cash Advance Requests Table
    await safeExecute(sql`
      CREATE TABLE IF NOT EXISTS cash_advance_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_code TEXT UNIQUE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        amount NUMERIC NOT NULL,
        category TEXT NOT NULL,
        client TEXT,
        description TEXT NOT NULL,
        status status NOT NULL DEFAULT 'pending',
        pdf_url TEXT,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL
      );
    `);

    await safeExecute(sql`ALTER TABLE cash_advance_requests ADD COLUMN IF NOT EXISTS request_code TEXT;`);
    await safeExecute(sql`ALTER TABLE cash_advance_requests ADD COLUMN IF NOT EXISTS client TEXT;`);
    await safeExecute(sql`ALTER TABLE cash_advance_requests ADD COLUMN IF NOT EXISTS pdf_url TEXT;`);
    await safeExecute(sql`ALTER TABLE cash_advance_requests ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();`);
    await safeExecute(sql`ALTER TABLE cash_advance_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();`);

    // Ensure Persetujuans Table
    await safeExecute(sql`
      CREATE TABLE IF NOT EXISTS approvals (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id UUID NOT NULL REFERENCES cash_advance_requests(id) ON DELETE CASCADE,
        bod_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        decision decision NOT NULL DEFAULT 'pending',
        decided_at TIMESTAMP
      );
    `);

    await safeExecute(sql`ALTER TABLE approvals ADD COLUMN IF NOT EXISTS decided_at TIMESTAMP;`);

    // Ensure Finance Actions Table
    await safeExecute(sql`
      CREATE TABLE IF NOT EXISTS finance_actions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        request_id UUID NOT NULL REFERENCES cash_advance_requests(id) ON DELETE CASCADE,
        finance_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status finance_action_status NOT NULL DEFAULT 'pending',
        notes TEXT,
        processed_at TIMESTAMP DEFAULT NOW() NOT NULL
      );
    `);

    await safeExecute(sql`ALTER TABLE finance_actions ADD COLUMN IF NOT EXISTS notes TEXT;`);
    await safeExecute(sql`ALTER TABLE finance_actions ADD COLUMN IF NOT EXISTS processed_at TIMESTAMP DEFAULT NOW();`);

    // Ensure Idempotent Database Function & Trigger for Request Code Generation
    await safeExecute(sql`
      CREATE OR REPLACE FUNCTION generate_request_code_fn()
      RETURNS TRIGGER AS $$
      DECLARE
        date_str TEXT;
        raw_client TEXT;
        cleaned TEXT;
        consonants TEXT;
        client_code TEXT;
        lock_key TEXT;
        prefix TEXT;
        next_seq INT;
      BEGIN
        IF NEW.request_code IS NULL OR TRIM(NEW.request_code) = '' THEN
          date_str := to_char(COALESCE(NEW.created_at, NOW()), 'YYMMDD');
          raw_client := COALESCE(NEW.client, '');
          cleaned := UPPER(regexp_replace(raw_client, '[^A-Za-z]', '', 'g'));

          IF cleaned = '' THEN
            client_code := 'GEN';
          ELSE
            consonants := regexp_replace(cleaned, '[AIUEO]', '', 'g');
            client_code := RPAD(SUBSTRING(consonants FROM 1 FOR 3), 3, 'X');
            IF client_code = '' THEN
              client_code := 'GEN';
            END IF;
          END IF;

          lock_key := client_code || '-' || date_str;
          PERFORM pg_advisory_xact_lock(hashtext(lock_key));

          prefix := lock_key || '-';

          SELECT COALESCE(MAX(
            CAST(SUBSTRING(request_code FROM LENGTH(prefix) + 1) AS INTEGER)
          ), 0) + 1
          INTO next_seq
          FROM cash_advance_requests
          WHERE request_code ~ ('^' || prefix || '[0-9]+$');

          NEW.request_code := prefix || LPAD(next_seq::TEXT, 3, '0');
        END IF;

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await safeExecute(sql`
      DROP TRIGGER IF EXISTS trg_generate_request_code ON cash_advance_requests;
      CREATE TRIGGER trg_generate_request_code
      BEFORE INSERT ON cash_advance_requests
      FOR EACH ROW
      EXECUTE FUNCTION generate_request_code_fn();
    `);

    console.log('PostgreSQL database tables verified and initialized.');
    isPgConnected = true;
  } catch (err: any) {
    console.warn('Failed to ensure PostgreSQL tables exist, falling back to in-memory store:', err.message);
    isPgConnected = false;
  }
}

// Check PostgreSQL connection on startup
async function checkPgConnection() {
  if (!pool || !dbInstance) return false;
  try {
    const client = await pool.connect();
    client.release();
    console.log('Successfully connected to Cloud SQL / PostgreSQL!');
    await ensureTablesExist();
    return isPgConnected;
  } catch (err: any) {
    console.warn('Cloud SQL / PostgreSQL not reachable, using in-memory store:', err.message);
    isPgConnected = false;
    return false;
  }
}

checkPgConnection();

export const db = dbInstance;

export async function withAuth<T>(uid: string, role: string, callback: (tx: any) => Promise<T>): Promise<T> {
  if (isPgConnected && dbInstance) {
    try {
      return await dbInstance.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('app.current_uid', ${uid}, true)`);
        await tx.execute(sql`SELECT set_config('app.current_role', ${role}, true)`);
        return await callback(tx);
      });
    } catch (err) {
      return await callback(null);
    }
  } else {
    return await callback(null);
  }
}

// ============================================================================
// IN-MEMORY DATA STORE (FALLBACK WHEN POSTGRESQL IS UNREACHABLE / FAILS)
// ============================================================================

interface MemoryUser {
  id: string;
  name: string;
  email: string;
  role: 'karyawan' | 'bod' | 'finance' | 'admin';
  bodOrder: number | null;
  position: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  password?: string | null;
  createdAt: Date;
}

interface MemoryRequest {
  id: string;
  requestCode: string;
  userId: string;
  title: string;
  amount: number;
  category: string;
  client: string | null;
  description: string;
  status: 'pending' | 'ditolak' | 'lolos_finance' | 'diproses' | 'selesai';
  pdfUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemoryPersetujuan {
  id: string;
  requestId: string;
  bodUserId: string;
  decision: 'pending' | 'approved' | 'rejected';
  decidedAt: Date | null;
}

interface MemoryFinanceAction {
  id: string;
  requestId: string;
  financeUserId: string;
  status: 'proses' | 'ditolak' | 'pending';
  notes: string | null;
  processedAt: Date;
}

// Initial Seed Data for Memory Store
const memoryUsers: MemoryUser[] = [
  { id: 'usr-admin-test', email: 'admin@test.com', name: 'Admin Utama', role: 'admin', bodOrder: null, position: 'System Administrator', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '1234567890', bankAccountName: 'Admin Utama', password: '1234', createdAt: new Date() },
  { id: 'usr-admin-2', email: 'admin@admin.com', name: 'Super Admin', role: 'admin', bodOrder: null, position: 'IT Manager', bankName: 'Bank Mandiri', bankAccountNumber: '9876543210', bankAccountName: 'Super Admin', password: '1234', createdAt: new Date() },
  { id: 'usr-karyawan-1', email: 'karyawan@test.com', name: 'Karyawan Test', role: 'karyawan', bodOrder: null, position: 'Project Coordinator', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '8830192831', bankAccountName: 'Karyawan Test', password: '1234', createdAt: new Date() },
  { id: 'usr-bod-1', email: 'bod1@test.com', name: 'BOD 1', role: 'bod', bodOrder: 1, position: 'Director of Operations', bankName: 'Bank Mandiri', bankAccountNumber: '1122334455', bankAccountName: 'BOD 1', password: '1234', createdAt: new Date() },
  { id: 'usr-bod-2', email: 'bod2@test.com', name: 'BOD 2', role: 'bod', bodOrder: 2, position: 'Director of Finance', bankName: 'Bank Negara Indonesia (BNI)', bankAccountNumber: '5566778899', bankAccountName: 'BOD 2', password: '1234', createdAt: new Date() },
  { id: 'usr-bod-3', email: 'bod3@test.com', name: 'BOD 3', role: 'bod', bodOrder: 3, position: 'Managing Director', bankName: 'Bank Rakyat Indonesia (BRI)', bankAccountNumber: '9988776655', bankAccountName: 'BOD 3', password: '1234', createdAt: new Date() },
  { id: 'usr-finance-1', email: 'finance@test.com', name: 'Finance Test', role: 'finance', bodOrder: null, position: 'Finance Executive', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '4433221100', bankAccountName: 'Finance Test', password: '1234', createdAt: new Date() },
];

const memoryRequests: MemoryRequest[] = [
  {
    id: 'req-101',
    requestCode: 'CA-2026-0001',
    userId: 'usr-karyawan-1',
    title: 'Tiket Pesawat & Hotel Meeting Client Surabaya',
    amount: 3500000,
    category: 'Operasional event',
    client: 'PT Surabaya Jaya',
    description: 'Biaya tiket pesawat PP Jakarta-Surabaya dan penginapan hotel 2 malam untuk pembahasan kontrak project.',
    status: 'pending',
    pdfUrl: null,
    createdAt: new Date(Date.now() - 86400000 * 2),
    updatedAt: new Date(Date.now() - 86400000 * 2),
  },
  {
    id: 'req-102',
    requestCode: 'CA-2026-0002',
    userId: 'usr-karyawan-1',
    title: 'Pembelian Server License & Cloud Hosting',
    amount: 8200000,
    category: 'Operasional Kantor',
    client: 'Internal IT',
    description: 'Perpanjangan tahunan lisensi server dan kuota cloud storage.',
    status: 'lolos_finance',
    pdfUrl: null,
    createdAt: new Date(Date.now() - 86400000 * 5),
    updatedAt: new Date(Date.now() - 86400000 * 1),
  },
  {
    id: 'req-103',
    requestCode: 'CA-2026-0003',
    userId: 'usr-karyawan-1',
    title: 'Jamuan Makan Malam Client Jakarta',
    amount: 1500000,
    category: 'Entertainment Client',
    client: 'Bank Nusantara',
    description: 'Meeting dinner negosiasi perpanjangan kontrak tahunan.',
    status: 'selesai',
    pdfUrl: null,
    createdAt: new Date(Date.now() - 86400000 * 10),
    updatedAt: new Date(Date.now() - 86400000 * 8),
  }
];

const memoryPersetujuans: MemoryPersetujuan[] = [
  { id: 'appr-1', requestId: 'req-101', bodUserId: 'usr-bod-1', decision: 'pending', decidedAt: null },
  { id: 'appr-2', requestId: 'req-101', bodUserId: 'usr-bod-2', decision: 'pending', decidedAt: null },
  { id: 'appr-3', requestId: 'req-101', bodUserId: 'usr-bod-3', decision: 'pending', decidedAt: null },
  { id: 'appr-4', requestId: 'req-102', bodUserId: 'usr-bod-1', decision: 'approved', decidedAt: new Date(Date.now() - 86400000 * 1) },
  { id: 'appr-5', requestId: 'req-103', bodUserId: 'usr-bod-1', decision: 'approved', decidedAt: new Date(Date.now() - 86400000 * 9) },
];

const memoryFinanceActions: MemoryFinanceAction[] = [
  { id: 'fin-1', requestId: 'req-103', financeUserId: 'usr-finance-1', status: 'proses', notes: 'Dana cair ke rekening pemohon.', processedAt: new Date(Date.now() - 86400000 * 8) }
];

function generateClientAbbreviation(client: string | null | undefined): string {
  if (!client || !client.trim()) return 'GEN';
  const cleaned = client.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleaned) return 'GEN';
  const consonants = cleaned.replace(/[AIUEO]/g, '');
  const abbrev = consonants.slice(0, 3).padEnd(3, 'X');
  return abbrev || 'GEN';
}

function generateRequestCode(client?: string | null, createdAt?: Date): string {
  const d = createdAt || new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const dateStr = `${yy}${mm}${dd}`;

  const clientCode = generateClientAbbreviation(client);
  const prefix = `${clientCode}-${dateStr}-`;

  let maxSeq = 0;
  for (const r of memoryRequests) {
    if (r.requestCode && r.requestCode.startsWith(prefix)) {
      const seqStr = r.requestCode.substring(prefix.length);
      const seqNum = parseInt(seqStr, 10);
      if (!isNaN(seqNum) && seqNum > maxSeq) {
        maxSeq = seqNum;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${nextSeq}`;
}

function deduplicatePersetujuans(list: any[]): any[] {
  if (!list || !Array.isArray(list)) return [];

  const map = new Map<string, any>();

  for (const item of list) {
    // Determine deduplication key: prefer bodOrder e.g. "order-1", otherwise bodUserId or item id
    const key = (item.bodOrder !== null && item.bodOrder !== undefined)
      ? `order-${item.bodOrder}`
      : (item.bodUserId ? `user-${item.bodUserId}` : item.id);

    const existing = map.get(key);

    if (!existing) {
      map.set(key, item);
    } else {
      // If existing is pending and new item is decided ('approved' or 'rejected'), pick the decided one!
      if (existing.decision === 'pending' && item.decision !== 'pending') {
        map.set(key, item);
      }
      // If both are decided, pick the one with the latest decidedAt timestamp
      else if (existing.decision !== 'pending' && item.decision !== 'pending') {
        const tExisting = existing.decidedAt ? new Date(existing.decidedAt).getTime() : 0;
        const tNew = item.decidedAt ? new Date(item.decidedAt).getTime() : 0;
        if (tNew >= tExisting) {
          map.set(key, item);
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => (a.bodOrder || 0) - (b.bodOrder || 0));
}

// ============================================================================
// HIGH-LEVEL REPOSITORY API FOR SERVER.TS
// ============================================================================

export const repo = {
  // Seed Users & Initial Data (no duplicates / idempotent)
  async seedUsers() {
    const defaultUsers = [
      { id: 'usr-admin-test', email: 'admin@test.com', name: 'Admin Utama', role: 'admin' as const, bodOrder: null, position: 'System Administrator', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '1234567890', bankAccountName: 'Admin Utama', password: '1234' },
      { id: 'usr-admin-2', email: 'admin@admin.com', name: 'Super Admin', role: 'admin' as const, bodOrder: null, position: 'IT Manager', bankName: 'Bank Mandiri', bankAccountNumber: '9876543210', bankAccountName: 'Super Admin', password: '1234' },
      { id: 'usr-karyawan-1', email: 'karyawan@test.com', name: 'Karyawan Test', role: 'karyawan' as const, bodOrder: null, position: 'Project Coordinator', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '8830192831', bankAccountName: 'Karyawan Test', password: '1234' },
      { id: 'usr-bod-1', email: 'bod1@test.com', name: 'BOD 1', role: 'bod' as const, bodOrder: 1, position: 'Director of Operations', bankName: 'Bank Mandiri', bankAccountNumber: '1122334455', bankAccountName: 'BOD 1', password: '1234' },
      { id: 'usr-bod-2', email: 'bod2@test.com', name: 'BOD 2', role: 'bod' as const, bodOrder: 2, position: 'Director of Finance', bankName: 'Bank Negara Indonesia (BNI)', bankAccountNumber: '5566778899', bankAccountName: 'BOD 2', password: '1234' },
      { id: 'usr-bod-3', email: 'bod3@test.com', name: 'BOD 3', role: 'bod' as const, bodOrder: 3, position: 'Managing Director', bankName: 'Bank Rakyat Indonesia (BRI)', bankAccountNumber: '9988776655', bankAccountName: 'BOD 3', password: '1234' },
      { id: 'usr-finance-1', email: 'finance@test.com', name: 'Finance Test', role: 'finance' as const, bodOrder: null, position: 'Finance Executive', bankName: 'Bank Central Asia (BCA)', bankAccountNumber: '4433221100', bankAccountName: 'Finance Test', password: '1234' },
    ];

    if (isPgConnected && dbInstance) {
      try {
        for (const u of defaultUsers) {
          await dbInstance.insert(users).values(u).onConflictDoUpdate({
            target: users.id,
            set: {
              name: u.name,
              role: u.role,
              bodOrder: u.bodOrder,
              position: u.position,
              bankName: u.bankName,
              bankAccountNumber: u.bankAccountNumber,
              bankAccountName: u.bankAccountName
            }
          });
        }

        // Seed initial requests into Postgres if empty or missing
        for (const req of memoryRequests) {
          await dbInstance.insert(cashAdvanceRequests).values({
            id: req.id,
            requestCode: req.requestCode,
            userId: req.userId,
            title: req.title,
            amount: req.amount.toString(),
            category: req.category,
            client: req.client,
            description: req.description,
            status: req.status,
            pdfUrl: req.pdfUrl,
            createdAt: req.createdAt,
            updatedAt: req.updatedAt
          }).onConflictDoNothing();
        }

        // Seed initial approvals into Postgres
        for (const app of memoryPersetujuans) {
          await dbInstance.insert(approvals).values({
            id: app.id,
            requestId: app.requestId,
            bodUserId: app.bodUserId,
            decision: app.decision,
            decidedAt: app.decidedAt
          }).onConflictDoNothing();
        }

        // Seed initial finance actions into Postgres
        for (const fin of memoryFinanceActions) {
          await dbInstance.insert(financeActions).values({
            id: fin.id,
            requestId: fin.requestId,
            financeUserId: fin.financeUserId,
            status: fin.status,
            notes: fin.notes,
            processedAt: fin.processedAt
          }).onConflictDoNothing();
        }
        return;
      } catch (err: any) {
        console.warn('Postgres seed error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    // In-memory store deduplication guard: Ensure no duplicate users by email or ID
    for (const du of defaultUsers) {
      const idx = memoryUsers.findIndex(m => m.id === du.id || m.email.toLowerCase() === du.email.toLowerCase());
      if (idx >= 0) {
        memoryUsers[idx] = {
          ...memoryUsers[idx],
          name: du.name,
          email: du.email,
          role: du.role,
          bodOrder: du.bodOrder,
          position: du.position,
          bankName: du.bankName,
          bankAccountNumber: du.bankAccountNumber,
          bankAccountName: du.bankAccountName
        };
      } else {
        memoryUsers.push({
          ...du,
          createdAt: new Date()
        });
      }
    }
  },

  // Get User By ID
  async getUserById(id: string) {
    if (isPgConnected && dbInstance) {
      try {
        const res = await dbInstance.select().from(users).where(eq(users.id, id));
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres getUserById error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }
    return memoryUsers.find(u => u.id === id) || null;
  },

  // Get User By Email
  async getUserByEmail(email: string) {
    const clean = email.trim().toLowerCase();
    if (isPgConnected && dbInstance) {
      try {
        const res = await dbInstance.select().from(users).where(eq(users.email, clean));
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres getUserByEmail error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }
    return memoryUsers.find(u => u.email.toLowerCase() === clean) || null;
  },

  // Get All Users
  async getAllUsers() {
    if (isPgConnected && dbInstance) {
      try {
        return await dbInstance.select().from(users).orderBy(asc(users.name));
      } catch (err: any) {
        console.warn('Postgres getAllUsers error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }
    return [...memoryUsers].sort((a, b) => a.name.localeCompare(b.name));
  },

  // Create User
  async createUser(userData: { id?: string; name: string; email: string; role: 'karyawan' | 'bod' | 'finance' | 'admin'; bodOrder?: number | null; position?: string | null; bankName?: string | null; bankAccountNumber?: string | null; bankAccountName?: string | null; password?: string | null }) {
    const newId = userData.id || ('usr-' + crypto.randomBytes(6).toString('hex'));
    const cleanEmail = userData.email.trim().toLowerCase();

    if (isPgConnected && dbInstance) {
      try {
        const inserted = await dbInstance.insert(users).values({
          id: newId,
          name: userData.name.trim(),
          email: cleanEmail,
          role: userData.role,
          bodOrder: userData.bodOrder || null,
          position: userData.position ? userData.position.trim() : null,
          bankName: userData.bankName || null,
          bankAccountNumber: userData.bankAccountNumber || null,
          bankAccountName: userData.bankAccountName || null,
          password: userData.password || null,
        }).returning();
        return inserted[0];
      } catch (err: any) {
        console.warn('Postgres createUser error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const user: MemoryUser = {
      id: newId,
      name: userData.name.trim(),
      email: cleanEmail,
      role: userData.role,
      bodOrder: userData.bodOrder || null,
      position: userData.position ? userData.position.trim() : null,
      bankName: userData.bankName || null,
      bankAccountNumber: userData.bankAccountNumber || null,
      bankAccountName: userData.bankAccountName || null,
      password: userData.password || null,
      createdAt: new Date(),
    };
    memoryUsers.push(user);
    return user;
  },

  // Update User
  async updateUser(id: string, updateData: Partial<{ name: string; email: string; role: 'karyawan' | 'bod' | 'finance' | 'admin'; bodOrder: number | null; position: string | null; bankName: string | null; bankAccountNumber: string | null; bankAccountName: string | null; password: string | null }>) {
    if (isPgConnected && dbInstance) {
      try {
        const res = await dbInstance.update(users).set(updateData).where(eq(users.id, id)).returning();
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres updateUser error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const user = memoryUsers.find(u => u.id === id);
    if (!user) return null;
    if (updateData.name !== undefined) user.name = updateData.name;
    if (updateData.email !== undefined) user.email = updateData.email;
    if (updateData.role !== undefined) user.role = updateData.role;
    if (updateData.bodOrder !== undefined) user.bodOrder = updateData.bodOrder;
    if (updateData.position !== undefined) user.position = updateData.position;
    if (updateData.bankName !== undefined) user.bankName = updateData.bankName;
    if (updateData.bankAccountNumber !== undefined) user.bankAccountNumber = updateData.bankAccountNumber;
    if (updateData.bankAccountName !== undefined) user.bankAccountName = updateData.bankAccountName;
    if (updateData.password !== undefined) user.password = updateData.password;
    return user;
  },

  // Save Google OAuth Tokens for User
  async saveUserGoogleTokens(userId: string, tokens: any) {
    const tokenStr = typeof tokens === 'string' ? tokens : JSON.stringify(tokens);
    userGoogleTokens.set(userId, typeof tokens === 'string' ? JSON.parse(tokens) : tokens);

    if (isPgConnected && dbInstance) {
      try {
        await dbInstance.update(users).set({ googleTokens: tokenStr }).where(eq(users.id, userId));
      } catch (err: any) {
        console.warn('Postgres saveUserGoogleTokens error:', err.message);
      }
    }
    const u = memoryUsers.find(m => m.id === userId);
    if (u) {
      (u as any).googleTokens = tokenStr;
    }
  },

  // Get Google OAuth Tokens for User
  async getUserGoogleTokens(userId: string) {
    if (userGoogleTokens.has(userId)) {
      return userGoogleTokens.get(userId);
    }
    if (isPgConnected && dbInstance) {
      try {
        const res = await dbInstance.select({ googleTokens: users.googleTokens }).from(users).where(eq(users.id, userId));
        if (res[0]?.googleTokens) {
          const parsed = JSON.parse(res[0].googleTokens);
          userGoogleTokens.set(userId, parsed);
          return parsed;
        }
      } catch (err: any) {
        console.warn('Postgres getUserGoogleTokens error:', err.message);
      }
    }
    const u = memoryUsers.find(m => m.id === userId);
    if ((u as any)?.googleTokens) {
      try {
        const parsed = JSON.parse((u as any).googleTokens);
        userGoogleTokens.set(userId, parsed);
        return parsed;
      } catch (e) {}
    }
    return null;
  },

  // Delete User
  async deleteUser(id: string) {
    if (isPgConnected && dbInstance) {
      try {
        await dbInstance.delete(approvals).where(eq(approvals.bodUserId, id));
        await dbInstance.delete(financeActions).where(eq(financeActions.financeUserId, id));
        await dbInstance.delete(cashAdvanceRequests).where(eq(cashAdvanceRequests.userId, id));
        const res = await dbInstance.delete(users).where(eq(users.id, id)).returning();
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres deleteUser error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const idx = memoryUsers.findIndex(u => u.id === id);
    if (idx === -1) return null;
    const deleted = memoryUsers.splice(idx, 1)[0];

    for (let i = memoryPersetujuans.length - 1; i >= 0; i--) {
      if (memoryPersetujuans[i].bodUserId === id) memoryPersetujuans.splice(i, 1);
    }
    for (let i = memoryFinanceActions.length - 1; i >= 0; i--) {
      if (memoryFinanceActions[i].financeUserId === id) memoryFinanceActions.splice(i, 1);
    }
    for (let i = memoryRequests.length - 1; i >= 0; i--) {
      if (memoryRequests[i].userId === id) memoryRequests.splice(i, 1);
    }

    return deleted;
  },

  // Get Requests
  async getRequests(user: MemoryUser) {
    if (isPgConnected && dbInstance) {
      try {
        const query = dbInstance
          .select({
            id: cashAdvanceRequests.id,
            requestCode: cashAdvanceRequests.requestCode,
            userId: cashAdvanceRequests.userId,
            userName: users.name,
            userEmail: users.email,
            userPosition: users.position,
            userBankName: users.bankName,
            userBankAccountNumber: users.bankAccountNumber,
            userBankAccountName: users.bankAccountName,
            title: cashAdvanceRequests.title,
            amount: cashAdvanceRequests.amount,
            category: cashAdvanceRequests.category,
            client: cashAdvanceRequests.client,
            description: cashAdvanceRequests.description,
            status: cashAdvanceRequests.status,
            pdfUrl: cashAdvanceRequests.pdfUrl,
            createdAt: cashAdvanceRequests.createdAt,
            updatedAt: cashAdvanceRequests.updatedAt,
          })
          .from(cashAdvanceRequests)
          .leftJoin(users, eq(cashAdvanceRequests.userId, users.id));

        const rawReqs = user.role === 'karyawan'
          ? await query.where(eq(cashAdvanceRequests.userId, user.id)).orderBy(desc(cashAdvanceRequests.createdAt))
          : await query.orderBy(desc(cashAdvanceRequests.createdAt));

        const reqsWithPersetujuans = await Promise.all(
          rawReqs.map(async (r) => {
            const rawApprs = await dbInstance
              .select({
                id: approvals.id,
                bodUserId: approvals.bodUserId,
                bodName: users.name,
                bodOrder: users.bodOrder,
                decision: approvals.decision,
                decidedAt: approvals.decidedAt,
              })
              .from(approvals)
              .leftJoin(users, eq(approvals.bodUserId, users.id))
              .where(eq(approvals.requestId, r.id));

            const deduped = deduplicatePersetujuans(rawApprs);

            // Ensure orders 1, 2, 3 exist
            const summary = [1, 2, 3].map(order => {
              const found = deduped.find(a => a.bodOrder === order);
              return {
                bodOrder: order,
                decision: (found ? found.decision : 'pending') as 'pending' | 'approved' | 'rejected',
                bodName: found ? found.bodName : `BOD ${order}`,
              };
            });

            return {
              ...r,
              approvalsSummary: summary,
            };
          })
        );

        return reqsWithPersetujuans;
      } catch (err: any) {
        console.warn('Postgres getRequests error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    let filtered = [...memoryRequests];
    if (user.role === 'karyawan') {
      filtered = filtered.filter(r => r.userId === user.id);
    }

    const mapped = filtered.map(req => {
      const owner = memoryUsers.find(u => u.id === req.userId);

      const rawApprs = memoryPersetujuans
        .filter(a => a.requestId === req.id)
        .map(a => {
          const bodUser = memoryUsers.find(u => u.id === a.bodUserId);
          return {
            id: a.id,
            requestId: a.requestId,
            bodUserId: a.bodUserId,
            bodName: bodUser ? bodUser.name : 'BOD User',
            bodOrder: bodUser ? bodUser.bodOrder : null,
            decision: a.decision,
            decidedAt: a.decidedAt ? a.decidedAt.toISOString() : null,
          };
        });

      const deduped = deduplicatePersetujuans(rawApprs);

      const summary = [1, 2, 3].map(order => {
        const found = deduped.find(a => a.bodOrder === order);
        return {
          bodOrder: order,
          decision: (found ? found.decision : 'pending') as 'pending' | 'approved' | 'rejected',
          bodName: found ? found.bodName : `BOD ${order}`,
        };
      });

      return {
        ...req,
        userName: owner ? owner.name : 'Unknown User',
        userEmail: owner ? owner.email : '',
        userPosition: owner ? owner.position : '',
        userBankName: owner ? owner.bankName : null,
        userBankAccountNumber: owner ? owner.bankAccountNumber : null,
        userBankAccountName: owner ? owner.bankAccountName : null,
        approvalsSummary: summary,
      };
    });

    return mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // Get Request Details
  async getRequestDetails(reqId: string) {
    if (isPgConnected && dbInstance) {
      try {
        const requestList = await dbInstance
          .select({
            id: cashAdvanceRequests.id,
            requestCode: cashAdvanceRequests.requestCode,
            userId: cashAdvanceRequests.userId,
            userName: users.name,
            userEmail: users.email,
            userPosition: users.position,
            userBankName: users.bankName,
            userBankAccountNumber: users.bankAccountNumber,
            userBankAccountName: users.bankAccountName,
            title: cashAdvanceRequests.title,
            amount: cashAdvanceRequests.amount,
            category: cashAdvanceRequests.category,
            client: cashAdvanceRequests.client,
            description: cashAdvanceRequests.description,
            status: cashAdvanceRequests.status,
            pdfUrl: cashAdvanceRequests.pdfUrl,
            createdAt: cashAdvanceRequests.createdAt,
            updatedAt: cashAdvanceRequests.updatedAt,
          })
          .from(cashAdvanceRequests)
          .leftJoin(users, eq(cashAdvanceRequests.userId, users.id))
          .where(eq(cashAdvanceRequests.id, reqId));

        if (requestList.length === 0) return null;

        const approvalList = await dbInstance
          .select({
            id: approvals.id,
            requestId: approvals.requestId,
            bodUserId: approvals.bodUserId,
            bodName: users.name,
            bodOrder: users.bodOrder,
            decision: approvals.decision,
            decidedAt: approvals.decidedAt,
          })
          .from(approvals)
          .leftJoin(users, eq(approvals.bodUserId, users.id))
          .where(eq(approvals.requestId, reqId))
          .orderBy(asc(users.bodOrder));

        const financeList = await dbInstance
          .select({
            id: financeActions.id,
            requestId: financeActions.requestId,
            financeUserId: financeActions.financeUserId,
            financeName: users.name,
            status: financeActions.status,
            notes: financeActions.notes,
            processedAt: financeActions.processedAt,
          })
          .from(financeActions)
          .leftJoin(users, eq(financeActions.financeUserId, users.id))
          .where(eq(financeActions.requestId, reqId))
          .orderBy(desc(financeActions.processedAt));

        return {
          request: requestList[0],
          approvals: deduplicatePersetujuans(approvalList),
          financeActions: financeList,
        };
      } catch (err: any) {
        console.warn('Postgres getRequestDetails error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const req = memoryRequests.find(r => r.id === reqId);
    if (!req) return null;

    const owner = memoryUsers.find(u => u.id === req.userId);
    const reqDetail = {
      ...req,
      userName: owner ? owner.name : 'Unknown User',
      userEmail: owner ? owner.email : '',
      userPosition: owner ? owner.position : '',
      userBankName: owner ? owner.bankName : null,
      userBankAccountNumber: owner ? owner.bankAccountNumber : null,
      userBankAccountName: owner ? owner.bankAccountName : null,
    };

    const apprs = memoryPersetujuans
      .filter(a => a.requestId === reqId)
      .map(a => {
        const bodUser = memoryUsers.find(u => u.id === a.bodUserId);
        return {
          id: a.id,
          requestId: a.requestId,
          bodUserId: a.bodUserId,
          bodName: bodUser ? bodUser.name : 'BOD User',
          bodOrder: bodUser ? bodUser.bodOrder : null,
          decision: a.decision,
          decidedAt: a.decidedAt ? a.decidedAt.toISOString() : null,
        };
      });

    const finActions = memoryFinanceActions
      .filter(f => f.requestId === reqId)
      .map(f => {
        const finUser = memoryUsers.find(u => u.id === f.financeUserId);
        return {
          id: f.id,
          requestId: f.requestId,
          financeUserId: f.financeUserId,
          financeName: finUser ? finUser.name : 'Finance Staff',
          status: f.status,
          notes: f.notes,
          processedAt: f.processedAt.toISOString(),
        };
      })
      .sort((a, b) => new Date(b.processedAt).getTime() - new Date(a.processedAt).getTime());

    return {
      request: reqDetail,
      approvals: deduplicatePersetujuans(apprs),
      financeActions: finActions,
    };
  },

  // Create Request
  async createRequest(userId: string, data: { title: string; amount: number; category: string; client?: string | null; description: string }) {
    if (isPgConnected && dbInstance) {
      try {
        const reqs = await dbInstance.insert(cashAdvanceRequests).values({
          userId,
          title: data.title,
          amount: data.amount.toString(),
          category: data.category,
          client: data.client || null,
          description: data.description,
        }).returning();

        const createdReq = reqs[0];
        const bodUsers = await dbInstance.select().from(users).where(eq(users.role, 'bod')).orderBy(asc(users.bodOrder));
        for (const bodUser of bodUsers) {
          await dbInstance.insert(approvals).values({
            requestId: createdReq.id,
            bodUserId: bodUser.id,
            decision: 'pending',
          });
        }

        return createdReq;
      } catch (err: any) {
        console.warn('Postgres createRequest error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const newReq: MemoryRequest = {
      id: 'req-' + crypto.randomBytes(6).toString('hex'),
      requestCode: generateRequestCode(data.client),
      userId,
      title: data.title,
      amount: data.amount,
      category: data.category,
      client: data.client || null,
      description: data.description,
      status: 'pending',
      pdfUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    memoryRequests.unshift(newReq);

    const bodUsers = memoryUsers.filter(u => u.role === 'bod').sort((a, b) => (a.bodOrder || 0) - (b.bodOrder || 0));
    for (const bodUser of bodUsers) {
      memoryPersetujuans.push({
        id: 'appr-' + crypto.randomBytes(6).toString('hex'),
        requestId: newReq.id,
        bodUserId: bodUser.id,
        decision: 'pending',
        decidedAt: null,
      });
    }

    return newReq;
  },

  // Update Request
  async updateRequest(reqId: string, userId: string, data: Partial<{ title: string; amount: number; category: string; client: string | null; description: string; status: any }>, isAdmin = false) {
    if (isPgConnected && dbInstance) {
      try {
        const setObj: any = { updatedAt: new Date() };
        if (data.title !== undefined) setObj.title = data.title;
        if (data.amount !== undefined) setObj.amount = data.amount.toString();
        if (data.category !== undefined) setObj.category = data.category;
        if (data.client !== undefined) setObj.client = data.client;
        if (data.description !== undefined) setObj.description = data.description;
        if (data.status !== undefined) setObj.status = data.status;

        const condition = isAdmin
          ? eq(cashAdvanceRequests.id, reqId)
          : and(eq(cashAdvanceRequests.id, reqId), eq(cashAdvanceRequests.userId, userId));

        const res = await dbInstance.update(cashAdvanceRequests).set(setObj).where(condition).returning();
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres updateRequest error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const req = memoryRequests.find(r => r.id === reqId && (isAdmin || r.userId === userId));
    if (!req) return null;

    if (data.title !== undefined) req.title = data.title;
    if (data.amount !== undefined) req.amount = data.amount;
    if (data.category !== undefined) req.category = data.category;
    if (data.client !== undefined) req.client = data.client;
    if (data.description !== undefined) req.description = data.description;
    if (data.status !== undefined) req.status = data.status;
    req.updatedAt = new Date();

    return req;
  },

  // Delete Request
  async deleteRequest(reqId: string, userId: string, isAdmin = false) {
    if (isPgConnected && dbInstance) {
      try {
        const condition = isAdmin
          ? eq(cashAdvanceRequests.id, reqId)
          : and(eq(cashAdvanceRequests.id, reqId), eq(cashAdvanceRequests.userId, userId));

        const res = await dbInstance.delete(cashAdvanceRequests).where(condition).returning();
        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres deleteRequest error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const idx = memoryRequests.findIndex(r => r.id === reqId && (isAdmin || r.userId === userId));
    if (idx === -1) return null;
    const deleted = memoryRequests.splice(idx, 1)[0];

    for (let i = memoryPersetujuans.length - 1; i >= 0; i--) {
      if (memoryPersetujuans[i].requestId === reqId) memoryPersetujuans.splice(i, 1);
    }
    for (let i = memoryFinanceActions.length - 1; i >= 0; i--) {
      if (memoryFinanceActions[i].requestId === reqId) memoryFinanceActions.splice(i, 1);
    }

    return deleted;
  },

  // Get Persetujuans for Request
  async getPersetujuans(reqId: string) {
    if (isPgConnected && dbInstance) {
      try {
        const list = await dbInstance.select().from(approvals).where(eq(approvals.requestId, reqId));
        return deduplicatePersetujuans(list);
      } catch (err: any) {
        console.warn('Postgres getPersetujuans error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }
    return deduplicatePersetujuans(memoryPersetujuans.filter(a => a.requestId === reqId));
  },

  // Submit BOD Persetujuan
  async submitPersetujuan(requestId: string, bodUserId: string, decision: 'approved' | 'rejected') {
    if (isPgConnected && dbInstance) {
      try {
        const userRes = await dbInstance.select().from(users).where(eq(users.id, bodUserId));
        const currentUser = userRes[0];

        // 1. Try finding existing approval for exact bodUserId
        let existing = await dbInstance.select().from(approvals).where(
          and(eq(approvals.requestId, requestId), eq(approvals.bodUserId, bodUserId))
        );

        let targetPersetujuanId: string | null = existing.length > 0 ? existing[0].id : null;

        // 2. If no exact match, try finding pending approval matching bodOrder
        if (!targetPersetujuanId && currentUser && currentUser.bodOrder) {
          const pendingByOrder = await dbInstance
            .select({ id: approvals.id })
            .from(approvals)
            .innerJoin(users, eq(approvals.bodUserId, users.id))
            .where(and(
              eq(approvals.requestId, requestId),
              eq(users.bodOrder, currentUser.bodOrder),
              eq(approvals.decision, 'pending')
            ));
          if (pendingByOrder.length > 0) {
            targetPersetujuanId = pendingByOrder[0].id;
          }
        }

        // 3. If still no match, try finding any pending approval for this request
        if (!targetPersetujuanId) {
          const anyTertunda = await dbInstance
            .select({ id: approvals.id })
            .from(approvals)
            .where(and(
              eq(approvals.requestId, requestId),
              eq(approvals.decision, 'pending')
            ));
          if (anyTertunda.length > 0) {
            targetPersetujuanId = anyTertunda[0].id;
          }
        }

        let appr;
        if (targetPersetujuanId) {
          appr = await dbInstance.update(approvals)
            .set({ bodUserId, decision, decidedAt: new Date() })
            .where(eq(approvals.id, targetPersetujuanId))
            .returning();
        } else {
          appr = await dbInstance.insert(approvals).values({
            requestId,
            bodUserId,
            decision,
            decidedAt: new Date(),
          }).returning();
        }

        const allApprs = await dbInstance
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
          .where(eq(cashAdvanceRequests.id, requestId));

        return appr[0] || null;
      } catch (err: any) {
        console.warn('Postgres submitPersetujuan error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const currentUser = memoryUsers.find(u => u.id === bodUserId);

    let appr = memoryPersetujuans.find(a => a.requestId === requestId && a.bodUserId === bodUserId);

    if (!appr && currentUser && currentUser.bodOrder) {
      appr = memoryPersetujuans.find(a => {
        if (a.requestId !== requestId || a.decision !== 'pending') return false;
        const u = memoryUsers.find(user => user.id === a.bodUserId);
        return u && u.bodOrder === currentUser.bodOrder;
      });
    }

    if (!appr) {
      appr = memoryPersetujuans.find(a => a.requestId === requestId && a.decision === 'pending');
    }

    if (appr) {
      appr.bodUserId = bodUserId;
      appr.decision = decision;
      appr.decidedAt = new Date();
    } else {
      appr = {
        id: 'appr-' + crypto.randomBytes(6).toString('hex'),
        requestId,
        bodUserId,
        decision,
        decidedAt: new Date(),
      };
      memoryPersetujuans.push(appr);
    }

    const req = memoryRequests.find(r => r.id === requestId);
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
    }

    return appr;
  },

  // Submit Finance Action
  async submitFinanceAction(requestId: string, financeUserId: string, status: 'diproses' | 'selesai' | 'ditolak', notes?: string) {
    if (isPgConnected && dbInstance) {
      try {
        const finStatus = status === 'diproses' ? 'proses' : status === 'ditolak' ? 'ditolak' : 'pending';
        await dbInstance.insert(financeActions).values({
          requestId,
          financeUserId,
          status: finStatus,
          notes: notes || null,
        });

        const res = await dbInstance.update(cashAdvanceRequests)
          .set({ status, updatedAt: new Date() })
          .where(eq(cashAdvanceRequests.id, requestId))
          .returning();

        return res[0] || null;
      } catch (err: any) {
        console.warn('Postgres submitFinanceAction error, falling back to memory store:', err.message);
        isPgConnected = false;
      }
    }

    const finAction: MemoryFinanceAction = {
      id: 'fin-' + crypto.randomBytes(6).toString('hex'),
      requestId,
      financeUserId,
      status: status === 'diproses' ? 'proses' : status === 'ditolak' ? 'ditolak' : 'pending',
      notes: notes || null,
      processedAt: new Date(),
    };
    memoryFinanceActions.push(finAction);

    const req = memoryRequests.find(r => r.id === requestId);
    if (req) {
      req.status = status;
      req.updatedAt = new Date();
    }

    return req || null;
  }
};
