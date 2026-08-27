import { repo } from './src/db/index.ts';

async function fixDb() {
  const users = await repo.getAllUsers();
  for (const user of users) {
    if (user.role === 'employee' as any) {
      console.log(`Fixing user ${user.email}...`);
      await repo.updateUser(user.id, { role: 'karyawan' });
    }
  }
  console.log("Done");
  process.exit(0);
}

fixDb();
