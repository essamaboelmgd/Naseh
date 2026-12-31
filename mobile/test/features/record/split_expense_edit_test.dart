import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/record/application/record_form.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

Transaction _expense(String? managedBy) => Transaction.fromJson({
  ...transactionJson(occurredAt: DateTime(2026, 12, 19, 14)),
  'managedBy': ?managedBy,
});

class _Finance extends FakeFinance {
  final edits = <(String, Json)>[];

  @override
  Future<Transaction> updateTransaction(String id, Json body) async {
    edits.add((id, body));
    return _expense('SPLIT');
  }
}

void main() {
  test('a split expense never names its amount or account', () {
    Json body(String? managedBy) {
      final editing = _expense(managedBy);
      return toUpdateBody(
        RecordForm.editing(editing),
        needsToAmount: false,
        editing: editing,
      );
    }

    expect(
      body('SPLIT').keys,
      isNot(anyOf(contains('amount'), contains('accountId'))),
    );
    expect(body('RECURRING'), containsPair('amount', 18500));
    expect(body(null), contains('accountId'));
  });

  test('a refund sends its corrected amount and nothing else of money', () {
    final refund = Transaction.fromJson({
      ...transactionJson(occurredAt: DateTime(2026, 12, 19, 14)),
      'type': 'REFUND',
    });
    final form = RecordForm.editing(refund);
    final body = toUpdateBody(
      form.copyWith(amount: '30'),
      needsToAmount: false,
      editing: refund,
    );
    expect(body.keys, {'title', 'note', 'occurredAt', 'amount'});
    expect(body['amount'], 3000);
    expect(validateRefund(form), isEmpty);
    expect(
      validateRefund(form.copyWith(amount: '')),
      contains(RecordField.amount),
    );
  });

  test('the two refusals are explained', () {
    for (final reason in ['MANAGED_BY_SPLIT', 'MANAGED_BY_RECURRING']) {
      expect(
        ApiException(409, 'CONFLICT', {'reason': reason}).message,
        isNot(const ApiException(409, 'CONFLICT').message),
      );
    }
  });

  testWidgets('saving a split expense sends the rest of it', (tester) async {
    usePhoneScreen(tester);
    final fake = _Finance();
    final editing = _expense('SPLIT');
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showRecordSheet(context, editing: editing),
              child: const Text('افتح'),
            ),
          ),
        ),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(fake),
        ],
      ),
    );
    await tester.tap(find.text('افتح'));
    await tester.pumpAndSettle();

    expect(
      find.text('المبلغ والحساب ثابتين هنا، لأن المصروف ده تبع فاتورة متقسمة.'),
      findsOneWidget,
    );
    expect(find.text('185'), findsNothing);
    await tester.tap(find.text('احفظ التعديل'));
    await tester.pumpAndSettle();

    final (id, body) = fake.edits.single;
    expect(id, 'tx-1');
    expect(body, {
      'excludeFromStats': false,
      'categoryId': editing.category!.id,
      'title': 'طلبات',
      'note': null,
      'occurredAt': editing.occurredAt.toUtc().toIso8601String(),
    });
  });
}
