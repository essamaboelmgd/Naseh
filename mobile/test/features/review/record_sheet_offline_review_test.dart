import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/network/connection_state.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/offline/data/transaction_drafts.dart';
import 'package:naseh/features/record/presentation/record_sheet.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';
import '../../outbox_fixtures.dart';

const _refused = ApiException(400, 'VALIDATION_FAILED', {'reason': 'ARCHIVED'});

void main() {
  Future<ProviderContainer> openSheet(
    WidgetTester tester, {
    required MemorySecureStore store,
    required FakeDraftSync sync,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        Builder(
          builder: (context) => Scaffold(
            body: Center(
              child: TextButton(
                onPressed: () => showRecordSheet(context),
                child: const Text('open record'),
              ),
            ),
          ),
        ),
        overrides: [
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          ...outboxOverrides(sync: sync, store: store),
        ],
      ),
    );
    await restoreSession(tester);
    await tester.tap(find.text('open record'));
    await tester.pumpAndSettle();
    return ProviderScope.containerOf(tester.element(find.byType(RecordSheet)));
  }

  testWidgets('an expense is saved on the phone without a connection', (
    tester,
  ) async {
    final store = MemorySecureStore();
    final sync = FakeDraftSync();
    final container = await openSheet(tester, store: store, sync: sync);
    container.read(connectionProvider.notifier).offline();
    await tester.pump();

    await tester.enterText(find.byType(TextField).first, '42.75');
    await tester.tap(find.text('أكل وشرب'));
    await tester.pump();
    await tester.tap(find.textContaining('سجّل').last);
    await tester.pumpAndSettle();

    final saved = await container
        .read(transactionDraftStoreProvider)
        .list('user-1');
    expect(saved, hasLength(1));
    expect(saved.single.transaction['amount'], 4275);
    expect(sync.attempts, isEmpty);
    expect(
      find.text('اتحفظت على موبايلك وهتترفع أول ما النت يرجع.'),
      findsOneWidget,
    );
  });

  testWidgets('a server refusal leaves the typed amount and note in the form', (
    tester,
  ) async {
    final store = MemorySecureStore();
    final container = await openSheet(
      tester,
      store: store,
      sync: FakeDraftSync([], [_refused]),
    );

    await tester.enterText(find.byType(TextField).first, '42.75');
    await tester.tap(find.text('أكل وشرب'));
    await tester.pump();
    await tester.enterText(find.byType(TextField).at(1), 'weekly groceries');
    await tester.tap(find.textContaining('سجّل').last);
    await tester.pumpAndSettle();

    expect(find.byType(RecordSheet), findsOneWidget);
    expect(find.text('الحساب أو الفئة دي مؤرشفة.'), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byType(TextField).first).controller!.text,
      '42.75',
    );
    expect(
      tester.widget<TextField>(find.byType(TextField).at(1)).controller!.text,
      'weekly groceries',
    );
    expect(
      await container.read(transactionDraftStoreProvider).list('user-1'),
      isEmpty,
    );
  });
}
