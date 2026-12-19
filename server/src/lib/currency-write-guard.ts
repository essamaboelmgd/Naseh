import { AppError } from './errors.js';
import { lockRow } from './row-lock.js';
import type { transactionScope } from './transaction-scope.js';
import type { AuthContext } from './http/endpoint.js';

/** Check the form revision and signed denomination under the profile lock. */
export function currencyWriteGuard(scope: ReturnType<typeof transactionScope>) {
  return async function execute<T>(
    auth: AuthContext,
    revision: string | undefined,
    work: () => Promise<T>,
    changingProfileCurrency = false,
  ): Promise<T> {
    return scope.run(async (tx) => {
      if (changingProfileCurrency) {
        await tx.$executeRaw`SELECT 1 FROM "User" WHERE "id" = ${auth.userId}::uuid FOR UPDATE`;
      } else {
        await lockRow(tx, 'User', auth.userId);
      }
      const user = await tx.user.findUniqueOrThrow({
        where: { id: auth.userId },
        select: { currency: true, currencyRevision: true },
      });
      if (auth.currency !== user.currency || auth.currencyRevision !== user.currencyRevision) {
        throw new AppError(
          'CONFLICT',
          'Profile currency changed. Refresh your session before writing.',
          {
            reason: 'STALE_CURRENCY',
          },
        );
      }
      if (revision === undefined) {
        throw new AppError('CONFLICT', 'A currency revision from the form is required.', {
          reason: 'CURRENCY_REVISION_REQUIRED',
        });
      }
      if (!/^(0|[1-9][0-9]{0,9})$/.test(revision)) {
        throw new AppError('VALIDATION_FAILED', 'Invalid Currency-Revision header', {
          field: 'Currency-Revision',
        });
      }
      if (revision !== String(user.currencyRevision)) {
        throw new AppError(
          'CONFLICT',
          'The form uses an earlier profile currency. Review the amount.',
          {
            reason: 'STALE_CURRENCY',
          },
        );
      }
      return work();
    });
  };
}
