import 'package:flutter_test/flutter_test.dart' show Fake;
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/finance/data/debt_filter.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/goal_models.dart';
import 'package:naseh/features/finance/data/plan_models.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';

import 'debt_fixtures.dart';
import 'goal_fixtures.dart';
import 'planning_fixtures.dart';

Json accountJson({
  String id = 'acc-1',
  String name = 'حساب المرتب',
  String kind = 'BANK',
  String? institution = 'cib',
  String? last4,
  String currency = 'EGP',
  int balance = 1250000,
  int? creditLimit,
  bool archived = false,
}) => {
  'id': id,
  'name': name,
  'kind': kind,
  'institution': institution,
  'last4': last4,
  'currency': currency,
  'balance': balance,
  'openingBalance': 0,
  'creditLimit': creditLimit,
  'statementDay': kind == 'CREDIT_CARD' ? 20 : null,
  'dueDay': kind == 'CREDIT_CARD' ? 10 : null,
  'minPaymentPercent': kind == 'CREDIT_CARD' ? 5 : null,
  'excludeFromTotal': false,
  'archived': archived,
  'createdAt': '2026-01-01T00:00:00.000Z',
};

Json categoryRefJson({
  String id = 'cat-food',
  String name = 'أكل وشرب',
  String icon = 'food',
  String tone = 'orange',
}) => {'id': id, 'key': null, 'name': name, 'icon': icon, 'tone': tone};

Json categoryJson({
  String id = 'cat-food',
  String name = 'أكل وشرب',
  String icon = 'food',
  String tone = 'orange',
  String kind = 'EXPENSE',
  bool archived = false,
}) => {
  ...categoryRefJson(id: id, name: name, icon: icon, tone: tone),
  'kind': kind,
  'parentId': null,
  'archived': archived,
  'protected': false,
};

Json accountRefJson(Json account) => {
  'id': account['id'],
  'name': account['name'],
  'kind': account['kind'],
  'institution': account['institution'],
  'numberLast4': account['last4'],
  'currency': account['currency'],
};

Json transactionJson({
  String id = 'tx-1',
  String type = 'EXPENSE',
  int amount = 18500,
  int fee = 0,
  String? title = 'طلبات',
  Json? category,
  Json? account,
  required DateTime occurredAt,
}) => {
  'id': id,
  'type': type,
  'amount': amount,
  'fee': fee,
  'toAmount': null,
  'currency': 'EGP',
  'account': accountRefJson(account ?? accountJson()),
  'toAccount': null,
  'category': category ?? categoryRefJson(),
  'title': title,
  'note': null,
  'occurredAt': occurredAt.toUtc().toIso8601String(),
  'source': 'MANUAL',
  'excludeFromStats': false,
  'refundOfId': null,
  'refundedAmount': 0,
  'createdAt': occurredAt.toUtc().toIso8601String(),
};

Json summaryJson({int total = 130000}) => {
  'currency': 'EGP',
  'total': total,
  'changeThisPeriod': 250000,
  'byKind': [
    {'kind': 'BANK', 'total': 1250000},
    {'kind': 'CASH', 'total': 80000},
    {'kind': 'CREDIT_CARD', 'total': -1200000},
  ],
  'otherCurrencies': <Json>[],
};

Json accountListJson(List<Json> accounts) => {
  'accounts': accounts,
  'summary': summaryJson(),
};

/// Midnight today plus [hour]:[minute], so day groups never depend on the clock.
DateTime today(int hour, int minute, {int daysAgo = 0, DateTime? now}) {
  final day = now ?? DateTime.now();
  return DateTime(day.year, day.month, day.day - daysAgo, hour, minute);
}

final cardJson = accountJson(
  id: 'acc-card',
  name: 'كارت CIB',
  kind: 'CREDIT_CARD',
  last4: '4821',
  balance: -1200000,
  creditLimit: 5000000,
);

final cashJson = accountJson(
  id: 'acc-cash',
  name: 'كاش',
  kind: 'CASH',
  institution: null,
  balance: 80000,
);

