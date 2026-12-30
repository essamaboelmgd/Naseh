import '../../../core/localization/naseh_localizations.dart';
import '../../../core/network/api_client.dart' show Json;
import 'debt_models.dart';
import 'goal_models.dart';
import 'json_helpers.dart';
import 'plan_models.dart';
import 'planning_models.dart';

enum AccountKind {
  cash('CASH'),
  bank('BANK'),
  wallet('WALLET'),
  creditCard('CREDIT_CARD'),
  savings('SAVINGS');

  const AccountKind(this.api);

  final String api;

  static AccountKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value);
}

enum TransactionType {
  expense('EXPENSE'),
  income('INCOME'),
  transfer('TRANSFER'),
  refund('REFUND'),
  adjustment('ADJUSTMENT'),
  debtOut('DEBT_OUT'),
  debtIn('DEBT_IN');

  const TransactionType(this.api);

  final String api;

  static TransactionType parse(Object? value) =>
      values.firstWhere((type) => type.api == value);
}

enum CategoryKind {
  expense('EXPENSE'),
  income('INCOME');

  const CategoryKind(this.api);

  final String api;

  static CategoryKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value);
}

class Account {
  const Account({
    required this.id,
    required this.name,
    required this.kind,
    required this.institution,
    required this.last4,
    required this.currency,
    required this.balance,
    required this.openingBalance,
    required this.creditLimit,
    required this.statementDay,
    required this.dueDay,
    required this.minPaymentPercent,
    required this.excludeFromTotal,
    required this.archived,
    this.linkedAccountId,
  });

  factory Account.fromJson(Json json) => Account(
    id: json['id']! as String,
    name: json['name']! as String,
    kind: AccountKind.parse(json['kind']),
    institution: json['institution'] as String?,
    last4: json['last4'] as String?,
    currency: json['currency']! as String,
    balance: json['balance']! as int,
    openingBalance: json['openingBalance']! as int,
    creditLimit: json['creditLimit'] as int?,
    statementDay: json['statementDay'] as int?,
    dueDay: json['dueDay'] as int?,
    minPaymentPercent: json['minPaymentPercent'] as int?,
    excludeFromTotal: json['excludeFromTotal']! as bool,
    archived: json['archived']! as bool,
    linkedAccountId: json['linkedAccountId'] as String?,
  );

  final String id;
  final String name;
  final AccountKind kind;
  final String? institution;
  final String? last4;
  final String currency;
  final int balance;
  final int openingBalance;
  final int? creditLimit;
  final int? statementDay;
  final int? dueDay;
  final int? minPaymentPercent;
  final bool excludeFromTotal;
  final bool archived;

  /// The account this one sits inside, such as InstaPay on a bank account.
  final String? linkedAccountId;

  bool get isCreditCard => kind == AccountKind.creditCard;

  /// What a credit card currently owes, never negative.
  int get used => balance < 0 ? -balance : 0;
}

class LinkedPaymentMethod {
  const LinkedPaymentMethod({
    required this.id,
    required this.accountId,
    required this.name,
    this.institution,
  });

  factory LinkedPaymentMethod.fromJson(Json json) => LinkedPaymentMethod(
    id: json['id']! as String,
    accountId: json['accountId']! as String,
    name: json['name']! as String,
    institution: json['institution'] as String?,
  );

  final String id;
  final String accountId;
  final String name;
  final String? institution;
}

class AccountRef {
  const AccountRef({
    required this.id,
    required this.name,
    required this.kind,
    required this.currency,
    this.numberLast4,
  });

  factory AccountRef.fromJson(Json json) => AccountRef(
    id: json['id']! as String,
    name: json['name']! as String,
    kind: AccountKind.parse(json['kind']),
    currency: json['currency']! as String,
    numberLast4: json['numberLast4'] as String?,
  );

  final String id;
  final String name;
  final AccountKind kind;
  final String currency;

  /// Last four digits of the account or card number.
  final String? numberLast4;
}

class KindTotal {
  const KindTotal({required this.kind, required this.total});

  factory KindTotal.fromJson(Json json) => KindTotal(
    kind: AccountKind.parse(json['kind']),
    total: json['total']! as int,
  );

  final AccountKind kind;
  final int total;
}

class CurrencyTotal {
  const CurrencyTotal({required this.currency, required this.total});

  factory CurrencyTotal.fromJson(Json json) => CurrencyTotal(
    currency: json['currency']! as String,
    total: json['total']! as int,
  );

  final String currency;
  final int total;
}

