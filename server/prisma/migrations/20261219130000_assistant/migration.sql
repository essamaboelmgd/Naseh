CREATE TYPE "AssistantStatus" AS ENUM ('PENDING', 'CONFIRMED', 'UNDONE');

CREATE TABLE "AssistantQuestion" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "AssistantStatus",
    "proposal" JSONB,
    "message" TEXT,
    "reply" TEXT,
    "transactionId" UUID,
    "transactionUpdatedAt" TIMESTAMP(3),
    CONSTRAINT "AssistantQuestion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssistantQuestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "AssistantQuestion_userId_createdAt_idx" ON "AssistantQuestion"("userId", "createdAt");
