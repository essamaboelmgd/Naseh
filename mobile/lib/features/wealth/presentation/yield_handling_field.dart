import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/icons/lucide_icon.dart';
import '../../../core/localization/naseh_localizations.dart';
import '../../../core/theme/app_theme.dart';
import '../../auth/application/session_controller.dart';
import '../../finance/application/finance_providers.dart';
import '../../finance/data/wealth_models.dart';
import '../../finance/presentation/localized_field_label.dart';
import '../../record/presentation/record_fields.dart';
import '../../../core/localization/app_language.dart';

Map<YieldHandling, String> get yieldHandlingTitles => {
  YieldHandling.payout: tr('يتصرف في حساب', 'Paid to an account'),
  YieldHandling.compound: tr('يتضاف على الاستثمار', 'Added to the investment'),
  YieldHandling.manual: tr('أسجله بنفسي', 'I’ll record it myself'),
};

Map<YieldHandling, String> get _explanations => {
  YieldHandling.payout: tr(
    'العائد بيتحوّل لحسابك في ميعاده، وقيمة الاستثمار تفضل زي ما هي.',
    'The return is paid to your account on schedule; the investment stays the same.',
  ),
  YieldHandling.compound: tr(
    'العائد بيتجمّع على المبلغ، فالفترة الجاية بتكسب أكتر.',
    'The return is added to the amount, so the next period earns more.',
  ),
  YieldHandling.manual: tr(
    'مش هنسجّل حاجة لوحدنا، وإنت تسجّل العائد لما يوصلك.',
    'Nothing is recorded automatically; you record the return when it arrives.',
  ),
};

/// The three ways the interest of a certificate or product can be kept, each
/// with one plain line, and the receiving account when it is paid out.
class YieldHandlingField extends StatelessWidget {
  const YieldHandlingField({
    super.key,
    required this.choices,
    required this.selected,
    required this.onSelected,
    required this.accountId,
    required this.onAccountChanged,
    this.accountError,
  });

  final List<YieldHandling> choices;
  final YieldHandling selected;
  final ValueChanged<YieldHandling> onSelected;
  final String? accountId;
  final ValueChanged<String?> onAccountChanged;
  final String? accountError;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const LocalizedFieldLabel('العائد بيروح فين'),
        for (final handling in choices)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: _HandlingOption(
              handling: handling,
              selected: handling == selected,
              onTap: () => onSelected(handling),
            ),
          ),
        if (selected == YieldHandling.payout) ...[
          const SizedBox(height: 8),
          PayoutAccountField(
            accountId: accountId,
            onChanged: onAccountChanged,
            error: accountError,
          ),
        ],
      ],
    );
  }
}

class _HandlingOption extends StatelessWidget {
  const _HandlingOption({
    required this.handling,
    required this.selected,
    required this.onTap,
  });

  final YieldHandling handling;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final palette = NasehPalette.of(context);
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? palette.brandSoft : palette.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehShape.tile),
          side: BorderSide(
            color: selected ? palette.brandInk : palette.line,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(NasehShape.tile),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              spacing: 12,
              children: [
                LucideIcon(
                  selected ? Lucide.check : _icon(handling),
                  size: 20,
                  color: selected ? palette.brandInk : palette.subtle,
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: 2,
                    children: [
                      NasehText(
                        yieldHandlingTitles[handling]!,
                        style: NasehType.bodyStrong.copyWith(
                          color: selected ? palette.brandInk : palette.ink,
                        ),
                      ),
                      NasehText(
                        _explanations[handling]!,
                        style: NasehType.caption.copyWith(color: palette.muted),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  static LucideIconData _icon(YieldHandling handling) => switch (handling) {
    YieldHandling.payout => Lucide.wallet,
    YieldHandling.compound => Lucide.trend,
    YieldHandling.manual => Lucide.edit,
  };
}

/// The EGP account that receives paid-out interest.
class PayoutAccountField extends ConsumerWidget {
  const PayoutAccountField({
    super.key,
    required this.accountId,
    required this.onChanged,
    this.error,
  });

  final String? accountId;
  final ValueChanged<String?> onChanged;
  final String? error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (ref.watch(meProvider).user.currency != 'EGP') {
      return const NasehText(
        'ربط الحساب متاح لما تكون عملة ملفك الجنيه المصري.',
      );
    }
    final accounts = ref.watch(accountsProvider);
    final data = accounts.value;
    if (data == null) {
      return TextButton(
        onPressed: accounts.hasError
            ? () => ref.invalidate(accountsProvider)
            : null,
        child: NasehText(
          accounts.hasError
              ? tr('أعد تحميل الحسابات', 'Reload accounts')
              : tr('بنحمّل الحسابات…', 'Loading accounts…'),
        ),
      );
    }
    return AccountDropdown(
      label: 'الحساب اللي هيستلم العائد',
      choices: [
        for (final account in data.accounts)
          if (account.currency == 'EGP' && !account.archived)
            AccountChoice(
              id: account.id,
              name: account.name,
              currency: account.currency,
              balance: account.balance,
            ),
      ],
      selectedId: accountId ?? '',
      onChanged: onChanged,
      error: error,
    );
  }
}
