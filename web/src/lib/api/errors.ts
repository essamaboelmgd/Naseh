import type { ErrorResponse } from './generated';
import { say } from '@/lib/i18n/ui-text';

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
  return new ApiError(
    status,
    'NETWORK',
    say('تعذّر الاتصال بالخادم', 'Could not connect to the server.'),
  );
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
    throw new ApiError(
      0,
      'NETWORK',
      say('تعذّر الاتصال بالخادم', 'Could not connect to the server.'),
    );
  }
  const status = result.response?.status ?? 0;
  if (result.error !== undefined || !result.response?.ok) throw toApiError(result.error, status);
  return result.data as T;
}

const REASONS: Record<string, () => string> = {
  STALE_CURRENCY: () =>
    say(
      'عملة الحساب الأساسية اتغيرت. حدّث الصفحة وراجع العملية من جديد.',
      'The account currency changed. Refresh the page and review the transaction.',
    ),
  CURRENCY_REVISION_REQUIRED: () =>
    say('حدّث الصفحة قبل تسجيل العملية.', 'Refresh the page before recording this transaction.'),
  AMOUNT_OUT_OF_RANGE: () =>
    say(
      'الإجمالي أكبر من الحد اللي نقدر نحسبه بدقة.',
      'The total is too large to calculate accurately.',
    ),
  NOTE_REQUIRED: () => say('اكتب الفلوس دي راحت في إيه.', 'Enter what this money was spent on.'),
  FUTURE_DATE: () => say('التاريخ ده لسه مجاش.', 'This date is in the future.'),
  SAME_ACCOUNT: () => say('اختار حسابين مختلفين.', 'Choose two different accounts.'),
  ARCHIVED: () => say('الحساب أو الفئة دي مؤرشفة.', 'This account or category is archived.'),
  KIND_MISMATCH: () =>
    say('الفئة دي مش من النوع ده.', 'This category does not match the transaction type.'),
  BELOW_REFUNDED: () =>
    say('المبلغ أقل من اللي اترجع منه.', 'The amount is less than the amount already refunded.'),
  ABOVE_REMAINING: () =>
    say('المبلغ أكبر من اللي فاضل.', 'The amount is greater than the remaining balance.'),
  NOT_EDITABLE: () =>
    say(
      'العملية دي يتعدل فيها الاسم والملاحظة والتاريخ بس.',
      'Only the name, note, and date can be changed for this transaction.',
    ),
  CURRENCY_MISMATCH: () => say('الحساب ده بعملة تانية.', 'This account uses a different currency.'),
  BELOW_PAID: () =>
    say('ده أقل من اللي اتدفع بالفعل.', 'This is less than the amount already paid.'),
  NOT_ALLOWED: () => say('الحقل ده مش للنوع ده.', 'This field is not available for this type.'),
  REQUIRED: () => say('الحقل ده مطلوب.', 'This field is required.'),
  HAS_DEBTS: () =>
    say(
      'الشخص ده لسه عليه ديون. سدّدها الأول أو ادمجه في شخص تاني.',
      'This person still has debts. Settle them first or merge this person into someone else.',
    ),
  SAME_PERSON: () => say('اختار شخص تاني تدمج فيه.', 'Choose a different person to merge into.'),
  MANAGED_BY_DEBT: () =>
    say(
      'العملية دي تابعة لدين. عدّلها أو امسحها من صفحة الدين.',
      'This transaction belongs to a debt. Edit or delete it from the debt page.',
    ),
  MANAGED_BY_SPLIT: () =>
    say(
      'المصروف ده تبع فاتورة متقسمة. امسح القسمة الأول لو عايز تغيّر المبلغ أو الحساب.',
      'This expense is part of a split bill. Delete the split first to change its amount or account.',
    ),
  MANAGED_BY_RECURRING: () =>
    say(
      'العملية دي دفع التزام. الغي الدفع من صفحة الالتزامات.',
      'This is a bill payment. Undo the payment from the bills page.',
    ),
  ONE_ME_REQUIRED: () =>
    say('لازم تكون إنت واحد من المشتركين.', 'You must be one of the participants.'),
  DUPLICATE_KEY: () => say('فيه مشترك مكرر.', 'A participant is listed more than once.'),
  UNKNOWN_PARTICIPANT: () =>
    say(
      'فيه صنف متوزع على حد مش موجود.',
      'An item is assigned to someone who is not in the split.',
    ),
  MISMATCH: () =>
    say('مجموع الأصناف مش مطابق للمبلغ.', 'The item total does not match the amount.'),
  PRECISION: () =>
    say(
      'النسبة تبقى بكسرين عشريين بالكتير.',
      'Use no more than two decimal places for the percentage.',
    ),
  ALREADY_MET: () =>
    say(
      'السعر الحالي وصل للمستهدف بالفعل. اختار سعر تاني.',
      'The current price has already reached this target. Choose another price.',
    ),
  IN_FUTURE: () => say('التاريخ ده لسه مجاش.', 'This date is in the future.'),
  BEFORE_START: () =>
    say(
      'تاريخ الاستحقاق لازم يكون بعد تاريخ البداية.',
      'The due date must be after the start date.',
    ),
  TOO_LONG: () => say('الشهادة مدتها أقصاها 20 سنة.', 'A certificate can last up to 20 years.'),
  EXCEEDS_HELD: () =>
    say('مش معاك كمية بالحجم ده تبيعها.', 'You do not have enough units to sell that amount.'),
  PHONE_OTP_REQUIRED: () =>
    say(
      'اطلب كود على رقمك الأول عشان تعمل الحساب.',
      'Request a code for your phone number before creating an account.',
    ),
  INVALID: () => say('الكمية مش مظبوطة للنوع ده.', 'The quantity is not valid for this type.'),
  ACCOUNT_EXISTS: () =>
    say(
      'الرقم أو الإيميل ده عليه حساب قبل كده. ادخل بكلمة المرور.',
      'This number or email already has an account. Sign in with your password.',
    ),
  PROMO_USED: () =>
    say(
      'فيه ناس استخدمت الكود، فقيمته ثابتة. تقدر تقفله وتعمل واحد جديد.',
      'People already used this code, so its value is fixed. Turn it off and make a new one.',
    ),
  OFFER_USED: () =>
    say('فيه ناس أخدت العرض. اقفله بدل ما تمسحه.', 'People took this offer. Turn it off instead.'),
  EMAIL_NOT_CONFIRMED: () =>
    say(
      'الإيميل ده على حساب بكلمة مرور. ادخل بيها الأول، وبعدين اربط جوجل أو الإيميل من الإعدادات.',
      'This email is on an account with a password. Sign in with it first, then link Google or email in Settings.',
    ),
};

