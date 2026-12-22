import { MAX_AMOUNT } from '../../lib/money.js';

export interface ReceiptSuggestion {
  total: { amount: number; confidence: number } | null;
  date: { date: string; confidence: number } | null;
  merchant: { name: string; confidence: number } | null;
  currency: { code: string; confidence: number };
}

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const EASTERN_INDIC = '۰۱۲۳۴۵۶۷۸۹';

/** Folds Arabic and Persian digits, separators and invisible marks into plain ASCII text. */
export function normalizeReceiptText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[٠-٩۰-۹]/g, (digit) => {
      const index = ARABIC_INDIC.indexOf(digit);
      return String(index >= 0 ? index : EASTERN_INDIC.indexOf(digit));
    })
    .replace(/[٬،]/g, ',')
    .replace(/٫/g, '.')
    .replace(/\u200e|\u200f|[\u202a-\u202e]|[\u2066-\u2069]|\u0640|[\u064b-\u065f]/g, '')
    .replace(/[ \t]+|\u00a0+/g, ' ');
}

const NUMBER = /\d{1,3}(?:[,.]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d)/g;

/** Converts "1,250.50", "1.250,50", "1,250", "12,5" or "99" to piastres. */
export function parseMoneyToken(token: string): number | null {
  const lastDot = token.lastIndexOf('.');
  const lastComma = token.lastIndexOf(',');
  const last = Math.max(lastDot, lastComma);
  let whole = token;
  let fraction = '';
  if (last >= 0) {
    const tail = token.slice(last + 1);
    const separators = (token.match(/[.,]/g) ?? []).length;
    const mixed = lastDot >= 0 && lastComma >= 0;
    const decimal = mixed || (separators === 1 && tail.length <= 2);
    if (decimal) {
      whole = token.slice(0, last);
      fraction = tail;
    }
  }
  const digits = whole.replace(/[.,]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const piastres = Number(digits) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(piastres) || piastres <= 0 || piastres > MAX_AMOUNT) return null;
  return piastres;
}

function amountsIn(line: string): number[] {
  const withoutDates = line.replace(/\d{1,4}[/\-.]\d{1,2}[/\-.]\d{1,4}/g, ' ');
  return [...withoutDates.matchAll(NUMBER)]
    .map((match) => parseMoneyToken(match[0]))
    .filter((value): value is number => value !== null);
}

const TOTAL_STRONG =
  /grand\s*total|net\s*(?:total|amount|payable)|total\s*due|amount\s*due|balance\s*due|amount\s*payable|الصافي|صافي|المطلوب|المستحق|الاجمالي\s*النهائي|اجمالي\s*الفاتورة|إجمالي\s*الفاتورة|إجمالى\s*الفاتورة/i;
const TOTAL_PLAIN = /\btotal\b|الاجمالي|الإجمالي|اجمالي|إجمالي|إجمالى|اجمالى|المجموع|مجموع/i;
const SUBTOTAL = /sub\s*-?\s*total|المجموع\s*الفرعي|اجمالي\s*قبل|إجمالي\s*قبل/i;
const NOT_TOTAL =
  /\bvat\b|\btax\b|ضريبة|ضريبه|القيمة\s*المضافة|discount|خصم|\bchange\b|الباقي|المتبقي|الفكة|\bcash\b|نقد|مدفوع|\bpaid\b|tender|items?\b|\bqty\b|quantity|عدد|كمية|أصناف|اصناف|بنود|points|نقاط/i;
const AFTER_TAX = /after|incl|شامل|بعد/i;

interface Candidate {
  amount: number;
  tier: number;
}

function totalCandidates(lines: string[]): Candidate[] {
  const found: Candidate[] = [];
  lines.forEach((line, index) => {
    const tier = SUBTOTAL.test(line)
      ? 1
      : TOTAL_STRONG.test(line)
        ? 3
        : TOTAL_PLAIN.test(line)
          ? 2
          : 0;
    if (tier === 0) return;
    if (NOT_TOTAL.test(line) && !(AFTER_TAX.test(line) && !/items?\b|عدد|كمية/i.test(line))) return;
    let values = amountsIn(line);
    if (values.length === 0 && lines[index + 1] && !NOT_TOTAL.test(lines[index + 1] ?? '')) {
      values = amountsIn(lines[index + 1] ?? '');
    }
    const value = values.at(-1);
    if (value !== undefined) found.push({ amount: value, tier });
  });
  return found;
}

const CURRENCY_LINE = /egp|\ble\b|l\.e|جنيه|جنية|ج\.?\s?م/i;

function fallbackTotal(lines: string[]): { amount: number; confidence: number } | null {
  const withCurrency = lines
    .filter((line) => CURRENCY_LINE.test(line) && !NOT_TOTAL.test(line))
    .flatMap(amountsIn);
  if (withCurrency.length > 0) {
    return { amount: Math.max(...withCurrency), confidence: 0.4 };
  }
  const decimals = lines
    .filter((line) => !/\d{6,}/.test(line) && !NOT_TOTAL.test(line))
    .flatMap((line) => [...line.matchAll(/\d+[.,]\d{2}(?!\d)/g)])
    .map((match) => parseMoneyToken(match[0]))
    .filter((value): value is number => value !== null);
  return decimals.length > 0 ? { amount: Math.max(...decimals), confidence: 0.25 } : null;
}

