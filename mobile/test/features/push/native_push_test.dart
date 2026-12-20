import 'dart:async';

import 'package:dio/dio.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:naseh/core/network/api_client.dart';
import 'package:naseh/core/storage/secure_store.dart';
import 'package:naseh/features/push/native_messaging.dart';
import 'package:naseh/features/push/native_push_api.dart';
import 'package:naseh/features/push/native_push_options.dart';
import 'package:naseh/features/push/native_push_service.dart';
import 'package:naseh/features/push/native_push_settings.dart';

import '../../helpers.dart';

const _options = FirebaseOptions(
  apiKey: 'public-test-key',
  appId: 'test-app',
  messagingSenderId: 'test-sender',
  projectId: 'test-project',
);

class _Store implements SecureStore {
  final data = <String, String>{};
  @override
  Future<String?> read(String key) async => data[key];
  @override
  Future<void> write(String key, String value) async => data[key] = value;
  @override
  Future<void> delete(String key) async => data.remove(key);
}

class _Messaging implements NativeMessaging {
  final refresh = StreamController<String>.broadcast();
  final opens = StreamController<void>.broadcast();
  bool initialOpened = false;
  int initialized = 0;
  int prompts = 0;
  int stops = 0;
  bool permission = true;
  String? currentToken = 'token-1';
  bool? apple;

  @override
  Future<void> initialize(FirebaseOptions options) async => initialized++;
  @override
  Future<bool> hasPermission() async => permission;
  @override
  Future<bool> requestPermission() async {
    prompts++;
    return permission;
  }

  @override
  Future<String?> token({required bool apple}) async {
    this.apple = apple;
    return currentToken;
  }

  @override
  Stream<String> get tokenRefresh => refresh.stream;
  @override
  Stream<void> get notificationOpens => opens.stream;
  @override
  Future<bool> initialNotificationOpened() async => initialOpened;
  @override
  Future<void> stop() async => stops++;
}

class _Api implements NativePushApi {
  bool available = true;
  bool failRemoval = false;
  final calls = <String>[];
  @override
  Future<bool> configured() async => available;
  @override
  Future<void> subscribe(String token, String platform) async =>
      calls.add('subscribe:$platform:$token');
  @override
  Future<void> unsubscribe(String token) async {
    calls.add('unsubscribe:$token');
    if (failRemoval) throw StateError('offline');
  }
}

class _Client extends ApiClient {
  _Client() : super(Dio());
  final calls = <(String, Object?)>[];
  @override
  Future<Json> get(String path, {Map<String, Object?>? query}) async {
    calls.add((path, null));
    return {'configured': true};
  }

  @override
  Future<Json> post(String path, [Object? body]) async {
    calls.add((path, body));
    return {};
  }
}

