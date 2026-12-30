import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/localization/app_language.dart';
import 'package:naseh/features/habits/data/habits_repository.dart';
import 'package:naseh/features/habits/presentation/habit_details_screen.dart';
import 'package:naseh/features/habits/presentation/habits_screen.dart';

import '../../helpers.dart';
import 'habits_fixture.dart';

void main() {
  late HabitsTestApi api;

  setUp(() => api = HabitsTestApi());

  Future<void> show(
    WidgetTester tester, {
    Widget screen = const HabitsScreen(),
    bool dark = false,
  }) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        screen,
        dark: dark,
        overrides: [
          habitsRepositoryProvider.overrideWithValue(HabitsRepository(api)),
        ],
      ),
    );
    await tester.pumpAndSettle();
  }

  Finder row(String id) => find.byKey(ValueKey('tick-$id'));

  Future<void> scrollTo(WidgetTester tester, Finder target) async {
    await tester.scrollUntilVisible(
      target,
      150,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
  }

  Future<void> tap(WidgetTester tester, Finder target) async {
    await scrollTo(tester, target);
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  bool ticked(WidgetTester tester, String title) => tester
      .widget<Semantics>(
        find.byWidgetPredicate(
          (w) =>
              w is Semantics &&
              w.properties.label == title &&
              w.properties.checked != null,
        ),
      )
      .properties
      .checked!;

  List<String> writes() => [
    for (final call in api.calls)
      if (call.$1 != 'GET') '${call.$1} ${call.$2}',
  ];

  testWidgets('one tap on the row ticks and the numbers come from the server', (
    tester,
  ) async {
    await show(tester);
    expect(find.text('عملت 0 من 3 النهارده'), findsOneWidget);
    await scrollTo(tester, row('quran'));
    expect(tester.getSize(row('quran')).height, greaterThanOrEqualTo(48));
    expect(find.text('السلسلة: 7 أيام'), findsOneWidget);
    await tap(tester, row('quran'));
    expect(api.calls.lastWhere((c) => c.$1 == 'PUT').$3, {'done': true});
    expect(writes(), ['PUT /habits/quran/days/$today']);
    expect(ticked(tester, 'قراءة القرآن'), isTrue);
    await tester.drag(find.byType(ListView), const Offset(0, 2000));
    await tester.pumpAndSettle();
    expect(find.text('عملت 1 من 3 النهارده'), findsOneWidget);
  });

  testWidgets('a refused tick is undone and the error is shown', (
    tester,
  ) async {
    await show(tester);
    api
      ..failWrites = true
      ..held = [];
    await scrollTo(tester, row('walk'));
    await tester.tap(row('walk'));
    await tester.pump();
    expect(ticked(tester, 'مشي 20 دقيقة'), isTrue);
    api.held!.single.complete();
    await tester.pumpAndSettle();
    expect(ticked(tester, 'مشي 20 دقيقة'), isFalse);
    expect(find.byType(SnackBar), findsOneWidget);
    expect(find.textContaining('مفيش اتصال'), findsOneWidget);
  });

  testWidgets('two quick ticks on different habits both stay', (tester) async {
    await show(tester);
    api.held = [];
    await scrollTo(tester, row('quran'));
    await tester.tap(row('quran'));
    await tester.tap(row('walk'));
    await tester.pump();
    expect(api.held, hasLength(2));
    api.held!.last.complete();
    await tester.pumpAndSettle();
    expect(ticked(tester, 'قراءة القرآن'), isTrue);
    expect(ticked(tester, 'مشي 20 دقيقة'), isTrue);
    api.held!.first.complete();
    await tester.pumpAndSettle();
    expect(ticked(tester, 'قراءة القرآن'), isTrue);
    expect(ticked(tester, 'مشي 20 دقيقة'), isTrue);
    expect(writes(), hasLength(2));
  });

  testWidgets('a tick in flight survives changing the day', (tester) async {
    await show(tester);
    api.held = [];
    await scrollTo(tester, row('water'));
    await tester.tap(row('water'));
    await tester.pump();
    Future<void> toTop() async {
      await tester.drag(find.byType(ListView), const Offset(0, 3000));
      await tester.pump(const Duration(seconds: 1));
    }

    await toTop();
    await tester.tap(find.byKey(const ValueKey('day-2026-12-29')));
    await tester.pump();
    await scrollTo(tester, row('water'));
    expect(ticked(tester, 'شرب 2 لتر مية'), isFalse);
    await tester.tap(row('water'));
    await tester.pump();
    for (final gate in [...api.held!]) {
      gate.complete();
    }
    await tester.pumpAndSettle();
    expect(writes(), [
      'PUT /habits/water/days/2026-12-30',
      'PUT /habits/water/days/2026-12-29',
    ]);
    expect(ticked(tester, 'شرب 2 لتر مية'), isTrue);
    await toTop();
    await tap(tester, find.byKey(const ValueKey('day-2026-12-30')));
    await scrollTo(tester, row('water'));
    expect(ticked(tester, 'شرب 2 لتر مية'), isTrue);
  });

  testWidgets('a failed refresh keeps the tick and offers a retry', (
    tester,
  ) async {
    await show(tester);
    api.failReads = true;
    await tap(tester, row('quran'));
    expect(ticked(tester, 'قراءة القرآن'), isTrue);
    await tester.drag(find.byType(ListView), const Offset(0, 2000));
    await tester.pumpAndSettle();
    expect(find.text('حاول تاني'), findsOneWidget);
    api.failReads = false;
    await tester.tap(find.text('حاول تاني'));
    await tester.pumpAndSettle();
    expect(find.text('حاول تاني'), findsNothing);
    expect(find.text('عملت 1 من 3 النهارده'), findsOneWidget);
  });

  testWidgets('a saved tick stays when an older month is read', (tester) async {
    await show(tester);
    api.stale = true;
    await tap(tester, row('quran'));
    expect(writes(), ['PUT /habits/quran/days/$today']);
    expect(ticked(tester, 'قراءة القرآن'), isTrue);
  });

  testWidgets('a failed first load can be retried', (tester) async {
    api.failReads = true;
    await show(tester);
    api.failReads = false;
    await tester.tap(find.text('جرّب تاني'));
    await tester.pumpAndSettle();
    expect(find.text('عملت 0 من 3 النهارده'), findsOneWidget);
  });

  testWidgets('the previous month is asked for and can be left again', (
    tester,
  ) async {
    await show(tester);
    await tap(tester, find.byTooltip('الشهر اللي فات'));
    expect(api.calls.last.$3, {'month': '2026-11'});
    await scrollTo(tester, find.text('نوفمبر 2026'));
    await tap(tester, find.byTooltip('الشهر اللي بعده'));
    await scrollTo(tester, find.text('ديسمبر 2026'));
  });

  testWidgets('adds a habit after checking the name and days', (tester) async {
    await show(tester);
    await tester.tap(find.byTooltip('عادة جديدة'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('أيام معينة'));
    await tester.tap(find.text('أيام معينة'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const ValueKey('weekday-5')));
    await tester.tap(find.byKey(const ValueKey('weekday-5')));
    await tester.ensureVisible(find.text('ضيف'));
    await tester.tap(find.text('ضيف'));
    await tester.pumpAndSettle();
    expect(find.text('اكتب اسم من حرفين على الأقل.'), findsOneWidget);
    expect(writes(), isEmpty);
    await tester.ensureVisible(find.byType(TextField));
    await tester.enterText(find.byType(TextField), 'تمرين');
    await tester.tap(find.byKey(const ValueKey('icon-GYM')));
    await tester.ensureVisible(find.text('ضيف'));
    await tester.tap(find.text('ضيف'));
    await tester.pumpAndSettle();
    expect(api.calls.firstWhere((c) => c.$1 == 'POST').$3, {
      'title': 'تمرين',
      'icon': 'GYM',
      'weekdays': [0, 1, 2, 3, 4, 6],
      'startsOn': today,
    });
    expect(find.text('اسم العادة'), findsNothing);
  });

  testWidgets('details tick a past day, edit only changes, confirm delete', (
    tester,
  ) async {
    await show(tester);
    await tap(tester, find.byKey(const ValueKey('open-quran')));
    await tap(tester, find.byKey(const ValueKey('cell-2026-12-02')));
    expect(writes(), ['PUT /habits/quran/days/2026-12-02']);
    await tap(tester, find.byKey(const ValueKey('cell-2026-12-31')));
    expect(writes(), hasLength(1));

    await tap(tester, find.text('تعديل'));
    await tester.enterText(find.byType(TextField), 'ورد القرآن');
    await tester.ensureVisible(find.text('احفظ'));
    await tester.tap(find.text('احفظ'));
    await tester.pumpAndSettle();
    expect(api.calls.lastWhere((c) => c.$1 == 'PATCH').$3, {
      'title': 'ورد القرآن',
    });

    await tap(tester, find.text('حذف'));
    expect(find.textContaining('سجل الأيام'), findsOneWidget);
    expect(writes().where((w) => w.startsWith('DELETE')), isEmpty);
    await tester.tap(find.text('أكد الحذف'));
    await tester.pumpAndSettle();
    expect(writes().last, 'DELETE /habits/quran');
    expect(find.byType(HabitsScreen), findsOneWidget);
    expect(find.text('ورد القرآن'), findsNothing);
  });

  testWidgets('a suggestion is added with one tap', (tester) async {
    api.habits.clear();
    await show(tester);
    expect(find.text('ابدأ أول عادة'), findsOneWidget);
    await tap(tester, find.text('صلاة الفجر في وقتها'));
    expect(api.calls.firstWhere((c) => c.$1 == 'POST').$3, {
      'title': 'صلاة الفجر في وقتها',
      'icon': 'MOSQUE',
    });
    expect(find.text('ابدأ أول عادة'), findsNothing);
  });

  testWidgets('dragging saves the order and a refusal puts it back', (
    tester,
  ) async {
    await show(tester);
    await tap(tester, find.text('ترتيب'));
    Future<void> dragFirstDown() async {
      final gesture = await tester.startGesture(
        tester.getCenter(find.byKey(const ValueKey('drag-quran'))),
      );
      await tester.pump(const Duration(milliseconds: 100));
      for (var step = 0; step < 4; step++) {
        await gesture.moveBy(const Offset(0, 20));
        await tester.pump(const Duration(milliseconds: 50));
      }
      await gesture.up();
      await tester.pumpAndSettle();
    }

    double top(String id) => tester.getTopLeft(find.byKey(ValueKey(id))).dy;
    api.failWrites = true;
    await dragFirstDown();
    expect(api.calls.lastWhere((c) => c.$1 == 'PUT').$3, {
      'ids': ['walk', 'quran', 'water'],
    });
    expect(top('quran'), lessThan(top('walk')));
    api.failWrites = false;
    await dragFirstDown();
    expect(top('walk'), lessThan(top('quran')));
    await tester.tap(find.text('خلصت'));
    await tester.pumpAndSettle();
    expect(find.text('ترتيب'), findsOneWidget);
  });

  for (final (english, dark) in [(false, false), (true, true)]) {
    testWidgets('text at twice the size fits, english $english dark $dark', (
      tester,
    ) async {
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      if (english) {
        useAppLanguage('en');
        addTearDown(() => useAppLanguage('ar'));
      }
      api.habits.first['title'] = 'مشي طويل جدا جدا في الحديقة الكبيرة قوي';
      await show(
        tester,
        dark: dark,
        screen: Directionality(
          textDirection: english ? TextDirection.ltr : TextDirection.rtl,
          child: const HabitsScreen(),
        ),
      );
      tester.view.physicalSize = const Size(360, 700) * 2;
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      for (var page = 0; page < 8; page++) {
        await tester.drag(find.byType(ListView), const Offset(0, -500));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }
      await tester.drag(find.byType(ListView), const Offset(0, 8000));
      await tester.pumpAndSettle();
      await tap(tester, find.byKey(const ValueKey('open-quran')));
      expect(tester.takeException(), isNull);
      await tap(tester, find.text(english ? 'Edit' : 'تعديل'));
      expect(tester.takeException(), isNull);
    });
  }

  int reads() => api.calls.where((call) => call.$1 == 'GET').length;

  testWidgets('a suggestion cannot be added twice while the month reloads', (
    tester,
  ) async {
    api.habits.clear();
    await show(tester);
    api.heldRead = Completer<void>();
    final suggestion = find.text('قراءة القرآن');
    await tester.ensureVisible(suggestion);
    await tester.tap(suggestion);
    await tester.pump();
    await tester.pump();
    await tester.tap(suggestion, warnIfMissed: false);
    await tester.pump();
    api.heldRead!.complete();
    api.heldRead = null;
    await tester.pumpAndSettle();

    expect(writes(), ['POST /habits']);
  });

  testWidgets('coming back to the app reads the month again', (tester) async {
    await show(tester);
    final before = reads();
    tester.binding
      ..handleAppLifecycleStateChanged(AppLifecycleState.inactive)
      ..handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();

    expect(reads(), before + 1);
  });

  testWidgets('a new day reads the month again', (tester) async {
    await show(tester);
    final before = reads();
    await tester.pump(const Duration(hours: 25));
    await tester.pumpAndSettle();

    expect(reads(), greaterThan(before));
  });

  testWidgets('a habit that is gone says so and offers the way back', (
    tester,
  ) async {
    await show(tester, screen: const HabitDetailsScreen(id: 'deleted'));

    expect(find.text('العادة دي مش موجودة.'), findsOneWidget);
    expect(find.text('رجوع'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });
}
