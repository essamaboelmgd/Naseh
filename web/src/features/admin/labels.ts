export const ACTION_LABELS: Record<string, string> = {
  'user.update': 'تعديل مستخدم',
  'subscription.grant': 'تفعيل خطة',
  'plan.update': 'تعديل خطة',
  'prices.set': 'تحديث أسعار',
  'investmentType.create': 'إضافة نوع استثمار',
  'investmentType.update': 'تعديل نوع استثمار',
  'waitlist.delete': 'حذف من قايمة الانتظار',
};

export const STATUS_LABELS = { ACTIVE: 'نشط', SUSPENDED: 'موقوف' } as const;
