import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/core/widgets/naseh_icon_button.dart';
import 'package:naseh/core/widgets/sheet_parts.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/categories/presentation/categories_screen.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';

import 'package:naseh/features/record/presentation/record_parts.dart';

import '../../finance_fixtures.dart';
import '../../helpers.dart';

class _Finance extends FakeFinance {
  _Finance({super.categories, this.failure});

  final ApiException? failure;
  final saved = <(String?, Json)>[];
  final removed = <String>[];
  var reads = 0;

  @override
  Future<List<Category>> categories() {
    reads++;
    return super.categories();
  }

  @override
  Future<void> saveCategory(Json body, {String? id}) async {
    if (failure != null) throw failure!;
    saved.add((id, body));
  }

  @override
  Future<void> deleteCategory(String id) async {
    if (failure != null) throw failure!;
    removed.add(id);
  }
}

List<Json> _categories() => [
  categoryJson(),
  {...categoryJson(id: 'cat-sweets', name: 'حلويات'), 'parentId': 'cat-food'},
  {
    ...categoryJson(id: 'cat-other', name: 'أخرى', icon: 'dots', tone: 'gray'),
    'key': 'other_expense',
    'protected': true,
  },
  categoryJson(id: 'cat-salary', name: 'مرتب', kind: 'INCOME'),
];

