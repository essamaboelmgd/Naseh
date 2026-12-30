import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/network/token_store.dart';
import 'package:naseh/features/auth/data/auth_repository.dart';
import 'package:naseh/features/auth/data/google_identity.dart';

import '../helpers.dart';

class _Api extends Mock implements ApiClient {}

void main() {
  test('public Google configuration accepts only OAuth client identifiers', () {
    expect(isGoogleClientId(''), isFalse);
    expect(isGoogleClientId('https://example.com'), isFalse);
    expect(isGoogleClientId('sample-id.apps.googleusercontent.com'), isTrue);
  });

  test('Google login exchanges proof and saves the standard session', () async {
    final api = _Api();
    final secure = MemorySecureStore();
    final tokens = TokenStore(secure);
    final auth = AuthRepository(api, tokens, secure);
    when(
      () => api.get('/auth/providers'),
    ).thenAnswer((_) async => {'google': true});
    when(
      () => api.post('/auth/google', {
        'idToken': 'proof',
        'totp': '123456',
        'attribution': signUpAttribution,
      }),
    ).thenAnswer(
      (_) async => {'accessToken': 'access', 'refreshToken': 'refresh'},
    );
    expect(await auth.googleEnabled(), isTrue);
    await auth.googleLogin('proof', totp: '123456');
    expect(tokens.accessToken, 'access');
    expect(await tokens.readRefreshToken(), 'refresh');
    expect(secure.values.values, isNot(contains('proof')));
  });

  test(
    'authenticated identity calls do not replace the current session',
    () async {
      final api = _Api();
      final secure = MemorySecureStore();
      final tokens = TokenStore(secure);
      await tokens.save(
        accessToken: 'existing-access',
        refreshToken: 'existing-refresh',
      );
      final auth = AuthRepository(api, tokens, secure);
      when(
        () => api.post('/auth/link/google', {'idToken': 'proof'}),
      ).thenAnswer((_) async => {});
      when(
        () => api.post('/auth/link/email', {
          'email': 'new@example.com',
          'code': '123456',
        }),
      ).thenAnswer((_) async => {});
      when(
        () => api.post('/auth/link/phone', {
          'phone': '+201011111111',
          'code': '654321',
        }),
      ).thenAnswer((_) async => {});
      await auth.linkGoogle('proof');
      await auth.linkEmail('new@example.com', '123456');
      await auth.linkPhone('+201011111111', '654321');
      verify(
        () => api.post('/auth/link/google', {'idToken': 'proof'}),
      ).called(1);
      verify(
        () => api.post('/auth/link/email', {
          'email': 'new@example.com',
          'code': '123456',
        }),
      ).called(1);
      verify(
        () => api.post('/auth/link/phone', {
          'phone': '+201011111111',
          'code': '654321',
        }),
      ).called(1);
      expect(tokens.accessToken, 'existing-access');
      expect(await tokens.readRefreshToken(), 'existing-refresh');
    },
  );
}
