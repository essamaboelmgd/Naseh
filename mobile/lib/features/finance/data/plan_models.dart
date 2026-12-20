import '../../../core/network/api_client.dart' show Json;
import 'goal_models.dart';
import 'json_helpers.dart';

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.parse(value as String);

enum PlanStrategy {
  rule503020('RULE_50_30_20'),
  payYourselfFirst('PAY_YOURSELF_FIRST');

  const PlanStrategy(this.api);

  final String api;

  static PlanStrategy parse(Object? value) =>
      values.firstWhere((strategy) => strategy.api == value);
}

enum SafeToSpendStatus {
  ok('OK'),
  todayUsed('TODAY_USED'),
  over('OVER'),
  noIncome('NO_INCOME');

  const SafeToSpendStatus(this.api);

  final String api;

  static SafeToSpendStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class SafeToSpendInputs {
  const SafeToSpendInputs({
    required this.expectedIncome,
    required this.obligationsTotal,
    required this.obligationsUnpaid,
    required this.goalContributions,
    required this.pool,
    required this.spentThisPeriod,
    required this.remaining,
    required this.overspent,
  });

  factory SafeToSpendInputs.fromJson(Json json) => SafeToSpendInputs(
    expectedIncome: json['expectedIncome']! as int,
    obligationsTotal: json['obligationsTotal']! as int,
    obligationsUnpaid: json['obligationsUnpaid']! as int,
    goalContributions: json['goalContributions']! as int,
    pool: json['pool']! as int,
    spentThisPeriod: json['spentThisPeriod']! as int,
    remaining: json['remaining']! as int,
    overspent: json['overspent']! as int,
  );

  final int expectedIncome;
  final int obligationsTotal;
  final int obligationsUnpaid;

  /// Planned monthly contributions to unfinished goals.
  final int goalContributions;

  /// Income minus obligations minus goal contributions; may be negative.
  final int pool;
  final int spentThisPeriod;

  /// [pool] minus [spentThisPeriod]; negative when over.
  final int remaining;
  final int overspent;
}

class SafeToSpend {
  const SafeToSpend({
    required this.currency,
    required this.daysLeft,
    required this.availableToday,
    required this.dailyAllowance,
    required this.spentToday,
    required this.status,
    required this.inputs,
  });

  factory SafeToSpend.fromJson(Json json) => SafeToSpend(
    currency: json['currency']! as String,
    daysLeft: jsonMap(json['period'])['daysLeft']! as int,
    availableToday: json['availableToday']! as int,
    dailyAllowance: json['dailyAllowance']! as int,
    spentToday: json['spentToday']! as int,
    status: SafeToSpendStatus.parse(json['status']),
    inputs: SafeToSpendInputs.fromJson(jsonMap(json['inputs'])),
  );

  final String currency;

  /// Including today, never below 1.
  final int daysLeft;

  /// What is left to spend today, never negative.
  final int availableToday;

  /// Today's share: what was left this morning over the days left.
  final int dailyAllowance;
  final int spentToday;
  final SafeToSpendStatus status;
  final SafeToSpendInputs inputs;
}

enum HealthKey {
  savingsRate('SAVINGS_RATE'),
  emergencyFund('EMERGENCY_FUND'),
  debtLoad('DEBT_LOAD'),
  fixedCosts('FIXED_COSTS'),
  budgetAdherence('BUDGET_ADHERENCE');

  const HealthKey(this.api);

  final String api;

  static HealthKey parse(Object? value) =>
      values.firstWhere((key) => key.api == value);
}

enum HealthStatus {
  good('GOOD'),
  fair('FAIR'),
  poor('POOR'),
  unknown('UNKNOWN');

  const HealthStatus(this.api);

  final String api;

  static HealthStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class HealthComponent {
  const HealthComponent({
    required this.key,
    required this.weight,
    required this.score,
    required this.status,
    required this.value,
    required this.target,
    required this.inMonths,
    required this.reason,
  });

  factory HealthComponent.fromJson(Json json) => HealthComponent(
    key: HealthKey.parse(json['key']),
    weight: json['weight']! as int,
    score: json['score'] as int?,
    status: HealthStatus.parse(json['status']),
    value: (json['value'] as num?)?.toDouble(),
    target: (json['target']! as num).toDouble(),
    inMonths: json['unit'] == 'MONTHS',
    reason: jsonMap(json['reason'])['text']! as String,
  );

  final HealthKey key;
  final int weight;
  final int? score;
  final HealthStatus status;

  /// In months or percent, by [inMonths]; null when nothing can be judged.
  final double? value;
  final double target;
  final bool inMonths;

  /// One short sentence from the server.
  final String reason;
}

class HealthNextStep {
  const HealthNextStep({required this.component, required this.message});

  factory HealthNextStep.fromJson(Json json) => HealthNextStep(
    component: HealthKey.parse(json['component']),
    message: json['message']! as String,
  );

