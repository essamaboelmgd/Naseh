import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/plan_models.dart';
import '../../../core/localization/app_language.dart';

const minSavingsPercent = 1;
const maxSavingsPercent = 90;
const minEmergencyMonths = 1;
const maxEmergencyMonths = 24;
const fullShare = 100;

/// What the plan settings sheet collects: the income and the emergency target.
class PlanForm {
  const PlanForm({required this.emergencyMonths, this.expectedIncome = ''});

  factory PlanForm.from(PlanSettings settings) => PlanForm(
    emergencyMonths: settings.emergencyMonths.clamp(
      minEmergencyMonths,
      maxEmergencyMonths,
    ),
    expectedIncome: settings.expectedIncome == null
        ? ''
        : toInputText(settings.expectedIncome!),
  );

  final int emergencyMonths;

  /// Empty lets the server work the income out.
  final String expectedIncome;

  PlanForm copyWith({int? emergencyMonths, String? expectedIncome}) => PlanForm(
    emergencyMonths: emergencyMonths ?? this.emergencyMonths,
    expectedIncome: expectedIncome ?? this.expectedIncome,
  );
}

String? validatePlan(PlanForm form) {
  final income = form.expectedIncome.trim();
  if (income.isNotEmpty && parsePiastres(income) == null) {
    return tr(
      'اكتب دخل صح، أو سيبه فاضي.',
      'Enter a valid income, or leave it empty.',
    );
  }
  return null;
}

/// Only the fields this sheet owns, so a custom split stays as it is.
Json toPlanBody(PlanForm form) => {
  'emergencyMonths': form.emergencyMonths,
  'expectedIncome': form.expectedIncome.trim().isEmpty
      ? null
      : parsePiastres(form.expectedIncome),
};

/// Where a set of percentages stands against 100.
enum ShareState { complete, short, over }

/// Percentages the user types for each part of a split, before saving.
class ShareDraft<K> {
  const ShareDraft(this.percents);

  final Map<K, int> percents;

  int get total => percents.values.fold(0, (sum, value) => sum + value);

  ShareState get state => total == fullShare
      ? ShareState.complete
      : total < fullShare
      ? ShareState.short
      : ShareState.over;

  /// How far the total is from 100, always positive.
  int get gap => (fullShare - total).abs();

  ShareDraft<K> set(K key, int percent) =>
      ShareDraft({...percents, key: percent.clamp(0, fullShare)});

  /// Puts whatever is missing to reach 100 on [key].
  ShareDraft<K> fillWith(K key) =>
      set(key, (percents[key] ?? 0) + fullShare - total);
}

typedef SplitDraft = ShareDraft<BucketKey>;
typedef InvestmentDraft = ShareDraft<InvestmentKind>;

SplitDraft splitDraftOf(PlanSettings settings, StrategySplit? current) {
  final allocation = settings.allocation;
  if (allocation != null) return ShareDraft(allocation.asMap);
  return ShareDraft({
    for (final key in BucketKey.values) key: current?.percents[key] ?? 0,
  });
}

InvestmentDraft investmentDraftOf(List<InvestmentShare>? split) => ShareDraft({
  for (final kind in InvestmentKind.values)
    kind: split?.where((share) => share.kind == kind).firstOrNull?.percent ?? 0,
});

Json customSplitBody(SplitDraft draft) => {
  'allocation': PlanAllocation.fromMap(draft.percents).toJson(),
};

Json presetBody(PlanStrategy strategy, int savingsPercent) => {
  'strategy': strategy.api,
  'allocation': null,
  if (strategy == PlanStrategy.payYourselfFirst)
    'savingsPercent': savingsPercent.clamp(
      minSavingsPercent,
      maxSavingsPercent,
    ),
};

List<Json> investmentSplitJson(InvestmentDraft draft) => [
  for (final kind in InvestmentKind.values)
    if ((draft.percents[kind] ?? 0) > 0)
      InvestmentShare(kind: kind, percent: draft.percents[kind]!).toJson(),
];

/// The investment sheet's body; an all-zero split clears it.
Json investmentBody(InvestmentDraft draft, {int? percentOfSavings}) => {
  'investmentSplit': draft.total == 0 ? null : investmentSplitJson(draft),
  'investmentPercent': ?percentOfSavings,
};
