import '../../../core/network/api_client.dart' show Json;
import 'finance_models.dart';
import 'json_helpers.dart';

enum DebtDirection {
  lent('LENT'),
  borrowed('BORROWED');

  const DebtDirection(this.api);

  final String api;

  static DebtDirection parse(Object? value) =>
      values.firstWhere((direction) => direction.api == value);
}

enum DebtStatus {
  open('OPEN'),
  partial('PARTIAL'),
  settled('SETTLED'),
  overdue('OVERDUE');

  const DebtStatus(this.api);

  final String api;

  static DebtStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

enum StatementKind {
  debt('DEBT'),
  payment('PAYMENT');

  const StatementKind(this.api);

  final String api;

  static StatementKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value);
}

/// The debt a transaction belongs to.
class DebtRef {
  const DebtRef({
    required this.id,
    required this.personName,
    required this.direction,
  });

  factory DebtRef.fromJson(Json json) => DebtRef(
    id: json['id']! as String,
    personName: json['personName']! as String,
    direction: DebtDirection.parse(json['direction']),
  );

  final String id;
  final String personName;
  final DebtDirection direction;
}

class PersonRef {
  const PersonRef({required this.id, required this.name});

  factory PersonRef.fromJson(Json json) =>
      PersonRef(id: json['id']! as String, name: json['name']! as String);

  final String id;
  final String name;
}

class CurrencyBalance {
  const CurrencyBalance({
    required this.currency,
    required this.lent,
    required this.borrowed,
    required this.net,
  });

  factory CurrencyBalance.fromJson(Json json) => CurrencyBalance(
    currency: json['currency']! as String,
    lent: json['lent']! as int,
    borrowed: json['borrowed']! as int,
    net: json['net']! as int,
  );

  final String currency;
  final int lent;
  final int borrowed;

  /// Positive when they owe the user.
  final int net;
}

class DebtBalance {
  const DebtBalance({required this.main, required this.otherCurrencies});

  factory DebtBalance.fromJson(Json json) => DebtBalance(
    main: CurrencyBalance.fromJson(json),
    otherCurrencies: jsonListOrEmpty(
      json['otherCurrencies'],
      CurrencyBalance.fromJson,
    ),
  );

  final CurrencyBalance main;
  final List<CurrencyBalance> otherCurrencies;

  int get lent => main.lent;
  int get borrowed => main.borrowed;
  int get net => main.net;
  String get currency => main.currency;
}

class Person {
  const Person({
    required this.id,
    required this.name,
    required this.phone,
    required this.note,
    required this.aliases,
    required this.debtCount,
    required this.balance,
  });

  factory Person.fromJson(Json json) => Person(
    id: json['id']! as String,
    name: json['name']! as String,
    phone: json['phone'] as String?,
    note: json['note'] as String?,
    aliases: (json['aliases']! as List<Object?>).cast<String>(),
    debtCount: json['debtCount']! as int,
    balance: DebtBalance.fromJson(jsonMap(json['balance'])),
  );

  final String id;
  final String name;
  final String? phone;
  final String? note;
  final List<String> aliases;
  final int debtCount;
  final DebtBalance balance;

  PersonRef get ref => PersonRef(id: id, name: name);
}

class DebtSummary {
  const DebtSummary({
    required this.currency,
    required this.lent,
    required this.borrowed,
    required this.net,
    required this.overdueCount,
    required this.highDebt,
  });

  factory DebtSummary.fromJson(Json json) => DebtSummary(
    currency: json['currency']! as String,
    lent: json['lent']! as int,
    borrowed: json['borrowed']! as int,
    net: json['net']! as int,
    overdueCount: json['overdueCount']! as int,
    highDebt: json['highDebt']! as bool,
  );

  final String currency;
  final int lent;
  final int borrowed;
  final int net;
  final int overdueCount;

  /// What the user owes is large next to what they earn.
  final bool highDebt;
}

class Debt {
  const Debt({
    required this.id,
    required this.person,
    required this.direction,
    required this.amount,
    required this.currency,
    required this.title,
    required this.note,
    required this.occurredAt,
    required this.dueAt,
    required this.account,
    required this.transactionId,
    required this.groupName,
    required this.includeInNetWorth,
    required this.paid,
    required this.remaining,
    required this.status,
    required this.daysUntilDue,
  });

  factory Debt.fromJson(Json json) => Debt(
    id: json['id']! as String,
    person: PersonRef.fromJson(jsonMap(json['person'])),
    direction: DebtDirection.parse(json['direction']),
    amount: json['amount']! as int,
    currency: json['currency']! as String,
    title: json['title']! as String,
    note: json['note'] as String?,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    dueAt: json['dueAt'] == null
        ? null
        : DateTime.parse(json['dueAt']! as String),
    account: json['account'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['account'])),
    transactionId: json['transactionId'] as String?,
    groupName: json['groupName'] as String?,
    includeInNetWorth: json['includeInNetWorth']! as bool,
    paid: json['paid']! as int,
    remaining: json['remaining']! as int,
    status: DebtStatus.parse(json['status']),
    daysUntilDue: json['daysUntilDue'] as int?,
  );

  final String id;
  final PersonRef person;
  final DebtDirection direction;
  final int amount;
  final String currency;
  final String title;
  final String? note;
  final DateTime occurredAt;
  final DateTime? dueAt;
  final AccountRef? account;
  final String? transactionId;
  final String? groupName;
  final bool includeInNetWorth;
  final int paid;
  final int remaining;
  final DebtStatus status;

  /// Negative once late.
  final int? daysUntilDue;

  bool get isSettled => status == DebtStatus.settled;

  /// 0 to 100.
  int get paidPercent => amount == 0 ? 0 : paid * 100 ~/ amount;
}

