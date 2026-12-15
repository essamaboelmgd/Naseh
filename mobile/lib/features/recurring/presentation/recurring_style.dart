import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/format/format.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../application/due_label.dart';

const recurringKindLabels = {
  RecurringKind.bill: 'فاتورة',
  RecurringKind.subscription: 'اشتراك',
  RecurringKind.installment: 'قسط',
};

const recurringKindPlurals = {
  RecurringKind.bill: 'فواتير',
  RecurringKind.subscription: 'اشتراكات',
  RecurringKind.installment: 'أقساط',
};

const frequencyLabels = {
  RecurringFrequency.weekly: 'كل أسبوع',
  RecurringFrequency.monthly: 'كل شهر',
  RecurringFrequency.quarterly: 'كل 3 شهور',
  RecurringFrequency.yearly: 'كل سنة',
};

const frequencyAdjectives = {
  RecurringFrequency.weekly: 'أسبوعي',
  RecurringFrequency.monthly: 'شهري',
  RecurringFrequency.quarterly: 'ربع سنوي',
  RecurringFrequency.yearly: 'سنوي',
};

/// Indexed by [DateTime.weekday] - 1.
const weekdayNames = ['اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت', 'أحد'];

const occurrenceLabels = {
  OccurrenceStatus.paid: 'اتدفعت',
  OccurrenceStatus.paidOutside: 'اتدفعت برّه',
  OccurrenceStatus.skipped: 'اتخطّت',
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
    item.finished ? 'خلص' : dueLabel(item.daysUntilDue);

/// "3 من 12", or null when this is not an installment plan.
String? installmentProgressText(Recurring item) {
  final progress = item.installment;
  if (progress == null) return null;
  return '${formatCount(progress.paidCount)} من ${formatCount(progress.total)}';
}
