UPDATE "Plan"
SET "limits" = "limits" || '{"accounts":null,"budgets":null,"goals":null,"holdings":null,"bankSenders":null,"familyMembers":null,"statementImport":true,"exports":true,"fullHistory":true}'::jsonb;

UPDATE "Plan"
SET "limits" = "limits" || '{"aiQuestionsPerMonth":0,"receiptScan":false}'::jsonb
WHERE "code" = 'FREE';
