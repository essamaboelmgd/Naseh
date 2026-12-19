CREATE TYPE "CaptureSource" AS ENUM ('SMS', 'STATEMENT', 'RECEIPT', 'VOICE');
CREATE TYPE "CaptureStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DISMISSED');
CREATE TABLE "CaptureCandidate" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "source" "CaptureSource" NOT NULL,
    "status" "CaptureStatus" NOT NULL DEFAULT 'PENDING',
    "fingerprint" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL CHECK ("type" IN ('EXPENSE', 'INCOME')),
    "amount" BIGINT NOT NULL CHECK ("amount" > 0),
    "currency" CHAR(3) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "title" TEXT,
    "sender" TEXT,
    "accountId" UUID,
    "transactionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaptureCandidate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CaptureCandidate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CaptureCandidate_userId_fingerprint_key" ON "CaptureCandidate"("userId", "fingerprint");
CREATE INDEX "CaptureCandidate_userId_status_createdAt_idx" ON "CaptureCandidate"("userId", "status", "createdAt");
CREATE INDEX "CaptureCandidate_userId_source_sender_idx" ON "CaptureCandidate"("userId", "source", "sender");

