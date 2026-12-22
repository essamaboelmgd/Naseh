import { describe, expect, it } from 'vitest';
import { normalizeReceiptText, parseMoneyToken, suggestFromReceipt } from './receipt.js';

const carrefour = `
CARREFOUR
Maadi City Centre
Tel: 19061
Date: 15/01/2026 18:42
Cashier: 12
Milk 1L            2 x 38.50     77.00
Bread               1 x 10.00     10.00
Chicken            1 x 140.25    140.25
Sub Total                        227.25
VAT 14%                           31.82
Total Items: 4
TOTAL                            227.25
Cash                             250.00
Change                            22.75
`;

const pharmacy = `
صيدلية العزبي
فرع المعادي
فاتورة ضريبية
التاريخ: ٢٢/١٢/٢٠٢٦
بنادول اكسترا        ٤٥٫٥٠
فيتامين سي           ٨٥٫٠٠
الإجمالي             ١٣٠٫٥٠
المدفوع نقدي         ١٥٠٫٠٠
الباقي                ١٩٫٥٠
`;

const restaurant = `
مطعم أبو طارق
Koshary & more
Table 7
2026-03-09 21:10
كشري كبير     2     70.00
عصير مانجو    1     35.00
خدمة 12%             12.60
ضريبة القيمة المضافة   14.70
صافي المطلوب         132.30 EGP
`;

const mixed = `
Spinneys Egypt سبينيس
Order No: 88231
Date 3 Feb 2026
Subtotal 1,100.00
Discount 100.00
إجمالي الفاتورة    ١٬٠٠٠٫٠٠ جنيه
`;

describe('normalizeReceiptText', () => {
  it('maps Arabic-Indic digits and separators to ASCII', () => {
    expect(normalizeReceiptText('١٬٢٥٠٫٥٠ ج.م')).toBe('1,250.50 ج.م');
  });

  it('strips bidi marks and tatweel', () => {
    expect(normalizeReceiptText('‏اجـمالي‎')).toBe('اجمالي');
  });
});

describe('parseMoneyToken', () => {
  it.each([
    ['99', 9900],
    ['12.5', 1250],
    ['12,50', 1250],
    ['1,250', 125000],
    ['1,250.50', 125050],
    ['1.250,50', 125050],
    ['1,250,000', 125000000],
    ['0.50', 50],
  ])('parses %s', (token, expected) => {
    expect(parseMoneyToken(token)).toBe(expected);
  });

  it('rejects zero and absurd values', () => {
    expect(parseMoneyToken('0')).toBeNull();
    expect(parseMoneyToken('99999999999')).toBeNull();
  });
});

describe('suggestFromReceipt', () => {
  it('reads an English supermarket receipt', () => {
    const result = suggestFromReceipt(carrefour);
    expect(result.total).toEqual({ amount: 22725, confidence: 0.88 });
    expect(result.date).toEqual({ date: '2026-01-15', confidence: 0.95 });
    expect(result.merchant).toMatchObject({ name: 'CARREFOUR', confidence: 0.9 });
  });

  it('does not take VAT, cash, change or item counts as the total', () => {
    const result = suggestFromReceipt('Total Items: 4\nVAT 31.82\nCash 250.00\nChange 22.75');
    expect(result.total?.amount).not.toBe(3182);
    expect(result.total?.amount).not.toBe(2275);
    expect(result.total?.amount).not.toBe(400);
  });

  it('reads an Arabic pharmacy receipt with Arabic-Indic digits', () => {
    const result = suggestFromReceipt(pharmacy);
    expect(result.total).toMatchObject({ amount: 13050 });
    expect(result.date).toMatchObject({ date: '2026-12-22' });
    expect(result.merchant).toMatchObject({ name: 'صيدلية العزبي' });
    expect(result.currency.code).toBe('EGP');
  });

  it('prefers net payable over service and tax lines on a restaurant bill', () => {
    const result = suggestFromReceipt(restaurant);
    expect(result.total).toEqual({ amount: 13230, confidence: 0.95 });
    expect(result.date).toMatchObject({ date: '2026-03-09' });
    expect(result.merchant?.name).toBe('مطعم أبو طارق');
    expect(result.currency).toEqual({ code: 'EGP', confidence: 0.95 });
  });

  it('reads a mixed Arabic and English receipt with a named month', () => {
    const result = suggestFromReceipt(mixed);
    expect(result.total).toMatchObject({ amount: 100000 });
    expect(result.date).toEqual({ date: '2026-02-03', confidence: 0.9 });
    expect(result.merchant?.name).toContain('Spinneys');
  });

  it('takes the amount from the next line when the label stands alone', () => {
    const result = suggestFromReceipt('كارفور\nالإجمالي\n٢٥٠٫٠٠');
    expect(result.total?.amount).toBe(25000);
  });

  it('lowers confidence when strong totals disagree', () => {
    const result = suggestFromReceipt('Shop\nGrand Total 100.00\nGrand Total 120.00');
    expect(result.total).toEqual({ amount: 12000, confidence: 0.8 });
  });

  it('falls back to a currency-marked amount with low confidence', () => {
    const result = suggestFromReceipt('Kiosk\nWater 15 EGP\nChips 25 EGP');
    expect(result.total).toEqual({ amount: 2500, confidence: 0.4 });
  });

  it('treats day-first dates as Egyptian and flags short years', () => {
    expect(suggestFromReceipt('Shop\n05/11/2026').date).toEqual({
      date: '2026-11-05',
      confidence: 0.9,
    });
    expect(suggestFromReceipt('Shop\n05/11/26').date).toEqual({
      date: '2026-11-05',
      confidence: 0.65,
    });
  });

  it('skips expiry dates and impossible dates', () => {
    expect(suggestFromReceipt('Shop\nExp: 01/01/2030\n31/02/2026').date).toBeNull();
    expect(suggestFromReceipt('Shop\nExp 01/01/2030\n02/02/2026').date?.date).toBe('2026-02-02');
  });

  it('skips noise lines when choosing a merchant', () => {
    const result = suggestFromReceipt('فاتورة ضريبية\nTel 0100\nهايبر وان\nTotal 10.00');
    expect(result.merchant?.name).toBe('هايبر وان');
  });

  it('returns nulls and a default currency for unreadable text', () => {
    expect(suggestFromReceipt('@@ ## 12 ~~')).toEqual({
      total: null,
      date: null,
      merchant: null,
      currency: { code: 'EGP', confidence: 0.4 },
    });
  });

  it('is deterministic', () => {
    expect(suggestFromReceipt(pharmacy)).toEqual(suggestFromReceipt(pharmacy));
  });
});
