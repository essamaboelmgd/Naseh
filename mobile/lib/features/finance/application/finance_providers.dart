import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/finance_models.dart';
import '../data/finance_repository.dart';
import '../data/planning_models.dart';
import '../data/transaction_filter.dart';

/// A failed load shows its error at once; the screen's retry button asks again.
Duration? noRetry(int retryCount, Object error) => null;

final dashboardProvider = FutureProvider.autoDispose<Dashboard>(
  (ref) => ref.watch(financeRepositoryProvider).dashboard(),
  retry: noRetry,
);

final accountsProvider = FutureProvider.autoDispose<AccountList>(
  (ref) => ref.watch(financeRepositoryProvider).accounts(),
  retry: noRetry,
);

final allAccountsProvider = FutureProvider.autoDispose<AccountList>(
  (ref) => ref.watch(financeRepositoryProvider).accounts(includeArchived: true),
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
    required this.history,
    required this.page,
    this.loadingMore = false,
  });

  factory TransactionList.fromPage(TransactionPage page) => TransactionList(
    items: page.items,
    total: page.total,
    totals: page.totals,
    history: page.history,
    page: page.page,
  );

  final List<Transaction> items;
  final int total;
  final Totals totals;
  final HistoryLimit history;
  final int page;
  final bool loadingMore;

  bool get hasMore => items.length < total;

  TransactionList copyWith({bool? loadingMore}) => TransactionList(
    items: items,
    total: total,
    totals: totals,
    history: history,
    page: page,
    loadingMore: loadingMore ?? this.loadingMore,
  );

  TransactionList appended(TransactionPage next) => TransactionList(
    items: [...items, ...next.items],
    total: next.total,
    totals: next.totals,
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