List<Json> sampleAccounts() => [accountJson(), cashJson, cardJson];

List<Json> sampleCategories() => [
  categoryJson(),
  categoryJson(id: 'cat-transport', name: 'مواصلات', icon: 'car', tone: 'blue'),
  categoryJson(
    id: 'cat-salary',
    name: 'مرتب',
    icon: 'briefcase',
    tone: 'green',
    kind: 'INCOME',
  ),
];

List<Json> sampleTransactions({DateTime? now}) => [
  transactionJson(
    id: 'tx-1',
    occurredAt: today(14, 30, now: now),
  ),
  transactionJson(
    id: 'tx-2',
    title: 'أوبر',
    amount: 9000,
    category: categoryRefJson(
      id: 'cat-transport',
      name: 'مواصلات',
      icon: 'car',
      tone: 'blue',
    ),
    occurredAt: today(9, 5, now: now),
  ),
  transactionJson(
    id: 'tx-3',
    type: 'INCOME',
    title: 'مرتب',
    amount: 1500000,
    category: categoryRefJson(
      id: 'cat-salary',
      name: 'مرتب',
      icon: 'briefcase',
      tone: 'green',
    ),
    occurredAt: today(10, 0, daysAgo: 1, now: now),
  ),
];

/// The server's per-day totals for [items]: expenses out, income in, nothing
/// else counted.
List<Json> dayTotalsJson(List<Json> items) {
  final spending = <String, int>{};
  final income = <String, int>{};
  for (final item in items) {
    final day = DateTime.parse(
      item['occurredAt']! as String,
    ).toLocal().toIso8601String().substring(0, 10);
    final amount = item['amount']! as int;
    switch (item['type']) {
      case 'EXPENSE':
        spending[day] = (spending[day] ?? 0) + amount;
      case 'INCOME':
        income[day] = (income[day] ?? 0) + amount;
    }
  }
  return [
    for (final day in {...spending.keys, ...income.keys})
      {
        'date': day,
        'income': income[day] ?? 0,
        'spending': spending[day] ?? 0,
        'net': (income[day] ?? 0) - (spending[day] ?? 0),
      },
  ];
}

Json transactionPageJson(List<Json> items, {int? total, int page = 1}) => {
  'items': items,
  'page': page,
  'pageSize': transactionsPageSize,
  'total': total ?? items.length,
  'totals': {
    'currency': 'EGP',
    'income': 1500000,
    'spending': 27500,
    'net': 1472500,
  },
  'days': dayTotalsJson(items),
  'history': {'limitedFrom': null, 'hiddenCount': 0},
};

Json dashboardJson({
  List<Json>? accounts,
  List<Json>? recent,
  List<Json>? upcoming,
  List<Json>? budgets,
  List<Json>? goals,
  Json? safeToSpend,
}) => {
  'currency': 'EGP',
  'period': {
    'start': '2026-12-01T00:00:00.000Z',
    'end': '2026-12-31T00:00:00.000Z',
    'salaryDay': 1,
  },
  'spending': {'total': 4275000, 'previous': 3800000, 'changePercent': 12},
  'income': {'total': 1500000, 'previous': 1500000, 'changePercent': 0},
  'daily': [
    for (var day = 0; day < 14; day++)
      {
        'date': '2026-12-${(day + 1).toString().padLeft(2, '0')}',
        'spending': 150000 + day * day * 12000,
        'income': 0,
      },
  ],
  'topCategories': [
    {'category': categoryRefJson(), 'total': 1800000, 'share': 42.0},
    {
      'category': categoryRefJson(
        id: 'cat-transport',
        name: 'مواصلات',
        icon: 'car',
        tone: 'blue',
      ),
      'total': 950000,
      'share': 22.0,
    },
  ],
  'accounts': accountListJson(accounts ?? sampleAccounts()),
  'recent': recent ?? sampleTransactions(),
  'upcoming': upcoming ?? sampleRecurring().take(3).toList(),
  'budgets': budgets ?? sampleBudgets(),
  'debts': {
    'lent': 210000,
    'borrowed': 300000,
    'net': -90000,
    'overdueCount': 1,
  },
  'goals': goals ?? sampleGoals(),
  'safeToSpend': safeToSpend ?? safeToSpendJson(),
};

