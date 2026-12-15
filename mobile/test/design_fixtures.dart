/// Sample data shaped like the content of the Figma frames, for the goldens.
library;

import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/features/finance/data/debt_filter.dart';
import 'package:naseh/features/finance/data/debt_models.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/planning_models.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/finance/data/transaction_filter.dart';

import 'debt_fixtures.dart';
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

final designCard = accountJson(
  id: 'acc-card',
  name: 'CIB Visa Platinum',
  kind: 'CREDIT_CARD',
  last4: '7713',
  balance: -860000,
  creditLimit: 4000000,
);

/// Frame D7: 8,600 used of 40,000, due on 22 December.
List<Json> designCardTransactions() => [
  for (final (id, title, amount, category, day) in [
    ('tx-c1', 'أمازون مصر', 235000, designShopping, 12),
    ('tx-c2', 'شل أوت', 60000, designTransport, 10),
    ('tx-c3', 'قسط 0% · B.TECH', 145000, designBills, 1),
  ])
    transactionJson(
      id: id,
      title: title,
      amount: amount,
      category: category,
      account: designCard,
      occurredAt: DateTime(2026, 12, day, 12),
    ),
];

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

/// The five budgets of frame C1.
List<Json> designMonthBudgets() => [
  for (final (id, name, category, amount, spent, status) in [
    ('bud-car', 'مواصلات', designTransport, 100000, 108000, 'OVER'),
    ('bud-food', 'أكل وطلبات', designFood, 250000, 205000, 'NEAR'),
    ('bud-bills', 'فواتير', designBills, 90000, 60000, 'ON_TRACK'),
    ('bud-fun', 'ترفيه', designFun, 85000, 38000, 'ON_TRACK'),
    ('bud-shop', 'تسوق', designShopping, 95000, 22000, 'ON_TRACK'),
  ])
    budgetJson(
      id: id,
      name: name,
      amount: amount,
      spent: spent,
      status: status,
      daysLeft: 11,
      categories: [category],
    ),
];

/// The four obligations of frame C6.
List<Json> designRecurring() => [
  for (final (id, kind, name, amount, status, days, date, category) in [
    ('net', 'BILL', 'النت · WE', 45000, 'DUE_SOON', 3, '12-17', designBills),
    (
      'netflix',
      'SUBSCRIPTION',
      'Netflix',
      24000,
      'UPCOMING',
      5,
      '12-19',
      designFun,
    ),
    (
      'phone',
      'INSTALLMENT',
      'قسط الموبايل',
      118000,
      'UPCOMING',
      11,
      '12-25',
      _category('cat-phone', 'موبايل', 'phone', 'pink'),
    ),
    (
      'rent',
      'BILL',
      'الإيجار',
      153000,
      'UPCOMING',
      18,
      '01-01',
      _category('cat-rent', 'إيجار', 'home', 'green'),
    ),
  ])
    recurringJson(
      id: 'rec-$id',
      kind: kind,
      name: name,
      amount: amount,
      status: status,
      daysUntilDue: days,
      nextDueDate: '${date.startsWith('01') ? 2027 : 2026}-$date',
      totalInstallments: kind == 'INSTALLMENT' ? 12 : null,
      installment: kind == 'INSTALLMENT'
          ? installmentJson(paid: 6, remaining: 6, amount: amount)
          : null,
      lastOccurrence: id == 'rent'
          ? occurrenceJson(dueDate: '2026-12-01', amount: amount)
          : null,
    )..['category'] = category,
];

/// The four people of frame D1.
List<Json> designPeople() => [
  for (final (id, name, lent, borrowed) in [
    ('per-ahmed', 'أحمد سامي', 250000, 0),
    ('per-mona', 'منى خالد', 50000, 0),
    ('per-karim', 'كريم (الشغل)', 0, 120000),
    ('per-omar', 'عمر', 0, 0),
  ])
    personJson(id: id, name: name, lent: lent, borrowed: borrowed)
      ..['debtCount'] = 1,
];

