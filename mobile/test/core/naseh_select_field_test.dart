import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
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
    expect(find.byIcon(Icons.search), findsNothing);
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
}
