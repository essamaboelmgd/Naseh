import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/planning_models.dart';
import '../../recurring/application/due_label.dart';

Color budgetColor(BudgetStatus status) => switch (status) {
  BudgetStatus.onTrack => NasehColors.brand500,
  BudgetStatus.near => NasehColors.warning500,
  BudgetStatus.over => NasehColors.danger500,
};

Color budgetTint(BudgetStatus status) => switch (status) {
  BudgetStatus.onTrack => NasehColors.brand50,
  BudgetStatus.near => NasehColors.warning50,
  BudgetStatus.over => NasehColors.danger50,
};

Map<BudgetStatus, String> get budgetStatusLabels => {
  BudgetStatus.onTrack: tr('ماشي كويس', 'On track'),
  BudgetStatus.near: tr('قربت', 'Close to the limit'),
  BudgetStatus.over: tr('عديت الحد', 'Over budget'),
};

Map<BudgetPeriod, String> get budgetPeriodLabels => {
  BudgetPeriod.weekly: tr('أسبوعي', 'Weekly'),
  BudgetPeriod.monthly: tr('شهري', 'Monthly'),
};

/// "باقي 300 ج.م · 50 ج.م في اليوم", or how far over the limit it is.
String budgetRemainingLine(Budget budget) {
  if (budget.isOver) {
    return tr(
      'عديت الحد بـ ${formatMoney(-budget.remaining)}',
      'Over budget by ${formatMoney(-budget.remaining)}',
    );
  }
  return tr(
    'باقي ${formatMoney(budget.remaining)} · ${formatWholeMoney(budget.dailyAllowance)} في اليوم',
    '${formatMoney(budget.remaining)} left · ${formatWholeMoney(budget.dailyAllowance)} per day',
  );
}

String budgetDaysLeft(Budget budget) => tr(
  'فاضل ${dayCount(budget.daysLeft)}',
  '${dayCount(budget.daysLeft)} left',
);
