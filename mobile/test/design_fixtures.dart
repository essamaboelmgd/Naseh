/// Sample data shaped like the content of the Figma frames, for the goldens.
library;

import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';

import 'finance_fixtures.dart';
import 'planning_fixtures.dart';

Json _category(String id, String name, String icon, String tone) =>
    categoryRefJson(id: id, name: name, icon: icon, tone: tone);

final designFood = _category('cat-food', 'أكل', 'food', 'orange');
final designTransport = _category('cat-car', 'مواصلات', 'car', 'amber');
final designShopping = _category('cat-shop', 'تسوق', 'bag', 'pink');
final designBills = _category('cat-bills', 'فواتير', 'bolt', 'violet');
final designFun = _category('cat-fun', 'خروج', 'game', 'teal');
final designHealth = _category('cat-health', 'صحة', 'heart', 'red');
final designSalary = _category('cat-salary', 'مرتب', 'briefcase', 'green');

final designBank = accountJson(
  id: 'acc-bank',
  name: 'المرتب · CIB',
  last4: '4821',
  balance: 820000,
);
final designWallet = accountJson(
  id: 'acc-insta',
  name: 'إنستاباي',
  kind: 'WALLET',
  institution: 'instapay',
  last4: '1937',
  balance: 980000,
);
final designCash = accountJson(
  id: 'acc-cash',
  name: 'نقدي',
  kind: 'CASH',
  institution: null,
  balance: 320000,
);
final designVodafone = accountJson(
  id: 'acc-voda',
  name: 'فودافون كاش',
  kind: 'WALLET',
  institution: 'vodafone_cash',
  last4: '7710',
  balance: 315000,
);

List<Json> designAccounts() => [
  designBank,
  designWallet,
  designCash,
  designVodafone,
];

List<Json> designBudgets() => [
  budgetJson(
    id: 'bud-food',
    name: 'أكل',
    amount: 250000,
    spent: 205000,
    status: 'NEAR',
    daysLeft: 11,
    categories: [designFood],
  ),
  budgetJson(
    id: 'bud-car',
    name: 'مواصلات',
    amount: 120000,
    spent: 64000,
    daysLeft: 11,
    categories: [designTransport],
  ),
];

Json designDashboard() {
  const running = [
    150, 185, 205, 198, 260, 300, 312, 305, 380, 420, //
    440, 430, 455, 520, 548, 560, 620, 700, 780, 842,
  ];
  return {
    ...dashboardJson(accounts: designAccounts(), budgets: designBudgets()),
    'period': {
      'start': '2026-11-25T00:00:00.000Z',
      'end': '2026-12-25T00:00:00.000Z',
      'salaryDay': 25,
    },
    'spending': {'total': 842000, 'previous': 956800, 'changePercent': -12},
    'daily': [
      for (var i = 0; i < running.length; i++)
        {
          'date': DateTime(2026, 11, 25 + i).toIso8601String().substring(0, 10),
          'spending': running[i] * 1000,
          'income': 0,
        },
    ],
  };
}

/// The day the frames were drawn for.
final designDay = DateTime(2026, 12, 14, 21);

List<Json> designTransactions() => [
  transactionJson(
    id: 'tx-1',
    title: 'طلبات',
    amount: 18500,
    category: designFood,
    account: designWallet,
    occurredAt: today(14, 40, now: designDay),
  )..['note'] = 'غدا الشغل',
  transactionJson(
    id: 'tx-2',
    title: 'بنزين',
    amount: 35000,
    category: designTransport,
    account: designCash,
    occurredAt: today(11, 5, now: designDay),
  ),
  transactionJson(
    id: 'tx-3',
    type: 'INCOME',
    title: 'مرتب ديسمبر',
    amount: 1200000,
    category: _category('cat-income', 'دخل', 'bank', 'blue'),
    account: accountJson(name: 'CIB'),
    occurredAt: today(9, 0, daysAgo: 1, now: designDay),
  ),
  transactionJson(
    id: 'tx-4',
    type: 'TRANSFER',
    title: 'تحويل لأحمد',
    amount: 50000,
    account: designVodafone,
    occurredAt: today(19, 20, daysAgo: 1, now: designDay),
  )..['category'] = null,
];

List<Json> designAccountTransactions() => [
  designTransactions()[2],
  transactionJson(
    id: 'tx-5',
    title: 'كارفور',
    amount: 124000,
    category: designShopping,
    account: designBank,
    occurredAt: today(18, 0, daysAgo: 2, now: designDay),
  ),
  transactionJson(
    id: 'tx-6',
    type: 'TRANSFER',
    title: 'تحويل لإنستاباي',
    amount: 300000,
    account: designBank,
    occurredAt: today(12, 0, daysAgo: 4, now: designDay),
  )..['category'] = null,
];

/// The frame's month: 12,000 in, 8,420 out.
class DesignFinance extends FakeFinance {
  DesignFinance()
    : super(
        dashboard: designDashboard(),
        accounts: designAccounts(),
        budgets: designBudgets(),
        transactions: designTransactions(),
        categories: [
          for (final category in [
            designBills,
            designTransport,
            designFood,
            designHealth,
            designFun,
            designShopping,
          ])
            categoryJson(
              id: category['id']! as String,
              name: category['name']! as String,
              icon: category['icon']! as String,
              tone: category['tone']! as String,
            ),
          categoryJson(id: 'cat-gift', name: 'هدايا', icon: 'gift'),
        ],
      );

  @override
  Future<AccountList> accounts({bool includeArchived = false}) async =>
      AccountList.fromJson({
        'accounts': designAccounts(),
        'summary': {
          'currency': 'EGP',
          'total': 2435000,
          'changeThisPeriod': 120000,
          'byKind': [
            {'kind': 'BANK', 'total': 820000},
            {'kind': 'WALLET', 'total': 1295000},
            {'kind': 'CASH', 'total': 320000},
          ],
          'otherCurrencies': <Json>[],
        },
      });

  @override
  Future<AccountDetail> accountDetail(String id) async =>
      AccountDetail.fromJson({
        'account': designBank,
        'history': [
          for (final (day, balance) in const [
            830,
            822,
            795,
            800,
            778,
            772,
            840,
            830,
            820,
          ].indexed)
            {'date': '2026-12-0${day + 1}', 'balance': balance * 1000},
        ],
      });

  @override
  Future<TransferFee> transferFee({
    required String accountId,
    required int amount,
  }) async => const TransferFee(fee: 500, rule: 'INSTAPAY');

  @override
  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async => TransactionPage.fromJson({
    ...transactionPageJson(
      filter.accountId == null
          ? designTransactions()
          : designAccountTransactions(),
    ),
    'totals': {
      'currency': 'EGP',
      'income': 1200000,
      'spending': 842000,
      'net': 358000,
    },
  });
}
