import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart' show Json;
import 'package:naseh/features/capture/data/capture_models.dart';
import 'package:naseh/features/capture/data/capture_repository.dart';
import 'package:naseh/features/capture/presentation/capture_editor.dart';
import 'package:naseh/features/capture/presentation/statement_entry.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class FakeCapture extends Fake implements CaptureRepository {
  final staged = <Json>[];
  final confirmed = <CaptureEdit>[];
  final draft = CaptureDraft(
    id: 'capture-1',
    source: CaptureSource.receipt,
    status: CaptureStatus.pending,
    title: 'إيصال اختبار',
    amount: 12550,
    currency: 'EGP',
    income: false,
    occurredAt: DateTime(2026, 12, 10),
    accountId: 'acc-1',
  );

  @override
  Future<({List<CaptureDraft> items, int duplicates})> stage(Json item) async {
    staged.add(item);
    return (items: [draft], duplicates: 0);
  }

  @override
  Future<CaptureDraft> confirm(String id, CaptureEdit edit) async {
    confirmed.add(edit);
    return draft;
  }
}

void main() {
  test('CSV header handles quoted commas and rejects incomplete quotes', () {
    expect(csvHeader('"Date","Merchant, name",Amount\n2026-12-10,Shop,12'), [
      'Date',
      'Merchant, name',
      'Amount',
    ]);
    expect(csvHeader('"Date,Amount'), isEmpty);
  });

  testWidgets('staging requires consent and never confirms a transaction', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final repo = FakeCapture();
    await tester.pumpWidget(
      testApp(
        const CaptureEditor(source: CaptureSource.receipt),
        overrides: [
          captureRepositoryProvider.overrideWithValue(repo),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).at(1), '١٢٥٫٥٠');
    await tester.tap(find.text('الحساب'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('حساب المرتب').last);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('أرسل للمراجعة'));
    await tester.tap(find.text('أرسل للمراجعة'));
    await tester.pumpAndSettle();
    expect(repo.staged, isEmpty);
    await tester.ensureVisible(
      find.text('أوافق على إرسال البيانات المكتوبة للمراجعة'),
    );
    await tester.tap(find.text('أوافق على إرسال البيانات المكتوبة للمراجعة'));
    await tester.ensureVisible(find.text('أرسل للمراجعة'));
    await tester.tap(find.text('أرسل للمراجعة'));
    await tester.pumpAndSettle();
    expect(repo.staged.single['amount'], 12550);
    expect(repo.confirmed, isEmpty);
  });

  testWidgets('review needs a category and only confirms on explicit save', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final repo = FakeCapture();
    await tester.pumpWidget(
      testApp(
        CaptureEditor(source: CaptureSource.receipt, draft: repo.draft),
        overrides: [
          captureRepositoryProvider.overrideWithValue(repo),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    expect(repo.confirmed, isEmpty);
    await tester.tap(find.text('سجّل العملية'));
    await tester.pumpAndSettle();
    expect(repo.confirmed, isEmpty);
    await tester.ensureVisible(find.text('الفئة'));
    await tester.tap(find.text('الفئة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('أكل وشرب').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('سجّل العملية'));
    await tester.pumpAndSettle();
    expect(repo.confirmed.single.toConfirmJson()['categoryId'], 'cat-food');
    expect(repo.confirmed.single.toConfirmJson()['amount'], 12550);
  });
}
