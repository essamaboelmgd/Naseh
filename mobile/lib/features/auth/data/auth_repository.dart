import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/token_store.dart';
import '../../../core/storage/secure_store.dart';
import 'auth_models.dart';

class AuthRepository {
  AuthRepository(this._api, this._tokens, this._store);

  final ApiClient _api;
  final TokenStore _tokens;
  final SecureStore _store;
  static const _cachedMeKey = 'naseh.cachedMe';

  Stream<void> get sessionExpired => _tokens.expired;

  /// Sends a code. If one was sent less than a minute ago, returns that one
  /// instead of failing, so the user can still type it.
  Future<CodeSent> requestCode(String phone) async {
    try {
      final body = await _api.post('/auth/otp/request', {'phone': phone});
      return CodeSent(
        phone: body['phone']! as String,
        resendInSeconds: body['resendInSeconds']! as int,
      );
    } on ApiException catch (error) {
      final pendingPhone = error.details['phone'];
      if (error.code == 'RATE_LIMITED' &&
          error.details['codeSent'] == true &&
          pendingPhone is String) {
        return CodeSent(
          phone: pendingPhone,
          resendInSeconds: error.retryAfterSeconds ?? 60,
        );
      }
      rethrow;
    }
  }

  Future<void> verifyCode(String phone, String code) async {
    final session = await _api.post('/auth/otp/verify', {
      'phone': phone,
      'code': code,
    });
    await _api.clearFinancialKeys();
    await clearCachedMe();
    await _saveSession(session);
  }

  /// Uses the stored refresh token. Returns false when there is no usable session.
  Future<bool> restore() async {
    final refreshToken = await _tokens.readRefreshToken();
    if (refreshToken == null) return false;
    try {
      await _saveSession(
        await _api.post('/auth/refresh', {'refreshToken': refreshToken}),
      );
      return true;
    } on ApiException catch (error) {
      if (error.code == 'NETWORK') rethrow;
      await _clearLocalSession();
      return false;
    }
  }

  Future<Me> _cacheMe(Json json) async {
    final me = Me.fromJson(json);
    try {
      await _store.write(_cachedMeKey, jsonEncode(json));
    } on Object {
      // Offline restoration is optional when secure storage is unavailable.
    }
    return me;
  }

  Future<Me> me() async => _cacheMe(await _api.get('/me'));

  /// Only a previously authenticated session with a stored refresh token can
  /// restore its local profile while the network is unavailable.
  Future<Me?> cachedMe() async {
    if (await _tokens.readRefreshToken() == null) return null;
    final raw = await _store.read(_cachedMeKey);
    if (raw == null) return null;
    try {
      return Me.fromJson(Map<String, Object?>.from(jsonDecode(raw) as Map));
    } on Object {
      return null;
    }
  }

  Future<void> clearCachedMe() => _store.delete(_cachedMeKey);

  Future<void> _clearLocalSession() async {
    try {
      await _api.clearFinancialKeys();
    } finally {
      await _tokens.clear();
      await clearCachedMe();
    }
  }

  Future<Me> completeOnboarding({
    required String name,
    required String currency,
    required int? salaryDay,
  }) async => _cacheMe(
    await _api.post('/me/onboarding', {
      'name': name,
      'currency': currency,
      'salaryDay': salaryDay,
    }),
  );

  Future<Me> updateProfile(Map<String, Object?> changes) async =>
      _cacheMe(await _api.patch('/me', changes));

  Future<User> updatePreferences(Map<String, Object?> changes) async {
    final response = await _api.patch('/me', changes);
    if (response.containsKey('subscription')) {
      return (await _cacheMe(response)).user;
    }
    final user = response['user'];
    return User.fromJson(user is Map<String, Object?> ? user : response);
  }

  Future<void> deleteAccount() async {
    await _api.delete('/me', body: const {'confirmation': 'DELETE'});
    await _clearLocalSession();
  }

  Future<void> signOut() async {
    final refreshToken = await _tokens.readRefreshToken();
    try {
      if (refreshToken != null) {
        await _api.post('/auth/logout', {'refreshToken': refreshToken});
      }
    } on ApiException {
      // The local session ends either way; the server token expires on its own.
    } finally {
      await _clearLocalSession();
    }
  }

  Future<void> signOutEverywhere() async {
    await _api.post('/auth/logout-all');
    await _clearLocalSession();
  }

  Future<void> _saveSession(Map<String, Object?> session) => _tokens.save(
    accessToken: session['accessToken']! as String,
    refreshToken: session['refreshToken'] as String?,
  );
}

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    ref.watch(apiClientProvider),
    ref.watch(tokenStoreProvider),
    ref.watch(secureStoreProvider),
  ),
);
