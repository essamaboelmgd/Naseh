import express from 'express';
import supertest from 'supertest';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { beforeEach, describe, expect, it } from 'vitest';
import { errorHandler } from '../src/lib/http/error-handler.js';
import { mountEndpoints } from '../src/lib/http/mount.js';
import { createAuthGuards } from '../src/middleware/authenticate.js';
import { ledgerEndpoints } from '../src/modules/ledger/ledger.routes.js';
import { createLedgerService } from '../src/modules/ledger/ledger.service.js';
import { useTestApp } from './harness.js';

const { db, container, signIn, signInAsAdmin } = useTestApp();
const ledger = createLedgerService({ db });
const app = express();
const registry = new OpenAPIRegistry();
const guards = {
  ...createAuthGuards(db, container.tokens),
  financialRequests: container.financialRequests,
  currencyWrite: container.currencyWrite,
};

app.use(express.json());
app.use('/v1/admin', mountEndpoints(registry, '/v1/admin', ledgerEndpoints(ledger), guards));
app.use(errorHandler(container.logger));
const http = supertest(app);

beforeEach(async () => {
  await db.ledgerEntry.deleteMany();
});

describe('admin ledger', () => {
  it('requires admin access', async () => {
    const user = await signIn();
    const response = await http
      .get('/v1/admin/ledger')
      .set('Authorization', user.bearer)
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('pages entries, converts BigInt values and audits create, edit and delete values', async () => {
    const admin = await signInAsAdmin();
    const created = await http
      .post('/v1/admin/ledger')
      .set('Authorization', admin.bearer)
      .send({
        kind: 'AD_SPEND',
        amount: 45_000,
        day: '2026-06-01',
        utmSource: 'meta',
        utmCampaign: 'summer',
        impressions: 100,
        clicks: 8,
      })
      .expect(201);

    expect(created.body.amount).toBe(45_000);
    expect(typeof created.body.amount).toBe('number');
    expect(created.body.day).toBe('2026-06-01');

    const changed = await http
      .patch(`/v1/admin/ledger/${created.body.id}`)
      .set('Authorization', admin.bearer)
      .send({ amount: 60_000, note: 'Updated spend' })
      .expect(200);
    expect(changed.body.amount).toBe(60_000);

    const page = await http
      .get('/v1/admin/ledger?page=1&pageSize=1&kind=AD_SPEND&from=2026-06-01&to=2026-06-01')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(page.body.meta).toMatchObject({ page: 1, pageSize: 1, total: 1 });
    expect(page.body.items[0].id).toBe(created.body.id);

    const updatedAudit = await db.auditLog.findFirst({ where: { action: 'ledger.update' } });
    expect(updatedAudit?.details).toMatchObject({
      id: created.body.id,
      oldValues: { amount: 45_000, note: null },
      newValues: { amount: 60_000, note: 'Updated spend' },
    });

    await http
      .delete(`/v1/admin/ledger/${created.body.id}`)
      .set('Authorization', admin.bearer)
      .expect(204);

    const deletedAudit = await db.auditLog.findFirst({ where: { action: 'ledger.delete' } });
    expect(deletedAudit?.details).toMatchObject({
      id: created.body.id,
      oldValues: { amount: 60_000, note: 'Updated spend' },
    });
    const createdAudit = await db.auditLog.findFirst({ where: { action: 'ledger.create' } });
    expect(createdAudit?.details).toMatchObject({
      id: created.body.id,
      newValues: { amount: 45_000, kind: 'AD_SPEND' },
    });
  });
});
