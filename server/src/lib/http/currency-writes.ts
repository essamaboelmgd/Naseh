import type { Request } from 'express';
import type { AnyEndpoint } from './endpoint.js';

// Keep this list limited to database-backed financial writes. In particular,
// assistant requests and statement extraction can call external services.
export function currencyWriteKind(
  basePath: string,
  spec: AnyEndpoint,
): 'always' | 'profile' | null {
  if (spec.access !== 'user' || spec.method === 'get') return null;
  const path = (basePath + spec.path).replace(/^\/v1(?=\/|$)/, '');
  if (path === '/me' || path === '/me/onboarding') {
    return spec.method === 'delete' ? null : 'profile';
  }
  if (path.startsWith('/assistant/'))
    return /^\/assistant\/:id\/(confirm|undo)$/.test(path) ? 'always' : null;
  if (path.startsWith('/capture/')) {
    return ['/capture/import', '/capture/statement', '/capture/:id/confirm'].includes(path)
      ? 'always'
      : null;
  }
  if (path === '/splits/preview' || path === '/splits/:id/token' || path === '/tasks/:id/reminder')
    return null;
  return /^\/(accounts|transactions|sync\/transactions|budgets|goals|debts|people|splits|recurring|holdings|plan|tasks|price-alerts)(\/|$)/.test(
    path,
  )
    ? 'always'
    : null;
}

export function needsCurrencyGuard(basePath: string, spec: AnyEndpoint, req: Request) {
  const kind = currencyWriteKind(basePath, spec);
  return (
    kind === 'always' ||
    (kind === 'profile' &&
      req.body !== null &&
      typeof req.body === 'object' &&
      'currency' in req.body)
  );
}
