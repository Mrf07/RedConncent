import { repo } from './src/db/index.ts';
import { db } from './src/db/index.ts';
import { users } from './src/db/schema.ts';
import { eq } from 'drizzle-orm';

async function fixDb() {
  if (db) {
    const allUsers = await db.select().from(users);
    for (const user of allUsers) {
      if (user.role === 'employee' as any) {
        console.log(`Fixing postgres user ${user.email}...`);
        await db.update(users).set({ role: 'karyawan' }).where(eq(users.id, user.id));
      }
    }
  } else {
     const allUsers = await repo.getAllUsers();
     console.log(allUsers);
  }
  console.log("Done2");
  process.exit(0);
}

fixDb();
