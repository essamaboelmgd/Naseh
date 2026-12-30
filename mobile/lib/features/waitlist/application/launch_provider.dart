import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/waitlist_repository.dart';

/// True only when the server says the app is in waitlist mode. A failed check
/// leaves sign-in as it is: the server still refuses new numbers on its own.
final waitlistModeProvider = FutureProvider<bool>((ref) async {
  try {
    return await ref.watch(waitlistRepositoryProvider).isWaitlistMode();
  } on Object {
    return false;
  }
}, retry: (_, _) => null);

/// True only when the server says stocks are open. While that is unknown they
/// stay marked as coming soon, since the server would refuse a new one.
final stocksOpenProvider = FutureProvider<bool>((ref) async {
  try {
    return await ref.watch(waitlistRepositoryProvider).areStocksOpen();
  } on Object {
    return false;
  }
}, retry: (_, _) => null);
