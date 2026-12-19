ALTER TABLE "PlanSettings"
  ADD COLUMN "customEssentialsPercent" SMALLINT,
  ADD COLUMN "customWantsPercent" SMALLINT,
  ADD COLUMN "customSavingsPercent" SMALLINT,
  ADD COLUMN "investmentPercent" SMALLINT NOT NULL DEFAULT 0,
  ADD CONSTRAINT "PlanSettings_custom_allocation_check" CHECK (
    ("customEssentialsPercent" IS NULL AND "customWantsPercent" IS NULL AND "customSavingsPercent" IS NULL)
    OR ("customEssentialsPercent" IS NOT NULL AND "customWantsPercent" IS NOT NULL AND "customSavingsPercent" IS NOT NULL
      AND "customEssentialsPercent" BETWEEN 0 AND 100 AND "customWantsPercent" BETWEEN 0 AND 100
      AND "customSavingsPercent" BETWEEN 0 AND 100
      AND "customEssentialsPercent" + "customWantsPercent" + "customSavingsPercent" = 100)
  ),
  ADD CONSTRAINT "PlanSettings_investment_percent_check" CHECK ("investmentPercent" BETWEEN 0 AND 100);

CREATE TABLE "PaymentMethod" (
  "id" UUID NOT NULL,
  "accountId" UUID NOT NULL,
  "name" VARCHAR(40) NOT NULL,
  "institution" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaymentMethod_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PaymentMethod_accountId_idx" ON "PaymentMethod"("accountId");

ALTER TYPE "HoldingKind" ADD VALUE 'FUND';
CREATE TYPE "YieldDisposition" AS ENUM ('CASH', 'REINVESTED');

CREATE TABLE "HoldingYield" (
  "id" UUID NOT NULL,
  "holdingId" UUID NOT NULL,
  "accountId" UUID,
  "disposition" "YieldDisposition" NOT NULL,
  "amount" BIGINT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HoldingYield_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "HoldingYield_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "Holding"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HoldingYield_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  CONSTRAINT "HoldingYield_amount_check" CHECK ("amount" BETWEEN 1 AND 1000000000000),
  CONSTRAINT "HoldingYield_reinvestment_check" CHECK ("disposition" = 'CASH' OR "accountId" IS NULL)
);
CREATE INDEX "HoldingYield_holdingId_occurredAt_idx" ON "HoldingYield"("holdingId", "occurredAt");
CREATE INDEX "HoldingYield_accountId_occurredAt_idx" ON "HoldingYield"("accountId", "occurredAt");

CREATE TABLE "InvestmentType" (
  "id" UUID NOT NULL,
  "kind" "HoldingKind" NOT NULL,
  "nameAr" VARCHAR(60) NOT NULL,
  "nameEn" VARCHAR(60) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InvestmentType_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "Holding" ADD COLUMN "investmentTypeId" UUID;
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_investmentTypeId_fkey" FOREIGN KEY ("investmentTypeId") REFERENCES "InvestmentType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
