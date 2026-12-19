CREATE TABLE "TelegramAction" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "kind" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "resultId" UUID,
  "confirmedAt" TIMESTAMP(3),
  "undoVersion" TEXT,
  CONSTRAINT "TelegramAction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TelegramAction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "TelegramAction_userId_expiresAt_idx" ON "TelegramAction"("userId", "expiresAt");
