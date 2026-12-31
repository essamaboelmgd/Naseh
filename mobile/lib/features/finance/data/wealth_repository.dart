import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'investment_type_models.dart';
import 'wealth_models.dart';

List<T> _items<T>(Json body, String key, T Function(Json json) parse) =>
    (body[key]! as List<Object?>)
        .map((item) => parse(item! as Json))
        .toList(growable: false);

/// Net worth, gold, holdings, prices and price alerts.
class WealthRepository {
  WealthRepository(this._api);

  final ApiClient _api;

  Future<NetWorth> netWorth(NetWorthRange range) async => NetWorth.fromJson(
    await _api.get('/net-worth', query: {'range': range.api}),
  );

  Future<GoldOverview> gold() async =>
      GoldOverview.fromJson(await _api.get('/gold'));

  Future<HoldingList> holdings(
    List<HoldingKind> kinds, {
    bool includeClosed = false,
  }) async => HoldingList.fromJson(
    await _api.get(
      '/holdings',
      query: {
        'kind': kinds.map((kind) => kind.api).join(','),
        if (includeClosed) 'includeClosed': true,
      },
    ),
  );

  /// The admin catalogue, inactive types included for older holdings.
  Future<List<InvestmentType>> investmentTypes() async =>
      parseInvestmentTypes(await _api.get('/investment-types'));

  Future<HoldingDetail> holdingDetail(String id) async =>
      HoldingDetail.fromJson(await _api.get('/holdings/$id'));

  Future<Holding> createHolding(Json body) async =>
      Holding.fromJson(await _api.post('/holdings', body));

  Future<Holding> updateHolding(String id, Json body) async =>
      Holding.fromJson(await _api.patch('/holdings/$id', body));

  Future<void> deleteHolding(String id) => _api.delete('/holdings/$id');

  Future<HoldingDetail> trade(String id, TradeType type, Json body) async =>
      HoldingDetail.fromJson(
        await _api.post(
          '/holdings/$id/${type == TradeType.buy ? 'buy' : 'sell'}',
          body,
        ),
      );

  Future<void> updateTrade(String id, String tradeId, Json body) =>
      _api.patch('/holdings/$id/trades/$tradeId', body);

  Future<void> deleteTrade(String id, String tradeId) =>
      _api.delete('/holdings/$id/trades/$tradeId');

  Future<HoldingDetail> distribution(
    String id,
    Json body, {
    String? yieldId,
    bool voided = false,
  }) async {
    final path = yieldId == null
        ? '/holdings/$id/yields'
        : '/holdings/$id/yields/$yieldId/${voided ? 'void' : 'correct'}';
    return HoldingDetail.fromJson(await _api.post(path, body));
  }

  Future<HoldingDetail> redeem(String id, Json body) async =>
      HoldingDetail.fromJson(await _api.post('/holdings/$id/redeem', body));

  Future<void> undoRedemption(String id) =>
      _api.delete('/holdings/$id/redemption');

  Future<List<PriceQuote>> prices(PriceKind kind) async => _items(
    await _api.get('/prices', query: {'kind': kind.api}),
    'prices',
    PriceQuote.fromJson,
  );

  Future<PriceAlert> createAlert(Json body) async =>
      PriceAlert.fromJson(await _api.post('/price-alerts', body));

  Future<PriceAlert> updateAlert(String id, Json body) async =>
      PriceAlert.fromJson(await _api.patch('/price-alerts/$id', body));

  Future<void> deleteAlert(String id) => _api.delete('/price-alerts/$id');
}

final wealthRepositoryProvider = Provider<WealthRepository>(
  (ref) => WealthRepository(ref.watch(apiClientProvider)),
);
