import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/wealth_models.dart';
import '../data/wealth_repository.dart';
import 'finance_providers.dart' show noRetry;

/// The range the net worth chart and change are read over.
class NetWorthRangeController extends Notifier<NetWorthRange> {
  @override
  NetWorthRange build() => NetWorthRange.quarter;

  void select(NetWorthRange range) => state = range;
}

final netWorthRangeProvider =
    NotifierProvider<NetWorthRangeController, NetWorthRange>(
      NetWorthRangeController.new,
    );

final netWorthProvider = FutureProvider.autoDispose<NetWorth>(
  (ref) => ref
      .watch(wealthRepositoryProvider)
      .netWorth(ref.watch(netWorthRangeProvider)),
  retry: noRetry,
);

final goldProvider = FutureProvider.autoDispose<GoldOverview>(
  (ref) => ref.watch(wealthRepositoryProvider).gold(),
  retry: noRetry,
);

/// The tabs of the investments screen and the kinds each one lists.
enum InvestmentTab {
  all([
    HoldingKind.stock,
    HoldingKind.certificate,
    HoldingKind.crypto,
    HoldingKind.fund,
    HoldingKind.yieldProduct,
  ]),
  stocks([HoldingKind.stock]),
  certificates([HoldingKind.certificate]),
  crypto([HoldingKind.crypto]),
  funds([HoldingKind.fund]);

  const InvestmentTab(this.kinds);

  final List<HoldingKind> kinds;
}

/// Real estate and other assets, kept by hand.
const manualKinds = [HoldingKind.realEstate, HoldingKind.other];

final investmentsProvider = FutureProvider.autoDispose
    .family<HoldingList, InvestmentTab>(
      (ref, tab) => ref.watch(wealthRepositoryProvider).holdings(tab.kinds),
      retry: noRetry,
    );

final manualAssetsProvider = FutureProvider.autoDispose<HoldingList>(
  (ref) => ref.watch(wealthRepositoryProvider).holdings(manualKinds),
  retry: noRetry,
);

final holdingDetailProvider = FutureProvider.autoDispose
    .family<HoldingDetail, String>(
      (ref, id) => ref.watch(wealthRepositoryProvider).holdingDetail(id),
      retry: noRetry,
    );

/// The latest prices of one kind, used to suggest symbols and names.
final priceQuotesProvider = FutureProvider.autoDispose
    .family<List<PriceQuote>, PriceKind>(
      (ref, kind) => ref.watch(wealthRepositoryProvider).prices(kind),
      retry: noRetry,
    );
