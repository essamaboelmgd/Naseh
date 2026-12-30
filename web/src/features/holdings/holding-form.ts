import type {
  CertificateTerms,
  CreateHolding,
  CreatePriceAlert,
  Holding,
  HoldingTradeInput,
  UpdateHolding,
} from '@/lib/api/client';
import { toDateKey } from '@/lib/date-key';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

type Payout = NonNullable<CertificateTerms>['payoutFrequency'];

export interface HoldingFormState {
  kind: Holding['kind'];
  name: string;
  note: string;
  goldForm: 'GRAMS' | 'POUND';
  karat: '24' | '21' | '18';
  symbol: string;
  quantity: string;
  costMode: 'TOTAL' | 'AVERAGE';
  cost: string;
  day: string;
  principal: string;
  ratePercent: string;
  startDate: string;
  endDate: string;
  payout: Payout;
  manualValue: string;
}

export type HoldingField =
  | 'name'
  | 'symbol'
  | 'quantity'
  | 'cost'
  | 'principal'
  | 'ratePercent'
  | 'startDate'
  | 'endDate'
  | 'manualValue';
export type HoldingFormErrors = Partial<Record<HoldingField, string>>;

const ARABIC_DIGITS = /[٠-٩]/g;
const QUANTITY_DECIMALS = { GRAMS: 3, POUND: 2, STOCK: 0, CRYPTO: 8 } as const;

const normalize = (text: string) =>
  text
    .trim()
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[٬,\s]/g, '')
    .replace('٫', '.');

const isZero = (text: string) => /^0+(\.0+)?$/.test(text);

export function quantityDecimals(kind: Holding['kind'], goldForm: 'GRAMS' | 'POUND') {
  if (kind === 'GOLD') return QUANTITY_DECIMALS[goldForm];
  return kind === 'STOCK' ? QUANTITY_DECIMALS.STOCK : QUANTITY_DECIMALS.CRYPTO;
}

/** A positive decimal with at most `decimals` places, kept as a string; null otherwise. */
export function parseQuantity(text: string, decimals: number): string | null {
  const value = normalize(text);
  const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);
  if (!pattern.test(value) || isZero(value)) return null;
  return value;
}

/** Pounds to piastres; a zero is accepted only when `allowZero` (a gift has no cost). */
export function parseCost(text: string, allowZero = false): number | null {
  const parsed = parsePounds(text);
  if (parsed !== null) return parsed;
  return allowZero && isZero(normalize(text)) ? 0 : null;
}

