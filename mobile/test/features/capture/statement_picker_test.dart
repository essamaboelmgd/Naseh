import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show Scrollable;
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/format/format.dart';
import 'package:naseh/core/network/api_client.dart' show Json;
import 'package:naseh/features/capture/data/capture_models.dart';
import 'package:naseh/features/capture/data/capture_repository.dart';
import 'package:naseh/features/capture/presentation/statement_entry.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class FakeStatementCapture extends Fake implements CaptureRepository {
  final requests = <({String format, String base64})>[];
  int imports = 0;

  @override
  Future<StatementExtraction> extractStatement({
    required String format,
    required String base64,
  }) async {
    requests.add((format: format, base64: base64));
    return format == 'PDF'
        ? const StatementExtraction(text: 'Date Amount')
        : const StatementExtraction(
            rows: [
              ['Date', 'Amount'],
              ['2026-12-10', '12.50'],
            ],
          );
  }

  @override
  Future<({List<CaptureDraft> items, int duplicates})> statement(
    Json body,
  ) async {
    imports++;
    return (items: <CaptureDraft>[], duplicates: 0);
  }
}

void main() {
  const channel = MethodChannel('app.naseh/capture');

  testWidgets('picking CSV keeps it local and exposes column mapping', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'pickStatement');
      return {
        'name': 'bank.csv',
        'format': 'CSV',
        'bytes': Uint8List.fromList(
          utf8.encode('Date,Amount\n2026-12-10,12.50'),
        ),
      };
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await tester.pumpWidget(
      testApp(
        const StatementEntry(),
        overrides: [financeRepositoryProvider.overrideWithValue(FakeFinance())],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('اختار ملف كشف الحساب'));
    await tester.pumpAndSettle();
    expect(find.text(joinDetails(['bank.csv', 'CSV'])), findsOneWidget);
    expect(find.text('عمود المبلغ'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('أوافق على إرسال CSV للمراجعة'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('أوافق على إرسال CSV للمراجعة'), findsOneWidget);
    await tester.ensureVisible(find.text('إزالة'));
    await tester.tap(find.text('إزالة'));
    await tester.pumpAndSettle();
    expect(find.text(joinDetails(['bank.csv', 'CSV'])), findsNothing);
  });

  testWidgets('rejects oversized picker results', (tester) async {
    usePhoneScreen(tester);
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(
      channel,
      (call) async => {
        'name': 'bank.pdf',
        'format': 'PDF',
        'bytes': Uint8List(maxStatementFileBytes + 1),
      },
    );
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await tester.pumpWidget(
      testApp(
        const StatementEntry(),
        overrides: [financeRepositoryProvider.overrideWithValue(FakeFinance())],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('اختار ملف كشف الحساب'));
    await tester.pumpAndSettle();
    expect(find.textContaining('تعذر اختيار الملف'), findsOneWidget);
    expect(find.text(joinDetails(['bank.pdf', 'PDF'])), findsNothing);
  });

  testWidgets('accepts and extracts a document at the 4 MiB limit', (
    tester,
  ) async {
    expect(maxStatementFileBytes, 4194304);
    usePhoneScreen(tester);
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(
      channel,
      (_) async => {
        'name': 'bank.pdf',
        'format': 'PDF',
        'bytes': Uint8List(maxStatementFileBytes),
      },
    );
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    final repo = FakeStatementCapture();
    await tester.pumpWidget(
      testApp(
        const StatementEntry(),
        overrides: [
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          captureRepositoryProvider.overrideWithValue(repo),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('اختار ملف كشف الحساب'));
    await tester.pumpAndSettle();
    expect(find.text(joinDetails(['bank.pdf', 'PDF'])), findsOneWidget);
    expect(repo.requests, isEmpty);
    await tester.ensureVisible(
      find.text('أوافق على إرسال الملف لاستخراج البيانات'),
    );
    await tester.tap(find.text('أوافق على إرسال الملف لاستخراج البيانات'));
    await tester.ensureVisible(find.text('استخرج بيانات الملف'));
    await tester.tap(find.text('استخرج بيانات الملف'));
    await tester.pumpAndSettle();
    expect(
      base64Decode(repo.requests.single.base64).length,
      maxStatementFileBytes,
    );
    expect(repo.imports, 0);
  });

  for (final format in ['PDF', 'XLSX']) {
    testWidgets(
      '$format extraction requires consent and never stages automatically',
      (tester) async {
        usePhoneScreen(tester);
        final messenger =
            TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
        messenger.setMockMethodCallHandler(
          channel,
          (_) async => {
            'name': 'bank.${format.toLowerCase()}',
            'format': format,
            'bytes': Uint8List.fromList([1, 2, 3]),
          },
        );
        addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
        final repo = FakeStatementCapture();
        await tester.pumpWidget(
          testApp(
            const StatementEntry(),
            overrides: [
              financeRepositoryProvider.overrideWithValue(FakeFinance()),
              captureRepositoryProvider.overrideWithValue(repo),
            ],
          ),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('اختار ملف كشف الحساب'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('استخرج بيانات الملف'));
        await tester.pumpAndSettle();
        expect(repo.requests, isEmpty);
        await tester.ensureVisible(
          find.text('أوافق على إرسال الملف لاستخراج البيانات'),
        );
        await tester.tap(find.text('أوافق على إرسال الملف لاستخراج البيانات'));
        await tester.ensureVisible(find.text('استخرج بيانات الملف'));
        await tester.tap(find.text('استخرج بيانات الملف'));
        await tester.pumpAndSettle();
        expect(repo.requests.single, (format: format, base64: 'AQID'));
        expect(repo.imports, 0);
        expect(
          find.text(format == 'PDF' ? 'النص المستخرج من PDF' : 'عمود المبلغ'),
          findsOneWidget,
        );
      },
    );
  }
}
