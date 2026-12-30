abstract final class PlanCode {
  static const free = 'FREE';
  static const premium = 'PREMIUM';
  static const family = 'FAMILY';
}

enum SubscriptionStatus { free, trialing, active }

enum SubscriptionOrderStatus { pending, approved, rejected, canceled, refunded }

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
    this.accounts,
    this.holdings,
    this.fullHistory = false,
  });

  factory PlanLimits.fromJson(Map<String, Object?> json) => PlanLimits(
    accounts: json['accounts'] as int?,
    budgets: json['budgets'] as int?,
    goals: json['goals'] as int?,
    holdings: json['holdings'] as int?,
    bankSenders: json['bankSenders'] as int?,
    aiQuestionsPerMonth: json['aiQuestionsPerMonth'] as int?,
    familyMembers: json['familyMembers'] as int?,
    statementImport: json['statementImport']! as bool,
    receiptScan: json['receiptScan']! as bool,
    exports: json['exports']! as bool,
    fullHistory: json['fullHistory'] as bool? ?? false,
  );

  /// `null` means unlimited.
  final int? accounts;
  final int? budgets;
  final int? goals;
  final int? holdings;
  final int? bankSenders;
  final int? aiQuestionsPerMonth;
  final int? familyMembers;
  final bool statementImport;
  final bool receiptScan;
  final bool exports;
  final bool fullHistory;
}

(String, String) _knownPlanName(Object? code) => switch (code) {
  PlanCode.free => ('مجاني', 'Free'),
  PlanCode.premium => ('بريميوم', 'Premium'),
  'FAMILY' => ('العيلة', 'Family'),
  _ => ('$code', '$code'),
};

class Subscription {
  const Subscription({
    required this.planCode,
    required this.status,
    required this.currentPeriodEnd,
    required this.cancelAtPeriodEnd,
    required this.trialAvailable,
    required this.limits,
    this.planName = '',
    this.planNameEn = '',
    this.source,
    this.interval,
  });

  factory Subscription.fromJson(Map<String, Object?> json) => Subscription(
    planCode: json['planCode']! as String,
    // A profile saved on the phone by 0.1.13 or older has no plan names.
    planName:
        json['planName'] as String? ?? _knownPlanName(json['planCode']).$1,
    planNameEn:
        json['planNameEn'] as String? ?? _knownPlanName(json['planCode']).$2,
    status: SubscriptionStatus.values.byName(
      (json['status']! as String).toLowerCase(),
    ),
    source: json['source'] as String?,
    interval: json['interval'] as String?,
    currentPeriodEnd: _date(json['currentPeriodEnd']),
    cancelAtPeriodEnd: json['cancelAtPeriodEnd']! as bool,
    trialAvailable: json['trialAvailable']! as bool,
    limits: PlanLimits.fromJson(json['limits']! as Map<String, Object?>),
  );

  final String planCode;
  final String planName;
  final String planNameEn;
  final SubscriptionStatus status;
  final String? source;
  final String? interval;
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
    this.name = '',
    this.nameEn = '',
    this.description = '',
    this.descriptionEn = '',
    this.customDays,
    this.customPrice,
    this.highlighted = false,
  });

  factory Plan.fromJson(Map<String, Object?> json) => Plan(
    code: json['code']! as String,
    name: json['name']! as String,
    nameEn: json['nameEn']! as String,
    description: json['description']! as String,
    descriptionEn: json['descriptionEn']! as String,
    monthlyPrice: json['monthlyPrice']! as int,
    yearlyPrice: json['yearlyPrice']! as int,
    customDays: json['customDays'] as int?,
    customPrice: json['customPrice'] as int?,
    highlighted: json['highlighted']! as bool,
    limits: PlanLimits.fromJson(json['limits']! as Map<String, Object?>),
  );

  final String code;
  final String name;
  final String nameEn;
  final String description;
  final String descriptionEn;
  final int monthlyPrice;
  final int yearlyPrice;
  final int? customDays;
  final int? customPrice;
  final bool highlighted;
  final PlanLimits limits;
}

class PlanTerm {
  const PlanTerm({
    required this.value,
    required this.label,
    required this.price,
    this.days,
  });

  final String value;
  final String label;
  final int price;
  final int? days;
}

class BillingMethod {
  const BillingMethod({
    required this.id,
    required this.name,
    required this.account,
    required this.instructions,
  });

  factory BillingMethod.fromJson(Map<String, Object?> json) => BillingMethod(
    id: json['id']! as String,
    name: json['name']! as String,
    account: json['account']! as String,
    instructions: json['instructions']! as String,
  );

  final String id;
  final String name;
  final String account;
  final String instructions;
}

class Quote {
  const Quote({
    required this.listPrice,
    required this.discount,
    required this.amount,
    required this.days,
    required this.promoCode,
  });

  factory Quote.fromJson(Map<String, Object?> json) => Quote(
    listPrice: json['listPrice']! as int,
    discount: json['discount']! as int,
    amount: json['amount']! as int,
    days: json['days']! as int,
    promoCode: json['promoCode'] as String?,
  );

  final int listPrice;
  final int discount;
  final int amount;
  final int days;
  final String? promoCode;
}

class SubscriptionOrder {
  const SubscriptionOrder({
    required this.id,
    required this.planCode,
    required this.planName,
    required this.planNameEn,
    required this.term,
    required this.days,
    required this.listPrice,
    required this.discount,
    required this.amount,
    required this.promoCode,
    required this.status,
    required this.method,
    required this.reference,
    required this.note,
    required this.reviewNote,
    required this.createdAt,
    required this.reviewedAt,
  });

  factory SubscriptionOrder.fromJson(Map<String, Object?> json) =>
      SubscriptionOrder(
        id: json['id']! as String,
        planCode: json['planCode']! as String,
        planName: json['planName']! as String,
        planNameEn: json['planNameEn']! as String,
        term: json['term']! as String,
        days: json['days']! as int,
        listPrice: json['listPrice']! as int,
        discount: json['discount']! as int,
        amount: json['amount']! as int,
        promoCode: json['promoCode'] as String?,
        status: SubscriptionOrderStatus.values.byName(
          (json['status']! as String).toLowerCase(),
        ),
        method: json['method'] as String?,
        reference: json['reference'] as String?,
        note: json['note'] as String?,
        reviewNote: json['reviewNote'] as String?,
        createdAt: DateTime.parse(json['createdAt']! as String),
        reviewedAt: _date(json['reviewedAt']),
      );

  final String id;
  final String planCode;
  final String planName;
  final String planNameEn;
  final String term;
  final int days;
  final int listPrice;
  final int discount;
  final int amount;
  final String? promoCode;
  final SubscriptionOrderStatus status;
  final String? method;
  final String? reference;
  final String? note;
  final String? reviewNote;
  final DateTime createdAt;
  final DateTime? reviewedAt;
}

class AvailableOffer {
  const AvailableOffer({
    required this.id,
    required this.message,
    required this.planName,
    required this.planNameEn,
    required this.days,
    required this.endsAt,
  });

  factory AvailableOffer.fromJson(Map<String, Object?> json) => AvailableOffer(
    id: json['id']! as String,
    message: json['message']! as String,
    planName: json['planName']! as String,
    planNameEn: json['planNameEn']! as String,
    days: json['days']! as int,
    endsAt: DateTime.parse(json['endsAt']! as String),
  );

  final String id;
  final String message;
  final String planName;
  final String planNameEn;
  final int days;
  final DateTime endsAt;
}
