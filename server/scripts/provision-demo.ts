import { randomInt } from 'node:crypto';
import { loadEnv } from '../src/config/env.js';
import { createDatabase } from '../src/lib/prisma.js';
import { defaultCategoriesCreate } from '../src/modules/categories/defaults.js';

const env = loadEnv();
if (!env.DEMO_OTP_CODE) {
  console.error('Set DEMO_OTP_CODE on the server before creating a demo account.');
  process.exit(1);
}
const db = createDatabase(env.DATABASE_URL);
try {
  let created: { phone: string | null; demoExpiresAt: Date | null } | undefined;
  for (let attempt = 0; attempt < 20 && !created; attempt++) {
    const phone = `+2010${String(randomInt(100_000_000)).padStart(8, '0')}`;
    if (await db.user.findUnique({ where: { phone }, select: { id: true } })) continue;
    try {
      created = await db.user.create({
        data: {
          phone,
          name: 'حساب تجريبي',
          role: 'USER',
          demoExpiresAt: new Date(Date.now() + 14 * 24 * 60 * 60_000),
          categories: defaultCategoriesCreate(),
        },
        select: { phone: true, demoExpiresAt: true },
      });
    } catch (error) {
      if (attempt === 19) throw error;
    }
  }
  if (!created) throw new Error('Could not allocate a new demo account');
  console.log(`Demo phone: ${created.phone}; expires: ${created.demoExpiresAt?.toISOString()}`);
} finally {
  await db.$disconnect();
}
