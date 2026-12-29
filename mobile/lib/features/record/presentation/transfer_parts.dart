import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../../core/widgets/naseh_card.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../settings/application/balance_visibility.dart';
import '../../../core/localization/app_language.dart';
import '../../../core/localization/naseh_localizations.dart';

/// One side of a transfer: the account and what it holds.
class TransferAccountCard extends ConsumerWidget {
  const TransferAccountCard({
    super.key,
    required this.label,
    required this.account,
    required this.onTap,
  });

  final String label;
  final Account? account;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final account = this.account;
    final muted = NasehType.caption.copyWith(
      color: context.tone(NasehColors.ink600),
    );
    return NasehCard(
      onTap: onTap,
      child: Row(
        spacing: 12,
        children: [
          IconBadge(
            icon: account == null
                ? Lucide.wallet
                : accountKindIcon(account.kind),
            tone: account == null ? 'gray' : accountKindTones[account.kind]!,
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 2,
              children: [
                NasehText(label, style: muted),
                Text(
                  account?.name ?? tr('اختار حساب', 'Choose an account'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: NasehType.bodyStrong,
                ),
                if (account != null)
                  Text(
                    '${tr('الرصيد', 'Balance')} ${(ref.watch(balanceVisibilityProvider).value ?? true) ? '••••' : formatMoney(account.balance, currency: account.currency)}',
                    style: muted,
                  ),
              ],
            ),
          ),
          LucideIcon(
            Lucide.chevronDown,
            size: 18,
            color: context.tone(NasehColors.ink400),
          ),
        ],
      ),
    );
  }
}

/// A labelled money field of the Components page.
class TransferField extends StatelessWidget {
  const TransferField({
    super.key,
    required this.label,
    required this.controller,
    required this.currency,
    this.error,
    this.helper,
    this.onChanged,
    this.autofocus = false,
    this.muted = false,
  });

  final String label;
  final TextEditingController controller;
  final String currency;
  final String? error;
  final String? helper;
  final ValueChanged<String>? onChanged;
  final bool autofocus;

  /// Greys a figure the app filled in itself.
  final bool muted;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        NasehText(label, style: NasehType.captionMedium),
        TextField(
          controller: controller,
          onChanged: onChanged,
          autofocus: autofocus,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          style: muted
              ? NasehType.bodyStrong.copyWith(
                  color: context.tone(NasehColors.ink400),
                )
              : NasehType.bodyStrong,
          decoration: InputDecoration(
            hintText: '0',
            // The message sits under the field, flush with its edge.
            errorText: error == null ? null : '',
            errorStyle: const TextStyle(height: 0, fontSize: 0),
            prefixIcon: const Padding(
              padding: EdgeInsetsDirectional.only(start: 16, end: 8),
              child: LucideIcon(Lucide.cash),
            ),
            prefixIconConstraints: const BoxConstraints(),
            prefixIconColor: WidgetStateColor.resolveWith(
              (states) => states.contains(WidgetState.focused)
                  ? NasehColors.brand500
                  : context.tone(NasehColors.ink400),
            ),
            suffixIcon: Padding(
              padding: const EdgeInsetsDirectional.only(start: 8, end: 16),
              child: Text(
                currencyLabel(currency),
                style: NasehType.captionMedium.copyWith(
                  color: context.tone(NasehColors.ink600),
                ),
              ),
            ),
            suffixIconConstraints: const BoxConstraints(),
          ),
        ),
        if (error ?? helper case final String message)
          Text(
            message,
            style: NasehType.caption.copyWith(
              color: error == null
                  ? context.tone(NasehColors.ink600)
                  : context.tone(NasehColors.danger500),
            ),
          ),
      ],
    );
  }
}

/// The line under the fee field: the rule the server applied, in its numbers.
String transferFeeNote(TransferFee quote) {
  if (!quote.isInstapay) {
    return tr('مفيش رسوم على التحويل ده.', 'This transfer has no fee.');
  }
  final rate = quote.rateBasisPoints;
  final cap = quote.maxFee;
  final parts = [
    tr('إنستاباي', 'InstaPay'),
    if (rate != null) '${_percent(rate)}%',
    if (cap != null)
      tr('بحد أقصى ${formatAmount(cap)} ج.م', 'up to ${formatAmount(cap)} EGP'),
  ];
  return tr(
    '${parts.join(' ')}. حسبناها لوحدنا',
    '${parts.join(' ')}. Calculated for you',
  );
}

String _percent(int basisPoints) {
  final text = (basisPoints / 100).toStringAsFixed(2);
  return text.replaceFirst(RegExp(r'\.?0+$'), '');
}
