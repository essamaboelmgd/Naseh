import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../../subscription/data/subscription_models.dart';
import '../../push/native_push_service.dart';
import '../../offline/data/transaction_drafts.dart';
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
    final expired = _auth.sessionExpired.listen((owner) {
      state = const AsyncData(SignedOut());
      unawaited(_auth.clearCachedMe().catchError((Object _) {}));
      unawaited(_auth.clearSavedResponses(owner));
    });
    ref.onDispose(expired.cancel);

    try {
      if (!await _auth.restore()) return const SignedOut();
      return SignedIn(await _auth.me());
    } on ApiException catch (error) {
      if (!error.isTemporary) rethrow;
      final cached = await _auth.cachedMe();
      if (cached == null) rethrow;
      return SignedIn(cached);
    }
  }

  Future<CodeSent> requestCode(String phone) => _auth.requestCode(phone);

  /// Makes the signed-in-by-code user an offer to set a password, once, while
  /// the sign-in is recent enough for the server to accept it.
  Future<Me> _signedInByCode() async {
    final me = await _auth.me();
    if (!me.user.onboarded) ref.read(passwordOfferProvider.notifier).offer();
    return me;
  }

  Future<void> verifyCode(String phone, String code, {String? totp}) async {
    if (totp == null) {
      await _auth.verifyCode(phone, code);
    } else {
      await _auth.verifyCode(phone, code, totp: totp);
    }
    state = AsyncData(SignedIn(await _signedInByCode()));
  }

  Future<void> passwordLogin(
    String identifier,
    String password, {
    String? totp,
  }) async {
    await _auth.passwordLogin(identifier, password, totp: totp);
    state = AsyncData(SignedIn(await _auth.me()));
  }

  Future<void> registerWithPassword({
    required String phone,
    required String email,
    required String password,
  }) async {
    await _auth.registerWithPassword(
      phone: phone,
      email: email,
      password: password,
    );
    state = AsyncData(SignedIn(await _auth.me()));
  }

  Future<void> setPassword(String password) async {
    await _auth.setPassword(password);
    ref.read(passwordOfferProvider.notifier).dismiss();
  }

  Future<void> googleLogin(String idToken, {String? totp}) async {
    await _auth.googleLogin(idToken, totp: totp);
    state = AsyncData(SignedIn(await _auth.me()));
  }

  Future<void> _linkIdentity(Future<void> Function() link) async {
    final current = state.value;
    if (current is! SignedIn) throw const ApiException(401, 'UNAUTHENTICATED');
    await link();
    if (state.value is! SignedIn ||
        (state.value as SignedIn).me.user.id != current.me.user.id) {
      return;
    }
    final Me refreshed;
    try {
      refreshed = await _auth.me();
    } on ApiException {
      throw const ApiException(0, 'IDENTITY_LINK_REFRESH_FAILED');
    }
    final active = state.value;
    if (active is SignedIn &&
        active.me.user.id == current.me.user.id &&
        refreshed.user.id == current.me.user.id) {
      state = AsyncData(SignedIn(refreshed));
    }
  }

  Future<void> linkGoogle(String idToken) =>
      _linkIdentity(() => _auth.linkGoogle(idToken));
  Future<void> linkEmail(String email, String code) =>
      _linkIdentity(() => _auth.linkEmail(email, code));
  Future<void> linkPhone(String phone, String code) =>
      _linkIdentity(() => _auth.linkPhone(phone, code));

  Future<void> requestEmail(String email) => _auth.requestEmail(email);

  Future<void> verifyEmail(String email, String code, {String? totp}) async {
    await _auth.verifyEmail(email, code, totp: totp);
    state = AsyncData(SignedIn(await _signedInByCode()));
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

  Future<void> updatePreferences(Map<String, Object?> changes) async {
    final current = state.value;
    if (current is! SignedIn) return;
    final user = await _auth.updatePreferences(changes);
    if (state.value is SignedIn &&
        (state.value as SignedIn).me.user.id == current.me.user.id) {
      state = AsyncData(SignedIn(current.me.copyWith(user: user)));
    }
  }

  Future<void> deleteAccount() async {
    final current = state.value;
    if (current is! SignedIn) return;
    await _auth.deleteAccount();
    final drafts = ref.read(transactionDraftStoreProvider);
    try {
      await cleanupNativePushBeforeSignOut(ref, current.me.user.id);
    } finally {
      state = const AsyncData(SignedOut());
      await drafts.clear(current.me.user.id);
    }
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
    final before = state.value;
    final me = await _auth.me();
    final current = state.value;
    final signedOutMeanwhile = before is SignedIn && current is! SignedIn;
    final changedAccount =
        current is SignedIn && current.me.user.id != me.user.id;
    if (signedOutMeanwhile || changedAccount) return;
    state = AsyncData(SignedIn(me));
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
    ref.read(passwordOfferProvider.notifier).dismiss();
    state = const AsyncData(SignedOut());
  }

  /// Retry after a failed start (no connection).
  void retry() => ref.invalidateSelf();
}

/// True right after a code sign-up, until the user sets a password or skips.
class PasswordOffer extends Notifier<bool> {
  @override
  bool build() => false;

  void offer() => state = true;

  void dismiss() => state = false;
}

final passwordOfferProvider = NotifierProvider<PasswordOffer, bool>(
  PasswordOffer.new,
);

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
