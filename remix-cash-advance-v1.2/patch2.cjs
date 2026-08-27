const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const target = `      const results = await withAuth(user.id, user.role, async (tx) => {
        return tx.select().from(cashAdvanceRequests).orderBy(desc(cashAdvanceRequests.createdAt));
      });`;
const replacement = `      const results = await withAuth(user.id, user.role, async (tx) => {
        if (user.role === 'karyawan') {
          return tx.select().from(cashAdvanceRequests).where(eq(cashAdvanceRequests.userId, user.id)).orderBy(desc(cashAdvanceRequests.createdAt));
        }
        return tx.select().from(cashAdvanceRequests).orderBy(desc(cashAdvanceRequests.createdAt));
      });`;

content = content.replace(target, replacement);
fs.writeFileSync('server.ts', content);
