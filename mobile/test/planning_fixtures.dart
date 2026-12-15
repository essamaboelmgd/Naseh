import 'package:naseh/core/network/api_client.dart';

import 'finance_fixtures.dart';

Json budgetJson({
  String id = 'bud-food',
  String name = 'أكل وخروجات',
  int amount = 400000,
  String period = 'MONTHLY',
  int spent = 150000,
  String status = 'ON_TRACK',
  int daysLeft = 17,
  List<Json>? categories,
}) => {
  'id': id,
  'name': name,
  'amount': amount,
  'period': period,
  'categories': categories ?? [categoryRefJson()],
  'alertPercent': 80,
  'archived': false,
  'createdAt': '2026-12-01T00:00:00.000Z',
  'range': {
    'start': '2026-12-01T00:00:00.000Z',
    'end': '2027-01-01T00:00:00.000Z',
  },
  'spent': spent,
  'remaining': amount - spent,
  'percent': spent * 100 ~/ amount,
  'status': status,
  'daysLeft': daysLeft,
  'dailyAllowance': (amount - spent) ~/ daysLeft,
  'previousSpent': 320000,
};

List<Json> sampleBudgets() => [
  budgetJson(),
  budgetJson(
    id: 'bud-transport',
    name: 'مواصلات',
    amount: 100000,
    spent: 88000,
    status: 'NEAR',
    categories: [
      categoryRefJson(
        id: 'cat-transport',
        name: 'مواصلات',
        icon: 'car',
        tone: 'blue',
      ),
    ],
  ),
  budgetJson(
    id: 'bud-fun',
    name: 'خروجات',
    amount: 50000,
    spent: 65000,
    status: 'OVER',
  ),
];

Json budgetListJson(List<Json> budgets) => {
  'budgets': budgets,
  'summary': {
    'totalBudgeted': budgets.fold<int>(
      0,
      (sum, b) => sum + (b['amount']! as int),
    ),
    'totalSpent': budgets.fold<int>(0, (sum, b) => sum + (b['spent']! as int)),
    'dailyAllowance': budgets.fold<int>(
      0,
      (sum, b) => sum + (b['dailyAllowance']! as int),
    ),
  },
};

Json budgetDetailJson(Json budget) => {
  'budget': budget,
  'history': [
    for (var i = 0; i < 6; i++)
      {
        'start': '2026-${(7 + i).toString().padLeft(2, '0')}-01T00:00:00.000Z',
        'end': '2026-${(8 + i).toString().padLeft(2, '0')}-01T00:00:00.000Z',
        'spent': 250000 + i * 40000,
        'amount': budget['amount'],
      },
  ],
  'transactions': sampleTransactions().take(2).toList(),
};

Json occurrenceJson({
  String id = 'occ-1',
  String status = 'PAID',
  String dueDate = '2026-11-26',
  int amount = 45000,
  String? transactionId = 'tx-1',
}) => {
  'id': id,
  'dueDate': dueDate,
  'status': status,
  'amount': amount,
  'transactionId': transactionId,
  'createdAt': '2026-11-26T10:00:00.000Z',
};

Json installmentJson({int paid = 3, int remaining = 9, int amount = 150000}) =>
    {
      'paidCount': paid,
      'remainingCount': remaining,
      'remainingAmount': remaining * amount,
      'progressPercent': paid * 100 ~/ (paid + remaining),
    };

Json recurringJson({
  String id = 'rec-electricity',
  String kind = 'BILL',
  String name = 'فاتورة الكهرباء',
  int amount = 45000,
  String status = 'UPCOMING',
  int daysUntilDue = 12,
  String nextDueDate = '2026-12-26',
  Json? installment,
  int? totalInstallments,
  bool finished = false,
  Json? lastOccurrence,
}) => {
  'id': id,
  'kind': kind,
  'name': name,
  'amount': amount,
  'currency': 'EGP',
  'account': accountRefJson(accountJson()),
  'category': null,
  'frequency': 'MONTHLY',
  'nextDueDate': nextDueDate,
  'remindDaysBefore': 2,
  'note': null,
  'totalInstallments': totalInstallments,
  'archived': false,
  'finished': finished,
  'createdAt': '2026-10-01T00:00:00.000Z',
  'daysUntilDue': daysUntilDue,
  'status': status,
  'monthlyEquivalent': amount,
  'installment': installment,
  'lastOccurrence': lastOccurrence,
};

List<Json> sampleRecurring() => [
  recurringJson(
    id: 'rec-internet',
    name: 'إنترنت البيت',
    amount: 38000,
    status: 'OVERDUE',
    daysUntilDue: -2,
    nextDueDate: '2026-12-12',
  ),
  recurringJson(
    id: 'rec-netflix',
    kind: 'SUBSCRIPTION',
    name: 'نتفلكس',
    amount: 21000,
    status: 'DUE_SOON',
    daysUntilDue: 3,
    nextDueDate: '2026-12-17',
  ),
  recurringJson(),
  recurringJson(
    id: 'rec-phone',
    kind: 'INSTALLMENT',
    name: 'قسط الموبايل',
    amount: 150000,
    daysUntilDue: 20,
    nextDueDate: '2027-01-03',
    totalInstallments: 12,
    installment: installmentJson(),
    lastOccurrence: occurrenceJson(id: 'occ-9'),
  ),
];

Json recurringListJson(List<Json> items) => {
  'items': items,
  'summary': {
    'paidThisMonth': 100000,
    'paidCount': 1,
    'monthlyTotal': 254000,
    'overdueCount': 1,
    'dueThisWeek': 1,
  },
};

Json recurringDetailJson(Json recurring) => {
  'recurring': recurring,
  'occurrences': [
    occurrenceJson(),
    occurrenceJson(id: 'occ-2', status: 'SKIPPED', dueDate: '2026-10-26'),
  ],
};

Json recurringActionJson(Json recurring) => {
  'recurring': recurring,
  'occurrence': occurrenceJson(),
  'transaction': null,
};

Json suggestionJson() => {
  'name': 'سبوتيفاي',
  'amount': 9900,
  'currency': 'EGP',
  'frequency': 'MONTHLY',
  'accountId': 'acc-1',
  'categoryId': null,
  'lastPaidAt': '2026-12-02T10:00:00.000Z',
  'nextDueDate': '2027-01-02',
  'occurrences': 4,
};

Json cardSummaryJson() => {
  'owed': 1200000,
  'creditLimit': 5000000,
  'available': 3800000,
  'utilizationPercent': 24,
  'statementDate': '2026-12-20',
  'dueDate': '2027-01-10',
  'daysUntilDue': 27,
  'minimumPayment': 60000,
};