class DebtPayment {
  const DebtPayment({
    required this.id,
    required this.amount,
    required this.occurredAt,
    required this.account,
    required this.transactionId,
    required this.note,
  });

  factory DebtPayment.fromJson(Json json) => DebtPayment(
    id: json['id']! as String,
    amount: json['amount']! as int,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    account: json['account'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['account'])),
    transactionId: json['transactionId'] as String?,
    note: json['note'] as String?,
  );

  final String id;
  final int amount;
  final DateTime occurredAt;
  final AccountRef? account;
  final String? transactionId;
  final String? note;
}

class DebtDetail {
  const DebtDetail({required this.debt, required this.payments});

  factory DebtDetail.fromJson(Json json) => DebtDetail(
    debt: Debt.fromJson(json),
    payments: jsonList(json['payments'], DebtPayment.fromJson),
  );

  final Debt debt;
  final List<DebtPayment> payments;
}

class DebtList {
  const DebtList({required this.items, required this.summary});

  factory DebtList.fromJson(Json json) => DebtList(
    items: jsonList(json['items'], Debt.fromJson),
    summary: DebtSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Debt> items;
  final DebtSummary summary;
}

class DebtGroup {
  const DebtGroup({
    required this.name,
    required this.lent,
    required this.borrowed,
    required this.count,
  });

  factory DebtGroup.fromJson(Json json) => DebtGroup(
    name: json['name']! as String,
    lent: json['lent']! as int,
    borrowed: json['borrowed']! as int,
    count: json['count']! as int,
  );

  final String name;
  final int lent;
  final int borrowed;
  final int count;
}

class PersonList {
  const PersonList({required this.people});

  factory PersonList.fromJson(Json json) =>
      PersonList(people: jsonList(json['people'], Person.fromJson));

  final List<Person> people;
}

class StatementEntry {
  const StatementEntry({
    required this.date,
    required this.kind,
    required this.direction,
    required this.title,
    required this.amount,
    required this.runningBalance,
  });

  factory StatementEntry.fromJson(Json json) => StatementEntry(
    date: DateTime.parse(json['date']! as String),
    kind: StatementKind.parse(json['kind']),
    direction: DebtDirection.parse(json['direction']),
    title: json['title']! as String,
    amount: json['amount']! as int,
    runningBalance: json['runningBalance']! as int,
  );

  final DateTime date;
  final StatementKind kind;
  final DebtDirection direction;
  final String title;
  final int amount;

  /// Positive when they owe the user, after this entry.
  final int runningBalance;
}

class StatementTotals {
  const StatementTotals({
    required this.lent,
    required this.borrowed,
    required this.receivedBack,
    required this.paidBack,
    required this.balance,
  });

  factory StatementTotals.fromJson(Json json) => StatementTotals(
    lent: json['lent']! as int,
    borrowed: json['borrowed']! as int,
    receivedBack: json['receivedBack']! as int,
    paidBack: json['paidBack']! as int,
    balance: json['balance']! as int,
  );

  final int lent;
  final int borrowed;
  final int receivedBack;
  final int paidBack;
  final int balance;
}

class StatementCurrency {
  const StatementCurrency({
    required this.currency,
    required this.entries,
    required this.totals,
  });

  factory StatementCurrency.fromJson(Json json) => StatementCurrency(
    currency: json['currency']! as String,
    entries: jsonList(json['entries'], StatementEntry.fromJson),
    totals: StatementTotals.fromJson(jsonMap(json['totals'])),
  );

  final String currency;
  final List<StatementEntry> entries;
  final StatementTotals totals;
}

class PersonStatement {
  const PersonStatement({required this.person, required this.currencies});

  factory PersonStatement.fromJson(Json json) => PersonStatement(
    person: PersonRef.fromJson(jsonMap(json['person'])),
    currencies: jsonList(json['currencies'], StatementCurrency.fromJson),
  );

  final PersonRef person;
  final List<StatementCurrency> currencies;
}

class SettleResult {
  const SettleResult({required this.count, required this.totals});

  factory SettleResult.fromJson(Json json) => SettleResult(
    count: json['count']! as int,
    totals: jsonList(json['totals'], CurrencyTotal.fromJson),
  );

  final int count;
  final List<CurrencyTotal> totals;
}

/// What the dashboard says about debts.
class DebtsOverview {
  const DebtsOverview({
    required this.lent,
    required this.borrowed,
    required this.net,
    required this.overdueCount,
  });

  factory DebtsOverview.fromJson(Json json) => DebtsOverview(
    lent: json['lent']! as int,
    borrowed: json['borrowed']! as int,
    net: json['net']! as int,
    overdueCount: json['overdueCount']! as int,
  );

  static const none = DebtsOverview(
    lent: 0,
    borrowed: 0,
    net: 0,
    overdueCount: 0,
  );

  final int lent;
  final int borrowed;
  final int net;
  final int overdueCount;

  bool get isEmpty => lent == 0 && borrowed == 0 && overdueCount == 0;
}
