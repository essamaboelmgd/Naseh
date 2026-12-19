CREATE TYPE "ThemePreference" AS ENUM ('system', 'light', 'dark');
ALTER TABLE "Session" ADD COLUMN "authenticatedAt" TIMESTAMP(3) NOT NULL DEFAULT '1970-01-01 00:00:00';
ALTER TABLE "Session" ALTER COLUMN "authenticatedAt" SET DEFAULT CURRENT_TIMESTAMP;
UPDATE "Plan" SET "limits" = jsonb_set("limits", '{exports}', 'true'::jsonb) WHERE "code" = 'FREE';
ALTER TABLE "User" ADD COLUMN "theme" "ThemePreference" NOT NULL DEFAULT 'system';
ALTER TABLE "AuditLog" DROP CONSTRAINT "AuditLog_actorId_fkey";
ALTER TABLE "AuditLog" ALTER COLUMN "actorId" DROP NOT NULL;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