class AccountsSummary {
  const AccountsSummary({
    required this.currency,
    required this.total,
    required this.changeThisPeriod,
    required this.byKind,
    required this.otherCurrencies,
  });

  factory AccountsSummary.fromJson(Json json) => AccountsSummary(
    currency: json['currency']! as String,
    total: json['total']! as int,
    changeThisPeriod: json['changeThisPeriod']! as int,
    byKind: jsonList(json['byKind'], KindTotal.fromJson),
    otherCurrencies: jsonList(json['otherCurrencies'], CurrencyTotal.fromJson),
  );

  final String currency;
  final int total;
  final int changeThisPeriod;
  final List<KindTotal> byKind;
  final List<CurrencyTotal> otherCurrencies;
}

class AccountList {
  const AccountList({required this.accounts, required this.summary});

  factory AccountList.fromJson(Json json) => AccountList(
    accounts: jsonList(json['accounts'], Account.fromJson),
    summary: AccountsSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Account> accounts;
  final AccountsSummary summary;
}

class BalancePoint {
  const BalancePoint({required this.date, required this.balance});

  factory BalancePoint.fromJson(Json json) => BalancePoint(
    date: json['date']! as String,
    balance: json['balance']! as int,
  );

  final String date;
  final int balance;
}

class AccountDetail {
  const AccountDetail({required this.account, required this.history});

  factory AccountDetail.fromJson(Json json) => AccountDetail(
    account: Account.fromJson(jsonMap(json['account'])),
    history: jsonList(json['history'], BalancePoint.fromJson),
  );

  final Account account;
  final List<BalancePoint> history;
}

class Institution {
  const Institution({
    required this.code,
    required String name,
    required this.kind,
    required this.currency,
  }) : _name = name;

  factory Institution.fromJson(Json json) => Institution(
    code: json['code']! as String,
    name: json['name']! as String,
    kind: AccountKind.parse(json['kind']),
    currency: json['currency'] as String?,
  );

  final String code;
  final String _name;

  String get name => storedName(_name);

  /// Either [AccountKind.bank] or [AccountKind.wallet].
  final AccountKind kind;
  final String? currency;
}

class CategoryRef {
  const CategoryRef({
    required this.id,
    required String name,
    required this.icon,
    required this.tone,
  }) : _name = name;

  factory CategoryRef.fromJson(Json json) => CategoryRef(
    id: json['id']! as String,
    name: json['name']! as String,
    icon: json['icon']! as String,
    tone: json['tone']! as String,
  );

  final String id;
  final String _name;
  final String icon;
  final String tone;

  String get name => storedName(_name);
}

class Category {
  const Category({
    required this.ref,
    required this.kind,
    required this.parentId,
    required this.archived,
    this.key,
    this.isProtected = false,
  });

  factory Category.fromJson(Json json) => Category(
    ref: CategoryRef.fromJson(json),
    kind: CategoryKind.parse(json['kind']),
    parentId: json['parentId'] as String?,
    archived: json['archived']! as bool,
    key: json['key'] as String?,
    isProtected: json['protected'] as bool? ?? false,
  );

  final CategoryRef ref;
  final CategoryKind kind;
  final String? parentId;
  final bool archived;

  /// Set on the categories the app comes with.
  final String? key;

  /// The app needs it: it can be changed, not deleted.
  final bool isProtected;

  String get id => ref.id;
}

/// The part of the app a transaction belongs to, which is where it is undone.
enum TransactionManager {
  debt('DEBT'),
  recurring('RECURRING'),
  split('SPLIT');

  const TransactionManager(this.api);

  final String api;

  static TransactionManager? parse(Object? value) =>
      values.where((manager) => manager.api == value).firstOrNull;
}

class Transaction {
  const Transaction({
    required this.id,
    required this.type,
    required this.amount,
    required this.fee,
    required this.toAmount,
    required this.currency,
    required this.account,
    required this.toAccount,
    required this.category,
    required this.debt,
    required this.title,
    required this.note,
    required this.occurredAt,
    required this.excludeFromStats,
    required this.refundedAmount,
    this.managedBy,
  });

  factory Transaction.fromJson(Json json) => Transaction(
    id: json['id']! as String,
    type: TransactionType.parse(json['type']),
    amount: json['amount']! as int,
    fee: json['fee']! as int,
    toAmount: json['toAmount'] as int?,
    currency: json['currency']! as String,
    account: AccountRef.fromJson(jsonMap(json['account'])),
    toAccount: json['toAccount'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['toAccount'])),
    category: json['category'] == null
        ? null
        : CategoryRef.fromJson(jsonMap(json['category'])),
    debt: json['debt'] == null ? null : DebtRef.fromJson(jsonMap(json['debt'])),
    title: json['title'] as String?,
    note: json['note'] as String?,
    occurredAt: DateTime.parse(json['occurredAt']! as String),
    excludeFromStats: json['excludeFromStats']! as bool,
    refundedAmount: json['refundedAmount']! as int,
    managedBy: TransactionManager.parse(json['managedBy']),
  );

