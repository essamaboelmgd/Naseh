CREATE TABLE "CertificateRedemption" (
  "holdingId" UUID NOT NULL,
  "accountId" UUID,
  "amount" BIGINT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CertificateRedemption_pkey" PRIMARY KEY ("holdingId"),
  CONSTRAINT "CertificateRedemption_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "Holding"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CertificateRedemption_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE NO ACTION ON UPDATE CASCADE,
  CONSTRAINT "CertificateRedemption_amount_check" CHECK ("amount" BETWEEN 0 AND 1000000000000 AND ("accountId" IS NULL OR "amount" > 0))
);
CREATE INDEX "CertificateRedemption_accountId_occurredAt_idx" ON "CertificateRedemption"("accountId", "occurredAt");
