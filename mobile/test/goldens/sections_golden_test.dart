@Tags(['golden'])
library;

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import '../app_harness.dart';

/// The sections hub and the pages it leads to, on the real router so the back
/// buttons and the bottom bar show.
/// Regenerate with `flutter test --update-goldens --tags golden`.
void main() {
  Future<void> expectGolden(String name) => expectLater(
    find.byType(MaterialApp),
    matchesGoldenFile('sections_$name.png'),
  );

  for (final dark in [false, true]) {
    final mode = dark ? 'dark' : 'light';
    testWidgets('hub $mode', (tester) async {
      await pumpRealApp(
        tester,
        at: '/planning',
        dark: dark,
        size: const Size(390, 1180),
      );
      await expectGolden('hub_$mode');
    });
  }

  testWidgets('hub in English', (tester) async {
    await pumpRealApp(
      tester,
      at: '/planning',
      english: true,
      size: const Size(390, 1180),
    );
    await expectGolden('hub_english');
  });

  testWidgets('hub on a small phone with large text', (tester) async {
    await pumpRealApp(
      tester,
      at: '/planning',
      size: const Size(320, 1900),
      textScale: 1.3,
    );
    await expectGolden('hub_small_large_text');
  });

  for (final (name, query) in [('search', 'دهب'), ('search_empty', 'كوشري')]) {
    testWidgets('hub $name', (tester) async {
      await pumpRealApp(tester, at: '/planning');
      await tester.enterText(find.byType(TextField), query);
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      await expectGolden(name);
    });
  }

  for (final (name, at) in [
    ('plan', '/planning/plan'),
    ('net_worth', '/planning/net-worth'),
    ('budgets', '/planning/budgets'),
  ]) {
    testWidgets('$name with its way back', (tester) async {
      await pumpRealApp(tester, at: at);
      await expectGolden(name);
    });
  }
}
