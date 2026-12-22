ALTER TYPE "HoldingKind" ADD VALUE 'YIELD_PRODUCT';
ALTER TYPE "PayoutFrequency" ADD VALUE 'DAILY';

CREATE TYPE "YieldHandling" AS ENUM ('MANUAL', 'PAYOUT', 'COMPOUND');

ALTER TABLE "Holding"
  ADD COLUMN "platform" VARCHAR(60),
  ADD COLUMN "yieldHandling" "YieldHandling" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "payoutAccountId" UUID,
  ADD COLUMN "yieldAutoSince" TIMESTAMP(3);
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_payoutAccountId_fkey" FOREIGN KEY ("payoutAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "InvestmentType"
  ADD COLUMN "defaultAnnualRateBp" INTEGER,
  ADD COLUMN "payoutOptions" "PayoutFrequency"[] DEFAULT ARRAY[]::"PayoutFrequency"[];

ALTER TABLE "HoldingYield" ADD COLUMN "scheduledFor" TIMESTAMP(3);
-- A voided scheduled payout stays as a zero row so the schedule does not record it again.
ALTER TABLE "HoldingYield" DROP CONSTRAINT "HoldingYield_amount_check";
ALTER TABLE "HoldingYield" ADD CONSTRAINT "HoldingYield_amount_check" CHECK ("amount" BETWEEN 0 AND 1000000000000);
CREATE UNIQUE INDEX "HoldingYield_holdingId_scheduledFor_key" ON "HoldingYield"("holdingId", "scheduledFor");

ALTER TABLE "Account" ADD COLUMN "linkedAccountId" UUID;
ALTER TABLE "Account" ADD CONSTRAINT "Account_linkedAccountId_fkey" FOREIGN KEY ("linkedAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "InvestmentType" ("id", "kind", "nameAr", "nameEn", "defaultAnnualRateBp", "payoutOptions", "updatedAt") VALUES
  (gen_random_uuid(), 'FUND', 'صندوق مؤشر EGX30', 'EGX30 index fund', NULL, ARRAY[]::"PayoutFrequency"[], CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'FUND', 'صندوق مؤشر EGX70', 'EGX70 index fund', NULL, ARRAY[]::"PayoutFrequency"[], CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'FUND', 'صندوق سوق النقد', 'Money-market fund', NULL, ARRAY[]::"PayoutFrequency"[], CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'CERTIFICATE', 'شهادة بنكية', 'Bank certificate', NULL, ARRAY['MONTHLY','QUARTERLY','SEMI_ANNUAL','ANNUAL','AT_MATURITY']::"PayoutFrequency"[], CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'CERTIFICATE', 'وديعة بنكية', 'Bank deposit', NULL, ARRAY['MONTHLY','QUARTERLY','SEMI_ANNUAL','ANNUAL','AT_MATURITY']::"PayoutFrequency"[], CURRENT_TIMESTAMP);