  final String id;
  final TransactionType type;
  final int amount;
  final int fee;
  final int? toAmount;
  final String currency;
  final AccountRef account;
  final AccountRef? toAccount;
  final CategoryRef? category;

  /// Set on the transactions a debt created.
  final DebtRef? debt;
  final String? title;
  final String? note;
  final DateTime occurredAt;
  final bool excludeFromStats;
  final int refundedAmount;

  /// Set when deleting is refused; absent on copies saved by older versions.
  final TransactionManager? managedBy;

  int get refundable => amount - refundedAmount;

  /// Debt transactions follow their debt, so they cannot be edited here.
  bool get isDebt =>
      type == TransactionType.debtOut || type == TransactionType.debtIn;

  bool get canRefund => type == TransactionType.expense && refundable > 0;

  /// Money in is positive, money out is negative, as the owner of [accountId] sees it.
  int signedAmount({String? accountId}) => switch (type) {
    TransactionType.expense || TransactionType.debtOut => -amount,
    TransactionType.transfer =>
      accountId != null && toAccount?.id == accountId
          ? (toAmount ?? amount)
          : -(amount + fee),
    _ => amount,
  };
}

class Totals {
  const Totals({
    required this.currency,
    required this.income,
    required this.spending,
    required this.net,
  });

  factory Totals.fromJson(Json json) => Totals(
    currency: json['currency']! as String,
    income: json['income']! as int,
    spending: json['spending']! as int,
    net: json['net']! as int,
  );

  final String currency;
  final int income;
  final int spending;
  final int net;
}

class HistoryLimit {
  const HistoryLimit({required this.limitedFrom, required this.hiddenCount});

  factory HistoryLimit.fromJson(Json json) => HistoryLimit(
    limitedFrom: json['limitedFrom'] == null
        ? null
        : DateTime.parse(json['limitedFrom']! as String),
    hiddenCount: json['hiddenCount']! as int,
  );

  static const none = HistoryLimit(limitedFrom: null, hiddenCount: 0);

  final DateTime? limitedFrom;
  final int hiddenCount;
}

/// One day's money in and out, worked out by the server.
class DayTotals {
  const DayTotals({
    required this.date,
    required this.income,
    required this.spending,
    required this.net,
  });

  factory DayTotals.fromJson(Json json) => DayTotals(
    date: json['date']! as String,
    income: json['income']! as int,
    spending: json['spending']! as int,
    net: json['net']! as int,
  );

  /// The calendar day as "2026-12-14".
  final String date;
  final int income;
  final int spending;
  final int net;
}

class TransactionPage {
  const TransactionPage({
    required this.items,
    required this.page,
    required this.pageSize,
    required this.total,
    required this.totals,
    required this.days,
    required this.history,
  });

  factory TransactionPage.fromJson(Json json) => TransactionPage(
    items: jsonList(json['items'], Transaction.fromJson),
    page: json['page']! as int,
    pageSize: json['pageSize']! as int,
    total: json['total']! as int,
    totals: Totals.fromJson(jsonMap(json['totals'])),
    days: jsonListOrEmpty(json['days'], DayTotals.fromJson),
    history: HistoryLimit.fromJson(jsonMap(json['history'])),
  );

  final List<Transaction> items;
  final int page;
  final int pageSize;
  final int total;
  final Totals totals;

  /// One entry per day on this page, newest first.
  final List<DayTotals> days;
  final HistoryLimit history;
}

class Period {
  const Period({
    required this.start,
    required this.end,
    required this.salaryDay,
  });

  factory Period.fromJson(Json json) => Period(
    start: DateTime.parse(json['start']! as String),
    end: DateTime.parse(json['end']! as String),
    salaryDay: json['salaryDay']! as int,
  );

  final DateTime start;
  final DateTime end;
  final int salaryDay;

  int get days => end.difference(start).inDays;
}

class Comparison {
  const Comparison({
    required this.total,
    required this.previous,
    required this.changePercent,
  });

  factory Comparison.fromJson(Json json) => Comparison(
    total: json['total']! as int,
    previous: json['previous']! as int,
    changePercent: json['changePercent'] as int?,
  );

