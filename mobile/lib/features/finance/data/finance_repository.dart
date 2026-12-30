import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import 'debt_filter.dart';
import 'debt_models.dart';
import 'finance_models.dart';
import 'goal_models.dart';
import 'plan_models.dart';
import 'planning_models.dart';
import 'split_models.dart';
import 'transaction_filter.dart';

/// The most splits one request asks for; older ones are out of the list.
const splitsPageSize = 100;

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

  Future<AccountList> reorderAccounts(List<String> accountIds) async =>
      AccountList.fromJson(
        await _api.put('/accounts/order', {'accountIds': accountIds}),
      );

  Future<List<LinkedPaymentMethod>> paymentMethods() async => _items(
    await _api.get('/payment-methods'),
    'paymentMethods',
    LinkedPaymentMethod.fromJson,
  );

  Future<LinkedPaymentMethod> savePaymentMethod(
    Json body, {
    String? id,
  }) async => LinkedPaymentMethod.fromJson(
    id == null
        ? await _api.post('/payment-methods', body)
        : await _api.patch('/payment-methods/$id', body),
  );

  Future<void> deletePaymentMethod(String id) =>
      _api.delete('/payment-methods/$id');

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

  Future<void> saveCategory(Json body, {String? id}) async => id == null
      ? await _api.post('/categories', body)
      : await _api.patch('/categories/$id', body);

  Future<void> deleteCategory(String id) => _api.delete('/categories/$id');

  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async => TransactionPage.fromJson(
    await _api.get('/transactions', query: filter.toQuery(page: page)),
  );

  Future<Transaction> transaction(String id) async =>
      Transaction.fromJson(await _api.get('/transactions/$id'));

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

  Future<GoalList> goals({bool includeArchived = false}) async =>
      GoalList.fromJson(
        await _api.get(
          '/goals',
          query: {'includeArchived': includeArchived.toString()},
        ),
      );

  Future<GoalDetail> goalDetail(String id) async =>
      GoalDetail.fromJson(await _api.get('/goals/$id'));

  Future<Goal> createGoal(Json body) async =>
      Goal.fromJson(await _api.post('/goals', body));

  Future<Goal> updateGoal(String id, Json body) async =>
      Goal.fromJson(await _api.patch('/goals/$id', body));

  Future<void> deleteGoal(String id) => _api.delete('/goals/$id');

  Future<GoalDetail> addGoalContribution(String id, Json body) async =>
      GoalDetail.fromJson(await _api.post('/goals/$id/contributions', body));

  Future<void> updateGoalContribution(
    String id,
    String contributionId,
    Json body,
  ) => _api.patch('/goals/$id/contributions/$contributionId', body);

  Future<void> deleteGoalContribution(String id, String contributionId) =>
      _api.delete('/goals/$id/contributions/$contributionId');

  Future<FinancialPlan> plan() async =>
      FinancialPlan.fromJson(await _api.get('/plan'));

  Future<FinancialPlan> updatePlan(Json body) async =>
      FinancialPlan.fromJson(await _api.patch('/plan', body));

  Future<PlanPreview> previewPlan(Json body) async =>
      PlanPreview.fromJson(await _api.post('/plan/preview', body));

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

  Future<PersonList> people({String query = ''}) async => PersonList.fromJson(
    await _api.get('/people', query: {'q': ?(query.isEmpty ? null : query)}),
  );

  Future<Person> person(String id) async =>
      Person.fromJson(await _api.get('/people/$id'));

  Future<Person> createPerson(Json body) async =>
      Person.fromJson(await _api.post('/people', body));

  Future<Person> updatePerson(String id, Json body) async =>
      Person.fromJson(await _api.patch('/people/$id', body));

  Future<void> deletePerson(String id) => _api.delete('/people/$id');

  Future<Person> mergePerson(String id, String intoId) async =>
      Person.fromJson(await _api.post('/people/$id/merge', {'intoId': intoId}));

  Future<PersonStatement> personStatement(String id) async =>
      PersonStatement.fromJson(await _api.get('/people/$id/statement'));

  Future<SettleResult> settlePerson(
    String id, {
    required DebtDirection direction,
    String? accountId,
  }) async => SettleResult.fromJson(
    await _api.post('/people/$id/settle', {
      'direction': direction.api,
      'accountId': ?accountId,
    }),
  );

  Future<DebtList> debts(DebtFilter filter) async =>
      DebtList.fromJson(await _api.get('/debts', query: filter.toQuery()));

  Future<DebtDetail> debtDetail(String id) async =>
      DebtDetail.fromJson(await _api.get('/debts/$id'));

  Future<List<DebtGroup>> debtGroups() async =>
      _items(await _api.get('/debts/groups'), 'groups', DebtGroup.fromJson);

  Future<DebtDetail> createDebt(Json body) async =>
      DebtDetail.fromJson(await _api.post('/debts', body));

  Future<DebtDetail> updateDebt(String id, Json body) async =>
      DebtDetail.fromJson(await _api.patch('/debts/$id', body));

  Future<void> deleteDebt(String id) => _api.delete('/debts/$id');

  Future<DebtDetail> payDebt(String id, Json body) async =>
      DebtDetail.fromJson(await _api.post('/debts/$id/payments', body));

  Future<void> updateDebtPayment(String id, String paymentId, Json body) =>
      _api.patch('/debts/$id/payments/$paymentId', body);

  Future<void> deleteDebtPayment(String id, String paymentId) =>
      _api.delete('/debts/$id/payments/$paymentId');

  Future<SettleResult> settleDebts(
    List<String> ids, {
    String? accountId,
  }) async => SettleResult.fromJson(
    await _api.post('/debts/settle', {'ids': ids, 'accountId': ?accountId}),
  );

  Future<SplitList> splits() async => SplitList.fromJson(
    await _api.get('/splits', query: {'page': 1, 'pageSize': splitsPageSize}),
  );

  Future<SplitDetail> splitDetail(String id) async =>
      SplitDetail.fromJson(await _api.get('/splits/$id'));

  Future<SplitPreview> previewSplit(Json body) async =>
      SplitPreview.fromJson(await _api.post('/splits/preview', body));

  Future<SplitDetail> createSplit(Json body) async =>
      SplitDetail.fromJson(await _api.post('/splits', body));

  Future<void> deleteSplit(String id) => _api.delete('/splits/$id');

  Future<SplitDetail> renameSplit(String id, String title) async =>
      SplitDetail.fromJson(await _api.patch('/splits/$id', {'title': title}));

  Future<SplitDetail> regenerateSplitToken(String id) async =>
      SplitDetail.fromJson(await _api.post('/splits/$id/token'));

  Future<SplitDetail> settleParticipant(
    String id,
    String participantId, {
    String? accountId,
  }) async => SplitDetail.fromJson(
    await _api.post('/splits/$id/participants/$participantId/settle', {
      'accountId': ?accountId,
    }),
  );
}

final financeRepositoryProvider = Provider<FinanceRepository>(
  (ref) => FinanceRepository(ref.watch(apiClientProvider)),
);
