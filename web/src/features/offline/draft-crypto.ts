import type { CreateTransaction } from '@/lib/api/client';

export type DraftTransaction = CreateTransaction & { occurredAt: string };
export interface DraftPayload {
  transaction: DraftTransaction;
  createdAt: string;
  labels: { account: string; category?: string; destination?: string; currency: string };
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const generateDraftKey = () =>
  crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

const context = (userId: string, mutationId: string) =>
  encoder.encode(JSON.stringify([userId, mutationId]));

export async function encryptDraft(
  key: CryptoKey,
  userId: string,
  mutationId: string,
  payload: DraftPayload,
) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: context(userId, mutationId) },
    key,
    encoder.encode(JSON.stringify(payload)),
  );
  return { iv, ciphertext };
}

export async function decryptDraft(
  key: CryptoKey,
  userId: string,
  mutationId: string,
  iv: Uint8Array<ArrayBuffer>,
  ciphertext: ArrayBuffer,
): Promise<DraftPayload> {
  const data = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: context(userId, mutationId) },
    key,
    ciphertext,
  );
  return JSON.parse(decoder.decode(data)) as DraftPayload;
}
