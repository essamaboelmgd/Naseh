import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';

import '../storage/secure_store.dart';

bool isFinancialAction(String path) {
  final patterns = [
    r'^/transactions$',
    r'^/transactions/[^/]+/refund$',
    r'^/debts/[^/]+/payments$',
    r'^/debts/settle$',
    r'^/people/[^/]+/settle$',
    r'^/holdings/[^/]+/(buy|sell|yields|redeem)$',
    r'^/holdings/[^/]+/yields/[^/]+/(correct|void)$',
    r'^/goals/[^/]+/contributions$',
    r'^/recurring/[^/]+/(pay|paid-outside|skip|undo)$',
    r'^/splits$',
    r'^/splits/[^/]+/participants/[^/]+/settle$',
  ];
  return patterns.any((pattern) => RegExp(pattern).hasMatch(path));
}

/// The token subject is used only as a local storage namespace.
String? financialOwner(String? token) {
  if (token == null) return null;
  try {
    final parts = token.split('.');
    if (parts.length != 3) return null;
    final claims = jsonDecode(
      utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
    );
    final subject = claims is Map ? claims['sub'] : null;
    return subject is String && RegExp(r'^[a-fA-F0-9-]{36}$').hasMatch(subject)
        ? subject
        : null;
  } on FormatException {
    return null;
  }
}

/// Serializes access to the secure store and retains only hashes and random keys.
class FinancialKeys {
  FinancialKeys({SecureStore? store, String? Function()? owner})
    : _store = store,
      _owner = owner;

  final SecureStore? _store;
  final String? Function()? _owner;
  final _pending = <String, String>{};
  final _random = Random.secure();
  Future<void> _queue = Future.value();

  String identity(String path, Object? body) =>
      sha256.convert(utf8.encode(jsonEncode([path, body ?? {}]))).toString();

  String _newKey() => List.generate(
    16,
    (_) => _random.nextInt(256),
  ).map((byte) => byte.toRadixString(16).padLeft(2, '0')).join();

  Future<T> _serial<T>(Future<T> Function() work) {
    final result = _queue.then((_) => work());
    _queue = result.then((_) {}, onError: (Object _) {});
    return result;
  }

  String _storageKey(String owner) => 'naseh.financialKeys.$owner';

  Future<Map<String, String>> _read(String owner) async {
    final raw = await _store?.read(_storageKey(owner));
    if (raw == null) return {};
    return Map<String, String>.from(jsonDecode(raw) as Map);
  }

  Future<String> keyFor(String identity) => _serial(() async {
    final owner = _owner?.call();
    final scoped = '${owner ?? 'session'}.$identity';
    final stored = owner == null || _store == null
        ? <String, String>{}
        : await _read(owner);
    final key = _pending[scoped] ?? stored[identity] ?? _newKey();
    if (owner != null && _store != null && stored[identity] != key) {
      stored[identity] = key;
      await _store.write(_storageKey(owner), jsonEncode(stored));
    }
    _pending[scoped] = key;
    return key;
  });

  Future<void> complete(String identity, String key) => _serial(() async {
    final owner = _owner?.call();
    final scoped = '${owner ?? 'session'}.$identity';
    if (_pending[scoped] != key) return;
    if (owner != null && _store != null) {
      final stored = await _read(owner);
      if (stored[identity] == key) {
        stored.remove(identity);
        await _store.write(_storageKey(owner), jsonEncode(stored));
      }
    }
    _pending.remove(scoped);
  });

  Future<void> clear() => _serial(() async {
    final owner = _owner?.call();
    try {
      if (owner != null && _store != null) {
        await _store.delete(_storageKey(owner));
      }
    } finally {
      _pending.clear();
    }
  });
}
