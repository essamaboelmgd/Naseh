import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { ApiError, messageFor } from '@/lib/api/client';

/** An error note that also points to the plans page when the plan limit is the problem. */
export function MutationError({ error }: { error: unknown }) {
  if (!error) return null;
  const limited = error instanceof ApiError && error.code === 'PLAN_LIMIT_REACHED';
  return (
    <div className="flex flex-col gap-2">
      <ErrorNote message={messageFor(error)} />
      {limited && (
        <Link to="/subscription" className="text-body-strong text-brand-600 hover:underline">
          شوف الخطط
        </Link>
      )}
    </div>
  );
}
