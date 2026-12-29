import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_models.dart';
import '../data/auth_repository.dart';
import '../data/google_identity.dart';

/// Read once per session of the app. A failure is not retried: the screen shows
/// every method but Google and the server rejects whatever is switched off.
/// Google also needs its client ID in this build.
final signInMethodsProvider = FutureProvider<SignInMethods>((ref) async {
  final googleReady = ref.watch(googleIdentityProvider).configured;
  final methods = await ref.watch(authRepositoryProvider).signInMethods();
  return googleReady ? methods : methods.withoutGoogle();
}, retry: (_, _) => null);
