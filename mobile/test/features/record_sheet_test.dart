import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';
import 'package:naseh/features/record/presentation/transfer_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../outbox_fixtures.dart';

class _SlowFinance extends FakeFinance {
  final ready = Completer<void>();

  @override
  Future<AccountList> accounts({bool includeArchived = false}) async {
    await ready.future;
    return super.accounts(includeArchived: includeArchived);
  }

  @override
  Future<List<Category>> categories() async {
    await ready.future;
    return super.categories();
  }
}

void main() {
  late FakeFinance fake;

  testWidgets('record sheet opens before accounts and categories arrive', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final slow = _SlowFinance();
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showRecordSheet(context),
              child: const Text('افتح'),
            ),
          ),
        ),
        overrides: [financeRepositoryProvider.overrideWithValue(slow)],
      ),
    );
    await tester.tap(find.text('افتح'));
    await tester.pump();
    expect(find.byType(RecordSheet), findsOneWidget);
    expect(find.text('سجّل عملية'), findsOneWidget);
    slow.ready.complete();
    await tester.pumpAndSettle();
    expect(find.text('أكل وشرب'), findsOneWidget);
  });

  Future<void> openSheet(WidgetTester tester) async {
    usePhoneScreen(tester);
    fake = FakeFinance();
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () => showRecordSheet(context),
                child: const Text('افتح'),
              ),
            ),
          ),
        ),
        overrides: [
          financeRepositoryProvider.overrideWithValue(fake),
          ...outboxOverrides(sync: FakeDraftSync(fake.created)),
        ],
      ),
    );
    await restoreSession(tester);
    await tester.tap(find.text('افتح'));
    await tester.pumpAndSettle();
  }

  testWidgets('an empty amount and no category show errors', (tester) async {
    await openSheet(tester);

    await tester.tap(find.textContaining('سجّل').last);
    await tester.pumpAndSettle();

    expect(find.text('اكتب مبلغ أكبر من صفر.'), findsOneWidget);
    expect(find.text('اختار فئة.'), findsOneWidget);
    expect(fake.created, isEmpty);
  });

  testWidgets('an amount in Arabic digits is accepted and sent in piastres', (
    tester,
  ) async {
    await openSheet(tester);

    await tester.enterText(find.byType(TextField).first, '١٨٥');
    await tester.tap(find.text('أكل وشرب'));
    await tester.pump();
    await tester.tap(find.textContaining('سجّل').last);
    await tester.pumpAndSettle();

    expect(find.text('اكتب مبلغ أكبر من صفر.'), findsNothing);
    expect(fake.created, hasLength(1));
    expect(fake.created.single['amount'], 18500);
    expect(fake.created.single['categoryId'], 'cat-food');
    expect(fake.created.single['accountId'], 'acc-1');
    expect(find.text('اتسجّلت العملية.'), findsOneWidget);
  });

  testWidgets('switching to income swaps the category chips', (tester) async {
    await openSheet(tester);

    expect(find.text('أكل وشرب'), findsOneWidget);
    expect(find.text('مرتب'), findsNothing);

    await tester.tap(find.text('دخل'));
    await tester.pumpAndSettle();

    expect(find.text('مرتب'), findsOneWidget);
    expect(find.text('أكل وشرب'), findsNothing);
  });

  testWidgets('switching to a transfer opens the transfer screen', (
    tester,
  ) async {
    await openSheet(tester);

    await tester.tap(find.text('تحويل'));
    await tester.pumpAndSettle();

    expect(find.byType(TransferScreen), findsOneWidget);
    expect(find.text('من'), findsOneWidget);
    expect(find.text('إلى'), findsOneWidget);
  });

  testWidgets('a transfer fills in the fee the server suggests', (
    tester,
  ) async {
    await openSheet(tester);
    await tester.tap(find.text('تحويل'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '50');
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('حوّل'));
    await tester.pumpAndSettle();

    expect(fake.created.single['amount'], 5000);
    expect(fake.created.single['fee'], 500);
  });

  testWidgets('a transfer shows the fee note and what is left after it', (
    tester,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const TransferScreen(),
        overrides: [
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          secureStoreProvider.overrideWithValue(MemorySecureStore()),
        ],
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '100');
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();

    expect(
      find.text('إنستاباي 0.1% بحد أقصى 20 ج.م. حسبناها لوحدنا'),
      findsOneWidget,
    );
    expect(
      find.text('فاضل في حساب المرتب بعد التحويل 9,600 ج.م'),
      findsOneWidget,
    );
  });

  testWidgets('a transfer asks for the destination account', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const TransferScreen(),
        overrides: [
          financeRepositoryProvider.overrideWithValue(
            FakeFinance(accounts: [accountJson()]),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '50');
    await tester.tap(find.textContaining('حوّل'));
    await tester.pumpAndSettle();

    expect(find.text('اختار الحساب اللي هتحوّل له.'), findsOneWidget);
  });
}
