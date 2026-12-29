import 'subscription_models.dart';
import '../../../core/localization/app_language.dart';

Map<PlanCode, String> get planNames => {
  PlanCode.free: tr('مجاني', 'Free'),
  PlanCode.premium: tr('بريميوم', 'Premium'),
  PlanCode.family: tr('العيلة', 'Family'),
};

String _quota(int? value, String unlimited, String Function(int) limited) =>
    value == null ? unlimited : limited(value);

/// Same wording as the web app's plan cards.
List<String> planHighlights(PlanLimits limits) => [
  _quota(
    limits.budgets,
    'ميزانيات بلا حد',
    (n) => tr('$n ميزانيات', '$n budgets'),
  ),
  _quota(limits.goals, 'أهداف بلا حد', (n) => tr('$n أهداف', '$n goals')),
  _quota(
    limits.bankSenders,
    'كل البنوك والمحافظ',
    (n) => tr('$n بنك للرسايل', 'Banks for messages: $n'),
  ),
  if (limits.aiQuestionsPerMonth != 0)
    _quota(
      limits.aiQuestionsPerMonth,
      'أسئلة لناصح بلا حد',
      (n) => tr('$n سؤال لناصح في الشهر', '$n questions to Naseh a month'),
    ),
  if (limits.statementImport) 'استيراد كشوف الحساب',
  if (limits.receiptScan) 'قراية الإيصالات',
  if (limits.exports) 'تصدير Excel وPDF',
  if (limits.familyMembers == null) 'العيلة بلا حد',
  if (limits.familyMembers != null && limits.familyMembers! > 1)
    tr(
      'لحد ${limits.familyMembers} أفراد',
      'Up to ${limits.familyMembers} people',
    ),
];
