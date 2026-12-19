import 'dart:async';
import 'dart:convert';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/storage/secure_store.dart';
import 'native_messaging.dart';
import 'native_push_api.dart';
import 'native_push_options.dart';

enum NativePushPhase { loading, unavailable, off, on, denied, error }

class NativePushState {
  const NativePushState(this.phase, {this.enabled = false});

  final NativePushPhase phase;
  final bool enabled;
}

class _Registration {
  const _Registration({
    this.enabled = false,
    this.owner,
    this.token,
    this.stale = const {},
  });

  factory _Registration.fromJson(Map<String, Object?> json) => _Registration(
    enabled: json['enabled'] == true,
    owner: json['owner'] as String?,
    token: json['token'] as String?,
    stale: (json['stale'] as List<Object?>? ?? const []).cast<String>().toSet(),
  );

  final bool enabled;
  final String? owner;
  final String? token;
  final Set<String> stale;

  Map<String, Object?> toJson() => {
    'enabled': enabled,
    'owner': owner,
    'token': token,
    'stale': stale.toList(),
  };
}

/// One instance per app container. Call [restore] after authentication and
/// [beforeSignOut] while the outgoing session can still access the API.
class NativePushService {
  NativePushService({
    required NativePushApi api,
    required NativeMessaging messaging,
    required SecureStore store,
    required this.platform,
    required this.options,
  }) : _api = api,
       _messaging = messaging,
       _store = store;

  static const _storageKey = 'native_push_registration_v1';
  final NativePushApi _api;
  final NativeMessaging _messaging;
  final SecureStore _store;
  final NativePushPlatform? platform;
  final FirebaseOptions? options;
  final _changes = StreamController<NativePushState>.broadcast();
  final _opens = StreamController<void>.broadcast();
  NativePushState _state = const NativePushState(NativePushPhase.loading);
  _Registration _registration = const _Registration();
  StreamSubscription<String>? _refresh;
  StreamSubscription<void>? _notificationOpens;
  bool _initialChecked = false;
  bool _pendingOpen = false;
  Future<void> _tail = Future<void>.value();
  bool _loaded = false;
  bool _configured = false;
  bool _initialized = false;
  bool _acceptRefresh = false;
  bool _disposed = false;
  String? _userId;

  NativePushState get state => _state;
  static const notificationsRoute = '/notifications';

  /// Signals a notification tap. Consume the route with [takeNotificationRoute].
  Stream<void> get notificationOpens => _opens.stream;

  String? takeNotificationRoute() {
    if (!_pendingOpen) return null;
    _pendingOpen = false;
    return notificationsRoute;
  }

  Stream<NativePushState> get changes => Stream<NativePushState>.multi((sink) {
    final subscription = _changes.stream.listen(
      sink.add,
      onError: sink.addError,
      onDone: sink.close,
    );
    sink.add(_state);
    sink.onCancel = subscription.cancel;
  });

  Future<T> _queue<T>(Future<T> Function() action) {
    final result = _tail.then((_) => action());
    _tail = result.then<void>((_) {}, onError: (Object _) {});
    return result;
  }

  void _emit(NativePushPhase phase, {bool enabled = false}) {
    if (_disposed) return;
    _state = NativePushState(phase, enabled: enabled);
    _changes.add(_state);
  }

  Future<void> _loadStored() async {
    if (_loaded) return;
    final raw = await _store.read(_storageKey);
    if (raw != null) {
      _registration = _Registration.fromJson(
        jsonDecode(raw) as Map<String, Object?>,
      );
    }
    _loaded = true;
  }

  Future<void> _save(_Registration registration) async {
    await _store.write(_storageKey, jsonEncode(registration.toJson()));
    _registration = registration;
  }

  Future<void> _initialize() async {
    if (_initialized) return;
    await _messaging.initialize(options!);
    _initialized = true;
  }

  Future<void> restore(String userId) => _queue(() async {
    _emit(NativePushPhase.loading);
    _configured = false;
    try {
      await _loadStored();
      _userId = userId;
      if ((_registration.token != null || _registration.stale.isNotEmpty) &&
          _registration.owner != userId) {
        await _discardOtherUser();
      }
      _configured =
          platform != null && options != null && await _api.configured();
      if (!_configured) {
        if (_registration.token != null || _registration.stale.isNotEmpty) {
          await _remove(clearOnFailure: false);
        }
        _emit(NativePushPhase.unavailable);
        return;
      }
      if (!_registration.enabled) {
        if (_registration.token != null || _registration.stale.isNotEmpty) {
          if (!await _remove(clearOnFailure: false)) {
            _emit(NativePushPhase.error);
            return;
          }
        }
        _emit(NativePushPhase.off);
        return;
      }
      await _initialize();
      if (!await _messaging.hasPermission()) {
        await _remove(clearOnFailure: false);
        _emit(NativePushPhase.denied);
        return;
      }
      await _enroll();
    } on Object {
      _emit(NativePushPhase.error, enabled: _acceptRefresh);
    }
  });

  /// Only this explicit user action can request an OS permission.
  Future<void> enable() => _queue(() async {
    if (!_configured || _userId == null) return;
    _emit(NativePushPhase.loading);
    try {
      await _initialize();
      if (!await _messaging.requestPermission()) {
        _emit(NativePushPhase.denied);
        return;
      }
      await _enroll();
    } on Object {
      if (!_acceptRefresh && _initialized) {
        try {
          await _messaging.stop();
        } on Object {
          // Enrollment failed. The UI can retry.
        }
      }
      _emit(NativePushPhase.error, enabled: _acceptRefresh);
    }
  });

