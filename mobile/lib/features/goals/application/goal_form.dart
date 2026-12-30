import 'package:intl/intl.dart' show DateFormat;

import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/goal_models.dart';
import '../../../core/localization/app_language.dart';

enum GoalField { name, target, monthly }

typedef GoalErrors = Map<GoalField, String>;

final _dateKey = DateFormat('yyyy-MM-dd');

/// Everything the new or edit goal sheet collects.
class GoalForm {
  const GoalForm({
    this.name = '',
    this.target = '',
    this.monthly = '',
    this.deadline,
    this.icon = 'sparkles',
    this.tone = 'green',
    this.note = '',
    this.priority = false,
    this.emergency = false,
  });

  factory GoalForm.editing(Goal goal) => GoalForm(
    name: goal.name,
    target: toInputText(goal.targetAmount),
    monthly: goal.monthlyContribution == 0
        ? ''
        : toInputText(goal.monthlyContribution),
    deadline: goal.deadline,
    icon: goal.icon,
    tone: goal.tone,
    note: goal.note ?? '',
    priority: goal.priority,
    emergency: goal.isEmergency,
  );

  final String name;
  final String target;
  final String monthly;
  final DateTime? deadline;
  final String icon;
  final String tone;
  final String note;
  final bool priority;
  final bool emergency;

  GoalForm copyWith({
    String? name,
    String? target,
    String? monthly,
    DateTime? Function()? deadline,
    String? icon,
    String? tone,
    String? note,
    bool? priority,
    bool? emergency,
  }) => GoalForm(
    name: name ?? this.name,
    target: target ?? this.target,
    monthly: monthly ?? this.monthly,
    deadline: deadline == null ? this.deadline : deadline(),
    icon: icon ?? this.icon,
    tone: tone ?? this.tone,
    note: note ?? this.note,
    priority: priority ?? this.priority,
    emergency: emergency ?? this.emergency,
  );
}

GoalErrors validateGoal(GoalForm form) {
  final errors = <GoalField, String>{};
  if (form.name.trim().length < 2) {
    errors[GoalField.name] = tr('اكتب اسم للهدف.', 'Enter a goal name.');
  }
  if (parsePiastres(form.target) == null) {
    errors[GoalField.target] = tr(
      'اكتب مبلغ أكبر من صفر.',
      'Enter an amount greater than zero.',
    );
  }
  if (form.monthly.trim().isNotEmpty && parsePiastres(form.monthly) == null) {
    errors[GoalField.monthly] = tr(
      'اكتب مبلغ صح، أو سيبه فاضي.',
      'Enter a valid amount or leave it blank.',
    );
  }
  return errors;
}

/// The body for creating a goal; [editing] leaves out what cannot change.
Json toGoalBody(GoalForm form, {bool editing = false}) => {
  if (!editing && form.emergency) 'kind': GoalKind.emergency.api,
  'name': form.name.trim(),
  'icon': form.icon,
  'tone': form.tone,
  'note': form.note.trim().isEmpty ? null : form.note.trim(),
  'priority': form.priority,
  'targetAmount': parsePiastres(form.target)!,
  'monthlyContribution': form.monthly.trim().isEmpty
      ? 0
      : parsePiastres(form.monthly)!,
  'deadline': form.deadline == null ? null : _dateKey.format(form.deadline!),
};

enum ContributionField { amount }

/// What the deposit and withdraw sheet collects.
class ContributionForm {
  const ContributionForm({
    required this.type,
    this.amount = '',
    this.accountId = '',
    this.note = '',
    required this.date,
  });

  final ContributionType type;
  final String amount;

  /// Empty when no account is named.
  final String accountId;
  final String note;
  final DateTime date;

  ContributionForm copyWith({
    String? amount,
    String? accountId,
    String? note,
    DateTime? date,
  }) => ContributionForm(
    type: type,
    amount: amount ?? this.amount,
    accountId: accountId ?? this.accountId,
    note: note ?? this.note,
    date: date ?? this.date,
  );
}

String? validateContribution(ContributionForm form) =>
    parsePiastres(form.amount) == null
    ? tr('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.')
    : null;

Json toContributionBody(ContributionForm form) => {
  'type': form.type.api,
  'amount': parsePiastres(form.amount)!,
  'accountId': form.accountId.isEmpty ? null : form.accountId,
  'note': form.note.trim().isEmpty ? null : form.note.trim(),
  'occurredAt': form.date.toUtc().toIso8601String(),
};

/// Only what the edit changed, as the server takes it.
Json contributionChanges(ContributionForm form, GoalContribution original) {
  final amount = parsePiastres(form.amount)!;
  final accountId = form.accountId.isEmpty ? null : form.accountId;
  final note = form.note.trim();
  return {
    if (amount != original.amount) 'amount': amount,
    if (accountId != original.account?.id) 'accountId': accountId,
    if (note != (original.note ?? '')) 'note': note.isEmpty ? null : note,
    if (!form.date.isAtSameMomentAs(original.occurredAt))
      'occurredAt': form.date.toUtc().toIso8601String(),
  };
}
