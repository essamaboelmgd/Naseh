import '../../../core/network/api_client.dart' show Json;
import 'finance_models.dart';
import 'json_helpers.dart';

enum BudgetPeriod {
  weekly('WEEKLY'),
  monthly('MONTHLY');

  const BudgetPeriod(this.api);

  final String api;

  static BudgetPeriod parse(Object? value) =>
      values.firstWhere((period) => period.api == value);
}

enum BudgetStatus {
  onTrack('ON_TRACK'),
  near('NEAR'),
  over('OVER');

  const BudgetStatus(this.api);

  final String api;

  static BudgetStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class Budget {
  const Budget({
    required this.id,
    required this.name,
    required this.amount,
    required this.period,
    required this.categories,
    required this.alertPercent,
    required this.archived,
    required this.rangeStart,
    required this.rangeEnd,
    required this.spent,
    required this.remaining,
    required this.percent,
    required this.status,
    required this.daysLeft,
    required this.dailyAllowance,
    required this.previousSpent,
  });

  factory Budget.fromJson(Json json) {
    final range = jsonMap(json['range']);
    return Budget(
      id: json['id']! as String,
      name: json['name']! as String,
      amount: json['amount']! as int,
      period: BudgetPeriod.parse(json['period']),
      categories: jsonList(json['categories'], CategoryRef.fromJson),
      alertPercent: json['alertPercent']! as int,
      archived: json['archived']! as bool,
      rangeStart: DateTime.parse(range['start']! as String),
      rangeEnd: DateTime.parse(range['end']! as String),
      spent: json['spent']! as int,
      remaining: json['remaining']! as int,
      percent: json['percent']! as int,
      status: BudgetStatus.parse(json['status']),
      daysLeft: json['daysLeft']! as int,
      dailyAllowance: json['dailyAllowance']! as int,
      previousSpent: json['previousSpent']! as int,
    );
  }

  final String id;
  final String name;
  final int amount;
  final BudgetPeriod period;
  final List<CategoryRef> categories;
  final int alertPercent;
  final bool archived;
  final DateTime rangeStart;

  /// End exclusive.
  final DateTime rangeEnd;
  final int spent;

  /// Negative once over the limit.
  final int remaining;

  /// Can exceed 100.
  final int percent;
  final BudgetStatus status;

  /// Including today.
  final int daysLeft;
  final int dailyAllowance;
  final int previousSpent;

  bool get isOver => status == BudgetStatus.over;
}

class BudgetsSummary {
  const BudgetsSummary({
    required this.totalBudgeted,
    required this.totalSpent,
    required this.dailyAllowance,
  });

  factory BudgetsSummary.fromJson(Json json) => BudgetsSummary(
    totalBudgeted: json['totalBudgeted']! as int,
    totalSpent: json['totalSpent']! as int,
    dailyAllowance: json['dailyAllowance']! as int,
  );

  final int totalBudgeted;
  final int totalSpent;

  /// What is left to spend each day until the periods end.
  final int dailyAllowance;
}

class BudgetList {
  const BudgetList({required this.budgets, required this.summary});

  factory BudgetList.fromJson(Json json) => BudgetList(
    budgets: jsonList(json['budgets'], Budget.fromJson),
    summary: BudgetsSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Budget> budgets;
  final BudgetsSummary summary;
}

class BudgetPeriodPoint {
  const BudgetPeriodPoint({
    required this.start,
    required this.end,
    required this.spent,
    required this.amount,
  });

  factory BudgetPeriodPoint.fromJson(Json json) => BudgetPeriodPoint(
    start: DateTime.parse(json['start']! as String),
    end: DateTime.parse(json['end']! as String),
    spent: json['spent']! as int,
    amount: json['amount']! as int,
  );

  final DateTime start;
  final DateTime end;
  final int spent;
  final int amount;

  bool get isOver => spent > amount;
}

class BudgetDetail {
  const BudgetDetail({
    required this.budget,
    required this.history,
    required this.transactions,
  });

  factory BudgetDetail.fromJson(Json json) => BudgetDetail(
    budget: Budget.fromJson(jsonMap(json['budget'])),
    history: jsonList(json['history'], BudgetPeriodPoint.fromJson),
    transactions: jsonList(json['transactions'], Transaction.fromJson),
  );

  final Budget budget;

