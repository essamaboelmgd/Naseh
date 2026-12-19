import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { FINANCE } from '@/features/finance/hooks';
import { getTransactionsById, messageFor, unwrap } from '@/lib/api/client';
import { TransactionDetail } from './TransactionDetail';

export function TransactionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: [FINANCE, 'transaction', id],
    queryFn: () => unwrap(getTransactionsById({ path: { id } })),
  });
  if (query.isPending) return <PageSpinner />;
  if (query.isError) return <PageError message={messageFor(query.error)} />;
  return (
    <Card className="mx-auto max-w-xl p-5">
      <TransactionDetail
        transaction={query.data}
        titled
        onClose={() => {
          void navigate('/transactions');
        }}
      />
    </Card>
  );
}
