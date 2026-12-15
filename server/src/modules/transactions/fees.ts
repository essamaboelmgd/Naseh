/** Transfer fees the app can fill in for the user. Amounts are piastres. */
interface FeeRule {
  code: 'INSTAPAY';
  rateBasisPoints: number;
  min: number;
  max: number;
}

const RULES: Record<string, FeeRule> = {
  instapay: { code: 'INSTAPAY', rateBasisPoints: 10, min: 50, max: 2000 },
};

export function suggestedTransferFee(institution: string | null, amount: number) {
  const rule = institution ? RULES[institution] : undefined;
  if (!rule) return { fee: 0, rule: null, rateBasisPoints: null, minFee: null, maxFee: null };
  const raw = Math.round((amount * rule.rateBasisPoints) / 10_000);
  return {
    fee: Math.min(rule.max, Math.max(rule.min, raw)),
    rule: rule.code,
    rateBasisPoints: rule.rateBasisPoints,
    minFee: rule.min,
    maxFee: rule.max,
  };
}
