import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../data/wealth_models.dart';
import '../data/wealth_repository.dart';
import 'finance_actions.dart';
import 'wealth_providers.dart';

/// Every change to holdings and alerts goes through here, so the net worth,
/// gold and investments screens read fresh numbers right after.
class WealthActions {
  WealthActions(this._ref);

  final Ref _ref;

  WealthRepository get _repository => _ref.read(wealthRepositoryProvider);

  Future<T> _write<T>(Future<T> Function(WealthRepository repo) write) async {
    final result = await write(_repository);
    refreshWealth();
    _ref.read(financeActionsProvider).refreshFinance();
    return result;
  }

  void refreshWealth() {
    _ref
      ..invalidate(netWorthProvider)
      ..invalidate(goldProvider)
      ..invalidate(investmentsProvider)
      ..invalidate(manualAssetsProvider)
      ..invalidate(holdingDetailProvider);
  }

  Future<Holding> createHolding(Json body) =>
      _write((repo) => repo.createHolding(body));

  Future<Holding> updateHolding(String id, Json body) =>
      _write((repo) => repo.updateHolding(id, body));

  Future<void> deleteHolding(String id) =>
      _write((repo) => repo.deleteHolding(id));

  Future<HoldingDetail> trade(String id, TradeType type, Json body) =>
      _write((repo) => repo.trade(id, type, body));

  Future<void> updateTrade(String id, String tradeId, Json body) =>
      _write((repo) => repo.updateTrade(id, tradeId, body));

  Future<void> deleteTrade(String id, String tradeId) =>
      _write((repo) => repo.deleteTrade(id, tradeId));

  Future<HoldingDetail> distribution(
    String id,
    Json body, {
    String? yieldId,
    bool voided = false,
  }) => _write(
    (repo) => repo.distribution(id, body, yieldId: yieldId, voided: voided),
  );

  Future<HoldingDetail> redeem(String id, Json body) =>
      _write((repo) => repo.redeem(id, body));

  Future<void> undoRedemption(String id) =>
      _write((repo) => repo.undoRedemption(id));

  Future<PriceAlert> createAlert(Json body) =>
      _write((repo) => repo.createAlert(body));

  Future<PriceAlert> updateAlert(String id, Json body) =>
      _write((repo) => repo.updateAlert(id, body));

  Future<void> deleteAlert(String id) => _write((repo) => repo.deleteAlert(id));
}

final wealthActionsProvider = Provider<WealthActions>(WealthActions.new);
