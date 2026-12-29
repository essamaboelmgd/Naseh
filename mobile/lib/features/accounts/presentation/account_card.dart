import '../../../core/localization/naseh_localizations.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/localization/app_language.dart';
import '../../../core/format/money.dart';
import '../../../core/icons/lucide_icon.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';
import '../../settings/presentation/private_balance.dart';

/// The design's icon for an account: its kind, with Vodafone Cash set apart.
(LucideIconData, String) accountBadge(Account account) =>
    (account.institution?.startsWith('vodafone') ?? false)
    ? (Lucide.phone, 'red')
    : (accountKindIcon(account.kind), accountKindTones[account.kind]!);

/// One account as a row of its group's panel.
class AccountCard extends StatelessWidget {
  const AccountCard({super.key, required this.account});

  final Account account;

  String get _detail {
    final last4 = account.last4;
    if (last4 != null) return maskedNumber(last4);
    return account.kind == AccountKind.cash
        ? tr('في المحفظة', 'In your wallet')
        : accountKindLabels[account.kind]!;
  }

  @override
  Widget build(BuildContext context) {
    final (icon, tone) = accountBadge(account);
    final limit = account.creditLimit;
    final muted = NasehType.caption.copyWith(
      color: NasehPalette.of(context).muted,
    );

    return Opacity(
      opacity: account.archived ? 0.6 : 1,
      child: InkWell(
        onTap: () => context.push('/accounts/${account.id}'),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 11),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 8,
            children: [
              Row(
                spacing: 12,
                children: [
                  IconBadge(icon: icon, tone: tone),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          account.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: NasehType.bodyStrong,
                        ),
                        Row(
                          spacing: 4,
                          children: [
                            Flexible(
                              child: Text(
                                _detail,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textDirection: account.last4 == null
                                    ? null
                                    : TextDirection.ltr,
                                style: muted,
                              ),
                            ),
                            if (account.archived)
                              NasehText('· مؤرشف', style: muted),
                          ],
                        ),
                      ],
                    ),
                  ),
                  PrivateBalance(
                    balance: account.balance,
                    currency: account.currency,
                    style: NasehType.bodyStrong,
                  ),
                ],
              ),
              if (account.isCreditCard && limit != null) ...[
                ShareBar(
                  share: account.used / limit * 100,
                  color: NasehColors.brand500,
                ),
                Text(
                  tr(
                    'مستخدم ${formatAmount(account.used)} من ${formatAmount(limit)}',
                    'Used ${formatAmount(account.used)} of ${formatAmount(limit)}',
                  ),
                  style: muted,
                ),
              ],
              if (account.excludeFromTotal)
                NasehText('مش محسوب في الإجمالي', style: muted),
            ],
          ),
        ),
      ),
    );
  }
}
