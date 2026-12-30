import { describe, expect, it } from 'vitest';
import { DAY, addMs } from '../src/lib/time.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

const quote = (symbol: string, price: bigint, milliPrice: bigint | null, asOf: Date) =>
  db.priceQuote.create({
    data: { kind: 'STOCK', symbol, price, milliPrice, asOf, source: 'egx-feed' },
  });

describe('shares priced in thousandths of a pound', () => {
  it('values the holding, its profit and its change from the exact price', async () => {
    const now = new Date();
    await quote('ARAB', 29n, 28_900n, addMs(now, -DAY));
    await quote('ARAB', 29n, 29_200n, now);
    const { bearer } = await signIn();

    const created = await http
      .post('/v1/holdings')
      .set('Authorization', bearer)
      .send({ kind: 'STOCK', symbol: 'ARAB', quantity: '100000', totalCost: 2_900_000 })
      .expect(201);

    expect(created.body.value).toBe(2_920_000);
    expect(created.body.profit).toBe(20_000);
    const list = await http.get('/v1/prices?kind=STOCK').set('Authorization', bearer).expect(200);
    expect(list.body.prices[0].dayChange.bp).toBe(104);
  });

  it('checks alerts against the exact price', async () => {
    await quote('ARAB', 29n, 29_200n, new Date());
    const { bearer } = await signIn();
    const alert = (direction: string) =>
      http
        .post('/v1/price-alerts')
        .set('Authorization', bearer)
        .send({ kind: 'STOCK', symbol: 'ARAB', direction, target: 29 });

    await alert('BELOW').expect(201);
    await alert('ABOVE').expect(400);
  });

  it('stops offering a share that has not traded for a month, but still values it', async () => {
    await quote('GONE', 500n, null, addMs(new Date(), -31 * DAY));
    const { bearer } = await signIn();

    const list = await http.get('/v1/prices').set('Authorization', bearer).expect(200);
    expect(list.body.prices).toEqual([]);
    const created = await http
      .post('/v1/holdings')
      .set('Authorization', bearer)
      .send({ kind: 'STOCK', symbol: 'GONE', quantity: '10', totalCost: 4_000 })
      .expect(201);
    expect(created.body.value).toBe(5_000);
  });
});
