import '../../finance/data/investment_type_models.dart';
import '../../finance/data/wealth_models.dart';

/// Which choices the form offers for a rate-earning holding. These mirror the
/// server's checks so the form never offers a combination it would refuse;
/// the server still decides.

const _certificateFrequencies = [
  PayoutFrequency.monthly,
  PayoutFrequency.quarterly,
  PayoutFrequency.semiAnnual,
  PayoutFrequency.annual,
  PayoutFrequency.atMaturity,
];

const _productFrequencies = [PayoutFrequency.daily, PayoutFrequency.monthly];

/// The schedules [kind] can pay on, narrowed to what [type] offers.
List<PayoutFrequency> payoutChoices(HoldingKind kind, [InvestmentType? type]) {
  final allowed = switch (kind) {
    HoldingKind.certificate => _certificateFrequencies,
    HoldingKind.yieldProduct => _productFrequencies,
    _ => const <PayoutFrequency>[],
  };
  final offered = type?.payoutOptions ?? const [];
  final narrowed = [
    for (final frequency in allowed)
      if (offered.contains(frequency)) frequency,
  ];
  return narrowed.isEmpty ? allowed : narrowed;
}

/// What can happen to the interest of [kind] paid on [frequency].
List<YieldHandling> yieldHandlingChoices(
  HoldingKind kind,
  PayoutFrequency frequency,
) => switch (kind) {
  HoldingKind.certificate when frequency == PayoutFrequency.atMaturity =>
    const [YieldHandling.payout, YieldHandling.manual],
  HoldingKind.certificate => YieldHandling.values,
  HoldingKind.yieldProduct when frequency == PayoutFrequency.daily => const [
    YieldHandling.compound,
  ],
  HoldingKind.yieldProduct => const [
    YieldHandling.payout,
    YieldHandling.compound,
  ],
  _ => const [],
};

/// [current] when [choices] still has it, else the choice that asks the
/// least of the owner: recording by hand, then adding to the value.
YieldHandling fitYieldHandling(
  YieldHandling current,
  List<YieldHandling> choices,
) {
  if (choices.isEmpty || choices.contains(current)) return current;
  for (final preferred in [YieldHandling.manual, YieldHandling.compound]) {
    if (choices.contains(preferred)) return preferred;
  }
  return choices.first;
}

/// The handling a new holding of [kind] starts with, as the server defaults.
YieldHandling defaultYieldHandling(HoldingKind kind) =>
    kind == HoldingKind.yieldProduct
    ? YieldHandling.compound
    : YieldHandling.manual;