function pickTotal(lines: string[]) {
  const candidates = totalCandidates(lines);
  if (candidates.length === 0) return fallbackTotal(lines);
  const best = Math.max(...candidates.map((c) => c.tier));
  const top = candidates.filter((c) => c.tier === best);
  const chosen = top.at(-1);
  if (!chosen) return null;
  const conflicting = top.some((c) => c.amount !== chosen.amount);
  const base = best === 3 ? 0.95 : best === 2 ? 0.88 : 0.5;
  return { amount: chosen.amount, confidence: conflicting ? base - 0.15 : base };
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, يناير: 1, feb: 2, february: 2, فبراير: 2, mar: 3, march: 3, مارس: 3,
  apr: 4, april: 4, ابريل: 4, أبريل: 4, may: 5, مايو: 5, jun: 6, june: 6, يونيو: 6, يونية: 6,
  jul: 7, july: 7, يوليو: 7, يوليه: 7, aug: 8, august: 8, اغسطس: 8, أغسطس: 8,
  sep: 9, sept: 9, september: 9, سبتمبر: 9, oct: 10, october: 10, اكتوبر: 10, أكتوبر: 10,
  nov: 11, november: 11, نوفمبر: 11, dec: 12, december: 12, ديسمبر: 12,
};

function validDate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
  return probe.toISOString().slice(0, 10);
}

const EXPIRY = /exp|valid|صلاحية|انتهاء|ينتهي|يسري/i;
const DATE_LABEL = /date|تاريخ|التاريخ/i;

function dateOnLine(line: string): { date: string; confidence: number } | null {
  const ymd = /(?<!\d)(20\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})(?!\d)/.exec(line);
  if (ymd) {
    const date = validDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));
    if (date) return { date, confidence: 0.9 };
  }
  const dmy = /(?<![\d.])(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})(?!\d)/.exec(line);
  if (dmy) {
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    const year = dmy[3]?.length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const shortYear = dmy[3]?.length === 2;
    const swapped = b > 12 && a <= 12;
    const date = swapped ? validDate(year, a, b) : validDate(year, b, a);
    if (date) return { date, confidence: shortYear || swapped ? 0.65 : 0.9 };
  }
  const named =
    /(?<!\d)(\d{1,2})[\s\-/]*([A-Za-zء-ي]{3,9})[\s\-/,]*(\d{4})(?!\d)/.exec(line);
  const month = named?.[2] ? MONTHS[named[2].toLowerCase()] : undefined;
  if (named && month) {
    const date = validDate(Number(named[3]), month, Number(named[1]));
    if (date) return { date, confidence: 0.85 };
  }
  return null;
}

function pickDate(lines: string[]) {
  for (const line of lines) {
    if (EXPIRY.test(line)) continue;
    const found = dateOnLine(line);
    if (found) {
      return DATE_LABEL.test(line)
        ? { ...found, confidence: Math.min(0.95, found.confidence + 0.05) }
        : found;
    }
  }
  return null;
}

const NOISE_LINE =
  /receipt|invoice|فاتورة|فاتوره|إيصال|ايصال|tax|ضريب|سجل\s*تجاري|\btel\b|phone|mobile|هاتف|تليفون|تلفون|موبايل|www\.|http|@|cashier|كاشير|كاشيير|date|تاريخ|time|وقت|branch\s*no|welcome|اهلا|أهلا|thank|شكرا|شكراً|\bno\b\s*[:.]|رقم|\bid\b|order|طلب|table|ترابيزة/i;
const KNOWN_BRAND =
  /carrefour|كارفور|spinneys|سبينس|سبينيس|hyper\s*one|هايبر\s*وان|seoudi|سعودي|metro|مترو|fathalla|فتح\s*الله|raya|راية|رايه|vodafone|فودافون|orange|اورنج|أورنج|etisalat|اتصالات|starbucks|ستاربكس|kfc|mcdonald|ماكدونالدز|عزبي|ezaby|رشدي|rushdy|seif|سيف|صيدلية|pharmacy|مطعم|restaurant|cafe|كافيه|مخبز|bakery|سوبر\s*ماركت|supermarket|hyper|هايبر/i;

function letterCount(line: string): number {
  return (line.match(/[A-Za-zء-ي]/g) ?? []).length;
}

function pickMerchant(lines: string[]) {
  const head = lines.slice(0, 10);
  for (const [index, raw] of head.entries()) {
    const line = raw.replace(/^[\s*#=\-_.|]+|[\s*#=\-_.|]+$/g, '');
    if (line.length < 2 || line.length > 60) continue;
    const letters = letterCount(line);
    if (letters < 2 || letters / line.replace(/\s/g, '').length < 0.6) continue;
    const known = KNOWN_BRAND.test(line);
    if (NOISE_LINE.test(line) && !known) continue;
    const confidence = known ? 0.9 : index < 3 ? 0.7 : 0.5;
    return { name: line, confidence };
  }
  return null;
}

function pickCurrency(text: string) {
  if (/egp|\ble\b|l\.e\b|جنيه|جنية|ج\.?\s?م\b/i.test(text)) return { code: 'EGP', confidence: 0.95 };
  if (/usd|\$|دولار/i.test(text)) return { code: 'USD', confidence: 0.8 };
  if (/eur|€|يورو/i.test(text)) return { code: 'EUR', confidence: 0.8 };
  if (/sar|ريال/i.test(text)) return { code: 'SAR', confidence: 0.7 };
  if (/aed|درهم/i.test(text)) return { code: 'AED', confidence: 0.7 };
  return { code: 'EGP', confidence: 0.4 };
}

/** Deterministic suggestions from noisy OCR text; the user always confirms them. */
export function suggestFromReceipt(text: string): ReceiptSuggestion {
  const normalized = normalizeReceiptText(text);
  const lines = normalized
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const total = pickTotal(lines);
  return {
    total: total ? { amount: total.amount, confidence: round(total.confidence) } : null,
    date: pickDate(lines),
    merchant: pickMerchant(lines),
    currency: pickCurrency(normalized),
  };
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
