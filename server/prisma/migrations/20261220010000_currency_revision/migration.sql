ALTER TABLE "User" ADD COLUMN "currencyRevision" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD CONSTRAINT "User_currencyRevision_nonnegative" CHECK ("currencyRevision" >= 0);
