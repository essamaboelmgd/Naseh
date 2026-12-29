ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

-- Every email stored so far came from an emailed code or a verified Google account.
UPDATE "User" SET "emailVerifiedAt" = CURRENT_TIMESTAMP WHERE "email" IS NOT NULL;

ALTER TABLE "WaitlistEntry"
    ADD COLUMN "position" INTEGER,
    ADD COLUMN "governorate" VARCHAR(20),
    ADD COLUMN "utmSource" VARCHAR(100),
    ADD COLUMN "utmMedium" VARCHAR(100),
    ADD COLUMN "utmCampaign" VARCHAR(100),
    ADD COLUMN "utmContent" VARCHAR(100);

UPDATE "WaitlistEntry" AS entry
SET "position" = ranked."position"
FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS "position"
    FROM "WaitlistEntry"
) AS ranked
WHERE ranked."id" = entry."id";

ALTER TABLE "WaitlistEntry" ALTER COLUMN "position" SET NOT NULL;

CREATE UNIQUE INDEX "WaitlistEntry_position_key" ON "WaitlistEntry"("position");
CREATE UNIQUE INDEX "WaitlistEntry_email_key" ON "WaitlistEntry"("email");

CREATE TABLE "VisitCount" (
    "day" DATE NOT NULL,
    "source" VARCHAR(100) NOT NULL,
    "campaign" VARCHAR(100) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VisitCount_pkey" PRIMARY KEY ("day", "source", "campaign")
);
