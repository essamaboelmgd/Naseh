import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/format/money.dart';
import '../../../core/theme/tokens.g.dart';
import '../../finance/data/finance_models.dart';
import '../../finance/presentation/finance_style.dart';
import '../../finance/presentation/finance_widgets.dart';

class AccountCard extends StatelessWidget {
  const AccountCard({super.key, required this.account});

  final Account account;

  @override
  Widget build(BuildContext context) {
    final card = account.isCreditCard;
    final limit = account.creditLimit;
    final foreground = card ? Colors.white : NasehColors.ink900;
    final muted = card ? Colors.white70 : NasehColors.ink600;

    return Opacity(
      opacity: account.archived ? 0.6 : 1,
      child: Material(
        color: card ? NasehColors.ink900 : NasehColors.bgSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NasehRadius.lg),
          side: card
              ? BorderSide.none
              : const BorderSide(color: NasehColors.lineDefault),
        ),
        child: InkWell(
          onTap: () => context.push('/accounts/${account.id}'),
          customBorder: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(NasehRadius.lg),
          ),
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    IconBadge(
                      icon: accountKindIcon(account.kind),
                      tone: card ? 'gray' : 'green',
                      size: 40,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            account.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NasehTextStyles.bodyStrong.copyWith(
                              color: foreground,
                            ),
                          ),
                          Text(
                            '${accountKindLabels[account.kind]!}'
                            '${account.archived ? ' · مؤرشف' : ''}',
                            style: NasehTextStyles.caption.copyWith(
                              color: muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (account.last4 != null)
                      Text(
                        maskedNumber(account.last4!),
                        textDirection: TextDirection.ltr,
                        style: NasehTextStyles.caption.copyWith(color: muted),
                      ),
                  ],
                ),
                const SizedBox(height: 20),
                MoneyText(
                  account.balance,
                  currency: account.currency,
                  style: NasehTextStyles.numberL,
                  color: foreground,
                ),
                if (card && limit != null) ...[
                  const SizedBox(height: 10),
                  ShareBar(
                    share: account.used / limit * 100,
                    color: NasehColors.brand400,
                    track: Colors.white.withValues(alpha: 0.15),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'مستخدم ${formatAmount(account.used)} من ${formatAmount(limit)}',
                    style: NasehTextStyles.micro.copyWith(color: muted),
                  ),
                ],
                if (account.excludeFromTotal) ...[
                  const SizedBox(height: 6),
                  Text(
                    'مش محسوب في الإجمالي',
                    style: NasehTextStyles.micro.copyWith(color: muted),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
