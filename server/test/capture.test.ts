import { zipSync, strToU8 } from 'fflate';
import { randomBytes } from 'node:crypto';
import { extractStatement } from '../src/modules/capture/statement-extract.js';
import { describe, expect, it, onTestFinished } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, container } = useTestApp();
const candidate = {
  source: 'SMS',
  sender: 'BANK',
  type: 'EXPENSE',
  amount: 12505,
  currency: 'EGP',
  occurredAt: '2026-01-15T10:00:00Z',
  title: 'Market',
};

describe('capture review', () => {
  it('previews a selected SMS without creating a candidate or moving money', async () => {
    const body = {
      sender: 'CIB',
      text: 'Your card was charged EGP 640.50',
      receivedAt: '2026-01-15T10:00:00Z',
    };
    await http.post('/v1/capture/sms/preview').send(body).expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    const result = await f.auth(http.post('/v1/capture/sms/preview')).send(body).expect(200);
    expect(result.body.candidate).toMatchObject({
      source: 'SMS',
      type: 'EXPENSE',
      amount: 64050,
      currency: 'EGP',
      sender: 'CIB',
    });
    expect(await db.captureCandidate.count()).toBe(0);
    expect(await db.transaction.count()).toBe(0);
  });

  it('stages without money movement, deduplicates per user and confirms exactly once concurrently', async () => {
    await http.get('/v1/capture').expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    const accountId = await f.account({ openingBalance: 100000 });
    const categoryId = await f.categoryId('food');
    const stage = () =>
      f.auth(http.post('/v1/capture/import')).send({ items: [candidate, candidate] });
    const result = await stage().expect(200);
    expect(result.body.duplicateCount).toBe(1);
    const id = result.body.items[0].id as string;
    expect((await stage().expect(200)).body.duplicateCount).toBe(2);
    expect(await f.balance(accountId)).toBe(100000);
    const other = await signIn('01112345678');
    const g = finance(http, other.bearer);
    expect(
      (
        await g
          .auth(http.post('/v1/capture/import'))
          .send({ items: [candidate] })
          .expect(200)
      ).body.items,
    ).toHaveLength(1);
    const body = { accountId, categoryId, amount: candidate.amount, type: candidate.type };
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({ ...body, type: 'TRANSFER' })
      .expect(400);
    await g
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send(body)
      .expect(404);
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({ ...body, categoryId: await f.categoryId('salary') })
      .expect(400);
    expect(await f.balance(accountId)).toBe(100000);
    const confirm = () =>
      f
        .auth(http.post('/v1/capture/' + id + '/confirm'))
        .send(body)
        .expect(200);
    const [a, b] = await Promise.all([confirm(), confirm()]);
    expect(a.body.transactionId).toBe(b.body.transactionId);
    expect(a.body.status).toBe('CONFIRMED');
    expect(await db.transaction.count({ where: { userId: session.user.id } })).toBe(1);
    expect(await f.balance(accountId)).toBe(87495);
    await f.auth(http.post('/v1/capture/' + id + '/dismiss')).expect(409);
  });

  it('allows free imports, enforces configured sender quotas, validation and terminal dismissal', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const stage = (items: unknown[]) => f.auth(http.post('/v1/capture/import')).send({ items });
    const accountId = await f.account();
    await stage([{ ...candidate, source: 'RECEIPT', sender: undefined }]).expect(200);
    await stage([{ ...candidate, source: 'STATEMENT', sender: undefined, accountId }]).expect(200);
    await stage([{ ...candidate, amount: 1.5 }]).expect(400);
    const id = (await stage([candidate]).expect(200)).body.items[0].id as string;
    await stage([{ ...candidate, sender: 'OTHER' }]).expect(200);
    const plan = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const limits = plan.limits as Record<string, number | boolean | null>;
    expect(limits.bankSenders).toBeNull();
    await db.plan.update({
      where: { code: 'FREE' },
      data: { limits: { ...limits, bankSenders: 2 } },
    });
    onTestFinished(async () => {
      await db.plan.update({ where: { code: 'FREE' }, data: { limits } });
    });
    await stage([{ ...candidate, sender: 'THIRD' }]).expect(402);
    expect(
      (await f.auth(http.post('/v1/capture/' + id + '/dismiss')).expect(200)).body.status,
    ).toBe('DISMISSED');
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({
        accountId,
        categoryId: await f.categoryId('food'),
        amount: 100,
        type: 'EXPENSE',
      })
      .expect(409);
    expect(await db.transaction.count()).toBe(0);
  });

  it('filters the review queue by source before pagination', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    await f
      .auth(http.post('/v1/capture/import'))
      .send({ items: [candidate, { ...candidate, source: 'VOICE', sender: undefined }] })
      .expect(200);
    const result = await f
      .auth(http.get('/v1/capture'))
      .query({ source: 'VOICE', page: 1, pageSize: 1 })
      .expect(200);
    expect(result.body.total).toBe(1);
    expect(result.body.items[0].source).toBe('VOICE');
  });

  it('maps exact signed CSV amounts, preserves identical rows and rejects invalid imports atomically', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const accountId = await f.account();
    await container.subscriptions.startTrial(session.user.id);
    const csv =
      'date,amount,name\n2026-01-01,-12.05,"Shop, A"\n2026-01-01,-12.05,"Shop, A"\n2026-01-02,0.01,Pay';
    const body = { csv, accountId, currency: 'EGP', columns: { date: 0, amount: 1, title: 2 } };
    const stage = (input: typeof body) => f.auth(http.post('/v1/capture/statement')).send(input);
    const result = await stage(body).expect(200);
    expect(result.body.items.map((row: { amount: number }) => row.amount)).toEqual([1205, 1205, 1]);
    expect(result.body.items.map((row: { type: string }) => row.type)).toEqual([
      'EXPENSE',
      'EXPENSE',
      'INCOME',
    ]);
    expect((await stage(body).expect(200)).body.duplicateCount).toBe(3);
    await stage({ ...body, csv: csv + '\n2026-02-31,1,Invalid' }).expect(400);
    expect(await db.captureCandidate.count()).toBe(3);
    expect(await f.balance(accountId)).toBe(0);
  });
});

