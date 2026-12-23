enum PlanCode { free, premium, family }

enum SubscriptionStatus { free, trialing, active }

PlanCode _plan(Object? value) =>
    PlanCode.values.byName((value! as String).toLowerCase());

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.parse(value as String);

class PlanLimits {
  const PlanLimits({
    required this.budgets,
    required this.goals,
    required this.bankSenders,
    required this.aiQuestionsPerMonth,
    required this.familyMembers,
    required this.statementImport,
    required this.receiptScan,
    required this.exports,
  });

  factory PlanLimits.fromJson(Map<String, Object?> json) => PlanLimits(
    budgets: json['budgets'] as int?,
    goals: json['goals'] as int?,
    bankSenders: json['bankSenders'] as int?,
    aiQuestionsPerMonth: json['aiQuestionsPerMonth'] as int?,
    familyMembers: json['familyMembers'] as int?,
    statementImport: json['statementImport']! as bool,
    receiptScan: json['receiptScan']! as bool,
    exports: json['exports']! as bool,
  );

  /// `null` means unlimited.
  final int? budgets;
  final int? goals;
  final int? bankSenders;
  final int? aiQuestionsPerMonth;
  final int? familyMembers;
  final bool statementImport;
  final bool receiptScan;
  final bool exports;
}

class Subscription {
  const Subscription({
    required this.planCode,
    required this.status,
    required this.currentPeriodEnd,
    required this.cancelAtPeriodEnd,
    required this.trialAvailable,
    required this.limits,
  });

  factory Subscription.fromJson(Map<String, Object?> json) => Subscription(
    planCode: _plan(json['planCode']),
    status: SubscriptionStatus.values.byName(
      (json['status']! as String).toLowerCase(),
    ),
    currentPeriodEnd: _date(json['currentPeriodEnd']),
    cancelAtPeriodEnd: json['cancelAtPeriodEnd']! as bool,
    trialAvailable: json['trialAvailable']! as bool,
    limits: PlanLimits.fromJson(json['limits']! as Map<String, Object?>),
  );

  final PlanCode planCode;
  final SubscriptionStatus status;
  final DateTime? currentPeriodEnd;
  final bool cancelAtPeriodEnd;
  final bool trialAvailable;
  final PlanLimits limits;

  bool get isTrial => status == SubscriptionStatus.trialing;
}

class Plan {
  const Plan({
    required this.code,
    required this.monthlyPrice,
    required this.yearlyPrice,
    required this.limits,
  });

  factory Plan.fromJson(Map<String, Object?> json) => Plan(
    code: _plan(json['code']),
    monthlyPrice: json['monthlyPrice']! as int,
    yearlyPrice: json['yearlyPrice']! as int,
    limits: PlanLimits.fromJson(json['limits']! as Map<String, Object?>),
  );

  final PlanCode code;
  final int monthlyPrice;
  final int yearlyPrice;
  final PlanLimits limits;
}
