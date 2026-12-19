import { createContext, useContext } from 'react';
import type { Transaction } from '@/lib/api/client';

export type RecordType = 'EXPENSE' | 'INCOME' | 'TRANSFER';

export interface RecordRequest {
  type?: RecordType;
  accountId?: string;
  /** Starts a transfer into this account, e.g. paying off a credit card. */
  toAccountId?: string;
  amount?: number;
  title?: string;
  editing?: Transaction;
}

export const RecordContext = createContext<((request?: RecordRequest) => void) | null>(null);

/** Opens the one "record a transaction" dialog the app shell owns. */
export function useRecord() {
  const open = useContext(RecordContext);
  if (!open) throw new Error('useRecord needs <RecordProvider>');
  return open;
}
