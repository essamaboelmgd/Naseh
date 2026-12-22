@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/capture/data/capture_models.dart';
import 'package:naseh/features/capture/presentation/capture_flow.dart';
import 'package:naseh/features/capture/presentation/capture_views.dart';
import 'package:naseh/features/finance/data/finance_models.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

void main() {
  CaptureDraft sample(CaptureSource source, String title, int amount) =>
      CaptureDraft(
        id: title,
        source: source,
        status: CaptureStatus.pending,
        title: title,
        amount: amount,
        currency: 'EGP',
        income: false,
        occurredAt: DateTime(2026, 12, 12, 19, 42),
      );
  final voice = sample(CaptureSource.voice, 'غدا مع ناس الشغل', 20000);
  final receipt = sample(CaptureSource.receipt, 'كارفور · سيتي ستارز', 124000);
  final sms = sample(CaptureSource.sms, 'POS MAADI', 64000);
  final categories = [
    Category.fromJson(categoryJson()),
    Category.fromJson(
      categoryJson(id: 'transport', name: 'مواصلات', icon: 'car'),
    ),
    Category.fromJson(
      categoryJson(id: 'bills', name: 'فواتير', icon: 'receipt'),
    ),
    Category.fromJson(categoryJson(id: 'shopping', name: 'تسوق', icon: 'bag')),
  ];

  final screens = <String, Widget>{
    'e2_voice': VoiceCaptureView(
      onEnterText: () {},
      onCapture: () {},
      onCancel: () {},
      transcript:
          'صرفت ميتين على الغدا مع ناس الشغل، وخمسين مواصلات، وحولت لمنى ألف',
      drafts: [
        voice,
        sample(CaptureSource.voice, 'مواصلات', 5000),
        sample(CaptureSource.voice, 'تحويل لمنى', 100000),
      ],
    ),
    'e3_receipt': ReceiptCameraView(onEnterText: () {}, onCapture: () {}),
    'e4_review': ReceiptReviewView(
      draft: receipt,
      onReview: () {},
      onConfirm: () {},
      categories: categories.take(2).toList(),
      categoryId: categories.first.id,
      onCategorySelected: (_) {},
      ocrText:
          'كارفور · سيتي ستارز\nلبن جهينة 1 لتر 48.50\nعيش توست 32.00\nفراخ 1 كيلو 189.00',
    ),
    'e5_sms': SmsReviewView(
      summary: CaptureSummary(
        pending: [sms, sample(CaptureSource.sms, 'تحويل من البنك', 30000)],
      ),
      categories: categories,
      onCategory: (_, _) {},
      onReview: (_) {},
    ),
    'e6_statement': StatementCaptureView(
      onUpload: () {},
      selectedBank: 'CIB',
      importBank: 'CIB',
      summary: CaptureSummary(
        duplicates: 1,
        imported: 1,
        pending: [sample(CaptureSource.statement, 'عملية كشف الحساب', 12550)],
      ),
      onConfirm: () {},
    ),
  };

  for (final entry in screens.entries) {
    testWidgets(entry.key, (tester) async {
      usePhoneScreen(tester);
      const status = FakeViewPadding(top: 86);
      tester.view
        ..padding = status
        ..viewPadding = status;
      final screen = entry.key == 'e3_receipt'
          ? entry.value
          : Navigator(
              onGenerateInitialRoutes: (_, _) => [
                MaterialPageRoute<void>(builder: (_) => const SizedBox()),
                MaterialPageRoute<void>(builder: (_) => entry.value),
              ],
            );
      await tester.pumpWidget(testApp(screen));
      await tester.pumpAndSettle();
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('design_${entry.key}.png'),
      );
    });
  }

  for (final key in ['e2_voice', 'e4_review']) {
    testWidgets('$key in dark mode', (tester) async {
      usePhoneScreen(tester);
      const status = FakeViewPadding(top: 86);
      tester.view
        ..padding = status
        ..viewPadding = status;
      await tester.pumpWidget(
        testApp(
          Navigator(
            onGenerateInitialRoutes: (_, _) => [
              MaterialPageRoute<void>(builder: (_) => const SizedBox()),
              MaterialPageRoute<void>(builder: (_) => screens[key]!),
            ],
          ),
          dark: true,
        ),
      );
      await tester.pumpAndSettle();
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('design_${key}_dark.png'),
      );
    });
  }

  testWidgets('capture hub with its notice in dark mode', (tester) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(testApp(const CaptureHub(), dark: true));
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('design_e0_hub_dark.png'),
    );
  });
}
