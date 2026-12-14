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
}
