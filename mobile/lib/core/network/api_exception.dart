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
      return 'استنى $retryAfterSeconds ثانية وجرّب تاني.';
    }
    if (code == 'SIGN_IN_LOCKED') return _lockedMessage(retryAfterSeconds);
    if (code == 'OTP_INVALID' && details['remainingAttempts'] is int) {
      return 'الكود غلط. فاضلك ${details['remainingAttempts']} محاولات.';
    }
    final reason = details['reason'];
    if (reason is String && _reasons.containsKey(reason)) {
      return _reasons[reason]!;
    }
    return _messages[code] ?? 'حصلت مشكلة. جرّب تاني.';
  }

  static String _lockedMessage(int? seconds) {
    if (seconds == null) return 'جرّبت كتير. استنى شوية وجرّب تاني.';
    final minutes = (seconds / 60).ceil().clamp(1, 1 << 20);
    final wait = minutes == 1 ? 'دقيقة' : '$minutes دقيقة';
    return 'جرّبت كتير. استنى $wait وجرّب تاني.';
  }

  @override
  String toString() => 'ApiException($status, $code)';

  static const _messages = {
    'NETWORK': 'مفيش اتصال. اتأكد من النت وجرّب تاني.',
    'RATE_LIMITED': 'استنى شوية وجرّب تاني.',
    'SIGN_IN_LOCKED': 'جرّبت كتير. استنى شوية وجرّب تاني.',
    'OTP_INVALID': 'الكود غلط.',
    'TOTP_REQUIRED': 'اكتب رمز تطبيق المصادقة أو رمز الاسترداد.',
    'TOTP_INVALID': 'رمز تطبيق المصادقة أو الاسترداد غير صحيح.',
    'INVALID_CREDENTIALS': 'بيانات الدخول غير صحيحة.',
    'UNAUTHENTICATED': 'بيانات الدخول غير صحيحة أو محتاج تسجّل الدخول تاني.',
    'OTP_EXPIRED': 'الكود خلص وقته. اطلب كود جديد.',
    'OTP_LOCKED': 'جرّبت كتير. اطلب كود جديد.',
    'ACCOUNT_SUSPENDED': 'الحساب ده موقوف. كلّمنا لو فيه حاجة غلط.',
    'VALIDATION_FAILED': 'راجع البيانات اللي كتبتها.',
    'TRIAL_UNAVAILABLE': 'الفترة التجريبية متاحة مرة واحدة بس.',
    'GOOGLE_CONFIGURATION': 'Google مش متظبط على النسخة دي من التطبيق.',
    'GOOGLE_SIGN_IN_FAILED': 'تعذّر الدخول بحساب Google. جرّب تاني.',
    'IDENTITY_LINK_REFRESH_FAILED':
        'تم الربط لكن تعذّر تحديث بيانات الحساب. افتح التطبيق تاني.',
    'PROVIDER_DISABLED': 'الطريقة دي مش متاحة دلوقتي.',
    'WAITLIST_ONLY':
        'ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.',
    'MEDIA_UNAVAILABLE': 'القراءة الذكية مش متاحة دلوقتي. جرّب بعد شوية.',
    'FORBIDDEN': 'مش مسموح لك تعمل كده.',
    'NOT_FOUND': 'ملقيناش اللي بتدوّر عليه.',
    'PLAN_LIMIT_REACHED': 'وصلت للحد الأقصى في باقتك.',
    'CONFLICT': 'العملية دي مش متاحة دلوقتي.',
  };

  static const _reasons = {
    'STALE_CURRENCY':
        'عملة الحساب الأساسية اتغيرت. اقفل التطبيق وافتحه وراجع العملية.',
    'CURRENCY_REVISION_REQUIRED': 'اقفل التطبيق وافتحه قبل تسجيل العملية.',
    'AMOUNT_OUT_OF_RANGE': 'الإجمالي أكبر من الحد اللي نقدر نحسبه بدقة.',
    'NOTE_REQUIRED': 'اكتب الفلوس دي راحت في إيه.',
    'FUTURE_DATE': 'التاريخ ده لسه مجاش.',
    'SAME_ACCOUNT': 'اختار حسابين مختلفين.',
    'ARCHIVED': 'الحساب أو الفئة دي مؤرشفة.',
    'CURRENCY_MISMATCH': 'الحساب ده بعملة تانية.',
    'BELOW_PAID': 'العدد أقل من اللي اتدفع.',
    'NOT_ALLOWED': 'الحقل ده مش للنوع ده.',
    'ABOVE_REMAINING': 'المبلغ أكبر من الباقي.',
    'HAS_DEBTS': 'الشخص ده عليه ديون، امسحها الأول.',
    'SAME_PERSON': 'اختار شخص تاني.',
    'MANAGED_BY_DEBT': 'العملية دي تبع دين، عدّلها من الديون.',
    'ALREADY_MET': 'السعر وصل للرقم ده بالفعل. اختار رقم تاني.',
    'EXCEEDS_HELD': 'مش معاك الكمية دي.',
    'IN_FUTURE': 'التاريخ ده لسه مجاش.',
    'BEFORE_START': 'النهاية لازم تكون بعد البداية.',
    'TOO_LONG': 'الشهادة مدتها أقصاها 20 سنة.',
    'PHONE_OTP_REQUIRED': 'اطلب كود على رقمك الأول عشان تعمل الحساب.',
    'ACCOUNT_EXISTS':
        'الرقم أو الإيميل ده عليه حساب قبل كده. ادخل بكلمة المرور.',
    'EMAIL_NOT_CONFIRMED':
        'الإيميل ده على حساب بكلمة مرور. ادخل بيها الأول، وبعدين اربط جوجل أو الإيميل من الإعدادات.',
    'INVALID': 'راجع الكمية اللي كتبتها.',
  };
}

/// User-facing Arabic text for any error a screen may catch.
String errorMessage(Object error) =>
    error is ApiException ? error.message : 'حصلت مشكلة. جرّب تاني.';
