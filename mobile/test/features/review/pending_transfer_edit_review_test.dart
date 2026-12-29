import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';
import 'package:naseh/features/record/presentation/transfer_screen.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

void main() {
  testWidgets(
    'editing a waiting transfer keeps its accounts, amount and note',
    (tester) async {
      usePhoneScreen(tester);
      final draft = TransactionDraft(
        id: 'transfer-1',
        createdAt: DateTime.utc(2026, 12, 19, 10),
        status: DraftStatus.waiting,
        transaction: {
          'type': 'TRANSFER',
          'amount': 12345,
          'accountId': 'acc-1',
          'toAccountId': 'acc-cash',
          'fee': 0,
          'note': 'home expenses',
          'occurredAt': '2026-12-19T10:00:00.000Z',
        },
      );

      await tester.pumpWidget(
        testApp(
          Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => showRecordSheet(context, pending: draft),
                  child: const Text('edit waiting transfer'),
                ),
              ),
            ),
          ),
          overrides: [
            financeRepositoryProvider.overrideWithValue(FakeFinance()),
            secureStoreProvider.overrideWithValue(MemorySecureStore()),
          ],
        ),
      );
      await tester.tap(find.text('edit waiting transfer'));
      await tester.pumpAndSettle();

      expect(find.byType(TransferScreen), findsOneWidget);
      expect(find.text('حساب المرتب'), findsOneWidget);
      expect(find.text('كاش'), findsOneWidget);
      expect(
        tester.widget<TextField>(find.byType(TextField).first).controller!.text,
        '123.45',
      );

      await tester.tap(find.text('تفاصيل أكتر'));
      await tester.pumpAndSettle();
      expect(find.text('home expenses'), findsOneWidget);
    },
  );
}
