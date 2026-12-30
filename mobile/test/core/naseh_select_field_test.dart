import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/naseh_icon_button.dart';
import 'package:naseh/core/widgets/naseh_select_field.dart';
import 'package:naseh/core/icons/lucide_icon.dart';

import '../helpers.dart';

void main() {
  testWidgets('opens a compact sheet, marks and selects the current choice', (
    tester,
  ) async {
    String? selected = 'a';
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) => NasehSelectField<String>(
              initialValue: selected,
              decoration: const InputDecoration(labelText: 'Choice'),
              items: const [
                DropdownMenuItem(value: 'a', child: Text('Alpha')),
                DropdownMenuItem(value: 'b', child: Text('Beta')),
              ],
              onChanged: (value) => setState(() => selected = value),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.byType(NasehSelectField<String>));
    await tester.pumpAndSettle();
    expect(find.byType(Scrollable), findsOneWidget);
    expect(find.byType(TextField), findsNothing);
    expect(
      find.byWidgetPredicate(
        (widget) => widget is LucideIcon && widget.icon == Lucide.check,
      ),
      findsOneWidget,
    );
    expect(find.byType(NasehSelectField<String>), findsOneWidget);
    await tester.tap(find.text('Beta').last);
    await tester.pumpAndSettle();
    expect(selected, 'b');
    await tester.tap(find.byType(NasehSelectField<String>));
    await tester.pumpAndSettle();
    expect(
      find.byWidgetPredicate(
        (widget) => widget is LucideIcon && widget.icon == Lucide.check,
      ),
      findsOneWidget,
    );
    expect(find.text('Beta'), findsWidgets);
  });

  testWidgets('search appears above eight choices and filters rows', (
    tester,
  ) async {
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: NasehSelectField<int>(
            initialValue: 0,
            items: [
              for (var i = 0; i < 9; i++)
                DropdownMenuItem(value: i, child: Text('Choice $i')),
            ],
            onChanged: (_) {},
          ),
        ),
      ),
    );
    await tester.tap(find.byType(NasehSelectField<int>));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Choice 8');
    await tester.pumpAndSettle();
    expect(find.text('Choice 8'), findsWidgets);
    expect(find.text('Choice 3'), findsNothing);
  });

  Widget field({int count = 30, int selected = 25}) => Scaffold(
    body: NasehSelectField<int>(
      initialValue: selected,
      title: 'Day',
      items: [
        for (var i = 0; i < count; i++)
          DropdownMenuItem(value: i, child: Text('Choice number $i')),
      ],
      onChanged: (_) {},
    ),
  );

  testWidgets('says when nothing matches and closes from the header', (
    tester,
  ) async {
    await tester.pumpWidget(testApp(field()));
    await tester.tap(find.byType(NasehSelectField<int>));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'zzz');
    await tester.pumpAndSettle();
    expect(find.text('مفيش نتايج'), findsOneWidget);
    await tester.tap(find.byType(NasehIconButton));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsNothing);
  });

  testWidgets('scrolls to the choice and fits large text in the dark', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpWidget(testApp(field(), dark: true));
    await tester.tap(find.byType(NasehSelectField<int>));
    await tester.pumpAndSettle();

    final row = find
        .widgetWithText(SelectRow, 'Choice number 25')
        .hitTestable();
    expect(row, findsOneWidget);
    expect(tester.getSize(row).height, greaterThanOrEqualTo(52));
    expect(tester.takeException(), isNull);
  });

  testWidgets('search reads Arabic letter variants alike', (tester) async {
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: NasehSelectField<int>(
            items: [
              for (var i = 0; i < 9; i++)
                DropdownMenuItem(value: i, child: Text('حساب $i')),
              const DropdownMenuItem(value: 9, child: Text('أسرة المدينة')),
            ],
            onChanged: (_) {},
          ),
        ),
      ),
    );
    await tester.tap(find.byType(NasehSelectField<int>));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'اسره');
    await tester.pumpAndSettle();
    expect(find.text('أسرة المدينة'), findsOneWidget);
    expect(find.text('حساب 1'), findsNothing);
  });

  testWidgets('a choice sheet checks the current one and returns the tap', (
    tester,
  ) async {
    String? picked;
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () async => picked = await showChoiceSheet<String>(
                context,
                title: 'Theme',
                selected: 'a',
                choices: const [
                  (value: 'a', title: 'Alpha', subtitle: null),
                  (value: 'b', title: 'Beta', subtitle: 'Second'),
                ],
              ),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(
      find.byWidgetPredicate(
        (widget) => widget is LucideIcon && widget.icon == Lucide.check,
      ),
      findsOneWidget,
    );
    await tester.tap(find.text('Beta'));
    await tester.pumpAndSettle();
    expect(picked, 'b');
  });

  testWidgets('the last choice stays above the system bar', (tester) async {
    usePhoneScreen(tester);
    tester.view.viewPadding = const FakeViewPadding(bottom: 96);
    tester.view.padding = const FakeViewPadding(bottom: 96);
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: NasehSelectField<int>(
            items: [
              for (var i = 0; i < 30; i++)
                DropdownMenuItem(value: i, child: Text('choice $i')),
            ],
            onChanged: (_) {},
          ),
        ),
      ),
    );
    await tester.tap(find.byType(NasehSelectField<int>));
    await tester.pumpAndSettle();
    await tester.drag(
      find.byType(SingleChildScrollView),
      const Offset(0, -3000),
    );
    await tester.pumpAndSettle();

    final screen = tester.view.physicalSize.height / 2;
    expect(
      tester.getBottomLeft(find.text('choice 29')).dy,
      lessThanOrEqualTo(screen - 48),
    );
  });
}
