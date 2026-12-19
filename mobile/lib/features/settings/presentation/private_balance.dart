import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../application/balance_visibility.dart';

/// Displays an account balance according to the device's privacy setting.
class PrivateBalance extends ConsumerWidget {
  const PrivateBalance({super.key, required this.balance, required this.style});
  final int balance;
  final TextStyle style;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hidden = ref.watch(balanceVisibilityProvider).value ?? true;
    return Text(
      hidden ? '••••' : formatAmount(balance),
      textDirection: TextDirection.ltr,
      style: style,
    );
  }
}
