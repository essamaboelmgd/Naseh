import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/theme/app_theme.dart';
import 'package:naseh/features/family/data/family_repository.dart';
import 'package:naseh/features/family/presentation/family_screen.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/notifications/data/notifications_repository.dart';
import 'package:naseh/features/notifications/presentation/notifications_screen.dart';
import 'package:naseh/features/transactions/presentation/transaction_detail_screen.dart';

import '../correction_fixtures.dart';
import '../finance_fixtures.dart';
import '../helpers.dart';
import 'family/family_fixture.dart';

Json _note(String id, {required bool read}) => {
  'id': id,
  'title': 'تنبيه $id',
  'body': 'نص',
  'kind': 'GENERAL',
  'read': read,
  'createdAt': '2026-12-19T08:00:00.000Z',
  'link': null,
};

class _FamilyApi extends FamilyTestApi {
  _FamilyApi()
    : super(
        family: familyFixture()
          ..['inviteExpiresAt'] = '2026-12-20T10:00:00.000Z',
      );

  bool refuseCancel = false;

  @override
  Future<void> delete(String path, {Object? body}) async {
    if (refuseCancel) throw refusal('X');
    calls.add(('DELETE', path, body));
    family!.remove('inviteExpiresAt');
  }
}

Future<void> _show(
  WidgetTester tester,
  Widget screen,
  List<Override> overrides,
) async {
  usePhoneScreen(tester);
  await tester.pumpWidget(testApp(screen, overrides: overrides));
  await tester.pumpAndSettle();
}

