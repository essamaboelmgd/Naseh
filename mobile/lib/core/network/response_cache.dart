import 'dart:convert';

import 'package:crypto/crypto.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../storage/secure_store.dart';

const _maxEntries = 80;
const _maxBytes = 200 * 1024;

const _cachedRoots = {
  'dashboard',
  'accounts',
  'payment-methods',
  'institutions',
  'categories',
  'transactions',
  'budgets',
  'goals',
  'plan',
  'recurring',
  'people',
  'debts',
  'splits',
  'net-worth',
  'gold',
  'investment-types',
  'holdings',
  'notifications',
  'tasks',
  'daily-review',
  'subscription',
  'plans',
  'family',
};

class CachedResponse {
  const CachedResponse(this.body, this.savedAt);

  final Map<String, Object?> body;
  final DateTime savedAt;
}

/// The last good answer of each screen, encrypted and kept per user, so the
/// app still opens with real figures when there is no connection.
///
/// Each answer has its own key: saving one never rewrites the others. A store
/// that fails is treated as an empty one, because a request must not fail
/// over its saved copy.
class ResponseCache {
  ResponseCache(this._store);

  final SecureStore _store;
  Future<void> _tail = Future.value();

  static bool allows(String path, Map<String, Object?>? query) {
    final parts = path.split('/').where((part) => part.isNotEmpty).toList();
    if (parts.isEmpty || !_cachedRoots.contains(parts.first)) return false;
    if (parts.contains('export')) return false;
    final page = query?['page'];
    return page == null || '$page' == '1';
  }

  static String _indexKey(String owner) => 'naseh.responseCache.$owner';

  static String _entryKey(String owner, String id) =>
      'naseh.responseCache.$owner.$id';

  static String _id(String path, Map<String, Object?>? query) {
    final names = [...?query?.keys]..sort();
    final request = jsonEncode([
      path,
      for (final name in names) [name, '${query![name]}'],
    ]);
    return sha256.convert(utf8.encode(request)).toString().substring(0, 32);
  }

  /// Entry ids, least recently saved first.
  Future<List<String>> _index(String owner) async {
    try {
      final raw = await _store.read(_indexKey(owner));
      return raw == null ? [] : List<String>.from(jsonDecode(raw) as List);
    } on Object {
      return [];
    }
  }

  Future<CachedResponse?> read(
    String owner,
    String path,
    Map<String, Object?>? query,
  ) async {
    if (!allows(path, query)) return null;
    try {
      final raw = await _store.read(_entryKey(owner, _id(path, query)));
      if (raw == null) return null;
      final entry = jsonDecode(raw) as Map;
      return CachedResponse(
        Map<String, Object?>.from(entry['body'] as Map),
        DateTime.parse(entry['savedAt'] as String),
      );
    } on Object {
      return null;
    }
  }

  Future<void> save(
    String owner,
    String path,
    Map<String, Object?>? query,
    Map<String, Object?> body,
  ) => _serial(() async {
    if (!allows(path, query)) return;
    final entry = jsonEncode({
      'savedAt': DateTime.now().toUtc().toIso8601String(),
      'body': body,
    });
    if (utf8.encode(entry).length > _maxBytes) return;

    final id = _id(path, query);
    final ids = [
      for (final other in await _index(owner))
        if (other != id) other,
      id,
    ];
    final extra = ids.length > _maxEntries ? ids.length - _maxEntries : 0;
    // The index goes first: a crash in between leaves an id with no entry,
    // never an entry that sign-out cannot find.
    await _store.write(_indexKey(owner), jsonEncode(ids.sublist(extra)));
    await _store.write(_entryKey(owner, id), entry);
    for (final old in ids.take(extra)) {
      await _store.delete(_entryKey(owner, old));
    }
  });

  Future<void> clear(String owner) => _serial(() async {
    for (final id in await _index(owner)) {
      await _store.delete(_entryKey(owner, id));
    }
    await _store.delete(_indexKey(owner));
  });

  Future<void> _serial(Future<void> Function() work) =>
      _tail = _tail.then((_) => work()).catchError((Object _) {});
}

final responseCacheProvider = Provider<ResponseCache>(
  (ref) => ResponseCache(ref.watch(secureStoreProvider)),
);
