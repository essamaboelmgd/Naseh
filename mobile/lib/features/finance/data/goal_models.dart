import '../../../core/network/api_client.dart' show Json;
import 'finance_models.dart';
import 'json_helpers.dart';

enum GoalKind {
  emergency('EMERGENCY'),
  custom('CUSTOM');

  const GoalKind(this.api);

  final String api;

  static GoalKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value);
}

enum GoalStatus {
  onTrack('ON_TRACK'),
  behind('BEHIND'),
  done('DONE');

  const GoalStatus(this.api);

  final String api;

  static GoalStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

enum ContributionType {
  deposit('DEPOSIT'),
  withdrawal('WITHDRAWAL');

  const ContributionType(this.api);

  final String api;

  static ContributionType parse(Object? value) =>
      values.firstWhere((type) => type.api == value);
}

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.parse(value as String);

class Goal {
  const Goal({
    required this.id,
    required this.kind,
    required this.name,
    required this.icon,
    required this.tone,
    required this.note,
    required this.priority,
    required this.targetAmount,
    required this.savedAmount,
    required this.remainingAmount,
    required this.percent,
    required this.monthlyContribution,
    required this.deadline,
    required this.monthsLeft,
    required this.monthlyNeeded,
    required this.shortfall,
    required this.etaDate,
    required this.etaMonths,
    required this.status,
    required this.completedAt,
    required this.monthsToComplete,
    required this.lastContributionAt,
    required this.archived,
    required this.createdAt,
  });

  factory Goal.fromJson(Json json) => Goal(
    id: json['id']! as String,
    kind: GoalKind.parse(json['kind']),
    name: json['name']! as String,
    icon: json['icon']! as String,
    tone: json['tone']! as String,
    note: json['note'] as String?,
    priority: json['priority']! as bool,
    targetAmount: json['targetAmount']! as int,
    savedAmount: json['savedAmount']! as int,
    remainingAmount: json['remainingAmount']! as int,
    percent: json['percent']! as int,
    monthlyContribution: json['monthlyContribution']! as int,
    deadline: _date(json['deadline']),
    monthsLeft: json['monthsLeft'] as int?,
    monthlyNeeded: json['monthlyNeeded'] as int?,
    shortfall: json['shortfall'] as int?,
    etaDate: _date(json['etaDate']),
    etaMonths: json['etaMonths'] as int?,
    status: GoalStatus.parse(json['status']),
    completedAt: _date(json['completedAt']),
    monthsToComplete: json['monthsToComplete'] as int?,
    lastContributionAt: _date(json['lastContributionAt']),
    archived: json['archived']! as bool,
    createdAt: DateTime.parse(json['createdAt']! as String),
  );

  final String id;
  final GoalKind kind;
  final String name;

  /// One of the API's icon keys.
  final String icon;
  final String tone;
  final String? note;
  final bool priority;
  final int targetAmount;

  /// Deposits minus withdrawals.
  final int savedAmount;
  final int remainingAmount;

  /// 0 to 100.
  final int percent;

  /// What the user plans to set aside each month.
  final int monthlyContribution;
  final DateTime? deadline;
  final int? monthsLeft;

  /// What to set aside each month to arrive by the deadline.
  final int? monthlyNeeded;

  /// [monthlyNeeded] minus [monthlyContribution], never negative.
  final int? shortfall;

  /// When the planned monthly contribution gets there.
  final DateTime? etaDate;
  final int? etaMonths;
  final GoalStatus status;
  final DateTime? completedAt;
  final int? monthsToComplete;
  final DateTime? lastContributionAt;
  final bool archived;
  final DateTime createdAt;

  bool get isDone => status == GoalStatus.done;
  bool get isEmergency => kind == GoalKind.emergency;
}

class GoalContribution {
  const GoalContribution({
    required this.id,
    required this.goalId,
    required this.type,
    required this.amount,
    required this.account,
    required this.note,
    required this.occurredAt,
  });

