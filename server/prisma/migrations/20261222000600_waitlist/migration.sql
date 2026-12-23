CREATE TABLE "WaitlistEntry" (
    "id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "phone" TEXT NOT NULL,
    "email" VARCHAR(254),
    "source" VARCHAR(10) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WaitlistEntry_source_check" CHECK ("source" IN ('web', 'mobile'))
);

CREATE UNIQUE INDEX "WaitlistEntry_phone_key" ON "WaitlistEntry"("phone");

CREATE INDEX "WaitlistEntry_createdAt_idx" ON "WaitlistEntry"("createdAt");
