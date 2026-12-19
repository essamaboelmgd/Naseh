import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/capture/data/capture_models.dart';
import 'package:naseh/features/capture/presentation/capture_views.dart';

import '../../helpers.dart';

void main() {
  testWidgets('receipt shows only supplied OCR lines and expands them', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final draft = CaptureDraft(
      id: 'receipt',
      source: CaptureSource.receipt,
      status: CaptureStatus.pending,
      title: 'إيصال',
      amount: 12550,
      currency: 'EGP',
      income: false,
      occurredAt: DateTime(2026, 12, 12),
    );
    await tester.pumpWidget(
      testApp(
        ReceiptReviewView(
          draft: draft,
          onReview: () {},
          onConfirm: () {},
          ocrText: 'السطر الأول\nالسطر الثاني\nالسطر الثالث\nالسطر الرابع',
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('السطر الأول'), findsOneWidget);
    expect(find.text('السطر الرابع'), findsNothing);
    await tester.tap(find.text('الكل (4)'));
    await tester.pumpAndSettle();
    expect(find.text('السطر الرابع'), findsOneWidget);
  });

  testWidgets('voice confirmation is disabled without a transcript', (
    tester,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        VoiceCaptureView(onEnterText: () {}, onCapture: () {}, onCancel: () {}),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byTooltip('إلغاء'), findsOneWidget);
    expect(find.byTooltip('راجع النص'), findsOneWidget);
    expect(find.bySemanticsLabel('مؤشر الصوت غير نشط'), findsOneWidget);
  });

  testWidgets('statement bank chips select a CSV source hint', (tester) async {
    usePhoneScreen(tester);
    String? selected;
    await tester.pumpWidget(
      testApp(
        StatementCaptureView(
          onUpload: () {},
          onBankSelected: (bank) => selected = bank,
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('CIB'));
    expect(selected, 'CIB');
  });
}
