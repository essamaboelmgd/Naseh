import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/planning_models.dart';

const minAlertPercent = 50;
const maxAlertPercent = 100;
const defaultAlertPercent = 80;

enum BudgetField { name, amount, categories }

typedef BudgetErrors = Map<BudgetField, String>;

/// Everything the add/edit budget sheet collects.
class BudgetForm {
  const BudgetForm({
    this.name = '',
    this.amount = '',
    this.period = BudgetPeriod.monthly,
    this.categoryIds = const {},
    this.alertPercent = defaultAlertPercent,
  });

  factory BudgetForm.editing(Budget budget) => BudgetForm(
    name: budget.name,
    amount: toInputText(budget.amount),
    period: budget.period,
    categoryIds: {for (final category in budget.categories) category.id},
    alertPercent: budget.alertPercent.clamp(minAlertPercent, maxAlertPercent),
  );

  final String name;
  final String amount;
  final BudgetPeriod period;
  final Set<String> categoryIds;
  final int alertPercent;

  BudgetForm copyWith({
    String? name,
    String? amount,
    BudgetPeriod? period,
    Set<String>? categoryIds,
    int? alertPercent,
  }) => BudgetForm(
    name: name ?? this.name,
    amount: amount ?? this.amount,
    period: period ?? this.period,
    categoryIds: categoryIds ?? this.categoryIds,
    alertPercent: alertPercent ?? this.alertPercent,
  );

  BudgetForm toggleCategory(String id) => copyWith(
    categoryIds: categoryIds.contains(id)
        ? ({...categoryIds}..remove(id))
        : {...categoryIds, id},
  );
}

BudgetErrors validateBudget(BudgetForm form) {
  final errors = <BudgetField, String>{};
  if (form.name.trim().length < 2) {
    errors[BudgetField.name] = tr(
      'اكتب اسم للميزانية.',
      'Enter a budget name.',
    );
  }
  if (parsePiastres(form.amount) == null) {
    errors[BudgetField.amount] = tr(
      'اكتب مبلغ أكبر من صفر.',
      'Enter an amount greater than zero.',
    );
  }
  if (form.categoryIds.isEmpty) {
    errors[BudgetField.categories] = tr(
      'اختار فئة واحدة على الأقل.',
      'Choose at least one category.',
    );
  }
  return errors;
}

Json toBudgetBody(BudgetForm form) => {
  'name': form.name.trim(),
  'amount': parsePiastres(form.amount)!,
  'period': form.period.api,
  'categoryIds': form.categoryIds.toList(),
  'alertPercent': form.alertPercent,
};
