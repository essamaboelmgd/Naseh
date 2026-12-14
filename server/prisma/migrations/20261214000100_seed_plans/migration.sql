-- Starting plans. Prices are in piastres and can be changed from the admin console.
INSERT INTO "Plan" ("code", "monthlyPrice", "yearlyPrice", "sortOrder", "limits") VALUES
  ('FREE', 0, 0, 0, '{"accounts": null, "budgets": 3, "goals": 2, "bankSenders": 1, "aiQuestionsPerMonth": 10, "familyMembers": 1, "statementImport": false, "receiptScan": false, "exports": false, "fullHistory": false}'),
  ('PREMIUM', 7900, 59900, 1, '{"accounts": null, "budgets": null, "goals": null, "bankSenders": null, "aiQuestionsPerMonth": null, "familyMembers": 1, "statementImport": true, "receiptScan": true, "exports": true, "fullHistory": true}'),
  ('FAMILY', 11900, 89900, 2, '{"accounts": null, "budgets": null, "goals": null, "bankSenders": null, "aiQuestionsPerMonth": null, "familyMembers": 5, "statementImport": true, "receiptScan": true, "exports": true, "fullHistory": true}');