  factory GoalContribution.fromJson(Json json) => GoalContribution(
    id: json['id']! as String,
    goalId: json['goalId']! as String,
    type: ContributionType.parse(json['type']),
    amount: json['amount']! as int,
    account: json['account'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['account'])),
    note: json['note'] as String?,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
  );

  final String id;
  final String goalId;
  final ContributionType type;
  final int amount;
  final AccountRef? account;
  final String? note;
  final DateTime occurredAt;

  bool get isDeposit => type == ContributionType.deposit;
}

/// A contribution on the goals list, with the goal it belongs to.
class RecentContribution {
  const RecentContribution({
    required this.contribution,
    required this.goalName,
    required this.goalIcon,
    required this.goalTone,
  });

  factory RecentContribution.fromJson(Json json) => RecentContribution(
    contribution: GoalContribution.fromJson(json),
    goalName: json['goalName']! as String,
    goalIcon: json['goalIcon']! as String,
    goalTone: json['goalTone']! as String,
  );

  final GoalContribution contribution;
  final String goalName;
  final String goalIcon;
  final String goalTone;
}

class GoalSeriesPoint {
  const GoalSeriesPoint({
    required this.month,
    required this.saved,
    required this.projected,
  });

  factory GoalSeriesPoint.fromJson(Json json) => GoalSeriesPoint(
    month: json['month']! as String,
    saved: json['saved']! as int,
    projected: json['projected']! as bool,
  );

  /// YYYY-MM.
  final String month;
  final int saved;
  final bool projected;
}

class GoalsSummary {
  const GoalsSummary({
    required this.activeCount,
    required this.completedCount,
    required this.totalSaved,
    required this.totalTarget,
    required this.percent,
    required this.plannedMonthly,
    required this.nearestId,
    required this.lastCompleted,
    required this.series,
    required this.recentContributions,
  });

  factory GoalsSummary.fromJson(Json json) => GoalsSummary(
    activeCount: json['activeCount']! as int,
    completedCount: json['completedCount']! as int,
    totalSaved: json['totalSaved']! as int,
    totalTarget: json['totalTarget']! as int,
    percent: json['percent']! as int,
    plannedMonthly: json['plannedMonthly']! as int,
    nearestId: json['nearestId'] as String?,
    lastCompleted: json['lastCompleted'] == null
        ? null
        : Goal.fromJson(jsonMap(json['lastCompleted'])),
    series: jsonList(json['series'], GoalSeriesPoint.fromJson),
    recentContributions: jsonList(
      json['recentContributions'],
      RecentContribution.fromJson,
    ),
  );

  final int activeCount;
  final int completedCount;
  final int totalSaved;
  final int totalTarget;
  final int percent;

  /// Sum of the monthly contributions of the active goals.
  final int plannedMonthly;

  /// The unfinished goal closest to its target.
  final String? nearestId;
  final Goal? lastCompleted;

  /// The last 6 months and the next 6 projected, oldest first.
  final List<GoalSeriesPoint> series;
  final List<RecentContribution> recentContributions;
}

class GoalList {
  const GoalList({required this.goals, required this.summary});

  factory GoalList.fromJson(Json json) => GoalList(
    goals: jsonList(json['goals'], Goal.fromJson),
    summary: GoalsSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Goal> goals;
  final GoalsSummary summary;

  List<Goal> get active => [
    for (final goal in goals)
      if (!goal.isDone && !goal.archived) goal,
  ];
}

class GoalDetail {
  const GoalDetail({required this.goal, required this.contributions});

  factory GoalDetail.fromJson(Json json) => GoalDetail(
    goal: Goal.fromJson(jsonMap(json['goal'])),
    contributions: jsonList(json['contributions'], GoalContribution.fromJson),
  );

  final Goal goal;

  /// Newest first.
  final List<GoalContribution> contributions;
}
