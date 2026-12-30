import { ApiError, messageFor } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';

/** Says what to do when the server refuses to correct recorded money. */
export function correctionError(error: unknown): string {
  if (!(error instanceof ApiError)) return messageFor(error);
  if (error.details?.reason === 'ARCHIVED' && error.details.field === 'goal')
    return say(
      'الهدف مؤرشف. رجّعه الأول قبل تعديل الحركة.',
      'This goal is archived. Restore it before changing the movement.',
    );
  const messages: Record<string, [string, string]> = {
    EXCEEDS_SAVED: [
      'المبلغ ده أكبر من الفلوس المتاحة. قلل المبلغ.',
      'This amount exceeds the available money. Enter a smaller amount.',
    ],
    WITHDRAWN_ALREADY: [
      'جزء من الإيداع اتسحب بالفعل. قلل التعديل أو صحح السحب الأول.',
      'Part of this deposit has already been withdrawn. Reduce the change or correct the withdrawal first.',
    ],
    ARCHIVED: [
      'الحساب مؤرشف. اختار حساب نشط أو سجل الحركة من غير حساب.',
      'This account is archived. Choose an active account or record without an account.',
    ],
    CURRENCY_MISMATCH: [
      'عملة الحساب مختلفة. اختار حساب بنفس العملة.',
      'The account uses another currency. Choose an account in the same currency.',
    ],
    ABOVE_REMAINING: [
      'المبلغ أكبر من باقي الدين. قلل مبلغ السداد.',
      'The amount exceeds the remaining debt. Enter a smaller payment.',
    ],
    BELOW_REFUNDED: [
      'المبلغ أقل من اللي اترد بالفعل. زوّده أو صحح المبلغ المردود الأول.',
      'The amount is below what was refunded. Increase it or correct the refund first.',
    ],
    NOT_EDITABLE: [
      'السداد ده عليه استرداد. صحح الاسترداد الأول قبل تغيير الحساب.',
      'This payment has a refund. Correct the refund before changing its account.',
    ],
    FUTURE_DATE: [
      'التاريخ لسه مجاش. اختار يوم النهارده أو قبله.',
      'This date is in the future. Choose today or an earlier day.',
    ],
    EXCEEDS_HELD: [
      'البيع هيبقى أكبر من الكمية المتاحة. قلل البيع أو صحح صفقة أقدم.',
      'A sale would exceed the quantity held. Reduce the sale or correct an earlier trade.',
    ],
    HISTORY_CORRECTED: [
      'تاريخ الصفقات اتصحح يدويًا. صحح رصيد الأصل بدل تعديل الصفقة دي.',
      'Trade history was corrected manually. Correct the holding balance instead of editing this trade.',
    ],
    AFTER_DISTRIBUTION: [
      'في توزيع قبل التاريخ ده. اختار تاريخ بعد التوزيع أو صحح التوزيع الأول.',
      'A distribution precedes this date. Choose a later date or correct the distribution first.',
    ],
  };
  const reason = error.details?.reason;
  return typeof reason === 'string' && messages[reason]
    ? say(...messages[reason])
    : messageFor(error);
}
