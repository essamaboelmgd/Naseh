ALTER TABLE "User"
  ADD COLUMN "passwordHash" TEXT,
  ADD COLUMN "totpSecret" TEXT,
  ADD COLUMN "totpEnabledAt" TIMESTAMP(3),
  ADD COLUMN "totpLastStep" BIGINT,
  ADD COLUMN "totpRecoveryHashes" JSONB,
  ADD COLUMN "demoExpiresAt" TIMESTAMP(3);
