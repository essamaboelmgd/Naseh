import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/code_input.dart';

import '../../helpers.dart';

void main() {
  testWidgets('a new code can be entered after a rejected code is cleared', (
    tester,
  ) async {
    final controller = TextEditingController();
    addTearDown(controller.dispose);
    final completed = <String>[];

    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: CodeInput(controller: controller, onCompleted: completed.add),
        ),
      ),
    );

    await tester.enterText(find.byKey(const Key('code-input')), '000000');
    await tester.pump();
    controller.clear();
    await tester.pump();
    await tester.enterText(find.byKey(const Key('code-input')), '654321');
    await tester.pumpAndSettle();

    expect(completed, ['000000', '654321']);
    expect(controller.text, '654321');
  });
}
