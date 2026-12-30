import { describe, expect, it, vi } from 'vitest';
import type { MediaReader } from '../src/modules/media/media-reader.js';
import { useTestApp } from './harness.js';

const readReceipt = vi.fn<MediaReader['readReceipt']>();
const transcribe = vi.fn<MediaReader['transcribe']>();
const reader: MediaReader = { enabled: true, readReceipt, transcribe };
const { http, signIn } = useTestApp({}, { media: reader });

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);

function wav(seconds: number) {
  const byteRate = 32000;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'latin1');
  header.write('WAVE', 8, 'latin1');
  header.writeUInt32LE(byteRate, 28);
  return Buffer.concat([header, Buffer.alloc(seconds * byteRate)]);
}

const receipt = (bytes: Buffer, mime = 'image/jpeg') => ({
  base64: bytes.toString('base64'),
  mime,
});
const reading = {
  merchant: 'Carrefour',
  date: '2026-12-10',
  total: 125050,
  currency: 'EGP',
  items: [{ name: 'Milk', quantity: 2, amount: 6000 }],
  rawText: 'كارفور',
  title: 'سوبرماركت',
  categoryKey: 'groceries',
  confidence: { total: 0.9, date: 0.8, merchant: 0.7 },
};

async function premium() {
  const session = await signIn();
  await http.post('/v1/subscription/trial').set('Authorization', session.bearer).expect(201);
  return session;
}

describe('POST /media/receipt', () => {
  it('requires authentication', async () => {
    await http.post('/v1/media/receipt').send(receipt(jpeg)).expect(401);
  });

  it('returns the preview shape plus the reading extras', async () => {
    const { bearer } = await premium();
    readReceipt.mockResolvedValue(reading);
    const response = await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(jpeg))
      .expect(200);
    expect(response.body).toMatchObject({
      total: { amount: 125050, confidence: 0.9 },
      date: { date: '2026-12-10' },
      merchant: { name: 'Carrefour' },
      currency: { code: 'EGP' },
      items: [{ name: 'Milk', quantity: 2, amount: 6000 }],
      rawText: 'كارفور',
      categoryKey: 'groceries',
    });
    expect(readReceipt.mock.lastCall?.[1]).toBe('image/jpeg');
  });

  it('falls back to the text parser for a total the model missed', async () => {
    const { bearer } = await premium();
    readReceipt.mockResolvedValue({
      ...reading,
      total: null,
      merchant: null,
      rawText: 'Carrefour\nGrand Total 99.50',
    });
    const response = await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(jpeg))
      .expect(200);
    expect(response.body.total.amount).toBe(9950);
  });

  it('rejects bytes that are not the declared image type', async () => {
    const { bearer } = await premium();
    await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(Buffer.from('not an image at all'), 'image/jpeg'))
      .expect(400);
    await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(jpeg, 'image/png'))
      .expect(400);
    await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send({ base64: '###', mime: 'image/jpeg' })
      .expect(400);
  });

  it('rejects images over 6 MB', async () => {
    const { bearer } = await premium();
    const big = Buffer.concat([jpeg, Buffer.alloc(6 * 1024 * 1024)]);
    await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(big))
      .expect(400);
  });

  it('keeps receipt scanning on paid plans only', async () => {
    const { bearer } = await signIn();
    const response = await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(jpeg))
      .expect(402);
    expect(response.body.error.details).toMatchObject({ feature: 'receiptScan' });
  });

  it('answers 503 MEDIA_UNAVAILABLE when the provider fails', async () => {
    const { bearer } = await premium();
    readReceipt.mockRejectedValue(new Error('boom'));
    const response = await http
      .post('/v1/media/receipt')
      .set('Authorization', bearer)
      .send(receipt(jpeg))
      .expect(503);
    expect(response.body.error.code).toBe('MEDIA_UNAVAILABLE');
  });
});

describe('POST /media/voice', () => {
  it('returns the transcript and a suggestion', async () => {
    const { bearer } = await premium();
    transcribe.mockResolvedValue({
      text: 'دفعت خمسين جنيه',
      language: 'ar',
      suggestion: {
        type: 'EXPENSE',
        amount: 5000,
        currency: 'EGP',
        title: 'مواصلات',
        date: null,
        categoryKey: 'transport',
        confidence: 0.9,
      },
    });
    const response = await http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(wav(2), 'audio/wav'))
      .expect(200);
    expect(response.body).toMatchObject({
      transcript: 'دفعت خمسين جنيه',
      language: 'ar',
      suggestion: {
        type: 'EXPENSE',
        total: { amount: 5000 },
        merchant: { name: 'مواصلات' },
        currency: { code: 'EGP' },
        categoryKey: 'transport',
      },
    });
  });

  it('keeps voice reading on Premium', async () => {
    const { bearer } = await signIn();
    const response = await http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(wav(1), 'audio/wav'))
      .expect(402);
    expect(response.body.error.details).toMatchObject({ feature: 'voiceScan' });
  });

  it('rejects recordings longer than 90 seconds and unknown formats', async () => {
    const { bearer } = await signIn();
    const header = Buffer.from(wav(0));
    header.writeUInt32LE(1000, 28);
    await http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(Buffer.concat([header, Buffer.alloc(2_000_000)]), 'audio/wav'))
      .expect(400);
    await http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(Buffer.from('plain text bytes here'), 'audio/wav'))
      .expect(400);
  });

  it('rejects audio over 3 MB', async () => {
    const { bearer } = await signIn();
    await http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(Buffer.concat([wav(0), Buffer.alloc(3 * 1024 * 1024)]), 'audio/wav'))
      .expect(400);
  });
});

describe('without a provider key', () => {
  const off = useTestApp({}, { media: { enabled: false, readReceipt, transcribe } });

  it('answers 503 MEDIA_UNAVAILABLE', async () => {
    const { bearer } = await off.signIn();
    const response = await off.http
      .post('/v1/media/voice')
      .set('Authorization', bearer)
      .send(receipt(wav(1), 'audio/wav'))
      .expect(503);
    expect(response.body.error.code).toBe('MEDIA_UNAVAILABLE');
  });
});
