import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FINANCE, useFinanceMutation } from '@/features/finance/hooks';
import {
  deleteHoldingsById,
  deletePriceAlertsById,
  getGold,
  getHoldings,
  getHoldingsById,
  getNetWorth,
  getPriceAlerts,
  getPrices,
  getPricesHistory,
  patchHoldingsById,
  patchPriceAlertsById,
  postHoldings,
  postHoldingsByIdBuy,
  postHoldingsByIdSell,
  postPriceAlerts,
  unwrap,
  type CreateHolding,
  type CreatePriceAlert,
  type GetNetWorthData,
  type HoldingTradeInput,
  type UpdateHolding,
  type UpdatePriceAlert,
} from '@/lib/api/client';

export type NetWorthRange = NonNullable<NonNullable<GetNetWorthData['query']>['range']>;

export const useNetWorth = (range: NetWorthRange) =>
  useQuery({
    queryKey: [FINANCE, 'net-worth', range],
    queryFn: () => unwrap(getNetWorth({ query: { range } })),
    placeholderData: keepPreviousData,
  });

export const useGold = () =>
  useQuery({ queryKey: [FINANCE, 'gold'], queryFn: () => unwrap(getGold()) });

/** `kinds` is the API's comma list; left out it returns every open holding. */
export const useHoldings = (kinds?: string) =>
  useQuery({
    queryKey: [FINANCE, 'holdings', kinds ?? 'all'],
    queryFn: () => unwrap(getHoldings(kinds ? { query: { kind: kinds } } : {})),
  });

export const useHolding = (id: string) =>
  useQuery({
    queryKey: [FINANCE, 'holding', id],
    queryFn: () => unwrap(getHoldingsById({ path: { id } })),
  });

export const usePrices = (kind: 'GOLD' | 'STOCK' | 'CRYPTO') =>
  useQuery({
    queryKey: [FINANCE, 'prices', kind],
    queryFn: () => unwrap(getPrices({ query: { kind } })),
    staleTime: 60_000,
  });

export const usePriceHistory = (kind: 'STOCK' | 'CRYPTO', symbol: string | null, days: number) =>
  useQuery({
    queryKey: [FINANCE, 'price-history', kind, symbol, days],
    queryFn: () => unwrap(getPricesHistory({ query: { kind, symbol: symbol ?? '', days } })),
    enabled: Boolean(symbol),
  });

export const usePriceAlerts = () =>
  useQuery({ queryKey: [FINANCE, 'price-alerts'], queryFn: () => unwrap(getPriceAlerts()) });

export const useCreateHolding = () =>
  useFinanceMutation((body: CreateHolding) => unwrap(postHoldings({ body })));

export const useUpdateHolding = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdateHolding }) =>
    unwrap(patchHoldingsById({ path: { id }, body })),
  );

export const useDeleteHolding = () =>
  useFinanceMutation((id: string) => unwrap(deleteHoldingsById({ path: { id } })));

export const useTrade = (type: 'BUY' | 'SELL') =>
  useFinanceMutation(({ id, body }: { id: string; body: HoldingTradeInput }) =>
    unwrap(
      type === 'BUY'
        ? postHoldingsByIdBuy({ path: { id }, body })
        : postHoldingsByIdSell({ path: { id }, body }),
    ),
  );

export const useCreateAlert = () =>
  useFinanceMutation((body: CreatePriceAlert) => unwrap(postPriceAlerts({ body })));

export const useUpdateAlert = () =>
  useFinanceMutation(({ id, body }: { id: string; body: UpdatePriceAlert }) =>
    unwrap(patchPriceAlertsById({ path: { id }, body })),
  );

export const useDeleteAlert = () =>
  useFinanceMutation((id: string) => unwrap(deletePriceAlertsById({ path: { id } })));