Json emptyDashboardJson() => {
  ...dashboardJson(
    accounts: <Json>[],
    recent: <Json>[],
    upcoming: <Json>[],
    budgets: <Json>[],
  ),
  'daily': <Json>[],
  'topCategories': <Json>[],
};

/// Instapay's quote for 100 in a 9,800 account: 0.1% with a 5 minimum, 20 cap.
const testTransferFee = TransferFee(
  fee: 500,
  rule: 'INSTAPAY',
  rateBasisPoints: 10,
  minFee: 500,
  maxFee: 2000,
  balanceAfter: 960000,
);

/// A repository that answers from memory and remembers what was written.
class FakeFinance extends Fake implements FinanceRepository {
  /// The banks and wallets the account setup offers.
  List<Institution> institutionList = const [];

  @override
  Future<TransferFee> transferFee({
    required String accountId,
    required int amount,
  }) async => testTransferFee;

  @override
  Future<SplitPreview> previewSplit(Json body) async {
    previewedSplits.add(body);
    return SplitPreview.fromJson({
      'subtotal': 20000,
      'taxAmount': 0,
      'serviceAmount': 0,
      'total': 20000,
      'shares': [
        for (final (i, p) in (body['participants']! as List).indexed)
          {'key': (p as Json)['key'], 'share': 12345 + i},
      ],
    });
  }

  FakeFinance({
    Json? dashboard,
    List<Json>? accounts,
    List<Json>? categories,
    List<Json>? transactions,
    List<Json>? budgets,
    List<Json>? recurring,
    List<Json>? suggestions,
    List<Json>? debts,
    List<Json>? goals,
    this.goalSummary,
    Json? plan,
    this.pageSize = transactionsPageSize,
  }) : goalData = goals ?? sampleGoals(),
       planData = plan ?? planJson(),
       budgetData = budgets ?? sampleBudgets(),
       recurringData = recurring ?? sampleRecurring(),
       suggestionData = suggestions ?? const [],
       debtData = debts ?? sampleDebts(),
       dashboardData = dashboard ?? dashboardJson(),
       accountData = accounts ?? sampleAccounts(),
       categoryData = categories ?? sampleCategories(),
       transactionData = transactions ?? sampleTransactions();

  final Json dashboardData;
  final List<Json> accountData;
  final List<Json> categoryData;
  final List<Json> transactionData;
  final List<Json> budgetData;
  final List<Json> recurringData;
  final List<Json> suggestionData;
  final List<Json> debtData;
  final List<Json> goalData;
  final Json? goalSummary;
  Json planData;
  final createdGoals = <Json>[];
  final goalUpdates = <(String, Json)>[];
  final deletedGoals = <String>[];
  final contributions = <(String, Json)>[];
  final deletedContributions = <(String, String)>[];
  final planUpdates = <Json>[];
  final payments = <(String, Json)>[];
  final settledDebts = <List<String>>[];
  final settledPeople = <(String, DebtDirection)>[];
  final createdSplits = <Json>[];
  final previewedSplits = <Json>[];
  final int pageSize;

  final createdBudgets = <Json>[];
  final createdRecurring = <Json>[];
  final paid = <(String, Json)>[];
  final recurringActions = <String>[];
  final created = <Json>[];
  final deleted = <String>[];
  final refunds = <(String, int?)>[];
  final pagesRequested = <int>[];

  @override
  Future<Dashboard> dashboard() async => Dashboard.fromJson(dashboardData);

  @override
  Future<AccountList> accounts({bool includeArchived = false}) async =>
      AccountList.fromJson(accountListJson(accountData));

  @override
  Future<List<Category>> categories() async =>
      categoryData.map(Category.fromJson).toList();

  @override
  Future<List<Institution>> institutions() async => institutionList;