void main() {
  late _Store store;
  late _Messaging messaging;
  late _Api api;
  late NativePushService service;

  NativePushService make({FirebaseOptions? options = _options}) =>
      NativePushService(
        api: api,
        messaging: messaging,
        store: store,
        platform: NativePushPlatform.ios,
        options: options,
      );

  setUp(() {
    store = _Store();
    messaging = _Messaging();
    api = _Api();
    service = make();
  });
  tearDown(() async {
    service.dispose();
    await messaging.refresh.close();
    await messaging.opens.close();
  });

  test('notification taps expose only the notifications route', () async {
    messaging.initialOpened = true;
    await service.restore('user-1');
    await service.enable();
    expect(service.takeNotificationRoute(), '/notifications');
    expect(service.takeNotificationRoute(), isNull);
    messaging.opens.add(null);
    await Future<void>.delayed(Duration.zero);
    expect(service.takeNotificationRoute(), '/notifications');
    await service.beforeSignOut('user-1');
    messaging.opens.add(null);
    await Future<void>.delayed(Duration.zero);
    expect(service.takeNotificationRoute(), isNull);
  });

  test('uses the native push API contract', () async {
    final client = _Client();
    final gateway = NativePushApi(client);
    expect(await gateway.configured(), isTrue);
    await gateway.subscribe('token', 'ANDROID');
    await gateway.unsubscribe('token');
    expect(client.calls.map((call) => call.$1), [
      '/push/native',
      '/push/native/subscribe',
      '/push/native/unsubscribe',
    ]);
    expect(client.calls[0].$2, isNull);
    expect(client.calls[1].$2, {'token': 'token', 'platform': 'ANDROID'});
    expect(client.calls[2].$2, {'token': 'token'});
  });

  test(
    'missing options and disabled server never prompt or initialize',
    () async {
      service.dispose();
      service = make(options: null);
      await service.restore('user-1');
      await service.enable();
      expect(service.state.phase, NativePushPhase.unavailable);
      expect(messaging.initialized, 0);
      expect(messaging.prompts, 0);
      service.dispose();
      service = make();
      api.available = false;
      await service.restore('user-1');
      await service.enable();
      expect(service.state.phase, NativePushPhase.unavailable);
      expect(messaging.initialized, 0);
    },
  );

  test('permission is requested only on explicit enable', () async {
    await service.restore('user-1');
    expect(service.state.phase, NativePushPhase.off);
    expect(messaging.prompts, 0);
    messaging.permission = false;
    await service.enable();
    expect(service.state.phase, NativePushPhase.denied);
    expect(api.calls, isEmpty);
    messaging.permission = true;
    await service.enable();
    expect(service.state.enabled, isTrue);
    expect(messaging.apple, isTrue);
    expect(api.calls, ['subscribe:IOS:token-1']);
    expect(store.data.values.single, contains('token-1'));
  });

  test(
    'refresh registers new token and removes old token before sign-out',
    () async {
      await service.restore('user-1');
      await service.enable();
      messaging.refresh.add('token-2');
      await Future<void>.delayed(Duration.zero);
      expect(
        api.calls,
        containsAllInOrder([
          'subscribe:IOS:token-1',
          'subscribe:IOS:token-2',
          'unsubscribe:token-1',
        ]),
      );
      expect(await service.beforeSignOut('user-1'), isTrue);
      expect(api.calls.last, 'unsubscribe:token-2');
      expect(store.data, isEmpty);
      expect(messaging.stops, 1);
      messaging.refresh.add('late-token');
      await Future<void>.delayed(Duration.zero);
      expect(api.calls.last, 'unsubscribe:token-2');
    },
  );

  test(
    'restore does not prompt and does not transfer consent to another user',
    () async {
      await service.restore('user-1');
      await service.enable();
      service.dispose();
      service = make();
      await service.restore('user-1');
      expect(service.state.enabled, isTrue);
      expect(messaging.prompts, 1);
      api.calls.clear();
      await service.restore('user-2');
      expect(service.state.phase, NativePushPhase.off);
      expect(api.calls, isEmpty);
      expect(store.data, isEmpty);
      expect(messaging.stops, 1);
    },
  );

  test('failed removal is retryable and sign-out reports failure', () async {
    await service.restore('user-1');
    await service.enable();
    api.failRemoval = true;
    await service.disable();
    expect(service.state.phase, NativePushPhase.error);
    expect(store.data, isNotEmpty);
    api.failRemoval = false;
    await service.restore('user-1');
    expect(service.state.phase, NativePushPhase.off);
    expect(store.data, isEmpty);
    await service.enable();
    api.failRemoval = true;
    expect(await service.beforeSignOut('user-1'), isFalse);
    expect(store.data, isEmpty);
  });

  testWidgets('settings requests permission only after a user toggle', (
    tester,
  ) async {
    service.dispose();
    service = make();
    await tester.pumpWidget(
      testApp(
        const NativePushSettings(userId: 'user-1'),
        overrides: [nativePushServiceProvider.overrideWithValue(service)],
      ),
    );
    await tester.pumpAndSettle();
    expect(messaging.prompts, 0);
    expect(service.state.phase, NativePushPhase.off);
    expect(find.text('إشعارات الجهاز متوقفة. فعّلها لو حابب.'), findsOneWidget);
    await tester.tap(find.text('إشعارات الجهاز'));
    await tester.pumpAndSettle();
    expect(messaging.prompts, 1);
    expect(service.state.enabled, isTrue);
  });
}
