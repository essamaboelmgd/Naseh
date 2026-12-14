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
}

final subscriptionRepositoryProvider = Provider<SubscriptionRepository>(
  (ref) => SubscriptionRepository(ref.watch(apiClientProvider)),
);

final plansProvider = FutureProvider<List<Plan>>(
  (ref) => ref.watch(subscriptionRepositoryProvider).plans(),
);
