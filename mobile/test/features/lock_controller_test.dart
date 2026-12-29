import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/auth/application/session_controller.dart';
import 'package:naseh/features/lock/application/lock_controller.dart';
import 'package:naseh/features/lock/data/pin_store.dart';

import '../helpers.dart';

class _EndedSession extends SessionController {
  @override
  Future<Session> build() async => const SignedOut();
}

void main() {
  test('a saved session that has ended also ends its PIN', () async {
    final container = ProviderContainer(
      overrides: [
        secureStoreProvider.overrideWithValue(MemorySecureStore()),
        sessionProvider.overrideWith(_EndedSession.new),
      ],
    );
    addTearDown(container.dispose);
    await container.read(pinStoreProvider).setPin('123456');

    container.listen(lockProvider, (_, _) {});
    await container.read(sessionProvider.future);
    await pumpEventQueue();

    expect(container.read(lockProvider).value, LockStatus.needsPin);
    expect(await container.read(pinStoreProvider).hasPin(), isFalse);
  });
}
