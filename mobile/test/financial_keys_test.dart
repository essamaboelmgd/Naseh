import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/financial_keys.dart';
import 'package:naseh/core/storage/secure_store.dart';

class MemoryStore implements SecureStore {
  final values = <String, String>{};
  @override
  Future<void> delete(String key) async {
    values.remove(key);
  }

  @override
  Future<String?> read(String key) async => values[key];
  @override
  Future<void> write(String key, String value) async {
    values[key] = value;
  }
}

void main() {
  test(
    'restores only the signed-in user key and clears it on logout',
    () async {
      final store = MemoryStore();
      String? owner = 'first';
      FinancialKeys createKeys() =>
          FinancialKeys(store: store, owner: () => owner);
      final first = createKeys();
      final identity = first.identity('/transactions', {'amount': 100});
      final key = await first.keyFor(identity);
      expect(store.values.values.single, isNot(contains('amount')));
      final restarted = createKeys();
      expect(await restarted.keyFor(identity), key);
      owner = 'second';
      expect(await restarted.keyFor(identity), isNot(key));
      owner = 'first';
      await restarted.clear();
      expect(await createKeys().keyFor(identity), isNot(key));
    },
  );

  test('serializes simultaneous requests and rotates after success', () async {
    final keys = FinancialKeys(store: MemoryStore(), owner: () => 'user');
    final identity = keys.identity('/transactions', {'amount': 100});
    final results = await Future.wait([
      keys.keyFor(identity),
      keys.keyFor(identity),
    ]);
    expect(results.first, results.last);
    await keys.complete(identity, results.first);
    expect(await keys.keyFor(identity), isNot(results.first));
  });
}
