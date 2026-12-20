import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_exception.dart';
import '../data/auth_repository.dart';
import '../data/google_identity.dart';

/// Both sign-in and linking require local configuration and server support.
Future<String?> acquireGoogleProof(
  WidgetRef ref, {
  required bool Function() isActive,
}) async {
  final identity = ref.read(googleIdentityProvider);
  if (!identity.configured) {
    throw const ApiException(0, 'GOOGLE_CONFIGURATION');
  }
  if (!await ref.read(authRepositoryProvider).googleEnabled()) {
    throw const ApiException(0, 'PROVIDER_DISABLED');
  }
  if (!isActive()) return null;
  return identity.authenticate();
}
