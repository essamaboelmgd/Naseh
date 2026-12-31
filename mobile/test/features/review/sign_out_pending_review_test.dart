import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/lock/data/biometrics.dart';
import 'package:naseh/features/settings/presentation/settings_screen.dart';

import '../../helpers.dart';

class _Session extends SessionController {
  _Session(this.actions);

  final List<String> actions;

  @override
  Future<Session> build() async => SignedIn(testMe());

  @override
  Future<void> signOut({bool everywhere = false}) async {
    actions.add(everywhere ? 'all' : 'current');
    state = const AsyncData(SignedOut());
  }
}

void main() {
  testWidgets('cancel warns with the waiting count and keeps the session', (
    tester,
  ) async {
    usePhoneScreen(tester);
    final me = testMe();
    final actions = <String>[];
    final store = MemorySecureStore();
    store.values['naseh.transactionDrafts.user-1'] = jsonEncode([
      for (var i = 1; i <= 3; i++)
        {
          'id': 'draft-$i',
          'status': 'waiting',
          'attempts': 0,
          'createdAt': '2026-12-19T10:00:00.000Z',
          'transaction': {
            'type': 'EXPENSE',
            'amount': i * 100,
            'accountId': 'acc-1',
            'categoryId': 'cat-food',
            'occurredAt': '2026-12-19T10:00:00.000Z',
          },
        },
    ]);

    await tester.pumpWidget(
      testApp(
        const SettingsScreen(),
        overrides: [
          sessionProvider.overrideWith(() => _Session(actions)),
          meProvider.overrideWithValue(me),
          secureStoreProvider.overrideWithValue(store),
          biometricsProvider.overrideWithValue(FakeBiometrics()),
        ],
      ),
    );
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('اخرج'), 300);
    await tester.ensureVisible(find.text('اخرج'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اخرج'));
    await tester.pumpAndSettle();

    expect(find.textContaining('3 عمليات'), findsOneWidget);
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();

    final container = ProviderScope.containerOf(
      tester.element(find.byType(SettingsScreen)),
    );
    expect(await container.read(sessionProvider.future), isA<SignedIn>());
    expect(actions, isEmpty);
  });
}
