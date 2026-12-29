import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../application/balance_visibility.dart';

/// Displays an account balance according to the device's privacy setting.
class PrivateBalance extends ConsumerWidget {
  const PrivateBalance({
    super.key,
    required this.balance,
    required this.style,
    this.currency = 'EGP',
  });
  final int balance;

  /// Shown beside the number unless it is the pound, which most accounts use.
  final String currency;
  final TextStyle style;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hidden = ref.watch(balanceVisibilityProvider).value ?? true;
    final number = Text(
      hidden ? '••••' : formatAmount(balance),
      textDirection: TextDirection.ltr,
      style: style,
    );
    if (currency == 'EGP') return number;
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 4,
      children: [
        number,
        Text(currencyLabel(currency), style: style),
      ],
    );
  }
}
