import 'package:intl/intl.dart' show DateFormat;
import '../../../core/localization/app_language.dart';

import '../../../core/format/money.dart';
import '../../../core/network/api_client.dart';
import '../../finance/data/debt_models.dart';

enum DebtField { person, amount, title }

typedef DebtErrors = Map<DebtField, String>;

final _day = DateFormat('yyyy-MM-dd');

/// Everything the add/edit debt sheet collects.
class DebtForm {
  const DebtForm({
    this.personId = '',
    this.personName = '',
    this.direction = DebtDirection.lent,
    this.amount = '',
    this.accountId = '',
    this.title = '',
    this.dueDate,
    this.groupName = '',
    this.includeInNetWorth = true,
    this.originalAmount,
  });

  factory DebtForm.editing(Debt debt) => DebtForm(
    personId: debt.person.id,
    personName: debt.person.name,
    direction: debt.direction,
    amount: toInputText(debt.amount),
    accountId: debt.account?.id ?? '',
    title: debt.title,
    dueDate: debt.dueAt?.toLocal(),
    groupName: debt.groupName ?? '',
    includeInNetWorth: debt.includeInNetWorth,
    originalAmount: debt.amount,
  );

  final String personId;
  final String personName;
  final DebtDirection direction;
  final String amount;
  final String accountId;
  final String title;
  final DateTime? dueDate;
  final String groupName;
  final bool includeInNetWorth;

  /// Set while editing, so an unchanged amount is not sent again.
  final int? originalAmount;

  DebtForm copyWith({
    String? personId,
    String? personName,
    DebtDirection? direction,
    String? amount,
    String? accountId,
    String? title,
    DateTime? dueDate,
    bool clearDueDate = false,
    String? groupName,
    bool? includeInNetWorth,
  }) => DebtForm(
    personId: personId ?? this.personId,
    personName: personName ?? this.personName,
    direction: direction ?? this.direction,
    amount: amount ?? this.amount,
    accountId: accountId ?? this.accountId,
    title: title ?? this.title,
    dueDate: clearDueDate ? null : dueDate ?? this.dueDate,
    groupName: groupName ?? this.groupName,
    includeInNetWorth: includeInNetWorth ?? this.includeInNetWorth,
    originalAmount: originalAmount,
  );
}

DebtErrors validateDebt(DebtForm form) {
  final errors = <DebtField, String>{};
  if (form.personId.isEmpty) {
    errors[DebtField.person] = tr('اختار الشخص.', 'Choose a person.');
  }
  if (parsePiastres(form.amount) == null) {
    errors[DebtField.amount] = tr(
      'اكتب مبلغ أكبر من صفر.',
      'Enter an amount greater than zero.',
    );
  }
  if (form.title.trim().isEmpty) {
    errors[DebtField.title] = tr(
      'اكتب الدين ده على إيه.',
      'Add a description for this debt.',
    );
  }
  return errors;
}

String? _group(DebtForm form) {
  final group = form.groupName.trim();
  return group.isEmpty ? null : group;
}

Json toCreateDebtBody(DebtForm form) => {
  'personId': form.personId,
  'direction': form.direction.api,
  'amount': parsePiastres(form.amount)!,
  'title': form.title.trim(),
  if (form.accountId.isNotEmpty) 'accountId': form.accountId,
  if (form.dueDate != null) 'dueAt': _day.format(form.dueDate!),
  'groupName': ?_group(form),
  'includeInNetWorth': form.includeInNetWorth,
};

/// The person, direction and account of a debt cannot change.
Json toUpdateDebtBody(DebtForm form) {
  final amount = parsePiastres(form.amount)!;
  return {
    'title': form.title.trim(),
    'dueAt': form.dueDate == null ? null : _day.format(form.dueDate!),
    'groupName': _group(form),
    'includeInNetWorth': form.includeInNetWorth,
    if (amount != form.originalAmount) 'amount': amount,
  };
}

enum PaymentField { amount }

/// What the record-payment sheet collects.
class PaymentForm {
  const PaymentForm({
    required this.remaining,
    required this.amount,
    this.accountId = '',
    required this.date,
  });

  /// Starts on the full remaining amount, today.
  factory PaymentForm.fullRemaining(int remaining, {DateTime? now}) =>
      PaymentForm(
        remaining: remaining,
        amount: toInputText(remaining),
        date: dateOnly(now ?? DateTime.now()),
      );

  final int remaining;
  final String amount;
  final String accountId;
  final DateTime date;
}

DateTime dateOnly(DateTime moment) =>
    DateTime(moment.year, moment.month, moment.day);

Map<PaymentField, String> validatePayment(PaymentForm form) {
  final amount = parsePiastres(form.amount);
  if (amount == null) return {PaymentField.amount: 'اكتب مبلغ أكبر من صفر.'};
  if (amount > form.remaining) {
    return {PaymentField.amount: 'المبلغ أكبر من الباقي.'};
  }
  return const {};
}

/// Only what the edit of a payment changed, as the server takes it.
Json paymentChanges(
  DebtPayment original, {
  required String amount,
  required String accountId,
  required String note,
  required DateTime date,
}) {
  final value = parsePiastres(amount)!;
  final account = accountId.isEmpty ? null : accountId;
  final text = note.trim();
  return {
    if (value != original.amount) 'amount': value,
    if (account != original.account?.id) 'accountId': account,
    if (text != (original.note ?? '')) 'note': text.isEmpty ? null : text,
    if (!date.isAtSameMomentAs(original.occurredAt))
      'occurredAt': date.toUtc().toIso8601String(),
  };
}

Json toPayDebtBody(PaymentForm form, {DateTime? now}) {
  final today = dateOnly(now ?? DateTime.now());
  return {
    'amount': parsePiastres(form.amount)!,
    if (form.accountId.isNotEmpty) 'accountId': form.accountId,
    if (form.date != today)
      'occurredAt': DateTime(
        form.date.year,
        form.date.month,
        form.date.day,
        12,
      ).toUtc().toIso8601String(),
  };
}

enum PersonField { name }

/// What the add/edit person sheet collects.
class PersonForm {
  const PersonForm({
    this.name = '',
    this.phone = '',
    this.aliases = '',
    this.note = '',
  });

  factory PersonForm.editing(Person person) => PersonForm(
    name: person.name,
    phone: person.phone ?? '',
    aliases: person.aliases.join('، '),
    note: person.note ?? '',
  );

  final String name;
  final String phone;

  /// Other names for the same person, split on commas or new lines.
  final String aliases;
  final String note;
}

Map<PersonField, String> validatePerson(PersonForm form) =>
    form.name.trim().isEmpty
    ? {PersonField.name: tr('اكتب اسم الشخص.', 'Enter the person’s name.')}
    : const {};

List<String> parseAliases(String text) => [
  for (final alias in text.split(RegExp('[,،\n]')))
    if (alias.trim().isNotEmpty) alias.trim(),
];

String? _blankToNull(String text) => text.trim().isEmpty ? null : text.trim();

Json toPersonBody(PersonForm form) => {
  'name': form.name.trim(),
  'phone': _blankToNull(form.phone),
  'note': _blankToNull(form.note),
  'aliases': parseAliases(form.aliases),
};
