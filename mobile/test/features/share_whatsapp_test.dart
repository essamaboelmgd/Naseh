import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/platform/web_pages.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/debts/presentation/person_screen.dart';
import 'package:naseh/features/debts/presentation/statement_screen.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/settings/data/settings_export.dart';
import 'package:naseh/features/splits/presentation/split_detail_screen.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';

class _RecordingSaver extends ExportFileSaver {
  final files = <TransactionExport>[];

  @override
  Future<bool> save(TransactionExport file) async {
    files.add(file);
    return true;
  }
}

void main() {
  const links = MethodChannel('app.naseh/links');
  final opened = <Uri>[];
  var available = true;

  setUp(() {
    opened.clear();
    available = true;
  });

  void listen(WidgetTester tester) {
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(links, (
      call,
    ) async {
      final arguments = call.arguments as Map<Object?, Object?>;
      opened.add(Uri.parse(arguments['url']! as String));
      return available;
    });
  }

  Future<void> show(
    WidgetTester tester,
    Widget screen, {
    ExportFileSaver saver = const ExportFileSaver(),
  }) async {
    usePhoneScreen(tester);
    listen(tester);
    await tester.pumpWidget(
      testApp(
        screen,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(FakeFinance()),
          exportFileSaverProvider.overrideWithValue(saver),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> press(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  testWidgets('keeps only digits of the phone and encodes the text', (
    tester,
  ) async {
    listen(tester);

    await openWhatsApp('أهلًا & شكرًا', phone: '+20 101 234 5678');

    expect(opened.single.host, 'wa.me');
    expect(opened.single.path, '/201012345678');
    expect(opened.single.queryParameters['text'], 'أهلًا & شكرًا');
  });

  testWidgets('the reminder names the person and what they owe', (
    tester,
  ) async {
    await show(tester, const PersonScreen(id: 'per-ali'));

    await press(tester, find.byTooltip('فكّره'));

    final text = opened.single.queryParameters['text']!;
    expect(text, startsWith('أهلًا علي، فكّرك بـ '));
    expect(text, contains('ج.م'));
  });

  testWidgets('says so when WhatsApp cannot be opened', (tester) async {
    await show(tester, const PersonScreen(id: 'per-ali'));
    available = false;

    await press(tester, find.byTooltip('فكّره'));

    expect(find.text('مقدرناش نفتح واتساب. جرّب تاني.'), findsOneWidget);
  });

  testWidgets('the statement is sent as text', (tester) async {
    await show(tester, const StatementScreen(id: 'per-ali'));

    await press(tester, find.text('ابعته على واتساب'));

    final text = opened.single.queryParameters['text']!;
    expect(text, startsWith('كشف حساب · علي'));
    expect(text, contains('الصافي: علي عليه'));
  });

  testWidgets('the statement is saved as an image', (tester) async {
    final saver = _RecordingSaver();
    await show(tester, const StatementScreen(id: 'per-ali'), saver: saver);
    await tester.ensureVisible(find.text('احفظه صورة'));
    await tester.pumpAndSettle();

    await tester.runAsync(() async {
      await tester.tap(find.text('احفظه صورة'));
      await Future<void>.delayed(const Duration(seconds: 1));
    });
    await tester.pumpAndSettle();

    expect(saver.files.single.fileName, 'naseh-statement.png');
    expect(saver.files.single.bytes.take(4), [0x89, 0x50, 0x4E, 0x47]);
    expect(find.text('الصورة اتحفظت.'), findsOneWidget);
  });

  testWidgets('a split shares its public link', (tester) async {
    await show(tester, const SplitDetailScreen(id: 'split-1'));

    await press(tester, find.text('ابعت للكل على واتساب'));

    expect(opened.single.queryParameters['text'], contains('/s/'));
  });
}