  final HealthKey component;
  final String message;
}

class HealthScore {
  const HealthScore({
    required this.score,
    required this.label,
    required this.labelText,
    required this.delta,
    required this.components,
    required this.nextStep,
  });

  factory HealthScore.fromJson(Json json) => HealthScore(
    score: json['score'] as int?,
    label: json['label'] as String?,
    labelText: json['labelText'] as String?,
    delta: json['delta'] as int?,
    components: jsonList(json['components'], HealthComponent.fromJson),
    nextStep: json['nextStep'] == null
        ? null
        : HealthNextStep.fromJson(jsonMap(json['nextStep'])),
  );

  /// 0 to 100; null when nothing can be judged yet.
  final int? score;

  /// EXCELLENT, GOOD, FAIR or POOR.
  final String? label;
  final String? labelText;

  /// Score minus the score of the previous period.
  final int? delta;
  final List<HealthComponent> components;

  /// The weakest part, with advice; only while the score is below 80.
  final HealthNextStep? nextStep;
}

class PlanSettings {
  const PlanSettings({
    required this.strategy,
    required this.savingsPercent,
    required this.expectedIncome,
    required this.emergencyMonths,
    this.allocation,
    this.investmentPercent,
  });

  factory PlanSettings.fromJson(Json json) => PlanSettings(
    strategy: PlanStrategy.parse(json['strategy']),
    savingsPercent: json['savingsPercent']! as int,
    expectedIncome: json['expectedIncome'] as int?,
    emergencyMonths: json['emergencyMonths']! as int,
    allocation: json['allocation'] == null
        ? null
        : PlanAllocation.fromJson(jsonMap(json['allocation'])),
    investmentPercent: json['investmentPercent'] as int?,
  );

  final PlanStrategy strategy;
  final int savingsPercent;

  /// Set by the user; null means the server derives it.
  final int? expectedIncome;
  final int emergencyMonths;
  final PlanAllocation? allocation;
  final int? investmentPercent;
}

class PlanAllocation {
  const PlanAllocation({
    required this.essentials,
    required this.wants,
    required this.savings,
  });

  factory PlanAllocation.fromJson(Json json) => PlanAllocation(
    essentials: json['essentials']! as int,
    wants: json['wants']! as int,
    savings: json['savings']! as int,
  );

  final int essentials;
  final int wants;
  final int savings;

  Json toJson() => {
    'essentials': essentials,
    'wants': wants,
    'savings': savings,
  };
}

class PlanInvestment {
  const PlanInvestment({
    required this.percentOfSavings,
    required this.planned,
    required this.remainingSavings,
  });

  factory PlanInvestment.fromJson(Json json) => PlanInvestment(
    percentOfSavings: json['percentOfSavings']! as int,
    planned: json['planned']! as int,
    remainingSavings: json['remainingSavings']! as int,
  );

  final int percentOfSavings;
  final int planned;
  final int remainingSavings;
}

class StrategySplit {
  const StrategySplit({
    required this.code,
    required this.essentials,
    required this.wants,
    required this.savings,
  });

  factory StrategySplit.fromJson(Json json) {
    final split = jsonMap(json['split']);
    return StrategySplit(
      code: PlanStrategy.parse(json['code']),
      essentials: split['essentials']! as int,
      wants: split['wants']! as int,
      savings: split['savings']! as int,
    );
  }

  final PlanStrategy code;
  final int essentials;
  final int wants;
  final int savings;
}

enum BucketKey {
  essentials('ESSENTIALS'),
  wants('WANTS'),
  savings('SAVINGS');

  const BucketKey(this.api);

  final String api;

  static BucketKey parse(Object? value) =>
      values.firstWhere((key) => key.api == value);
}

enum BucketStatus {
  onTrack('ON_TRACK'),
  over('OVER'),
  behind('BEHIND');

  const BucketStatus(this.api);

  final String api;

  static BucketStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class PlanBucket {
  const PlanBucket({
    required this.key,
    required this.percent,
    required this.planned,
    required this.spent,
    required this.status,
  });

  factory PlanBucket.fromJson(Json json) => PlanBucket(
    key: BucketKey.parse(json['key']),
    percent: json['percent']! as int,
    planned: json['planned']! as int,
    spent: json['spent']! as int,
    status: BucketStatus.parse(json['status']),
  );

  final BucketKey key;
  final int percent;
  final int planned;

  /// For savings: net deposits into goals this period.
  final int spent;
  final BucketStatus status;
}

class EmergencyFund {
  const EmergencyFund({
    required this.goalId,
    required this.saved,
    required this.target,
    required this.months,
    required this.targetMonths,
    required this.monthlySpending,
    required this.recommendedTarget,
    required this.etaDate,
  });