const MESSAGES: Record<string, () => string> = {
  NOT_FOUND: () =>
    say('الحاجة دي مش موجودة. يمكن اتمسحت.', 'This item was not found. It may have been deleted.'),
  CONFLICT: () => say('مينفعش تعمل كده دلوقتي.', 'This cannot be done right now.'),
  PLAN_LIMIT_REACHED: () =>
    say(
      'باقتك الحالية مش بتسمح بده. جرّب بريميوم.',
      'Your current plan does not include this. Try Premium.',
    ),
  NETWORK: () =>
    say(
      'مفيش اتصال. اتأكد من النت وجرّب تاني.',
      'No connection. Check your internet and try again.',
    ),
  RATE_LIMITED: () => say('استنى شوية وجرّب تاني.', 'Wait a moment and try again.'),
  SIGN_IN_LOCKED: () =>
    say('جرّبت كتير. استنى شوية وجرّب تاني.', 'Too many attempts. Wait a moment and try again.'),
  OTP_INVALID: () => say('الكود غلط.', 'The code is incorrect.'),
  OTP_EXPIRED: () =>
    say('الكود خلص وقته. اطلب كود جديد.', 'The code has expired. Request a new one.'),
  OTP_LOCKED: () => say('جرّبت كتير. اطلب كود جديد.', 'Too many attempts. Request a new code.'),
  ACCOUNT_SUSPENDED: () =>
    say(
      'الحساب ده موقوف. كلّمنا لو فيه حاجة غلط.',
      'This account is suspended. Contact us if you think this is a mistake.',
    ),
  BLOCKED: () =>
    say(
      'الدخول من هنا مقفول. لو ده غلط، كلّمنا.',
      'Sign-in is blocked here. If this is a mistake, contact us.',
    ),
  COMING_SOON: () =>
    say(
      'الأسهم لسه قريبًا، بندوّر على مصدر أسعار نثق فيه.',
      'Stocks are coming soon, once we have a price source we trust.',
    ),
  VALIDATION_FAILED: () => say('راجع البيانات اللي كتبتها.', 'Check the details you entered.'),
  TRIAL_UNAVAILABLE: () =>
    say('الفترة التجريبية متاحة مرة واحدة بس.', 'The free trial is available once per account.'),
  WAITLIST_ONLY: () =>
    say(
      'ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.',
      'Naseh is still on a waitlist. Join the list and we will message you when we open.',
    ),
  PROVIDER_DISABLED: () =>
    say('الطريقة دي مش متاحة دلوقتي.', 'This sign-in method is not available right now.'),
  FORBIDDEN: () => say('مش مسموح لك تعمل كده.', 'You are not allowed to do this.'),
  UNAUTHENTICATED: () =>
    say('جلستك انتهت. سجّل دخولك تاني.', 'Your session has ended. Sign in again.'),
  INVALID_CREDENTIALS: () =>
    say('الرقم أو الإيميل أو كلمة المرور غلط.', 'The number, email or password is wrong.'),
};

function lockedMessage(seconds: unknown) {
  if (typeof seconds !== 'number')
    return say(
      'جرّبت كتير. استنى شوية وجرّب تاني.',
      'Too many attempts. Wait a moment and try again.',
    );
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return say(
    `جرّبت كتير. استنى ${minutes === 1 ? 'دقيقة' : `${minutes} دقيقة`} وجرّب تاني.`,
    `Too many attempts. Wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} and try again.`,
  );
}

export function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'RATE_LIMITED' && typeof error.details?.retryAfterSeconds === 'number') {
      const seconds = error.details.retryAfterSeconds;
      return say(
        `استنى ${seconds} ثانية وجرّب تاني.`,
        `Wait ${seconds} ${seconds === 1 ? 'second' : 'seconds'} and try again.`,
      );
    }
    if (error.code === 'SIGN_IN_LOCKED') return lockedMessage(error.details?.retryAfterSeconds);
    const reason =
      typeof error.details?.reason === 'string' ? REASONS[error.details.reason] : undefined;
    if (reason) return reason();
    if (error.code === 'CONFLICT' && typeof error.details?.limit === 'number') {
      return say(
        `وصلت للحد الأقصى: ${error.details.limit} تنبيه.`,
        `You have reached the limit of ${error.details.limit} alerts.`,
      );
    }
    return (
      MESSAGES[error.code]?.() ?? say('حصلت مشكلة. جرّب تاني.', 'Something went wrong. Try again.')
    );
  }
  return say('حصلت مشكلة. جرّب تاني.', 'Something went wrong. Try again.');
}
