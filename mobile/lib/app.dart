import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/capture/native_capture_bridge.dart';
import 'core/config/app_config.dart';
import 'core/routing/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/application/session_controller.dart';
import 'features/capture/application/sms_auto_sync.dart';
import 'features/capture/presentation/bank_sms_scan.dart';
import 'features/capture/presentation/capture_flow.dart';
import 'features/lock/application/lock_controller.dart';
import 'features/offline/data/draft_catalog.dart';
import 'features/offline/data/transaction_drafts.dart';
import 'features/finance/data/finance_repository.dart';
import 'features/push/native_push_service.dart';

class NasehApp extends ConsumerStatefulWidget {
  const NasehApp({super.key});

  @override
  ConsumerState<NasehApp> createState() => _NasehAppState();
}

class _NasehAppState extends ConsumerState<NasehApp> {
  late final AppLifecycleListener _lifecycle;
  static const _capture = NativeCaptureBridge();
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<void>? _sharedEvents;
  StreamSubscription<void>? _notificationEvents;
  bool _draining = false;
  bool _scheduled = false;
  DateTime? _hiddenAt;

  @override
  void initState() {
    super.initState();
    _sharedEvents = _capture.sharedTextAvailable.listen(
      (_) => _scheduleShared(),
      onError: (Object _) {},
    );
    _notificationEvents = ref
        .read(nativePushServiceProvider)
        .notificationOpens
        .listen((_) => _scheduleNotification());
    _lifecycle = AppLifecycleListener(
      onHide: () => _hiddenAt = DateTime.now(),
      onShow: () {
        final hiddenAt = _hiddenAt;
        _hiddenAt = null;
        if (hiddenAt != null &&
            DateTime.now().difference(hiddenAt) >= AppConfig.lockAfter) {
          ref.read(lockProvider.notifier).lock();
        }
        _syncBankMessages();
      },
    );
  }

  @override
  void dispose() {
    _sharedEvents?.cancel();
    _notificationEvents?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(sessionProvider).value;
    final user = session is SignedIn ? session.me.user : null;
    ref.listen(sessionProvider, (previous, next) {
      final before = previous?.value;
      final after = next.value;
      if (after is SignedIn &&
          (before is! SignedIn || before.me.user.id != after.me.user.id)) {
        if (after.me.user.onboarded) {
          unawaited(_cacheDraftCatalog(after.me.user.id));
          _syncBankMessages();
        }
        unawaited(
          resumeNativePush(ref, after.me.user.id).then((_) {
            if (mounted) _scheduleNotification();
          }),
        );
      }
      if (before is SignedIn &&
          after is SignedIn &&
          !before.me.user.onboarded &&
          after.me.user.onboarded) {
        unawaited(_cacheDraftCatalog(after.me.user.id));
        _syncBankMessages();
      }
      if (previous?.value is SignedIn && next.value is SignedOut) {
        final signedOut = previous!.value as SignedIn;
        unawaited(
          ref.read(smsAutoSyncProvider).clearForSignOut(signedOut.me.user.id),
        );
        unawaited(_discardShared());
      }
      _scheduleShared();
    });
    ref.listen(lockProvider, (_, _) {
      _scheduleShared();
      _scheduleNotification();
    });
    _scheduleShared();
    return MaterialApp.router(
      title: 'ناصح',
      debugShowCheckedModeBanner: false,
      scaffoldMessengerKey: _messenger,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: switch (user?.theme) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      },
      routerConfig: ref.watch(routerProvider),
      locale: user?.locale == 'en'
          ? const Locale('en')
          : const Locale('ar', 'EG'),
      supportedLocales: const [Locale('ar', 'EG'), Locale('en')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
    );
  }

  Future<void> _cacheDraftCatalog(String userId) async {
    try {
      await refreshDraftCatalog(
        userId: userId,
        finance: ref.read(financeRepositoryProvider),
        store: ref.read(transactionDraftStoreProvider),
        isCurrent: () {
          if (!mounted) return false;
          final session = ref.read(sessionProvider).value;
          return session is SignedIn && session.me.user.id == userId;
        },
      );
    } on Object {
      // Offline startup keeps the last saved catalog.
    }
  }

  /// Sends new bank messages on start, sign-in and resume when auto-record is on.
  void _syncBankMessages() {
    if (!bankSmsScanAvailable) return;
    final session = ref.read(sessionProvider).value;
    if (session is! SignedIn || !session.me.user.onboarded) return;
    final userId = session.me.user.id;
    unawaited(
      runSmsAutoSync(ref.read(smsAutoSyncProvider), userId).then((notice) {
        final current = ref.read(sessionProvider).value;
        if (notice == null ||
            !mounted ||
            current is! SignedIn ||
            current.me.user.id != userId) {
          return;
        }
        _messenger.currentState?.showSnackBar(
          SnackBar(content: Text(notice), duration: const Duration(seconds: 5)),
        );
      }),
    );
  }

  void _scheduleNotification() {
    if (!mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || ref.read(lockProvider).value != LockStatus.unlocked) {
        return;
      }
      final session = ref.read(sessionProvider).value;
      if (session is! SignedIn || !session.me.user.onboarded) return;
      final route = ref.read(nativePushServiceProvider).takeNotificationRoute();
      if (route != null) ref.read(routerProvider).go(route);
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  void _scheduleShared() {
    if (!mounted || _scheduled) return;
    _scheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _scheduled = false;
      if (mounted) unawaited(_openShared());
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  Future<void> _openShared() async {
    if (_draining || ref.read(lockProvider).value != LockStatus.unlocked) {
      return;
    }
    final session = ref.read(sessionProvider).value;
    if (session is! SignedIn || !session.me.user.onboarded) return;
    final navigator = ref
        .read(routerProvider)
        .routerDelegate
        .navigatorKey
        .currentState;
    final context = navigator?.overlay?.context;
    if (context == null || !context.mounted) return;
    _draining = true;
    var opened = false;
    try {
      final text = await _capture.takeSharedText();
      if (text == null || !mounted || !context.mounted) return;
      final current = ref.read(sessionProvider).value;
      if (current is! SignedIn ||
          current.me.user.id != session.me.user.id ||
          ref.read(lockProvider).value != LockStatus.unlocked) {
        return;
      }
      opened = true;
      await openSharedCapture(context, text);
    } on PlatformException {
      // The native bridge is optional on unsupported platforms.
    } finally {
      _draining = false;
      if (opened && mounted) _scheduleShared();
    }
  }

  Future<void> _discardShared() async {
    try {
      for (var i = 0; i < 10; i++) {
        if (await _capture.takeSharedText() == null) break;
      }
    } on PlatformException {
      // The native bridge is optional on unsupported platforms.
    }
  }
}
