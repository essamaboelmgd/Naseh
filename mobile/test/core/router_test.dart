import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/routing/app_router.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/lock/application/lock_controller.dart';

import '../helpers.dart';

String? go(
  String location,
  AsyncValue<Session> session, [
  AsyncValue<LockStatus>? lock,
]) => resolveRedirect(
  location: location,
  session: session,
  lock: lock ?? const AsyncLoading(),
);

void main() {
  final signedIn = AsyncData<Session>(SignedIn(testMe()));

  test('waits on the splash screen while the session loads', () {
    expect(go('/', const AsyncLoading()), '/splash');
    expect(go('/splash', const AsyncLoading()), isNull);
  });

  test('stays on splash when the server could not be reached', () {
    expect(go('/', AsyncError(Exception(), StackTrace.empty)), '/splash');
  });

  test('signed-out users only see the sign-in screens', () {
    const signedOut = AsyncData<Session>(SignedOut());
    expect(go('/', signedOut), '/welcome');
    expect(go('/subscription', signedOut), '/welcome');
    expect(go('/accounts', signedOut), '/welcome');
    expect(go('/planning', signedOut), '/welcome');
    expect(go('/budgets/abc', signedOut), '/welcome');
    expect(go('/recurring/abc', signedOut), '/welcome');
    expect(go('/transactions/abc', signedOut), '/welcome');
    expect(go('/phone', signedOut), isNull);
    expect(go('/code', signedOut), isNull);
  });

  test('new users finish setup before anything else', () {
    final fresh = AsyncData<Session>(SignedIn(testMe(onboarded: false)));
    expect(go('/', fresh, const AsyncData(LockStatus.unlocked)), '/setup');
  });

  test('asks for a PIN, then for unlocking, before opening the app', () {
    expect(
      go('/', signedIn, const AsyncData(LockStatus.needsPin)),
      '/pin/setup',
    );
    expect(
      go('/settings', signedIn, const AsyncData(LockStatus.locked)),
      '/unlock',
    );
  });

  test('unlocked users leave the gate screens for home', () {
    const unlocked = AsyncData(LockStatus.unlocked);
    expect(go('/unlock', signedIn, unlocked), '/');
    expect(go('/welcome', signedIn, unlocked), '/');
    expect(go('/subscription', signedIn, unlocked), isNull);
    expect(go('/transactions', signedIn, unlocked), isNull);
    expect(go('/transactions/abc', signedIn, unlocked), isNull);
    expect(go('/accounts/abc', signedIn, unlocked), isNull);
    expect(go('/planning', signedIn, unlocked), isNull);
    expect(go('/settings', signedIn, unlocked), isNull);
    expect(go('/budgets/abc', signedIn, unlocked), isNull);
    expect(go('/recurring/abc', signedIn, unlocked), isNull);
  });
}
