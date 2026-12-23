import 'subscription_models.dart';

const planNames = {
  PlanCode.free: 'مجاني',
  PlanCode.premium: 'بريميوم',
  PlanCode.family: 'العيلة',
};

String _quota(int? value, String unlimited, String Function(int) limited) =>
    value == null ? unlimited : limited(value);

/// Same wording as the web app's plan cards.
List<String> planHighlights(PlanLimits limits) => [
  _quota(limits.budgets, 'ميزانيات بلا حد', (n) => '$n ميزانيات'),
  _quota(limits.goals, 'أهداف بلا حد', (n) => '$n أهداف'),
  _quota(limits.bankSenders, 'كل البنوك والمحافظ', (n) => '$n بنك للرسايل'),
  if (limits.aiQuestionsPerMonth != 0)
    _quota(
      limits.aiQuestionsPerMonth,
      'أسئلة لناصح بلا حد',
      (n) => '$n سؤال لناصح في الشهر',
    ),
  if (limits.statementImport) 'استيراد كشوف الحساب',
  if (limits.receiptScan) 'قراية الإيصالات',
  if (limits.exports) 'تصدير Excel وPDF',
  if (limits.familyMembers == null) 'العيلة بلا حد',
  if (limits.familyMembers != null && limits.familyMembers! > 1)
    'لحد ${limits.familyMembers} أفراد',
];
