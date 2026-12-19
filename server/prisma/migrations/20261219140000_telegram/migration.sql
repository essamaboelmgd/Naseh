CREATE TABLE "TelegramConnection" (
    "userId" UUID NOT NULL,
    "chatId" TEXT,
    "codeHash" TEXT,
    "expiresAt" TIMESTAMP(3),
    "linkedAt" TIMESTAMP(3),
    "dailyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "lastDailyDate" TEXT,
    CONSTRAINT "TelegramConnection_pkey" PRIMARY KEY ("userId")
);
CREATE UNIQUE INDEX "TelegramConnection_chatId_key" ON "TelegramConnection"("chatId");
CREATE UNIQUE INDEX "TelegramConnection_codeHash_key" ON "TelegramConnection"("codeHash");
ALTER TABLE "TelegramConnection" ADD CONSTRAINT "TelegramConnection_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "TelegramDraft" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TelegramDraft_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TelegramDraft_userId_expiresAt_idx" ON "TelegramDraft"("userId", "expiresAt");
ALTER TABLE "TelegramDraft" ADD CONSTRAINT "TelegramDraft_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
