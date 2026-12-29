import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/session_controller.dart';
import '../data/pin_store.dart';

enum LockStatus { needsPin, locked, unlocked }

/// Gates the app behind the PIN. Starts locked on every cold start.
class LockController extends AsyncNotifier<LockStatus> {
  PinStore get _pins => ref.read(pinStoreProvider);

  @override
  Future<LockStatus> build() async {
    ref.listen(sessionProvider, (previous, next) {
      // Also on a cold start whose saved session has ended: the next person to
      // sign in must not be asked for the last one's PIN.
      if (previous?.value is! SignedOut && next.value is SignedOut) {
        _pins.clear().then((_) => state = const AsyncData(LockStatus.needsPin));
      }
    });
    return await _pins.hasPin() ? LockStatus.locked : LockStatus.needsPin;
  }

  Future<void> createPin(String pin) async {
    await _pins.setPin(pin);
    state = const AsyncData(LockStatus.unlocked);
  }

  /// Returns attempts left after a wrong PIN, or null when unlocked.
  /// Running out of attempts signs the user out.
  Future<int?> unlockWithPin(String pin) async {
    switch (await _pins.check(pin)) {
      case PinCheck.ok:
        state = const AsyncData(LockStatus.unlocked);
        return null;
      case PinCheck.wrong:
        return _pins.remainingAttempts();
      case PinCheck.lockedOut:
        await ref.read(sessionProvider.notifier).signOut();
        return 0;
    }
  }

  void unlockWithBiometrics() => state = const AsyncData(LockStatus.unlocked);

  void lock() {
    if (state.value == LockStatus.unlocked) {
      state = const AsyncData(LockStatus.locked);
    }
  }
}

final lockProvider = AsyncNotifierProvider<LockController, LockStatus>(
  LockController.new,
);
