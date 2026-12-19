CREATE TABLE "SyncMutation" (
  "userId" UUID NOT NULL,
  "mutationId" UUID NOT NULL,
  "requestHash" CHAR(64) NOT NULL,
  "transactionId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SyncMutation_pkey" PRIMARY KEY ("userId", "mutationId"),
  CONSTRAINT "SyncMutation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