  final int total;
  final int previous;
  final int? changePercent;
}

class NetFigure {
  const NetFigure({required this.total, required this.previous});

  factory NetFigure.fromJson(Json json) => NetFigure(
    total: json['total']! as int,
    previous: json['previous']! as int,
  );

  final int total;
  final int previous;
}

class DailyTotal {
  const DailyTotal({
    required this.date,
    required this.spending,
    required this.income,
    this.dayIncome,
    this.daySpending,
    this.dayNet,
  });

  factory DailyTotal.fromJson(Json json) => DailyTotal(
    date: json['date']! as String,
    spending: json['spending']! as int,
    income: json['income']! as int,
    dayIncome: json['dayIncome'] as int?,
    daySpending: json['daySpending'] as int?,
    dayNet: json['dayNet'] as int?,
  );

  final String date;
  final int spending;
  final int income;
  final int? dayIncome;
  final int? daySpending;
  final int? dayNet;
}

class CategoryShare {
  const CategoryShare({
    required this.category,
    required this.total,
    required this.share,
  });

  factory CategoryShare.fromJson(Json json) => CategoryShare(
    category: CategoryRef.fromJson(jsonMap(json['category'])),
    total: json['total']! as int,
    share: (json['share']! as num).toDouble(),
  );

  final CategoryRef category;
  final int total;

  /// 0 to 100.
  final double share;
}

class Dashboard {
  const Dashboard({
    required this.currency,
    required this.period,
    required this.spending,
    required this.income,
    this.net,
    required this.daily,
    required this.topCategories,
    required this.accounts,
    required this.recent,
    required this.upcoming,
    required this.budgets,
    required this.debts,
    required this.goals,
    required this.safeToSpend,
  });

  factory Dashboard.fromJson(Json json) => Dashboard(
    currency: json['currency']! as String,
    period: Period.fromJson(jsonMap(json['period'])),
    spending: Comparison.fromJson(jsonMap(json['spending'])),
    income: Comparison.fromJson(jsonMap(json['income'])),
    net: json['net'] == null ? null : NetFigure.fromJson(jsonMap(json['net'])),
    daily: jsonList(json['daily'], DailyTotal.fromJson),
    topCategories: jsonList(json['topCategories'], CategoryShare.fromJson),
    accounts: AccountList.fromJson(jsonMap(json['accounts'])),
    recent: jsonList(json['recent'], Transaction.fromJson),
    upcoming: jsonListOrEmpty(json['upcoming'], Recurring.fromJson),
    budgets: jsonListOrEmpty(json['budgets'], Budget.fromJson),
    debts: json['debts'] == null
        ? DebtsOverview.none
        : DebtsOverview.fromJson(jsonMap(json['debts'])),
    goals: jsonListOrEmpty(json['goals'], Goal.fromJson),
    safeToSpend: json['safeToSpend'] == null
        ? null
        : SafeToSpend.fromJson(jsonMap(json['safeToSpend'])),
  );

  final String currency;
  final Period period;
  final Comparison spending;
  final Comparison income;

  /// Income minus spending as the server counts it; absent from older servers.
  final NetFigure? net;

  int get netTotal => net?.total ?? income.total - spending.total;

  final List<DailyTotal> daily;
  final List<CategoryShare> topCategories;
  final AccountList accounts;
  final List<Transaction> recent;

  /// The next payments to make, overdue first.
  final List<Recurring> upcoming;

  /// The budgets that are the most used.
  final List<Budget> budgets;
  final DebtsOverview debts;

  /// Up to 3 goals, unfinished first.
  final List<Goal> goals;
  final SafeToSpend? safeToSpend;

  bool get hasAccounts => accounts.accounts.isNotEmpty;
}

class TransferFee {
  const TransferFee({
    required this.fee,
    required this.rule,
    required this.balanceAfter,
    this.rateBasisPoints,
    this.minFee,
    this.maxFee,
  });

  factory TransferFee.fromJson(Json json) => TransferFee(
    fee: json['fee']! as int,
    rule: json['rule'] as String?,
    rateBasisPoints: json['rateBasisPoints'] as int?,
    minFee: json['minFee'] as int?,
    maxFee: json['maxFee'] as int?,
    balanceAfter: json['balanceAfter']! as int,
  );

  final int fee;
  final String? rule;
  final int? rateBasisPoints;
  final int? minFee;
  final int? maxFee;

  /// What the source account holds once the amount and the fee have left.
  final int balanceAfter;

  bool get isInstapay => rule == 'INSTAPAY';
}
