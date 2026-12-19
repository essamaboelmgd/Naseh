CREATE TYPE "TaskKind" AS ENUM ('TASK', 'APPOINTMENT');
CREATE TYPE "TaskPriority" AS ENUM ('NORMAL', 'IMPORTANT');

CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" VARCHAR(80) NOT NULL,
    "kind" "TaskKind" NOT NULL DEFAULT 'TASK',
    "dueAt" TIMESTAMP(3),
    "priority" "TaskPriority" NOT NULL DEFAULT 'NORMAL',
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "amount" BIGINT,
    "currency" CHAR(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Task_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Task_amount_currency_check" CHECK (
      ("amount" IS NULL AND "currency" IS NULL) OR
      ("amount" IS NOT NULL AND "amount" > 0 AND "currency" IS NOT NULL)
    ),
    CONSTRAINT "Task_appointment_due_check" CHECK ("kind" <> 'APPOINTMENT' OR "dueAt" IS NOT NULL)
);

CREATE INDEX "Task_userId_dueAt_idx" ON "Task"("userId", "dueAt");
ALTER TABLE "Task" ADD CONSTRAINT "Task_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
