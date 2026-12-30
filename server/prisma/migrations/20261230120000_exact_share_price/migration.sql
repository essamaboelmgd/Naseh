-- Shares under a pound trade in thousandths, so a price rounded to whole piastres misvalues them.
ALTER TABLE "PriceQuote" ADD COLUMN "milliPrice" BIGINT;
