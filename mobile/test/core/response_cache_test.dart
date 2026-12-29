import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/response_cache.dart';

import '../helpers.dart';

void main() {
  test('cached GET is isolated by owner and query order', () async {
    final cache = ResponseCache(MemorySecureStore());
    await cache.save('first', '/accounts', {'b': 2, 'a': 1}, {'accounts': []});
    expect((await cache.read('first', '/accounts', {'a': 1, 'b': 2}))?.body, {
      'accounts': [],
    });
    expect(await cache.read('second', '/accounts', {'a': 1, 'b': 2}), isNull);
  });

  test('denied paths and later transaction pages are not cached', () async {
    final cache = ResponseCache(MemorySecureStore());
    for (final path in [
      '/me',
      '/auth/refresh',
      '/transactions/export',
      '/capture',
    ]) {
      await cache.save('first', path, null, {'value': 1});
      expect(await cache.read('first', path, null), isNull);
    }
    await cache.save('first', '/transactions', {'page': 2}, {'value': 1});
    expect(await cache.read('first', '/transactions', {'page': 2}), isNull);
  });

  test('evicts old responses and ignores corrupt storage', () async {
    final store = MemorySecureStore();
    final cache = ResponseCache(store);
    for (var index = 0; index < 81; index++) {
      await cache.save('first', '/accounts/$index', null, {'value': index});
    }
    expect(
      (await cache.read('first', '/accounts/80', null))?.body['value'],
      80,
    );
    expect(await cache.read('first', '/accounts/0', null), isNull);
    expect(store.values, hasLength(81));

    store.values.updateAll((key, value) => '{bad');
    expect(await cache.read('first', '/accounts/80', null), isNull);
    await cache.save('first', '/accounts', null, {'value': 1});
    expect((await cache.read('first', '/accounts', null))?.body['value'], 1);
  });

  test(
    'clearing one user leaves nothing of theirs and all of others',
    () async {
      final store = MemorySecureStore();
      final cache = ResponseCache(store);
      await cache.save('first', '/accounts', null, {'value': 1});
      await cache.save('first', '/goals', null, {'value': 2});
      await cache.save('second', '/accounts', null, {'value': 3});
      await cache.clear('first');

      expect(store.values.keys.where((key) => key.contains('first')), isEmpty);
      expect((await cache.read('second', '/accounts', null))?.body['value'], 3);
    },
  );
}
