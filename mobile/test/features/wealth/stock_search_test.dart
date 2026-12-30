import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/finance/data/wealth_models.dart';
import 'package:naseh/features/wealth/application/symbol_search.dart';
import 'package:naseh/features/wealth/presentation/stock_search_field.dart';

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
    expect(find(''), isEmpty);
  });

  testWidgets('picking a match closes the list and shows the last close', (
    tester,
  ) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StockSearchField(
            controller: controller,
            quotes: shares,
            onPicked: (quote) => controller.text = quote.symbol,
          ),
        ),
      ),
    );
    await tester.enterText(find.byType(TextField), 'طلعت');
    await tester.pump();
    await tester.tap(find.text('TMGH'));
    await tester.pump();

    expect(controller.text, 'TMGH');
    expect(find.text('طلعت مصطفى'), findsNothing);
    expect(find.textContaining('86.24'), findsOneWidget);
  });
}
