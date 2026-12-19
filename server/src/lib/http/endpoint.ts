import type { Request, Response } from 'express';
import type { z, ZodType } from 'zod';

export type Access = 'public' | 'user' | 'admin';

export interface AuthContext {
  userId: string;
  role: 'USER' | 'ADMIN';
  authTime: number;
  currency: string | null;
  currencyRevision: number | null;
  isDemo?: boolean;
}

type Infer<T> = T extends ZodType ? z.output<T> : undefined;

export interface EndpointContext<A extends Access, B, Q, P> {
  req: Request;
  res: Response;
  auth: A extends 'public' ? AuthContext | null : AuthContext;
  body: Infer<B>;
  query: Infer<Q>;
  params: Infer<P>;
}

export interface Endpoint<
  A extends Access = Access,
  B extends ZodType | undefined = ZodType | undefined,
  Q extends ZodType | undefined = ZodType | undefined,
  P extends ZodType | undefined = ZodType | undefined,
  R extends ZodType | null = ZodType | null,
> {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  tag: string;
  summary: string;
  access: A;
  body?: B;
  query?: Q;
  params?: P;
  response: R;
  status?: 200 | 201;
  financialMutation?: boolean;
  handler: (
    context: EndpointContext<A, B, Q, P>,
  ) => Promise<R extends ZodType ? z.input<R> : undefined>;
}

export const endpoint = <
  A extends Access,
  B extends ZodType | undefined = undefined,
  Q extends ZodType | undefined = undefined,
  P extends ZodType | undefined = undefined,
  R extends ZodType | null = null,
>(
  spec: Endpoint<A, B, Q, P, R>,
): Endpoint<A, B, Q, P, R> => spec;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous list of endpoints
export type AnyEndpoint = Endpoint<any, any, any, any, any>;
