/** Only financial actions that can move money use replay keys. */
export function isFinancialAction(method: string, pathname: string): boolean {
  if (method.toUpperCase() !== 'POST') return false;
  const path = pathname.replace(/^\/v1(?=\/)/, '');
  return [
    /^\/transactions$/,
    /^\/transactions\/[^/]+\/refund$/,
    /^\/debts\/[^/]+\/payments$/,
    /^\/debts\/settle$/,
    /^\/people\/[^/]+\/settle$/,
    /^\/holdings\/[^/]+\/(buy|sell|yields|redeem)$/,
    /^\/holdings\/[^/]+\/yields\/[^/]+\/(correct|void)$/,
    /^\/goals\/[^/]+\/contributions$/,
    /^\/recurring\/[^/]+\/(pay|paid-outside|skip|undo)$/,
    /^\/splits$/,
    /^\/splits\/[^/]+\/participants\/[^/]+\/settle$/,
  ].some((pattern) => pattern.test(path));
}

const prefix = 'naseh.financial-key.';
const pending = new Map<string, string>();
let owner: string | null = null;

export function setFinancialOwner(userId: string | null) {
  owner = userId;
}

async function fingerprint(request: Request) {
  const identity = JSON.stringify([request.url, await request.clone().text()]);
  const subtle = Reflect.get(globalThis.crypto, 'subtle') as SubtleCrypto | undefined;
  if (!subtle) return { identity, persistent: false };
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return { identity: hash, persistent: true };
}

function randomKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

function readKey(identity: string, persistent: boolean) {
  identity = (owner ?? 'session') + '.' + identity;
  let saved: string | null = null;
  try {
    if (persistent && owner) saved = sessionStorage.getItem(prefix + identity);
  } catch {
    /* Storage may be disabled. */
  }
  const key = pending.get(identity) ?? saved ?? randomKey();
  pending.set(identity, key);
  try {
    if (persistent && owner) sessionStorage.setItem(prefix + identity, key);
  } catch {
    /* Keep the key in memory. */
  }
  return key;
}

function complete(identity: string, key: string, persistent: boolean) {
  identity = (owner ?? 'session') + '.' + identity;
  if (pending.get(identity) !== key) return;
  pending.delete(identity);
  try {
    if (persistent && sessionStorage.getItem(prefix + identity) === key)
      sessionStorage.removeItem(prefix + identity);
  } catch {
    /* Storage may be disabled. */
  }
}

export function clearFinancialKeys() {
  pending.clear();
  owner = null;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    /* Storage may be disabled. */
  }
}

export async function withFinancialKey(
  request: Request,
  send: (request: Request) => Promise<Response>,
): Promise<Response> {
  if (
    !isFinancialAction(request.method, new URL(request.url).pathname) ||
    request.headers.has('Idempotency-Key')
  )
    return send(request);
  const { identity, persistent } = await fingerprint(request);
  const key = readKey(identity, persistent);
  request.headers.set('Idempotency-Key', key);
  const response = await send(request);
  // A truncated response is also an uncertain outcome.
  if (response.ok) await response.clone().arrayBuffer();
  if (
    response.ok ||
    (response.status >= 400 &&
      response.status < 500 &&
      ![401, 403, 408, 429].includes(response.status))
  )
    complete(identity, key, persistent);
  return response;
}
