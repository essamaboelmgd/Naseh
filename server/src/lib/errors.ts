export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'OTP_INVALID'
  | 'OTP_EXPIRED'
  | 'OTP_LOCKED'
  | 'TOTP_REQUIRED'
  | 'ACCOUNT_SUSPENDED'
  | 'SIGN_IN_LOCKED'
  | 'PROVIDER_DISABLED'
  | 'WAITLIST_ONLY'
  | 'MEDIA_UNAVAILABLE'
  | 'PLAN_LIMIT_REACHED'
  | 'TRIAL_UNAVAILABLE'
  | 'INTERNAL';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  OTP_INVALID: 400,
  OTP_EXPIRED: 400,
  OTP_LOCKED: 429,
  TOTP_REQUIRED: 401,
  ACCOUNT_SUSPENDED: 403,
  SIGN_IN_LOCKED: 429,
  PROVIDER_DISABLED: 501,
  WAITLIST_ONLY: 403,
  MEDIA_UNAVAILABLE: 503,
  PLAN_LIMIT_REACHED: 402,
  TRIAL_UNAVAILABLE: 409,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = STATUS[code];
  }
}
