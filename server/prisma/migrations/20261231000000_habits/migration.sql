CREATE TYPE "HabitIcon" AS ENUM ('MOSQUE', 'BOOK', 'WATER', 'GYM', 'WALK', 'SLEEP', 'STUDY', 'MONEY', 'HEART', 'STAR');

CREATE TABLE "Habit" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" VARCHAR(60) NOT NULL,
    "icon" "HabitIcon" NOT NULL DEFAULT 'STAR',
    "weekdays" INTEGER[],
    "startsOn" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HabitCheck" (
    "habitId" UUID NOT NULL,
    "day" DATE NOT NULL,
    CONSTRAINT "HabitCheck_pkey" PRIMARY KEY ("habitId","day")
);

CREATE INDEX "Habit_userId_position_idx" ON "Habit"("userId", "position");
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HabitCheck" ADD CONSTRAINT "HabitCheck_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
