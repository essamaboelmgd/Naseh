import { GOVERNORATES } from '@/features/waitlist/governorates';

export const ACTION_LABELS: Record<string, string> = {
  'user.update': 'تعديل حالة أو صلاحية مستخدم',
  'user.viewFinance': 'فتح ماليات مستخدم',
  'subscription.grant': 'تفعيل باقة',
  'order.approve': 'تأكيد طلب اشتراك',
  'order.reject': 'رفض طلب اشتراك',
  'order.refund': 'رجوع فلوس اشتراك',
  'order.charge': 'شحن مخصص',
  'plan.create': 'إضافة باقة',
  'plan.update': 'تعديل باقة',
  'plan.deleted': 'مسح باقة',
  'plan.archived': 'إيقاف باقة',
  'promo.create': 'إضافة كود',
  'promo.update': 'تعديل كود',
  'promo.delete': 'مسح كود',
  'offer.create': 'إضافة عرض',
  'offer.update': 'تعديل عرض',
  'offer.delete': 'مسح عرض',
  'billingMethods.update': 'تعديل طرق الدفع',
  'ledger.create': 'إضافة حركة مالية',
  'ledger.update': 'تعديل حركة مالية',
  'ledger.delete': 'مسح حركة مالية',
  'block.create': 'حظر جديد',
  'block.user': 'حظر مستخدم',
  'block.update': 'تعديل سبب حظر',
  'block.delete': 'رفع حظر',
  'broadcast.create': 'إرسال إشعار',
  'prices.set': 'تحديث أسعار',
  'investmentType.create': 'إضافة نوع استثمار',
  'investmentType.update': 'تعديل نوع استثمار',
  'waitlist.delete': 'حذف من قايمة الانتظار',
};

export const STATUS_LABELS = { ACTIVE: 'نشط', SUSPENDED: 'موقوف' } as const;

/** A link tag as the marketer typed it; no tag means the person came on their own. */
export const sourceLabel = (source: string | null) => source ?? 'مباشر';

export const CLIENT_LABELS: Record<string, string> = {
  web: 'الموقع',
  android: 'أندرويد',
  ios: 'آيفون',
};

export const governorateLabel = (governorate: string | null) =>
  governorate === null
    ? 'مش محددة'
    : ((GOVERNORATES as Record<string, string>)[governorate] ?? governorate);
