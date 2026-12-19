import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

abstract interface class NativeMessaging {
  Future<void> initialize(FirebaseOptions options);
  Future<bool> hasPermission();
  Future<bool> requestPermission();
  Future<String?> token({required bool apple});
  Stream<String> get tokenRefresh;
  Stream<void> get notificationOpens;
  Future<bool> initialNotificationOpened();
  Future<void> stop();
}

class FirebaseNativeMessaging implements NativeMessaging {
  FirebaseMessaging get _messaging => FirebaseMessaging.instance;

  @override
  Future<void> initialize(FirebaseOptions options) async {
    await Firebase.initializeApp(options: options);
  }

  bool _allowed(NotificationSettings settings) =>
      settings.authorizationStatus == AuthorizationStatus.authorized ||
      settings.authorizationStatus == AuthorizationStatus.provisional;

  @override
  Future<bool> hasPermission() async =>
      _allowed(await _messaging.getNotificationSettings());

  @override
  Future<bool> requestPermission() async =>
      _allowed(await _messaging.requestPermission());

  @override
  Future<String?> token({required bool apple}) async {
    await _messaging.setAutoInitEnabled(true);
    if (apple) {
      var apns = await _messaging.getAPNSToken();
      for (var attempt = 0; apns == null && attempt < 10; attempt++) {
        await Future<void>.delayed(const Duration(milliseconds: 500));
        apns = await _messaging.getAPNSToken();
      }
      if (apns == null) return null;
    }
    // The server contract accepts FCM registration tokens. FID registration is not enabled.
    // ignore: deprecated_member_use
    return _messaging.getToken();
  }

  @override
  Stream<String> get tokenRefresh {
    // ignore: deprecated_member_use
    return _messaging.onTokenRefresh;
  }

  @override
  Stream<void> get notificationOpens =>
      FirebaseMessaging.onMessageOpenedApp.map((_) {});

  @override
  Future<bool> initialNotificationOpened() async =>
      await _messaging.getInitialMessage() != null;

  @override
  Future<void> stop() async {
    try {
      await _messaging.setAutoInitEnabled(false);
    } finally {
      // ignore: deprecated_member_use
      await _messaging.deleteToken();
    }
  }
}
