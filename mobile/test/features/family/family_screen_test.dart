import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/widgets/naseh_toggle.dart';
import 'package:naseh/features/family/data/family_repository.dart';
import 'package:naseh/features/family/presentation/family_screen.dart';

import '../../helpers.dart';
import 'family_fixture.dart';

void main() {
  late FamilyTestApi api;

  Future<void> show(
    WidgetTester tester, {
    bool empty = false,
    bool sharing = true,
    bool owner = true,
    int? firstSharePercent,
  }) async {
    usePhoneScreen(tester);
    final family = familyFixture()
      ..['shareSpending'] = sharing
      ..['owner'] = owner;
    if (!sharing) {
      ((family['members']! as List<Object?>).first! as Map<String, Object?>)
        ..['shareSpending'] = false
        ..['spent'] = 0
        ..['sharePercent'] = 0;
    } else if (firstSharePercent != null) {
      ((family['members']! as List<Object?>).first!
              as Map<String, Object?>)['sharePercent'] =
          firstSharePercent;
    }
    api = FamilyTestApi(family: empty ? null : family);
    await tester.pumpWidget(
      testApp(
        const FamilyScreen(clock: familyNow),
        overrides: [
          familyRepositoryProvider.overrideWithValue(FamilyRepository(api)),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('renders server totals and hides non-sharing member spending', (
    tester,
  ) async {
    await show(tester, sharing: false);
    expect(api.calls.first, ('GET', '/family', null));
    expect(find.text('عيلة عصام'), findsOneWidget);
    expect(find.text('9,450'), findsOneWidget);
    expect(find.text('5,200'), findsNothing);
    expect(find.text('2,750'), findsOneWidget);
    await tester.tap(find.text('الشهر ده'));
    await tester.pumpAndSettle();
    expect(find.text('سوبرماركت'), findsOneWidget);
  });

  testWidgets(
    'renders the server member percentage without deriving it from spending',
    (tester) async {
      await show(tester, firstSharePercent: 12);
      final widths = tester
          .widgetList<FractionallySizedBox>(find.byType(FractionallySizedBox))
          .map((box) => box.widthFactor);
      expect(widths, contains(0.12));
      expect(widths, isNot(contains(520000 / 945000)));
    },
  );

  testWidgets('sharing requires informed confirmation and can be turned off', (
    tester,
  ) async {
    await show(tester, sharing: false);
    await tester.tap(find.byTooltip('إدارة العيلة'));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    expect(
      find.descendant(
        of: find.byType(Dialog),
        matching: find.textContaining('مبالغ مصروفاتك وعناوينها'),
      ),
      findsOneWidget,
    );
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    expect(api.calls.where((c) => c.$1 == 'PATCH'), isEmpty);
    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    await tester.tap(find.text('فعّل المشاركة'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {
      'shareSpending': true,
    });
    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {
      'shareSpending': false,
    });
  });

  testWidgets('creates a budget with integer piastres and sharing off', (
    tester,
  ) async {
    await show(tester, empty: true);
    await tester.tap(find.text('اعمل عيلة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(find.text('اكتب ميزانية صحيحة.'), findsOneWidget);
    await tester.enterText(find.byType(EditableText).first, 'عيلة جديدة');
    await tester.enterText(find.byType(EditableText).last, '١٤٠٠٠٫٥٠');
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$3, {
      'name': 'عيلة جديدة',
      'budget': 1400050,
      'currency': 'EGP',
    });
    expect(api.family!['shareSpending'], false);
  });

  testWidgets('joins with a validated invitation code', (tester) async {
    await show(tester, empty: true);
    await tester.tap(find.text('انضم بكود'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'bad');
    await tester.tap(find.text('انضم'));
    await tester.pumpAndSettle();
    expect(find.text('اكتب كود دعوة صحيح.'), findsOneWidget);
    final code = 'a' * 64;
    await tester.enterText(find.byType(EditableText).first, code);
    await tester.tap(find.text('انضم'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$2, '/family/join');
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$3, {'code': code});
  });

  testWidgets('invites, edits, and confirms member removal', (tester) async {
    await show(tester);
    await tester.tap(find.text('ادعي'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اعمل كود دعوة'));
    await tester.pumpAndSettle();
    expect(find.byType(SelectableText), findsOneWidget);
    expect(api.calls.lastWhere((c) => c.$1 == 'POST').$2, '/family/invite');
    Navigator.of(tester.element(find.text('دعوة للعيلة'))).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('إدارة العيلة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('تعديل الميزانية'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText).first, 'عيلة جديدة');
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$2, '/family');
    await tester.tap(find.text('شيل').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('شيل العضو'));
    await tester.pumpAndSettle();
    expect(
      api.calls.lastWhere((c) => c.$1 == 'DELETE').$2,
      '/family/members/b',
    );
  });

  testWidgets('only members can leave and owners can delete', (tester) async {
    await show(tester, owner: false);
    await tester.tap(find.byTooltip('إدارة العيلة'));
    await tester.pumpAndSettle();
    expect(find.text('تعديل الميزانية'), findsNothing);
    await tester.tap(find.text('سيب العيلة'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('سيب العيلة').last);
    await tester.pumpAndSettle();
    expect(
      api.calls.lastWhere((c) => c.$1 == 'DELETE').$2,
      '/family/membership',
    );
    expect(find.text('اعمل عيلة'), findsOneWidget);
  });

  testWidgets('owner deletion requires confirmation', (tester) async {
    await show(tester);
    await tester.tap(find.byTooltip('إدارة العيلة'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('امسح العيلة'));
    await tester.tap(find.text('امسح العيلة'));
    await tester.pumpAndSettle();
    expect(api.calls.where((c) => c.$1 == 'DELETE'), isEmpty);
    await tester.tap(find.text('امسح العيلة').last);
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'DELETE').$2, '/family');
  });

  testWidgets('failed consent update leaves sharing off', (tester) async {
    await show(tester, sharing: false);
    await tester.tap(find.byTooltip('إدارة العيلة'));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(NasehToggle));
    await tester.pumpAndSettle();
    api.fail = true;
    await tester.tap(find.text('فعّل المشاركة'));
    await tester.pumpAndSettle();
    expect(find.textContaining('مفيش اتصال'), findsOneWidget);
    expect(api.family!['shareSpending'], false);
  });

  testWidgets('fits narrow and tablet RTL layouts', (tester) async {
    await show(tester);
    for (final width in [320.0, 768.0]) {
      tester.view.physicalSize = Size(width * 2, 844 * 2);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(
        Directionality.of(tester.element(find.text('عيلة عصام'))),
        TextDirection.rtl,
      );
    }
  });
}
