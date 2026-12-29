import type { PriceAlert } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

export const alertTitle = (alert: Pick<PriceAlert, 'kind' | 'symbol' | 'name'>) => {
  if (alert.kind === 'GOLD') {
    return alert.symbol === 'POUND'
      ? say('جنيه دهب', 'Gold pound')
      : say(`دهب عيار ${alert.symbol}`, `Gold, ${alert.symbol} karat`);
  }
  return alert.name ?? alert.symbol;
};

export const directionPhrase = (direction: PriceAlert['direction']) =>
  direction === 'BELOW' ? say('نزل تحت', 'drops below') : say('طلع فوق', 'rises above');

/** "نبهني لو نزل تحت 78". */
export const alertSentence = (alert: Pick<PriceAlert, 'direction' | 'target'>) =>
  say(
    `نبهني لو ${directionPhrase(alert.direction)} ${formatAmount(alert.target)}`,
    `Alert me if the price ${directionPhrase(alert.direction)} ${formatAmount(alert.target)}`,
  );

export const STATUS_LABEL: Record<PriceAlert['status'], string> = {
  ACTIVE: 'شغال',
  PAUSED: 'واقف',
  TRIGGERED: 'اتحقق',
};
