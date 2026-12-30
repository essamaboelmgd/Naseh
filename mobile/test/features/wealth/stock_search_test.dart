import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/icons/lucide_icon.dart';
import 'package:naseh/features/finance/application/wealth_providers.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/wealth/application/symbol_search.dart';
import 'package:naseh/features/wealth/presentation/stock_search_field.dart';

import '../../helpers.dart';

PriceQuote share(String symbol, String name, int price) => PriceQuote(
  kind: PriceKind.stock,
  symbol: symbol,
  name: name,
  price: price,
  stale: false,
  asOf: DateTime(2026, 12, 30, 14, 30),
);

final shares = [
  share('COMI', 'البنك التجاري الدولي', 12742),
  share('ORAS', 'اوراسكوم كونستراكشون', 72866),
  share('TMGH', 'طلعت مصطفى', 8624),
];

void main() {
  test('finds a share by symbol, name and another spelling', () {
    List<String> find(String typed) => [
      for (final quote in searchQuotes(shares, typed)) quote.symbol,
    ];
    expect(find('com'), ['COMI']);
    expect(find('التجاري'), ['COMI']);
    expect(find('أوراسكوم'), ['ORAS']);
  });

  test('lists every share by name when nothing is typed', () {
    final many = [
      for (var i = 0; i < 8; i++) share('S$i', 'Share ${8 - i}', 100),
    ];
    expect(searchQuotes(many, '').map((quote) => quote.symbol), [
      for (var i = 7; i >= 0; i--) 'S$i',
    ]);
    expect(searchQuotes(many, 'share'), hasLength(8));
  });

  test('marks the typed part of a name as written', () {
    expect(matchRange('أوراسكوم', 'اوراس'), (start: 0, end: 5));
    expect(matchRange('البَنك', 'بنك'), (start: 2, end: 6));
    expect(matchRange('COMI', 'xyz'), isNull);
  });

  late TextEditingController controller;
  late List<PriceQuote?> picks;

  Future<void> pumpField(
    WidgetTester tester, {
    required Future<List<PriceQuote>> Function() prices,
    String symbol = '',
    bool dark = false,
    double textScale = 1,
  }) async {
    controller = TextEditingController(text: symbol);
    picks = [];
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      testApp(
        dark: dark,
        overrides: [
          priceQuotesProvider(PriceKind.stock).overrideWith((ref) => prices()),
        ],
        Builder(
          builder: (context) => Scaffold(
            body: StockSearchField(controller: controller, onPicked: picks.add),
          ),
        ),
      ),
    );
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pump();
  }

  Future<void> open(WidgetTester tester) async {
    await tester.tap(find.byType(InkWell).first);
    await tester.pumpAndSettle();
  }

  testWidgets('opens the whole list, searches and picks a share', (
    tester,
  ) async {
    await pumpField(tester, prices: () async => shares);
    await open(tester);

    for (final quote in shares) {
      expect(find.text(quote.symbol), findsOneWidget);
    }
    await tester.enterText(find.byType(TextField), 'طلعت');
    await tester.pumpAndSettle();
    expect(find.text('COMI'), findsNothing);
    await tester.tap(find.text('TMGH'));
    await tester.pumpAndSettle();

    expect(controller.text, 'TMGH');
    expect(picks.single?.symbol, 'TMGH');
    expect(find.byType(TextField), findsNothing);
    expect(find.text('طلعت مصطفى (TMGH)'), findsOneWidget);
    expect(find.textContaining('86.24'), findsOneWidget);
  });

  testWidgets('shows the current share and checks it in the list', (
    tester,
  ) async {
    await pumpField(tester, prices: () async => shares, symbol: 'ORAS');
    expect(find.text('اوراسكوم كونستراكشون (ORAS)'), findsOneWidget);
    await open(tester);
    expect(
      find.byWidgetPredicate(
        (widget) => widget is LucideIcon && widget.icon == Lucide.check,
      ),
      findsOneWidget,
    );
  });

  testWidgets('takes a symbol that is not listed', (tester) async {
    await pumpField(tester, prices: () async => shares);
    await open(tester);
    await tester.enterText(find.byType(TextField), 'xyz');
    await tester.pumpAndSettle();
    expect(find.text('مفيش نتايج.'), findsOneWidget);
    await tester.tap(find.text('استخدم الرمز «XYZ»'));
    await tester.pumpAndSettle();
    expect(controller.text, 'XYZ');
    expect(picks, [null]);
    expect(find.text('XYZ'), findsOneWidget);
  });

  testWidgets('says prices have not arrived and still takes a symbol', (
    tester,
  ) async {
    await pumpField(tester, prices: () async => const []);
    await open(tester);
    expect(find.textContaining('الأسعار لسه ما وصلتش'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'abuk');
    await tester.pumpAndSettle();
    await tester.tap(find.text('استخدم الرمز «ABUK»'));
    await tester.pumpAndSettle();
    expect(controller.text, 'ABUK');
  });

  testWidgets('shows loading, then a failure that can be retried', (
    tester,
  ) async {
    var reply = Completer<List<PriceQuote>>();
    await pumpField(tester, prices: () => reply.future);
    await tester.tap(find.byType(InkWell).first);
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    reply.completeError(Exception('offline'));
    await tester.pumpAndSettle();
    expect(find.text('معرفناش نجيب الأسعار.'), findsOneWidget);

    reply = Completer()..complete(shares);
    await tester.tap(find.text('حاول تاني'));
    await tester.pumpAndSettle();
    expect(find.text('TMGH'), findsOneWidget);
  });

  testWidgets('fits large text in the dark theme', (tester) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await pumpField(
      tester,
      prices: () async => shares,
      symbol: 'COMI',
      dark: true,
      textScale: 2,
    );
    await tester.pump();
    await open(tester);
    await tester.enterText(find.byType(TextField), 'ا');
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'zzz');
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
