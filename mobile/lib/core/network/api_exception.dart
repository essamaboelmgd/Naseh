import '../localization/app_language.dart';

class ApiException implements Exception {
  const ApiException(this.status, this.code, [this.details = const {}]);

  const ApiException.network() : this(0, 'NETWORK');

  final int status;
  final String code;
  final Map<String, Object?> details;

  /// No answer from the server itself: no connection, or a gateway in front
  /// of it answering while it restarts.
  bool get isUnreachable =>
      status == 0 || status == 502 || status == 503 || status == 504;

  /// The same request may well succeed later.
  bool get isTemporary =>
      isUnreachable || status == 408 || status == 429 || status >= 500;

  bool get isPlanLimit => code == 'PLAN_LIMIT_REACHED';

  int? get retryAfterSeconds => details['retryAfterSeconds'] as int?;

  String get message {
    if (code == 'RATE_LIMITED' && retryAfterSeconds != null) {
      return tr(
        'استنى $retryAfterSeconds ثانية وجرّب تاني.',
        'Wait $retryAfterSeconds seconds and try again.',
      );
    }
    if (code == 'SIGN_IN_LOCKED') return _lockedMessage(retryAfterSeconds);
    if (code == 'OTP_INVALID' && details['remainingAttempts'] is int) {
      return tr(
        'الكود غلط. فاضلك ${details['remainingAttempts']} محاولات.',
        'That code is incorrect. You have ${details['remainingAttempts']} tries left.',
      );
    }
    final reason = details['reason'];
    if (reason is String && _reasons.containsKey(reason)) {
      return _reasons[reason]!;
    }
    return _messages[code] ??
        tr('حصلت مشكلة. جرّب تاني.', 'Something went wrong. Try again.');
  }

  static String _lockedMessage(int? seconds) {
    if (seconds == null) {
      return tr(
        'جرّبت كتير. استنى شوية وجرّب تاني.',
        'Too many tries. Wait a bit and try again.',
      );
    }
    final minutes = (seconds / 60).ceil().clamp(1, 1 << 20);
    final wait = minutes == 1
        ? tr('دقيقة', 'minute')
        : tr('$minutes دقيقة', '$minutes minutes');
    return tr(
      'جرّبت كتير. استنى $wait وجرّب تاني.',
      'Too many tries. Wait $wait and try again.',
    );
  }

  @override
  String toString() => 'ApiException($status, $code)';

  static Map<String, String> get _messages => {
    'NETWORK': tr(
      'مفيش اتصال. اتأكد من النت وجرّب تاني.',
      'No connection. Check your internet and try again.',
    ),
    'RATE_LIMITED': tr('استنى شوية وجرّب تاني.', 'Wait a bit and try again.'),
    'SIGN_IN_LOCKED': tr(
      'جرّبت كتير. استنى شوية وجرّب تاني.',
      'Too many tries. Wait a bit and try again.',
    ),
    'OTP_INVALID': tr('الكود غلط.', 'That code is incorrect.'),
    'TOTP_REQUIRED': tr(
      'اكتب رمز تطبيق المصادقة أو رمز الاسترداد.',
      'Enter an authenticator app code or a recovery code.',
    ),
    'TOTP_INVALID': tr(
      'رمز تطبيق المصادقة أو الاسترداد غير صحيح.',
      'That authenticator or recovery code is incorrect.',
    ),
    'INVALID_CREDENTIALS': tr(
      'الرقم أو الإيميل أو كلمة المرور غلط.',
      'The number, email or password is wrong.',
    ),
    'UNAUTHENTICATED': tr(
      'جلستك انتهت. سجّل دخولك تاني.',
      'Your session ended. Sign in again.',
    ),
    'OTP_EXPIRED': tr(
      'الكود خلص وقته. اطلب كود جديد.',
      'That code expired. Request a new one.',
    ),
    'OTP_LOCKED': tr(
      'جرّبت كتير. اطلب كود جديد.',
      'Too many tries. Request a new code.',
    ),
    'ACCOUNT_SUSPENDED': tr(
      'الحساب ده موقوف. كلّمنا لو فيه حاجة غلط.',
      'This account is suspended. Contact us if you think this is a mistake.',
    ),
    'BLOCKED': tr(
      'الدخول من هنا مقفول. لو ده غلط، كلّمنا.',
      'Sign-in is blocked here. If this is a mistake, contact us.',
    ),
    'COMING_SOON': tr(
      'الأسهم لسه قريبًا، بندوّر على مصدر أسعار نثق فيه.',
      'Stocks are coming soon, once we have a price source we trust.',
    ),
    'VALIDATION_FAILED': tr(
      'راجع البيانات اللي كتبتها.',
      'Check the details you entered.',
    ),
    'TRIAL_UNAVAILABLE': tr(
      'الفترة التجريبية متاحة مرة واحدة بس.',
      'The trial is only available once.',
    ),
    'GOOGLE_CONFIGURATION': 'Google مش متظبط على النسخة دي من التطبيق.',
    'GOOGLE_SIGN_IN_FAILED': 'تعذّر الدخول بحساب Google. جرّب تاني.',
    'IDENTITY_LINK_REFRESH_FAILED':
        'تم الربط لكن تعذّر تحديث بيانات الحساب. افتح التطبيق تاني.',
    'PROVIDER_DISABLED': tr(
      'الطريقة دي مش متاحة دلوقتي.',
      'This option is unavailable right now.',
    ),
    'WAITLIST_ONLY':
        'ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.',
    'MEDIA_UNAVAILABLE': tr(
      'القراءة الذكية مش متاحة دلوقتي. جرّب بعد شوية.',
      'Smart reading is unavailable right now. Try again later.',
    ),
    'FORBIDDEN': tr('مش مسموح لك تعمل كده.', 'You cannot do that.'),
    'NOT_FOUND': tr(
      'ملقيناش اللي بتدوّر عليه.',
      'We could not find what you were looking for.',
    ),
    'PLAN_LIMIT_REACHED': tr(
      'وصلت للحد الأقصى في باقتك.',
      'You reached your plan limit.',
    ),
    'DRAFT_UNAVAILABLE': tr(
      'العملية دي اترفعت أو بتترفع دلوقتي. لو محتاجة تعديل، عدّلها من صفحة العمليات.',
      'This transaction was uploaded or is uploading now. To change it, edit it on the transactions page.',
    ),
    'PHONE_STORAGE': tr(
      'العملية ماتسجلتش، الموبايل رفض يحفظها. فضّي مساحة وجرّب تاني.',
      'Not recorded: your phone refused to save it. Free up some space and try again.',
    ),
    'CONFLICT': tr(
      'العملية دي مش متاحة دلوقتي.',
      'This action is unavailable right now.',
    ),
  };

