import '../../../core/format/money.dart';
import '../../../core/localization/app_language.dart';
import '../../finance/data/debt_models.dart';
import '../presentation/debt_style.dart';

/// A reminder to a person who owes the user.
String reminderText(Person person) {
  final first = person.name.trim().split(RegExp(r'\s+')).first;
  final amount = formatMoney(
    person.balance.net,
    currency: person.balance.currency,
  );
  return tr(
    'أهلًا $first، فكّرك بـ $amount اللي ليا عندك. شكرًا!',
    'Hi $first, a reminder about the $amount you owe me. Thank you.',
  );
}

/// The statement as a message.
String statementText(PersonStatement statement) => [
  tr(
    'كشف حساب · ${statement.person.name}',
    'Statement · ${statement.person.name}',
  ),
  for (final currency in statement.currencies) ...[
    '',
    for (final entry in currency.entries)
      '${formatPattern('dd/MM', entry.date.toLocal())} · '
          '${statementEntryLabel(entry)} · '
          '${formatMoney(entry.amount, currency: currency.currency)}',
    _netLine(statement.person.name, currency),
  ],
].join('\n');

String _netLine(String name, StatementCurrency currency) {
  final balance = currency.totals.balance;
  final net = statementNet(name, balance);
  return balance == 0
      ? net
      : '$net · ${formatMoney(balance.abs(), currency: currency.currency)}';
}

/// Who owes whom, from the user's side.
String statementNet(String name, int balance) => switch (balance) {
  0 => tr('خلصتوا حسابكم', 'You are all settled'),
  > 0 => tr('الصافي: $name عليه', '$name owes you'),
  _ => tr('الصافي: عليك لـ$name', 'You owe $name'),
};
