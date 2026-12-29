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
    get label() {
      return say(`يوم ${index + 1}`, `Day ${index + 1}`);
    },
  })),
];
import { say } from '@/lib/i18n/ui-text';
