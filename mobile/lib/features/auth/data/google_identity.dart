import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../../../core/config/app_config.dart';
import '../../../core/network/api_exception.dart';

/// Google supplies an ID token. Naseh's own server verifies it and owns the session.
abstract class GoogleIdentityClient {
  bool get configured;
  Future<String?> authenticate();
}

bool isGoogleClientId(String value) =>
    RegExp(r'^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$').hasMatch(value);

class NativeGoogleIdentityClient implements GoogleIdentityClient {
  Future<void>? _initialization;
  bool _busy = false;
  final _google = GoogleSignIn.instance;
  static const _configuration = MethodChannel('app.naseh/google-configuration');

  @override
  bool get configured =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS) &&
      isGoogleClientId(AppConfig.googleServerClientId) &&
      (defaultTargetPlatform != TargetPlatform.iOS ||
          isGoogleClientId(AppConfig.googleIosClientId));

  Future<void> _initialize() async {
    if (!configured) {
      throw const ApiException(0, 'GOOGLE_CONFIGURATION');
    }
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      final reversed = AppConfig.googleIosClientId
          .split('.')
          .reversed
          .join('.');
      final registered = await _configuration.invokeMethod<bool>(
        'hasCallbackScheme',
        reversed,
      );
      if (registered != true) {
        throw const ApiException(0, 'GOOGLE_CONFIGURATION');
      }
    }
    await _google.initialize(
      serverClientId: AppConfig.googleServerClientId,
      clientId: defaultTargetPlatform == TargetPlatform.iOS
          ? AppConfig.googleIosClientId
          : null,
    );
    if (!_google.supportsAuthenticate()) {
      throw const ApiException(0, 'GOOGLE_CONFIGURATION');
    }
  }

  @override
  Future<String?> authenticate() async {
    if (_busy) throw const ApiException(0, 'GOOGLE_SIGN_IN_FAILED');
    _busy = true;
    try {
      await (_initialization ??= _initialize());
      final account = await _google.authenticate();
      final token = account.authentication.idToken;
      if (token == null || token.isEmpty) {
        throw const ApiException(0, 'GOOGLE_CONFIGURATION');
      }
      return token;
    } on GoogleSignInException catch (error) {
      if (error.code == GoogleSignInExceptionCode.canceled) return null;
      if (error.code == GoogleSignInExceptionCode.clientConfigurationError ||
          error.code == GoogleSignInExceptionCode.providerConfigurationError) {
        throw const ApiException(0, 'GOOGLE_CONFIGURATION');
      }
      throw const ApiException(0, 'GOOGLE_SIGN_IN_FAILED');
    } on PlatformException {
      throw const ApiException(0, 'GOOGLE_CONFIGURATION');
    } on MissingPluginException {
      throw const ApiException(0, 'GOOGLE_CONFIGURATION');
    } finally {
      // The SDK account is only used for the interactive proof. Keep app
      // authentication in Naseh's own session and allow another account next time.
      if (_initialization != null) {
        try {
          await _initialization;
          await _google.signOut();
        } on Object {
          // No native account state is used by the app.
        }
      }
      _busy = false;
    }
  }
}

final googleIdentityProvider = Provider<GoogleIdentityClient>(
  (ref) => NativeGoogleIdentityClient(),
);
