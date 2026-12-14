-- CreateEnum
CREATE TYPE "AccountKind" AS ENUM ('CASH', 'BANK', 'WALLET', 'CREDIT_CARD', 'SAVINGS');

-- CreateEnum
CREATE TYPE "CategoryKind" AS ENUM ('EXPENSE', 'INCOME');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('EXPENSE', 'INCOME', 'TRANSFER', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "TransactionSource" AS ENUM ('MANUAL');

-- CreateTable
CREATE TABLE "Account" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "AccountKind" NOT NULL,
    "institution" TEXT,
    "last4" CHAR(4),
    "currency" CHAR(3) NOT NULL DEFAULT 'EGP',
    "openingBalance" BIGINT NOT NULL DEFAULT 0,
    "creditLimit" BIGINT,
    "excludeFromTotal" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "key" TEXT,
    "name" TEXT NOT NULL,
    "kind" "CategoryKind" NOT NULL,
    "icon" TEXT NOT NULL,
    "tone" TEXT NOT NULL,
    "parentId" UUID,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "accountId" UUID NOT NULL,
    "toAccountId" UUID,
    "amount" BIGINT NOT NULL,
    "toAmount" BIGINT,
    "fee" BIGINT NOT NULL DEFAULT 0,
    "categoryId" UUID,
    "title" TEXT,
    "note" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "source" "TransactionSource" NOT NULL DEFAULT 'MANUAL',
    "excludeFromStats" BOOLEAN NOT NULL DEFAULT false,
    "refundOfId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE INDEX "Category_userId_idx" ON "Category"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Category_userId_key_key" ON "Category"("userId", "key");

-- CreateIndex
CREATE INDEX "Transaction_userId_occurredAt_idx" ON "Transaction"("userId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "Transaction_accountId_occurredAt_idx" ON "Transaction"("accountId", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_toAccountId_idx" ON "Transaction"("toAccountId");

-- CreateIndex
CREATE INDEX "Transaction_categoryId_idx" ON "Transaction"("categoryId");

-- CreateIndex
CREATE INDEX "Transaction_refundOfId_idx" ON "Transaction"("refundOfId");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_toAccountId_fkey" FOREIGN KEY ("toAccountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_refundOfId_fkey" FOREIGN KEY ("refundOfId") REFERENCES "Transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Users created before categories existed get the same defaults new users get at sign-up.
INSERT INTO "Category" ("id", "userId", "key", "name", "kind", "icon", "tone", "sortOrder")
SELECT gen_random_uuid(), u."id", d.key, d.name, d.kind::"CategoryKind", d.icon, d.tone, d.sort
FROM "User" u
CROSS JOIN (VALUES
    ('food', 'أكل وطلبات', 'EXPENSE', 'food', 'orange', 0),
    ('groceries', 'سوبرماركت', 'EXPENSE', 'cart', 'green', 1),
    ('transport', 'مواصلات', 'EXPENSE', 'car', 'amber', 2),
    ('bills', 'فواتير', 'EXPENSE', 'bolt', 'violet', 3),
    ('home', 'البيت', 'EXPENSE', 'home', 'blue', 4),
    ('shopping', 'تسوق', 'EXPENSE', 'bag', 'pink', 5),
    ('health', 'صحة', 'EXPENSE', 'heart', 'red', 6),
    ('fun', 'ترفيه', 'EXPENSE', 'game', 'teal', 7),
    ('education', 'تعليم', 'EXPENSE', 'book', 'blue', 8),
    ('telecom', 'موبايل ونت', 'EXPENSE', 'phone', 'violet', 9),
    ('gifts', 'هدايا ومناسبات', 'EXPENSE', 'gift', 'pink', 10),
    ('subscriptions', 'اشتراكات', 'EXPENSE', 'repeat', 'teal', 11),
    ('fees', 'رسوم', 'EXPENSE', 'receipt', 'gray', 12),
    ('other_expense', 'أخرى', 'EXPENSE', 'dots', 'gray', 13),
    ('salary', 'مرتب', 'INCOME', 'bank', 'blue', 14),
    ('freelance', 'شغل حر', 'INCOME', 'briefcase', 'green', 15),
    ('gift_income', 'هدية', 'INCOME', 'gift', 'pink', 16),
    ('investment', 'استثمار', 'INCOME', 'chart', 'green', 17),
    ('other_income', 'أخرى', 'INCOME', 'dots', 'gray', 18)
) AS d(key, name, kind, icon, tone, sort);
