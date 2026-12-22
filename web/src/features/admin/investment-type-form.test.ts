import { describe, expect, it } from 'vitest';
import { draftOf, emptyDraft, payoutChoices, readDraft } from './investment-type-form';

const draft = (overrides: Partial<typeof emptyDraft> = {}) => ({
  ...emptyDraft,
  nameAr: 'شهادة',
  nameEn: 'Certificate',
  ...overrides,
});

describe('investment type draft', () => {
  it('turns a percent into basis points', () => {
    expect(readDraft(draft({ rate: '27' }))).toMatchObject({ ok: true, rateBp: 2700 });
    expect(readDraft(draft({ rate: '12.35' }))).toMatchObject({ ok: true, rateBp: 1235 });
    expect(readDraft(draft({ rate: '' }))).toMatchObject({ ok: true, rateBp: null });
  });

  it('rejects missing names and impossible rates', () => {
    expect(readDraft(draft({ nameEn: ' ' }))).toEqual({ ok: false, error: 'NAME' });
    expect(readDraft(draft({ rate: '0' }))).toEqual({ ok: false, error: 'RATE' });
    expect(readDraft(draft({ rate: '101' }))).toEqual({ ok: false, error: 'RATE' });
    expect(readDraft(draft({ rate: 'abc' }))).toEqual({ ok: false, error: 'RATE' });
  });

  it('drops payout options that do not fit the kind', () => {
    const result = readDraft(
      draft({ kind: 'YIELD_PRODUCT', payoutOptions: ['DAILY', 'ANNUAL', 'MONTHLY'] }),
    );
    expect(result).toMatchObject({ ok: true, payoutOptions: ['DAILY', 'MONTHLY'] });
    expect(payoutChoices('FUND')).toEqual([]);
  });

  it('shows an existing type with its rate as a percent', () => {
    expect(
      draftOf({
        id: 'x',
        kind: 'CERTIFICATE',
        nameAr: 'ا',
        nameEn: 'A',
        active: true,
        defaultAnnualRateBp: 2750,
        payoutOptions: ['MONTHLY'],
      }),
    ).toMatchObject({ rate: '27.5', payoutOptions: ['MONTHLY'] });
  });
});
