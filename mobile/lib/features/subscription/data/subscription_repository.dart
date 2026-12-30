import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'subscription_models.dart';

class SubscriptionRepository {
  SubscriptionRepository(this._api);

  final ApiClient _api;

  Future<List<Plan>> plans() async {
    final body = await _api.get('/plans');
    return (body['plans']! as List<Object?>)
        .map((plan) => Plan.fromJson(plan! as Map<String, Object?>))
        .toList(growable: false);
  }

  Future<Subscription> current() async =>
      Subscription.fromJson(await _api.get('/subscription'));

  Future<Subscription> startTrial() async =>
      Subscription.fromJson(await _api.post('/subscription/trial'));

  Future<Subscription> cancel() async =>
      Subscription.fromJson(await _api.post('/subscription/cancel'));

  Future<Subscription> resume() async =>
      Subscription.fromJson(await _api.post('/subscription/resume'));

  Future<List<BillingMethod>> methods() async {
    final body = await _api.get('/billing/methods');
    return (body['methods']! as List<Object?>)
        .map(
          (method) => BillingMethod.fromJson(method! as Map<String, Object?>),
        )
        .toList(growable: false);
  }

  Future<Quote> quote({
    required String planCode,
    required String term,
    String? promoCode,
  }) async => Quote.fromJson(
    await _api.post('/billing/quote', {
      'planCode': planCode,
      'term': term,
      if (promoCode != null && promoCode.isNotEmpty) 'promoCode': promoCode,
    }),
  );

  Future<SubscriptionOrder> placeOrder({
    required String planCode,
    required String term,
    required int expectedAmount,
    String? promoCode,
    String? methodId,
    String? reference,
    String? note,
  }) async => SubscriptionOrder.fromJson(
    await _api.post('/billing/orders', {
      'planCode': planCode,
      'term': term,
      'expectedAmount': expectedAmount,
      if (promoCode != null && promoCode.isNotEmpty) 'promoCode': promoCode,
      if (methodId != null && methodId.isNotEmpty) 'methodId': methodId,
      if (reference != null && reference.isNotEmpty) 'reference': reference,
      if (note != null && note.isNotEmpty) 'note': note,
    }),
  );

  Future<List<SubscriptionOrder>> orders() async {
    final body = await _api.get('/billing/orders');
    return (body['orders']! as List<Object?>)
        .map(
          (order) => SubscriptionOrder.fromJson(order! as Map<String, Object?>),
        )
        .toList(growable: false);
  }

  Future<List<SubscriptionOrder>> cancelOrder(String id) async {
    final body = await _api.post('/billing/orders/$id/cancel');
    return (body['orders']! as List<Object?>)
        .map(
          (order) => SubscriptionOrder.fromJson(order! as Map<String, Object?>),
        )
        .toList(growable: false);
  }

  Future<Subscription> redeemGiftCode(String code) async =>
      Subscription.fromJson(await _api.post('/billing/redeem', {'code': code}));

  Future<AvailableOffer?> availableOffer() async {
    final body = await _api.get('/billing/offer');
    final offer = body['offer'];
    return offer == null
        ? null
        : AvailableOffer.fromJson(offer as Map<String, Object?>);
  }

  Future<Subscription> claimOffer(String id) async =>
      Subscription.fromJson(await _api.post('/billing/offer/$id/claim'));
}

final subscriptionRepositoryProvider = Provider<SubscriptionRepository>(
  (ref) => SubscriptionRepository(ref.watch(apiClientProvider)),
);

final plansProvider = FutureProvider<List<Plan>>(
  (ref) => ref.watch(subscriptionRepositoryProvider).plans(),
);

final billingOrdersProvider = FutureProvider<List<SubscriptionOrder>>(
  (ref) => ref.watch(subscriptionRepositoryProvider).orders(),
);

final billingMethodsProvider = FutureProvider<List<BillingMethod>>(
  (ref) => ref.watch(subscriptionRepositoryProvider).methods(),
);

final billingOfferProvider = FutureProvider<AvailableOffer?>(
  (ref) => ref.watch(subscriptionRepositoryProvider).availableOffer(),
);
