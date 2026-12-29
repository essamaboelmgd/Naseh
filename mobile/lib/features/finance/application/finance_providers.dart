import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/debt_filter.dart';
import '../data/debt_models.dart';
import '../data/finance_models.dart';
import '../data/finance_repository.dart';
import '../data/goal_models.dart';
import '../data/plan_models.dart';
import '../data/planning_models.dart';
import '../data/split_models.dart';
import '../data/transaction_filter.dart';

/// A failed load shows its error at once; the screen's retry button asks again.
Duration? noRetry(int retryCount, Object error) => null;

/// The accounts load beside it, so the record sheet shows the same balances
/// as the home screen when the connection drops.
final dashboardProvider = FutureProvider.autoDispose<Dashboard>((ref) {
  ref.listen(accountsProvider, (_, _) {}, onError: (_, _) {});
  return ref.watch(financeRepositoryProvider).dashboard();
}, retry: noRetry);

final accountsProvider = FutureProvider.autoDispose<AccountList>(
  (ref) => ref.watch(financeRepositoryProvider).accounts(),
  retry: noRetry,
);

final allAccountsProvider = FutureProvider.autoDispose<AccountList>(
  (ref) => ref.watch(financeRepositoryProvider).accounts(includeArchived: true),
  retry: noRetry,
);

final paymentMethodsProvider =
    FutureProvider.autoDispose<List<LinkedPaymentMethod>>(
      (ref) => ref.watch(financeRepositoryProvider).paymentMethods(),
      retry: noRetry,
    );

final accountDetailProvider = FutureProvider.autoDispose
    .family<AccountDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).accountDetail(id),
      retry: noRetry,
    );

final categoriesProvider = FutureProvider<List<Category>>(
  (ref) => ref.watch(financeRepositoryProvider).categories(),
  retry: noRetry,
);

final institutionsProvider = FutureProvider<List<Institution>>(
  (ref) => ref.watch(financeRepositoryProvider).institutions(),
  retry: noRetry,
);

final transactionProvider = FutureProvider.autoDispose
    .family<Transaction, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).transaction(id),
      retry: noRetry,
    );

/// The pages loaded so far for one [TransactionFilter].
class TransactionList {
  const TransactionList({
    required this.items,
    required this.total,
    required this.totals,
    required this.days,
    required this.history,
    required this.page,
    this.loadingMore = false,
  });

  factory TransactionList.fromPage(TransactionPage page) => TransactionList(
    items: page.items,
    total: page.total,
    totals: page.totals,
    days: page.days,
    history: page.history,
    page: page.page,
  );

  final List<Transaction> items;
  final int total;
  final Totals totals;

  /// The server's totals for the days on the pages loaded so far.
  final List<DayTotals> days;
  final HistoryLimit history;
  final int page;
  final bool loadingMore;

  bool get hasMore => items.length < total;

  TransactionList copyWith({bool? loadingMore}) => TransactionList(
    items: items,
    total: total,
    totals: totals,
    days: days,
    history: history,
    page: page,
    loadingMore: loadingMore ?? this.loadingMore,
  );

  TransactionList appended(TransactionPage next) => TransactionList(
    items: [...items, ...next.items],
    total: next.total,
    totals: next.totals,
    days: [
      ...days,
      for (final day in next.days)
        if (!days.any((known) => known.date == day.date)) day,
    ],
    history: next.history,
    page: next.page,
  );
}

class TransactionsNotifier extends AsyncNotifier<TransactionList> {
  TransactionsNotifier(this.filter);

  final TransactionFilter filter;

  FinanceRepository get _repository => ref.read(financeRepositoryProvider);

  @override
  Future<TransactionList> build() async =>
      TransactionList.fromPage(await _repository.transactions(filter));

  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || current.loadingMore || !current.hasMore) return;
    state = AsyncData(current.copyWith(loadingMore: true));
    try {
      final next = await _repository.transactions(
        filter,
        page: current.page + 1,
      );
      if (ref.mounted) state = AsyncData(current.appended(next));
    } on Object {
      if (ref.mounted) state = AsyncData(current.copyWith(loadingMore: false));
    }
  }
}

final transactionsProvider = AsyncNotifierProvider.autoDispose
    .family<TransactionsNotifier, TransactionList, TransactionFilter>(
      TransactionsNotifier.new,
      retry: noRetry,
    );

final cardSummaryProvider = FutureProvider.autoDispose
    .family<CardSummary, String>(
      (ref, accountId) =>
          ref.watch(financeRepositoryProvider).cardSummary(accountId),
      retry: noRetry,
    );

final budgetsProvider = FutureProvider.autoDispose<BudgetList>(
  (ref) => ref.watch(financeRepositoryProvider).budgets(),
  retry: noRetry,
);

final budgetDetailProvider = FutureProvider.autoDispose
    .family<BudgetDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).budgetDetail(id),
      retry: noRetry,
    );

/// A null kind lists every kind.
final recurringListProvider = FutureProvider.autoDispose
    .family<RecurringList, RecurringKind?>(
      (ref, kind) =>
          ref.watch(financeRepositoryProvider).recurringList(kind: kind),
      retry: noRetry,
    );

final recurringDetailProvider = FutureProvider.autoDispose
    .family<RecurringDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).recurringDetail(id),
      retry: noRetry,
    );

final recurringSuggestionsProvider =
    FutureProvider.autoDispose<List<RecurringSuggestion>>(
      (ref) => ref.watch(financeRepositoryProvider).recurringSuggestions(),
      retry: noRetry,
    );

/// The people matching a search; an empty query lists everyone.
final peopleProvider = FutureProvider.autoDispose.family<PersonList, String>(
  (ref, query) => ref.watch(financeRepositoryProvider).people(query: query),
  retry: noRetry,
);

final personProvider = FutureProvider.autoDispose.family<Person, String>(
  (ref, id) => ref.watch(financeRepositoryProvider).person(id),
  retry: noRetry,
);

final personStatementProvider = FutureProvider.autoDispose
    .family<PersonStatement, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).personStatement(id),
      retry: noRetry,
    );

final debtsProvider = FutureProvider.autoDispose.family<DebtList, DebtFilter>(
  (ref, filter) => ref.watch(financeRepositoryProvider).debts(filter),
  retry: noRetry,
);

final debtDetailProvider = FutureProvider.autoDispose
    .family<DebtDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).debtDetail(id),
      retry: noRetry,
    );

final debtGroupsProvider = FutureProvider.autoDispose<List<DebtGroup>>(
  (ref) => ref.watch(financeRepositoryProvider).debtGroups(),
  retry: noRetry,
);

final splitsProvider = FutureProvider.autoDispose<SplitList>(
  (ref) => ref.watch(financeRepositoryProvider).splits(),
  retry: noRetry,
);

final splitDetailProvider = FutureProvider.autoDispose
    .family<SplitDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).splitDetail(id),
      retry: noRetry,
    );

final goalsProvider = FutureProvider.autoDispose<GoalList>(
  (ref) => ref.watch(financeRepositoryProvider).goals(),
  retry: noRetry,
);

final goalDetailProvider = FutureProvider.autoDispose
    .family<GoalDetail, String>(
      (ref, id) => ref.watch(financeRepositoryProvider).goalDetail(id),
      retry: noRetry,
    );

final planProvider = FutureProvider.autoDispose<FinancialPlan>(
  (ref) => ref.watch(financeRepositoryProvider).plan(),
  retry: noRetry,
);
