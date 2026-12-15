-- CreateEnum
CREATE TYPE "HoldingKind" AS ENUM ('GOLD', 'STOCK', 'CERTIFICATE', 'REAL_ESTATE', 'CRYPTO', 'OTHER');

-- CreateEnum
CREATE TYPE "GoldForm" AS ENUM ('GRAMS', 'POUND');

-- CreateEnum
CREATE TYPE "PayoutFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'AT_MATURITY');

-- CreateEnum
CREATE TYPE "TradeType" AS ENUM ('BUY', 'SELL');

-- CreateEnum
CREATE TYPE "PriceKind" AS ENUM ('GOLD', 'STOCK', 'CRYPTO');

-- CreateEnum
CREATE TYPE "AlertDirection" AS ENUM ('ABOVE', 'BELOW');

-- CreateTable
CREATE TABLE "Holding" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "HoldingKind" NOT NULL,
    "name" TEXT,
    "symbol" TEXT,
    "karat" SMALLINT,
    "goldForm" "GoldForm",
    "quantity" BIGINT,
    "costBasis" BIGINT,
    "manualValue" BIGINT,
    "valueUpdatedAt" TIMESTAMP(3),
    "principal" BIGINT,
    "annualRateBp" INTEGER,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "payoutFrequency" "PayoutFrequency",
    "note" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Holding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HoldingTrade" (
    "id" UUID NOT NULL,
    "holdingId" UUID NOT NULL,
    "type" "TradeType" NOT NULL,
    "quantity" BIGINT NOT NULL,
    "amount" BIGINT NOT NULL,
    "realizedProfit" BIGINT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HoldingTrade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceQuote" (
    "id" UUID NOT NULL,
    "kind" "PriceKind" NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT,
    "price" BIGINT NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceQuote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceAlert" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "PriceKind" NOT NULL,
    "symbol" TEXT NOT NULL,
    "direction" "AlertDirection" NOT NULL,
    "target" BIGINT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "triggeredAt" TIMESTAMP(3),
    "triggeredPrice" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PriceAlertEvent" (
    "id" UUID NOT NULL,
    "alertId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "PriceKind" NOT NULL,
    "symbol" TEXT NOT NULL,
    "direction" "AlertDirection" NOT NULL,
    "target" BIGINT NOT NULL,
    "price" BIGINT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "PriceAlertEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NetWorthSnapshot" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "day" DATE NOT NULL,
    "netWorth" BIGINT NOT NULL,
    "assets" BIGINT NOT NULL,
    "liabilities" BIGINT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NetWorthSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Holding_userId_closedAt_idx" ON "Holding"("userId", "closedAt");

-- CreateIndex
CREATE INDEX "HoldingTrade_holdingId_occurredAt_idx" ON "HoldingTrade"("holdingId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "PriceQuote_kind_symbol_asOf_idx" ON "PriceQuote"("kind", "symbol", "asOf" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "PriceQuote_kind_symbol_asOf_key" ON "PriceQuote"("kind", "symbol", "asOf");

-- CreateIndex
CREATE INDEX "PriceAlert_userId_idx" ON "PriceAlert"("userId");

-- CreateIndex
CREATE INDEX "PriceAlert_kind_symbol_enabled_idx" ON "PriceAlert"("kind", "symbol", "enabled");

-- CreateIndex
CREATE INDEX "PriceAlertEvent_userId_occurredAt_idx" ON "PriceAlertEvent"("userId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "PriceAlertEvent_deliveredAt_idx" ON "PriceAlertEvent"("deliveredAt");

-- CreateIndex
CREATE UNIQUE INDEX "NetWorthSnapshot_userId_day_key" ON "NetWorthSnapshot"("userId", "day");

-- AddForeignKey
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HoldingTrade" ADD CONSTRAINT "HoldingTrade_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "Holding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlert" ADD CONSTRAINT "PriceAlert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlertEvent" ADD CONSTRAINT "PriceAlertEvent_alertId_fkey" FOREIGN KEY ("alertId") REFERENCES "PriceAlert"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PriceAlertEvent" ADD CONSTRAINT "PriceAlertEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NetWorthSnapshot" ADD CONSTRAINT "NetWorthSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Free plan: 5 holdings. Paid plans are unlimited.
UPDATE "Plan" SET "limits" = "limits" || '{"holdings": 5}'::jsonb WHERE "code" = 'FREE';
UPDATE "Plan" SET "limits" = "limits" || '{"holdings": null}'::jsonb WHERE "code" <> 'FREE';