/// Frame D3: three lines from 20 November to 13 December.
Json designStatement(String id) {
  Json entry(String date, String kind, int amount, int balance) => {
    'date': '${date}T10:00:00.000Z',
    'kind': kind,
    'direction': 'LENT',
    'title': 'سلفة',
    'amount': amount,
    'currency': 'EGP',
    'runningBalance': balance,
  };
  return {
    'person': {'id': id, 'name': 'أحمد سامي'},
    'currencies': [
      {
        'currency': 'EGP',
        'entries': [
          entry('2026-11-01', 'DEBT', 300000, 300000),
          entry('2026-12-05', 'PAYMENT', 100000, 200000),
          entry('2026-12-13', 'DEBT', 50000, 250000),
        ],
        'totals': {
          'lent': 350000,
          'borrowed': 0,
          'receivedBack': 100000,
          'paidBack': 0,
          'balance': 250000,
        },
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
  DesignFinance({
    List<Json>? budgets,
    super.recurring,
    super.debts,
    super.suggestions,
    super.goals,
    super.goalSummary,
    super.plan,
  }) : super(
         dashboard: designDashboard(),
         accounts: designAccounts(),
         budgets: budgets ?? designBudgets(),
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
  Future<SplitDetail> splitDetail(String id) async =>
      SplitDetail.fromJson(designSplitJson());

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
        'account': id == 'acc-card' ? designCard : designBank,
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
  Future<BudgetDetail> budgetDetail(String id) async => BudgetDetail.fromJson({
    'budget': budgetData.firstWhere((json) => json['id'] == id),
    'history': [
      for (final (month, spent) in const [
        (9, 0),
        (10, 290000),
        (11, 185000),
        (12, 205000),
      ])
        {
          'start': DateTime.utc(2026, month).toIso8601String(),
          'end': DateTime.utc(2026, month + 1).toIso8601String(),
          'spent': spent,
          'amount': 250000,
        },
    ],
    'transactions': [
      for (final (id, title, amount, category, day) in [
        ('tx-b1', 'طلبات', 132000, designFood, 12),
        ('tx-b2', 'كافيه ستاربكس', 41000, designFood, 9),
        ('tx-b3', 'كارفور ماركت', 32000, designShopping, 4),
      ])
        transactionJson(
          id: id,
          title: title,
          amount: amount,
          category: category,
          account: designWallet,
          occurredAt: today(14, 40, daysAgo: 14 - day, now: designDay),
        ),
    ],
  });

  @override
  Future<BudgetList> budgets({bool includeArchived = false}) async {
    final json = budgetListJson(budgetData);
    return BudgetList.fromJson({
      ...json,
      'summary': {...json['summary']! as Json, 'dailyAllowance': 17000},
    });
  }

  @override
  Future<RecurringList> recurringList({RecurringKind? kind}) async =>
      RecurringList.fromJson({
        'items': recurringData,
        'summary': {
          'paidThisMonth': 153000,
          'paidCount': 1,
          'monthlyTotal': 340000,
          'overdueCount': 0,
          'dueThisWeek': 2,
        },
      });

  @override
  Future<PersonList> people({String query = ''}) async =>
      PersonList.fromJson({'people': designPeople()});

  @override
  Future<CardSummary> cardSummary(String accountId) async =>
      CardSummary.fromJson({
        'owed': 860000,
        'creditLimit': 4000000,
        'available': 3140000,
        'utilizationPercent': 22,
        'statementDate': '2026-12-01',
        'dueDate': '2026-12-22',
        'daysUntilDue': 7,
        'minimumPayment': 43000,
      });

  @override
  Future<Person> person(String id) async => Person.fromJson(
    personJson(id: id, name: 'أحمد علي', lent: 250000)..['debtCount'] = 3,
  );

  @override
  Future<PersonStatement> personStatement(String id) async =>
      PersonStatement.fromJson(designStatement(id));

  @override
  Future<DebtList> debts(DebtFilter filter) async => DebtList.fromJson({
    ...debtListJson(const []),
    'summary': {
      'currency': 'EGP',
      'lent': 300000,
      'borrowed': 120000,
      'net': 180000,
      'overdueCount': 0,
      'highDebt': false,
    },
  });

  @override
  Future<TransferFee> transferFee({
    required String accountId,
    required int amount,
  }) async => const TransferFee(
    fee: 500,
    rule: 'INSTAPAY',
    rateBasisPoints: 10,
    minFee: 500,
    maxFee: 2000,
    balanceAfter: 779500,
  );

  @override
  Future<TransactionPage> transactions(
    TransactionFilter filter, {
    int page = 1,
  }) async => TransactionPage.fromJson({
    ...transactionPageJson(switch (filter.accountId) {
      null => designTransactions(),
      'acc-card' => designCardTransactions(),
      _ => designAccountTransactions(),
    }),
    'totals': {
      'currency': 'EGP',
      'income': 1200000,
      'spending': 842000,
      'net': 358000,
    },
    if (filter.accountId == null)
      'days': [
        {'date': '2026-12-14', 'income': 0, 'spending': 53500, 'net': -53500},
        {
          'date': '2026-12-13',
          'income': 1200000,
          'spending': 50000,
          'net': 1150000,
        },
      ],
  });
}

/// F4: dinner split four ways, 12% service included.
Json designSplitJson() => {
  ...splitDetailJson(),
  'title': 'عشا · زووبا التجمع',
  'subtotal': 146400,
  'taxPercent': 0,
  'servicePercent': 12,
  'taxAmount': 0,
  'serviceAmount': 17600,
  'total': 164000,
  'method': 'EQUAL',
  'paidByMe': true,
  'publicUrlPath': '/s/7KQ2',
  'items': <Json>[],
  'participants': [
    participantJson(id: 'sp-me', name: 'أنا', share: 41000, isMe: true),
    participantJson(id: 'sp-ahmed', name: 'أحمد سامي', share: 41000),
    participantJson(
      id: 'sp-mona',
      name: 'منى خالد',
      share: 41000,
      settledAt: '2026-12-12T10:00:00.000Z',
    ),
    participantJson(id: 'sp-karim', name: 'كريم', share: 41000),
  ],
};