  Future<void> _enroll() async {
    final token = await _messaging.token(
      apple: platform == NativePushPlatform.ios,
    );
    if (token == null || token.isEmpty) throw StateError('Token unavailable');
    await _register(token);
    _acceptRefresh = true;
    _refresh ??= _messaging.tokenRefresh.listen(
      (token) => unawaited(
        _queue(() async {
          if (!_acceptRefresh || token.isEmpty) return;
          try {
            await _register(token);
            _emit(NativePushPhase.on, enabled: true);
          } on Object {
            _emit(NativePushPhase.error, enabled: true);
          }
        }),
      ),
      onError: (Object _) {
        if (_acceptRefresh) _emit(NativePushPhase.error, enabled: true);
      },
    );
    _notificationOpens ??= _messaging.notificationOpens.listen((_) {
      if (_acceptRefresh) _notifyOpen();
    }, onError: (Object _) {});
    if (!_initialChecked) {
      _initialChecked = true;
      try {
        if (await _messaging.initialNotificationOpened()) _notifyOpen();
      } on Object {
        // Notification navigation is optional.
      }
    }
    _emit(NativePushPhase.on, enabled: true);
  }

  void _notifyOpen() {
    _pendingOpen = true;
    if (!_disposed) _opens.add(null);
  }

  Future<void> _register(String token) async {
    await _api.subscribe(token, platform!.wire);
    final stale = {..._registration.stale}..remove(token);
    final previous = _registration.token;
    if (previous != null && previous != token) stale.add(previous);
    try {
      await _save(
        _Registration(
          enabled: true,
          owner: _userId,
          token: token,
          stale: stale,
        ),
      );
    } on Object {
      try {
        await _api.unsubscribe(token);
      } on Object {
        // The server may retain this token until it expires.
      }
      rethrow;
    }
    final remaining = {...stale};
    for (final old in stale) {
      try {
        await _api.unsubscribe(old);
        remaining.remove(old);
      } on Object {
        // Keep failed removals for the next restore or sign-out.
      }
    }
    if (remaining.length != stale.length) {
      await _save(
        _Registration(
          enabled: true,
          owner: _userId,
          token: token,
          stale: remaining,
        ),
      );
    }
  }

  Future<void> disable() => _queue(() async {
    _emit(NativePushPhase.loading);
    try {
      await _loadStored();
      final removed = await _remove(clearOnFailure: false);
      _emit(removed ? NativePushPhase.off : NativePushPhase.error);
    } on Object {
      _emit(NativePushPhase.error);
    }
  });

  /// Returns false if remote removal or local token deletion failed.
  /// The caller can warn the user before ending the authenticated session.
  Future<bool> beforeSignOut(String userId) => _queue(() async {
    try {
      await _loadStored();
      if (_registration.owner != null && _registration.owner != userId) {
        await _discardOtherUser();
        return false;
      }
      return await _remove(clearOnFailure: true);
    } on Object {
      _acceptRefresh = false;
      return false;
    } finally {
      _configured = false;
      _userId = null;
      _emit(NativePushPhase.unavailable);
    }
  });

  Future<bool> _remove({required bool clearOnFailure}) async {
    _acceptRefresh = false;
    await _refresh?.cancel();
    _refresh = null;
    await _notificationOpens?.cancel();
    _notificationOpens = null;
    _pendingOpen = false;
    final tokens = {..._registration.stale, ?_registration.token};
    if (tokens.isEmpty) return true;
    await _save(
      _Registration(
        owner: _registration.owner,
        token: _registration.token,
        stale: _registration.stale,
      ),
    );
    final remaining = <String>{};
    for (final token in tokens) {
      try {
        await _api.unsubscribe(token);
      } on Object {
        remaining.add(token);
      }
    }
    var stopped = true;
    try {
      if (options != null && platform != null) {
        await _initialize();
        await _messaging.stop();
      } else {
        stopped = false;
      }
    } on Object {
      stopped = false;
    }
    if (remaining.isEmpty || clearOnFailure) {
      await _store.delete(_storageKey);
      _registration = const _Registration();
    } else {
      await _save(_Registration(owner: _registration.owner, stale: remaining));
    }
    return remaining.isEmpty && stopped;
  }

  Future<void> _discardOtherUser() async {
    _acceptRefresh = false;
    await _refresh?.cancel();
    _refresh = null;
    await _notificationOpens?.cancel();
    _notificationOpens = null;
    _pendingOpen = false;
    if (options == null || platform == null) {
      throw StateError('Cannot clear local token');
    }
    await _initialize();
    await _messaging.stop();
    await _store.delete(_storageKey);
    _registration = const _Registration();
  }

  void dispose() {
    _disposed = true;
    _acceptRefresh = false;
    unawaited(_refresh?.cancel());
    unawaited(_notificationOpens?.cancel());
    unawaited(_changes.close());
    unawaited(_opens.close());
  }
}

final nativePushServiceProvider = Provider<NativePushService>((ref) {
  final platform = NativePushPlatform.current;
  final service = NativePushService(
    api: NativePushApi(ref.watch(apiClientProvider)),
    messaging: FirebaseNativeMessaging(),
    store: ref.watch(secureStoreProvider),
    platform: platform,
    options: NativePushOptions.forPlatform(platform),
  );
  ref.onDispose(service.dispose);
  return service;
});

Future<void> resumeNativePush(WidgetRef ref, String userId) =>
    ref.read(nativePushServiceProvider).restore(userId);

Future<bool> cleanupNativePushBeforeSignOut(Ref ref, String userId) =>
    ref.read(nativePushServiceProvider).beforeSignOut(userId);
