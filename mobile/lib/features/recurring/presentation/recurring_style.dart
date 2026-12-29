import 'package:material_ui/material_ui.dart';
import '../../../core/localization/app_language.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/due_label.dart';

Map<RecurringKind, String> get recurringKindLabels => {
  RecurringKind.bill: tr('فاتورة', 'Bill'),
  RecurringKind.subscription: tr('اشتراك', 'Subscription'),
  RecurringKind.installment: tr('قسط', 'Installment'),
};

Map<RecurringKind, String> get recurringKindPlurals => {
  RecurringKind.bill: tr('فواتير', 'Bills'),
  RecurringKind.subscription: tr('اشتراكات', 'Subscriptions'),
  RecurringKind.installment: tr('أقساط', 'Installments'),
};

Map<RecurringFrequency, String> get frequencyLabels => {
  RecurringFrequency.weekly: tr('كل أسبوع', 'Weekly'),
  RecurringFrequency.monthly: tr('كل شهر', 'Every month'),
  RecurringFrequency.quarterly: tr('كل 3 شهور', 'Every 3 months'),
  RecurringFrequency.yearly: tr('كل سنة', 'Every year'),
};

Map<RecurringFrequency, String> get frequencyAdjectives => {
  RecurringFrequency.weekly: tr('أسبوعي', 'Weekly'),
  RecurringFrequency.monthly: tr('شهري', 'Monthly'),
  RecurringFrequency.quarterly: tr('ربع سنوي', 'Quarterly'),
  RecurringFrequency.yearly: tr('سنوي', 'Yearly'),
};

/// The Arabic names are short already; English keeps three letters.
String shortWeekdayName(DateTime day) {
  final name = weekdayNames[day.weekday - 1];
  return inEnglish ? name.substring(0, 3) : name;
}

/// Indexed by [DateTime.weekday] - 1.
List<String> get weekdayNames => [
  tr('اتنين', 'Monday'),
  tr('تلات', 'Tuesday'),
  tr('أربع', 'Wednesday'),
  tr('خميس', 'Thursday'),
  tr('جمعة', 'Friday'),
  tr('سبت', 'Saturday'),
  tr('أحد', 'Sunday'),
];

Map<OccurrenceStatus, String> get occurrenceLabels => {
  OccurrenceStatus.paid: tr('اتدفعت', 'Paid'),
  OccurrenceStatus.paidOutside: tr('اتدفعت برّه', 'Paid outside Naseh'),
  OccurrenceStatus.skipped: tr('اتخطّت', 'Skipped'),
};

const _kindIcons = {
  RecurringKind.bill: Lucide.receipt,
  RecurringKind.subscription: Lucide.repeat,
  RecurringKind.installment: Lucide.cash,
};

const _kindTones = {
  RecurringKind.bill: 'blue',
  RecurringKind.subscription: 'violet',
  RecurringKind.installment: 'orange',
};

IconBadge recurringBadge(RecurringKind kind, {double size = 40}) =>
    IconBadge(icon: _kindIcons[kind]!, tone: _kindTones[kind]!, size: size);

Color recurringColor(RecurringStatus status) => switch (status) {
  RecurringStatus.overdue => NasehColors.danger500,
  RecurringStatus.dueSoon => NasehColors.warning500,
  RecurringStatus.upcoming => NasehColors.ink600,
  RecurringStatus.finished => NasehColors.brand600,
};

Color recurringTint(RecurringStatus status) => switch (status) {
  RecurringStatus.overdue => NasehColors.danger50,
  RecurringStatus.dueSoon => NasehColors.warning50,
  RecurringStatus.upcoming => NasehColors.bgSoft,
  RecurringStatus.finished => NasehColors.brand50,
};

/// "النهارده", "متأخر يومين", or "خلص" once every installment is paid.
String recurringDueText(Recurring item) =>
    item.finished ? tr('خلص', 'Finished') : dueLabel(item.daysUntilDue);

/// "3 من 12", or null when this is not an installment plan.
String? installmentProgressText(Recurring item) {
  final progress = item.installment;
  if (progress == null) return null;
  return tr(
    '${formatCount(progress.paidCount)} من ${formatCount(progress.total)}',
    '${formatCount(progress.paidCount)} of ${formatCount(progress.total)}',
  );
}
