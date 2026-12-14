import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/token_store.dart';
import 'auth_models.dart';

class AuthRepository {
  AuthRepository(this._api, this._tokens);

  final ApiClient _api;
  final TokenStore _tokens;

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
      await _tokens.clear();
      return false;
    }
  }

  Future<Me> me() async => Me.fromJson(await _api.get('/me'));

  Future<Me> completeOnboarding({
    required String name,
    required String currency,
    required int? salaryDay,
  }) async => Me.fromJson(
    await _api.post('/me/onboarding', {
      'name': name,
      'currency': currency,
      'salaryDay': salaryDay,
    }),
  );

  Future<Me> updateProfile(Map<String, Object?> changes) async =>
      Me.fromJson(await _api.patch('/me', changes));

  Future<void> signOut() async {
    final refreshToken = await _tokens.readRefreshToken();
    try {
      if (refreshToken != null) {
        await _api.post('/auth/logout', {'refreshToken': refreshToken});
      }
    } on ApiException {
      // The local session ends either way; the server token expires on its own.
    } finally {
      await _tokens.clear();
    }
  }

  Future<void> signOutEverywhere() async {
    await _api.post('/auth/logout-all');
    await _tokens.clear();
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
  ),
);
