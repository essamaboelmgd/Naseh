import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_exception.dart';

void main() {
  test('classifies temporary API failures', () {
    for (final status in [0, 408, 429, 500, 502, 503, 504]) {
      expect(ApiException(status, 'UNKNOWN').isTemporary, isTrue);
    }
    for (final status in [400, 401, 403, 422]) {
      expect(ApiException(status, 'UNKNOWN').isTemporary, isFalse);
    }
  });
  test('tells the user how long to wait when rate limited', () {
    expect(
      const ApiException(429, 'RATE_LIMITED', {
        'retryAfterSeconds': 42,
      }).message,
      'استنى 42 ثانية وجرّب تاني.',
    );
  });

  test('includes attempts left for a wrong code', () {
    expect(
      const ApiException(400, 'OTP_INVALID', {'remainingAttempts': 3}).message,
      'الكود غلط. فاضلك 3 محاولات.',
    );
  });

  test('falls back to a generic message for unknown errors', () {
    expect(
      const ApiException(500, 'SOMETHING_NEW').message,
      'حصلت مشكلة. جرّب تاني.',
    );
    expect(errorMessage(StateError('x')), 'حصلت مشكلة. جرّب تاني.');
  });

  test('explains the planning validation reasons in Arabic', () {
    String reason(String value) =>
        ApiException(400, 'VALIDATION_FAILED', {'reason': value}).message;

    expect(reason('CURRENCY_MISMATCH'), 'الحساب ده بعملة تانية.');
    expect(reason('BELOW_PAID'), 'العدد أقل من اللي اتدفع.');
    expect(reason('NOT_ALLOWED'), 'الحقل ده مش للنوع ده.');
  });

  test('flags a plan limit so screens can offer the plans page', () {
    const error = ApiException(402, 'PLAN_LIMIT_REACHED');
    expect(error.isPlanLimit, isTrue);
    expect(error.message, 'وصلت للحد الأقصى في باقتك.');
  });

  test('tells a locked-out user how many minutes to wait', () {
    String locked(int seconds) => ApiException(429, 'SIGN_IN_LOCKED', {
      'retryAfterSeconds': seconds,
    }).message;

    expect(locked(900), 'جرّبت كتير. استنى 15 دقيقة وجرّب تاني.');
    expect(locked(61), 'جرّبت كتير. استنى 2 دقيقة وجرّب تاني.');
    expect(locked(5), 'جرّبت كتير. استنى دقيقة وجرّب تاني.');
    expect(
      const ApiException(429, 'SIGN_IN_LOCKED').message,
      'جرّبت كتير. استنى شوية وجرّب تاني.',
    );
  });

  test('asks for a code when the number must be verified first', () {
    expect(
      const ApiException(403, 'FORBIDDEN', {
        'reason': 'PHONE_OTP_REQUIRED',
      }).message,
      contains('كود'),
    );
  });
}
