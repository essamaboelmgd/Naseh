import { ApiError, messageFor } from '@/lib/api/client';

export const promoReasons: Record<string, string> = {
  NOT_FOUND: 'الكود ده مش موجود.',
  ENDED: 'الكود ده انتهى أو مش متاح دلوقتي.',
  USED_UP: 'الكود ده وصل لآخر عدد استخدامات.',
  ALREADY_USED: 'إنت استخدمت الكود ده قبل كده.',
  WRONG_PLAN: 'الكود ده لباقة تانية.',
  WRONG_KIND: 'ده كوبون هدية، اكتبه في خانة الكوبون',
  NOT_ELIGIBLE: 'الكود ده مش متاح لحسابك.',
};
export function billingError(error: unknown, tr: (text: string) => string): string | null {
  if (!error) return null;
  if (error instanceof ApiError) {
    if (error.details?.reason === 'OFFER_UNAVAILABLE') return tr('العرض مش متاح دلوقتي.');
    if (error.code === 'VALIDATION_FAILED' && error.details?.field === 'methodId')
      return tr('طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.');
    if (error.code === 'PROMO_INVALID')
      return tr(promoReasons[String(error.details?.reason)] ?? 'الكود مش متاح. راجعه وجرّب تاني.');
    const messages: Record<string, string> = {
      PRICE_CHANGED: 'السعر اتغير. حدّثنا السعر، راجع الإجمالي قبل ما تبعت.',
      ORDER_PENDING: 'عندك طلب مستني المراجعة. راجعه فوق.',
      OFFER_UNAVAILABLE: 'العرض مش متاح دلوقتي.',
      METHOD_UNAVAILABLE: 'طريقة الدفع دي مش متاحة دلوقتي. اختار طريقة تانية.',
    };
    const message = messages[error.code];
    if (message) return tr(message);
  }
  return messageFor(error);
}