/** "27" or "27.5" → 2700 or 2750 basis points, with no float in between. */
export function parseRateBp(text: string): number | null {
  const value = normalize(text);
  if (!/^\d+(\.\d{1,2})?$/.test(value) || isZero(value)) return null;
  const [whole = '0', fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function initialHoldingState(
  kind: Holding['kind'] = 'GOLD',
  holding?: Holding,
  now = new Date(),
): HoldingFormState {
  const base: HoldingFormState = {
    kind,
    name: '',
    note: '',
    goldForm: 'GRAMS',
    karat: '21',
    symbol: '',
    quantity: '',
    costMode: 'TOTAL',
    cost: '',
    day: toDateKey(now),
    principal: '',
    ratePercent: '',
    startDate: toDateKey(now),
    endDate: '',
    payout: 'MONTHLY',
    manualValue: '',
  };
  if (!holding) return base;
  const terms = holding.certificate;
  return {
    ...base,
    kind: holding.kind,
    name: holding.name ?? '',
    note: holding.note ?? '',
    goldForm: holding.goldForm ?? 'GRAMS',
    karat: holding.karat ? (String(holding.karat) as HoldingFormState['karat']) : '21',
    symbol: holding.symbol ?? '',
    quantity: holding.quantity ?? '',
    cost: holding.costBasis === null ? '' : toPoundsText(holding.costBasis),
    principal: terms ? toPoundsText(terms.principal) : '',
    ratePercent: terms ? String(terms.annualRateBp / 100) : '',
    startDate: terms?.startDate ?? base.startDate,
    endDate: terms?.endDate ?? '',
    payout: terms?.payoutFrequency ?? 'MONTHLY',
    manualValue:
      holding.kind === 'REAL_ESTATE' || holding.kind === 'OTHER' ? toPoundsText(holding.value) : '',
  };
}

/** The web form only creates hand-valued assets here; yield products are added from the app. */
const manualKind = (kind: Holding['kind']): 'FUND' | 'REAL_ESTATE' | 'OTHER' =>
  kind === 'FUND' || kind === 'REAL_ESTATE' ? kind : 'OTHER';

const hasQuantity = (kind: Holding['kind']) =>
  kind === 'GOLD' || kind === 'STOCK' || kind === 'CRYPTO';

export function validateHolding(state: HoldingFormState, editing = false): HoldingFormErrors {
  const errors: HoldingFormErrors = {};
  const { kind } = state;
  const needsName = kind === 'CERTIFICATE' || kind === 'REAL_ESTATE' || kind === 'OTHER';
  if (needsName && state.name.trim().length < 2)
    errors.name = say('اكتب اسم للأصل.', 'Enter an asset name.');
  if (
    (kind === 'STOCK' || kind === 'CRYPTO') &&
    !editing &&
    !/^[A-Za-z0-9.-]{1,12}$/.test(state.symbol.trim())
  ) {
    errors.symbol =
      kind === 'STOCK'
        ? say(
            'اختار السهم من القايمة، أو اكتب رمزه زي COMI.',
            'Choose a stock from the list, or type its symbol, like COMI.',
          )
        : say(
            'اختار العملة من القايمة، أو اكتب رمزها زي BTC.',
            'Choose a coin from the list, or type its symbol, like BTC.',
          );
  }
  if (hasQuantity(kind)) {
    if (parseQuantity(state.quantity, quantityDecimals(kind, state.goldForm)) === null) {
      errors.quantity = quantityHint(kind, state.goldForm);
    }
    if (parseCost(state.cost, true) === null)
      errors.cost = say('اكتب مبلغ، أو صفر لو هدية.', 'Enter an amount, or zero for a gift.');
  }
  if (kind === 'CERTIFICATE') {
    if (parseCost(state.principal) === null)
      errors.principal = say('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.');
    if (parseRateBp(state.ratePercent) === null)
      errors.ratePercent = say('اكتب نسبة العائد، زي 27.', 'Enter the yield rate, such as 27.');
    if (!state.startDate) errors.startDate = say('اختار تاريخ البداية.', 'Select a start date.');
    if (!state.endDate) errors.endDate = say('اختار تاريخ الاستحقاق.', 'Select a maturity date.');
    else if (state.endDate <= state.startDate)
      errors.endDate = say('لازم يكون بعد تاريخ البداية.', 'It must be after the start date.');
  }
  if (kind === 'REAL_ESTATE' || kind === 'OTHER') {
    if (parseCost(state.manualValue) === null)
      errors.manualValue = say('اكتب قيمته دلوقتي.', 'Enter its current value.');
    if (state.cost.trim() !== '' && parseCost(state.cost, true) === null) {
      errors.cost = say('اكتب مبلغ أو سيبه فاضي.', 'Enter an amount or leave this blank.');
    }
  }
  return errors;
}

export function quantityHint(kind: Holding['kind'], goldForm: 'GRAMS' | 'POUND') {
  if (kind === 'STOCK')
    return say('اكتب عدد الأسهم، أرقام صحيحة بس.', 'Enter the number of shares as a whole number.');
  if (kind === 'CRYPTO')
    return say(
      'اكتب الكمية، لحد 8 أرقام بعد العلامة.',
      'Enter the quantity with up to 8 decimal places.',
    );
  return goldForm === 'POUND'
    ? say(
        'اكتب عدد الجنيهات، لحد رقمين بعد العلامة.',
        'Enter the number of gold pounds with up to 2 decimal places.',
      )
    : say(
        'اكتب الوزن بالجرام، لحد 3 أرقام بعد العلامة.',
        'Enter the weight in grams with up to 3 decimal places.',
      );
}

const boughtAt = (day: string, today: string) =>
  day && day !== today ? { boughtAt: new Date(`${day}T12:00:00`).toISOString() } : {};

const costFields = (state: HoldingFormState) => {
  const amount = parseCost(state.cost, true) ?? 0;
  return state.costMode === 'AVERAGE' ? { averageCost: amount } : { totalCost: amount };
};

const optionalText = (state: HoldingFormState) => ({
  ...(state.name.trim() ? { name: state.name.trim() } : {}),
  ...(state.note.trim() ? { note: state.note.trim() } : {}),
});

export function toCreateBody(
  state: HoldingFormState,
  today = toDateKey(new Date()),
): CreateHolding {
  const quantity =
    parseQuantity(state.quantity, quantityDecimals(state.kind, state.goldForm)) ?? '';
  switch (state.kind) {
    case 'GOLD':
      return {
        kind: 'GOLD',
        goldForm: state.goldForm,
        ...(state.goldForm === 'GRAMS' ? { karat: Number(state.karat) as 24 | 21 | 18 } : {}),
        quantity,
        ...costFields(state),
        ...optionalText(state),
        ...boughtAt(state.day, today),
      };
    case 'STOCK':
    case 'CRYPTO':
      return {
        kind: state.kind,
        symbol: state.symbol.trim().toUpperCase(),
        quantity,
        ...costFields(state),
        ...optionalText(state),
        ...boughtAt(state.day, today),
      };
    case 'CERTIFICATE':
      return {
        kind: 'CERTIFICATE',
        name: state.name.trim(),
        principal: parseCost(state.principal) ?? 0,
        annualRateBp: parseRateBp(state.ratePercent) ?? 0,
        startDate: state.startDate,
        endDate: state.endDate,
        payoutFrequency: state.payout,
        ...(state.note.trim() ? { note: state.note.trim() } : {}),
      };
    default:
      return {
        kind: manualKind(state.kind),
        name: state.name.trim(),
        manualValue: parseCost(state.manualValue) ?? 0,
        ...(state.cost.trim() ? { totalCost: parseCost(state.cost, true) ?? 0 } : {}),
        ...(state.note.trim() ? { note: state.note.trim() } : {}),
      };
  }
}

/** Corrections only: what the owner typed over the stored values, no trade is recorded. */
export function toUpdateBody(state: HoldingFormState): UpdateHolding {
  const note = { note: state.note.trim() || null };
  switch (state.kind) {
    case 'GOLD':
    case 'STOCK':
    case 'CRYPTO':
      return {
        name: state.name.trim() || null,
        ...note,
        quantity: parseQuantity(state.quantity, quantityDecimals(state.kind, state.goldForm)) ?? '',
        totalCost: parseCost(state.cost, true) ?? 0,
      };
    case 'CERTIFICATE':
      return {
        name: state.name.trim(),
        ...note,
        principal: parseCost(state.principal) ?? 0,
        annualRateBp: parseRateBp(state.ratePercent) ?? 0,
        startDate: state.startDate,
        endDate: state.endDate,
        payoutFrequency: state.payout,
      };
    default:
      return { name: state.name.trim(), ...note, manualValue: parseCost(state.manualValue) ?? 0 };
  }
}

export interface TradeFormState {
  quantity: string;
  priceMode: 'UNIT' | 'TOTAL';
  price: string;
  day: string;
}

export type TradeFormErrors = Partial<Record<'quantity' | 'price', string>>;

export const initialTradeState = (holding: Holding, now = new Date()): TradeFormState => ({
  quantity: '',
  priceMode: 'UNIT',
  price: holding.unitPrice === null ? '' : toPoundsText(holding.unitPrice),
  day: toDateKey(now),
});

/** `recorded` is the total of the trade being corrected; a free purchase may keep its zero. */
export function validateTrade(
  holding: Holding,
  state: TradeFormState,
  recorded?: number,
): TradeFormErrors {
  const errors: TradeFormErrors = {};
  const decimals = quantityDecimals(holding.kind, holding.goldForm ?? 'GRAMS');
  if (parseQuantity(state.quantity, decimals) === null) {
    errors.quantity = quantityHint(holding.kind, holding.goldForm ?? 'GRAMS');
  }
  const price = parseCost(state.price, recorded === 0);
  if (price === null)
    errors.price = say('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.');
  return errors;
}

export function toTradeBody(
  holding: Holding,
  state: TradeFormState,
  today = toDateKey(new Date()),
): HoldingTradeInput {
  const price = parseCost(state.price) ?? 0;
  return {
    quantity:
      parseQuantity(state.quantity, quantityDecimals(holding.kind, holding.goldForm ?? 'GRAMS')) ??
      '',
    ...(state.priceMode === 'UNIT' ? { unitPrice: price } : { totalAmount: price }),
    ...(state.day && state.day !== today
      ? { occurredAt: new Date(`${state.day}T12:00:00`).toISOString() }
      : {}),
  };
}

export interface AlertFormState {
  kind: 'GOLD' | 'STOCK' | 'CRYPTO';
  symbol: string;
  direction: 'ABOVE' | 'BELOW';
  target: string;
}

export type AlertFormErrors = Partial<Record<'symbol' | 'target', string>>;

export function validateAlert(state: AlertFormState): AlertFormErrors {
  const errors: AlertFormErrors = {};
  if (state.symbol.trim() === '')
    errors.symbol = say('اختار الأصل أو اكتب رمزه.', 'Select an asset or enter its symbol.');
  if (parseCost(state.target) === null)
    errors.target = say('اكتب سعر أكبر من صفر.', 'Enter a price greater than zero.');
  return errors;
}

export function toAlertBody(state: AlertFormState): CreatePriceAlert {
  const target = parseCost(state.target) ?? 0;
  const direction = state.direction;
  if (state.kind === 'GOLD') {
    return {
      kind: 'GOLD',
      symbol: state.symbol as '24' | '21' | '18' | 'POUND',
      direction,
      target,
    };
  }
  return { kind: state.kind, symbol: state.symbol.trim().toUpperCase(), direction, target };
}
