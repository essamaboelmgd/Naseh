import 'package:intl/intl.dart' show DateFormat;
import '../../../core/localization/app_language.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/planning_models.dart';

const maxInstallments = 600;
const maxRemindDays = 30;
const defaultRemindDays = 2;

enum RecurringField { name, amount, totalInstallments }

typedef RecurringErrors = Map<RecurringField, String>;

final _day = DateFormat('yyyy-MM-dd');

/// Everything the add/edit recurring sheet collects.
class RecurringForm {
  const RecurringForm({
    required this.nextDueDate,
    this.kind = RecurringKind.bill,
    this.name = '',
    this.amount = '',
    this.accountId = '',
    this.categoryId = '',
    this.frequency = RecurringFrequency.monthly,
    this.remindDaysBefore = defaultRemindDays,
    this.totalInstallments = '',
  });

  factory RecurringForm.editing(Recurring item) => RecurringForm(
    kind: item.kind,
    name: item.name,
    amount: toInputText(item.amount),
    accountId: item.account?.id ?? '',
    categoryId: item.category?.id ?? '',
    frequency: item.frequency,
    nextDueDate: item.nextDueDate,
    remindDaysBefore: item.remindDaysBefore,
    totalInstallments: item.totalInstallments?.toString() ?? '',
  );

  factory RecurringForm.suggested(RecurringSuggestion suggestion) =>
      RecurringForm(
        kind: RecurringKind.subscription,
        name: suggestion.name,
        amount: toInputText(suggestion.amount),
        accountId: suggestion.accountId,
        categoryId: suggestion.categoryId ?? '',
        frequency: suggestion.frequency,
        nextDueDate: suggestion.nextDueDate,
      );

  final RecurringKind kind;
  final String name;
  final String amount;
  final String accountId;
  final String categoryId;
  final RecurringFrequency frequency;
  final DateTime nextDueDate;
  final int remindDaysBefore;
  final String totalInstallments;

  bool get isInstallment => kind == RecurringKind.installment;

  int? get installmentCount {
    final count = parseWholeNumber(totalInstallments);
    return count == null || count < 1 || count > maxInstallments ? null : count;
  }

  RecurringForm copyWith({
    RecurringKind? kind,
    String? name,
    String? amount,
    String? accountId,
    String? categoryId,
    RecurringFrequency? frequency,
    DateTime? nextDueDate,
    int? remindDaysBefore,
    String? totalInstallments,
  }) => RecurringForm(
    kind: kind ?? this.kind,
    name: name ?? this.name,
    amount: amount ?? this.amount,
    accountId: accountId ?? this.accountId,
    categoryId: categoryId ?? this.categoryId,
    frequency: frequency ?? this.frequency,
    nextDueDate: nextDueDate ?? this.nextDueDate,
    remindDaysBefore: remindDaysBefore ?? this.remindDaysBefore,
    totalInstallments: totalInstallments ?? this.totalInstallments,
  );
}

RecurringErrors validateRecurring(RecurringForm form) {
  final errors = <RecurringField, String>{};
  if (form.name.trim().isEmpty) {
    errors[RecurringField.name] = tr(
      'اكتب اسم الدفعة.',
      'Enter a recurring bill name.',
    );
  }
  if (parsePiastres(form.amount) == null) {
    errors[RecurringField.amount] = tr(
      'اكتب مبلغ أكبر من صفر.',
      'Enter an amount greater than zero.',
    );
  }
  if (form.isInstallment && form.installmentCount == null) {
    errors[RecurringField.totalInstallments] = tr(
      'اكتب عدد الأقساط، من 1 لـ $maxInstallments.',
      'Enter between 1 and $maxInstallments installments.',
    );
  }
  return errors;
}

Json _fields(RecurringForm form) => {
  'name': form.name.trim(),
  'amount': parsePiastres(form.amount)!,
  'accountId': form.accountId.isEmpty ? null : form.accountId,
  'categoryId': form.categoryId.isEmpty ? null : form.categoryId,
  'frequency': form.frequency.api,
  'nextDueDate': _day.format(form.nextDueDate),
  'remindDaysBefore': form.remindDaysBefore,
  if (form.isInstallment) 'totalInstallments': form.installmentCount,
};

Json toCreateRecurringBody(RecurringForm form) => {
  'kind': form.kind.api,
  ..._fields(form),
};

/// The kind of an existing payment cannot change.
Json toUpdateRecurringBody(RecurringForm form) => _fields(form);

/// What the pay sheet sends: the account and amount it shows.
Json toPayBody({required String accountId, required int amount}) => {
  if (accountId.isNotEmpty) 'accountId': accountId,
  'amount': amount,
};
