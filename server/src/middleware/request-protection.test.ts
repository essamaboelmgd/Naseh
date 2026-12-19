import express from 'express';
import pino from 'pino';
import request from 'supertest';
import { describe, it } from 'vitest';
import { requestProtection } from './request-protection.js';

function appWith(mode: 'monitor' | 'block') {
  const app = express();
  app.use(express.json());
  app.use(requestProtection(mode, ['https://app.example'], pino({ level: 'silent' })));
  app.post('/test', (_req, res) => res.json({ ok: true }));
  return app;
}

describe('request protection', () => {
  it('allows ordinary Arabic input in block mode', async () => {
    await request(appWith('block')).post('/test').send({ name: 'حساب البيت' }).expect(200);
  });

  it('blocks NoSQL operators only in block mode', async () => {
    const body = { password: { $ne: '' } };
    await request(appWith('monitor')).post('/test').send(body).expect(200);
    await request(appWith('block')).post('/test').send(body).expect(403);
  });
});
