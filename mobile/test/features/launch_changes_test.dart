import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:naseh/core/network/api_exception.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/auth/presentation/setup/accounts_step.dart';
import 'package:naseh/features/finance/data/finance_models.dart';
import 'package:naseh/features/finance/data/finance_repository.dart';
import 'package:naseh/features/finance/data/wealth_repository.dart';
import 'package:naseh/features/finance/application/finance_providers.dart';
import 'package:naseh/features/investments/presentation/investments_screen.dart';
import 'package:naseh/features/notifications/application/notification_route.dart';
import 'package:naseh/features/notifications/data/notifications_repository.dart';
import 'package:naseh/features/notifications/presentation/notifications_screen.dart';
import 'package:naseh/features/wealth/presentation/add_asset_sheet.dart';

import '../finance_fixtures.dart';
import '../helpers.dart';
import '../wealth_fixtures.dart';

class _OneNotification implements NotificationsRepository {
  _OneNotification({required this.link, this.seen = false});

  final String? link;
  final bool seen;

  @override
  Future<NotificationsPage> load() async => NotificationsPage.fromJson({
    'items': [
      {
        'id': 'n1',
        'title': 'اشتراكك اتفعّل',
        'body': 'باقة بريميوم شغالة عندك دلوقتي.',
        'kind': 'GENERAL',
        'read': seen,
        'createdAt': '2026-12-30T08:00:00.000Z',
        'link': link,
      },
    ],
    'unreadCount': seen ? 0 : 1,
  });

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<void>.value();
}

class _Setup extends StatefulWidget {
  const _Setup();

  @override
  State<_Setup> createState() => _SetupState();
}

class _SetupState extends State<_Setup> {
  final _selected = <String>{};
  final _balances = <String, TextEditingController>{};

  @override
  Widget build(BuildContext context) => AccountsStep(
    selected: _selected,
    balances: _balances,
    currency: 'EGP',
    locked: false,
    saving: false,
    error: null,
    onToggle: (choice) => setState(() {
      if (!_selected.remove(choice.key)) {
        _selected.add(choice.key);
        _balances.putIfAbsent(choice.key, TextEditingController.new);
      }
    }),
    onNext: () {},
    onBack: () {},
  );
}

void main() {
  group('stocks before they open', () {
    Widget app(Widget child, {FakeWealth? wealth}) => testApp(
      child,
      stocksOpen: false,
      overrides: [
        meProvider.overrideWithValue(testMe()),
        financeRepositoryProvider.overrideWithValue(FakeFinance()),
        wealthRepositoryProvider.overrideWithValue(
          wealth ?? FakeWealth(types: investmentCatalogue),
        ),
      ],
    );

    testWidgets('the kind is marked as coming soon and does not open', (
      tester,
    ) async {
      usePhoneScreen(tester);
      await tester.pumpWidget(
        app(const Scaffold(body: InvestmentTypePicker())),
      );
      await tester.pumpAndSettle();

      expect(find.text('قريبًا'), findsOneWidget);
      await tester.tap(find.text('قريبًا'));
      await tester.pumpAndSettle();
      expect(find.text('إيه اللي اشتريته؟'), findsOneWidget);
    });

    testWidgets('the empty stocks tab says why', (tester) async {
      usePhoneScreen(tester);
      await tester.pumpWidget(
        app(
          const InvestmentsScreen(),
          wealth: FakeWealth(investments: const []),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('أسهم').first);
      await tester.pumpAndSettle();

      expect(find.text('الأسهم قريبًا'), findsOneWidget);
    });
  });

  group('notification links', () {
    test('only known pages open', () {
      expect(notificationRoute('/subscription'), '/subscription');
      expect(notificationRoute('/budgets'), '/planning/budgets');
      expect(notificationRoute('https://example.com'), isNull);
      expect(notificationRoute('/admin'), isNull);
      expect(notificationRoute(null), isNull);
    });

    testWidgets('a read notification still opens its page', (tester) async {
      final opened = <String>[];
      await tester.pumpWidget(
        testApp(
          NotificationsScreen(onOpen: opened.add),
          overrides: [
            notificationsRepositoryProvider.overrideWithValue(
              _OneNotification(link: '/subscription', seen: true),
            ),
          ],
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('اشتراكك اتفعّل'));
      await tester.pumpAndSettle();

      expect(opened, ['/subscription']);
    });
  });

  testWidgets('picking an account puts the keyboard on its balance', (
    tester,
  ) async {
    usePhoneScreen(tester);
    await tester.pumpWidget(
      testApp(
        const Scaffold(body: _Setup()),
        overrides: [
          institutionsProvider.overrideWith((_) async => const <Institution>[]),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('نقدي'));
    await tester.pumpAndSettle();

    final field = tester.widget<EditableText>(find.byType(EditableText));
    expect(field.focusNode.hasFocus, isTrue);
  });

  test('a blocked sign-in is explained', () {
    const blocked = ApiException(403, 'BLOCKED');
    expect(blocked.message, contains('مقفول'));
  });
}
