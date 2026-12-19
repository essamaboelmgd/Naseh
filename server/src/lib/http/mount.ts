import { Router, type RequestHandler } from 'express';
import type { OpenAPIRegistry, RouteConfig } from '@asteasolutions/zod-to-openapi';
import { z, type ZodType } from 'zod';
import { errorResponseSchema } from './schemas.js';
import { AppError } from '../errors.js';
import type { AnyEndpoint, AuthContext } from './endpoint.js';
import { currencyWriteKind, needsCurrencyGuard } from './currency-writes.js';

interface Guards {
  authenticate: RequestHandler;
  optionalAuthenticate: RequestHandler;
  requireAdmin: RequestHandler;
  financialRequests: ReturnType<typeof import('../financial-requests.js').financialRequests>;
  currencyWrite: ReturnType<typeof import('../currency-write-guard.js').currencyWriteGuard>;
}

type ZodObjectLike = NonNullable<RouteConfig['request']>['query'];

const toOpenApiPath = (path: string) => path.replace(/:(\w+)/g, '{$1}');

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const financialHeaders = z.object({
  'Idempotency-Key': z
    .string()
    .regex(/^[A-Za-z0-9_-]{16,128}$/)
    .describe('Reuse the same key and payload when retrying an uncertain financial write.'),
});

const currencyRevisionHeader = z
  .string()
  .regex(/^(0|[1-9][0-9]{0,9})$/)
  .describe(
    'Profile currencyRevision observed when the form was opened. Preserve it across token refreshes.',
  );

export function operationId(method: string, fullPath: string) {
  const words = fullPath
    .replace(/^\/v\d+/, '')
    .split(/[/-]/)
    .filter(Boolean)
    .map((part) => (part.startsWith(':') ? `By${capitalize(part.slice(1))}` : capitalize(part)));
  return method + words.join('');
}

function register(registry: OpenAPIRegistry, basePath: string, spec: AnyEndpoint) {
  const success = spec.status ?? 200;
  const currencyKind = currencyWriteKind(basePath, spec);
  const headers = {
    ...(spec.financialMutation ? financialHeaders.shape : {}),
    ...(currencyKind
      ? {
          'Currency-Revision':
            currencyKind === 'profile' ? currencyRevisionHeader.optional() : currencyRevisionHeader,
        }
      : {}),
  };
  const errorContent = { 'application/json': { schema: errorResponseSchema } };
  registry.registerPath({
    method: spec.method,
    path: toOpenApiPath(basePath + spec.path),
    operationId: operationId(spec.method, basePath + spec.path),
    tags: [spec.tag],
    summary: spec.summary,
    security: spec.access === 'public' ? [] : [{ bearer: [] }],
    request: {
      ...(Object.keys(headers).length ? { headers: z.object(headers) } : {}),
      ...(spec.body
        ? { body: { content: { 'application/json': { schema: spec.body as ZodType } } } }
        : {}),
      ...(spec.query ? { query: spec.query as ZodObjectLike } : {}),
      ...(spec.params ? { params: spec.params as ZodObjectLike } : {}),
    },
    responses: {
      [spec.response ? success : 204]: spec.response
        ? {
            description: 'Success',
            content: { 'application/json': { schema: spec.response as ZodType } },
          }
        : { description: 'No content' },
      default: { description: 'Error', content: errorContent },
    },
  });
}

export function mountEndpoints(
  registry: OpenAPIRegistry,
  basePath: string,
  endpoints: readonly AnyEndpoint[],
  guards: Guards,
): Router {
  const router = Router();

  for (const spec of endpoints) {
    register(registry, basePath, spec);

    const pipeline: RequestHandler[] = [];
    if (spec.access === 'public') pipeline.push(guards.optionalAuthenticate);
    if (spec.access !== 'public') pipeline.push(guards.authenticate);
    if (spec.access === 'admin') pipeline.push(guards.requireAdmin);

    pipeline.push(async (req, res) => {
      const run = async (): Promise<unknown> => {
        const result: unknown = await spec.handler({
          req,
          res,
          auth: (res.locals.auth as AuthContext | undefined) ?? null,
          body: spec.body ? (spec.body as ZodType).parse(req.body) : undefined,
          query: spec.query ? (spec.query as ZodType).parse(req.query) : undefined,
          params: spec.params ? (spec.params as ZodType).parse(req.params) : undefined,
        });
        return spec.response ? (spec.response as ZodType).parse(result) : undefined;
      };
      const auth = res.locals.auth as AuthContext | undefined;
      if (auth?.isDemo && ['Family', 'Telegram'].includes(spec.tag)) {
        throw new AppError('FORBIDDEN', 'This integration is unavailable for demo accounts');
      }
      const write = () =>
        spec.financialMutation && auth
          ? guards.financialRequests.execute(req, auth.userId, run)
          : run();
      const result =
        auth && needsCurrencyGuard(basePath, spec, req)
          ? await guards.currencyWrite(
              auth,
              req.get('Currency-Revision'),
              write,
              currencyWriteKind(basePath, spec) === 'profile',
            )
          : await write();

      if (!spec.response) {
        res.status(204).end();
        return;
      }
      res.status(spec.status ?? 200).json(result);
    });

    router[spec.method](spec.path, ...pipeline);
  }

  return router;
}
