import type { Logger } from '../../lib/logger.js';
import type { AlertService } from './alerts.service.js';
import { MANUAL_SOURCE, type PriceFetcher, type QuoteInput } from './price-source.js';
import { presentPrice, type PriceBook } from './prices.service.js';

interface Dependencies {
  book: PriceBook;
  alerts: AlertService;
  fetchers: readonly PriceFetcher[];
  logger: Logger;
}

/** The one path new prices take, whoever supplies them: record, then check the alerts. */
export function createPriceUpdates({ book, alerts, fetchers, logger }: Dependencies) {
  async function publish(inputs: readonly QuoteInput[], origin: string) {
    const now = new Date();
    await book.record(inputs, origin, now);
    const market = await book.market(now);
    const alertsTriggered = await alerts.evaluate(inputs, market);
    const touched = new Set(inputs.map((input) => `${input.kind}:${input.symbol}`));
    const goldChanged = inputs.some((input) => input.kind === 'GOLD');
    const prices = market
      .all()
      .filter((point) =>
        point.kind === 'GOLD' ? goldChanged : touched.has(`${point.kind}:${point.symbol}`),
      )
      .map(presentPrice);
    return { prices, alertsTriggered };
  }

  /** Pulls every configured fetcher; one failing feed never blocks the others, and is named in `failed`. */
  async function refresh() {
    let received = 0;
    const failed: string[] = [];
    let alertsTriggered = 0;
    for (const fetcher of fetchers) {
      try {
        const quotes = await fetcher.fetch();
        if (quotes.length === 0) continue;
        const result = await publish(quotes, fetcher.name);
        received += quotes.length;
        alertsTriggered += result.alertsTriggered;
      } catch (error) {
        failed.push(fetcher.name);
        logger.error({ err: error, fetcher: fetcher.name }, 'price fetcher failed');
      }
    }
    return { received, alertsTriggered, failed };
  }

  return {
    publish,
    publishManual: (inputs: readonly QuoteInput[]) => publish(inputs, MANUAL_SOURCE),
    refresh,
  };
}

export type PriceUpdates = ReturnType<typeof createPriceUpdates>;
