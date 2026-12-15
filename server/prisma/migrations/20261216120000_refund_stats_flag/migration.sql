-- A refund follows the stats flag of the expense it refunds.
UPDATE "Transaction" AS refund
SET "excludeFromStats" = true
FROM "Transaction" AS original
WHERE refund."refundOfId" = original."id"
  AND original."excludeFromStats" = true
  AND refund."excludeFromStats" = false;