  /// The last 6 periods, oldest first, ending with the current one.
  final List<BudgetPeriodPoint> history;
  final List<Transaction> transactions;
}

enum RecurringKind {
  bill('BILL'),
  subscription('SUBSCRIPTION'),
  installment('INSTALLMENT');

  const RecurringKind(this.api);

  final String api;

  static RecurringKind parse(Object? value) =>
      values.firstWhere((kind) => kind.api == value);
}

enum RecurringFrequency {
  weekly('WEEKLY'),
  monthly('MONTHLY'),
  quarterly('QUARTERLY'),
  yearly('YEARLY');

  const RecurringFrequency(this.api);

  final String api;

  static RecurringFrequency parse(Object? value) =>
      values.firstWhere((frequency) => frequency.api == value);
}

enum RecurringStatus {
  upcoming('UPCOMING'),
  dueSoon('DUE_SOON'),
  overdue('OVERDUE'),
  finished('FINISHED');

  const RecurringStatus(this.api);

  final String api;

  static RecurringStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

enum OccurrenceStatus {
  paid('PAID'),
  paidOutside('PAID_OUTSIDE'),
  skipped('SKIPPED');

  const OccurrenceStatus(this.api);

  final String api;

  static OccurrenceStatus parse(Object? value) =>
      values.firstWhere((status) => status.api == value);
}

class RecurringOccurrence {
  const RecurringOccurrence({
    required this.id,
    required this.dueDate,
    required this.status,
    required this.amount,
    required this.transactionId,
  });

  factory RecurringOccurrence.fromJson(Json json) => RecurringOccurrence(
    id: json['id']! as String,
    dueDate: DateTime.parse(json['dueDate']! as String),
    status: OccurrenceStatus.parse(json['status']),
    amount: json['amount']! as int,
    transactionId: json['transactionId'] as String?,
  );

  final String id;
  final DateTime dueDate;
  final OccurrenceStatus status;
  final int amount;
  final String? transactionId;
}

class InstallmentProgress {
  const InstallmentProgress({
    required this.paidCount,
    required this.remainingCount,
    required this.remainingAmount,
    required this.progressPercent,
  });

  factory InstallmentProgress.fromJson(Json json) => InstallmentProgress(
    paidCount: json['paidCount']! as int,
    remainingCount: json['remainingCount']! as int,
    remainingAmount: json['remainingAmount']! as int,
    progressPercent: json['progressPercent']! as int,
  );

  final int paidCount;
  final int remainingCount;
  final int remainingAmount;
  final int progressPercent;

  int get total => paidCount + remainingCount;
}

class Recurring {
  const Recurring({
    required this.id,
    required this.kind,
    required this.name,
    required this.amount,
    required this.currency,
    required this.account,
    required this.category,
    required this.frequency,
    required this.nextDueDate,
    required this.remindDaysBefore,
    required this.note,
    required this.totalInstallments,
    required this.finished,
    required this.daysUntilDue,
    required this.status,
    required this.monthlyEquivalent,
    required this.installment,
    required this.lastOccurrence,
  });

  factory Recurring.fromJson(Json json) => Recurring(
    id: json['id']! as String,
    kind: RecurringKind.parse(json['kind']),
    name: json['name']! as String,
    amount: json['amount']! as int,
    currency: json['currency']! as String,
    account: json['account'] == null
        ? null
        : AccountRef.fromJson(jsonMap(json['account'])),
    category: json['category'] == null
        ? null
        : CategoryRef.fromJson(jsonMap(json['category'])),
    frequency: RecurringFrequency.parse(json['frequency']),
    nextDueDate: DateTime.parse(json['nextDueDate']! as String),
    remindDaysBefore: json['remindDaysBefore']! as int,
    note: json['note'] as String?,
    totalInstallments: json['totalInstallments'] as int?,
    finished: json['finished']! as bool,
    daysUntilDue: json['daysUntilDue']! as int,
    status: RecurringStatus.parse(json['status']),
    monthlyEquivalent: json['monthlyEquivalent']! as int,
    installment: json['installment'] == null
        ? null
        : InstallmentProgress.fromJson(jsonMap(json['installment'])),
    lastOccurrence: json['lastOccurrence'] == null
        ? null
        : RecurringOccurrence.fromJson(jsonMap(json['lastOccurrence'])),
  );

  final String id;
  final RecurringKind kind;
  final String name;
  final int amount;
  final String currency;
  final AccountRef? account;
  final CategoryRef? category;
  final RecurringFrequency frequency;

