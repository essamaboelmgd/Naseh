import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/finance/presentation/localized_field_label.dart';
import 'package:naseh/features/home/presentation/hero_parts.dart';

void main() {
  testWidgets('feature captions follow the locale and dark palette', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('en'),
        supportedLocales: const [Locale('ar', 'EG'), Locale('en')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        theme: AppTheme.light(),
        darkTheme: AppTheme.dark(),
        themeMode: ThemeMode.dark,
        home: Scaffold(
          body: Column(
            children: [
              const LocalizedFieldLabel('التاريخ'),
              HeroTabRow(tabs: [HeroTab('نظرة عامة', () {}, active: true)]),
              const Text('حسابي الخاص'),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Date'), findsOneWidget);
    expect(find.text('Overview'), findsOneWidget);
    expect(find.text('حسابي الخاص'), findsOneWidget);
    final tab = tester.widget<Material>(
      find
          .ancestor(of: find.text('Overview'), matching: find.byType(Material))
          .first,
    );
    expect(tab.color, NasehPalette.dark.surface);
  });
}
