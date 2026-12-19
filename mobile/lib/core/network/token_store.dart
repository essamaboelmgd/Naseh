import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../storage/secure_store.dart';

/// Access token in memory only; the refresh token lives in the keystore.
class TokenStore {
  TokenStore(this._store);

  static const _refreshKey = 'naseh.refreshToken';

  final SecureStore _store;
  final _expired = StreamController<void>.broadcast();

  String? accessToken;
  int? currencyRevision;

  /// Fires when a refresh fails and the user has to sign in again.
  Stream<void> get expired => _expired.stream;

  Future<String?> readRefreshToken() => _store.read(_refreshKey);

  Future<void> save({required String accessToken, String? refreshToken}) async {
    this.accessToken = accessToken;
    currencyRevision ??= _revisionFromToken(accessToken);
    if (refreshToken != null) await _store.write(_refreshKey, refreshToken);
  }

  Future<void> clear() async {
    accessToken = null;
    currencyRevision = null;
    await _store.delete(_refreshKey);
  }

  Future<void> expire() async {
    await clear();
    _expired.add(null);
  }
}

int? _revisionFromToken(String token) {
  try {
    final parts = token.split('.');
    if (parts.length != 3) return null;
    final payload = jsonDecode(
      utf8.decode(base64Url.decode(base64Url.normalize(parts[1]))),
    );
    final revision = payload is Map ? payload['currencyRevision'] : null;
    return revision is int && revision >= 0 ? revision : null;
  } on FormatException {
    return null;
  }
}

final tokenStoreProvider = Provider<TokenStore>(
  (ref) => TokenStore(ref.watch(secureStoreProvider)),
);
