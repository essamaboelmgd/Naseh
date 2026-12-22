CREATE TABLE "SignInLockout" (
  "identifier" TEXT NOT NULL,
  "failures" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SignInLockout_pkey" PRIMARY KEY ("identifier")
);
