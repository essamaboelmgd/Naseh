import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../storage/secure_store.dart';
import 'financial_keys.dart';

/// Access token in memory only; the refresh token lives in the keystore.
class TokenStore {
  TokenStore(this._store);

  static const _refreshKey = 'naseh.refreshToken';
  static const _ownerKey = 'naseh.refreshOwner';

  final SecureStore _store;
  final _expired = StreamController<String?>.broadcast();

  String? accessToken;

  /// Whose session this is, also known before the first refresh of a start
  /// without a connection.
  String? ownerId;
  int? currencyRevision;

  /// The last session ended because the account was suspended.
  bool suspended = false;

  /// Changes whenever the signed-in person may have changed, so a request
  /// started before that is never repeated for the next one.
  int get generation => _generation;
  int _generation = 0;

  /// Fires with the user's id when the server ends the session.
  Stream<String?> get expired => _expired.stream;

  Future<String?> readRefreshToken() => _store.read(_refreshKey);

  Future<String?> readOwnerId() async =>
      ownerId ??= await _store.read(_ownerKey);

  Future<void> save({required String accessToken, String? refreshToken}) async {
    this.accessToken = accessToken;
    suspended = false;
    final owner = financialOwner(accessToken);
    if (ownerId != null && owner != ownerId) _generation++;
    ownerId = owner;
    currencyRevision ??= _revisionFromToken(accessToken);
    if (ownerId != null) await _store.write(_ownerKey, ownerId!);
    if (refreshToken != null) await _store.write(_refreshKey, refreshToken);
  }

  Future<void> clear() async {
    _generation++;
    accessToken = null;
    ownerId = null;
    currencyRevision = null;
    await _store.delete(_refreshKey);
    await _store.delete(_ownerKey);
  }

  Future<void> expire({bool suspended = false}) async {
    final owner = await readOwnerId();
    await clear();
    this.suspended = suspended;
    _expired.add(owner);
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
