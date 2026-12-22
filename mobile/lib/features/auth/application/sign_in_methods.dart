import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_models.dart';
import '../data/auth_repository.dart';

/// Read once per session of the app. A failure is not retried: the screen shows
/// every method and the server rejects whatever is switched off.
final signInMethodsProvider = FutureProvider<SignInMethods>(
  (ref) => ref.watch(authRepositoryProvider).signInMethods(),
  retry: (_, _) => null,
);
