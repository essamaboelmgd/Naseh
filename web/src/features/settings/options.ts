export const CURRENCIES = [
  { value: 'EGP', label: 'جنيه مصري' },
  { value: 'USD', label: 'دولار أمريكي' },
  { value: 'SAR', label: 'ريال سعودي' },
  { value: 'AED', label: 'درهم إماراتي' },
  { value: 'KWD', label: 'دينار كويتي' },
  { value: 'EUR', label: 'يورو' },
] as const;

export const SALARY_DAYS = [
  { value: '', label: 'مش ثابت' },
  ...Array.from({ length: 31 }, (_, index) => ({
    value: String(index + 1),
    label: `يوم ${index + 1}`,
  })),
];
