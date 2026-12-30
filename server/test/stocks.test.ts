import { describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp({ STOCKS_ENABLED: 'false' });

describe('stocks while they are coming soon', () => {
  it('tells the apps, refuses new ones and keeps the ones people have', async () => {
    const launch = await http.get('/v1/public/launch').expect(200);
    expect(launch.body.stocks).toBe(false);

    const { bearer, user } = await signIn();
    const holding = await http
      .post('/v1/holdings')
      .set('Authorization', bearer)
      .send({ kind: 'STOCK', symbol: 'COMI', quantity: '10', totalCost: 100000 });
    expect(holding.status).toBe(409);
    expect(holding.body.error.code).toBe('COMING_SOON');
    const alert = await http
      .post('/v1/price-alerts')
      .set('Authorization', bearer)
      .send({ kind: 'STOCK', symbol: 'COMI', direction: 'ABOVE', target: 9000 });
    expect(alert.body.error.code).toBe('COMING_SOON');

    await db.holding.create({
      data: {
        userId: user.id,
        kind: 'STOCK',
        symbol: 'COMI',
        quantity: 1000000n,
        costBasis: 1000n,
      },
    });
    const list = await http.get('/v1/holdings').set('Authorization', bearer).expect(200);
    expect(list.body.holdings).toHaveLength(1);
  });
});
