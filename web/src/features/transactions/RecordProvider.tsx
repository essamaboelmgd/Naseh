import { useCallback, useState, type ReactNode } from 'react';
import { RecordContext, type RecordRequest } from './record-context';
import { TransactionDialog } from './TransactionDialog';

export function RecordProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<RecordRequest | null>(null);
  const [session, setSession] = useState(0);

  const open = useCallback((next: RecordRequest = {}) => {
    setSession((count) => count + 1);
    setRequest(next);
  }, []);

  return (
    <RecordContext value={open}>
      {children}
      <TransactionDialog
        key={session}
        open={request !== null}
        request={request ?? {}}
        onClose={() => {
          setRequest(null);
        }}
      />
    </RecordContext>
  );
}