void main() {
  late _Finance fake;

  Future<void> show(
    WidgetTester tester, {
    ApiException? failure,
    double textScale = 1,
    bool dark = false,
  }) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    tester.platformDispatcher.textScaleFactorTestValue = textScale;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    fake = _Finance(categories: _categories(), failure: failure);
    await tester.pumpWidget(
      testApp(
        const CategoriesScreen(),
        dark: dark,
        overrides: [
          meProvider.overrideWithValue(testMe()),
          financeRepositoryProvider.overrideWithValue(fake),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> press(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  /// Scrolls the open sheet down to what sits under the choices.
  Future<void> reveal(WidgetTester tester, Finder finder) =>
      tester.scrollUntilVisible(
        finder,
        200,
        scrollable: find
            .descendant(
              of: find.byType(ListView).last,
              matching: find.byType(Scrollable),
            )
            .first,
      );

  Future<void> pressDelete(WidgetTester tester) async {
    await reveal(tester, find.text('امسح الفئة'));
    await press(tester, find.text('امسح الفئة'));
  }

  testWidgets('lists each kind with its subcategories', (tester) async {
    await show(tester);
    expect(find.text('أكل وشرب'), findsOneWidget);
    expect(find.text('حلويات'), findsOneWidget);
    expect(find.text('مرتب'), findsNothing);
    await press(tester, find.text('دخل'));
    expect(find.text('مرتب'), findsOneWidget);
  });

  testWidgets('adds a category of the open kind and reloads', (tester) async {
    await show(tester);
    await press(tester, find.text('دخل'));
    await press(tester, find.text('ضيف فئة'));
    await tester.enterText(find.byType(TextField), 'إيجار');
    final reads = fake.reads;
    await press(tester, find.text('احفظ'));

    expect(fake.saved.single.$1, isNull);
    expect(fake.saved.single.$2, {
      'name': 'إيجار',
      'icon': 'dots',
      'tone': 'green',
      'kind': 'INCOME',
    });
    expect(fake.reads, greaterThan(reads));
    expect(find.byType(TextField), findsNothing);
  });

  testWidgets('edits only what changed', (tester) async {
    await show(tester);
    await press(tester, find.text('أكل وشرب'));
    await tester.enterText(find.byType(TextField), 'أكل');
    await press(tester, find.text('احفظ'));
    expect(fake.saved.single.$1, 'cat-food');
    expect(fake.saved.single.$2, {'name': 'أكل'});
  });

  Finder plusOf(String name) => find.byWidgetPredicate(
    (widget) =>
        widget is NasehIconButton && widget.tooltip == 'ضيف فئة فرعية في $name',
  );

  testWidgets('adds a subcategory under its parent', (tester) async {
    await show(tester);
    expect(plusOf('حلويات'), findsNothing);
    await press(tester, plusOf('أكل وشرب'));
    await tester.enterText(find.byType(TextField), 'قهوة');
    await press(tester, find.text('احفظ'));
    expect(fake.saved.single.$2, {
      'name': 'قهوة',
      'icon': 'food',
      'tone': 'orange',
      'kind': 'EXPENSE',
      'parentId': 'cat-food',
    });
  });

  testWidgets('archives and brings back a category', (tester) async {
    await show(tester);
    await press(tester, find.text('أكل وشرب'));
    await tester.scrollUntilVisible(
      find.byType(SwitchRow),
      200,
      scrollable: find
          .descendant(
            of: find.byType(ListView).last,
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await press(tester, find.byType(SwitchRow));
    await press(tester, find.text('احفظ'));
    expect(fake.saved.single.$2, {'archived': true});
  });

  testWidgets('a basic category offers no archive', (tester) async {
    await show(tester);
    await press(tester, find.text('أخرى'));
    expect(find.byType(SwitchRow), findsNothing);
  });

  testWidgets('names the icons and colours for screen readers', (tester) async {
    final handle = tester.ensureSemantics();
    await show(tester);
    await press(tester, find.text('أكل وشرب'));
    expect(find.bySemanticsLabel('قهوة'), findsOneWidget);
    expect(find.bySemanticsLabel('أخضر'), findsOneWidget);
    expect(find.bySemanticsLabel('coffee'), findsNothing);
    handle.dispose();
  });

  testWidgets('says where transactions go, and cancel deletes nothing', (
    tester,
  ) async {
    await show(tester);
    await press(tester, find.text('أكل وشرب'));
    await pressDelete(tester);
    expect(
      find.textContaining('عمليات «أكل وشرب» هتتنقل لـ«أخرى»'),
      findsOneWidget,
    );
    expect(find.textContaining('(حلويات) هتتمسح كمان'), findsOneWidget);
    await press(tester, find.text('إلغاء'));
    expect(fake.removed, isEmpty);

    await pressDelete(tester);
    await press(tester, find.text('امسحها'));
    expect(fake.removed, ['cat-food']);
  });

  testWidgets('a subcategory moves to its parent', (tester) async {
    await show(tester);
    await press(tester, find.text('حلويات'));
    await pressDelete(tester);
    expect(find.textContaining('هتتنقل لـ«أكل وشرب»'), findsOneWidget);
  });

  testWidgets('a basic category offers no delete', (tester) async {
    await show(tester);
    await press(tester, find.text('أخرى'));
    await reveal(tester, find.textContaining('فئة أساسية'));
    expect(find.textContaining('فئة أساسية'), findsOneWidget);
    expect(find.text('امسح الفئة'), findsNothing);
  });

  testWidgets('a server error stays on the sheet', (tester) async {
    await show(tester, failure: const ApiException(409, 'CONFLICT'));
    await press(tester, find.text('أكل وشرب'));
    await pressDelete(tester);
    await press(tester, find.text('امسحها'));
    expect(
      find.text(const ApiException(409, 'CONFLICT').message),
      findsOneWidget,
    );
    // The sheet stays open.
    expect(find.text('امسح الفئة'), findsOneWidget);
  });

  testWidgets('fits large text in the dark, down to the confirmation', (
    tester,
  ) async {
    await show(tester, textScale: 2, dark: true);
    await press(tester, find.text('أكل وشرب'));
    await tester.scrollUntilVisible(
      find.text('امسح الفئة'),
      200,
      scrollable: find
          .descendant(
            of: find.byType(ListView).last,
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await press(tester, find.text('امسح الفئة'));
    expect(tester.takeException(), isNull);
  });

  testWidgets('the record picker offers to edit the list', (tester) async {
    var opened = false;
    await tester.pumpWidget(
      testApp(
        Scaffold(
          body: CategoryPicker(
            categories: const [],
            selectedId: '',
            error: null,
            onSelected: (_) {},
            onManage: () => opened = true,
          ),
        ),
      ),
    );
    await tester.tap(find.text('عدّل الفئات'));
    expect(opened, isTrue);
  });
}
