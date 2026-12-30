import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../data/debt_models.dart';
import '../data/finance_models.dart';
import '../data/finance_repository.dart';
import '../data/goal_models.dart';
import '../data/plan_models.dart';
import '../data/planning_models.dart';
import '../data/split_models.dart';
import 'finance_providers.dart';
import 'wealth_providers.dart';
import '../../daily_review/data/daily_review_provider.dart';
import '../../offline/application/transaction_outbox.dart';
import '../../offline/data/transaction_drafts.dart';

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
      ..invalidate(paymentMethodsProvider)
      ..invalidate(accountsProvider)
      ..invalidate(allAccountsProvider)
      ..invalidate(accountDetailProvider)
      ..invalidate(transactionProvider)
      ..invalidate(transactionsProvider)
      ..invalidate(cardSummaryProvider)
      ..invalidate(budgetsProvider)
      ..invalidate(budgetDetailProvider)
      ..invalidate(goalsProvider)
      ..invalidate(goalDetailProvider)
      ..invalidate(planProvider)
      ..invalidate(recurringListProvider)
      ..invalidate(recurringDetailProvider)
      ..invalidate(recurringSuggestionsProvider)
      ..invalidate(peopleProvider)
      ..invalidate(personProvider)
      ..invalidate(personStatementProvider)
      ..invalidate(debtsProvider)
      ..invalidate(debtDetailProvider)
      ..invalidate(debtGroupsProvider)
      ..invalidate(splitsProvider)
      ..invalidate(splitDetailProvider)
      ..invalidate(netWorthProvider);
    _ref.invalidate(dailyReviewProvider);
  }

  /// Saves a new transaction on the phone, then sends it when it can.
  Future<RecordResult> recordTransaction(
    Json body, {
    TransactionDraft? replaces,
  }) => _ref.read(transactionOutboxProvider).record(body, replaces: replaces);

  Future<Transaction> updateTransaction(String id, Json body) =>
      _write((repo) => repo.updateTransaction(id, body));

  Future<void> deleteTransaction(String id) =>
      _write((repo) => repo.deleteTransaction(id));

  Future<Transaction> refund(String id, {int? amount}) =>
      _write((repo) => repo.refund(id, amount: amount));

  Future<AccountList> reorderAccounts(List<String> ids) =>
      _write((repo) => repo.reorderAccounts(ids));

  Future<LinkedPaymentMethod> savePaymentMethod(Json body, {String? id}) =>
      _write((repo) => repo.savePaymentMethod(body, id: id));

  Future<void> deletePaymentMethod(String id) =>
      _write((repo) => repo.deletePaymentMethod(id));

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

  Future<Goal> createGoal(Json body) => _write((repo) => repo.createGoal(body));

  Future<Goal> updateGoal(String id, Json body) =>
      _write((repo) => repo.updateGoal(id, body));

  Future<void> deleteGoal(String id) => _write((repo) => repo.deleteGoal(id));

  Future<GoalDetail> addGoalContribution(String id, Json body) =>
      _write((repo) => repo.addGoalContribution(id, body));

  Future<void> updateGoalContribution(
    String id,
    String contributionId,
    Json body,
  ) => _write((repo) => repo.updateGoalContribution(id, contributionId, body));

  Future<void> deleteGoalContribution(String id, String contributionId) =>
      _write((repo) => repo.deleteGoalContribution(id, contributionId));

  Future<FinancialPlan> updatePlan(Json body) =>
      _write((repo) => repo.updatePlan(body));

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

  Future<Person> createPerson(Json body) =>
      _write((repo) => repo.createPerson(body));

  Future<Person> updatePerson(String id, Json body) =>
      _write((repo) => repo.updatePerson(id, body));

  Future<void> deletePerson(String id) =>
      _write((repo) => repo.deletePerson(id));

  Future<Person> mergePerson(String id, String intoId) =>
      _write((repo) => repo.mergePerson(id, intoId));

  Future<SettleResult> settlePerson(
    String id, {
    required DebtDirection direction,
    String? accountId,
  }) => _write(
    (repo) => repo.settlePerson(id, direction: direction, accountId: accountId),
  );

  Future<DebtDetail> createDebt(Json body) =>
      _write((repo) => repo.createDebt(body));

  Future<DebtDetail> updateDebt(String id, Json body) =>
      _write((repo) => repo.updateDebt(id, body));

  Future<void> deleteDebt(String id) => _write((repo) => repo.deleteDebt(id));

  Future<DebtDetail> payDebt(String id, Json body) =>
      _write((repo) => repo.payDebt(id, body));

  Future<void> updateDebtPayment(String id, String paymentId, Json body) =>
      _write((repo) => repo.updateDebtPayment(id, paymentId, body));

  Future<void> deleteDebtPayment(String id, String paymentId) =>
      _write((repo) => repo.deleteDebtPayment(id, paymentId));

  Future<SettleResult> settleDebts(List<String> ids, {String? accountId}) =>
      _write((repo) => repo.settleDebts(ids, accountId: accountId));

  Future<void> saveCategory(Json body, {String? id}) async {
    await _write((repo) => repo.saveCategory(body, id: id));
    _ref.invalidate(categoriesProvider);
  }

  Future<void> deleteCategory(String id) async {
    await _write((repo) => repo.deleteCategory(id));
    _ref.invalidate(categoriesProvider);
  }

  Future<SplitDetail> renameSplit(String id, String title) =>
      _write((repo) => repo.renameSplit(id, title));

  Future<SplitDetail> createSplit(Json body) =>
      _write((repo) => repo.createSplit(body));

  Future<void> deleteSplit(String id) => _write((repo) => repo.deleteSplit(id));

  Future<SplitDetail> regenerateSplitToken(String id) =>
      _write((repo) => repo.regenerateSplitToken(id));

  Future<SplitDetail> settleParticipant(
    String id,
    String participantId, {
    String? accountId,
  }) => _write(
    (repo) => repo.settleParticipant(id, participantId, accountId: accountId),
  );
}

final financeActionsProvider = Provider<FinanceActions>(FinanceActions.new);
