import 'package:flutter_test/flutter_test.dart' show Fake;
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';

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
DateTime today(int hour, int minute, {int daysAgo = 0}) {
  final now = DateTime.now();
  return DateTime(now.year, now.month, now.day - daysAgo, hour, minute);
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

List<Json> sampleTransactions() => [
  transactionJson(id: 'tx-1', occurredAt: today(14, 30)),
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
    occurredAt: today(9, 5),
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
    occurredAt: today(10, 0, daysAgo: 1),
  ),
];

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
  'history': {'limitedFrom': null, 'hiddenCount': 0},
};

Json dashboardJson({List<Json>? accounts, List<Json>? recent}) => {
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
};

Json emptyDashboardJson() => {
  ...dashboardJson(accounts: <Json>[], recent: <Json>[]),
  'daily': <Json>[],
  'topCategories': <Json>[],
};

/// A repository that answers from memory and remembers what was written.
class FakeFinance extends Fake implements FinanceRepository {
  FakeFinance({
    Json? dashboard,
    List<Json>? accounts,
    List<Json>? categories,
    List<Json>? transactions,
    this.pageSize = transactionsPageSize,
  }) : dashboardData = dashboard ?? dashboardJson(),
       accountData = accounts ?? sampleAccounts(),
       categoryData = categories ?? sampleCategories(),
       transactionData = transactions ?? sampleTransactions();

  final Json dashboardData;
  final List<Json> accountData;
  final List<Json> categoryData;
  final List<Json> transactionData;
  final int pageSize;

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
  Future<List<Institution>> institutions() async => const [];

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
}
