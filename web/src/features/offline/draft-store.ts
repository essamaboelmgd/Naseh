import {
  decryptDraft,
  encryptDraft,
  generateDraftKey,
  type DraftPayload,
  type DraftTransaction,
} from './draft-crypto';

const DATABASE = 'naseh-transaction-drafts';
export const DRAFT_LOGOUT_KEY = 'naseh.drafts.logout';
const PURGE_PENDING = 'naseh.drafts.purge-pending';
const VAULTS = 'vaults';
const DRAFTS = 'drafts';

interface Vault {
  userId: string;
  keyId: string;
  key: CryptoKey;
}
interface StoredDraft {
  userId: string;
  mutationId: string;
  iv: Uint8Array<ArrayBuffer>;
  ciphertext: ArrayBuffer;
  conflict?: boolean;
  attempted?: boolean;
}
export interface Draft extends DraftPayload {
  mutationId: string;
  conflict: boolean;
  attempted: boolean;
}

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error ?? new Error('Draft storage failed'));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !('indexedDB' in window) || !('crypto' in window)) {
      reject(new Error('Encrypted draft storage is unavailable'));
      return;
    }
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => {
      const db = opening.result;
      db.createObjectStore(VAULTS, { keyPath: 'userId' });
      db.createObjectStore(DRAFTS, { keyPath: ['userId', 'mutationId'] }).createIndex(
        'userId',
        'userId',
      );
    };
    opening.onerror = () => reject(opening.error ?? new Error('Draft storage failed'));
    opening.onblocked = () => reject(new Error('Draft storage is blocked'));
    opening.onsuccess = () => {
      opening.result.onversionchange = () => opening.result.close();
      resolve(opening.result);
    };
  });
}

async function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T>,
): Promise<T> {
  const tx = db.transaction([VAULTS, DRAFTS], mode);
  const completed = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Draft storage failed'));
    tx.onerror = () => reject(tx.error ?? new Error('Draft storage failed'));
  });
  void completed.catch(() => undefined);
  try {
    const result = await work(tx);
    await completed;
    return result;
  } catch (error) {
    try {
      tx.abort();
    } catch {
      /* Already completed. */
    }
    await completed.catch(() => undefined);
    throw error;
  }
}

function storageGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* Storage may be disabled. */
  }
}

async function erase(db: IDBDatabase) {
  await transaction(db, 'readwrite', async (tx) => {
    await request(tx.objectStore(VAULTS).clear());
    await request(tx.objectStore(DRAFTS).clear());
  });
}

async function withDatabase<T>(work: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openDatabase();
  try {
    if (storageGet(PURGE_PENDING)) {
      await erase(db);
      storageSet(PURGE_PENDING, null);
    }
    return await work(db);
  } finally {
    db.close();
  }
}

/** Logout clears every browser vault because the browser has a single cookie session. */
export async function clearAllDrafts() {
  storageSet(PURGE_PENDING, 'true');
  storageSet(DRAFT_LOGOUT_KEY, `${Date.now()}-${Math.random()}`);
  if (!('indexedDB' in window)) return;
  const db = await openDatabase();
  try {
    await erase(db);
    storageSet(PURGE_PENDING, null);
  } finally {
    db.close();
  }
}

function assertSessionMarker(marker: string | null) {
  if (storageGet(DRAFT_LOGOUT_KEY) !== marker || storageGet(PURGE_PENDING))
    throw new Error('The session ended before the draft could be saved');
}

async function vaultFor(db: IDBDatabase, userId: string, marker: string | null): Promise<Vault> {
  const existing = await transaction(db, 'readonly', (tx) =>
    request(tx.objectStore(VAULTS).get(userId) as IDBRequest<Vault | undefined>),
  );
  if (existing) return existing;
  const candidate: Vault = { userId, keyId: crypto.randomUUID(), key: await generateDraftKey() };
  return transaction(db, 'readwrite', async (tx) => {
    assertSessionMarker(marker);
    const store = tx.objectStore(VAULTS);
    const current = await request(store.get(userId) as IDBRequest<Vault | undefined>);
    if (current) return current;
    await request(store.put(candidate));
    return candidate;
  });
}

export async function saveDraft(
  userId: string,
  transactionBody: DraftTransaction,
  labels: DraftPayload['labels'],
): Promise<string> {
  const marker = storageGet(DRAFT_LOGOUT_KEY);
  return withDatabase(async (db) => {
    const mutationId = crypto.randomUUID();
    const vault = await vaultFor(db, userId, marker);
    const encrypted = await encryptDraft(vault.key, userId, mutationId, {
      transaction: transactionBody,
      createdAt: new Date().toISOString(),
      labels,
    });
    await transaction(db, 'readwrite', async (tx) => {
      assertSessionMarker(marker);
      const current = await request(
        tx.objectStore(VAULTS).get(userId) as IDBRequest<Vault | undefined>,
      );
      if (current?.keyId !== vault.keyId || storageGet(PURGE_PENDING))
        throw new Error('The session ended before the draft could be saved');
      await request(
        tx.objectStore(DRAFTS).add({ userId, mutationId, ...encrypted } satisfies StoredDraft),
      );
    });
    return mutationId;
  });
}

export async function listDrafts(userId: string): Promise<Draft[]> {
  return withDatabase(async (db) => {
    const { vault, rows } = await transaction(db, 'readonly', async (tx) => ({
      vault: await request(tx.objectStore(VAULTS).get(userId) as IDBRequest<Vault | undefined>),
      rows: await request(
        tx.objectStore(DRAFTS).index('userId').getAll(userId) as IDBRequest<StoredDraft[]>,
      ),
    }));
    if (!vault && rows.length) throw new Error('Draft encryption key is missing');
    if (!vault) return [];
    const drafts = await Promise.all(
      rows.map(async (row) => ({
        ...(await decryptDraft(vault.key, userId, row.mutationId, row.iv, row.ciphertext)),
        mutationId: row.mutationId,
        conflict: row.conflict ?? false,
        attempted: row.attempted ?? false,
      })),
    );
    return drafts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}

export async function removeDraft(userId: string, mutationId: string) {
  await withDatabase((db) =>
    transaction(db, 'readwrite', async (tx) => {
      await request(tx.objectStore(DRAFTS).delete([userId, mutationId]));
    }),
  );
}

export async function markConflict(userId: string, mutationId: string) {
  await withDatabase((db) =>
    transaction(db, 'readwrite', async (tx) => {
      const store = tx.objectStore(DRAFTS);
      const row = await request(
        store.get([userId, mutationId]) as IDBRequest<StoredDraft | undefined>,
      );
      if (row) await request(store.put({ ...row, conflict: true }));
    }),
  );
}

export async function markAttempted(userId: string, mutationId: string) {
  await withDatabase((db) =>
    transaction(db, 'readwrite', async (tx) => {
      const store = tx.objectStore(DRAFTS);
      const row = await request(
        store.get([userId, mutationId]) as IDBRequest<StoredDraft | undefined>,
      );
      if (!row) throw new Error('Draft no longer exists');
      await request(store.put({ ...row, attempted: true }));
    }),
  );
}
