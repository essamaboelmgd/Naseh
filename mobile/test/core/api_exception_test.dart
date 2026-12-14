import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_exception.dart';

void main() {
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
}
