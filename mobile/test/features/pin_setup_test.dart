import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/lock/presentation/pin_setup_screen.dart';

import '../helpers.dart';

void main() {
  testWidgets('starts over when the two PINs do not match', (tester) async {
    await tester.pumpWidget(testApp(const PinSetupScreen()));

    for (final digit in '123456'.split('')) {
      await tester.tap(find.text(digit));
      await tester.pump();
    }
    expect(find.text('اكتبه تاني للتأكيد'), findsOneWidget);

    for (final digit in '654321'.split('')) {
      await tester.tap(find.text(digit));
      await tester.pump();
    }
    expect(find.text('الرقمين مش زي بعض. ابدأ من الأول.'), findsOneWidget);
    expect(find.text('اعمل رمز سري'), findsOneWidget);
  });
}