  factory EmergencyFund.fromJson(Json json) => EmergencyFund(
    goalId: json['goalId'] as String?,
    saved: json['saved']! as int,
    target: json['target'] as int?,
    months: (json['months'] as num?)?.toDouble(),
    targetMonths: json['targetMonths']! as int,
    monthlySpending: json['monthlySpending']! as int,
    recommendedTarget: json['recommendedTarget']! as int,
    etaDate: _date(json['etaDate']),
  );

  final String? goalId;
  final int saved;
  final int? target;

  /// Months of spending the fund covers.
  final double? months;
  final int targetMonths;
  final int monthlySpending;
  final int recommendedTarget;
  final DateTime? etaDate;

  bool get exists => goalId != null;
}

enum TimelineType {
  income('INCOME'),
  goals('GOALS'),
  obligation('OBLIGATION'),
  leftover('LEFTOVER');

  const TimelineType(this.api);

  final String api;

  static TimelineType parse(Object? value) =>
      values.firstWhere((type) => type.api == value);
}

enum TimelineStatus {
  done('DONE'),
  pending('PENDING'),
  overdue('OVERDUE'),
  expected('EXPECTED');

  const TimelineStatus(this.api);

  final String api;

  static TimelineStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class TimelineEntry {
  const TimelineEntry({
    required this.type,
    required this.date,
    required this.title,
    required this.amount,
    required this.status,
    required this.recurringId,
  });

  factory TimelineEntry.fromJson(Json json) => TimelineEntry(
    type: TimelineType.parse(json['type']),
    date: _date(json['date']),
    title: json['title'] as String?,
    amount: json['amount']! as int,
    status: TimelineStatus.parse(json['status']),
    recurringId: json['recurringId'] as String?,
  );

  final TimelineType type;
  final DateTime? date;

  /// Null for goals and leftover.
  final String? title;

  /// Positive in, negative out; leftover is the planned pool.
  final int amount;
  final TimelineStatus status;
  final String? recurringId;
}

class PlanInsight {
  const PlanInsight({required this.code, required this.text});

  factory PlanInsight.fromJson(Json json) =>
      PlanInsight(code: json['code']! as String, text: json['text']! as String);

  final String code;
  final String text;
}

class PlanGoalLine {
  const PlanGoalLine({
    required this.goalId,
    required this.name,
    required this.icon,
    required this.tone,
    required this.monthlyContribution,
    required this.status,
  });

  factory PlanGoalLine.fromJson(Json json) => PlanGoalLine(
    goalId: json['goalId']! as String,
    name: json['name']! as String,
    icon: json['icon']! as String,
    tone: json['tone']! as String,
    monthlyContribution: json['monthlyContribution']! as int,
    status: GoalStatus.parse(json['status']),
  );

  final String goalId;
  final String name;
  final String icon;
  final String tone;
  final int monthlyContribution;
  final GoalStatus status;
}

class FinancialPlan {
  const FinancialPlan({
    required this.currency,
    required this.settings,
    required this.strategies,
    required this.expectedIncome,
    required this.incomeReceived,
    required this.goalLines,
    required this.plannedGoalsMonthly,
    required this.buckets,
    required this.emergency,
    required this.timeline,
    required this.health,
    required this.insights,
    this.investment,
  });

  factory FinancialPlan.fromJson(Json json) {
    final income = jsonMap(json['income']);
    final goals = jsonMap(json['goals']);
    return FinancialPlan(
      currency: json['currency']! as String,
      settings: PlanSettings.fromJson(jsonMap(json['settings'])),
      strategies: jsonList(json['strategies'], StrategySplit.fromJson),
      expectedIncome: income['expected']! as int,
      incomeReceived: income['received']! as int,
      goalLines: jsonList(goals['items'], PlanGoalLine.fromJson),
      plannedGoalsMonthly: goals['plannedMonthly']! as int,
      buckets: jsonList(json['buckets'], PlanBucket.fromJson),
      emergency: EmergencyFund.fromJson(jsonMap(json['emergency'])),
      timeline: jsonList(json['timeline'], TimelineEntry.fromJson),
      health: HealthScore.fromJson(jsonMap(json['health'])),
      insights: jsonList(json['insights'], PlanInsight.fromJson),
      investment: json['investment'] == null
          ? null
          : PlanInvestment.fromJson(jsonMap(json['investment'])),
    );
  }

  final String currency;
  final PlanSettings settings;
  final List<StrategySplit> strategies;
  final int expectedIncome;
  final int incomeReceived;
  final List<PlanGoalLine> goalLines;
  final int plannedGoalsMonthly;
  final List<PlanBucket> buckets;
  final EmergencyFund emergency;
  final List<TimelineEntry> timeline;
  final HealthScore health;
  final List<PlanInsight> insights;
  final PlanInvestment? investment;

  StrategySplit? splitOf(PlanStrategy strategy) =>
      strategies.where((split) => split.code == strategy).firstOrNull;
}
