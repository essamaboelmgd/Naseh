import '../../../core/localization/app_language.dart';
import '../../../core/network/api_exception.dart';

String billingErrorMessage(Object error) {
  if (error is! ApiException) {
    return tr('حصلت مشكلة. جرّب تاني.', 'Something went wrong. Try again.');
  }

  if (error.code == 'PROMO_INVALID') {
    return switch (error.details['reason']) {
      'NOT_FOUND' => tr('الكود ده مش موجود.', 'That code does not exist.'),
      'ENDED' => tr(
        'الكود ده انتهى أو مش متاح دلوقتي.',
        'That code has expired or is unavailable now.',
      ),
      'USED_UP' => tr(
        'الكود وصل لآخر عدد استخدامات.',
        'That code has reached its use limit.',
      ),
      'ALREADY_USED' => tr(
        'إنت استخدمت الكود ده قبل كده.',
        'You already used that code.',
      ),
      'WRONG_PLAN' => tr(
        'الكود ده لباقة تانية.',
        'That code is for a different plan.',
      ),
      'WRONG_KIND' => tr(
        'ده كوبون هدية. اكتبه في خانة كوبون الهدية.',
        'That is a gift code. Enter it in the gift code field.',
      ),
      'NOT_ELIGIBLE' => tr(
        'الكود ده مش متاح لحسابك.',
        'That code is not available for your account.',
      ),
      _ => tr(
        'الكود مش متاح. راجعه وجرّب تاني.',
        'That code is unavailable. Check it and try again.',
      ),
    };
  }

  return switch (error.code) {
    'PRICE_CHANGED' => tr(
      'السعر اتغير. حدّثنا السعر، راجع الإجمالي قبل ما تبعت.',
      'The price changed. We updated it; review the total before sending.',
    ),
    'ORDER_PENDING' => tr(
      'عندك طلب مستني المراجعة. راجعه فوق.',
      'You already have a request waiting for review. Check it above.',
    ),
    'METHOD_UNAVAILABLE' => tr(
      'طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.',
      'That payment method is unavailable now. Choose another one.',
    ),
    'VALIDATION_FAILED' when error.details['field'] == 'methodId' => tr(
      'طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.',
      'That payment method is unavailable now. Choose another one.',
    ),
    'OFFER_UNAVAILABLE' => tr(
      'العرض مش متاح دلوقتي.',
      'This offer is unavailable now.',
    ),
    _ => error.message,
  };
}
