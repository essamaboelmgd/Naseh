import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart';

enum NativePushPlatform {
  android('ANDROID'),
  ios('IOS');

  const NativePushPlatform(this.wire);
  final String wire;

  static NativePushPlatform? get current {
    if (kIsWeb) return null;
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => android,
      TargetPlatform.iOS => ios,
      _ => null,
    };
  }
}

abstract final class NativePushOptions {
  static const _project = String.fromEnvironment('NASEH_FIREBASE_PROJECT_ID');
  static const _sender = String.fromEnvironment('NASEH_FIREBASE_SENDER_ID');
  static const _androidKey = String.fromEnvironment(
    'NASEH_FIREBASE_ANDROID_API_KEY',
  );
  static const _androidApp = String.fromEnvironment(
    'NASEH_FIREBASE_ANDROID_APP_ID',
  );
  static const _iosKey = String.fromEnvironment('NASEH_FIREBASE_IOS_API_KEY');
  static const _iosApp = String.fromEnvironment('NASEH_FIREBASE_IOS_APP_ID');
  static const _iosBundle = String.fromEnvironment(
    'NASEH_FIREBASE_IOS_BUNDLE_ID',
    defaultValue: 'app.naseh.naseh',
  );

  static FirebaseOptions? forPlatform(NativePushPlatform? platform) {
    if (_project.isEmpty || _sender.isEmpty) return null;
    return switch (platform) {
      NativePushPlatform.android
          when _androidKey.isNotEmpty && _androidApp.isNotEmpty =>
        const FirebaseOptions(
          apiKey: _androidKey,
          appId: _androidApp,
          messagingSenderId: _sender,
          projectId: _project,
        ),
      NativePushPlatform.ios
          when _iosKey.isNotEmpty &&
              _iosApp.isNotEmpty &&
              _iosBundle.isNotEmpty =>
        const FirebaseOptions(
          apiKey: _iosKey,
          appId: _iosApp,
          messagingSenderId: _sender,
          projectId: _project,
          iosBundleId: _iosBundle,
        ),
      _ => null,
    };
  }
}
