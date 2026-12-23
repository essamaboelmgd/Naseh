import 'package:material_ui/material_ui.dart';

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

const budgetStatusLabels = {
  BudgetStatus.onTrack: 'ماشي كويس',
  BudgetStatus.near: 'قربت',
  BudgetStatus.over: 'عديت الحد',
};

const budgetPeriodLabels = {
  BudgetPeriod.weekly: 'أسبوعي',
  BudgetPeriod.monthly: 'شهري',
};

/// "باقي 300 ج.م · 50 ج.م في اليوم", or how far over the limit it is.
String budgetRemainingLine(Budget budget) {
  if (budget.isOver) {
    return 'عديت الحد بـ ${formatMoney(-budget.remaining)}';
  }
  return 'باقي ${formatMoney(budget.remaining)} · '
      '${formatWholeMoney(budget.dailyAllowance)} في اليوم';
}

String budgetDaysLeft(Budget budget) => 'فاضل ${dayCount(budget.daysLeft)}';
