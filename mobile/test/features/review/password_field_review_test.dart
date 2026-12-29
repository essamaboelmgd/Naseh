import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/password_field.dart';

import '../../helpers.dart';

void main() {
  testWidgets('password starts hidden and the spoken button label follows it', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final controller = TextEditingController();
    addTearDown(controller.dispose);

    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: Padding(
            padding: const EdgeInsets.all(20),
            child: PasswordField(controller: controller),
          ),
        ),
      ),
    );
    await tester.enterText(find.byType(TextField), 'secret phrase');
    await tester.pump();

    expect(
      tester.widget<TextField>(find.byType(TextField)).obscureText,
      isTrue,
    );
    expect(find.byTooltip('اظهر كلمة المرور'), findsOneWidget);
    await tester.tap(find.byTooltip('اظهر كلمة المرور'));
    await tester.pump();

    expect(
      tester.widget<TextField>(find.byType(TextField)).obscureText,
      isFalse,
    );
    expect(find.byTooltip('اخفي كلمة المرور'), findsOneWidget);
    await tester.tap(find.byTooltip('اخفي كلمة المرور'));
    await tester.pump();

    expect(
      tester.widget<TextField>(find.byType(TextField)).obscureText,
      isTrue,
    );
  });
}
