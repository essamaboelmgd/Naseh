ALTER TABLE "HoldingTrade" ADD COLUMN "accountId" UUID;
CREATE INDEX "HoldingTrade_accountId_occurredAt_idx" ON "HoldingTrade"("accountId", "occurredAt");
ALTER TABLE "HoldingTrade" ADD CONSTRAINT "HoldingTrade_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
