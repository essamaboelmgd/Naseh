import '../../../core/format/format.dart';
import '../../../core/localization/app_language.dart';
import 'subscription_models.dart';

String localizedPlanName(String name, String nameEn) =>
    inEnglish ? nameEn : name;

String daysWord(int days) {
  if (days == 1) return tr('يوم', '1 day');
  if (days == 2) return tr('يومين', '2 days');
  if (days <= 10) {
    return tr('${formatCount(days)} أيام', '${formatCount(days)} days');
  }
  return tr('${formatCount(days)} يوم', '${formatCount(days)} days');
}

String planTermLabel(PlanTerm term) => switch (term.value) {
  'MONTH' => tr('شهر', 'Month'),
  'YEAR' => tr('سنة', 'Year'),
  'CUSTOM' => daysWord(term.days ?? 0),
  _ => term.label,
};

List<PlanTerm> soldTerms(Plan plan) => [
  if (plan.monthlyPrice > 0)
    PlanTerm(
      value: 'MONTH',
      label: tr('شهر', 'Month'),
      price: plan.monthlyPrice,
    ),
  if (plan.yearlyPrice > 0)
    PlanTerm(value: 'YEAR', label: tr('سنة', 'Year'), price: plan.yearlyPrice),
  if (plan.customDays != null &&
      plan.customPrice != null &&
      plan.customPrice! > 0)
    PlanTerm(
      value: 'CUSTOM',
      label: tr('مدة ثابتة', 'Fixed period'),
      price: plan.customPrice!,
      days: plan.customDays,
    ),
];

String _quota(int? value, String unit, String unlimited) =>
    value == null ? unlimited : '$value $unit';

/// Follows the web plan card order, with AI features first.
List<String> planHighlights(PlanLimits limits) => [
  if (limits.aiQuestionsPerMonth != 0)
    _quota(
      limits.aiQuestionsPerMonth,
      tr('سؤال لناصح في الشهر', 'questions to Naseh a month'),
      tr('اسأل ناصح بلا حد', 'Ask Naseh without limits'),
    ),
  if (limits.receiptScan)
    tr(
      'قراية الإيصالات والتسجيل بالصوت',
      'Receipt scanning and voice recording',
    ),
  _quota(
    limits.accounts,
    tr('حسابات', 'accounts'),
    tr('حسابات وعمليات بلا حد', 'Unlimited accounts and transactions'),
  ),
  _quota(
    limits.bankSenders,
    tr(
      'بنك بيتسجّل من رسايله على أندرويد',
      'banks recorded from messages on Android',
    ),
    tr(
      'تسجيل من رسايل كل البنوك على أندرويد',
      'Record messages from every bank on Android',
    ),
  ),
  _quota(
    limits.budgets,
    tr('ميزانيات', 'budgets'),
    tr('ميزانيات بلا حد', 'Unlimited budgets'),
  ),
  _quota(
    limits.goals,
    tr('أهداف', 'goals'),
    tr('أهداف بلا حد', 'Unlimited goals'),
  ),
  _quota(
    limits.holdings,
    tr('استثمارات', 'investments'),
    tr(
      'دهب وشهادات واستثمارات بلا حد',
      'Unlimited gold, certificates and investments',
    ),
  ),
  if (limits.familyMembers == null)
    tr('حساب عيلة بعدد أفراد بلا حد', 'Family account with unlimited people'),
  if (limits.familyMembers != null && limits.familyMembers! > 1)
    tr(
      'حساب عيلة لحد ${limits.familyMembers} أفراد',
      'Family account for up to ${limits.familyMembers} people',
    ),
  if (limits.statementImport)
    tr('استيراد كشوف الحساب', 'Import account statements'),
  if (limits.exports) tr('تصدير Excel وPDF', 'Export to Excel and PDF'),
];
