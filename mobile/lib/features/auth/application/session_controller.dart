import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../subscription/data/subscription_models.dart';
import '../../push/native_push_service.dart';
import '../data/auth_models.dart';
import '../data/auth_repository.dart';

sealed class Session {
  const Session();
}

class SignedOut extends Session {
  const SignedOut();
}

class SignedIn extends Session {
  const SignedIn(this.me);

  final Me me;
}

/// Who is signed in. Loading while the stored session is restored at startup;
/// an error there means the server could not be reached.
class SessionController extends AsyncNotifier<Session> {
  AuthRepository get _auth => ref.read(authRepositoryProvider);

  @override
  Future<Session> build() async {
    final expired = _auth.sessionExpired.listen(
      (_) => state = const AsyncData(SignedOut()),
    );
    ref.onDispose(expired.cancel);

    if (!await _auth.restore()) return const SignedOut();
    return SignedIn(await _auth.me());
  }

  Future<CodeSent> requestCode(String phone) => _auth.requestCode(phone);

  Future<void> verifyCode(String phone, String code) async {
    await _auth.verifyCode(phone, code);
    state = AsyncData(SignedIn(await _auth.me()));
  }

  Future<void> completeOnboarding({
    required String name,
    required String currency,
    required int? salaryDay,
  }) async {
    final me = await _auth.completeOnboarding(
      name: name,
      currency: currency,
      salaryDay: salaryDay,
    );
    state = AsyncData(SignedIn(me));
  }

  Future<void> updateProfile(Map<String, Object?> changes) async {
    state = AsyncData(SignedIn(await _auth.updateProfile(changes)));
  }

  void replaceSubscription(Subscription subscription) {
    final current = state.value;
    if (current is SignedIn) {
      state = AsyncData(
        SignedIn(current.me.copyWith(subscription: subscription)),
      );
    }
  }

  Future<void> reload() async {
    state = AsyncData(SignedIn(await _auth.me()));
  }

  Future<void> signOut({bool everywhere = false}) async {
    final current = state.value;
    if (current is SignedIn) {
      await cleanupNativePushBeforeSignOut(ref, current.me.user.id);
    }
    if (everywhere) {
      await _auth.signOutEverywhere();
    } else {
      await _auth.signOut();
    }
    state = const AsyncData(SignedOut());
  }

  /// Retry after a failed start (no connection).
  void retry() => ref.invalidateSelf();
}

final sessionProvider = AsyncNotifierProvider<SessionController, Session>(
  SessionController.new,
);

/// The signed-in user. Only read this under routes that require a session.
final meProvider = Provider<Me>((ref) {
  final session = ref.watch(sessionProvider).value;
  if (session is! SignedIn) {
    throw StateError('meProvider read without a session');
  }
  return session.me;
});
