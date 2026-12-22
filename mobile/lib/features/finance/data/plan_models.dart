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
    this.investmentSplit,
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
    investmentSplit: json['investmentSplit'] == null
        ? null
        : jsonList(json['investmentSplit'], InvestmentShare.fromJson),
  );

  final PlanStrategy strategy;
  final int savingsPercent;

  /// Set by the user; null means the server derives it.
  final int? expectedIncome;
  final int emergencyMonths;
  final PlanAllocation? allocation;
  final int? investmentPercent;

  /// How the investment money is shared across kinds; null when not split.
  final List<InvestmentShare>? investmentSplit;
}

class PlanAllocation {
  const PlanAllocation({
    required this.essentials,
    required this.wants,
    required this.savings,
    this.investments = 0,
    this.debts = 0,
  });

  factory PlanAllocation.fromJson(Json json) => PlanAllocation(
    essentials: json['essentials']! as int,
    wants: json['wants']! as int,
    savings: json['savings']! as int,
    investments: json['investments'] as int? ?? 0,
    debts: json['debts'] as int? ?? 0,
  );

  factory PlanAllocation.fromMap(Map<BucketKey, int> percents) =>
      PlanAllocation(
        essentials: percents[BucketKey.essentials] ?? 0,
        wants: percents[BucketKey.wants] ?? 0,
        savings: percents[BucketKey.savings] ?? 0,
        investments: percents[BucketKey.investments] ?? 0,
        debts: percents[BucketKey.debts] ?? 0,
      );

  final int essentials;
  final int wants;
  final int savings;
  final int investments;
  final int debts;

  Map<BucketKey, int> get asMap => {
    BucketKey.essentials: essentials,
    BucketKey.wants: wants,
    BucketKey.savings: savings,
    BucketKey.investments: investments,
    BucketKey.debts: debts,
  };

  int get total => essentials + wants + savings + investments + debts;

  Json toJson() => {
    'essentials': essentials,
    'wants': wants,
    'savings': savings,
    'investments': investments,
    'debts': debts,
  };
}

/// What the investment money can go into; mirrors the server's holding kinds.
enum InvestmentKind {
  gold('GOLD'),
  fund('FUND'),
  certificate('CERTIFICATE'),
  stock('STOCK'),
  yieldProduct('YIELD_PRODUCT'),
  realEstate('REAL_ESTATE'),
  crypto('CRYPTO'),
  other('OTHER');

  const InvestmentKind(this.api);

  final String api;

  static InvestmentKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value, orElse: () => other);
}

class InvestmentShare {
  const InvestmentShare({
    required this.kind,
    required this.percent,
    this.amount,
  });

  factory InvestmentShare.fromJson(Json json) => InvestmentShare(
    kind: InvestmentKind.parse(json['kind']),
    percent: json['percent']! as int,
    amount: json['amount'] as int?,
  );

  final InvestmentKind kind;
  final int percent;

  /// Worked out by the server; null on a saved setting.
  final int? amount;

  Json toJson() => {'kind': kind.api, 'percent': percent};
}

enum InvestmentSource {
  investmentsBucket('INVESTMENTS_BUCKET'),
  savingsShare('SAVINGS_SHARE');

  const InvestmentSource(this.api);

  final String api;

  static InvestmentSource parse(Object? value) => values.firstWhere(
    (source) => source.api == value,
    orElse: () => savingsShare,
  );
}

class PlanInvestment {
  const PlanInvestment({
    required this.percentOfSavings,
    required this.planned,
    required this.remainingSavings,
    this.source = InvestmentSource.savingsShare,
    this.split = const [],
  });

  factory PlanInvestment.fromJson(Json json) => PlanInvestment(
    source: InvestmentSource.parse(json['source']),
    percentOfSavings: json['percentOfSavings']! as int,
    planned: json['planned']! as int,
    remainingSavings: json['remainingSavings']! as int,
    split: json['split'] == null
        ? const []
        : jsonList(json['split'], InvestmentShare.fromJson),
  );

  final InvestmentSource source;
  final int percentOfSavings;
  final int planned;
  final int remainingSavings;

  /// [planned] shared out by kind, amounts from the server.
  final List<InvestmentShare> split;
}

/// Amounts a split would give, worked out by the server before saving.
class PlanPreview {
  const PlanPreview({
    required this.income,
    required this.buckets,
    required this.investment,
  });

  factory PlanPreview.fromJson(Json json) => PlanPreview(
    income: json['income']! as int,
    buckets: {
      for (final bucket in jsonList(json['buckets'], (json) => json))
        BucketKey.parse(bucket['key']): bucket['planned']! as int,
    },
    investment: PlanInvestment.fromJson(jsonMap(json['investment'])),
  );

  final int income;
  final Map<BucketKey, int> buckets;
  final PlanInvestment investment;
}

class StrategySplit {
  const StrategySplit({
    required this.code,
    required this.essentials,
    required this.wants,
    required this.savings,
    this.amounts,
  });

  factory StrategySplit.fromJson(Json json) {
    final split = jsonMap(json['split']);
    final amounts = json['amounts'] == null ? null : jsonMap(json['amounts']);
    return StrategySplit(
      code: PlanStrategy.parse(json['code']),
      essentials: split['essentials']! as int,
      wants: split['wants']! as int,
      savings: split['savings']! as int,
      amounts: amounts == null
          ? null
          : {
              BucketKey.essentials: amounts['essentials']! as int,
              BucketKey.wants: amounts['wants']! as int,
              BucketKey.savings: amounts['savings']! as int,
            },
    );
  }

  final PlanStrategy code;
  final int essentials;
  final int wants;
  final int savings;

  /// The split applied to the expected income, from the server.
  final Map<BucketKey, int>? amounts;

  Map<BucketKey, int> get percents => {
    BucketKey.essentials: essentials,
    BucketKey.wants: wants,
    BucketKey.savings: savings,
  };
}

enum BucketKey {
  essentials('ESSENTIALS'),
  wants('WANTS'),
  savings('SAVINGS'),
  investments('INVESTMENTS'),
  debts('DEBTS');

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
    this.spendingMonths = 0,
  });

  factory EmergencyFund.fromJson(Json json) => EmergencyFund(
    goalId: json['goalId'] as String?,
    saved: json['saved']! as int,
    target: json['target'] as int?,
    months: (json['months'] as num?)?.toDouble(),
    targetMonths: json['targetMonths']! as int,
    monthlySpending: json['monthlySpending']! as int,
    spendingMonths: json['spendingMonths'] as int? ?? 0,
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

  /// Earlier months averaged into [monthlySpending]; 0 means this month so far.
  final int spendingMonths;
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
    this.kind,
  });

  factory TimelineEntry.fromJson(Json json) => TimelineEntry(
    type: TimelineType.parse(json['type']),
    date: _date(json['date']),
    title: json['title'] as String?,
    amount: json['amount']! as int,
    status: TimelineStatus.parse(json['status']),
    recurringId: json['recurringId'] as String?,
    kind: json['kind'] as String?,
  );

  final TimelineType type;
  final DateTime? date;

  /// Null for goals and leftover.
  final String? title;

  /// Positive in, negative out; leftover is the planned pool.
  final int amount;
  final TimelineStatus status;
  final String? recurringId;

  /// BILL, SUBSCRIPTION or INSTALLMENT for obligations.
  final String? kind;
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
