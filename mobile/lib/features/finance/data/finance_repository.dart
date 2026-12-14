import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'finance_models.dart';
import 'planning_models.dart';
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

  Future<CardSummary> cardSummary(String accountId) async =>
      CardSummary.fromJson(await _api.get('/accounts/$accountId/card'));

  Future<BudgetList> budgets({bool includeArchived = false}) async =>
      BudgetList.fromJson(
        await _api.get(
          '/budgets',
          query: {'includeArchived': includeArchived.toString()},
        ),
      );

  Future<BudgetDetail> budgetDetail(String id) async =>
      BudgetDetail.fromJson(await _api.get('/budgets/$id'));

  Future<Budget> createBudget(Json body) async =>
      Budget.fromJson(await _api.post('/budgets', body));

  Future<Budget> updateBudget(String id, Json body) async =>
      Budget.fromJson(await _api.patch('/budgets/$id', body));

  Future<void> deleteBudget(String id) => _api.delete('/budgets/$id');

  Future<RecurringList> recurringList({RecurringKind? kind}) async =>
      RecurringList.fromJson(
        await _api.get('/recurring', query: {'kind': ?kind?.api}),
      );

  Future<RecurringDetail> recurringDetail(String id) async =>
      RecurringDetail.fromJson(await _api.get('/recurring/$id'));

  Future<List<RecurringSuggestion>> recurringSuggestions() async => _items(
    await _api.get('/recurring/suggestions'),
    'items',
    RecurringSuggestion.fromJson,
  );

  Future<Recurring> createRecurring(Json body) async =>
      Recurring.fromJson(await _api.post('/recurring', body));

  Future<Recurring> updateRecurring(String id, Json body) async =>
      Recurring.fromJson(await _api.patch('/recurring/$id', body));

  Future<void> deleteRecurring(String id) => _api.delete('/recurring/$id');

  Future<RecurringAction> payRecurring(String id, Json body) async =>
      RecurringAction.fromJson(await _api.post('/recurring/$id/pay', body));

  Future<RecurringAction> markRecurringPaidOutside(String id) async =>
      RecurringAction.fromJson(await _api.post('/recurring/$id/paid-outside'));

  Future<RecurringAction> skipRecurring(String id) async =>
      RecurringAction.fromJson(await _api.post('/recurring/$id/skip'));

  Future<RecurringAction> undoRecurring(String id) async =>
      RecurringAction.fromJson(await _api.post('/recurring/$id/undo'));
}

final financeRepositoryProvider = Provider<FinanceRepository>(
  (ref) => FinanceRepository(ref.watch(apiClientProvider)),
);