  /// A calendar day, without a time.
  final DateTime nextDueDate;
  final int remindDaysBefore;
  final String? note;
  final int? totalInstallments;
  final bool finished;

  /// Negative when overdue.
  final int daysUntilDue;
  final RecurringStatus status;
  final int monthlyEquivalent;
  final InstallmentProgress? installment;
  final RecurringOccurrence? lastOccurrence;

  bool get isOverdue => status == RecurringStatus.overdue;
}

class RecurringSummary {
  const RecurringSummary({
    required this.paidThisMonth,
    required this.paidCount,
    required this.monthlyTotal,
    required this.overdueCount,
    required this.dueThisWeek,
  });

  factory RecurringSummary.fromJson(Json json) => RecurringSummary(
    paidThisMonth: json['paidThisMonth']! as int,
    paidCount: json['paidCount']! as int,
    monthlyTotal: json['monthlyTotal']! as int,
    overdueCount: json['overdueCount']! as int,
    dueThisWeek: json['dueThisWeek']! as int,
  );

  /// Occurrences due this month that are already paid.
  final int paidThisMonth;
  final int paidCount;
  final int monthlyTotal;
  final int overdueCount;
  final int dueThisWeek;
}

class RecurringList {
  const RecurringList({required this.items, required this.summary});

  factory RecurringList.fromJson(Json json) => RecurringList(
    items: jsonList(json['items'], Recurring.fromJson),
    summary: RecurringSummary.fromJson(jsonMap(json['summary'])),
  );

  final List<Recurring> items;
  final RecurringSummary summary;
}

class RecurringDetail {
  const RecurringDetail({required this.recurring, required this.occurrences});

  factory RecurringDetail.fromJson(Json json) => RecurringDetail(
    recurring: Recurring.fromJson(jsonMap(json['recurring'])),
    occurrences: jsonList(json['occurrences'], RecurringOccurrence.fromJson),
  );

  final Recurring recurring;
  final List<RecurringOccurrence> occurrences;
}

class RecurringAction {
  const RecurringAction({required this.recurring, required this.occurrence});

  factory RecurringAction.fromJson(Json json) => RecurringAction(
    recurring: Recurring.fromJson(jsonMap(json['recurring'])),
    occurrence: json['occurrence'] == null
        ? null
        : RecurringOccurrence.fromJson(jsonMap(json['occurrence'])),
  );

  final Recurring recurring;
  final RecurringOccurrence? occurrence;
}

/// A payment the server noticed repeating in the user's transactions.
class RecurringSuggestion {
  const RecurringSuggestion({
    required this.name,
    required this.amount,
    required this.currency,
    required this.frequency,
    required this.accountId,
    required this.categoryId,
    required this.nextDueDate,
    required this.occurrences,
  });

  factory RecurringSuggestion.fromJson(Json json) => RecurringSuggestion(
    name: json['name']! as String,
    amount: json['amount']! as int,
    currency: json['currency']! as String,
    frequency: RecurringFrequency.parse(json['frequency']),
    accountId: json['accountId']! as String,
    categoryId: json['categoryId'] as String?,
    nextDueDate: DateTime.parse(json['nextDueDate']! as String),
    occurrences: json['occurrences']! as int,
  );

  final String name;
  final int amount;
  final String currency;
  final RecurringFrequency frequency;
  final String accountId;
  final String? categoryId;
  final DateTime nextDueDate;
  final int occurrences;
}

class CardSummary {
  const CardSummary({
    required this.owed,
    required this.creditLimit,
    required this.available,
    required this.utilizationPercent,
    required this.statementDate,
    required this.dueDate,
    required this.daysUntilDue,
    required this.minimumPayment,
  });

  factory CardSummary.fromJson(Json json) => CardSummary(
    owed: json['owed']! as int,
    creditLimit: json['creditLimit'] as int?,
    available: json['available'] as int?,
    utilizationPercent: json['utilizationPercent'] as int?,
    statementDate: _optionalDate(json['statementDate']),
    dueDate: _optionalDate(json['dueDate']),
    daysUntilDue: json['daysUntilDue'] as int?,
    minimumPayment: json['minimumPayment']! as int,
  );

  final int owed;
  final int? creditLimit;
  final int? available;
  final int? utilizationPercent;
  final DateTime? statementDate;
  final DateTime? dueDate;
  final int? daysUntilDue;
  final int minimumPayment;
}

DateTime? _optionalDate(Object? value) =>
    value == null ? null : DateTime.parse(value as String);
