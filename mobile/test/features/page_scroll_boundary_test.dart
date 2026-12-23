import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/features/home/presentation/home_shell.dart';

import '../helpers.dart';

void main() {
  testWidgets(
    'a pushed page starts at zero while the previous page keeps its offset',
    (tester) async {
      usePhoneScreen(tester);
      final navigator = GlobalKey<NavigatorState>();
      Widget page(String key) => Scaffold(
        body: ListView(
          key: ValueKey(key),
          children: [
            for (var i = 0; i < 40; i++)
              SizedBox(height: 60, child: Text('$key $i')),
          ],
        ),
      );
      await tester.pumpWidget(
        testApp(
          PageScrollBoundary(
            child: Navigator(
              key: navigator,
              onGenerateRoute: (_) =>
                  MaterialPageRoute<void>(builder: (_) => page('first')),
            ),
          ),
        ),
      );
      await tester.drag(
        find.byKey(const ValueKey('first')),
        const Offset(0, -600),
      );
      await tester.pumpAndSettle();
      final first = tester.state<ScrollableState>(
        find.descendant(
          of: find.byKey(const ValueKey('first')),
          matching: find.byType(Scrollable),
        ),
      );
      expect(first.position.pixels, greaterThan(0));
      navigator.currentState!.push(
        MaterialPageRoute<void>(builder: (_) => page('second')),
      );
      await tester.pumpAndSettle();
      final second = tester.state<ScrollableState>(
        find.descendant(
          of: find.byKey(const ValueKey('second')),
          matching: find.byType(Scrollable),
        ),
      );
      expect(second.position.pixels, 0);
      navigator.currentState!.pop();
      await tester.pumpAndSettle();
      expect(first.position.pixels, greaterThan(0));
    },
  );

  testWidgets('opening a retained tab resets only the visible page', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final first = ScrollController();
    final second = ScrollController();
    addTearDown(first.dispose);
    addTearDown(second.dispose);
    var active = 0;
    late StateSetter setActive;
    late BuildContext shellContext;
    Widget shell() => Builder(
      builder: (context) {
        shellContext = context;
        return Stack(
          children: [
            Offstage(
              offstage: active != 0,
              child: ListView(
                controller: first,
                children: [
                  for (var i = 0; i < 40; i++) const SizedBox(height: 60),
                ],
              ),
            ),
            Offstage(
              offstage: active != 1,
              child: ListView(
                controller: second,
                children: [
                  for (var i = 0; i < 40; i++) const SizedBox(height: 60),
                ],
              ),
            ),
          ],
        );
      },
    );
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) {
              setActive = setState;
              return shell();
            },
          ),
        ),
      ),
    );
    first.jumpTo(500);
    setActive(() => active = 1);
    await tester.pump();
    second.jumpTo(500);
    resetVisiblePageScroll(shellContext);
    expect(second.offset, 0);
    expect(first.offset, 500);
  });
}
