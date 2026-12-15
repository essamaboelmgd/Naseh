import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/secure_store.dart';

const _seenKey = 'naseh.onboardingSeen';

/// Whether this device already showed the three intro slides.
final onboardingSeenProvider = FutureProvider<bool>(
  (ref) async => await ref.read(secureStoreProvider).read(_seenKey) != null,
);

Future<void> markOnboardingSeen(WidgetRef ref) async {
  await ref.read(secureStoreProvider).write(_seenKey, '1');
  ref.invalidate(onboardingSeenProvider);
}
