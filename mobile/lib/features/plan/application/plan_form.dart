import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/plan_models.dart';

const minSavingsPercent = 1;
const maxSavingsPercent = 90;
const minEmergencyMonths = 1;
const maxEmergencyMonths = 24;

/// What the plan settings sheet collects.
class PlanForm {
  const PlanForm({
    required this.strategy,
    required this.savingsPercent,
    required this.emergencyMonths,
    this.expectedIncome = '',
    this.allocation,
    this.investmentPercent,
  });

  factory PlanForm.from(PlanSettings settings) => PlanForm(
    strategy: settings.strategy,
    allocation: settings.allocation,
    investmentPercent: settings.investmentPercent,
    savingsPercent: settings.savingsPercent.clamp(
      minSavingsPercent,
      maxSavingsPercent,
    ),
    emergencyMonths: settings.emergencyMonths.clamp(
      minEmergencyMonths,
      maxEmergencyMonths,
    ),
    expectedIncome: settings.expectedIncome == null
        ? ''
        : toInputText(settings.expectedIncome!),
  );

  final PlanStrategy strategy;
  final int savingsPercent;
  final int emergencyMonths;
  final PlanAllocation? allocation;
  final int? investmentPercent;

  /// Empty lets the server work the income out.
  final String expectedIncome;

  PlanForm copyWith({
    PlanStrategy? strategy,
    int? savingsPercent,
    int? emergencyMonths,
    String? expectedIncome,
    PlanAllocation? Function()? allocation,
    int? investmentPercent,
  }) => PlanForm(
    strategy: strategy ?? this.strategy,
    allocation: allocation == null ? this.allocation : allocation(),
    investmentPercent: investmentPercent ?? this.investmentPercent,
    savingsPercent: savingsPercent ?? this.savingsPercent,
    emergencyMonths: emergencyMonths ?? this.emergencyMonths,
    expectedIncome: expectedIncome ?? this.expectedIncome,
  );
}

String? validatePlan(PlanForm form) {
  final income = form.expectedIncome.trim();
  if (income.isNotEmpty && parsePiastres(income) == null) {
    return 'اكتب دخل صح، أو سيبه فاضي.';
  }
  final allocation = form.allocation;
  if (allocation != null &&
      ([
            allocation.essentials,
            allocation.wants,
            allocation.savings,
          ].any((value) => value < 0 || value > 100) ||
          allocation.essentials + allocation.wants + allocation.savings !=
              100)) {
    return 'لازم مجموع نسب الخطة يكون 100%.';
  }
  return null;
}

Json toPlanBody(PlanForm form) => {
  'strategy': form.strategy.api,
  if (form.allocation != null) 'allocation': form.allocation!.toJson(),
  if (form.investmentPercent != null)
    'investmentPercent': form.investmentPercent,
  'savingsPercent': form.savingsPercent,
  'emergencyMonths': form.emergencyMonths,
  'expectedIncome': form.expectedIncome.trim().isEmpty
      ? null
      : parsePiastres(form.expectedIncome),
};
