import type supertest from 'supertest';

type Http = ReturnType<typeof supertest>;

export interface PriceInput {
  kind: 'GOLD' | 'STOCK' | 'CRYPTO';
  symbol: string;
  price: number;
  name?: string;
  asOf?: string;
}

/** Wrappers for the price admin and the holdings API; amounts are piastres. */
export function markets(http: Http, adminBearer: string, userBearer: string) {
  const admin = (request: supertest.Test) => request.set('Authorization', adminBearer);
  const auth = (request: supertest.Test) => request.set('Authorization', userBearer);

  const setPrices = (...prices: PriceInput[]) =>
    admin(http.put('/v1/admin/prices')).send({ prices });

  async function price(...prices: PriceInput[]) {
    const response = await setPrices(...prices).expect(200);
    return response.body as { prices: unknown[]; alertsTriggered: number };
  }

  const addHolding = (body: Record<string, unknown>) => auth(http.post('/v1/holdings')).send(body);

  async function holding(body: Record<string, unknown>): Promise<Json> {
    const response = await addHolding(body).expect(201);
    return response.body;
  }

  return { admin, auth, setPrices, price, addHolding, holding };
}

export const GOLD_BASE = 456_000;

/** Responses are untyped JSON in tests; assertions say what shape they expect. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped JSON
export type Json = any;