  @override
  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async {
    pagesRequested.add(page);
    final start = (page - 1) * pageSize;
    final slice = transactionData.skip(start).take(pageSize).toList();
    return TransactionPage.fromJson(
      transactionPageJson(slice, total: transactionData.length, page: page),
    );
  }

  @override
  Future<Transaction> transaction(String id) async => Transaction.fromJson(
    transactionData.firstWhere((json) => json['id'] == id),
  );

  @override
  Future<void> deleteTransaction(String id) async => deleted.add(id);

  @override
  Future<Transaction> refund(String id, {int? amount}) async {
    refunds.add((id, amount));
    return transaction(id);
  }

  @override
  Future<Transaction> createTransaction(Json body) async {
    created.add(body);
    return Transaction.fromJson(transactionData.first);
  }

  @override
  Future<AccountDetail> accountDetail(String id) async =>
      AccountDetail.fromJson({
        'account': accountData.firstWhere((json) => json['id'] == id),
        'history': [
          for (var day = 0; day < 10; day++)
            {
              'date': '2026-12-${(day + 1).toString().padLeft(2, '0')}',
              'balance': -1000000 - day * 20000,
            },
        ],
      });

  @override
  Future<CardSummary> cardSummary(String accountId) async =>
      CardSummary.fromJson(cardSummaryJson());

  @override
  Future<BudgetList> budgets({bool includeArchived = false}) async =>
      BudgetList.fromJson(budgetListJson(budgetData));

  @override
  Future<BudgetDetail> budgetDetail(String id) async => BudgetDetail.fromJson(
    budgetDetailJson(budgetData.firstWhere((json) => json['id'] == id)),
  );

  @override
  Future<Budget> createBudget(Json body) async {
    createdBudgets.add(body);
    return Budget.fromJson(budgetData.first);
  }

  @override
  Future<GoalList> goals({bool includeArchived = false}) async =>
      GoalList.fromJson(goalListJson(goalData, summary: goalSummary));

  @override
  Future<GoalDetail> goalDetail(String id) async => GoalDetail.fromJson(
    goalDetailJson(goalData.firstWhere((json) => json['id'] == id)),
  );

  @override
  Future<Goal> createGoal(Json body) async {
    createdGoals.add(body);
    return Goal.fromJson(goalData.first);
  }

  @override
  Future<Goal> updateGoal(String id, Json body) async {
    goalUpdates.add((id, body));
    return Goal.fromJson(goalData.firstWhere((json) => json['id'] == id));
  }

  @override
  Future<void> deleteGoal(String id) async => deletedGoals.add(id);

  @override
  Future<GoalDetail> addGoalContribution(String id, Json body) async {
    contributions.add((id, body));
    return goalDetail(id);
  }

  @override
  Future<void> deleteGoalContribution(String id, String contributionId) async =>
      deletedContributions.add((id, contributionId));

  @override
  Future<FinancialPlan> plan() async => FinancialPlan.fromJson(planData);

  @override
  Future<FinancialPlan> updatePlan(Json body) async {
    planUpdates.add(body);
    return plan();
  }

  final planPreviews = <Json>[];

  /// Shares the expected income the way the server does, for the sheets.
  @override
  Future<PlanPreview> previewPlan(Json body) async {
    planPreviews.add(body);
    final income = (planData['income'] as Json)['expected']! as int;
    final allocation = body['allocation']! as Json;
    int share(int total, Object? percent) =>
        total * (percent as int? ?? 0) ~/ 100;
    final investments = share(income, allocation['investments']);
    final savings = share(income, allocation['savings']);
    final planned = investments > 0
        ? investments
        : share(savings, body['investmentPercent']);
    final split = (body['investmentSplit'] as List<Object?>?) ?? const [];
    return PlanPreview.fromJson({
      'income': income,
      'buckets': [
        for (final key in [
          'essentials',
          'wants',
          'savings',
          'investments',
          'debts',
        ])
          {
            'key': key.toUpperCase(),
            'percent': allocation[key] ?? 0,
            'planned': share(income, allocation[key]),
          },
      ],
      'investment': {
        'source': investments > 0 ? 'INVESTMENTS_BUCKET' : 'SAVINGS_SHARE',
        'percentOfSavings': body['investmentPercent'] ?? 0,
        'planned': planned,
        'remainingSavings': savings,
        'split': [
          for (final line in split.cast<Json>())
            {...line, 'amount': share(planned, line['percent'])},
        ],
      },
    });
  }

