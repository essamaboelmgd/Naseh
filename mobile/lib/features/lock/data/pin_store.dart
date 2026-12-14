import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/secure_store.dart';
import 'pin_hasher.dart';

enum PinCheck { ok, wrong, lockedOut }

/// The app PIN never leaves the device and is stored only as a slow hash.
class PinStore {
  PinStore(this._store, this._hasher);

  static const maxAttempts = 5;
  static const _pinKey = 'naseh.pin';
  static const _failuresKey = 'naseh.pinFailures';
  static const _biometricKey = 'naseh.biometric';

  final SecureStore _store;
  final PinHasher _hasher;

  Future<bool> hasPin() async => await _store.read(_pinKey) != null;

  Future<void> setPin(String pin) async {
    await _store.write(_pinKey, await _hasher.hash(pin));
    await _store.delete(_failuresKey);
  }

  Future<int> remainingAttempts() async =>
      maxAttempts - (int.tryParse(await _store.read(_failuresKey) ?? '') ?? 0);

  Future<PinCheck> check(String pin) async {
    final stored = await _store.read(_pinKey);
    if (stored == null) return PinCheck.lockedOut;
    if (await _hasher.verify(pin, stored)) {
      await _store.delete(_failuresKey);
      return PinCheck.ok;
    }
    final failures = maxAttempts - await remainingAttempts() + 1;
    await _store.write(_failuresKey, '$failures');
    return failures >= maxAttempts ? PinCheck.lockedOut : PinCheck.wrong;
  }

  Future<bool> biometricEnabled() async =>
      await _store.read(_biometricKey) == '1';

  Future<void> setBiometricEnabled({required bool enabled}) =>
      enabled ? _store.write(_biometricKey, '1') : _store.delete(_biometricKey);

  Future<void> clear() async {
    await _store.delete(_pinKey);
    await _store.delete(_failuresKey);
    await _store.delete(_biometricKey);
  }
}

final pinStoreProvider = Provider<PinStore>(
  (ref) => PinStore(ref.watch(secureStoreProvider), const PinHasher()),
);
