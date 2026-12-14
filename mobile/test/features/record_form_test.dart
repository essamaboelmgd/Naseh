import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/record/application/record_form.dart';

void main() {
  final when = DateTime.utc(2026, 12, 14, 10);

  RecordForm form({
    RecordType type = RecordType.expense,
    String amount = '',
    String accountId = 'acc-1',
    String categoryId = '',
  }) => RecordForm(
    type: type,
    occurredAt: when,
    amount: amount,
    accountId: accountId,
    categoryId: categoryId,
  );

  test('an empty amount and no category are both reported', () {
    final errors = validateRecord(form(), needsToAmount: false);
    expect(errors.keys, {RecordField.amount, RecordField.category});
  });

  test('an amount in Arabic digits passes', () {
    final errors = validateRecord(
      form(amount: '١٨٥', categoryId: 'cat-food'),
      needsToAmount: false,
    );
    expect(errors, isEmpty);
  });

  test('a transfer needs two different accounts and no category', () {
    final base = form(type: RecordType.transfer, amount: '50');
    expect(
      validateRecord(base, needsToAmount: false).keys,
      contains(RecordField.toAccount),
    );
    expect(
      validateRecord(
        base.copyWith(toAccountId: 'acc-1'),
        needsToAmount: false,
      )[RecordField.toAccount],
      'اختار حسابين مختلفين.',
    );
    expect(
      validateRecord(base.copyWith(toAccountId: 'acc-2'), needsToAmount: false),
      isEmpty,
    );
  });

  test('a transfer across currencies needs the amount that arrived', () {
    final transfer = form(
      type: RecordType.transfer,
      amount: '50',
    ).copyWith(toAccountId: 'acc-2');
    expect(
      validateRecord(transfer, needsToAmount: true).keys,
      contains(RecordField.toAmount),
    );
    expect(
      validateRecord(transfer.copyWith(toAmount: '1'), needsToAmount: true),
      isEmpty,
    );
  });

  test('a bad fee is reported but a blank one is fine', () {
    final transfer = form(
      type: RecordType.transfer,
      amount: '50',
    ).copyWith(toAccountId: 'acc-2');
    expect(
      validateRecord(transfer.copyWith(fee: 'x'), needsToAmount: false).keys,
      [RecordField.fee],
    );
    expect(validateRecord(transfer, needsToAmount: false), isEmpty);
  });

  test('builds the create body in piastres', () {
    final body = toCreateBody(
      form(
        amount: '١٨٥٫٥',
        categoryId: 'cat-food',
      ).copyWith(title: '  طلبات ', note: ''),
      needsToAmount: false,
    );
    expect(body, {
      'type': 'EXPENSE',
      'accountId': 'acc-1',
      'amount': 18550,
      'excludeFromStats': false,
      'categoryId': 'cat-food',
      'title': 'طلبات',
      'note': null,
      'occurredAt': '2026-12-14T10:00:00.000Z',
    });
  });

  test('builds a transfer body with fee and arrived amount', () {
    final body = toCreateBody(
      form(
        type: RecordType.transfer,
        amount: '100',
      ).copyWith(toAccountId: 'acc-2', fee: '5', toAmount: '3.2'),
      needsToAmount: true,
    );
    expect(body['type'], 'TRANSFER');
    expect(body['toAccountId'], 'acc-2');
    expect(body['fee'], 500);
    expect(body['toAmount'], 320);
    expect(body.containsKey('categoryId'), isFalse);
  });
}