  static Map<String, String> get _reasons => {
    'STALE_CURRENCY': tr(
      'عملة الحساب الأساسية اتغيرت. اقفل التطبيق وافتحه وراجع العملية.',
      'The account currency changed. Restart the app and review the transaction.',
    ),
    'CURRENCY_REVISION_REQUIRED': tr(
      'اقفل التطبيق وافتحه قبل تسجيل العملية.',
      'Restart the app before recording the transaction.',
    ),
    'AMOUNT_OUT_OF_RANGE': tr(
      'الإجمالي أكبر من الحد اللي نقدر نحسبه بدقة.',
      'The total is too large to calculate accurately.',
    ),
    'NOTE_REQUIRED': tr(
      'اكتب الفلوس دي راحت في إيه.',
      'Tell us what you spent this money on.',
    ),
    'FUTURE_DATE': tr(
      'التاريخ ده لسه مجاش.',
      'That date has not happened yet.',
    ),
    'SAME_ACCOUNT': tr(
      'اختار حسابين مختلفين.',
      'Choose two different accounts.',
    ),
    'ARCHIVED': tr(
      'الحساب أو الفئة دي مؤرشفة.',
      'This account or category is archived.',
    ),
    'CURRENCY_MISMATCH': tr(
      'الحساب ده بعملة تانية.',
      'This account uses a different currency.',
    ),
    'BELOW_PAID': tr(
      'العدد أقل من اللي اتدفع.',
      'The amount is less than what was paid.',
    ),
    'NOT_ALLOWED': tr(
      'الحقل ده مش للنوع ده.',
      'This field is not available for this type.',
    ),
    'ABOVE_REMAINING': tr(
      'المبلغ أكبر من الباقي.',
      'The amount is more than what remains.',
    ),
    'HAS_DEBTS': tr(
      'الشخص ده عليه ديون، امسحها الأول.',
      'This person has debts. Clear them first.',
    ),
    'SAME_PERSON': tr('اختار شخص تاني.', 'Choose another person.'),
    'MANAGED_BY_DEBT': tr(
      'العملية دي تبع دين، عدّلها من الديون.',
      'This transaction belongs to a debt. Edit it from Debts.',
    ),
    'MANAGED_BY_SPLIT': tr(
      'المصروف ده تبع فاتورة متقسمة. امسح القسمة الأول لو عايز تغيّر المبلغ أو الحساب.',
      'This expense is part of a split bill. Delete the split first to change its amount or account.',
    ),
    'MANAGED_BY_RECURRING': tr(
      'العملية دي دفع التزام. الغي الدفع من صفحة الالتزامات.',
      'This is a bill payment. Undo the payment from the bills page.',
    ),
    'ALREADY_MET': tr(
      'السعر وصل للرقم ده بالفعل. اختار رقم تاني.',
      'The price has already reached this amount. Choose another amount.',
    ),
    'EXCEEDS_HELD': tr('مش معاك الكمية دي.', 'You do not have that amount.'),
    'IN_FUTURE': tr('التاريخ ده لسه مجاش.', 'That date has not happened yet.'),
    'BEFORE_START': tr(
      'النهاية لازم تكون بعد البداية.',
      'The end date must be after the start date.',
    ),
    'TOO_LONG': tr(
      'الشهادة مدتها أقصاها 20 سنة.',
      'A certificate can last up to 20 years.',
    ),
    'PHONE_OTP_REQUIRED': tr(
      'اطلب كود على رقمك الأول عشان تعمل الحساب.',
      'Request a code for your phone number before creating an account.',
    ),
    'ACCOUNT_EXISTS': tr(
      'الرقم أو الإيميل ده عليه حساب قبل كده. ادخل بكلمة المرور.',
      'This phone number or email already has an account. Sign in with your password.',
    ),
    'EMAIL_NOT_CONFIRMED': tr(
      'الإيميل ده على حساب بكلمة مرور. ادخل بيها الأول، وبعدين اربط جوجل أو الإيميل من الإعدادات.',
      'This email belongs to an account with a password. Sign in first, then link Google or email in Settings.',
    ),
    'INVALID': tr('راجع الكمية اللي كتبتها.', 'Check the amount you entered.'),
  };
}

/// User-facing Arabic text for any error a screen may catch.
String errorMessage(Object error) => error is ApiException
    ? error.message
    : tr('حصلت مشكلة. جرّب تاني.', 'Something went wrong. Try again.');
