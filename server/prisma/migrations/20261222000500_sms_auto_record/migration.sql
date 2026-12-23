-- Consent to auto-record bank messages; null means off.
ALTER TABLE "User" ADD COLUMN "smsAutoRecordAt" TIMESTAMP(3);

-- Details a later message about the same transaction may add.
ALTER TABLE "CaptureCandidate" ADD COLUMN "balanceAfter" BIGINT,
  ADD COLUMN "counterparty" TEXT;
CREATE INDEX "CaptureCandidate_userId_source_type_amount_occurredAt_idx" ON "CaptureCandidate"("userId", "source", "type", "amount", "occurredAt");

CREATE TABLE "BankSender" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "address" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "defaultAccountId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankSender_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankSender_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BankSender_defaultAccountId_fkey" FOREIGN KEY ("defaultAccountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "BankSender_userId_address_key" ON "BankSender"("userId", "address");
CREATE INDEX "BankSender_defaultAccountId_idx" ON "BankSender"("defaultAccountId");

-- Only a hash of each synced message is kept, never its text.
CREATE TABLE "SmsMessage" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "candidateId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SmsMessage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SmsMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SmsMessage_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CaptureCandidate"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SmsMessage_userId_fingerprint_key" ON "SmsMessage"("userId", "fingerprint");
CREATE INDEX "SmsMessage_candidateId_idx" ON "SmsMessage"("candidateId");
