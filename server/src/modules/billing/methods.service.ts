import type { Database } from '../../lib/prisma.js';
import type { SaveMethodsInput } from './billing.schemas.js';

export function createBillingMethodService(db: Database) {
  const all = () => db.billingMethod.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });

  async function published() {
    const methods = (await all()).filter((method) => method.active);
    return {
      methods: methods.map(({ id, name, account, instructions }) => ({
        id,
        name,
        account,
        instructions,
      })),
    };
  }

  async function list() {
    return {
      methods: (await all()).map(({ sortOrder: _omitted, ...method }) => method),
    };
  }

  /** The form sends the whole list in order; a method left out is removed. */
  async function save(actorId: string, { methods }: SaveMethodsInput) {
    await db.$transaction(async (tx) => {
      const before = await tx.billingMethod.findMany({ orderBy: { sortOrder: 'asc' } });
      await tx.billingMethod.deleteMany({});
      await tx.billingMethod.createMany({
        data: methods.map((method, sortOrder) => ({ ...method, sortOrder })),
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'billingMethods.update',
          details: {
            before: before.map(({ name, account, active }) => ({ name, account, active })),
            after: methods.map(({ name, account, active }) => ({ name, account, active })),
          },
        },
      });
    });
    return list();
  }

  return { published, list, save };
}

export type BillingMethodService = ReturnType<typeof createBillingMethodService>;
