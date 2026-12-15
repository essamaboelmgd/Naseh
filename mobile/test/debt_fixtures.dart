import 'package:naseh/core/network/api_client.dart';

import 'finance_fixtures.dart';

Json balanceJson({int lent = 0, int borrowed = 0}) => {
  'lent': lent,
  'borrowed': borrowed,
  'net': lent - borrowed,
  'currency': 'EGP',
  'otherCurrencies': <Json>[],
};

Json personJson({
  String id = 'per-ali',
  String name = 'علي',
  int lent = 150000,
  int borrowed = 0,
  List<String> aliases = const ['ألو'],
}) => {
  'id': id,
  'name': name,
  'phone': '+201012345678',
  'note': null,
  'aliases': aliases,
  'archived': false,
  'debtCount': 2,
  'balance': balanceJson(lent: lent, borrowed: borrowed),
  'createdAt': '2026-11-01T00:00:00.000Z',
};

Json debtJson({
  String id = 'debt-1',
  String personId = 'per-ali',
  String personName = 'علي',
  String direction = 'LENT',
  int amount = 100000,
  int paid = 0,
  String title = 'سلفة الإيجار',
  String status = 'OPEN',
  int? daysUntilDue = 5,
}) => {
  'id': id,
  'person': {'id': personId, 'name': personName},
  'direction': direction,
  'amount': amount,
  'currency': 'EGP',
  'title': title,
  'note': null,
  'occurredAt': '2026-12-01T10:00:00.000Z',
  'dueAt': daysUntilDue == null ? null : '2026-12-20T00:00:00.000Z',
  'account': null,
  'transactionId': null,
  'groupName': 'الشغل',
  'includeInNetWorth': true,
  'paid': paid,
  'remaining': amount - paid,
  'status': status,
  'daysUntilDue': daysUntilDue,
  'createdAt': '2026-12-01T10:00:00.000Z',
};

List<Json> sampleDebts() => [
  debtJson(),
  debtJson(
    id: 'debt-2',
    title: 'غدا',
    amount: 50000,
    paid: 20000,
    status: 'PARTIAL',
    daysUntilDue: null,
  ),
  debtJson(
    id: 'debt-3',
    personId: 'per-sara',
    personName: 'سارة',
    title: 'كشف الدكتور',
    amount: 80000,
    status: 'OVERDUE',
    daysUntilDue: -3,
  ),
  debtJson(
    id: 'debt-4',
    personId: 'per-omar',
    personName: 'عمر',
    direction: 'BORROWED',
    amount: 300000,
    title: 'قسط الجهاز',
  ),
];

Json debtListJson(List<Json> items) => {
  'items': items,
  'summary': {
    'currency': 'EGP',
    'lent': 210000,
    'borrowed': 300000,
    'net': -90000,
    'overdueCount': 1,
    'highDebt': true,
  },
};

Json paymentJson({String id = 'pay-1', int amount = 20000}) => {
  'id': id,
  'amount': amount,
  'occurredAt': '2026-12-05T10:00:00.000Z',
  'account': accountRefJson(accountJson()),
  'transactionId': 'tx-pay',
  'note': null,
  'createdAt': '2026-12-05T10:00:00.000Z',
};

Json debtDetailJson(Json debt) => {
  ...debt,
  'payments': (debt['paid']! as int) > 0 ? [paymentJson()] : <Json>[],
};

Json statementJson() => {
  'person': {'id': 'per-ali', 'name': 'علي'},
  'currencies': [
    {
      'currency': 'EGP',
      'entries': [
        {
          'date': '2026-12-01T10:00:00.000Z',
          'kind': 'DEBT',
          'direction': 'LENT',
          'title': 'سلفة الإيجار',
          'amount': 100000,
          'currency': 'EGP',
          'runningBalance': 100000,
        },
        {
          'date': '2026-12-05T10:00:00.000Z',
          'kind': 'PAYMENT',
          'direction': 'LENT',
          'title': 'سلفة الإيجار',
          'amount': 20000,
          'currency': 'EGP',
          'runningBalance': 80000,
        },
        {
          'date': '2026-12-08T10:00:00.000Z',
          'kind': 'DEBT',
          'direction': 'LENT',
          'title': 'غدا',
          'amount': 50000,
          'currency': 'EGP',
          'runningBalance': 130000,
        },
      ],
      'totals': {
        'lent': 150000,
        'borrowed': 0,
        'receivedBack': 20000,
        'paidBack': 0,
        'balance': 130000,
      },
    },
  ],
};

Json participantJson({
  required String id,
  required String name,
  required int share,
  bool isMe = false,
  String? claimedPaidAt,
  String? settledAt,
}) => {
  'id': id,
  'name': name,
  'personId': null,
  'isMe': isMe,
  'share': share,
  'claimedPaidAt': claimedPaidAt,
  'settledAt': settledAt,
  'debtId': null,
};

Json splitSummaryJson({String id = 'split-1', String title = 'عشا الجمعة'}) => {
  'id': id,
  'title': title,
  'occurredAt': '2026-12-10T20:00:00.000Z',
  'subtotal': 120000,
  'taxPercent': 14,
  'servicePercent': 12,
  'total': 151200,
  'currency': 'EGP',
  'method': 'ITEMS',
  'paidByMe': true,
  'createdAt': '2026-12-10T20:00:00.000Z',
  'participantCount': 3,
  'claimedCount': 1,
  'settledCount': 1,
};

Json splitDetailJson() => {
  ...splitSummaryJson(),
  'taxAmount': 16800,
  'serviceAmount': 14400,
  'account': accountRefJson(accountJson()),
  'category': null,
  'transactionId': 'tx-split',
  'publicToken': 'tok1234567890',
  'publicUrlPath': '/s/tok1234567890',
  'participants': [
    participantJson(id: 'sp-me', name: 'أنا', share: 50400, isMe: true),
    participantJson(
      id: 'sp-ali',
      name: 'علي',
      share: 50400,
      claimedPaidAt: '2026-12-11T10:00:00.000Z',
    ),
    participantJson(
      id: 'sp-sara',
      name: 'سارة',
      share: 50400,
      settledAt: '2026-12-12T10:00:00.000Z',
    ),
  ],
  'items': [
    {
      'id': 'it-1',
      'name': 'بيتزا',
      'price': 60000,
      'quantity': 2,
      'assignees': ['sp-me', 'sp-ali', 'sp-sara'],
    },
  ],
};
