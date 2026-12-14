import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'finance_models.dart';
import 'transaction_filter.dart';

List<T> _items<T>(Json body, String key, T Function(Json json) parse) =>
    (body[key]! as List<Object?>)
        .map((item) => parse(item! as Json))
        .toList(growable: false);

class FinanceRepository {
  FinanceRepository(this._api);

  final ApiClient _api;

  Future<Dashboard> dashboard() async =>
      Dashboard.fromJson(await _api.get('/dashboard'));

  Future<AccountList> accounts({bool includeArchived = false}) async =>
      AccountList.fromJson(
        await _api.get(
          '/accounts',
          query: {'includeArchived': includeArchived},
        ),
      );

  Future<AccountDetail> accountDetail(String id) async =>
      AccountDetail.fromJson(await _api.get('/accounts/$id'));

  Future<Account> createAccount(Json body) async =>
      Account.fromJson(await _api.post('/accounts', body));

  Future<Account> updateAccount(String id, Json body) async =>
      Account.fromJson(await _api.patch('/accounts/$id', body));

  Future<void> deleteAccount(String id) => _api.delete('/accounts/$id');

  Future<Account> adjustBalance(String id, int balance) async =>
      Account.fromJson(
        await _api.post('/accounts/$id/adjust', {'balance': balance}),
      );

  Future<List<Institution>> institutions() async => _items(
    await _api.get('/institutions'),
    'institutions',
    Institution.fromJson,
  );

  Future<List<Category>> categories() async =>
      _items(await _api.get('/categories'), 'categories', Category.fromJson);

  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async => TransactionPage.fromJson(
    await _api.get('/transactions', query: filter.toQuery(page: page)),
  );

  Future<Transaction> transaction(String id) async =>
      Transaction.fromJson(await _api.get('/transactions/$id'));

  Future<Transaction> createTransaction(Json body) async =>
      Transaction.fromJson(await _api.post('/transactions', body));

  Future<Transaction> updateTransaction(String id, Json body) async =>
      Transaction.fromJson(await _api.patch('/transactions/$id', body));

  Future<void> deleteTransaction(String id) => _api.delete('/transactions/$id');

  Future<Transaction> refund(String id, {int? amount}) async =>
      Transaction.fromJson(
        await _api.post('/transactions/$id/refund', {'amount': ?amount}),
      );

  Future<TransferFee> transferFee({
    required String accountId,
    required int amount,
  }) async => TransferFee.fromJson(
    await _api.get(
      '/transactions/transfer-fee',
      query: {'accountId': accountId, 'amount': amount},
    ),
  );
}

final financeRepositoryProvider = Provider<FinanceRepository>(
  (ref) => FinanceRepository(ref.watch(apiClientProvider)),
);
