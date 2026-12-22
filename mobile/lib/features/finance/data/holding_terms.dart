import '../../../core/network/api_client.dart' show Json;

DateTime? _date(Object? value) =>
    value == null ? null : DateTime.parse(value as String);

enum PayoutFrequency {
  daily('DAILY'),
  monthly('MONTHLY'),
  quarterly('QUARTERLY'),
  semiAnnual('SEMI_ANNUAL'),
  annual('ANNUAL'),
  atMaturity('AT_MATURITY');

  const PayoutFrequency(this.api);

  final String api;

  /// Null for a schedule this build does not know yet.
  static PayoutFrequency? tryParse(Object? value) =>
      values.where((f) => f.api == value).firstOrNull;
}

/// What happens to the interest of a certificate or a yield product.
enum YieldHandling {
  /// Paid to the holding's payout account on schedule.
  payout('PAYOUT'),

  /// Added to the value, so the next period earns on it.
  compound('COMPOUND'),

  /// The owner records the interest when it arrives.
  manual('MANUAL');

  const YieldHandling(this.api);

  final String api;

  static YieldHandling parse(Object? value) =>
      values.firstWhere((h) => h.api == value, orElse: () => manual);
}

/// Where a holding's value comes from.
enum ValueSource {
  price('PRICE'),
  cost('COST'),
  manual('MANUAL'),
  certificate('CERTIFICATE'),
  rate('RATE');

  const ValueSource(this.api);

  final String api;

  static ValueSource? tryParse(Object? value) =>
      values.where((s) => s.api == value).firstOrNull;
}

/// The terms of a platform product that earns a fixed yearly rate, with the
/// figures the server worked out.
class YieldProduct {
  const YieldProduct({
    required this.principal,
    required this.annualRateBp,
    required this.startDate,
    required this.payoutFrequency,
    required this.accruedInterest,
    required this.nextPeriodDate,
    required this.nextPeriodInterest,
  });

  factory YieldProduct.fromJson(Json json) => YieldProduct(
    principal: json['principal']! as int,
    annualRateBp: json['annualRateBp']! as int,
    startDate: DateTime.parse(json['startDate']! as String),
    payoutFrequency: PayoutFrequency.tryParse(json['payoutFrequency']),
    accruedInterest: json['accruedInterest']! as int,
    nextPeriodDate: _date(json['nextPeriodDate']),
    nextPeriodInterest: json['nextPeriodInterest'] as int?,
  );

  static YieldProduct? maybe(Object? json) =>
      json == null ? null : YieldProduct.fromJson(json as Json);

  final int principal;

  /// 2000 is 20% a year.
  final int annualRateBp;
  final DateTime startDate;
  final PayoutFrequency? payoutFrequency;

  /// Interest earned and still inside the holding, or not yet paid.
  final int accruedInterest;
  final DateTime? nextPeriodDate;
  final int? nextPeriodInterest;
}
