/// <reference types="node" />
import { webcrypto } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decryptDraft, encryptDraft, generateDraftKey, type DraftPayload } from './draft-crypto';

afterEach(() => vi.unstubAllGlobals());

describe('encrypted drafts', () => {
  it('encrypts with a non-exportable key and binds the user and mutation ID', async () => {
    vi.stubGlobal('crypto', webcrypto);
    const key = await generateDraftKey();
    const payload: DraftPayload = {
      transaction: {
        type: 'EXPENSE',
        accountId: 'account',
        amount: 1250,
        categoryId: 'category',
        occurredAt: '2026-12-19T10:00:00.000Z',
      },
      createdAt: '2026-12-19T10:00:00.000Z',
      labels: { account: 'Cash', category: 'Food', currency: 'EGP' },
    };
    expect(key.extractable).toBe(false);
    const sealed = await encryptDraft(key, 'user-1', 'mutation-1', payload);
    expect(await decryptDraft(key, 'user-1', 'mutation-1', sealed.iv, sealed.ciphertext)).toEqual(
      payload,
    );
    await expect(
      decryptDraft(key, 'user-2', 'mutation-1', sealed.iv, sealed.ciphertext),
    ).rejects.toThrow();
    await expect(
      decryptDraft(key, 'user-1', 'mutation-2', sealed.iv, sealed.ciphertext),
    ).rejects.toThrow();
    const second = await encryptDraft(key, 'user-1', 'mutation-1', payload);
    expect(second.iv).not.toEqual(sealed.iv);
  });
});
