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

const REASONS: Record<string, string> = {
  STALE_CURRENCY: 'عملة الحساب الأساسية اتغيرت. حدّث الصفحة وراجع العملية من جديد.',
  CURRENCY_REVISION_REQUIRED: 'حدّث الصفحة قبل تسجيل العملية.',
  AMOUNT_OUT_OF_RANGE: 'الإجمالي أكبر من الحد اللي نقدر نحسبه بدقة.',
  NOTE_REQUIRED: 'اكتب الفلوس دي راحت في إيه.',
  FUTURE_DATE: 'التاريخ ده لسه مجاش.',
  SAME_ACCOUNT: 'اختار حسابين مختلفين.',
  ARCHIVED: 'الحساب أو الفئة دي مؤرشفة.',
  KIND_MISMATCH: 'الفئة دي مش من النوع ده.',
  BELOW_REFUNDED: 'المبلغ أقل من اللي اترجع منه.',
  ABOVE_REMAINING: 'المبلغ أكبر من اللي فاضل.',
  NOT_EDITABLE: 'العملية دي يتعدل فيها الاسم والملاحظة والتاريخ بس.',
  CURRENCY_MISMATCH: 'الحساب ده بعملة تانية.',
  BELOW_PAID: 'ده أقل من اللي اتدفع بالفعل.',
  NOT_ALLOWED: 'الحقل ده مش للنوع ده.',
  REQUIRED: 'الحقل ده مطلوب.',
  HAS_DEBTS: 'الشخص ده لسه عليه ديون. سدّدها الأول أو ادمجه في شخص تاني.',
  SAME_PERSON: 'اختار شخص تاني تدمج فيه.',
  MANAGED_BY_DEBT: 'العملية دي تابعة لدين. عدّلها أو امسحها من صفحة الدين.',
  ONE_ME_REQUIRED: 'لازم تكون إنت واحد من المشتركين.',
  DUPLICATE_KEY: 'فيه مشترك مكرر.',
  UNKNOWN_PARTICIPANT: 'فيه صنف متوزع على حد مش موجود.',
  MISMATCH: 'مجموع الأصناف مش مطابق للمبلغ.',
  PRECISION: 'النسبة تبقى بكسرين عشريين بالكتير.',
  ALREADY_MET: 'السعر الحالي وصل للمستهدف بالفعل. اختار سعر تاني.',
  IN_FUTURE: 'التاريخ ده لسه مجاش.',
  BEFORE_START: 'تاريخ الاستحقاق لازم يكون بعد تاريخ البداية.',
  TOO_LONG: 'الشهادة مدتها أقصاها 20 سنة.',
  EXCEEDS_HELD: 'مش معاك كمية بالحجم ده تبيعها.',
  PHONE_OTP_REQUIRED: 'اطلب كود على رقمك الأول عشان تعمل الحساب.',
  INVALID: 'الكمية مش مظبوطة للنوع ده.',
  ACCOUNT_EXISTS: 'الرقم أو الإيميل ده عليه حساب قبل كده. ادخل بكلمة المرور.',
  EMAIL_NOT_CONFIRMED:
    'الإيميل ده على حساب بكلمة مرور. ادخل بيها الأول، وبعدين اربط جوجل أو الإيميل من الإعدادات.',
};

const MESSAGES: Record<string, string> = {
  NOT_FOUND: 'الحاجة دي مش موجودة. يمكن اتمسحت.',
  CONFLICT: 'مينفعش تعمل كده دلوقتي.',
  PLAN_LIMIT_REACHED: 'خطتك الحالية مش بتسمح بده. جرّب بريميوم.',
  NETWORK: 'مفيش اتصال. اتأكد من النت وجرّب تاني.',
  RATE_LIMITED: 'استنى شوية وجرّب تاني.',
  SIGN_IN_LOCKED: 'جرّبت كتير. استنى شوية وجرّب تاني.',
  OTP_INVALID: 'الكود غلط.',
  OTP_EXPIRED: 'الكود خلص وقته. اطلب كود جديد.',
  OTP_LOCKED: 'جرّبت كتير. اطلب كود جديد.',
  ACCOUNT_SUSPENDED: 'الحساب ده موقوف. كلّمنا لو فيه حاجة غلط.',
  VALIDATION_FAILED: 'راجع البيانات اللي كتبتها.',
  TRIAL_UNAVAILABLE: 'الفترة التجريبية متاحة مرة واحدة بس.',
  WAITLIST_ONLY: 'ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.',
  PROVIDER_DISABLED: 'الطريقة دي مش متاحة دلوقتي.',
  FORBIDDEN: 'مش مسموح لك تعمل كده.',
  UNAUTHENTICATED: 'بيانات الدخول غير صحيحة أو الجلسة انتهت.',
};

function lockedMessage(seconds: unknown) {
  if (typeof seconds !== 'number') return 'جرّبت كتير. استنى شوية وجرّب تاني.';
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `جرّبت كتير. استنى ${minutes === 1 ? 'دقيقة' : `${minutes} دقيقة`} وجرّب تاني.`;
}

export function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' && typeof error.details?.retryAfterSeconds === 'number') {
      return `استنى ${error.details.retryAfterSeconds} ثانية وجرّب تاني.`;
    }
    if (error.code === 'SIGN_IN_LOCKED') return lockedMessage(error.details?.retryAfterSeconds);
    const reason =
      typeof error.details?.reason === 'string' ? REASONS[error.details.reason] : undefined;
    if (reason) return reason;
    if (error.code === 'CONFLICT' && typeof error.details?.limit === 'number') {
      return `وصلت للحد الأقصى: ${error.details.limit} تنبيه.`;
    }
    return MESSAGES[error.code] ?? 'حصلت مشكلة. جرّب تاني.';
  }
  return 'حصلت مشكلة. جرّب تاني.';
}