  @override
  Future<RecurringList> recurringList({RecurringKind? kind}) async =>
      RecurringList.fromJson(
        recurringListJson([
          for (final json in recurringData)
            if (kind == null || json['kind'] == kind.api) json,
        ]),
      );

  @override
  Future<RecurringDetail> recurringDetail(String id) async =>
      RecurringDetail.fromJson(
        recurringDetailJson(
          recurringData.firstWhere((json) => json['id'] == id),
        ),
      );

  @override
  Future<List<RecurringSuggestion>> recurringSuggestions() async =>
      suggestionData.map(RecurringSuggestion.fromJson).toList();

  @override
  Future<Recurring> createRecurring(Json body) async {
    createdRecurring.add(body);
    return Recurring.fromJson(recurringData.first);
  }

  @override
  Future<RecurringAction> payRecurring(String id, Json body) async {
    paid.add((id, body));
    return _action(id);
  }

  @override
  Future<RecurringAction> markRecurringPaidOutside(String id) async {
    recurringActions.add('outside:$id');
    return _action(id);
  }

  @override
  Future<RecurringAction> skipRecurring(String id) async {
    recurringActions.add('skip:$id');
    return _action(id);
  }

  @override
  Future<RecurringAction> undoRecurring(String id) async {
    recurringActions.add('undo:$id');
    return _action(id);
  }

  @override
  Future<DebtList> debts(DebtFilter filter) async => DebtList.fromJson(
    debtListJson([
      for (final json in debtData)
        if ((filter.direction == null ||
                json['direction'] == filter.direction!.api) &&
            (filter.personId == null ||
                (json['person']! as Json)['id'] == filter.personId))
          json,
    ]),
  );

  @override
  Future<DebtDetail> debtDetail(String id) async => DebtDetail.fromJson(
    debtDetailJson(debtData.firstWhere((json) => json['id'] == id)),
  );

  @override
  Future<List<DebtGroup>> debtGroups() async => const [];

  @override
  Future<DebtDetail> payDebt(String id, Json body) async {
    payments.add((id, body));
    return debtDetail(id);
  }

  @override
  Future<SettleResult> settleDebts(
    List<String> ids, {
    String? accountId,
  }) async {
    settledDebts.add(ids);
    return SettleResult(count: ids.length, totals: const []);
  }

  @override
  Future<Person> person(String id) async => Person.fromJson(personJson());

  @override
  Future<PersonList> people({String query = ''}) async => PersonList.fromJson({
    'people': [personJson(), personJson(id: 'per-sara', name: 'سارة')],
  });

  @override
  Future<PersonStatement> personStatement(String id) async =>
      PersonStatement.fromJson(statementJson());

  @override
  Future<SettleResult> settlePerson(
    String id, {
    required DebtDirection direction,
    String? accountId,
  }) async {
    settledPeople.add((id, direction));
    return const SettleResult(count: 2, totals: []);
  }

  @override
  Future<SplitList> splits() async => SplitList.fromJson({
    'items': [splitSummaryJson()],
    'meta': {'page': 1, 'pageSize': 100, 'total': 1},
  });

  @override
  Future<SplitDetail> splitDetail(String id) async =>
      SplitDetail.fromJson(splitDetailJson());

  @override
  Future<SplitDetail> createSplit(Json body) async {
    createdSplits.add(body);
    return SplitDetail.fromJson(splitDetailJson());
  }

  RecurringAction _action(String id) => RecurringAction.fromJson(
    recurringActionJson(recurringData.firstWhere((json) => json['id'] == id)),
  );
}
