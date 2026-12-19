ALTER TABLE "Task" ADD COLUMN "reservedAt" TIMESTAMP(3), ADD COLUMN "remindAt" TIMESTAMP(3);
ALTER TABLE "Task" ADD CONSTRAINT "Task_reservation_check" CHECK (
  "reservedAt" IS NULL OR ("amount" IS NOT NULL AND "currency" IS NOT NULL AND "dueAt" IS NOT NULL AND NOT "completed")
);
