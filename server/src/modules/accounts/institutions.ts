import type { CategoryTone } from '../categories/defaults.js';

interface Institution {
  code: string;
  name: string;
  kind: 'BANK' | 'WALLET';
  tone: CategoryTone;
  currency?: string;
}

export const INSTITUTIONS = [
  { code: 'nbe', name: 'البنك الأهلي', kind: 'BANK', tone: 'green' },
  { code: 'banque_misr', name: 'بنك مصر', kind: 'BANK', tone: 'red' },
  { code: 'cib', name: 'CIB', kind: 'BANK', tone: 'blue' },
  { code: 'qnb', name: 'QNB', kind: 'BANK', tone: 'violet' },
  { code: 'alex_bank', name: 'بنك الإسكندرية', kind: 'BANK', tone: 'red' },
  { code: 'banque_du_caire', name: 'بنك القاهرة', kind: 'BANK', tone: 'blue' },
  { code: 'aaib', name: 'البنك العربي الأفريقي', kind: 'BANK', tone: 'teal' },
  { code: 'hsbc', name: 'HSBC', kind: 'BANK', tone: 'red' },
  { code: 'adib', name: 'مصرف أبوظبي الإسلامي', kind: 'BANK', tone: 'teal' },
  { code: 'faisal', name: 'بنك فيصل', kind: 'BANK', tone: 'amber' },
  { code: 'emirates_nbd', name: 'الإمارات دبي الوطني', kind: 'BANK', tone: 'blue' },
  { code: 'egypt_post', name: 'البريد المصري', kind: 'BANK', tone: 'amber' },
  { code: 'instapay', name: 'إنستاباي', kind: 'WALLET', tone: 'violet' },
  { code: 'vodafone_cash', name: 'فودافون كاش', kind: 'WALLET', tone: 'red' },
  { code: 'etisalat_cash', name: 'e& كاش', kind: 'WALLET', tone: 'green' },
  { code: 'orange_cash', name: 'أورانج كاش', kind: 'WALLET', tone: 'orange' },
  { code: 'we_pay', name: 'WE Pay', kind: 'WALLET', tone: 'violet' },
  { code: 'fawry', name: 'فوري', kind: 'WALLET', tone: 'amber' },
  { code: 'telda', name: 'تلدا', kind: 'WALLET', tone: 'gray' },
  { code: 'valu', name: 'ڤاليو', kind: 'WALLET', tone: 'teal' },
  { code: 'payoneer', name: 'Payoneer', kind: 'WALLET', tone: 'orange', currency: 'USD' },
  { code: 'paypal', name: 'PayPal', kind: 'WALLET', tone: 'blue', currency: 'USD' },
  { code: 'wise', name: 'Wise', kind: 'WALLET', tone: 'green', currency: 'USD' },
] as const satisfies readonly Institution[];

export type InstitutionCode = (typeof INSTITUTIONS)[number]['code'];

export const INSTITUTION_CODES = INSTITUTIONS.map((entry) => entry.code) as [
  InstitutionCode,
  ...InstitutionCode[],
];
