import { unwrap } from '@/lib/api/client';
import { client } from '@/lib/api/generated/client.gen';

export interface TransactionProposal {
  type: 'EXPENSE' | 'INCOME';
  accountId: string;
  categoryId: string;
  amount: number;
  currency: string;
  title: string;
  occurredAt: string;
}

export interface AssistantAction {
  id: string;
  status: 'PENDING' | 'CONFIRMED' | 'UNDONE';
  transaction: TransactionProposal;
  transactionId: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface AssistantAnswer {
  reply: string;
  action: AssistantAction | null;
}

export interface AssistantContext {
  enabled: boolean;
  currency: string;
  period: { start: string; end: string };
  income: number;
  spending: number;
  safeToSpend: {
    availableToday: number;
    dailyAllowance: number;
    status: 'OK' | 'TODAY_USED' | 'OVER' | 'NO_INCOME';
  };
}

export interface AssistantHistoryItem {
  id: string;
  message: string;
  reply: string;
  createdAt: string;
  action: AssistantAction | null;
}

const security = [{ scheme: 'bearer' as const, type: 'http' as const }];

export const assistantApi = {
  context: () =>
    unwrap(client.get<{ 200: AssistantContext }>({ url: '/v1/assistant/context', security })),
  history: () =>
    unwrap(
      client.get<{ 200: { items: AssistantHistoryItem[] } }>({
        url: '/v1/assistant/history',
        security,
      }),
    ),
  clearHistory: async () => {
    await unwrap(client.delete({ url: '/v1/assistant/history', security }));
  },
  ask: (message: string, remember: boolean, history: { message: string; reply: string }[] = []) =>
    unwrap(
      client.post<{ 200: AssistantAnswer }>({
        url: '/v1/assistant/ask',
        security,
        body: { message, consent: true, remember, history },
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  confirm: (id: string) =>
    unwrap(
      client.post<{ 200: AssistantAction }>({
        url: '/v1/assistant/{id}/confirm',
        path: { id },
        security,
      }),
    ),
  undo: (id: string) =>
    unwrap(
      client.post<{ 200: AssistantAction }>({
        url: '/v1/assistant/{id}/undo',
        path: { id },
        security,
      }),
    ),
};
