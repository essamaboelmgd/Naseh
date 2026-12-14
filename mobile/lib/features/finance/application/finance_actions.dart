import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../data/finance_models.dart';
import '../data/finance_repository.dart';
import '../data/planning_models.dart';
import 'finance_providers.dart';

/// Every change to the user's money goes through here, so each screen
/// reads fresh numbers right after.
class FinanceActions {
  FinanceActions(this._ref);

  final Ref _ref;

  FinanceRepository get _repository => _ref.read(financeRepositoryProvider);

  Future<T> _write<T>(Future<T> Function(FinanceRepository repo) write) async {
    final result = await write(_repository);
    refreshFinance();
    return result;
  }

  void refreshFinance() {
    _ref
      ..invalidate(dashboardProvider)
      ..invalidate(accountsProvider)
      ..invalidate(allAccountsProvider)
      ..invalidate(accountDetailProvider)
      ..invalidate(transactionProvider)
      ..invalidate(transactionsProvider)
      ..invalidate(cardSummaryProvider)
      ..invalidate(budgetsProvider)
      ..invalidate(budgetDetailProvider)
      ..invalidate(recurringListProvider)
      ..invalidate(recurringDetailProvider)
      ..invalidate(recurringSuggestionsProvider);
  }

  Future<Transaction> createTransaction(Json body) =>
      _write((repo) => repo.createTransaction(body));

  Future<Transaction> updateTransaction(String id, Json body) =>
      _write((repo) => repo.updateTransaction(id, body));

  Future<void> deleteTransaction(String id) =>
      _write((repo) => repo.deleteTransaction(id));

  Future<Transaction> refund(String id, {int? amount}) =>
      _write((repo) => repo.refund(id, amount: amount));

  Future<Account> createAccount(Json body) =>
      _write((repo) => repo.createAccount(body));

  Future<Account> updateAccount(String id, Json body) =>
      _write((repo) => repo.updateAccount(id, body));

  Future<void> deleteAccount(String id) =>
      _write((repo) => repo.deleteAccount(id));

  Future<Account> adjustBalance(String id, int balance) =>
      _write((repo) => repo.adjustBalance(id, balance));

  Future<Budget> createBudget(Json body) =>
      _write((repo) => repo.createBudget(body));

  Future<Budget> updateBudget(String id, Json body) =>
      _write((repo) => repo.updateBudget(id, body));

  Future<void> deleteBudget(String id) =>
      _write((repo) => repo.deleteBudget(id));

  Future<Recurring> createRecurring(Json body) =>
      _write((repo) => repo.createRecurring(body));

  Future<Recurring> updateRecurring(String id, Json body) =>
      _write((repo) => repo.updateRecurring(id, body));

  Future<void> deleteRecurring(String id) =>
      _write((repo) => repo.deleteRecurring(id));

  Future<RecurringAction> payRecurring(String id, Json body) =>
      _write((repo) => repo.payRecurring(id, body));

  Future<RecurringAction> markRecurringPaidOutside(String id) =>
      _write((repo) => repo.markRecurringPaidOutside(id));

  Future<RecurringAction> skipRecurring(String id) =>
      _write((repo) => repo.skipRecurring(id));

  Future<RecurringAction> undoRecurring(String id) =>
      _write((repo) => repo.undoRecurring(id));
}

final financeActionsProvider = Provider<FinanceActions>(FinanceActions.new);
