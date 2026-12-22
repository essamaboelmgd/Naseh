ALTER TABLE "PlanSettings"
  ADD COLUMN "customInvestmentsPercent" SMALLINT,
  ADD COLUMN "customDebtsPercent" SMALLINT,
  ADD COLUMN "investmentSplit" JSONB,
  DROP CONSTRAINT "PlanSettings_custom_allocation_check";

ALTER TABLE "PlanSettings"
  ADD CONSTRAINT "PlanSettings_custom_allocation_check" CHECK (
    ("customEssentialsPercent" IS NULL AND "customWantsPercent" IS NULL AND "customSavingsPercent" IS NULL
      AND "customInvestmentsPercent" IS NULL AND "customDebtsPercent" IS NULL)
    OR ("customEssentialsPercent" IS NOT NULL AND "customWantsPercent" IS NOT NULL AND "customSavingsPercent" IS NOT NULL
      AND "customEssentialsPercent" BETWEEN 0 AND 100 AND "customWantsPercent" BETWEEN 0 AND 100
      AND "customSavingsPercent" BETWEEN 0 AND 100
      AND COALESCE("customInvestmentsPercent", 0) BETWEEN 0 AND 100
      AND COALESCE("customDebtsPercent", 0) BETWEEN 0 AND 100
      AND "customEssentialsPercent" + "customWantsPercent" + "customSavingsPercent"
        + COALESCE("customInvestmentsPercent", 0) + COALESCE("customDebtsPercent", 0) = 100)
  ),
  ADD CONSTRAINT "PlanSettings_investment_split_check" CHECK (
    "investmentSplit" IS NULL OR jsonb_typeof("investmentSplit") = 'array'
  );