const workbookParts = {
  '[Content_Types].xml':
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Statement" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
};

function workbook(sheet: string, extra: Record<string, string> = {}) {
  const parts = {
    ...workbookParts,
    'xl/worksheets/sheet1.xml':
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      sheet +
      '</sheetData></worksheet>',
    ...extra,
  };
  return Buffer.from(
    zipSync(
      Object.fromEntries(Object.entries(parts).map(([name, value]) => [name, strToU8(value)])),
    ),
  ).toString('base64');
}

function pdf(content: string) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + String(Buffer.byteLength(content)) + ' >>\nstream\n' + content + '\nendstream',
  ];
  let output = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output));
    output += String(index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  });
  const xref = Buffer.byteLength(output);
  output += 'xref\n0 6\n0000000000 65535 f \n';
  for (const offset of offsets.slice(1)) output += String(offset).padStart(10, '0') + ' 00000 n \n';
  output += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + String(xref) + '\n%%EOF\n';
  return Buffer.from(output).toString('base64');
}

describe('statement file extraction', () => {
  const url = '/v1/capture/statement/extract';
  const data =
    '<row r="1"><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>Amount</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>2026-01-01</t></is></c><c r="B2"><v>-12.05</v></c></row>';
  it('requires authentication and extracts free-plan rows and PDF text without staging', async () => {
    const body = { format: 'XLSX', base64: workbook(data) };
    await http.post(url).send(body).expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    await f.auth(http.post(url)).send(body).expect(200);
    const largeFile = workbook(data, {
      'padding.xml': '<padding>' + randomBytes(130_000).toString('base64') + '</padding>',
    });
    expect(Buffer.from(largeFile, 'base64').length).toBeGreaterThan(100_000);
    const rows = await f
      .auth(http.post(url))
      .send({ ...body, base64: largeFile })
      .expect(200);
    expect(rows.body).toEqual({
      rows: [
        ['Date', 'Amount'],
        ['2026-01-01', '-12.05'],
      ],
    });
    const text = await f
      .auth(http.post(url))
      .send({ format: 'PDF', base64: pdf('BT /F1 12 Tf 72 700 Td (Statement) Tj ET') })
      .expect(200);
    expect(text.body).toEqual({ text: 'Statement' });
    expect(await db.captureCandidate.count()).toBe(0);
    expect(await db.transaction.count()).toBe(0);
  });

  it('rejects malformed, oversized, scanned and oversized expanded files', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    await container.subscriptions.startTrial(session.user.id);
    const extract = (format: string, base64: string) =>
      f.auth(http.post(url)).send({ format, base64 }).expect(400);
    await extract('CSV', 'AAAA');
    await extract('PDF', '!!!!');
    await extract('PDF', 'AAAA');
    await extract('XLSX', 'AAAA');
    await extract('PDF', workbook(data));
    await extract('XLSX', pdf(''));
    await extract('PDF', Buffer.alloc(4 * 1024 * 1024 + 1).toString('base64'));
    await extract('PDF', 'A'.repeat(6_000_000));
    const scanned = await extract('PDF', pdf(''));
    expect(scanned.body.error.message).toMatch(/scanned PDFs/);
    await extract('XLSX', workbook('<row r="102"><c r="A102"><v>1</v></c></row>'));
    await extract('XLSX', workbook(data, { 'oversize.xml': 'a'.repeat(4 * 1024 * 1024 + 1) }));
  });
  it('limits concurrent workers and releases capacity after success and rejection', async () => {
    const valid = { format: 'XLSX' as const, base64: workbook(data) };
    const failed = { format: 'PDF' as const, base64: 'AAAA' };
    const first = extractStatement(valid);
    const second = extractStatement(failed);
    const results = Promise.allSettled([first, second]);
    await expect(extractStatement(valid)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    expect((await results).map((outcome) => outcome.status)).toEqual(['fulfilled', 'rejected']);
    await expect(extractStatement(valid)).resolves.toMatchObject({ rows: expect.any(Array) });
  });
});

describe('receipt preview', () => {
  it('requires a session and returns suggestions without storing anything', async () => {
    const body = { text: 'CARREFOUR\nDate: 15/01/2026\nTOTAL ٢٢٧٫٢٥' };
    await http.post('/v1/capture/receipt/preview').send(body).expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    const result = await f.auth(http.post('/v1/capture/receipt/preview')).send(body).expect(200);
    expect(result.body.total.amount).toBe(22725);
    expect(result.body.date.date).toBe('2026-01-15');
    expect(result.body.merchant.name).toBe('CARREFOUR');
    expect(result.body.currency.code).toBe('EGP');
    await f.auth(http.post('/v1/capture/receipt/preview')).send({ text: '  ' }).expect(400);
    expect(await db.captureCandidate.count()).toBe(0);
  });
});
