import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/features/lock/data/pin_hasher.dart';
import 'package:naseh/features/lock/data/pin_store.dart';

import '../helpers.dart';

void main() {
  late MemorySecureStore storage;
  late PinStore pins;

  setUp(() {
    storage = MemorySecureStore();
    pins = PinStore(storage, const PinHasher(iterations: 10));
  });

  test('never stores the PIN itself', () async {
    await pins.setPin('482913');
    final stored = storage.values['naseh.pin']!;
    expect(stored, isNot(contains('482913')));
    expect(stored, startsWith(r'v1$10$'));
  });

  test('two PINs hash differently because of the salt', () async {
    const hasher = PinHasher(iterations: 10);
    expect(await hasher.hash('111111'), isNot(await hasher.hash('111111')));
  });

  test('accepts the right PIN and resets the failure count', () async {
    await pins.setPin('482913');
    expect(await pins.check('000000'), PinCheck.wrong);
    expect(await pins.check('482913'), PinCheck.ok);
    expect(await pins.remainingAttempts(), PinStore.maxAttempts);
  });

  test('locks out after five wrong PINs', () async {
    await pins.setPin('482913');
    for (var attempt = 1; attempt < PinStore.maxAttempts; attempt++) {
      expect(await pins.check('000000'), PinCheck.wrong);
    }
    expect(await pins.remainingAttempts(), 1);
    expect(await pins.check('000000'), PinCheck.lockedOut);
  });

  test('clear removes the PIN and the biometric choice', () async {
    await pins.setPin('482913');
    await pins.setBiometricEnabled(enabled: true);
    await pins.clear();
    expect(await pins.hasPin(), isFalse);
    expect(await pins.biometricEnabled(), isFalse);
  });

  test('matches a published PBKDF2-HMAC-SHA256 test vector', () {
    final key = pbkdf2('password'.codeUnits, 'salt'.codeUnits, 2);
    expect(
      key.map((b) => b.toRadixString(16).padLeft(2, '0')).join(),
      'ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43',
    );
  });
}
