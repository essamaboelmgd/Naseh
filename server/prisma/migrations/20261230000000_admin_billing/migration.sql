-- A period given by a code or an offer.
ALTER TYPE "SubscriptionSource" ADD VALUE 'GIFT';

-- CreateEnum
CREATE TYPE "OrderTerm" AS ENUM ('MONTH', 'YEAR', 'CUSTOM');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "PromoKind" AS ENUM ('DISCOUNT_PERCENT', 'DISCOUNT_AMOUNT', 'SIGNUP_GIFT');

-- CreateEnum
CREATE TYPE "OfferAudience" AS ENUM ('NEW_ACCOUNTS', 'NEVER_RECORDED', 'NEW_OR_NEVER', 'FOUNDERS', 'ALL_FREE');

-- CreateEnum
CREATE TYPE "LedgerKind" AS ENUM ('EXPENSE', 'AD_SPEND', 'DISTRIBUTION');

-- CreateEnum
CREATE TYPE "BlockKind" AS ENUM ('PHONE', 'EMAIL', 'IP');

-- CreateEnum
CREATE TYPE "BroadcastAudience" AS ENUM ('ALL', 'FREE', 'PAID', 'GOVERNORATE', 'SELECTED');

-- DropForeignKey
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_planCode_fkey";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "governorate" VARCHAR(20),
ADD COLUMN     "referrer" VARCHAR(100),
ADD COLUMN     "signupClient" VARCHAR(10),
ADD COLUMN     "utmCampaign" VARCHAR(100),
ADD COLUMN     "utmContent" VARCHAR(100),
ADD COLUMN     "utmMedium" VARCHAR(100),
ADD COLUMN     "utmSource" VARCHAR(100);

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "broadcastId" UUID,
ADD COLUMN     "link" VARCHAR(200);

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "ip" VARCHAR(45);

-- Plan codes become text, keeping every row.
ALTER TABLE "Plan" ALTER COLUMN "code" TYPE VARCHAR(32) USING "code"::text;
ALTER TABLE "Subscription" ALTER COLUMN "planCode" TYPE VARCHAR(32) USING "planCode"::text;

ALTER TABLE "Plan" ADD COLUMN     "customDays" INTEGER,
ADD COLUMN     "customPrice" INTEGER,
ADD COLUMN     "description" VARCHAR(200) NOT NULL DEFAULT '',
ADD COLUMN     "descriptionEn" VARCHAR(200) NOT NULL DEFAULT '',
ADD COLUMN     "highlighted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "name" VARCHAR(60),
ADD COLUMN     "nameEn" VARCHAR(60);

UPDATE "Plan" SET
  "name" = CASE "code" WHEN 'FREE' THEN 'مجاني' WHEN 'PREMIUM' THEN 'بريميوم' ELSE 'العيلة' END,
  "nameEn" = CASE "code" WHEN 'FREE' THEN 'Free' WHEN 'PREMIUM' THEN 'Premium' ELSE 'Family' END,
  "description" = CASE "code"
    WHEN 'FREE' THEN 'كل اللي تحتاجه عشان تفهم فلوسك وتمشي على خطة.'
    WHEN 'PREMIUM' THEN 'كل حاجة في المجاني، ومعاها ناصح بيرد عليك ويقرا إيصالاتك وصوتك.'
    ELSE ''
  END,
  "descriptionEn" = CASE "code"
    WHEN 'FREE' THEN 'Everything you need to understand your money and follow a plan.'
    WHEN 'PREMIUM' THEN 'Everything in Free, plus Naseh answers you and reads your receipts and voice.'
    ELSE ''
  END,
  "highlighted" = "code" = 'PREMIUM',
  "active" = "active" AND "code" <> 'FAMILY';

ALTER TABLE "Plan" ALTER COLUMN "name" SET NOT NULL, ALTER COLUMN "nameEn" SET NOT NULL;

-- DropEnum
DROP TYPE "PlanCode";

