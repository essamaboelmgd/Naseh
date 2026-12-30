import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/widgets/naseh_icon_button.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/split_models.dart';
import 'package:naseh/features/splits/presentation/split_detail_screen.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class _Finance extends FakeFinance {
  _Finance({this.failure});

  final ApiException? failure;
  final renames = <(String, String)>[];

  @override
  Future<SplitDetail> renameSplit(String id, String title) async {
    if (failure != null) throw failure!;
    renames.add((id, title));
    return splitDetail(id);
  }
}

void main() {
  late _Finance fake;

  Future<void> open(
    WidgetTester tester, {
    ApiException? failure,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    fake = _Finance(failure: failure);
    await tester.pumpWidget(
      testApp(
        const SplitDetailScreen(id: 'split-1'),
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(fake),
        ],
      ),
    );
    await tester.pumpAndSettle();
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await tester.pumpAndSettle();
    await tester.tap(
      find.byWidgetPredicate(
        (widget) => widget is NasehIconButton && widget.tooltip == 'غيّر الاسم',
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> save(WidgetTester tester) async {
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
  }

  testWidgets('renames the bill', (tester) async {
    await open(tester);
    await tester.enterText(find.byType(TextField), '  عشا الخميس ');
    await save(tester);
    expect(fake.renames, [('split-1', 'عشا الخميس')]);
    expect(find.byType(TextField), findsNothing);
  });

  testWidgets('closing keeps the old name', (tester) async {
    await open(tester);
    await tester.enterText(find.byType(TextField), 'تاني');
    await tester.tap(
      find.byWidgetPredicate(
        (widget) => widget is NasehIconButton && widget.tooltip == 'اقفل',
      ),
    );
    await tester.pumpAndSettle();
    expect(fake.renames, isEmpty);
  });

  testWidgets('an empty name is not sent', (tester) async {
    await open(tester);
    await tester.enterText(find.byType(TextField), ' ');
    await save(tester);
    expect(find.text('اكتب اسم الفاتورة.'), findsOneWidget);
    expect(fake.renames, isEmpty);
  });

  testWidgets('a server error stays on the sheet', (tester) async {
    await open(tester, failure: const ApiException.network());
    await tester.enterText(find.byType(TextField), 'تاني');
    await save(tester);
    expect(find.text(const ApiException.network().message), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
  });

  testWidgets('fits large text', (tester) async {
    await open(tester, textScale: 2);
    expect(tester.takeException(), isNull);
  });
}
