import type { ErrorResponse } from './generated';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const isErrorBody = (value: unknown): value is ErrorResponse =>
  typeof value === 'object' && value !== null && 'error' in value;

export function toApiError(body: unknown, status: number): ApiError {
  if (isErrorBody(body))
    return new ApiError(status, body.error.code, body.error.message, body.error.details);
  return new ApiError(status, 'NETWORK', 'تعذّر الاتصال بالخادم');
}

interface Result<T> {
  data?: T;
  error?: unknown;
  response?: Response;
}

export async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  let result: Result<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, 'NETWORK', 'تعذّر الاتصال بالخادم');
  }
  const status = result.response?.status ?? 0;
  if (result.error !== undefined || !result.response?.ok) throw toApiError(result.error, status);
  return result.data as T;
}

const MESSAGES: Record<string, string> = {
  NETWORK: 'مفيش اتصال. اتأكد من النت وجرّب تاني.',
  RATE_LIMITED: 'استنى شوية وجرّب تاني.',
  OTP_INVALID: 'الكود غلط.',
  OTP_EXPIRED: 'الكود خلص وقته. اطلب كود جديد.',
  OTP_LOCKED: 'جرّبت كتير. اطلب كود جديد.',
  ACCOUNT_SUSPENDED: 'الحساب ده موقوف. كلّمنا لو فيه حاجة غلط.',
  VALIDATION_FAILED: 'راجع البيانات اللي كتبتها.',
  TRIAL_UNAVAILABLE: 'الفترة التجريبية متاحة مرة واحدة بس.',
  PROVIDER_DISABLED: 'الطريقة دي مش متاحة دلوقتي.',
  FORBIDDEN: 'مش مسموح لك تعمل كده.',
};

export function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' && typeof error.details?.retryAfterSeconds === 'number') {
      return `استنى ${error.details.retryAfterSeconds} ثانية وجرّب تاني.`;
    }
    return MESSAGES[error.code] ?? 'حصلت مشكلة. جرّب تاني.';
  }
  return 'حصلت مشكلة. جرّب تاني.';
}