-- CreateTable
CREATE TABLE "BillingMethod" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "account" VARCHAR(120) NOT NULL,
    "instructions" VARCHAR(300) NOT NULL DEFAULT '',
    "sortOrder" SMALLINT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BillingMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionOrder" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "planCode" VARCHAR(32) NOT NULL,
    "term" "OrderTerm" NOT NULL,
    "days" INTEGER NOT NULL,
    "listPrice" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "amount" INTEGER NOT NULL,
    "promoCodeId" UUID,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "source" "OrderSource" NOT NULL,
    "method" VARCHAR(60),
    "reference" VARCHAR(120),
    "note" VARCHAR(500),
    "reviewerId" UUID,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" VARCHAR(500),
    "refundedAt" TIMESTAMP(3),
    "subscriptionId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoCode" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "kind" "PromoKind" NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "planCode" VARCHAR(32),
    "days" INTEGER,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "maxUses" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "note" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromoCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromoRedemption" (
    "promoCodeId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "orderId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromoRedemption_pkey" PRIMARY KEY ("promoCodeId","userId")
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "message" VARCHAR(200) NOT NULL,
    "audience" "OfferAudience" NOT NULL,
    "planCode" VARCHAR(32) NOT NULL,
    "days" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfferClaim" (
    "offerId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "waitlistEntryId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferClaim_pkey" PRIMARY KEY ("offerId","userId")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" UUID NOT NULL,
    "kind" "LedgerKind" NOT NULL,
    "amount" BIGINT NOT NULL,
    "day" DATE NOT NULL,
    "category" VARCHAR(60),
    "partner" VARCHAR(60),
    "utmSource" VARCHAR(100),
    "utmCampaign" VARCHAR(100),
    "impressions" INTEGER,
    "clicks" INTEGER,
    "note" VARCHAR(300),
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlockEntry" (
    "id" UUID NOT NULL,
    "kind" "BlockKind" NOT NULL,
    "value" VARCHAR(254) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlockEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Broadcast" (
    "id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "link" VARCHAR(200),
    "audience" "BroadcastAudience" NOT NULL,
    "governorate" VARCHAR(20),
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "createdById" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionOrder_subscriptionId_key" ON "SubscriptionOrder"("subscriptionId");

-- CreateIndex
CREATE INDEX "SubscriptionOrder_userId_createdAt_idx" ON "SubscriptionOrder"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SubscriptionOrder_status_createdAt_idx" ON "SubscriptionOrder"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SubscriptionOrder_reviewedAt_idx" ON "SubscriptionOrder"("reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PromoCode_code_key" ON "PromoCode"("code");

-- CreateIndex
CREATE UNIQUE INDEX "PromoRedemption_orderId_key" ON "PromoRedemption"("orderId");

-- CreateIndex
CREATE INDEX "Offer_active_startsAt_endsAt_idx" ON "Offer"("active", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "OfferClaim_offerId_waitlistEntryId_key" ON "OfferClaim"("offerId", "waitlistEntryId");

-- CreateIndex
CREATE INDEX "LedgerEntry_day_idx" ON "LedgerEntry"("day");

-- CreateIndex
CREATE INDEX "LedgerEntry_kind_day_idx" ON "LedgerEntry"("kind", "day");

-- CreateIndex
CREATE UNIQUE INDEX "BlockEntry_kind_value_key" ON "BlockEntry"("kind", "value");

-- CreateIndex
CREATE INDEX "Broadcast_createdAt_idx" ON "Broadcast"("createdAt");

-- CreateIndex
CREATE INDEX "User_lastSeenAt_idx" ON "User"("lastSeenAt");

-- CreateIndex
CREATE INDEX "Notification_broadcastId_idx" ON "Notification"("broadcastId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "Broadcast"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planCode_fkey" FOREIGN KEY ("planCode") REFERENCES "Plan"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_planCode_fkey" FOREIGN KEY ("planCode") REFERENCES "Plan"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoCode" ADD CONSTRAINT "PromoCode_planCode_fkey" FOREIGN KEY ("planCode") REFERENCES "Plan"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "PromoCode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromoRedemption" ADD CONSTRAINT "PromoRedemption_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "SubscriptionOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_planCode_fkey" FOREIGN KEY ("planCode") REFERENCES "Plan"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferClaim" ADD CONSTRAINT "OfferClaim_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferClaim" ADD CONSTRAINT "OfferClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfferClaim" ADD CONSTRAINT "OfferClaim_waitlistEntryId_fkey" FOREIGN KEY ("waitlistEntryId") REFERENCES "WaitlistEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockEntry" ADD CONSTRAINT "BlockEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- One waiting request per person.
CREATE UNIQUE INDEX "SubscriptionOrder_one_pending" ON "SubscriptionOrder" ("userId") WHERE "status" = 'PENDING';

ALTER TABLE "SubscriptionOrder" ADD CONSTRAINT "SubscriptionOrder_amounts" CHECK ("listPrice" >= 0 AND "discount" >= 0 AND "amount" >= 0 AND "days" > 0);
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_amount" CHECK ("amount" > 0);
