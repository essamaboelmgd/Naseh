import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/localization/naseh_localizations.dart';

void main() {
  testWidgets('application labels follow the selected language', (
    tester,
  ) async {
    Future<void> show(Locale locale) => tester.pumpWidget(
      MaterialApp(
        locale: locale,
        supportedLocales: const [Locale('ar', 'EG'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: const Scaffold(body: NasehText('الميزانيات')),
      ),
    );

    await show(const Locale('en'));
    await tester.pumpAndSettle();
    expect(find.text('Budgets'), findsOneWidget);
    await show(const Locale('ar', 'EG'));
    await tester.pumpAndSettle();
    expect(find.text('الميزانيات'), findsOneWidget);
  });
}