Future<void> _tap(WidgetTester tester, Finder finder) async {
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

GoRoute _page(String path, String name) => GoRoute(
  path: path,
  builder: (_, _) => Scaffold(body: Text('at $name')),
);

void main() {
  group('notifications', () {
    late RecordingApi api;

    Future<void> show(WidgetTester tester) async {
      api = RecordingApi({
        '/notifications': {
          'items': [_note('a', read: false), _note('b', read: true)],
          'unreadCount': 1,
        },
      });
      await _show(tester, const NotificationsScreen(), [
        notificationsRepositoryProvider.overrideWithValue(
          NotificationsRepository(api),
        ),
      ]);
    }

    final one = find.byTooltip('امسح الإشعار: تنبيه a');

    testWidgets('one is deleted only after the question', (tester) async {
      await show(tester);
      await _tap(tester, one);
      await _tap(tester, find.text('إلغاء'));
      expect(api.writes, isEmpty);

      await _tap(tester, one);
      await _tap(tester, find.text('امسح'));
      expect(api.writes.single, ('DELETE', '/notifications/a', null));
    });

    testWidgets('the read ones are deleted from the menu', (tester) async {
      await show(tester);
      await _tap(tester, find.byTooltip('إعدادات الإشعارات'));
      await _tap(tester, find.text('امسح المقروء'));
      await _tap(tester, find.text('إلغاء'));
      expect(api.writes, isEmpty);

      await _tap(tester, find.byTooltip('إعدادات الإشعارات'));
      await _tap(tester, find.text('امسح المقروء'));
      await _tap(tester, find.text('امسح'));
      expect(api.writes.single, ('DELETE', '/notifications', null));
    });

    testWidgets('a refusal is shown, with large text too', (tester) async {
      useLargeText(tester);
      await show(tester);
      api.refuse = refusal('X');
      await _tap(tester, one);
      await _tap(tester, find.text('امسح'));

      expect(find.text('العملية دي مش متاحة دلوقتي.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('family invitation', () {
    late _FamilyApi api;

    Future<void> show(WidgetTester tester) async {
      api = _FamilyApi();
      await _show(tester, const FamilyScreen(clock: familyNow), [
        familyRepositoryProvider.overrideWithValue(FamilyRepository(api)),
      ]);
    }

    Future<void> ask(WidgetTester tester) async {
      await tester.scrollUntilVisible(
        find.text('إلغاء الدعوة'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await _tap(tester, find.text('إلغاء الدعوة'));
    }

    Iterable<Object> deletes() => api.calls.where((c) => c.$1 == 'DELETE');

    test('a copy saved by an older version has no date', () {
      expect(Family.fromJson(familyFixture()).inviteExpiresAt, isNull);
    });

    testWidgets('it can be kept or cancelled', (tester) async {
      await show(tester);
      expect(find.textContaining('الدعوة شغالة لحد'), findsOneWidget);
      await ask(tester);
      expect(find.text('الكود اللي بعتّه هيبطل يشتغل.'), findsOneWidget);
      await _tap(tester, find.text('رجوع'));
      expect(deletes(), isEmpty);

      await ask(tester);
      await _tap(tester, find.text('إلغاء الدعوة').last);
      expect(deletes().single, ('DELETE', '/family/invite', null));
      expect(find.textContaining('الدعوة شغالة لحد'), findsNothing);
    });

    testWidgets('a refusal is shown, with large text too', (tester) async {
      useLargeText(tester);
      await show(tester);
      api.refuseCancel = true;
      await ask(tester);
      await _tap(tester, find.text('إلغاء الدعوة').last);

      expect(find.text('العملية دي مش متاحة دلوقتي.'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });

  group('a transaction that belongs elsewhere', () {
    Future<void> show(WidgetTester tester, String? managedBy) async {
      usePhoneScreen(tester);
      final router = GoRouter(
        initialLocation: '/transactions/tx-1',
        routes: [
          // Tab pages live in a shell, as in the app.
          StatefulShellRoute.indexedStack(
            builder: (_, _, shell) => shell,
            branches: [
              StatefulShellBranch(
                routes: [
                  GoRoute(
                    path: '/',
                    builder: (_, _) => const Scaffold(body: Text('at /')),
                    routes: [_page('debts', '/debts')],
                  ),
                ],
              ),
              StatefulShellBranch(
                routes: [
                  GoRoute(
                    path: '/planning',
                    builder: (_, _) => const Scaffold(),
                    routes: [_page('obligations', '/planning/obligations')],
                  ),
                ],
              ),
            ],
          ),
          _page('/splits', '/splits'),
          _page('/debts/:id', '/debts/:id'),
          GoRoute(
            path: '/transactions/:id',
            builder: (_, state) =>
                TransactionDetailScreen(id: state.pathParameters['id']!),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            financeRepositoryProvider.overrideWithValue(
              FakeFinance(
                transactions: [
                  {
                    ...transactionJson(occurredAt: today(14, 30)),
                    'managedBy': ?managedBy,
                  },
                ],
              ),
            ),
          ],
          child: MaterialApp.router(
            theme: AppTheme.light(),
            locale: const Locale('ar', 'EG'),
            supportedLocales: const [Locale('ar', 'EG')],
            localizationsDelegates: GlobalMaterialLocalizations.delegates,
            routerConfig: router,
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    for (final (managedBy, label, route) in [
      ('DEBT', 'افتح الديون', '/debts'),
      ('RECURRING', 'افتح الالتزامات', '/planning/obligations'),
      ('SPLIT', 'افتح القسمة', '/splits'),
    ]) {
      testWidgets('$managedBy links to where it is undone', (tester) async {
        useLargeText(tester);
        await show(tester, managedBy);
        expect(find.text('امسح'), findsNothing);
        expect(tester.takeException(), isNull);
        await _tap(tester, find.text(label));
        expect(find.text('at $route'), findsOneWidget);
        expect(tester.takeException(), isNull);
      });
    }

    testWidgets('without the field the delete button stays', (tester) async {
      await show(tester, null);
      expect(find.text('امسح'), findsOneWidget);
    });

    test('an older copy parses', () {
      final old = transactionJson(occurredAt: today(14, 30));
      expect(Transaction.fromJson(old).managedBy, isNull);
    });
  });
}
