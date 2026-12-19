import { loadEnv } from '../src/config/env.js';
import { normalizeMobile } from '../src/lib/phone.js';
import { createDatabase } from '../src/lib/prisma.js';

const input = process.argv[2];
const phone = input ? normalizeMobile(input) : null;
if (!phone) {
  console.error('Usage: npm run admin:grant -w server -- <mobile number>, e.g. 01012345678');
  process.exit(1);
}

const db = createDatabase(loadEnv().DATABASE_URL);
const existing = await db.user.findUnique({ where: { phone }, select: { demoExpiresAt: true } });
if (existing?.demoExpiresAt) {
  console.error('Demo accounts cannot be promoted to admin.');
  await db.$disconnect();
  process.exit(1);
}
const user = await db.user.upsert({
  where: { phone },
  update: { role: 'ADMIN' },
  create: { phone, role: 'ADMIN' },
});
await db.$disconnect();
console.log(
  `${phone} is now an admin (user ${user.id}). Sign in with this number to open the admin console.`,
);
