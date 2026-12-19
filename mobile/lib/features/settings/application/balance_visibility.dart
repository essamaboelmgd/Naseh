import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/secure_store.dart';

/// A device-local privacy preference. It never changes financial data.
class BalanceVisibility extends AsyncNotifier<bool> {
  static const _key = 'naseh.hideBalances';

  @override
  Future<bool> build() async =>
      await ref.watch(secureStoreProvider).read(_key) == '1';

  Future<void> setHidden(bool hidden) async {
    await ref.read(secureStoreProvider).write(_key, hidden ? '1' : '0');
    state = AsyncData(hidden);
  }
}

final balanceVisibilityProvider =
    AsyncNotifierProvider<BalanceVisibility, bool>(BalanceVisibility.new);
